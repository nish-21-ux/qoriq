
"use client";

import { useEffect, useState } from "react";

const API = "http://127.0.0.1:4000";
const OWNER_ID = "cmvwmabc20000u09saki1p214";
const WILL_ID = "cmvwmfl600001u054yio36j2k";

type WillResult = {
  willId: string;
  title?: string;
  status: string;
  inactivityDays?: number;
  inactive?: boolean;
  remainingSeconds?: number;
};

type InactivityData = {
  owner?: { name?: string };
  demoMode?: boolean;
  lastHeartbeat?: string | null;
  results?: WillResult[];
  message?: string;
};

type AuditEvent = {
  id: string;
  eventType: string;
  createdAt: string;
};

export default function DigitalWillPage() {
  const [will, setWill] = useState<WillResult | null>(null);
  const [lastHeartbeat, setLastHeartbeat] = useState<string | null>(null);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadWill(showRefresh = false) {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const [inactivityResponse, auditResponse] = await Promise.all([
        fetch(`${API}/api/inactivity/${OWNER_ID}`),
        fetch(`${API}/api/audit?limit=8`),
      ]);

      if (!inactivityResponse.ok) {
        throw new Error("Could not load Digital Will information.");
      }

      if (!auditResponse.ok) {
        throw new Error("Could not load audit history.");
      }

      const inactivity: InactivityData =
        await inactivityResponse.json();

      const auditData = await auditResponse.json();

      const matchingWill =
        inactivity.results?.find((item) => item.willId === WILL_ID) ??
        inactivity.results?.[0] ??
        null;

      setWill(matchingWill);
      setLastHeartbeat(inactivity.lastHeartbeat ?? null);
      setEvents(auditData.events ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the AetherPulse API."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function sendHeartbeat() {
    setMessage("");
    setError("");

    try {
      const response = await fetch(
        `${API}/api/heartbeat/${OWNER_ID}`,
        { method: "POST" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Heartbeat request failed.");
      }

      setMessage("Heartbeat recorded successfully.");
      await loadWill(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not record heartbeat."
      );
    }
  }

  useEffect(() => {
    loadWill();
  }, []);

  const status = will?.status?.replaceAll("_", " ") ?? "Unavailable";

  return (
    <main className="dashboard">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">A</div>
          <div>
            <h2>AETHERPULSE</h2>
            <span>DECENTRALIZED LEGACY</span>
          </div>
        </div>

        <p className="nav-label">WORKSPACE</p>
        <a href="/" className="nav-item">Overview</a>
        <a href="/digital-will" className="nav-item active">Digital Will</a>
        <a href="/guardians" className="nav-item">Guardians</a>
        <a href="/heirs" className="nav-item">Heirs</a>
        <a href="/audit" className="nav-item">Audit Trail</a>

        <div className="sidebar-bottom">
          <div className="secure-dot" />
          <span>Protocol Demo Environment</span>
        </div>
      </aside>

      <section className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">LEGACY MANAGEMENT / RECORD</p>
            <h1>Digital Will</h1>
          </div>

          <div className="top-status">
            <span className="status-dot" />
            DEMO MODE
          </div>
        </header>

        <section className="welcome">
          <div>
            <p className="eyebrow">DIGITAL LEGACY CONTROL</p>
            <h2>Your legacy. <span>Your instructions.</span></h2>
            <p>
              Review the will status, monitor owner activity, and
              inspect the protocol's recorded events.
            </p>
          </div>
        </section>

        {error && (
          <div className="panel" role="alert">
            <p>{error}</p>
            <button
              className="refresh-button"
              onClick={() => loadWill(true)}
            >
              Try again
            </button>
          </div>
        )}

        {message && (
          <div className="panel" role="status">
            <p>{message}</p>
          </div>
        )}

        <section className="stats-grid">
          <article className="stat-card">
            <span className="stat-label">WILL STATUS</span>
            <h2>{loading ? "Loading..." : status}</h2>
            <p>Current recorded protocol state</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">OWNER ACTIVITY</span>
            <h2>{loading ? "..." : lastHeartbeat ? "Recorded" : "No record"}</h2>
            <p>
              {lastHeartbeat
                ? new Date(lastHeartbeat).toLocaleString()
                : "No heartbeat timestamp returned"}
            </p>
          </article>

          <article className="stat-card">
            <span className="stat-label">GUARDIAN THRESHOLD</span>
            <h2>2 / 3</h2>
            <p>Demo governance configuration</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">AUDIT RECORDS</span>
            <h2>{loading ? "..." : events.length}</h2>
            <p>Recent events returned by the API</p>
          </article>
        </section>

        <section className="content-grid">
          <article className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">WILL RECORD</p>
                <h3>Authorization Overview</h3>
              </div>
            </div>

            <div className="event-list">
              <div className="event-row">
                <div className="event-indicator" />
                <div className="event-info">
                  <strong>Will identifier</strong>
                  <span>{will?.willId ?? WILL_ID}</span>
                </div>
              </div>

              <div className="event-row">
                <div className="event-indicator" />
                <div className="event-info">
                  <strong>Record title</strong>
                  <span>{will?.title ?? "Digital Will"}</span>
                </div>
              </div>

              <div className="event-row">
                <div className="event-indicator" />
                <div className="event-info">
                  <strong>Inactivity duration</strong>
                  <span>
                    {will?.inactivityDays != null
                      ? `${will.inactivityDays} days`
                      : "Not provided"}
                  </span>
                </div>
              </div>

              <div className="event-row">
                <div className="event-indicator" />
                <div className="event-info">
                  <strong>Release policy</strong>
                  <span>Guardian approval required</span>
                </div>
              </div>
            </div>

            <p className="muted">
              This prototype displays recorded state only. Inactivity
              is not proof of death or authorization to release assets.
            </p>

            <button
              className="primary-button"
              onClick={sendHeartbeat}
            >
              Record Test Heartbeat →
            </button>
          </article>

          <article className="panel audit-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">IMMUTABLE ACTIVITY RECORD</p>
                <h3>Recent Audit Events</h3>
              </div>

              <button
                className="refresh-button"
                onClick={() => loadWill(true)}
                disabled={refreshing}
              >
                {refreshing ? "Refreshing..." : "Refresh ↻"}
              </button>
            </div>

            {loading ? (
              <p className="muted">Loading audit records...</p>
            ) : events.length === 0 ? (
              <p className="muted">No audit events found.</p>
            ) : (
              <div className="event-list">
                {events.map((event) => (
                  <div className="event-row" key={event.id}>
                    <div className="event-indicator" />
                    <div className="event-info">
                      <strong>
                        {event.eventType.replaceAll("_", " ")}
                      </strong>
                      <span>
                        {new Date(event.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        </section>

        <footer>
          <span>AETHERPULSE PROTOCOL © 2026</span>
          <span>INACTIVITY ≠ PROOF OF DEATH</span>
        </footer>
      </section>
    </main>
  );
}

