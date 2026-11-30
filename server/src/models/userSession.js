const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  refreshTokenHash: { type: String, required: true, unique: true, select: false },
  userAgent: { type: String, default: "" },
  ipAddress: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
  lastUsedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  revokedAt: { type: Date, default: null, index: true },
}, { timestamps: true });
schema.index({ user: 1, revokedAt: 1, lastUsedAt: -1 });
module.exports = mongoose.models.UserSession || mongoose.model("UserSession", schema);
