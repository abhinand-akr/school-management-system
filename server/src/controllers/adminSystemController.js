const mongoose = require("mongoose");

exports.getSystemStatus = async (req, res) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ success: false, message: "Administrator access is required." });
  }

  const smtpConfigured = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_PORT &&
    process.env.SMTP_USER && process.env.SMTP_PASS && process.env.EMAIL_FROM
  );
  const razorpayConfigured = Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );
  const openAiConfigured = Boolean(process.env.OPENAI_API_KEY);

  return res.status(200).json({
    success: true,
    services: {
      api: { status: "available", label: "Express API" },
      database: {
        status: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
        label: "MongoDB",
      },
      email: { status: smtpConfigured ? "configured" : "needs_setup", label: "SMTP email" },
      ai: { status: openAiConfigured ? "configured" : "needs_setup", label: "OpenAI assistant" },
      payments: { status: razorpayConfigured ? "configured" : "needs_setup", label: "Razorpay online payments" },
      clientUrl: { status: process.env.CLIENT_URL ? "configured" : "default", label: "Frontend URL" },
    },
    note: "This screen reports configuration presence only; it does not send test email or real payment requests.",
  });
};
