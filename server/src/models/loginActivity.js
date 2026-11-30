const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  email: { type: String, trim: true, lowercase: true, default: "" },
  role: { type: String, default: "unknown" },
  outcome: { type: String, enum: ["success", "failure"], required: true, index: true },
  ipAddress: { type: String, default: "" },
  userAgent: { type: String, default: "" },
  attemptedAt: { type: Date, default: Date.now, index: true },
}, { timestamps: true });
schema.index({ attemptedAt: -1, outcome: 1 });
module.exports = mongoose.models.LoginActivity || mongoose.model("LoginActivity", schema);
