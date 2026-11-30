const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  date: { type: Date, required: true },
  requestedStatus: { type: String, enum: ["present", "absent", "late", "leave"], required: true },
  reason: { type: String, required: true, trim: true, maxlength: 1000 },
  workLocation: { type: String, trim: true, maxlength: 200, default: "" },
  checkInTime: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/, default: "" },
  checkOutTime: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/, default: "" },
  status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null },
  reviewNote: { type: String, trim: true, maxlength: 1000, default: "" },
}, { timestamps: true });
schema.index({ employee: 1, date: 1, status: 1 });
module.exports = mongoose.models.AttendanceRegularization || mongoose.model("AttendanceRegularization", schema);
