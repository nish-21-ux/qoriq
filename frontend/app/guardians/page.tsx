"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const API = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:4000");

type Guardian = { id: string; name: string; email: string; willId: string };
type GuardianVote = { id: string; guardianId: string; decision: string; createdAt: string };
type Will = { id: string; title: string; status: string; guardians: Guardian[]; guardianVotes: GuardianVote[] };
type AuditEvent = { id: string; eventType: string; createdAt: string };

export default function GuardiansPage() {
  const [will, setWill] = useState<Will | null>(null);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [auditWarning, setAuditWarning] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [guardianName, setGuardianName] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [addingGuardian, setAddingGuardian] = useState(false);
  const [addMessage, setAddMessage] = useState("");
  const [inviteBusy, setInviteBusy] = useState<string | null>(null);
  const [inviteMessage, setInviteMessage] = useState("");

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    setError("");
    setAuditWarning("");
    try {
      const token = sessionStorage.getItem("aetherpulse_token");
      const storedOwner = sessionStorage.getItem("aetherpulse_owner");
      if (!token || !storedOwner) throw new Error("Your session has expired. Please log in again.");
      let ownerId = storedOwner;
      try {
        const parsedOwner = JSON.parse(storedOwner);
        if (parsedOwner && typeof parsedOwner.id === "string") ownerId = parsedOwner.id;
      } catch { /* Stored owner is already a plain ID. */ }
      if (!ownerId.trim()) throw new Error("Unable to identify your account.");
      const headers = { Authorization: `Bearer ${token}` };
      const willResponse = await fetch(`${API}/api/wills/${encodeURIComponent(ownerId)}`, { headers });
      if (willResponse.status === 401 || willResponse.status === 403) throw new Error("Your session has expired. Please log in again.");
      if (!willResponse.ok) throw new Error("Could not load your digital will.");
      const willData = await willResponse.json();
      if (willData.success === false) throw new Error(willData.message || "Could not retrieve your digital will.");
      const wills = Array.isArray(willData.wills) ? willData.wills : [];
      const selectedWill = wills.length ? wills[0] : null;
      setWill(selectedWill ? {
        ...selectedWill,
        guardians: Array.isArray(selectedWill.guardians) ? selectedWill.guardians : [],
        guardianVotes: Array.isArray(selectedWill.guardianVotes) ? selectedWill.guardianVotes : [],
      } : null);
      try {
        const auditResponse = await fetch(`${API}/api/audit?limit=10`, { headers });
        if (auditResponse.ok) {
          const auditData = await auditResponse.json();
          setEvents(Array.isArray(auditData.events) ? auditData.events : []);
        } else { setEvents([]); setAuditWarning("Audit history is temporarily unavailable."); }
      } catch { setEvents([]); setAuditWarning("Could not connect to audit history."); }
    } catch (err) {
      setWill(null);
      setEvents([]);
      setError(err instanceof Error ? err.message : "Unable to connect to the QORIQ API.");
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  async function addGuardian(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!will) return;

    setAddingGuardian(true);
    setAddMessage("");
    setError("");

    try {
      const token = sessionStorage.getItem("aetherpulse_token");
      if (!token) throw new Error("Your session has expired. Please log in again.");

      const response = await fetch(
        `${API}/api/wills/${encodeURIComponent(will.id)}/guardians`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: guardianName.trim(),
            email: guardianEmail.trim(),
          }),
        }
      );

      const data = await response.json();
      if (!response.ok || data.success !== true) {
        throw new Error(data.message || "Could not register guardian.");
      }

      setGuardianName("");
      setGuardianEmail("");
      setAddMessage("Guardian registered successfully.");
      await loadData(true);
    } catch (err) {
      setAddMessage(err instanceof Error ? err.message : "Guardian registration failed.");
    } finally {
      setAddingGuardian(false);
    }
  }
  async function inviteGuardian(guardianId: string) {
    if (!will) return;
    setInviteBusy(guardianId);
    setInviteMessage("");
    try {
      const token = sessionStorage.getItem("aetherpulse_token");
      if (!token) throw new Error("Your owner session has expired.");
      const response = await fetch(`${API}/api/wills/${encodeURIComponent(will.id)}/guardians/${encodeURIComponent(guardianId)}/invite`, {
        method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: "{}"
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Invitation could not be sent.");
      setInviteMessage(data.message || "Guardian invitation sent.");
    } catch (err) {
      setInviteMessage(err instanceof Error ? err.message : "Invitation failed.");
    } finally { setInviteBusy(null); }
  }

  const guardians = will?.guardians ?? [];
  const latestVotes = useMemo(() => {
    const map = new Map<string, GuardianVote>();
    [...(will?.guardianVotes ?? [])]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .forEach(vote => { if (!map.has(vote.guardianId)) map.set(vote.guardianId, vote); });
    return map;
  }, [will?.guardianVotes]);
  const validVotes = guardians.map(g => latestVotes.get(g.id)).filter((v): v is GuardianVote => Boolean(v));
  const approvals = validVotes.filter(v => v.decision === "APPROVE").length;
  const rejections = validVotes.filter(v => v.decision === "REJECT").length;
  const pendingVotes = Math.max(0, guardians.length - validVotes.length);
  const requiredVotes = guardians.length === 0 ? 0 : Math.max(2, Math.ceil(guardians.length * 2 / 3));
  const quorumReached = requiredVotes > 0 && approvals >= requiredVotes;
  const approvalEvents = events.filter(event => event.eventType.includes("GUARDIAN"));
  const progress = requiredVotes ? Math.min(100, approvals / requiredVotes * 100) : 0;

  return (
    <main className="dashboard">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon">Q</div><div><h2>QORIQ</h2><span>DECENTRALIZED LEGACY</span></div></div>
        <p className="nav-label">WORKSPACE</p>
        <a href="/" className="nav-item">Overview</a>
        <a href="/digital-will" className="nav-item">Digital Will</a>
        <a href="/guardians" className="nav-item active">Guardians</a>
        <a href="/heirs" className="nav-item">Heirs</a>
        <a href="/audit" className="nav-item">Audit Trail</a>
<a href="/intelligence" className="nav-item">Intelligence Suite</a>
<a href="/sentinel" className="nav-item">Sentinel</a>
        <div className="sidebar-bottom"><div className="secure-dot" /><span>Protocol Demo Environment</span></div>
      </aside>

      <section className="main-content qoriq-guardians-page">
        <header className="topbar">
          <div><p className="eyebrow">GOVERNANCE / TRUST NETWORK</p><h1>Guardians</h1><p className="muted">A transparent view of the people and votes attached to your digital will.</p></div>
          <div className="top-status"><span className="status-dot" /> DEMO MODE</div>
        </header>

        <section className="guardian-intro">
          <div className="guardian-intro-copy">
            <p className="eyebrow">DISTRIBUTED OVERSIGHT</p>
            <h2>Trust is a <span>shared responsibility.</span></h2>
            <p>Guardians provide a collective review layer. Their recorded decisions are displayed here as governance activity, not as proof of identity or proof of death.</p>
          </div>
          <div className="guardian-intro-aside"><span>NETWORK STATUS</span><strong>{loading ? "SYNCING" : will ? "CONNECTED" : "NO WILL FOUND"}</strong><small>Live backend records</small></div>
        </section>

        {error && <article className="guardian-alert" role="alert"><div><strong>Unable to load guardian records</strong><p>{error}</p></div><button className="refresh-button" onClick={() => void loadData(true)} disabled={refreshing}>{refreshing ? "Retrying..." : "Try again"}</button></article>}
        {auditWarning && !error && <article className="guardian-notice"><strong>Audit feed unavailable</strong><span>{auditWarning} Guardian records remain visible.</span></article>}

        <section className="guardian-metrics">
          <article className="guardian-metric"><span>REGISTERED GUARDIANS</span><strong>{loading ? "â€”" : guardians.length.toString().padStart(2, "0")}</strong><small>Members linked to this will</small></article>
          <article className="guardian-metric"><span>RECORDED APPROVALS</span><strong>{loading ? "â€”" : approvals.toString().padStart(2, "0")}</strong><small>Latest vote per guardian</small></article>
          <article className="guardian-metric"><span>REJECTIONS</span><strong>{loading ? "â€”" : rejections.toString().padStart(2, "0")}</strong><small>Latest recorded decisions</small></article>
          <article className="guardian-metric guardian-metric-accent"><span>APPROVAL QUORUM</span><strong>{loading ? "â€”" : `${approvals}/${requiredVotes}`}</strong><small>{quorumReached ? "Threshold reached" : "Required approvals"}</small></article>
        </section>

        <section className="guardian-main-grid">
          <article className="guardian-card">
            <div className="guardian-card-head"><div><p className="eyebrow">REGISTERED NETWORK</p><h3>Guardian directory</h3></div><span className="guardian-count">{loading ? "â€¦" : `${guardians.length} RECORDS`}</span></div>
            {inviteMessage && <p role="status" className="guardian-notice">{inviteMessage}</p>}
            {will && (
              <form onSubmit={addGuardian} className="will-create-form" style={{ marginBottom: "22px" }}>
                <p className="eyebrow">ADD / GOVERNANCE MEMBER</p>
                <label htmlFor="guardian-name">Guardian name</label>
                <input
                  id="guardian-name"
                  value={guardianName}
                  onChange={(event) => setGuardianName(event.target.value)}
                  placeholder="Full name"
                  maxLength={100}
                  required
                />
                <label htmlFor="guardian-email">Guardian email</label>
                <input
                  id="guardian-email"
                  type="email"
                  value={guardianEmail}
                  onChange={(event) => setGuardianEmail(event.target.value)}
                  placeholder="guardian@example.com"
                  maxLength={254}
                  required
                />
                <button
                  type="submit"
                  className="primary-button"
                  disabled={addingGuardian || !guardianName.trim() || !guardianEmail.trim()}
                >
                  {addingGuardian ? "Registering..." : "Register Guardian"}
                </button>
                {addMessage && <p role="status" style={{ marginTop: "10px" }}>{addMessage}</p>}
              </form>
            )}            {loading ? <p className="guardian-empty">Loading guardian recordsâ€¦</p> : guardians.length === 0 ? <div className="guardian-empty-state"><span className="guardian-empty-mark">â€”</span><strong>No guardians registered</strong><p>Add guardian contacts through your digital will workspace. They will appear here once saved.</p><a href="/digital-will">Open Digital Will <span>â†’</span></a></div> : <div className="guardian-directory">{guardians.map((guardian, index) => {
              const vote = latestVotes.get(guardian.id);
              const decision = vote?.decision ?? "PENDING";
              const statusClass = decision === "APPROVE" ? "approved" : decision === "REJECT" ? "rejected" : "pending";
              return <div className="guardian-person" key={guardian.id}>
                <div className="guardian-index">{String(index + 1).padStart(2, "0")}</div>
                <div className="guardian-avatar">{guardian.name.trim().charAt(0).toUpperCase() || "G"}</div>
                <div className="guardian-person-info"><strong>{guardian.name}</strong><span>{guardian.email}</span></div>
                <div className={`guardian-vote-state ${statusClass}`}><i />{decision.replaceAll("_", " ")}</div>
                <button type="button" className="refresh-button" onClick={() => void inviteGuardian(guardian.id)} disabled={inviteBusy !== null}>{inviteBusy === guardian.id ? "Sending..." : "Send access link"}</button>
              </div>;
            })}</div>}
            <div className="guardian-card-foot">Guardian details are retrieved directly from your backend. No identity verification is performed in this demo.</div>
          </article>

          <article className="guardian-card governance-card">
            <div className="guardian-card-head"><div><p className="eyebrow">CONSENSUS OVERVIEW</p><h3>Approval protocol</h3></div><span className={`quorum-tag ${quorumReached ? "reached" : ""}`}>{loading ? "CHECKING" : quorumReached ? "QUORUM REACHED" : "IN PROGRESS"}</span></div>
            {loading ? <p className="guardian-empty">Calculating governance stateâ€¦</p> : will ? <>
              <div className="quorum-summary"><div><span>APPROVAL PROGRESS</span><strong>{approvals}<i> / {requiredVotes}</i></strong></div><div className="quorum-fraction">{requiredVotes ? `${Math.round(progress)}%` : "â€”"}</div></div>
              <div className="quorum-bar"><span style={{ width: `${progress}%` }} /></div>
              <div className="quorum-legend"><span><i className="legend-approved" /> {approvals} approved</span><span><i className="legend-pending" /> {pendingVotes} pending</span><span><i className="legend-rejected" /> {rejections} rejected</span></div>
              <div className="governance-facts">
                <div><span>Digital will</span><strong>{will.title}</strong></div>
                <div><span>Record status</span><strong>{will.status.replaceAll("_", " ")}</strong></div>
                <div><span>Pending responses</span><strong>{pendingVotes} guardians</strong></div>
                <div><span>Guardian audit events</span><strong>{approvalEvents.length} in recent feed</strong></div>
              </div>
              <p className="guardian-card-foot">Quorum is calculated from the latest recorded vote per registered guardian. It is informational and does not authorize asset release.</p>
            </> : <p className="guardian-empty">No digital will is currently associated with this account.</p>}
          </article>
        </section>

        <section className="guardian-card guardian-activity-card">
          <div className="guardian-card-head"><div><p className="eyebrow">GOVERNANCE RECORD</p><h3>Recent activity</h3></div><button className="refresh-button" onClick={() => void loadData(true)} disabled={refreshing}>{refreshing ? "Refreshingâ€¦" : "Refresh â†»"}</button></div>
          {loading ? <p className="guardian-empty">Loading governance eventsâ€¦</p> : events.length === 0 ? <p className="guardian-empty">No audit events found.</p> : <div className="guardian-activity-list">{events.map((event, index) => <div className="guardian-activity-row" key={event.id}><span className="activity-number">{String(index + 1).padStart(2, "0")}</span><span className="activity-dot" /><strong>{event.eventType.replaceAll("_", " ")}</strong><time>{new Date(event.createdAt).toLocaleString()}</time></div>)}</div>}
        </section>

        <section className="guardian-safeguard"><span className="safeguard-symbol">!</span><div><strong>INACTIVITY â‰  PROOF OF DEATH</strong><p>Guardian votes shown here are backend records for demonstration. Independent guardian identity verification is not enabled, and actual asset transfers are not enabled in this demo.</p></div></section>
        <footer><span>QORIQ PROTOCOL Â© 2026</span><span>COLLECTIVE REVIEW / DEMO ENVIRONMENT</span></footer>
      </section>
    </main>
  );
}

