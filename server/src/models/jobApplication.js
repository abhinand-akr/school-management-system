const mongoose = require("mongoose");

const jobApplicationSchema = new mongoose.Schema({
  opening: { type: mongoose.Schema.Types.ObjectId, ref: "JobOpening", required: true, index: true },
  applicantName: { type: String, required: true, trim: true, maxlength: 150 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  phone: { type: String, required: true, trim: true, maxlength: 30 },
  coverLetter: { type: String, trim: true, maxlength: 5000, default: "" },
  resumeUrl: { type: String, trim: true, maxlength: 1000, default: "" },
  yearsExperience: { type: Number, min: 0, max: 60, default: 0 },
  status: { type: String, enum: ["received", "shortlisted", "interview", "offered", "hired", "rejected"], default: "received", index: true },
  reviewNote: { type: String, trim: true, maxlength: 2000, default: "" },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true });

jobApplicationSchema.index({ opening: 1, email: 1 }, { unique: true });
module.exports = mongoose.models.JobApplication || mongoose.model("JobApplication", jobApplicationSchema);
