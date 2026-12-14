
const API = "http://127.0.0.1:4000";

async function login(email, password, label) {
  const response = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });

  const data = await response.json();

  if (!response.ok || !data.token || !data.owner?.id) {
    throw new Error(`${label} login failed: ${data.message || response.status}`);
  }

  console.log(`${label} login: PASS`);
  return { token: data.token, ownerId: data.owner.id };
}

async function main() {
  console.log("\n=== AETHERPULSE CROSS-ACCOUNT SECURITY TEST ===\n");

  const aEmail = process.env.AETHER_A_EMAIL;
  const aPassword = process.env.AETHER_A_PASSWORD;
  const bEmail = process.env.AETHER_B_EMAIL;
  const bPassword = process.env.AETHER_B_PASSWORD;

  if (!aEmail || !aPassword || !bEmail || !bPassword) {
    throw new Error("Account credentials are missing.");
  }

  const accountA = await login(aEmail, aPassword, "Original account");
  const accountB = await login(bEmail, bPassword, "Test Owner account");

  const response = await fetch(
    `${API}/api/wills/${encodeURIComponent(accountA.ownerId)}`,
    {
      headers: { Authorization: `Bearer ${accountB.token}` }
    }
  );

  const result = await response.json();

  console.log("\nCross-account HTTP status:", response.status);
  console.log("Server response:", result.message || "No message");

  if (response.status === 403) {
    console.log("\nPASS: Test Owner cannot access the original account's wills.");
  } else {
    console.log("\nFAIL OR INCONCLUSIVE: Cross-account test did not return 403.");
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error("\nTEST ERROR:", error.message);
  process.exitCode = 1;
});

