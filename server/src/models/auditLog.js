const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    actorRole: { type: String, trim: true, maxlength: 40, default: "unknown", index: true },
    action: { type: String, required: true, trim: true, maxlength: 300 },
    method: { type: String, required: true, enum: ["POST", "PUT", "PATCH", "DELETE"] },
    path: { type: String, required: true, trim: true, maxlength: 500 },
    statusCode: { type: Number, required: true, min: 100, max: 599, index: true },
    ipAddress: { type: String, trim: true, maxlength: 80, default: "" },
    userAgent: { type: String, trim: true, maxlength: 300, default: "" },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actorRole: 1, createdAt: -1 });

module.exports = mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
