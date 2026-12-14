
"use client";

import { useEffect, useState, useCallback } from "react";

const API = "http://127.0.0.1:4000";

type Guardian = {
  id: string;
  name: string;
  email: string;
  willId: string;
};

type GuardianVote = {
  id: string;
  guardianId: string;
  decision: string;
  createdAt: string;
};

type Will = {
  id: string;
  title: string;
  status: string;
  guardians: Guardian[];
  guardianVotes: GuardianVote[];
};

type AuditEvent = {
  id: string;
  eventType: string;
  createdAt: string;
};

export default function GuardiansPage() {
  const [will, setWill] = useState<Will | null>(null);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [auditWarning, setAuditWarning] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");
    setAuditWarning("");

    try {
      const token = sessionStorage.getItem("aetherpulse_token");
      const storedOwner = sessionStorage.getItem("aetherpulse_owner");

      if (!token || !storedOwner) {
        throw new Error(
          "Your session has expired. Please log in again."
        );
      }

      let ownerId = storedOwner;

      try {
        const parsedOwner = JSON.parse(storedOwner);

        if (parsedOwner && typeof parsedOwner.id === "string") {
          ownerId = parsedOwner.id;
        }
      } catch {
        // Stored owner is already a plain ID.
      }

      if (!ownerId.trim()) {
        throw new Error("Unable to identify your account.");
      }

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      // Load the digital will independently.
      const willResponse = await fetch(
        `${API}/api/wills/${encodeURIComponent(ownerId)}`,
        { headers }
      );

      if (willResponse.status === 401 || willResponse.status === 403) {
        throw new Error(
          "Your session has expired. Please log in again."
        );
      }

      if (!willResponse.ok) {
        throw new Error("Could not load your digital will.");
      }

      const willData = await willResponse.json();

      if (willData.success === false) {
        throw new Error(
          willData.message || "Could not retrieve your digital will."
        );
      }

      const wills = Array.isArray(willData.wills)
        ? willData.wills
        : [];

      const selectedWill = wills.length > 0 ? wills[0] : null;

      setWill(
        selectedWill
          ? {
              ...selectedWill,
              guardians: Array.isArray(selectedWill.guardians)
                ? selectedWill.guardians
                : [],
              guardianVotes: Array.isArray(selectedWill.guardianVotes)
                ? selectedWill.guardianVotes
                : [],
            }
          : null
      );

      // Audit history is optional. Its failure must not hide guardians.
      try {
        const auditResponse = await fetch(
          `${API}/api/audit?limit=10`,
          { headers }
        );

        if (auditResponse.ok) {
          const auditData = await auditResponse.json();

          setEvents(
            Array.isArray(auditData.events)
              ? auditData.events
              : []
          );
        } else {
          setEvents([]);
          setAuditWarning("Audit history is temporarily unavailable.");
        }
      } catch {
        setEvents([]);
        setAuditWarning("Could not connect to audit history.");
      }
    } catch (err) {
      setWill(null);
      setEvents([]);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the AetherPulse API."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const guardians = will?.guardians ?? [];
  const votes = will?.guardianVotes ?? [];

  // Count only the latest recorded vote from each guardian.
  const latestVotes = new Map<string, GuardianVote>();

  [...votes]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    )
    .forEach((vote) => {
      if (!latestVotes.has(vote.guardianId)) {
        latestVotes.set(vote.guardianId, vote);
      }
    });

  const uniqueVotes = Array.from(latestVotes.values());

  const approvals = uniqueVotes.filter(
    (vote) => vote.decision === "APPROVE"
  ).length;

  const rejections = uniqueVotes.filter(
    (vote) => vote.decision === "REJECT"
  ).length;

  const pendingVotes = Math.max(
    0,
    guardians.length - uniqueVotes.filter((vote) =>
      guardians.some((guardian) => guardian.id === vote.guardianId)
    ).length
  );

  const requiredVotes =
    guardians.length === 0
      ? 0
      : Math.max(2, Math.ceil((guardians.length * 2) / 3));

  const approvalEvents = events.filter((event) =>
    event.eventType.includes("GUARDIAN")
  );

  const quorumReached =
    requiredVotes > 0 && approvals >= requiredVotes;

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
        <a href="/guardians" className="nav-item active">Guardians</a>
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
            <p className="eyebrow">GOVERNANCE / TRUST NETWORK</p>
            <h1>Guardians</h1>
          </div>
          <div className="top-status">
            <span className="status-dot" />
            DEMO MODE
          </div>
        </header>

        <section className="welcome">
          <div>
            <p className="eyebrow">DISTRIBUTED OVERSIGHT</p>
            <h2>
              Trust through <span>collective approval.</span>
            </h2>
            <p>
              Guardian governance adds a review layer before a
              digital legacy release can be requested.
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

        {auditWarning && !error && (
          <article className="panel">
            <p className="muted">{auditWarning}</p>
          </article>
        )}

        <section className="stats-grid">
          <article className="stat-card">
            <span className="stat-label">REGISTERED GUARDIANS</span>
            <h2>{loading ? "..." : guardians.length}</h2>
            <p>Connected to your digital will</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">APPROVALS</span>
            <h2>{loading ? "..." : approvals}</h2>
            <p>Latest recorded approval votes</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">REJECTIONS</span>
            <h2>{loading ? "..." : rejections}</h2>
            <p>Latest recorded rejection votes</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">REQUIRED QUORUM</span>
            <h2>
              {loading
                ? "..."
                : `${requiredVotes} / ${guardians.length}`}
            </h2>
            <p>Minimum approval votes</p>
          </article>
        </section>

        <section className="content-grid">
          <article className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">REGISTERED NETWORK</p>
                <h3>Guardian Directory</h3>
              </div>
            </div>

            {loading ? (
              <p className="muted">Loading guardians...</p>
            ) : guardians.length === 0 ? (
              <p className="muted">
                No guardians registered yet.
              </p>
            ) : (
              <div className="event-list">
                {guardians.map((guardian) => {
                  const guardianVote = latestVotes.get(guardian.id);

                  return (
                    <div className="event-row" key={guardian.id}>
                      <div className="event-indicator" />
                      <div className="event-info">
                        <strong>{guardian.name}</strong>
                        <span>{guardian.email}</span>
                        <span>
                          Vote: {guardianVote?.decision ?? "PENDING"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <p className="muted">
              Guardian records are retrieved from the backend.
              Actual asset transfers are not enabled in this demo.
            </p>
          </article>

          <article className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">GOVERNANCE STATUS</p>
                <h3>Approval Protocol</h3>
              </div>
            </div>

            {loading ? (
              <p className="muted">
                Checking approval status...
              </p>
            ) : will ? (
              <>
                <div className="event-list">
                  <div className="event-row">
                    <div className="event-indicator" />
                    <div className="event-info">
                      <strong>Digital Will</strong>
                      <span>{will.title}</span>
                    </div>
                  </div>

                  <div className="event-row">
                    <div className="event-indicator" />
                    <div className="event-info">
                      <strong>Current Status</strong>
                      <span>
                        {will.status.replaceAll("_", " ")}
                      </span>
                    </div>
                  </div>

                  <div className="event-row">
                    <div className="event-indicator" />
                    <div className="event-info">
                      <strong>Approval Progress</strong>
                      <span>
                        {approvals} of {requiredVotes} required approvals
                      </span>
                    </div>
                  </div>

                  <div className="event-row">
                    <div className="event-indicator" />
                    <div className="event-info">
                      <strong>Pending Votes</strong>
                      <span>{pendingVotes} guardians yet to vote</span>
                    </div>
                  </div>

                  <div className="event-row">
                    <div className="event-indicator" />
                    <div className="event-info">
                      <strong>Quorum Status</strong>
                      <span>
                        {quorumReached
                          ? "Approval threshold reached"
                          : "Approval threshold not reached"}
                      </span>
                    </div>
                  </div>

                  <div className="event-row">
                    <div className="event-indicator" />
                    <div className="event-info">
                      <strong>Governance Activity</strong>
                      <span>
                        {approvalEvents.length} guardian-related events
                        in latest audit records
                      </span>
                    </div>
                  </div>
                </div>

                <p className="muted">
                  Approval status is informational and does not
                  authorize an actual asset transfer.
                </p>
              </>
            ) : (
              <p className="muted">
                No digital will found for this owner.
              </p>
            )}
          </article>
        </section>

        <section className="panel audit-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">GOVERNANCE RECORD</p>
              <h3>Recent Activity</h3>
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
            <p className="muted">
              Loading governance events...
            </p>
          ) : events.length === 0 ? (
            <p className="muted">
              No audit events found.
            </p>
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

