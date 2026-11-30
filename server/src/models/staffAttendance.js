const mongoose = require("mongoose");

const staffAttendanceSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  date: { type: Date, required: true, index: true },
  status: { type: String, enum: ["present", "absent", "late", "leave"], required: true },
  notes: { type: String, trim: true, maxlength: 500, default: "" },
  workLocation: { type: String, trim: true, maxlength: 200, default: "" },
  checkInTime: { type: String, default: "" },
  checkOutTime: { type: String, default: "" },
  markedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

staffAttendanceSchema.index({ employee: 1, date: 1 }, { unique: true });
module.exports = mongoose.models.StaffAttendance || mongoose.model("StaffAttendance", staffAttendanceSchema);
