"use client";

import { useState } from "react";

const API = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:4000");

export default function SentinelPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  async function runAnalysis() {
    setLoading(true);
    setError("");
    setData(null);

    try {
      const token = sessionStorage.getItem("aetherpulse_token");

      if (!token) throw new Error("Please sign in to QORIQ first.");

      const response = await fetch(`${API}/api/sentinel/analyze`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Analysis failed.");
      }

      setData(result);
    } catch (err: any) {
      setError(err.message || "Could not connect to Sentinel.");
    } finally {
      setLoading(false);
    }
  }

  const analysis = data?.analysis;

  const panel: React.CSSProperties = {
    background: "#0b1019",
    border: "1px solid #202b3b",
    borderRadius: 12,
    padding: 24,
    marginBottom: 18,
  };

  const muted: React.CSSProperties = {
    color: "#8793a5",
    fontSize: 13,
    lineHeight: 1.8,
  };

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
        <a href="/" className="nav-item">â—ˆ Overview</a>
        <a href="/digital-will" className="nav-item">â™¡ Digital Will</a>
        <a href="/guardians" className="nav-item">â—Ž Guardians</a>
        <a href="/heirs" className="nav-item">âŒ Heirs</a>
        <a href="/audit" className="nav-item">â–¤ Audit Trail</a>

        <p className="nav-label">INTELLIGENCE</p>
        <a href="/intelligence" className="nav-item">â—ˆ Intelligence Suite</a>
        <a href="/sentinel" className="nav-item active">â—Ž Sentinel Agent</a>
        <a href="/percept" className="nav-item">â—‰ PERCEPT</a>

        <div className="sidebar-bottom">
          <div className="secure-dot" />
          <span>Protocol Demo Environment</span>
        </div>
      </aside>

      <section className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">QORIQ / INTELLIGENCE DIVISION</p>
            <h1>Sentinel Intelligence Agent</h1>
            <p className="muted">
              Authenticated activity investigation and machine-learning analysis.
            </p>
          </div>
        </header>

        <section style={panel}>
          <p style={{ ...muted, letterSpacing: 2 }}>
            MODULE 01 / ACTIVITY INVESTIGATION
          </p>
          <h2>Heartbeat Intelligence</h2>
          <p style={muted}>
            Sentinel retrieves your authenticated heartbeat history and
            evaluates activity intervals using the Isolation Forest model.
          </p>

          <button onClick={runAnalysis} disabled={loading}>
            {loading ? "ANALYZING ACTIVITY..." : "INITIATE INTELLIGENCE SCAN â†’"}
          </button>

          {error && (
            <p style={{ color: "#ff8585", marginTop: 18 }}>{error}</p>
          )}
        </section>

        {data && <>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
            gap: 14,
          }}>
            {[
              ["HEARTBEATS", data.heartbeatCount ?? "â€”"],
              ["INTERVALS ANALYZED", data.intervalsAnalyzed ?? "â€”"],
              ["ANOMALIES DETECTED", analysis?.anomaly_count ?? "â€”"],
              ["MEAN INTERVAL", analysis?.mean_interval != null
                ? `${analysis.mean_interval} min` : "â€”"],
            ].map(([label, value]) => (
              <article style={panel} key={label}>
                <p style={muted}>{label}</p>
                <h2 style={{ color: "#91b6ff", fontSize: 27 }}>{value}</h2>
              </article>
            ))}
          </div>

          <section style={panel}>
            <p style={{ ...muted, letterSpacing: 2 }}>
              MODULE 02 / MODEL OUTPUT
            </p>
            <h2>Intelligence Report</h2>
            <p style={{
              color: analysis?.status === "analysis_complete"
                ? "#8edbb0" : "#e9bd75",
            }}>
              {analysis?.status === "analysis_complete"
                ? "Analysis completed"
                : analysis?.status === "insufficient_data"
                  ? "Insufficient heartbeat history"
                  : analysis?.status || data.status}
            </p>
            <pre style={{
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              background: "#070b12",
              padding: 18,
              borderRadius: 8,
              color: "#a9c7f5",
              fontSize: 12,
              lineHeight: 1.8,
            }}>
              {JSON.stringify(data, null, 2)}
            </pre>
          </section>
        </>}

        <section style={panel}>
          <h2>Agent Capabilities</h2>
          <p style={muted}>
            Current capability: authenticated heartbeat analysis using
            Isolation Forest.
          </p>
          <p style={muted}>
            Conversational tool orchestration and historical investigation
            are planned extensions, not yet implemented.
          </p>
        </section>

        <p style={{
          ...muted,
          borderTop: "1px solid #202b3b",
          paddingTop: 18,
        }}>
          SECURITY NOTICE â€” INACTIVITY â‰  PROOF OF DEATH.
          Anomaly detection cannot independently verify death, approve
          guardians, or authorize digital asset transfers.
        </p>
      </section>
    </main>
  );
}
