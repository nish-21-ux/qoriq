"use client";

import { useState } from "react";

const API = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:4000");

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch(`${API}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Request failed.");
      setMessage(data.message || "If an account exists for that email, a reset link has been sent.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to connect to QORIQ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="q-auth-shell">
      <div className="q-auth-orbit q-auth-orbit-one" />
      <div className="q-auth-orbit q-auth-orbit-two" />
      <section className="q-auth-card">
        <a className="q-auth-brand" href="/" aria-label="QORIQ sign in">
          <span className="q-auth-mark">Q</span>
          <span><strong>QORIQ</strong><small>DECENTRALIZED LEGACY</small></span>
        </a>
        <div className="q-auth-kicker"><span /> ACCOUNT RECOVERY</div>
        <h1>Recover access.</h1>
        <p className="q-auth-copy">Enter the email associated with your owner account. If an account exists, weâ€™ll send a secure password reset link.</p>

        <form className="q-auth-form" onSubmit={submit}>
          <label htmlFor="recovery-email">EMAIL ADDRESS</label>
          <input id="recovery-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" />
          {message && <p className="q-auth-feedback success" role="status">{message}</p>}
          {error && <p className="q-auth-feedback error" role="alert">{error}</p>}
          <button type="submit" disabled={loading}>{loading ? "SENDING REQUESTâ€¦" : "SEND RESET LINK"}<span>â†—</span></button>
        </form>

        <a className="q-auth-back" href="/">â† RETURN TO SIGN IN</a>
        <div className="q-auth-foot"><span>QORIQ SECURITY</span><span>OWNER ACCESS / 01</span></div>
      </section>
    </main>
  );
}
