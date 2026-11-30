
require("dotenv").config();

const {
  verifyEmailConnection,
} = require("./src/services/emailService");

async function verifyEmail() {
  try {
    await verifyEmailConnection();
    console.log("SMTP connection verified successfully.");
  } catch (error) {
    console.error("SMTP verification failed:", error.message);
    process.exitCode = 1;
  }
}

verifyEmail();
