const nodemailer = require("nodemailer");

let cachedTransporter = null;
let cachedFingerprint = "";

function getSmtpConfig() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !Number.isFinite(port) || !user || !pass) {
    throw new Error(
      "SMTP is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM in server/.env."
    );
  }

  return {
    host,
    port,
    secure:
      String(process.env.SMTP_SECURE || "").toLowerCase() === "true" ||
      port === 465,
    auth: { user, pass },
  };
}

function getTransporter() {
  const config = getSmtpConfig();
  const fingerprint = JSON.stringify({
    host: config.host,
    port: config.port,
    secure: config.secure,
    user: config.auth.user,
  });

  if (!cachedTransporter || cachedFingerprint !== fingerprint) {
    cachedTransporter = nodemailer.createTransport(config);
    cachedFingerprint = fingerprint;
  }

  return cachedTransporter;
}

async function sendEmail({ to, subject, text, html, from } = {}) {
  if (!to || !String(to).trim()) {
    throw new Error("Email recipient is required.");
  }

  if (!subject || !String(subject).trim()) {
    throw new Error("Email subject is required.");
  }

  if (!text && !html) {
    throw new Error("Email text or HTML content is required.");
  }

  const transporter = getTransporter();
  const result = await transporter.sendMail({
    from: from || process.env.EMAIL_FROM || process.env.SMTP_USER,
    to: String(to).trim(),
    subject: String(subject).trim(),
    ...(text ? { text } : {}),
    ...(html ? { html } : {}),
  });

  return {
    success: true,
    messageId: result.messageId,
    accepted: result.accepted,
    rejected: result.rejected,
  };
}

async function verifyEmailConnection() {
  return getTransporter().verify();
}

module.exports = {
  sendEmail,
  verifyEmailConnection,
};
