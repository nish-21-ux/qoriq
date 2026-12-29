"use client";

import { useEffect, useState } from "react";

const API = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:4000");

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
    if (!token) { setError("Reset token is missing. Please request a new link."); return; }
    if (password.length < 8) { setError("Password must contain at least 8 characters."); return; }
    if (password !== confirmPassword) { setError("Passwords do not match."); return; }

    setLoading(true);
    try {
      const response = await fetch(`${API}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Password reset failed.");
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
    <main className="q-auth-shell">
      <div className="q-auth-orbit q-auth-orbit-one" />
      <div className="q-auth-orbit q-auth-orbit-two" />
      <section className="q-auth-card q-auth-card-wide">
        <a className="q-auth-brand" href="/" aria-label="QORIQ sign in">
          <span className="q-auth-mark">Q</span>
          <span><strong>QORIQ</strong><small>DECENTRALIZED LEGACY</small></span>
        </a>
        <div className="q-auth-kicker"><span /> CREDENTIAL UPDATE</div>
        <h1>Set new credentials.</h1>
        <p className="q-auth-copy">Choose a new password for your QORIQ owner account. Use at least eight characters.</p>

        <form className="q-auth-form" onSubmit={submit}>
          <label htmlFor="new-password">NEW PASSWORD</label>
          <input id="new-password" type="password" required minLength={8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />
          <label htmlFor="confirm-password" className="q-auth-second-label">CONFIRM PASSWORD</label>
          <input id="confirm-password" type="password" required minLength={8} maxLength={128} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" placeholder="Enter your password again" />
          {message && <p className="q-auth-feedback success" role="status">{message}</p>}
          {error && <p className="q-auth-feedback error" role="alert">{error}</p>}
          <button type="submit" disabled={loading || !token}>{loading ? "UPDATING CREDENTIALSâ€¦" : "UPDATE PASSWORD"}<span>â†—</span></button>
        </form>

        {!token && <p className="q-auth-token-note">No reset token detected. Request a fresh link to continue.</p>}
        <a className="q-auth-back" href="/">â† RETURN TO SIGN IN</a>
        <div className="q-auth-foot"><span>QORIQ SECURITY</span><span>OWNER ACCESS / 02</span></div>
      </section>
    </main>
  );
}
