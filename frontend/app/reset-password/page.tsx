"use client";

import { useEffect, useState } from "react";

const API = "http://127.0.0.1:4000";

export default function ResetPassword() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") || "");
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!token) {
      setError("Reset token is missing. Please request a new link.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Password reset failed.");
      }

      setMessage("Password updated successfully. You can now sign in.");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reset password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={styles.shell}>
      <section style={styles.card}>
        <div style={styles.logo}>Q</div>
        <p style={styles.eyebrow}>QORIQ SECURITY PROTOCOL</p>
        <h1 style={styles.title}>Create new access.</h1>
        <p style={styles.description}>
          Choose a new password for your QORIQ account.
        </p>

        <form onSubmit={submit}>
          <label style={styles.label}>NEW PASSWORD</label>
          <input
            type="password"
            required
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            style={styles.input}
          />

          <label style={{ ...styles.label, marginTop: "20px" }}>CONFIRM PASSWORD</label>
          <input
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="Enter password again"
            style={styles.input}
          />

          {message && <p role="status" style={styles.success}>{message}</p>}
          {error && <p role="alert" style={styles.error}>{error}</p>}

          <button disabled={loading || !token} style={styles.button}>
            {loading ? "UPDATING..." : "UPDATE PASSWORD →"}
          </button>
        </form>

        <a href="/" style={styles.link}>← RETURN TO SIGN IN</a>
        <p style={styles.footer}>QORIQ SECURITY · 2026</p>
      </section>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  shell: {
    minHeight: "100vh", display: "flex", alignItems: "center",
    justifyContent: "center", background: "#07080d", padding: "24px",
    color: "#f1f1f5", fontFamily: "Arial, sans-serif",
  },
  card: {
    width: "100%", maxWidth: "430px", padding: "42px",
    background: "#10111a", border: "1px solid #292a3a",
    borderRadius: "14px", boxSizing: "border-box",
  },
  logo: {
    width: "42px", height: "42px", display: "grid", placeItems: "center",
    border: "1px solid #8170bd", color: "#c4b5fd",
    fontSize: "22px", fontWeight: 700, borderRadius: "10px",
  },
  eyebrow: { color: "#a99bd7", fontSize: "10px", letterSpacing: "2px", marginTop: "28px" },
  title: { fontSize: "32px", letterSpacing: "-1px", margin: "12px 0" },
  description: { color: "#999bad", fontSize: "13px", lineHeight: 1.7, marginBottom: "30px" },
  label: { display: "block", color: "#b5a5f5", fontSize: "10px", letterSpacing: "1.5px", marginBottom: "10px" },
  input: {
    width: "100%", boxSizing: "border-box", padding: "14px",
    background: "#0b0d15", color: "#fff", border: "1px solid #303244",
    borderRadius: "8px", outline: "none", fontSize: "13px",
  },
  button: {
    width: "100%", marginTop: "24px", padding: "15px",
    background: "#8170bd", color: "#fff", border: 0,
    borderRadius: "8px", fontWeight: 700, letterSpacing: "1px",
    cursor: "pointer",
  },
  success: { color: "#8edbb0", fontSize: "12px", lineHeight: 1.6, marginTop: "18px" },
  error: { color: "#ff7777", fontSize: "12px", marginTop: "18px" },
  link: { display: "block", textAlign: "center", color: "#b5a5f5", fontSize: "11px", textDecoration: "none", marginTop: "28px" },
  footer: { textAlign: "center", color: "#666879", fontSize: "9px", letterSpacing: "1.5px", marginTop: "30px" },
};
