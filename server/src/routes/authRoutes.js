const express = require("express");
const { login, verifyLoginOtp, requestAccountActivation, refreshAccessToken, logout, getMySessions, revokeMySession, activateAccount, forgotPassword, resetPassword } = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const router = express.Router();

// Small per-process limiter; use a shared Redis store when deploying multiple instances.
const buckets = new Map();
function limitAuthRequests(req, res, next) {
  const key = `${req.ip}:${req.path}`;
  const now = Date.now();
  const bucket = buckets.get(key) || { count: 0, resetAt: now + 15 * 60 * 1000 };
  if (now > bucket.resetAt) { bucket.count = 0; bucket.resetAt = now + 15 * 60 * 1000; }
  bucket.count += 1; buckets.set(key, bucket);
  if (bucket.count > (req.path === "/login" ? 10 : 20)) return res.status(429).json({ success: false, message: "Too many authentication requests. Please wait and try again." });
  next();
}
router.post("/login", limitAuthRequests, login);
router.post("/verify-login-otp", limitAuthRequests, verifyLoginOtp);
router.post("/request-activation", limitAuthRequests, requestAccountActivation);
router.post("/refresh", limitAuthRequests, refreshAccessToken);
router.post("/logout", protect, logout);
router.get("/sessions", protect, getMySessions);
router.delete("/sessions/:id", protect, revokeMySession);
router.post("/activate-account", limitAuthRequests, activateAccount);
router.post("/forgot-password", limitAuthRequests, forgotPassword);
router.post("/reset-password", limitAuthRequests, resetPassword);
module.exports = router;
