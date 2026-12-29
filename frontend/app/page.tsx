
"use client";

import { useEffect, useState } from "react";
import LegacyCore from "./components/LegacyCore";

const API = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:4000");

type Owner = {
  id: string;
  name: string;
  email: string;
};

type AuditEvent = {
  id: string;
  eventType: string;
  createdAt: string;
};

export default function Home() {
  const [token, setToken] = useState("");
  const [owner, setOwner] = useState<Owner | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [email, setEmail] = useState("testowner@example.com");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [apiStatus, setApiStatus] = useState("Checking...");
  const [auditCount, setAuditCount] = useState(0);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [heartbeatLoading, setHeartbeatLoading] = useState(false);
  const [heartbeatMessage, setHeartbeatMessage] = useState("");
  const [dashboardError, setDashboardError] = useState("");

  useEffect(() => {
    const savedToken = sessionStorage.getItem("aetherpulse_token");
    const savedOwner = sessionStorage.getItem("aetherpulse_owner");

    if (savedToken && savedOwner) {
      try {
        const parsedOwner = JSON.parse(savedOwner) as Owner;

        setToken(savedToken);
        setOwner(parsedOwner);
      } catch {
        sessionStorage.removeItem("aetherpulse_token");
        sessionStorage.removeItem("aetherpulse_owner");
      }
    }

    setCheckingSession(false);
  }, []);

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoginLoading(true);
    setLoginError("");

    try {
      const response = await fetch(`${API}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.token || !data.owner) {
        throw new Error(data.message || "Login failed.");
      }

      const authenticatedOwner: Owner = data.owner;

      sessionStorage.setItem("aetherpulse_token", data.token);
      sessionStorage.setItem(
        "aetherpulse_owner",
        JSON.stringify(authenticatedOwner)
      );

      setToken(data.token);
      setOwner(authenticatedOwner);
      setPassword("");
    } catch (error) {
      setLoginError(
        error instanceof Error
          ? error.message
          : "Unable to connect to QORIQ."
      );
    } finally {
      setLoginLoading(false);
    }
  }

  function logout() {
    sessionStorage.removeItem("aetherpulse_token");
    sessionStorage.removeItem("aetherpulse_owner");

    setToken("");
    setOwner(null);
    setEvents([]);
    setAuditCount(0);
    setHeartbeatMessage("");
    setDashboardError("");
    setApiStatus("Checking...");
    setPassword("");
  }

  async function loadDashboard(
    authToken: string,
    refresh = false
  ) {
    if (refresh) setRefreshing(true);
    else setLoading(true);

    setDashboardError("");

    try {
      const health = await fetch(`${API}/api/health`);

      if (!health.ok) {
        throw new Error("Backend is currently unavailable.");
      }

      const audit = await fetch(`${API}/api/audit?limit=10`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (!audit.ok) {
        throw new Error("Could not retrieve audit records.");
      }

      const data = await audit.json();

      if (!Array.isArray(data.events)) {
        throw new Error("Invalid audit data received from server.");
      }

      setApiStatus("Connected");
      setAuditCount(
        typeof data.total === "number"
          ? data.total
          : data.events.length
      );
      setEvents(data.events);
    } catch (error) {
      setApiStatus("Disconnected");

      setDashboardError(
        error instanceof Error
          ? error.message
          : "Unable to connect to the server."
      );

      setAuditCount(0);
      setEvents([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function sendHeartbeat() {
    if (!owner || !token) return;

    setHeartbeatLoading(true);
    setHeartbeatMessage("");

    try {
      const response = await fetch(`${API}/api/heartbeat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ownerId: owner.id,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Heartbeat request failed.");
      }

      setHeartbeatMessage("Heartbeat recorded successfully!");
      await loadDashboard(token, true);
    } catch (error) {
      setHeartbeatMessage(
        error instanceof Error
          ? error.message
          : "Could not send heartbeat. Check your connection."
      );
    } finally {
      setHeartbeatLoading(false);
    }
  }

  useEffect(() => {
    if (token && owner) {
      loadDashboard(token);
    }
  }, [token, owner]);

  if (checkingSession) {
    return (
      <main style={loginStyles.shell}>
        <div style={loginStyles.loading}>INITIALIZING QORIQ...</div>
      </main>
    );
  }

  if (!token || !owner) {
    return (
      <main style={loginStyles.shell}>
        <div style={loginStyles.glow} />

        <section style={loginStyles.card}>
          <div style={loginStyles.logo}>Q</div>

          <p style={loginStyles.eyebrow}>
            DECENTRALIZED LEGACY PROTOCOL
          </p>

          <h1 style={loginStyles.title}>
            QORIQ
          </h1>

          <p style={loginStyles.subtitle}>
            Your digital legacy deserves a secure future.
          </p>

          <div style={loginStyles.divider} />

          <h2 style={loginStyles.heading}>Owner Authentication</h2>

          <p style={loginStyles.description}>
            Sign in to access your digital legacy command center.
          </p>

          <form onSubmit={login}>
            <label style={loginStyles.label}>EMAIL ADDRESS</label>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
              style={loginStyles.input}
              autoComplete="username"
            />

            <div style={{ textAlign: "right", marginTop: "14px", marginBottom: "8px" }}>
              <a href="/forgot-password" style={{ color: "#9bc7ff", fontSize: "12px", textDecoration: "none" }}>
                Forgot password?
              </a>
            </div>

            <label style={loginStyles.label}>PASSWORD</label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              style={loginStyles.input}
              autoComplete="current-password"
            />

            {loginError && (
              <p style={loginStyles.error} role="alert">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              style={{
                ...loginStyles.button,
                opacity: loginLoading ? 0.6 : 1,
              }}
            >
              {loginLoading ? "AUTHENTICATING..." : "ACCESS COMMAND CENTER  ->"}
            </button>
          </form>

          <div style={loginStyles.security}>
            <span>â—†</span> SECURE OWNER ACCESS
          </div>

          <p style={loginStyles.footer}>
            QORIQ PROTOCOL Â© 2026
          </p>
        </section>
      </main>
    );
  }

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

        <a href="/" className="nav-item active">â—ˆ Overview</a>
        <a href="/digital-will" className="nav-item">â™¡ Digital Will</a>
        <a href="/guardians" className="nav-item">â—Ž Guardians</a>
        <a href="/heirs" className="nav-item">âŒ Heirs</a>
        <a href="/audit" className="nav-item">â–¤ Audit Trail</a>
<a href="/intelligence" className="nav-item">Intelligence Suite</a>
<a href="/sentinel" className="nav-item">Sentinel</a>

        <div className="sidebar-bottom">
          <div className="secure-dot" />
          <span>Protocol Demo Environment</span>
        </div>
      </aside>

      <section className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">
              DECENTRALIZED AUTONOMOUS PROTOCOL
            </p>
            <h1>Command Center</h1>
            <p className="muted">
              Signed in as {owner.name}
            </p>
          </div>

          <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
            <div className="top-status">
              <span className="status-dot" />
              DEMO MODE
            </div>

            <button className="refresh-button" onClick={logout}>
              Sign Out
            </button>
          </div>
        </header>

        <section className="welcome">
          <div>
            <p className="eyebrow">
              YOUR DIGITAL LEGACY, PROTECTED
            </p>

            <h2>
              Welcome to <span>QORIQ.</span>
            </h2>

            <p>
              A transparent, guardian-governed approach to digital inheritance.
            </p>
          </div>

          <LegacyCore />
        </section>

        <section className="stats-grid">
          <article className="stat-card">
            <span className="stat-label">BACKEND STATUS</span>
            <h2 className={apiStatus === "Connected" ? "green" : "red"}>
              {apiStatus}
            </h2>
            <p>API connectivity</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">AUDIT EVENTS</span>
            <h2>{loading ? "..." : auditCount}</h2>
            <p>Recorded protocol events</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">GOVERNANCE</span>
            <h2>2 / 3</h2>
            <p>Guardian approval threshold</p>
          </article>

          <article className="stat-card">
            <span className="stat-label">SECURITY MODE</span>
            <h2 className="purple">ACTIVE</h2>
            <p>Protocol monitoring</p>
          </article>
        </section>

        {dashboardError && (
          <article className="panel" role="alert">
            <div className="panel-heading">
              <h3>Connection issue</h3>
            </div>

            <p className="muted">{dashboardError}</p>

            <button
              className="refresh-button"
              onClick={() => loadDashboard(token, true)}
              disabled={refreshing}
            >
              {refreshing ? "Reconnecting..." : "Retry connection"}
            </button>
          </article>
        )}

        <section className="content-grid">
          <article className="panel heartbeat-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">OWNER VERIFICATION</p>
                <h3>Heartbeat Monitor</h3>
              </div>

              <span className="live-badge">â— LIVE API</span>
            </div>

            <div className="heartbeat-visual">
              <div className="heartbeat-circle">
                <span>â™¥</span>
              </div>
            </div>

            <p className="muted">
              A heartbeat confirms that the owner is active.
              Inactivity alone is not proof of death.
            </p>

            <button
              className="primary-button"
              onClick={sendHeartbeat}
              disabled={heartbeatLoading || apiStatus !== "Connected"}
            >
              {heartbeatLoading
                ? "Sending Heartbeat..."
                : "Send Test Heartbeat  ->"}
            </button>

            {heartbeatMessage && (
              <p className="muted" role="status">
                {heartbeatMessage}
              </p>
            )}
          </article>

          <article className="panel audit-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">
                  IMMUTABLE ACTIVITY RECORD
                </p>
                <h3>Recent Audit Events</h3>
              </div>

              <button
                className="refresh-button"
                onClick={() => loadDashboard(token, true)}
                disabled={refreshing}
              >
                {refreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {loading ? (
              <p className="muted">Loading audit records...</p>
            ) : events.length === 0 ? (
              <p className="muted">No audit events available.</p>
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

                    <span className="event-arrow">â†—</span>
                  </div>
                ))}
              </div>
            )}
          </article>
        </section>

        <footer>
          <span>QORIQ PROTOCOL Â© 2026</span>
          <span>INACTIVITY != PROOF OF DEATH</span>
        </footer>
      </section>
    </main>
  );
}

const loginStyles: Record<string, React.CSSProperties> = {
  shell: {
    minHeight: "100vh",
    background: "#090c11",
    color: "#edf2f8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    fontFamily: "var(--sans)",
    position: "relative",
    overflow: "hidden",
  },
  glow: {
    position: "absolute",
    width: "480px",
    height: "480px",
    borderRadius: "50%",
    background: "rgba(65, 139, 231, 0.12)",
    filter: "blur(110px)",
    pointerEvents: "none",
  },
  card: {
    position: "relative",
    width: "100%",
    maxWidth: "440px",
    background: "#101720",
    border: "1px solid rgba(160, 179, 199, .16)",
    borderRadius: "10px",
    padding: "42px 36px",
    boxShadow: "0 25px 100px rgba(0,0,0,0.45)",
  },
  logo: {
    width: "52px",
    height: "52px",
    display: "grid",
    placeItems: "center",
    border: "1px solid #3988ee",
    borderRadius: "14px",
    color: "#9bc7ff",
    fontSize: "27px",
    marginBottom: "26px",
  },
  eyebrow: {
    color: "#83b9f4",
    fontSize: "10px",
    letterSpacing: "2.2px",
    fontWeight: 700,
  },
  title: {
    fontSize: "27px",
    letterSpacing: "4px",
    margin: "12px 0",
  },
  subtitle: {
    color: "#8995a5",
    fontSize: "13px",
    lineHeight: 1.7,
  },
  divider: {
    height: "1px",
    background: "rgba(160, 179, 199, .16)",
    margin: "28px 0",
  },
  heading: {
    fontSize: "21px",
    fontWeight: 500,
    marginBottom: "8px",
  },
  description: {
    color: "#8995a5",
    fontSize: "12px",
    lineHeight: 1.7,
    marginBottom: "26px",
  },
  label: {
    display: "block",
    fontSize: "10px",
    letterSpacing: "1.5px",
    color: "#b3b3c2",
    marginBottom: "9px",
    marginTop: "10px",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    background: "#0b1118",
    color: "#edf2f8",
    border: "1px solid rgba(160, 179, 199, .24)",
    borderRadius: "8px",
    padding: "14px",
    outline: "none",
    fontSize: "13px",
  },
  button: {
    width: "100%",
    marginTop: "26px",
    padding: "15px",
    background: "#3988ee",
    color: "#fff",
    border: "none",
    borderRadius: "8px",
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "1px",
    cursor: "pointer",
  },
  error: {
    color: "#ff777f",
    fontSize: "12px",
    marginTop: "15px",
  },
  security: {
    textAlign: "center",
    color: "#91bdff",
    fontSize: "10px",
    letterSpacing: "1.5px",
    marginTop: "28px",
  },
  footer: {
    color: "#68788a",
    fontSize: "9px",
    letterSpacing: "1.5px",
    textAlign: "center",
    marginTop: "32px",
  },
  loading: {
    color: "#9bc7ff",
    letterSpacing: "3px",
    fontSize: "12px",
  },
};


