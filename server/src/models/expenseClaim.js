const mongoose = require("mongoose");

const expenseClaimSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  programName: { type: String, required: true, trim: true, maxlength: 180, index: true },
  category: { type: String, enum: ["school_program", "travel", "supplies", "training", "communication", "maintenance", "other"], default: "school_program" },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  amount: { type: Number, required: true, min: 0.01 },
  expenseDate: { type: Date, required: true },
  receiptUrl: { type: String, trim: true, maxlength: 1000, default: "" },
  status: { type: String, enum: ["submitted", "approved", "rejected", "reimbursed"], default: "submitted", index: true },
  reviewNote: { type: String, trim: true, maxlength: 1000, default: "" },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null },
  reimbursedAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.models.ExpenseClaim || mongoose.model("ExpenseClaim", expenseClaimSchema);
