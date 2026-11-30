const mongoose = require("mongoose");
const crypto = require("crypto");

const feeSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, unique: true, index: true },
    invoiceDate: { type: Date, default: Date.now },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: [true, "Fee title is required"],
      trim: true,
      maxlength: 150,
    },

    category: {
      type: String,
      enum: [
        "tuition",
        "admission",
        "examination",
        "transport",
        "library",
        "other",
      ],
      default: "tuition",
      required: true,
    },

    academicYear: {
      type: String,
      required: true,
      trim: true,
      match: [/^\d{4}-\d{4}$/, "Use YYYY-YYYY format"],
    },

    amount: {
      type: Number,
      required: true,
      min: [0.01, "Fee amount must be greater than zero"],
    },

    paidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    dueDate: {
      type: Date,
      required: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    status: {
      type: String,
      enum: ["pending", "partial", "paid", "overdue", "cancelled"],
      default: "pending",
      index: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

feeSchema.virtual("balanceAmount").get(function () {
  return Math.max(
    0,
    Number((this.amount - this.paidAmount).toFixed(2))
  );
});

feeSchema.pre("validate", function () {
  if (!this.invoiceNumber) this.invoiceNumber = `INV-${new Date().getFullYear()}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  if (this.paidAmount > this.amount) {
    this.invalidate(
      "paidAmount",
      "Paid amount cannot exceed the total fee"
    );
  }
});

feeSchema.pre("save", function () {
  if (this.status === "cancelled") return;

  const amount = Number(this.amount);
  const paid = Number(this.paidAmount || 0);

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const dueDate = new Date(this.dueDate);
  dueDate.setUTCHours(0, 0, 0, 0);

  if (paid >= amount) {
    this.status = "paid";
  } else if (dueDate < today) {
    this.status = "overdue";
  } else if (paid > 0) {
    this.status = "partial";
  } else {
    this.status = "pending";
  }
});

feeSchema.index({ student: 1, academicYear: 1 });
feeSchema.index({ dueDate: 1, status: 1 });

module.exports =
  mongoose.models.Fee || mongoose.model("Fee", feeSchema);