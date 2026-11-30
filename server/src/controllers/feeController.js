const mongoose = require("mongoose");
const PDFDocument = require("pdfkit");

const Fee = require("../models/fee");
const Payment = require("../models/payment");
const Student = require("../models/student");

const ADMIN_ROLES = ["admin", "principal"];
const FEE_MANAGER_ROLES = ["admin", "principal", "clerk"];
const FEE_VIEWER_ROLES = ["admin", "principal", "hr", "clerk"];

const FEE_CATEGORIES = [
  "tuition",
  "admission",
  "examination",
  "transport",
  "library",
  "other",
];

const PAYMENT_METHODS = [
  "cash",
  "bank_transfer",
  "upi",
  "card",
  "cheque",
  "other",
];

function getUserId(req) {
  return req.user?.userId || req.user?.id || req.user?._id;
}

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(String(id || ""));
}

function isRole(req, roles) {
  return roles.includes(req.user?.role);
}

function money(value) {
  return Math.round(Number(value) * 100) / 100;
}

function validDate(value) {
  const date = new Date(value);
  return !Number.isNaN(date.getTime());
}

function populatedFeeQuery(query) {
  return query
    .populate({
      path: "student",
      select:
        "user admissionNumber classId sectionId className section academicYear",
      populate: {
        path: "user",
        select: "name email",
      },
    })
    .populate("createdBy", "name email");
}

function serverError(res, error, message) {
  console.error(message, error);

  if (
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A record with this unique value already exists.",
    });
  }

  return res.status(500).json({
    success: false,
    message,
  });
}

// ------------------------------------------------------
// CREATE A FEE RECORD
// POST /api/fees
// ------------------------------------------------------

exports.createFee = async (req, res) => {
  try {
    if (!isRole(req, FEE_MANAGER_ROLES)) {
      return res.status(403).json({
        success: false,
        message: "You cannot create fee records.",
      });
    }

    const userId = getUserId(req);

    const {
      studentId,
      title,
      category = "tuition",
      academicYear,
      amount,
      dueDate,
      description = "",
    } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user could not be identified.",
      });
    }

    if (!studentId || !isValidId(studentId)) {
      return res.status(400).json({
        success: false,
        message: "A valid studentId is required.",
      });
    }

    if (!title || !String(title).trim()) {
      return res.status(400).json({
        success: false,
        message: "Fee title is required.",
      });
    }

    if (!FEE_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid fee category.",
      });
    }

    if (!/^\d{4}-\d{4}$/.test(String(academicYear || ""))) {
      return res.status(400).json({
        success: false,
        message: "Academic year must use YYYY-YYYY format.",
      });
    }

    const feeAmount = money(amount);

    if (!Number.isFinite(feeAmount) || feeAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than zero.",
      });
    }

    if (!dueDate || !validDate(dueDate)) {
      return res.status(400).json({
        success: false,
        message: "A valid due date is required.",
      });
    }

    const student = await Student.findById(studentId);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student record not found.",
      });
    }

    const fee = await Fee.create({
      student: student._id,
      title: String(title).trim(),
      category,
      academicYear,
      amount: feeAmount,
      paidAmount: 0,
      dueDate: new Date(dueDate),
      description: String(description).trim(),
      createdBy: userId,
    });

    const populatedFee = await populatedFeeQuery(
      Fee.findById(fee._id)
    );

    return res.status(201).json({
      success: true,
      message: "Fee record created successfully.",
      fee: populatedFee,
    });
  } catch (error) {
    return serverError(res, error, "Unable to create fee record.");
  }
};

// ------------------------------------------------------
// GET ALL FEE RECORDS
// GET /api/fees
// Optional filters: studentId, academicYear, status
// ------------------------------------------------------

exports.getAllFees = async (req, res) => {
  try {
    if (!isRole(req, FEE_VIEWER_ROLES)) {
      return res.status(403).json({
        success: false,
        message: "You cannot view all fee records.",
      });
    }

    const filter = {};

    if (req.query.studentId) {
      if (!isValidId(req.query.studentId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid studentId.",
        });
      }

      filter.student = req.query.studentId;
    }

    if (req.query.academicYear) {
      filter.academicYear = req.query.academicYear;
    }

    if (req.query.status) {
      const allowedStatuses = [
        "pending",
        "partial",
        "paid",
        "overdue",
        "cancelled",
      ];

      if (!allowedStatuses.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid fee status.",
        });
      }

      filter.status = req.query.status;
    }

    if (req.query.category) {
      if (!FEE_CATEGORIES.includes(req.query.category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid fee category.",
        });
      }

      filter.category = req.query.category;
    }

    const fees = await populatedFeeQuery(
      Fee.find(filter).sort({ dueDate: 1, createdAt: -1 })
    );

    const summary = fees.reduce(
      (totals, fee) => {
        totals.totalFees += Number(fee.amount || 0);
        totals.totalPaid += Number(fee.paidAmount || 0);
        totals.totalBalance += Math.max(
          0,
          Number(fee.amount || 0) - Number(fee.paidAmount || 0)
        );

        return totals;
      },
      {
        totalFees: 0,
        totalPaid: 0,
        totalBalance: 0,
      }
    );

    Object.keys(summary).forEach((key) => {
      summary[key] = money(summary[key]);
    });

    return res.status(200).json({
      success: true,
      count: fees.length,
      summary,
      fees,
    });
  } catch (error) {
    return serverError(res, error, "Unable to fetch fee records.");
  }
};

// ------------------------------------------------------
// GET THE LOGGED-IN STUDENT'S FEES AND PAYMENT HISTORY
// GET /api/fees/my
// ------------------------------------------------------

exports.getMyFees = async (req, res) => {
  try {
    if (req.user?.role !== "student") {
      return res.status(403).json({
        success: false,
        message: "This endpoint is for student accounts.",
      });
    }

    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user could not be identified.",
      });
    }

    // The student profile's login-account reference is normally "user".
    let student = await Student.findOne({ user: userId });

    // Support projects whose Student schema names the field "userId".
    if (!student) {
      student = await Student.findOne({ userId });
    }

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found for this account.",
      });
    }

    const fees = await populatedFeeQuery(
      Fee.find({ student: student._id }).sort({
        dueDate: 1,
        createdAt: -1,
      })
    );

    const feeIds = fees.map((fee) => fee._id);

    const payments = feeIds.length
      ? await Payment.find({
          student: student._id,
          fee: { $in: feeIds },
          status: "completed",
        })
          .sort({ receivedAt: -1 })
          .populate("receivedBy", "name email")
      : [];

    const paymentsByFee = new Map();

    for (const payment of payments) {
      const id = String(payment.fee);

      if (!paymentsByFee.has(id)) {
        paymentsByFee.set(id, []);
      }

      paymentsByFee.get(id).push(payment);
    }

    const feeRecords = fees.map((fee) => ({
      ...fee.toObject({ virtuals: true }),
      payments: paymentsByFee.get(String(fee._id)) || [],
    }));

    const totalFees = money(
      fees.reduce((sum, fee) => sum + Number(fee.amount || 0), 0)
    );

    const totalPaid = money(
      fees.reduce((sum, fee) => sum + Number(fee.paidAmount || 0), 0)
    );

    return res.status(200).json({
      success: true,
      count: feeRecords.length,
      summary: {
        totalFees,
        totalPaid,
        totalBalance: money(Math.max(0, totalFees - totalPaid)),
      },
      fees: feeRecords,
    });
  } catch (error) {
    return serverError(res, error, "Unable to fetch your fee records.");
  }
};

// ------------------------------------------------------
// RECORD A PAYMENT
// POST /api/fees/:id/payments
// This records an offline/manual payment received by staff.
// ------------------------------------------------------

exports.recordPayment = async (req, res) => {
  let createdPayment = null;

  try {
    if (!isRole(req, FEE_MANAGER_ROLES)) {
      return res.status(403).json({
        success: false,
        message: "You cannot record payments.",
      });
    }

    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user could not be identified.",
      });
    }

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid fee ID.",
      });
    }

    const {
      amount,
      paymentMethod,
      transactionReference = "",
      notes = "",
    } = req.body;

    const paymentAmount = money(amount);

    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Payment amount must be greater than zero.",
      });
    }

    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method.",
      });
    }

    if (
      typeof transactionReference !== "string" ||
      transactionReference.length > 150 ||
      typeof notes !== "string" ||
      notes.length > 500
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment reference or notes are too long or invalid.",
      });
    }

    const fee = await Fee.findById(id);

    if (!fee) {
      return res.status(404).json({
        success: false,
        message: "Fee record not found.",
      });
    }

    if (fee.status === "cancelled") {
      return res.status(409).json({
        success: false,
        message: "Payments cannot be recorded against a cancelled fee.",
      });
    }

    // Record the transaction. It is removed if the balance update fails.
    createdPayment = await Payment.create({
      fee: fee._id,
      student: fee.student,
      amount: paymentAmount,
      paymentMethod,
      transactionReference: transactionReference.trim(),
      notes: notes.trim(),
      receivedBy: userId,
    });

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    // Update the paid amount atomically and stop concurrent overpayments.
    const updatedFee = await Fee.findOneAndUpdate(
      {
        _id: fee._id,
        status: { $ne: "cancelled" },
        $expr: {
          $lte: [
            {
              $add: [
                { $ifNull: ["$paidAmount", 0] },
                paymentAmount,
              ],
            },
            "$amount",
          ],
        },
      },
      [
        {
          $set: {
            paidAmount: {
              $add: [
                { $ifNull: ["$paidAmount", 0] },
                paymentAmount,
              ],
            },
          },
        },
        {
          $set: {
            status: {
              $switch: {
                branches: [
                  {
                    case: { $gte: ["$paidAmount", "$amount"] },
                    then: "paid",
                  },
                  {
                    case: { $lt: ["$dueDate", today] },
                    then: "overdue",
                  },
                  {
                    case: { $gt: ["$paidAmount", 0] },
                    then: "partial",
                  },
                ],
                default: "pending",
              },
            },
          },
        },
      ],
      { new: true }
    );

    if (!updatedFee) {
      await Payment.deleteOne({ _id: createdPayment._id });
      createdPayment = null;

      return res.status(409).json({
        success: false,
        message:
          "Payment exceeds the outstanding balance, or the fee is no longer payable.",
      });
    }

    const populatedPayment = await Payment.findById(
      createdPayment._id
    )
      .populate("student", "user admissionNumber")
      .populate("receivedBy", "name email");

    const populatedFee = await populatedFeeQuery(
      Fee.findById(updatedFee._id)
    );

    return res.status(201).json({
      success: true,
      message: "Payment recorded successfully.",
      payment: populatedPayment,
      fee: populatedFee,
      receipt: {
        receiptNumber: populatedPayment.receiptNumber,
        amount: populatedPayment.amount,
        paymentMethod: populatedPayment.paymentMethod,
        receivedAt: populatedPayment.receivedAt,
      },
    });
  } catch (error) {
    if (createdPayment?._id) {
      try {
        await Payment.deleteOne({ _id: createdPayment._id });
      } catch (cleanupError) {
        console.error("Payment rollback failed:", cleanupError);
      }
    }

    return serverError(res, error, "Unable to record payment.");
  }
};

// ------------------------------------------------------
// GET PAYMENTS FOR A FEE
// GET /api/fees/:id/payments
// Students can only view payments for their own fee records.
// ------------------------------------------------------

exports.getFeePayments = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid fee ID.",
      });
    }

    const fee = await Fee.findById(id);

    if (!fee) {
      return res.status(404).json({
        success: false,
        message: "Fee record not found.",
      });
    }

    if (req.user?.role === "student") {
      const userId = getUserId(req);

      let student = await Student.findOne({ user: userId });

      if (!student) {
        student = await Student.findOne({ userId });
      }

      if (
        !student ||
        String(student._id) !== String(fee.student)
      ) {
        return res.status(403).json({
          success: false,
          message: "You cannot view another student's payment history.",
        });
      }
    } else if (!isRole(req, FEE_VIEWER_ROLES)) {
      return res.status(403).json({
        success: false,
        message: "You cannot view this payment history.",
      });
    }

    const payments = await Payment.find({
      fee: fee._id,
      status: "completed",
    })
      .populate("student", "user admissionNumber")
      .populate("receivedBy", "name email")
      .sort({ receivedAt: -1 });

    return res.status(200).json({
      success: true,
      count: payments.length,
      payments,
    });
  } catch (error) {
    return serverError(res, error, "Unable to fetch payment history.");
  }
};

// Download the original fee invoice. Payment receipts remain separate documents.
exports.downloadInvoice = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid fee ID." });
    const fee = await Fee.findById(req.params.id).populate({ path: "student", select: "user admissionNumber className section academicYear", populate: { path: "user", select: "name email" } });
    if (!fee) return res.status(404).json({ success: false, message: "Invoice not found." });
    if (req.user?.role === "student") {
      if (String(fee.student?.user?._id || fee.student?.user) !== String(getUserId(req))) return res.status(403).json({ success: false, message: "You cannot download another student's invoice." });
    } else if (req.user?.role === "parent") {
      const linked = await Student.exists({ _id: fee.student?._id, $or: [{ parent: getUserId(req) }, { "guardians.user": getUserId(req) }] });
      if (!linked) return res.status(403).json({ success: false, message: "You cannot download an invoice for an unlinked student." });
    } else if (!isRole(req, ["admin", "principal", "clerk"])) {
      return res.status(403).json({ success: false, message: "You cannot download this invoice." });
    }
    const studentName = fee.student?.user?.name || "Student";
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fee.invoiceNumber || `invoice-${fee._id}`}.pdf"`);
    res.setHeader("Cache-Control", "private, no-store");
    const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: `Fee Invoice ${fee.invoiceNumber}`, Author: "School ERP" } });
    doc.pipe(res);
    doc.fillColor("#172554").font("Helvetica-Bold").fontSize(22).text("SCHOOL FEE INVOICE");
    doc.moveDown(0.5).fillColor("#475569").font("Helvetica").fontSize(10).text(`Invoice: ${fee.invoiceNumber}`).text(`Invoice date: ${new Date(fee.invoiceDate || fee.createdAt).toLocaleDateString("en-IN")}`).text(`Due date: ${new Date(fee.dueDate).toLocaleDateString("en-IN")}`);
    doc.moveDown().fillColor("#0f172a").font("Helvetica-Bold").fontSize(12).text("Student details");
    doc.font("Helvetica").fontSize(10).text(`Name: ${studentName}`).text(`Admission No.: ${fee.student?.admissionNumber || "—"}`).text(`Class: ${fee.student?.className || "—"} ${fee.student?.section || ""}`).text(`Academic year: ${fee.academicYear}`);
    doc.moveDown().moveTo(48, doc.y).lineTo(547, doc.y).strokeColor("#cbd5e1").stroke();
    doc.moveDown().font("Helvetica-Bold").fontSize(11).text("Description", 52, doc.y, { continued: true }).text("Amount", { align: "right" });
    doc.moveDown(0.6).font("Helvetica").fontSize(10).text(`${fee.title} (${fee.category})`, 52, doc.y, { continued: true }).text(`₹${Number(fee.amount).toFixed(2)}`, { align: "right" });
    doc.moveDown().font("Helvetica-Bold").text(`Total: ₹${Number(fee.amount).toFixed(2)}`, { align: "right" });
    doc.font("Helvetica").text(`Paid: ₹${Number(fee.paidAmount || 0).toFixed(2)}`, { align: "right" });
    doc.font("Helvetica-Bold").fillColor("#1d4ed8").text(`Balance due: ₹${Math.max(0, Number(fee.amount) - Number(fee.paidAmount || 0)).toFixed(2)}`, { align: "right" });
    doc.moveDown(2).fillColor("#64748b").font("Helvetica").fontSize(9).text("This invoice is a payment request. A separate receipt is issued after payment is received.");
    doc.end();
  } catch (error) { return serverError(res, error, "Unable to generate fee invoice."); }
};
