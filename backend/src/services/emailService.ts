import { OAuth2Client } from "google-auth-library";
import { google } from "googleapis";

export async function sendPasswordResetEmail(
  recipient: string,
  resetUrl: string
): Promise<void> {
  const required = [
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REDIRECT_URI",
    "GOOGLE_REFRESH_TOKEN",
    "SMTP_USER",
  ];

  for (const key of required) {
    if (!process.env[key]) {
      throw new Error(`Missing email configuration: ${key}`);
    }
  }

  const oauth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );

  oauth2Client.setCredentials({
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
  });

  const gmail = google.gmail({ version: "v1", auth: oauth2Client });

  const sender = process.env.SMTP_USER;

  const message = [
    `From: QORIQ Security <${sender}>`,
    `To: ${recipient}`,
    "Subject: Reset your QORIQ password",
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "",
    `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#171717">
      <h2>QORIQ</h2>
      <h3>Password reset requested</h3>
      <p>We received a request to reset your QORIQ account password.</p>
      <p><a href="${resetUrl}" style="display:inline-block;padding:13px 22px;background:#111;color:#fff;text-decoration:none">Reset password</a></p>
      <p>This link expires in 15 minutes.</p>
      <p>If you did not request this, you can safely ignore this email.</p>
      <hr/>
      <small>QORIQ Security - Automated notification</small>
    </div>`,
  ].join("\r\n");

  const raw = Buffer.from(message)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  console.log("QORIQ: Sending through Gmail API...");

  const result = await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw },
  });

  if (!result.data.id) {
    throw new Error("Gmail did not return a message ID.");
  }

  console.log("QORIQ: Gmail accepted the message.");
}
