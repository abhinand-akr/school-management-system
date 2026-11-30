const mongoose = require("mongoose");

const documentRecordSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  category: { type: String, enum: ["identity", "qualification", "employment", "medical", "admission", "proof_of_address", "other"], default: "other" },
  fileName: { type: String, required: true, trim: true, maxlength: 255 },
  mimeType: { type: String, required: true, enum: ["application/pdf", "image/jpeg", "image/png", "text/plain"] },
  fileData: { type: String, required: true, select: false },
  status: { type: String, enum: ["pending", "verified", "rejected"], default: "pending", index: true },
  reviewNote: { type: String, trim: true, maxlength: 1000, default: "" },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.models.DocumentRecord || mongoose.model("DocumentRecord", documentRecordSchema);
