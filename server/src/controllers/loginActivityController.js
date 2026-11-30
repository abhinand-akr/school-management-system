const LoginActivity = require("../models/loginActivity");
exports.getLoginActivity = async (req, res) => {
  try {
    const limit = Math.min(250, Math.max(1, Number(req.query.limit) || 100));
    const rows = await LoginActivity.find().populate("user", "name email role").sort({ attemptedAt: -1 }).limit(limit).lean();
    return res.json({ success: true, activities: rows });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to load login activity." }); }
};
