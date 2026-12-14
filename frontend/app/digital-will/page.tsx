
"use client";

import { useCallback, useEffect, useState } from "react";

const API = "http://127.0.0.1:4000";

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
              Review your will status and monitor activity through
              the AetherPulse protocol.
            </p>
          </div>
        </section>

        {error && (
          <article className="panel" role="alert">
            <p>{error}</p>
            <button
              className="refresh-button"
              onClick={() => void loadData(true)}
              disabled={refreshing}
            >
              {refreshing ? "Retrying..." : "Try again"}
            </button>
          </article>
        )}

        {message && (
          <article className="panel" role="status">
            <p>{message}</p>
          </article>
        )}

        <section className="stats-grid">
          <article className="stat-card">
            <span className="stat-label">WILL STATUS</span>
            <h2>
              {loading
                ? "Loading..."
                : will?.status?.replaceAll("_", " ") ?? "Unavailable"}
            </h2>
            <p>Recorded protocol state</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">OWNER ACTIVITY</span>
            <h2>
              {loading ? "..." : lastHeartbeat ? "Recorded" : "No record"}
            </h2>
            <p>
              {lastHeartbeat
                ? new Date(lastHeartbeat).toLocaleString()
                : "No heartbeat timestamp available"}
            </p>
          </article>

          <article className="stat-card">
            <span className="stat-label">APPROVAL THRESHOLD</span>
            <h2>2 / 3</h2>
            <p>Demo guardian governance</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">AUDIT EVENTS</span>
            <h2>{loading ? "..." : events.length}</h2>
            <p>Latest recorded events</p>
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
                  <span>{will?.id ?? "No will record found"}</span>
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
                      : "Not available"}
                  </span>
                </div>
              </div>
            </div>

            <p className="muted">
              Inactivity is not proof of death or authorization
              to release assets.
            </p>

            <button
              className="primary-button"
              onClick={sendHeartbeat}
              disabled={heartbeatLoading || loading || !will}
            >
              {heartbeatLoading
                ? "Recording Heartbeat..."
                : "Send Test Heartbeat →"}
            </button>
          </article>

          <article className="panel audit-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">PROTOCOL HISTORY</p>
                <h3>Recent Audit Events</h3>
              </div>

              <button
                className="refresh-button"
                onClick={() => void loadData(true)}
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
