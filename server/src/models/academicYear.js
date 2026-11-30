const mongoose = require("mongoose");
const academicYearSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true, match: /^\d{4}-\d{4}$/ },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  status: { type: String, enum: ["planned", "current", "completed"], default: "planned", index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });
academicYearSchema.pre("validate", function () { if (this.endDate <= this.startDate) this.invalidate("endDate", "End date must be after start date."); });
module.exports = mongoose.models.AcademicYear || mongoose.model("AcademicYear", academicYearSchema);
