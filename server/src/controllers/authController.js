const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/user");
const LoginActivity = require("../models/loginActivity");
const UserSession = require("../models/userSession");
const { sendEmail } = require("../services/emailService");

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

async function recordLogin(req, details) {
  try { await LoginActivity.create({ ...details, ipAddress: String(req.headers["x-forwarded-for"] || req.ip || "").split(",")[0].trim(), userAgent: String(req.headers["user-agent"] || "").slice(0, 500) }); }
  catch (error) { console.error("Login activity log failed:", error.message); }
}

function hashToken(value) { return crypto.createHash("sha256").update(value).digest("hex"); }

function getClientUrl(req) {
  if (process.env.CLIENT_URL && process.env.CLIENT_URL !== "http://localhost:5173") {
    return process.env.CLIENT_URL.replace(/\/$/, "");
  }
  const origin = req.headers.origin || req.headers.referer;
  if (origin) {
    try {
      const parsed = new URL(origin);
      return `${parsed.protocol}//${parsed.host}`;
    } catch {
      // ignore
    }
  }
  return String(process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
}

async function createSession(req, user) {
  const refreshToken = crypto.randomBytes(48).toString("hex");
  const session = await UserSession.create({
    user: user._id,
    refreshTokenHash: hashToken(refreshToken),
    userAgent: String(req.headers["user-agent"] || "").slice(0, 500),
    ipAddress: String(req.headers["x-forwarded-for"] || req.ip || "").split(",")[0].trim(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  return { session, refreshToken };
}

function signAccessToken(user, sessionId) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters.");
  }
  return jwt.sign(
    { userId: user._id, role: user.role, sid: sessionId },
    process.env.JWT_SECRET,
    { expiresIn: "15m", issuer: "school-erp", audience: "school-erp-users" }
  );
}

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, loginId: user.loginId || "", role: user.role };
}

const login = async (req, res) => {
  try {
    const identifier = String(req.body?.email || req.body?.identifier || "").trim();
    const normalizedEmail = identifier.toLowerCase();
    const normalizedLoginId = identifier.toUpperCase();
    const password = String(req.body?.password || "");
    if (!identifier || !password) return res.status(400).json({ success: false, message: "Email / Login ID and password are required." });
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET must be configured with at least 32 characters.");

    const user = await User.findOne({ $or: [{ email: normalizedEmail }, { loginId: normalizedLoginId }], deletedAt: null }).select("+password +failedLoginAttempts +lockUntil");
    if (!user) { await recordLogin(req, { email: normalizedEmail, outcome: "failure" }); return res.status(401).json({ success: false, message: "Invalid email / Login ID or password." }); }
    if (user.isActive === false) return res.status(403).json({ success: false, message: "This account is inactive. Contact your school administrator." });
    if (user.lockUntil && user.lockUntil > new Date()) {
      return res.status(423).json({ success: false, message: "Account temporarily locked after repeated failed attempts. Try again later." });
    }

    const correct = await bcrypt.compare(password, user.password);
    if (!correct) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
        user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
        user.failedLoginAttempts = 0;
      }
      await user.save();
      await recordLogin(req, { user: user._id, email: user.email, role: user.role, outcome: "failure" });
      return res.status(401).json({ success: false, message: "Invalid email / Login ID or password." });
    }

    user.failedLoginAttempts = 0;
    user.lockUntil = null;


    const otp = String(crypto.randomInt(100000, 1000000));
    user.loginOtpHash = hashToken(otp);
    user.loginOtpExpires = new Date(Date.now() + 5 * 60 * 1000);
    user.loginOtpAttempts = 0;
    await user.save();
    await sendEmail({
      to: user.email,
      subject: "Your School Management System login code",
      text: `Your login verification code is ${otp}. It expires in 5 minutes. If you did not try to sign in, ignore this email.`,
      html: `<p>Your School Management System login code is:</p><h2>${otp}</h2><p>This code expires in 5 minutes. Do not share it with anyone.</p>`,
    });
    await recordLogin(req, { user: user._id, email: user.email, role: user.role, outcome: "password_verified_otp_sent" });
    return res.status(200).json({ success: true, otpRequired: true, otpEmail: user.email, message: "A verification code has been sent to your registered email address." });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to sign in right now. Please check your email and password." });
  }
};


const verifyLoginOtp = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const otp = String(req.body?.otp || "").trim();
    if (!email || !/^\d{6}$/.test(otp)) return res.status(400).json({ success: false, message: "Enter the six-digit code sent to your email." });
    const user = await User.findOne({ email, isActive: true, deletedAt: null }).select("+loginOtpHash +loginOtpExpires +loginOtpAttempts");
    if (!user || !user.loginOtpHash || !user.loginOtpExpires || user.loginOtpExpires <= new Date()) return res.status(401).json({ success: false, message: "The verification code has expired. Sign in again to request a new code." });
    if ((user.loginOtpAttempts || 0) >= 5) { user.loginOtpHash = undefined; user.loginOtpExpires = undefined; await user.save(); return res.status(429).json({ success: false, message: "Too many incorrect codes. Sign in again to request a new code." }); }
    if (hashToken(otp) !== user.loginOtpHash) { user.loginOtpAttempts = (user.loginOtpAttempts || 0) + 1; await user.save(); return res.status(401).json({ success: false, message: "Incorrect verification code." }); }
    user.loginOtpHash = undefined; user.loginOtpExpires = undefined; user.loginOtpAttempts = 0; await user.save();
    const { session, refreshToken } = await createSession(req, user);
    const token = signAccessToken(user, session._id);
    await recordLogin(req, { user: user._id, email, role: user.role, outcome: "success" });
    return res.json({ success: true, message: "Login verified successfully.", token, refreshToken, sessionId: session._id, user: publicUser(user) });
  } catch (error) { console.error("OTP verification error:", error.message); return res.status(500).json({ success: false, message: "Unable to verify the login code." }); }
};

const requestAccountActivation = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: "Enter the email address registered by your institution." });
    const generic = { success: true, message: "If an account is awaiting activation for that email, an activation link will be sent." };
    const user = await User.findOne({ email, isActive: false, activationPending: true, deletedAt: null }).select("+accountActivationToken +accountActivationExpires");
    if (!user) return res.json(generic);
    const rawToken = crypto.randomBytes(32).toString("hex");
    user.accountActivationToken = hashToken(rawToken);
    user.accountActivationExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await user.save();
    const clientUrl = getClientUrl(req);
    const activationUrl = `${clientUrl}/?activateToken=${encodeURIComponent(rawToken)}`;
    await sendEmail({ to: user.email, subject: "Activate your School Management System account", text: `Hello ${user.name}, your Login ID is ${user.loginId || user.email}. Set your password using this link within 7 days: ${activationUrl}`, html: `<p>Hello ${String(user.name || "").replace(/[&<>"']/g, "")},</p><p>Set your password using the link below. It expires in 7 days.</p><p><a href="${activationUrl}">Activate account / Create password</a></p>` });
    return res.json(generic);
  } catch (error) { console.error("Activation request error:", error.message); return res.status(500).json({ success: false, message: "Unable to send an activation link right now." }); }
};

const refreshAccessToken = async (req, res) => {
  try {
    const rawToken = String(req.body?.refreshToken || "");
    if (!rawToken || rawToken.length > 256) return res.status(401).json({ success: false, message: "Refresh token is required." });
    const tokenHash = hashToken(rawToken);
    const session = await UserSession.findOne({ refreshTokenHash: tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } }).select("+refreshTokenHash");
    if (!session) return res.status(401).json({ success: false, message: "Your session has expired or been revoked. Please sign in again." });
    const user = await User.findById(session.user);
    if (!user || !user.isActive) { session.revokedAt = new Date(); await session.save(); return res.status(401).json({ success: false, message: "This account is inactive." }); }
    const nextRefreshToken = crypto.randomBytes(48).toString("hex");
    session.refreshTokenHash = hashToken(nextRefreshToken);
    session.lastUsedAt = new Date();
    await session.save();
    return res.json({ success: true, token: signAccessToken(user, session._id), refreshToken: nextRefreshToken });
  } catch (error) { return res.status(401).json({ success: false, message: "Unable to refresh session. Sign in again." }); }
};

const logout = async (req, res) => {
  try {
    if (req.user?.sid) await UserSession.updateOne({ _id: req.user.sid, user: req.user.userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    return res.json({ success: true, message: "Session signed out." });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to sign out this session." }); }
};

const getMySessions = async (req, res) => {
  try {
    const sessions = await UserSession.find({ user: req.user.userId, revokedAt: null, expiresAt: { $gt: new Date() } }).select("userAgent ipAddress createdAt lastUsedAt expiresAt").sort({ lastUsedAt: -1 }).lean();
    return res.json({ success: true, sessions });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to load active sessions." }); }
};

const revokeMySession = async (req, res) => {
  try {
    if (!req.params.id || !/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ success: false, message: "Invalid session ID." });
    const result = await UserSession.updateOne({ _id: req.params.id, user: req.user.userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    if (!result.modifiedCount) return res.status(404).json({ success: false, message: "Active session not found." });
    return res.json({ success: true, message: "Session revoked." });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to revoke session." }); }
};

const activateAccount = async (req, res) => {
  try {
    const token = String(req.body?.token || "");
    const password = String(req.body?.password || "");
    if (!token || token.length > 256) return res.status(400).json({ success: false, message: "A valid activation token is required." });
    if (password.length < 8 || password.length > 128) return res.status(400).json({ success: false, message: "Password must be between 8 and 128 characters." });
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({ accountActivationToken: tokenHash, accountActivationExpires: { $gt: new Date() }, isActive: false, activationPending: true, deletedAt: null }).select("+password +accountActivationToken +accountActivationExpires");
    if (!user) return res.status(400).json({ success: false, message: "This activation link is invalid or has expired. Contact the school office." });
    user.password = await bcrypt.hash(password, 12);
    user.isActive = true;
    user.activationPending = false;
    user.accountActivationToken = undefined;
    user.accountActivationExpires = undefined;
    await user.save();
    return res.json({ success: true, message: "Account activated. You can now sign in." });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to activate this account." }); }
};

const forgotPassword = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) return res.status(400).json({ success: false, message: "Enter a valid email address." });
    const genericResponse = { success: true, message: "If an active account exists for that email, a password reset link will be sent." };
    const user = await User.findOne({ email, isActive: true });
    if (!user) return res.status(200).json(genericResponse);
    const rawToken = crypto.randomBytes(32).toString("hex");
    user.passwordResetToken = crypto.createHash("sha256").update(rawToken).digest("hex");
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    const clientUrl = getClientUrl(req);
    const resetUrl = `${clientUrl}/?resetToken=${encodeURIComponent(rawToken)}`;
    try {
      await sendEmail({ to: user.email, subject: "Reset your School Management System password", text: `Hello ${user.name},\n\nUse this link to reset your password within 30 minutes:\n${resetUrl}\n\nIf you did not request this, ignore this email.`, html: `<p>Hello ${String(user.name || "user").replace(/[&<>"']/g, "")},</p><p>Use this link to reset your password. It expires in 30 minutes.</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, ignore this email.</p>` });
    } catch (error) { user.passwordResetToken = undefined; user.passwordResetExpires = undefined; await user.save(); throw error; }
    return res.status(200).json(genericResponse);
  } catch (error) {
    console.error("Forgot password error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to send a password reset email right now." });
  }
};

const resetPassword = async (req, res) => {
  try {
    const token = String(req.body?.token || "");
    const password = String(req.body?.password || "");
    if (!token || token.length > 256) return res.status(400).json({ success: false, message: "A valid reset token is required." });
    if (password.length < 8 || password.length > 128) return res.status(400).json({ success: false, message: "Password must be between 8 and 128 characters." });
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({ passwordResetToken: tokenHash, passwordResetExpires: { $gt: new Date() }, isActive: true }).select("+passwordResetToken +passwordResetExpires +password");
    if (!user) return res.status(400).json({ success: false, message: "This reset link is invalid or has expired. Request a new one." });
    user.password = await bcrypt.hash(password, 12);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();
    return res.status(200).json({ success: true, message: "Password reset successfully. You can now sign in with your new password." });
  } catch (error) {
    console.error("Reset password error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to reset the password right now." });
  }
};

module.exports = { login, verifyLoginOtp, requestAccountActivation, refreshAccessToken, logout, getMySessions, revokeMySession, activateAccount, forgotPassword, resetPassword };
