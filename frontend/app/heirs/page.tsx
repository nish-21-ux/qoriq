
"use client";

import { useCallback, useEffect, useState } from "react";

const API = "http://127.0.0.1:4000";

type Heir = {
  id: string;
  name: string;
  email: string;
  willId: string;
};

type Will = {
  id: string;
  title: string;
  status: string;
  heirs: Heir[];
};

type AuditEvent = {
  id: string;
  eventType: string;
  createdAt: string;
};

export default function HeirsPage() {
  const [wills, setWills] = useState<Will[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const heirs = wills.flatMap((will) => will.heirs ?? []);

  const loadData = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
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
        const ownerData = JSON.parse(storedOwner);
        ownerId = ownerData.id;
      } catch {
        // Stored owner is already a plain ID.
      }

      if (!ownerId || typeof ownerId !== "string") {
        throw new Error("Unable to identify your account. Please log in again.");
      }

      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      };

      const [willResponse, auditResponse] = await Promise.all([
        fetch(`${API}/api/wills/${encodeURIComponent(ownerId)}`, {
          method: "GET",
          headers,
          cache: "no-store",
        }),
        fetch(`${API}/api/audit?limit=10`, {
          method: "GET",
          headers,
          cache: "no-store",
        }),
      ]);

      if (willResponse.status === 401 || auditResponse.status === 401) {
        throw new Error("Authentication failed. Please log in again.");
      }

      if (!willResponse.ok) {
        throw new Error("Could not load beneficiary records.");
      }

      if (!auditResponse.ok) {
        throw new Error("Could not load audit records.");
      }

      const willData = await willResponse.json();
      const auditData = await auditResponse.json();

      setWills(willData.wills ?? []);
      setEvents(auditData.events ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the backend."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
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
        <a href="/digital-will" className="nav-item">Digital Will</a>
        <a href="/guardians" className="nav-item">Guardians</a>
        <a href="/heirs" className="nav-item active">Heirs</a>
        <a href="/audit" className="nav-item">Audit Trail</a>

        <div className="sidebar-bottom">
          <div className="secure-dot" />
          <span>Protocol Demo Environment</span>
        </div>
      </aside>

      <section className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">LEGACY MANAGEMENT / BENEFICIARIES</p>
            <h1>Heirs</h1>
          </div>

          <div className="top-status">
            <span className="status-dot" />
            DEMO MODE
          </div>
        </header>

        <section className="welcome">
          <div>
            <p className="eyebrow">DIGITAL INHERITANCE</p>
            <h2>Preserving what <span>matters.</span></h2>
            <p>
              Review registered beneficiaries and their
              associated Digital Will records.
            </p>
          </div>
        </section>

        {error && (
          <article className="panel" role="alert">
            <p>{error}</p>
            <button
              className="refresh-button"
              onClick={() => loadData(true)}
            >
              Try again
            </button>
          </article>
        )}

        <section className="stats-grid">
          <article className="stat-card">
            <span className="stat-label">REGISTERED HEIRS</span>
            <h2>{loading ? "..." : heirs.length}</h2>
            <p>Beneficiary records in the database</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">DIGITAL WILLS</span>
            <h2>{loading ? "..." : wills.length}</h2>
            <p>Associated legacy records</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">RELEASE REQUIREMENT</span>
            <h2>Approval</h2>
            <p>Guardian authorization is required</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">ASSET TRANSFER</span>
            <h2 className="purple">Disabled</h2>
            <p>No real assets are transferred</p>
          </article>
        </section>

        <section className="content-grid">
          <article className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">BENEFICIARY DIRECTORY</p>
                <h3>Registered Heirs</h3>
              </div>

              <button
                className="refresh-button"
                onClick={() => loadData(true)}
                disabled={refreshing}
              >
                {refreshing ? "Refreshing..." : "Refresh ↻"}
              </button>
            </div>

            {loading ? (
              <p className="muted">Loading beneficiary records...</p>
            ) : heirs.length === 0 ? (
              <p className="muted">
                No registered heirs found for this Digital Will.
              </p>
            ) : (
              <div className="event-list">
                {wills.map((will) =>
                  (will.heirs ?? []).map((heir) => (
                    <div className="event-row" key={heir.id}>
                      <div className="event-indicator" />
                      <div className="event-info">
                        <strong>{heir.name}</strong>
                        <span>{heir.email}</span>
                        <span>Digital Will: {will.title}</span>
                        <span>
                          Will Status: {will.status.replaceAll("_", " ")}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </article>

          <article className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">BENEFICIARY WORKFLOW</p>
                <h3>Inheritance Authorization</h3>
              </div>
            </div>

            <div className="event-list">
              <div className="event-row">
                <div className="event-indicator" />
                <div className="event-info">
                  <strong>01 — Owner instructions</strong>
                  <span>
                    Digital Will defines the intended legacy.
                  </span>
                </div>
              </div>

              <div className="event-row">
                <div className="event-indicator" />
                <div className="event-info">
                  <strong>02 — Guardian review</strong>
                  <span>
                    Required approvals are evaluated by the backend.
                  </span>
                </div>
              </div>

              <div className="event-row">
                <div className="event-indicator" />
                <div className="event-info">
                  <strong>03 — Demo release request</strong>
                  <span>
                    Only a demo request can be recorded by this prototype.
                  </span>
                </div>
              </div>
            </div>

            <p className="muted">
              Beneficiary registration does not automatically
              authorize inheritance or asset transfer.
            </p>
          </article>
        </section>

        <section className="panel audit-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">RECORDED ACTIVITY</p>
              <h3>Recent Events</h3>
            </div>

            <button
              className="refresh-button"
              onClick={() => loadData(true)}
              disabled={refreshing}
            >
              {refreshing ? "Refreshing..." : "Refresh ↻"}
            </button>
          </div>

          {loading ? (
            <p className="muted">Loading records...</p>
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
        </section>

        <footer>
          <span>AETHERPULSE PROTOCOL © 2026</span>
          <span>INACTIVITY ≠ PROOF OF DEATH</span>
        </footer>
      </section>
    </main>
  );
}
