
const fs = require("fs");
const { google } = require("googleapis");

async function main() {
  try {
    const credentials = JSON.parse(
      fs.readFileSync("./credentials/google-desktop-oauth.json", "utf8")
    );

    const config = credentials.installed;

    const client = new google.auth.OAuth2(
      config.client_id,
      config.client_secret,
      "http://localhost"
    );

    const code = fs.readFileSync("./authorization-code.txt", "utf8").trim();

    if (!code) throw new Error("Authorization code file is empty.");

    const { tokens } = await client.getToken(code);

    if (!tokens.refresh_token) {
      throw new Error("No refresh token returned. Authorize again.");
    }

    let env = fs.readFileSync(".env", "utf8");

    env = env.replace(
      /^GOOGLE_REFRESH_TOKEN=.*$/m,
      `GOOGLE_REFRESH_TOKEN="${tokens.refresh_token}"`
    );

    fs.writeFileSync(".env", env);
    fs.unlinkSync("./authorization-code.txt");

    console.log("SUCCESS: Fresh refresh token saved in .env!");
  } catch (error) {
    console.error("TOKEN ERROR:", error.message);
  }
}

main();

