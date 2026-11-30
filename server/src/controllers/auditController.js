const AuditLog = require("../models/auditLog");

exports.getAuditLogs = async (req, res) => {
  try {
    if (req.user?.role !== "admin") {
      return res.status(403).json({ success: false, message: "Administrator access is required." });
    }

    const parsedLimit = Number.parseInt(req.query.limit || "100", 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(200, Math.max(1, parsedLimit)) : 100;
    const filter = {};

    if (req.query.role) filter.actorRole = String(req.query.role).slice(0, 40);
    if (req.query.method && ["POST", "PUT", "PATCH", "DELETE"].includes(String(req.query.method).toUpperCase())) {
      filter.method = String(req.query.method).toUpperCase();
    }
    if (req.query.status === "failed") filter.statusCode = { $gte: 400 };
    if (req.query.status === "successful") filter.statusCode = { $lt: 400 };

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate("actor", "name email role")
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return res.status(200).json({ success: true, count: logs.length, total, logs });
  } catch (error) {
    console.error("Audit logs error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load audit logs." });
  }
};
