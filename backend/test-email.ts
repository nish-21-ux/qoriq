import "dotenv/config";
import { sendPasswordResetEmail } from "./src/services/emailService";

async function main() {
  console.log("Starting QORIQ email test...");
  console.log("Recipient: nish.saxena21@gmail.com");

  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("Email test timed out after 25 seconds")), 25000)
  );

  try {
    await Promise.race([
      sendPasswordResetEmail(
        "nish.saxena21@gmail.com",
        "https://example.com/qoriq-email-test"
      ),
      timeout,
    ]);

    console.log("QORIQ EMAIL TEST: SUCCESS");
  } catch (error) {
    console.error("QORIQ EMAIL TEST FAILED:");
    console.error(error);
    process.exitCode = 1;
  }
}

main();
