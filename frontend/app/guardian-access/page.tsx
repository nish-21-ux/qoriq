"use client";

import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:4000";
type Session = { guardian: { id: string; name: string; email: string }; will: { id: string; title: string; status: string } };

export default function GuardianAccessPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("Verifying your one-time invitation...");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const invitation = new URLSearchParams(window.location.search).get("token");
    if (!invitation) { setMessage("Invitation token is missing. Ask the owner to send a new link."); return; }
    void (async () => {
      try {
        const response = await fetch(`${API}/api/guardian/auth/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: invitation }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Invitation verification failed.");
        sessionStorage.setItem("qoriq_guardian_token", data.token);
        setToken(data.token);
        setSession({ guardian: data.guardian, will: data.will });
        window.history.replaceState({}, "", "/guardian-access");
        setMessage("Email access verified. This confirms access to the invited email address only.");
      } catch (error) { setMessage(error instanceof Error ? error.message : "Verification failed."); }
    })();
  }, []);

  async function vote(decision: "APPROVE" | "REJECT") {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`${API}/api/guardian/votes`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ decision }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Vote could not be recorded.");
      setDone(true);
      setMessage(`Your ${decision.toLowerCase()} vote was recorded. Quorum: ${data.voting.approvals}/${data.voting.requiredVotes}.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Vote failed."); }
    finally { setBusy(false); }
  }

  return <main style={{ minHeight: "100vh", background: "#090d13", color: "#e8edf5", display: "grid", placeItems: "center", padding: 24, fontFamily: "Arial,sans-serif" }}><section style={{ width: "100%", maxWidth: 620, border: "1px solid #263342", borderRadius: 14, padding: 32, background: "#101722" }}><p style={{ letterSpacing: 3, color: "#7daacb", fontSize: 12 }}>QORIQ / INDEPENDENT GUARDIAN ACCESS</p><h1 style={{ marginTop: 8 }}>Guardian review</h1><p style={{ color: "#aab8c7", lineHeight: 1.6 }}>{message}</p>{session && <><hr style={{ borderColor: "#263342", margin: "24px 0" }}/><p>Guardian: <strong>{session.guardian.name}</strong></p><p>Email: {session.guardian.email}</p><p>Digital will: <strong>{session.will.title}</strong></p><p>Current status: {session.will.status.replaceAll("_", " ")}</p>{session.will.status === "REVIEW_REQUIRED" && !done ? <div style={{ display: "flex", gap: 12, marginTop: 24, flexWrap: "wrap" }}><button disabled={busy} onClick={() => void vote("APPROVE")} style={{ padding: "12px 20px", background: "#164c42", color: "white", border: 0, borderRadius: 6 }}>Approve</button><button disabled={busy} onClick={() => void vote("REJECT")} style={{ padding: "12px 20px", background: "#552b35", color: "white", border: 0, borderRadius: 6 }}>Reject</button></div> : <p style={{ color: "#91a4b7", marginTop: 20 }}>Voting is available only while the will is under formal review. No vote can be cast at this stage.</p>}</>}<p style={{ borderTop: "1px solid #263342", paddingTop: 18, marginTop: 28, fontSize: 12, color: "#93a3b4" }}>INACTIVITY ≠ PROOF OF DEATH. Email verification is not legal identity verification. Guardian approval does not authorize asset release or transfers.</p></section></main>;
}
