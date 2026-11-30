const crypto = require("crypto");
const mongoose = require("mongoose");
const Fee = require("../models/fee");
const Payment = require("../models/payment");
const Student = require("../models/student");

function userId(req) { return req.user?.userId || req.user?.id || req.user?._id; }
function money(value) { return Math.round(Number(value) * 100) / 100; }

async function getAuthorizedFee(req, feeId, { allowPaid = false } = {}) {
  if (!mongoose.isValidObjectId(feeId)) return { error: { status: 400, message: "Invalid fee ID." } };
  const fee = await Fee.findById(feeId);
  if (!fee) return { error: { status: 404, message: "Fee record not found." } };
  if (fee.status === "cancelled" || (fee.status === "paid" && !allowPaid)) return { error: { status: 409, message: "This fee is not payable." } };

  const requesterId = userId(req);
  let student;
  if (req.user?.role === "student") student = await Student.findOne({ user: requesterId, _id: fee.student });
  else if (req.user?.role === "parent") student = await Student.findOne({ _id: fee.student, parent: requesterId });
  else return { error: { status: 403, message: "Only the student linked to this fee or their linked parent can pay it." } };
  if (!student) return { error: { status: 403, message: "You cannot pay a fee belonging to another student." } };
  return { fee, student };
}

function razorpayAuth() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret, authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` };
}

exports.createOnlineOrder = async (req, res) => {
  try {
    const config = razorpayAuth();
    if (!config) return res.status(503).json({ success: false, code: "PAYMENT_GATEWAY_NOT_CONFIGURED", message: "Online payments require RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env." });

    const result = await getAuthorizedFee(req, req.params.id);
    if (result.error) return res.status(result.error.status).json({ success: false, message: result.error.message });
    const { fee, student } = result;
    const balance = money(Number(fee.amount) - Number(fee.paidAmount || 0));
    if (balance <= 0) return res.status(409).json({ success: false, message: "No balance is outstanding for this fee." });

    const receipt = `fee-${String(fee._id).slice(-10)}-${Date.now().toString().slice(-8)}`;
    const gatewayResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: config.authorization, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: Math.round(balance * 100), currency: "INR", receipt, notes: { feeId: String(fee._id), studentId: String(student._id), initiatedBy: String(userId(req)) } }),
    });
    const order = await gatewayResponse.json().catch(() => ({}));
    if (!gatewayResponse.ok || !order.id) {
      console.error("Razorpay order creation failed:", gatewayResponse.status, order?.error?.code || "gateway_error");
      return res.status(502).json({ success: false, message: "Unable to create the online payment order. Please retry or contact the school office." });
    }

    return res.status(201).json({ success: true, keyId: config.keyId, order, fee: { id: fee._id, title: fee.title, amount: balance, currency: "INR" } });
  } catch (error) {
    console.error("Create online order error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to start the online payment." });
  }
};

exports.verifyOnlinePayment = async (req, res) => {
  try {
    const config = razorpayAuth();
    if (!config) return res.status(503).json({ success: false, message: "Online payments are not configured." });
    const { feeId, razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body || {};
    if (!feeId || !orderId || !paymentId || !signature) return res.status(400).json({ success: false, message: "Required gateway verification fields are missing." });

    const expected = crypto.createHmac("sha256", config.keySecret).update(`${orderId}|${paymentId}`).digest("hex");
    const expectedBuf = Buffer.from(expected, "hex");
    const signatureBuf = Buffer.from(String(signature), "hex");
    if (signatureBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(signatureBuf, expectedBuf)) {
      return res.status(400).json({ success: false, message: "Payment signature verification failed." });
    }

    // Verify the gateway confirms capture, not only a successful checkout redirect.
    const paymentResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: config.authorization },
    });
    const gatewayPayment = await paymentResponse.json().catch(() => ({}));
    if (!paymentResponse.ok || gatewayPayment.order_id !== orderId || gatewayPayment.status !== "captured") {
      return res.status(409).json({ success: false, message: "The gateway has not confirmed a captured payment yet." });
    }

    // Authorize the caller for this fee before checking idempotency. This prevents
    // leaking another student's payment details if a payment ID is reused.
    const result = await getAuthorizedFee(req, feeId, { allowPaid: true });
    if (result.error) return res.status(result.error.status).json({ success: false, message: result.error.message });
    const { fee, student } = result;

    // Verify the server-created order itself, not only the browser callback and
    // payment signature. Order notes bind the transaction to this fee and student.
    const orderResponse = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
      headers: { Authorization: config.authorization },
    });
    const gatewayOrder = await orderResponse.json().catch(() => ({}));
    if (!orderResponse.ok || gatewayOrder.id !== orderId ||
        Number(gatewayOrder.amount) !== Number(gatewayPayment.amount) ||
        gatewayOrder.currency !== "INR" ||
        gatewayOrder.notes?.feeId !== String(fee._id) ||
        gatewayOrder.notes?.studentId !== String(student._id)) {
      return res.status(400).json({ success: false, message: "The payment order does not match this student's fee record." });
    }

    const priorPayment = await Payment.findOne({ transactionReference: paymentId, paymentMethod: "online" });
    if (priorPayment) {
      if (String(priorPayment.fee) !== String(fee._id) || String(priorPayment.student) !== String(student._id)) {
        return res.status(409).json({ success: false, message: "This transaction is already associated with a different fee." });
      }
      const priorFee = await Fee.findById(priorPayment.fee);
      return res.status(200).json({ success: true, message: "This payment was already recorded.", payment: priorPayment, fee: priorFee });
    }

    if (fee.status === "paid") return res.status(409).json({ success: false, message: "This fee is already paid and has no outstanding balance." });
    if (gatewayPayment.notes?.feeId && gatewayPayment.notes.feeId !== String(fee._id)) return res.status(400).json({ success: false, message: "Payment order does not match the selected fee." });
    const paidValue = money(Number(gatewayPayment.amount) / 100);
    const balance = money(Number(fee.amount) - Number(fee.paidAmount || 0));
    if (paidValue > balance || paidValue <= 0) return res.status(409).json({ success: false, message: "Payment amount does not match the outstanding balance." });

    const payment = await Payment.create({ fee: fee._id, student: student._id, amount: paidValue, paymentMethod: "online", transactionReference: paymentId, notes: `Razorpay order ${orderId}`, receivedBy: userId(req) });
    const today = new Date(); today.setUTCHours(0, 0, 0, 0);
    const updatedFee = await Fee.findOneAndUpdate({
      _id: fee._id,
      status: { $ne: "cancelled" },
      $expr: { $lte: [{ $add: [{ $ifNull: ["$paidAmount", 0] }, paidValue] }, "$amount"] },
    }, [
      { $set: { paidAmount: { $add: [{ $ifNull: ["$paidAmount", 0] }, paidValue] } } },
      { $set: { status: { $switch: { branches: [ { case: { $gte: ["$paidAmount", "$amount"] }, then: "paid" }, { case: { $lt: ["$dueDate", today] }, then: "overdue" }, { case: { $gt: ["$paidAmount", 0] }, then: "partial" } ], default: "pending" } } } },
    ], { new: true });

    if (!updatedFee) {
      await Payment.deleteOne({ _id: payment._id });
      return res.status(409).json({ success: false, message: "The outstanding balance changed. Refresh the fee record and check with the office." });
    }

    return res.status(201).json({ success: true, message: "Online payment verified and recorded.", payment, fee: updatedFee });
  } catch (error) {
    console.error("Verify online payment error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to verify the online payment." });
  }
};
