const mongoose = require("mongoose");

const noticeSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  body: { type: String, required: true, trim: true, maxlength: 10000 },
  audience: { type: [String], enum: ["all", "admin", "principal", "hr", "clerk", "teacher", "student", "parent"], default: ["all"] },
  priority: { type: String, enum: ["normal", "important", "urgent"], default: "normal" },
  status: { type: String, enum: ["draft", "published", "archived"], default: "published", index: true },
  publishedAt: { type: Date, default: Date.now },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

noticeSchema.index({ status: 1, publishedAt: -1 });
module.exports = mongoose.models.Notice || mongoose.model("Notice", noticeSchema);
