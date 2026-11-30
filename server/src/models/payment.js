const mongoose = require("mongoose");
const crypto = require("crypto");

const paymentSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },

    fee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Fee",
      required: true,
      index: true,
    },

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },

    amount: {
      type: Number,
      required: true,
      min: [0.01, "Payment amount must be greater than zero"],
    },

    paymentMethod: {
      type: String,
      enum: [
        "cash",
        "bank_transfer",
        "upi",
        "card",
        "online",
        "cheque",
        "other",
      ],
      required: true,
    },

    transactionReference: {
      type: String,
      trim: true,
      maxlength: 150,
      default: "",
    },

    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    receivedAt: {
      type: Date,
      default: Date.now,
    },

    status: {
      type: String,
      enum: ["completed", "reversed"],
      default: "completed",
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

paymentSchema.pre("validate", function () {
  if (!this.receiptNumber) {
    this.receiptNumber =
      `PAY-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  }
});

paymentSchema.index({ fee: 1, receivedAt: -1 });
paymentSchema.index({ student: 1, receivedAt: -1 });
// A single Razorpay payment ID may be recorded only once, even under concurrent callbacks.
paymentSchema.index(
  { transactionReference: 1 },
  { unique: true, partialFilterExpression: { paymentMethod: "online" } }
);

module.exports =
  mongoose.models.Payment ||
  mongoose.model("Payment", paymentSchema);