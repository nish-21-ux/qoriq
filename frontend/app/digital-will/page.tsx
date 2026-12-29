
"use client";

import { useCallback, useEffect, useState } from "react";

const API = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:4000");

type WillRecord = {
  id: string;
  title?: string;
  status: string;
  inactivityDays?: number;
  remainingSeconds?: number;
};

type AuditEvent = {
  id: string;
  eventType: string;
  createdAt: string;
};

export default function DigitalWillPage() {
  const [will, setWill] = useState<WillRecord | null>(null);
  const [lastHeartbeat, setLastHeartbeat] = useState<string | null>(null);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [heartbeatLoading, setHeartbeatLoading] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const token = sessionStorage.getItem("aetherpulse_token");
      const storedOwner = sessionStorage.getItem("aetherpulse_owner");

      if (!token || !storedOwner) {
        throw new Error("Your session has expired. Please log in again.");
      }

      let ownerId = storedOwner;

      try {
        const parsedOwner = JSON.parse(storedOwner);
        if (typeof parsedOwner?.id === "string") {
          ownerId = parsedOwner.id;
        }
      } catch {
        // The stored owner is already a plain ID.
      }

      if (!ownerId.trim()) {
        throw new Error("Unable to identify your account.");
      }

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      // The authenticated will endpoint is the primary data source.
      const willResponse = await fetch(
        `${API}/api/wills/${encodeURIComponent(ownerId)}`,
        { headers }
      );

      if (willResponse.status === 401 || willResponse.status === 403) {
        throw new Error("Your session has expired. Please log in again.");
      }

      const willData = await willResponse.json();

      if (!willResponse.ok || willData.success === false) {
        throw new Error(
          willData.message || "Could not load your Digital Will."
        );
      }

      const wills = Array.isArray(willData.wills)
        ? willData.wills
        : [];

      const selectedWill = wills[0] ?? null;

      // Load inactivity information separately.
      // It must not prevent the will record from appearing.
      try {
        const inactivityResponse = await fetch(
          `${API}/api/inactivity/${encodeURIComponent(ownerId)}`,
          { headers }
        );

        if (inactivityResponse.ok) {
          const inactivityData = await inactivityResponse.json();

          const result = Array.isArray(inactivityData.results)
            ? inactivityData.results.find(
                (item: any) => item.willId === selectedWill?.id
              ) ?? inactivityData.results[0]
            : null;

          if (selectedWill && result) {
            selectedWill.status = result.status ?? selectedWill.status;
            selectedWill.inactivityDays =
              result.inactivityDays ?? selectedWill.inactivityDays;
            selectedWill.remainingSeconds = result.remainingSeconds;
          }

          setLastHeartbeat(
            inactivityData.lastHeartbeat ??
            inactivityData.latestHeartbeat?.createdAt ??
            null
          );
        } else {
          setLastHeartbeat(null);
        }
      } catch {
        setLastHeartbeat(null);
      }

      setWill(selectedWill);

      // Audit history is independent of the will record.
      try {
        const auditResponse = await fetch(
          `${API}/api/audit?limit=8`,
          { headers }
        );

        if (auditResponse.ok) {
          const auditData = await auditResponse.json();
          setEvents(
            Array.isArray(auditData.events) ? auditData.events : []
          );
        } else {
          setEvents([]);
        }
      } catch {
        setEvents([]);
      }
    } catch (err) {
      setWill(null);
      setEvents([]);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the AetherPulse backend."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  async function sendHeartbeat() {
    setHeartbeatLoading(true);
    setError("");
    setMessage("");

    try {
      const token = sessionStorage.getItem("aetherpulse_token");
      const storedOwner = sessionStorage.getItem("aetherpulse_owner");

      if (!token || !storedOwner) {
        throw new Error("Your session has expired. Please log in again.");
      }

      let ownerId = storedOwner;

      try {
        const parsedOwner = JSON.parse(storedOwner);
        if (typeof parsedOwner?.id === "string") {
          ownerId = parsedOwner.id;
        }
      } catch {
        // The stored owner is already a plain ID.
      }

      const response = await fetch(`${API}/api/heartbeat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ownerId }),
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(data.message || "Heartbeat failed.");
      }

      setMessage("Test heartbeat recorded successfully.");
      await loadData(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not record heartbeat."
      );
    } finally {
      setHeartbeatLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <main className="dashboard">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">Q</div>
          <div>
            <h2>QORIQ</h2>
            <span>DECENTRALIZED LEGACY</span>
          </div>
        </div>

        <p className="nav-label">WORKSPACE</p>
        <a href="/" className="nav-item">Overview</a>
        <a href="/digital-will" className="nav-item active">Digital Will</a>
        <a href="/guardians" className="nav-item">Guardians</a>
        <a href="/heirs" className="nav-item">Heirs</a>
        <a href="/audit" className="nav-item">Audit Trail</a>
<a href="/intelligence" className="nav-item">Intelligence Suite</a>
<a href="/sentinel" className="nav-item">Sentinel</a>

        <div className="sidebar-bottom">
          <div className="secure-dot" />
          <span>Protocol Demo Environment</span>
        </div>
      </aside>

      <section className="main-content qoriq-will-page">
        <header className="topbar">
          <div>
            <p className="eyebrow">WORKSPACE / LEGACY RECORD</p>
            <h1>Digital Will</h1>
            <p className="muted">A transparent view of your recorded instructions and protocol state.</p>
          </div>
          <div className="top-status"><span className="status-dot" /> DEMO MODE</div>
        </header>

        <section className="will-intro">
          <div className="will-intro-copy">
            <p className="eyebrow">QORIQ / OWNER DIRECTIVE</p>
            <h2>Your legacy, <span>on your terms.</span></h2>
            <p>Review the current will record, inactivity policy and governance requirements connected to your account.</p>
          </div>
          <div className="will-record-stamp">
            <span className="stamp-label">RECORD STATE</span>
            <strong>{loading ? "SYNCING" : will?.status?.replaceAll("_", " ") ?? "NOT FOUND"}</strong>
            <span className="stamp-foot">{will ? "LIVE API RECORD" : "AWAITING RECORD"}</span>
          </div>
        </section>

        {error && <article className="will-alert" role="alert"><div><strong>Unable to load the record</strong><p>{error}</p></div><button className="refresh-button" onClick={() => void loadData(true)} disabled={refreshing}>{refreshing ? "Retrying..." : "Try again"}</button></article>}
        {message && <article className="will-message" role="status"><span className="status-dot" />{message}</article>}

        <section className="will-metrics" aria-label="Will summary">
          <article className="will-metric"><span className="stat-label">INACTIVITY WINDOW</span><strong>{loading ? "â€”" : will?.inactivityDays != null ? `${will.inactivityDays} days` : "Not set"}</strong><span>Configured monitoring period</span></article>
          <article className="will-metric"><span className="stat-label">LAST HEARTBEAT</span><strong>{loading ? "â€”" : lastHeartbeat ? new Date(lastHeartbeat).toLocaleDateString() : "No record"}</strong><span>{lastHeartbeat ? new Date(lastHeartbeat).toLocaleTimeString() : "Awaiting activity record"}</span></article>
          <article className="will-metric"><span className="stat-label">GOVERNANCE THRESHOLD</span><strong>2 <i>/ 3</i></strong><span>Demo configuration</span></article>
          <article className="will-metric"><span className="stat-label">AUDIT RECORDS</span><strong>{loading ? "â€”" : events.length.toString().padStart(2, "0")}</strong><span>Latest events retrieved</span></article>
        </section>

        <section className="will-layout">
          <article className="will-card will-record-card">
            <div className="will-card-heading"><div><p className="eyebrow">01 / RECORD DETAILS</p><h3>Authorization overview</h3></div><span className="will-card-index">Q-01</span></div>
            <div className="will-detail-list">
              <div className="will-detail"><span>Record identifier</span><strong className="will-id">{will?.id ?? (loading ? "Loading recordâ€¦" : "No will record found")}</strong></div>
              <div className="will-detail"><span>Record title</span><strong>{will?.title ?? "Digital Will"}</strong></div>
              <div className="will-detail"><span>Protocol status</span><strong className="will-status-value">{loading ? "Synchronizing" : will?.status?.replaceAll("_", " ") ?? "Unavailable"}</strong></div>
              <div className="will-detail"><span>Inactivity policy</span><strong>{will?.inactivityDays != null ? `${will.inactivityDays} days` : "Not available"}</strong></div>
            </div>
            <div className="will-heartbeat-box">
              <div className="heartbeat-mini-icon">â†—</div>
              <div><strong>Owner activity check</strong><p>Record a test heartbeat to update the activity log.</p></div>
            </div>
            <button className="primary-button will-heartbeat-button" onClick={sendHeartbeat} disabled={heartbeatLoading || loading || !will}>{heartbeatLoading ? "Recording heartbeatâ€¦" : "Record test heartbeat  â†’"}</button>
          </article>

          <div className="will-side-stack">
            <article className="will-card governance-card">
              <div className="will-card-heading"><div><p className="eyebrow">02 / GOVERNANCE</p><h3>Guardian approval model</h3></div><span className="will-card-index">2 OF 3</span></div>
              <div className="governance-track"><span /><span /><span /></div>
              <div className="governance-caption"><strong>Threshold configured: 2 / 3</strong><span>Demo policy</span></div>
              <p className="will-card-note">The threshold describes the demo governance configuration. It does not establish independent guardian identity verification.</p>
            </article>

            <article className="will-card safeguards-card">
              <div className="will-card-heading"><div><p className="eyebrow">03 / SAFEGUARDS</p><h3>Protocol boundaries</h3></div><span className="safeguard-mark">!</span></div>
              <div className="safeguard-line"><span className="safeguard-dot" /><p><strong>Inactivity is not proof of death.</strong><br />A missed heartbeat alone cannot establish a person's status.</p></div>
              <div className="safeguard-line"><span className="safeguard-dot" /><p><strong>No asset transfer is enabled.</strong><br />This environment records demo activity only.</p></div>
            </article>
          </div>
        </section>

        <section className="will-card will-audit-card">
          <div className="will-card-heading"><div><p className="eyebrow">04 / EVENT LOG</p><h3>Recent protocol activity</h3></div><button className="refresh-button" onClick={() => void loadData(true)} disabled={refreshing}>{refreshing ? "Refreshingâ€¦" : "Refresh records  â†»"}</button></div>
          {loading ? <p className="will-empty">Retrieving recent audit recordsâ€¦</p> : events.length === 0 ? <p className="will-empty">No audit events are currently available.</p> : <div className="will-audit-list">{events.map((event, index) => <div className="will-audit-row" key={event.id}><span className="audit-sequence">{String(index + 1).padStart(2, "0")}</span><span className="audit-event-name">{event.eventType.replaceAll("_", " ")}</span><time>{new Date(event.createdAt).toLocaleString()}</time><span className="audit-event-dot" /></div>)}</div>}
        </section>

        <footer><span>QORIQ PROTOCOL Â© 2026</span><span>INACTIVITY â‰  PROOF OF DEATH</span></footer>
      </section>
    </main>
  );
}

