require("dotenv").config();

const { sendEmail } = require("../services/emailService");

async function main() {
  try {
    const result = await sendEmail({
      to: process.env.SMTP_USER,
      subject: "School Management System V2 - Email Test",
      text: "Success! Your School Management System V2 email service is working.",
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2>School Management System V2</h2>
          <p>Your email notification service is working successfully.</p>
          <p>This is a test email sent from your development project.</p>
        </div>
      `,
    });

    console.log("Test email sent successfully.");
    console.log("Message ID:", result.messageId);
  } catch (error) {
    console.error("Test email failed:", error.message);
    process.exitCode = 1;
  }
}

main();