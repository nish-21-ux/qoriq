"use client";

import { useEffect, useMemo, useState } from "react";
import "./audit.css";

const API = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:4000");

type AuditEvent = {
  id: string;
  eventType: string;
  details?: unknown;
  createdAt: string;
};

function readable(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function AuditPage() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  async function loadAudit(refresh = false) {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API}/api/audit?limit=100`);
      if (!response.ok) throw new Error("Unable to load audit records.");
      const data = await response.json();
      setEvents(Array.isArray(data.events) ? data.events : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect to the backend.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => { loadAudit(); }, []);

  const eventTypes = useMemo(() => Array.from(new Set(events.map((event) => event.eventType))).sort(), [events]);
  const filteredEvents = useMemo(() => events.filter((event) => {
    const matchesType = filter === "ALL" || event.eventType === filter;
    const detailText = typeof event.details === "string" ? event.details : JSON.stringify(event.details ?? "");
    const haystack = `${event.eventType} ${event.id} ${detailText}`.toLowerCase();
    return matchesType && haystack.includes(search.toLowerCase().trim());
  }), [events, filter, search]);

  const guardianEvents = events.filter((event) => event.eventType.includes("GUARDIAN")).length;
  const systemEvents = events.filter((event) => ["INACTIVITY_DETECTED", "OWNER_RECOVERY"].includes(event.eventType)).length;
  const releaseEvents = events.filter((event) => event.eventType.includes("RELEASE")).length;

  return (
    <main className="dashboard qoriq-audit-page">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon">Q</div><div><h2>QORIQ</h2><span>DECENTRALIZED LEGACY</span></div></div>
        <p className="nav-label">WORKSPACE</p>
        <nav className="audit-nav">
          <a href="/" className="nav-item">Overview</a>
          <a href="/digital-will" className="nav-item">Digital Will</a>
          <a href="/guardians" className="nav-item">Guardians</a>
          <a href="/heirs" className="nav-item">Heirs</a>
          <a href="/audit" className="nav-item active">Audit Trail</a>
<a href="/intelligence" className="nav-item">Intelligence Suite</a>
<a href="/sentinel" className="nav-item">Sentinel</a>
        </nav>
        <div className="sidebar-bottom"><span className="secure-dot" />Protocol Demo Environment</div>
      </aside>

      <section className="main-content">
        <header className="topbar audit-topbar">
          <div><p className="eyebrow">SECURITY / EVENT HISTORY</p><h1>Audit Trail</h1><p className="muted">A readable record of activity returned by the QORIQ backend.</p></div>
          <div className="top-status"><span className="status-dot" /> DEMO MODE</div>
        </header>

        <section className="audit-hero">
          <div><p className="eyebrow">PROTOCOL TRANSPARENCY</p><h2>Every action leaves <span>a trace.</span></h2><p>Review recorded events across heartbeat activity, governance and demo release requests.</p></div>
          <div className="audit-hero-mark"><span>QORIQ</span><strong>EVENT<br/>LEDGER</strong><small>READ-ONLY VIEW</small></div>
        </section>

        {error && <div className="audit-error" role="alert"><span>{error}</span><button className="refresh-button" onClick={() => loadAudit(true)}>Try again</button></div>}

        <section className="audit-metrics">
          <article className="audit-metric"><span>TOTAL EVENTS</span><strong>{loading ? "â€”" : events.length}</strong><small>Records returned by API</small></article>
          <article className="audit-metric"><span>GUARDIAN ACTIVITY</span><strong>{loading ? "â€”" : guardianEvents}</strong><small>Governance-related events</small></article>
          <article className="audit-metric"><span>SYSTEM ACTIVITY</span><strong>{loading ? "â€”" : systemEvents}</strong><small>Inactivity and recovery events</small></article>
          <article className="audit-metric"><span>RELEASE EVENTS</span><strong>{loading ? "â€”" : releaseEvents}</strong><small>Demo release requests</small></article>
        </section>

        <section className="audit-ledger">
          <div className="audit-ledger-head"><div><p className="eyebrow">RECORDED PROTOCOL ACTIVITY</p><h3>Event ledger</h3><p>Newest records are displayed according to the order supplied by the API.</p></div><button className="refresh-button" onClick={() => loadAudit(true)} disabled={refreshing}>{refreshing ? "Refreshing..." : "Refresh records"}</button></div>
          <div className="audit-controls"><label className="audit-search"><span>SEARCH</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search event, ID or details" /></label><label className="audit-filter"><span>EVENT TYPE</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="ALL">All event types</option>{eventTypes.map((type) => <option key={type} value={type}>{readable(type)}</option>)}</select></label></div>

          {loading ? <div className="audit-empty">Retrieving event records...</div> : filteredEvents.length === 0 ? <div className="audit-empty"><strong>No matching events</strong><span>Try another event type or search term.</span></div> : (
            <div className="audit-table-wrap"><table className="audit-table"><thead><tr><th>EVENT</th><th>DETAILS</th><th>RECORDED</th><th>RECORD ID</th></tr></thead><tbody>
              {filteredEvents.map((event) => <tr key={event.id}><td><span className="audit-event-type"><i />{readable(event.eventType)}</span></td><td className="audit-detail-cell">{event.details == null ? <span className="audit-dash">No details supplied</span> : typeof event.details === "string" ? event.details : JSON.stringify(event.details)}</td><td className="audit-date">{new Date(event.createdAt).toLocaleString()}</td><td className="audit-id">{event.id}</td></tr>)}
            </tbody></table></div>
          )}
          <div className="audit-ledger-foot"><span>SHOWING {loading ? "â€”" : filteredEvents.length} OF {loading ? "â€”" : events.length} RECORDS</span><span>LIVE BACKEND DATA Â· READ ONLY</span></div>
        </section>

        <div className="audit-safeguard"><span>!</span><p><strong>DEMO SAFEGUARD</strong> Audit records provide visibility into recorded application events. They do not independently verify a personâ€™s death, guardian identity or authorization to transfer assets.</p></div>
        <footer><span>QORIQ PROTOCOL Â© 2026</span><span>INACTIVITY â‰  PROOF OF DEATH</span></footer>
      </section>
    </main>
  );
}

