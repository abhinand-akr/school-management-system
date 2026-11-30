const mongoose = require("mongoose");
const AuditLog = require("../models/auditLog");

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Log authenticated mutations without recording request bodies, passwords,
 * uploaded document contents, payment credentials, or other sensitive values.
 * Audit failures never change the result of the business request.
 */
function auditMutations(req, res, next) {
  if (!MUTATION_METHODS.has(req.method) || !req.user) return next();

  const actorId = req.user.userId || req.user.id || req.user._id;
  const actor = mongoose.isValidObjectId(actorId) ? actorId : null;
  const method = req.method;
  const path = String(req.originalUrl || req.path || "").split("?")[0].slice(0, 500);
  const role = String(req.user.role || "unknown").slice(0, 40);
  const ipAddress = String(req.ip || req.socket?.remoteAddress || "").slice(0, 80);
  const userAgent = String(req.get("user-agent") || "").slice(0, 300);

  res.once("finish", () => {
    AuditLog.create({
      actor,
      actorRole: role,
      action: `${method} ${path}`.slice(0, 300),
      method,
      path,
      statusCode: res.statusCode,
      ipAddress,
      userAgent,
    }).catch((error) => {
      // Do not fail or disrupt user-facing requests if the audit store is down.
      console.error("Audit log write failed:", error.message);
    });
  });

  return next();
}

module.exports = auditMutations;
