"use client";

import { useEffect, useState } from "react";

const API = "http://127.0.0.1:4000";

type AuditEvent = {
  id: string;
  eventType: string;
  details?: unknown;
  createdAt: string;
};

export default function AuditPage() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState("ALL");

  async function loadAudit(refresh = false) {
    if (refresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const response = await fetch(`${API}/api/audit?limit=100`);

      if (!response.ok) {
        throw new Error("Unable to load audit records.");
      }

      const data = await response.json();
      setEvents(data.events ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not connect to the backend."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadAudit();
  }, []);

  const filteredEvents =
    filter === "ALL"
      ? events
      : events.filter((event) => event.eventType === filter);

  const eventTypes = Array.from(
    new Set(events.map((event) => event.eventType))
  );

  const guardianEvents = events.filter((event) =>
    event.eventType.includes("GUARDIAN")
  ).length;

  const systemEvents = events.filter((event) =>
    ["INACTIVITY_DETECTED", "OWNER_RECOVERY"].includes(event.eventType)
  ).length;

  const releaseEvents = events.filter((event) =>
    event.eventType.includes("RELEASE")
  ).length;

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
        <a href="/digital-will" className="nav-item">Digital Will</a>
        <a href="/guardians" className="nav-item">Guardians</a>
        <a href="/heirs" className="nav-item">Heirs</a>
        <a href="/audit" className="nav-item active">Audit Trail</a>

        <div className="sidebar-bottom">
          <div className="secure-dot" />
          <span>Protocol Demo Environment</span>
        </div>
      </aside>

      <section className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">SECURITY / EVENT HISTORY</p>
            <h1>Audit Trail</h1>
          </div>

          <div className="top-status">
            <span className="status-dot" />
            DEMO MODE
          </div>
        </header>

        <section className="welcome">
          <div>
            <p className="eyebrow">PROTOCOL TRANSPARENCY</p>
            <h2>Every action leaves <span>a trace.</span></h2>
            <p>
              A chronological record of protocol activity,
              governance decisions and system events.
            </p>
          </div>
        </section>

        {error && (
          <article className="panel" role="alert">
            <p>{error}</p>
            <button
              className="refresh-button"
              onClick={() => loadAudit(true)}
            >
              Try again
            </button>
          </article>
        )}

        <section className="stats-grid">
          <article className="stat-card">
            <span className="stat-label">TOTAL EVENTS</span>
            <h2>{loading ? "..." : events.length}</h2>
            <p>Retrieved audit records</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">GUARDIAN ACTIVITY</span>
            <h2>{loading ? "..." : guardianEvents}</h2>
            <p>Governance-related events</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">SYSTEM ACTIVITY</span>
            <h2>{loading ? "..." : systemEvents}</h2>
            <p>Inactivity and recovery events</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">RELEASE EVENTS</span>
            <h2 className="purple">
              {loading ? "..." : releaseEvents}
            </h2>
            <p>Demo release requests</p>
          </article>
        </section>

        <article className="panel audit-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">IMMUTABLE ACTIVITY VIEW</p>
              <h3>Protocol Event History</h3>
            </div>

            <button
              className="refresh-button"
              onClick={() => loadAudit(true)}
              disabled={refreshing}
            >
              {refreshing ? "Refreshing..." : "Refresh ↻"}
            </button>
          </div>

          <div className="filter-row">
            <button
              className="refresh-button"
              onClick={() => setFilter("ALL")}
              disabled={filter === "ALL"}
            >
              All events
            </button>

            {eventTypes.map((type) => (
              <button
                key={type}
                className="refresh-button"
                onClick={() => setFilter(type)}
                disabled={filter === type}
              >
                {type.replaceAll("_", " ")}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="muted">Loading audit records...</p>
          ) : filteredEvents.length === 0 ? (
            <p className="muted">
              No events found for this filter.
            </p>
          ) : (
            <div className="event-list">
              {filteredEvents.map((event) => (
                <div className="event-row" key={event.id}>
                  <div className="event-indicator" />

                  <div className="event-info">
                    <strong>
                      {event.eventType.replaceAll("_", " ")}
                    </strong>

                    <span>
                      {new Date(event.createdAt).toLocaleString()}
                    </span>

                    <span className="muted">
                      Event ID: {event.id}
                    </span>

                    {event.details != null && (
                      <span className="muted">
                        Details:{" "}
                        {typeof event.details === "string"
                          ? event.details
                          : JSON.stringify(event.details)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <footer>
          <span>AETHERPULSE PROTOCOL © 2026</span>
          <span>INACTIVITY ≠ PROOF OF DEATH</span>
        </footer>
      </section>
    </main>
  );
}
