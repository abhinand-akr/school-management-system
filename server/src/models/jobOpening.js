const mongoose = require("mongoose");

const jobOpeningSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 150 },
  department: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  employmentType: { type: String, enum: ["full_time", "part_time", "contract", "temporary"], default: "full_time" },
  location: { type: String, trim: true, default: "School campus" },
  closingDate: { type: Date },
  status: { type: String, enum: ["draft", "published", "closed"], default: "draft", index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

module.exports = mongoose.models.JobOpening || mongoose.model("JobOpening", jobOpeningSchema);
