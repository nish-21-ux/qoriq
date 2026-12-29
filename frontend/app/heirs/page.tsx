"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const API = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:4000");
type Heir = { id: string; name: string; email: string; willId: string };
type Will = { id: string; title: string; status: string; heirs: Heir[] };
type AuditEvent = { id: string; eventType: string; createdAt: string };

export default function HeirsPage() {
  const [wills, setWills] = useState<Will[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const heirs = useMemo(() => wills.flatMap((will) => (will.heirs ?? []).map((heir) => ({ ...heir, willTitle: will.title, willStatus: will.status }))), [wills]);

  const loadData = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const token = sessionStorage.getItem("aetherpulse_token");
      const storedOwner = sessionStorage.getItem("aetherpulse_owner");
      if (!token || !storedOwner) throw new Error("Your session has expired. Please log in again.");
      let ownerId = storedOwner;
      try { const ownerData = JSON.parse(storedOwner); if (ownerData && typeof ownerData.id === "string") ownerId = ownerData.id; } catch { /* Stored owner is already an ID. */ }
      if (!ownerId || typeof ownerId !== "string" || !ownerId.trim()) throw new Error("Unable to identify your account. Please log in again.");
      const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
      const [willResponse, auditResponse] = await Promise.all([
        fetch(`${API}/api/wills/${encodeURIComponent(ownerId)}`, { method: "GET", headers, cache: "no-store" }),
        fetch(`${API}/api/audit?limit=10`, { method: "GET", headers, cache: "no-store" }),
      ]);
      if (willResponse.status === 401 || willResponse.status === 403 || auditResponse.status === 401 || auditResponse.status === 403) throw new Error("Authentication failed. Please log in again.");
      if (!willResponse.ok) throw new Error("Could not load beneficiary records.");
      const willData = await willResponse.json();
      setWills(Array.isArray(willData.wills) ? willData.wills.map((will: Will) => ({ ...will, heirs: Array.isArray(will.heirs) ? will.heirs : [] })) : []);
      if (auditResponse.ok) { const auditData = await auditResponse.json(); setEvents(Array.isArray(auditData.events) ? auditData.events : []); }
      else setEvents([]);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to connect to the QORIQ API."); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);
  const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");

  return (
    <main className="dashboard">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon">Q</div><div><h2>QORIQ</h2><span>DECENTRALIZED LEGACY</span></div></div>
        <p className="nav-label">WORKSPACE</p>
        <a href="/" className="nav-item">Overview</a><a href="/digital-will" className="nav-item">Digital Will</a><a href="/guardians" className="nav-item">Guardians</a><a href="/heirs" className="nav-item active">Heirs</a><a href="/audit" className="nav-item">Audit Trail</a>
<a href="/intelligence" className="nav-item">Intelligence Suite</a>
<a href="/sentinel" className="nav-item">Sentinel</a>
        <div className="sidebar-bottom"><div className="secure-dot" /><span>Protocol Demo Environment</span></div>
      </aside>

      <section className="main-content">
        <header className="topbar"><div><p className="eyebrow">LEGACY MANAGEMENT / BENEFICIARIES</p><h1>Heirs</h1></div><div className="top-status"><span className="status-dot" /> DEMO MODE</div></header>

        <section className="heirs-intro">
          <div><p className="eyebrow">BENEFICIARY REGISTRY / 04</p><h2>Who your legacy is <span>intended for.</span></h2><p>Review the people associated with your Digital Will. Beneficiary records are displayed from your QORIQ backend.</p></div>
          <div className="heirs-intro-meta"><span className="heirs-meta-label">REGISTRY STATUS</span><strong>{loading ? "SYNCING" : error ? "ATTENTION" : "CONNECTED"}</strong><span>Live account records</span></div>
        </section>

        {error && <section className="heirs-error" role="alert"><div><strong>Unable to load beneficiary records</strong><p>{error}</p></div><button className="refresh-button" onClick={() => void loadData(true)}>Try again</button></section>}

        <section className="heirs-metrics">
          <article className="heirs-metric"><span className="eyebrow">REGISTERED BENEFICIARIES</span><strong>{loading ? "â€”" : heirs.length.toString().padStart(2, "0")}</strong><p>Records across your digital wills</p></article>
          <article className="heirs-metric"><span className="eyebrow">LINKED DIGITAL WILLS</span><strong>{loading ? "â€”" : wills.length.toString().padStart(2, "0")}</strong><p>Legacy records with owner scope</p></article>
          <article className="heirs-metric"><span className="eyebrow">AUTHORIZATION MODEL</span><strong>Guardian-led</strong><p>Approval review precedes any demo release request</p></article>
          <article className="heirs-metric"><span className="eyebrow">ASSET TRANSFER</span><strong className="heirs-disabled">Disabled</strong><p>No real assets move in this environment</p></article>
        </section>

        <section className="heirs-layout">
          <article className="heirs-card heirs-directory">
            <div className="heirs-card-head"><div><p className="eyebrow">ACCOUNT RECORDS</p><h3>Beneficiary directory</h3><p>Individuals currently listed in your will records.</p></div><button className="refresh-button" onClick={() => void loadData(true)} disabled={refreshing}>{refreshing ? "Refreshingâ€¦" : "Refresh â†»"}</button></div>
            {loading ? <div className="heirs-empty">Retrieving beneficiary recordsâ€¦</div> : heirs.length === 0 ? <div className="heirs-empty"><span className="heirs-empty-mark">â€”</span><strong>No beneficiaries registered</strong><p>When heirs are added to a Digital Will, their records will appear here.</p><a href="/digital-will">Review Digital Will â†’</a></div> : <div className="heirs-list">{heirs.map((heir, index) => <div className="heirs-person" key={heir.id}><span className="heirs-index">{String(index + 1).padStart(2, "0")}</span><span className="heirs-avatar">{initials(heir.name) || "H"}</span><div className="heirs-person-main"><strong>{heir.name}</strong><span>{heir.email}</span><small>Linked will: {heir.willTitle}</small></div><div className="heirs-person-state"><span className="heirs-state-dot" /> REGISTERED</div></div>)}</div>}
          </article>

          <article className="heirs-card heirs-flow-card">
            <div className="heirs-card-head"><div><p className="eyebrow">PROTOCOL SEQUENCE</p><h3>Authorization pathway</h3></div></div>
            <div className="heirs-steps"><div className="heirs-step"><span>01</span><div><strong>Owner instructions</strong><p>The Digital Will records the ownerâ€™s stated legacy instructions.</p></div></div><div className="heirs-step"><span>02</span><div><strong>Guardian review</strong><p>Guardian vote records are evaluated against the configured approval threshold.</p></div></div><div className="heirs-step"><span>03</span><div><strong>Demo release request</strong><p>The demo can record a request; it does not transfer assets.</p></div></div></div>
            <div className="heirs-rule"><span>IMPORTANT</span><p>Being listed as a beneficiary does not itself grant access, establish entitlement, or authorize a transfer.</p></div>
          </article>
        </section>

        <section className="heirs-card heirs-events"><div className="heirs-card-head"><div><p className="eyebrow">AUDIT CONNECTION</p><h3>Recent account activity</h3><p>Latest events returned by the audit endpoint.</p></div><button className="refresh-button" onClick={() => void loadData(true)} disabled={refreshing}>{refreshing ? "Refreshingâ€¦" : "Refresh â†»"}</button></div>
          {loading ? <div className="heirs-empty compact">Loading audit eventsâ€¦</div> : events.length === 0 ? <div className="heirs-empty compact">No recent audit events available.</div> : <div className="heirs-event-list">{events.map((event, index) => <div className="heirs-event" key={event.id}><span>{String(index + 1).padStart(2, "0")}</span><i /><strong>{event.eventType.replaceAll("_", " ")}</strong><time>{new Date(event.createdAt).toLocaleString()}</time></div>)}</div>}
        </section>

        <section className="heirs-safeguard"><span>!</span><div><strong>INACTIVITY â‰  PROOF OF DEATH</strong><p>Beneficiary records are informational. Guardian identity is not independently verified in this demo, and actual asset transfers are not enabled.</p></div></section>
        <footer><span>QORIQ PROTOCOL Â© 2026</span><span>BENEFICIARY REGISTRY / DEMO ENVIRONMENT</span></footer>
      </section>
    </main>
  );
}

