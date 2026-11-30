const mongoose = require("mongoose");

const payrollRecordSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  period: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/, index: true },
  basicPay: { type: Number, required: true, min: 0 },
  allowances: { type: Number, default: 0, min: 0 },
  deductions: { type: Number, default: 0, min: 0 },
  netPay: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["draft", "approved", "paid"], default: "draft", index: true },
  paidAt: { type: Date, default: null },
  notes: { type: String, trim: true, maxlength: 1000, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

payrollRecordSchema.index({ employee: 1, period: 1 }, { unique: true });
module.exports = mongoose.models.PayrollRecord || mongoose.model("PayrollRecord", payrollRecordSchema);
