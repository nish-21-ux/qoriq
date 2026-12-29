"use client";

import { useState } from "react";

const API = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:4000");

const sections = [
  "Overview",
  "Data Science",
  "Model Observatory",
  "Sentinel Agent",
  "Business Analytics"
];

export default function IntelligencePage() {
  const [tab, setTab] = useState("Overview");
  const [report, setReport] = useState("");
  const [loading, setLoading] = useState(false);
  const [analytics, setAnalytics] = useState<any>(null);
  const [analyticsError, setAnalyticsError] = useState("");
  const [heartbeatHistory, setHeartbeatHistory] = useState<any[]>([]);
  const [heartbeatError, setHeartbeatError] = useState("");

  async function analyze() {
    setLoading(true);
    setReport("");

    try {
      const token = sessionStorage.getItem("aetherpulse_token");
      if (!token) throw new Error("Please sign in to QORIQ first.");

      const response = await fetch(`${API}/api/sentinel/analyze`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Analysis failed.");
      }

      setReport(JSON.stringify(result, null, 2));
    } catch (error: any) {
      setReport(error.message || "Analysis unavailable.");
    } finally {
      setLoading(false);
    }
  }

  async function loadAnalytics() {
    setLoading(true);
    setAnalyticsError("");
    setAnalytics(null);

    try {
      const token = sessionStorage.getItem("aetherpulse_token");
      if (!token) throw new Error("Please sign in to QORIQ first.");

      const response = await fetch(`${API}/api/intelligence/analytics`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Analytics could not be loaded.");
      }

      setAnalytics(result);
    } catch (error: any) {
      setAnalyticsError(error.message || "Analytics unavailable.");
    } finally {
      setLoading(false);
    }
  }


  async function loadHeartbeatHistory() {
    setLoading(true);
    setHeartbeatError("");

    try {
      const token = sessionStorage.getItem("aetherpulse_token");
      if (!token) throw new Error("Please sign in to QORIQ first.");

      const response = await fetch(`${API}/api/intelligence/heartbeat-history`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Heartbeat history unavailable.");
      }

      setHeartbeatHistory(result.history ?? []);
    } catch (error: any) {
      setHeartbeatError(error.message || "Could not load heartbeat history.");
    } finally {
      setLoading(false);
    }
  }
  const panel: React.CSSProperties = {
    background: "#0b1019",
    border: "1px solid #202b3b",
    borderRadius: 12,
    padding: 24,
    marginBottom: 18
  };

  const muted: React.CSSProperties = {
    color: "#8998ad",
    fontSize: 13,
    lineHeight: 1.8
  };

  const metricGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
    gap: 14
  };

  function metric(label: string, value: any) {
    return (
      <article style={panel} key={label}>
        <p style={muted}>{label}</p>
        <h2 style={{ color: "#dce8ff", fontSize: 27 }}>
          {value ?? "â€”"}
        </h2>
      </article>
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
        <a href="/" className="nav-item">â—ˆ Overview</a>
        <a href="/digital-will" className="nav-item">â™¡ Digital Will</a>
        <a href="/guardians" className="nav-item">â—Ž Guardians</a>
        <a href="/heirs" className="nav-item">âŒ Heirs</a>
        <a href="/audit" className="nav-item">â–¤ Audit Trail</a>

        <p className="nav-label">INTELLIGENCE</p>
        <a href="/intelligence" className="nav-item active">â—ˆ Intelligence Suite</a>
        <a href="/sentinel" className="nav-item">â—Ž Sentinel</a>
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
            <h1>Intelligence Suite</h1>
            <p className="muted">
              Machine intelligence. Statistical insight. Operational visibility.
            </p>
          </div>
        </header>

        <nav style={{
          display: "flex",
          gap: 9,
          flexWrap: "wrap",
          margin: "25px 0"
        }}>
          {sections.map(section => (
            <button
              key={section}
              onClick={() => setTab(section)}
              style={{
                padding: "11px 16px",
                borderRadius: 6,
                border: `1px solid ${tab === section ? "#568fff" : "#263244"}`,
                background: tab === section ? "#19345e" : "#0b1018",
                color: tab === section ? "#fff" : "#9baac0",
                cursor: "pointer"
              }}
            >
              {section}
            </button>
          ))}
        </nav>

        {tab === "Overview" && <>
          <div style={metricGrid}>
            {[
              ["AI ENGINE", "Isolation Forest"],
              ["DATA PIPELINE", "Heartbeat Events"],
              ["AGENT", "Sentinel Intelligence"],
              ["ANALYTICS", "Owner-scoped data"]
            ].map(([label, value]) => (
              <article style={panel} key={label}>
                <p style={muted}>{label}</p>
                <h2>{value}</h2>
              </article>
            ))}
          </div>

          <article style={panel}>
            <h2>Intelligence Infrastructure</h2>
            <p style={muted}>
              A unified workspace for activity analysis, model monitoring,
              agent-assisted investigation and operational analytics.
            </p>
          </article>
        </>}

        {tab === "Data Science" && <article style={panel}>
          <h2>Activity Data Science</h2>
          <p style={muted}>
            Analyze actual heartbeat intervals with the QORIQ Sentinel engine.
          </p>
          <button onClick={analyze} disabled={loading}>
            {loading ? "ANALYZING..." : "RUN DATA ANALYSIS â†’"}
          </button>
          <pre style={{
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            color: "#9fc1ff",
            marginTop: 20
          }}>{report || "Awaiting analysis."}</pre>
        </article>}

        {tab === "Model Observatory" && <>
          <article style={panel}>
            <h2>Model Observatory</h2>
            <p style={muted}>QORIQ operates two separate inference paths. Their outputs are not interchangeable.</p>
            <div style={metricGrid}>
              <article style={panel}>
                <p style={muted}>SENTINEL / TABULAR ANOMALY SIGNALS</p>
                <h2>Isolation Forest</h2>
                <p style={muted}>Scikit-learn Â· authenticated heartbeat intervals Â· anomaly flags are review signals only.</p>
                <a href="/sentinel" className="nav-item">OPEN SENTINEL â†’</a>
              </article>
              <article style={panel}>
                <p style={muted}>PERCEPT / OPEN-VOCABULARY VISION</p>
                <h2>YOLO-World</h2>
                <p style={muted}>Ultralytics Â· image object predictions, face detection and geometric spatial observations.</p>
                <a href="/percept" className="nav-item">OPEN PERCEPT â†’</a>
              </article>
            </div>
            <p style={muted}>Evaluation: Neither model is benchmarked here against a labelled production evaluation set. Confidence is not accuracy. Drift monitoring and model retraining workflows are not implemented.</p>
          </article>
        </>}

        {tab === "Sentinel Agent" && <article style={panel}>
          <h2>Sentinel Intelligence Agent</h2>
          <p style={muted}>
            Run an authenticated activity investigation and retrieve a
            machine-generated report.
          </p>
          <button onClick={analyze} disabled={loading}>
            {loading ? "INVESTIGATING..." : "INVESTIGATE ACTIVITY â†’"}
          </button>
          <pre style={{
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            color: "#9fc1ff",
            marginTop: 20
          }}>{report || "Agent awaiting investigation."}</pre>
          <p style={muted}>
            Conversational tool orchestration is a future integration.
          </p>
        </article>}

        {tab === "Business Analytics" && <>
          <article style={panel}>
            <h2>Operational Analytics</h2>
            <p style={muted}>
              Authenticated analytics derived from your QORIQ account and
              associated digital legacy records.
            </p>
            <button onClick={loadAnalytics} disabled={loading}>
              {loading ? "LOADING ANALYTICS..." : "LOAD LIVE ANALYTICS â†’"}
            </button>
            {analyticsError && (
              <p style={{ color: "#ff8585", marginTop: 16 }}>
                {analyticsError}
              </p>
            )}
          </article>

          {analytics && <>
            <p style={{ ...muted, marginBottom: 12 }}>
              ACCOUNT-SCOPED DATA Â· LIVE API RESPONSE
            </p>

            <div style={metricGrid}>
              {metric("TOTAL DIGITAL WILLS", analytics.digitalLegacy?.totalWills)}
              {metric("ACTIVE WILLS", analytics.digitalLegacy?.activeWills)}
              {metric("GUARDIANS", analytics.digitalLegacy?.guardians)}
              {metric("HEIRS", analytics.digitalLegacy?.heirs)}
              {metric("GUARDIAN VOTES", analytics.digitalLegacy?.guardianVotes)}
              {metric("HEARTBEAT EVENTS", analytics.activity?.heartbeatCount)}
            </div>

            <article style={panel}>
              <h2>Governance Intelligence</h2>
              <p style={muted}>
                Recorded guardian decisions
              </p>
              {Object.entries(analytics.digitalLegacy?.voteDecisions ?? {}).map(([name, rawValue]) => {
                const value = Number(rawValue) || 0;
                const maximum = Math.max(1, ...Object.values(analytics.digitalLegacy?.voteDecisions ?? {}).map(Number));
                return (
                  <div key={name} style={{ margin: "20px 0" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", color: "#cbd8ed", fontSize: 13, marginBottom: 8 }}>
                      <span>{name}</span><strong>{value}</strong>
                    </div>
                    <div style={{ height: 9, background: "#172233", borderRadius: 3, overflow: "hidden" }}>
                      <div style={{ width: `${value / maximum * 100}%`, height: "100%", background: "linear-gradient(90deg,#315d9c,#78aaff)" }} />
                    </div>
                  </div>
                );
              })}
            </article>

            <article style={panel}>
              <h2>Heartbeat Intelligence</h2>
              <div style={metricGrid}>
                {metric("INTERVALS ANALYZED", analytics.activity?.intervalsAnalyzed)}
                {metric(
                  "MEAN INTERVAL",
                  analytics.activity?.meanIntervalMinutes != null
                    ? `${analytics.activity.meanIntervalMinutes} min`
                    : "â€”"
                )}
              </div>
              <p style={muted}>Heartbeat status distribution</p>
              {Object.entries(analytics.activity?.heartbeatStatuses ?? {}).map(([name, rawValue]) => {
                const value = Number(rawValue) || 0;
                const maximum = Math.max(1, ...Object.values(analytics.activity?.heartbeatStatuses ?? {}).map(Number));
                return (
                  <div key={name} style={{ margin: "20px 0" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", color: "#cbd8ed", fontSize: 13, marginBottom: 8 }}>
                      <span>{name}</span><strong>{value}</strong>
                    </div>
                    <div style={{ height: 9, background: "#172233", borderRadius: 3, overflow: "hidden" }}>
                      <div style={{ width: `${value / maximum * 100}%`, height: "100%", background: "linear-gradient(90deg,#315d9c,#78aaff)" }} />
                    </div>
                  </div>
                );
              })}
            </article>

                        <article style={panel}>
              <h2>Historical Heartbeat Intelligence</h2>
              <p style={muted}>Chronological activity intervals from your authenticated account. Hover over a bar to inspect its timestamp and interval.</p>

              <button onClick={loadHeartbeatHistory} disabled={loading}>
                {loading ? "LOADING HISTORY..." : "LOAD HEARTBEAT HISTORY"}
              </button>

              {heartbeatError && <p style={{ color: "#ff8585" }}>{heartbeatError}</p>}

              {heartbeatHistory.length > 0 ? (
                <>
                  <p style={muted}>
                    {heartbeatHistory.length} recorded events Â· Showing latest 24
                  </p>
                  <div style={{
                    display: "flex",
                    alignItems: "end",
                    gap: 5,
                    height: 150,
                    padding: "12px 0",
                    borderBottom: "1px solid #263244"
                  }}>
                    {heartbeatHistory.slice(-24).map((event: any, index: number) => {
                      const maximum = Math.max(
                        1,
                        ...heartbeatHistory.map((item: any) => Number(item.intervalMinutes) || 0)
                      );
                      const interval = Number(event.intervalMinutes) || 0;
                      const height = event.intervalMinutes == null
                        ? 8
                        : Math.max(8, (interval / maximum) * 100);

                      return (
                        <div
                          key={event.timestamp + index}
                          title={`${new Date(event.timestamp).toLocaleString()} | ${event.status} | ${event.intervalMinutes ?? "First event"} minutes`}
                          style={{
                            flex: 1,
                            minWidth: 3,
                            height: `${height}%`,
                            background: event.status === "ACTIVE"
                              ? "linear-gradient(180deg,#80b5ff,#315d9c)"
                              : "#b77979",
                            borderRadius: "3px 3px 0 0"
                          }}
                        />
                      );
                    })}
                  </div>
                  <p style={muted}>Bar height represents the interval between consecutive recorded heartbeats, not a death or risk probability.</p>
                </>
              ) : (
                <p style={muted}>Load heartbeat history to display the timeline.</p>
              )}
            </article>

            <article style={panel}>
              <h2>Sentinel AI Investigation</h2>
              <p style={muted}>
                Run the authenticated QORIQ Sentinel engine against available heartbeat history using the existing Isolation Forest model.
              </p>
              <button onClick={analyze} disabled={loading}>
                {loading ? "INVESTIGATING..." : "RUN SENTINEL AI INVESTIGATION"}
              </button>
              <pre style={{
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                color: "#9fc1ff",
                marginTop: 20
              }}>{report || "Sentinel is ready. Run an investigation to retrieve its report."}</pre>
              <p style={muted}>
                AI anomalies are review signals only. They cannot establish death, approve guardians or authorize asset release.
              </p>
            </article>
<article style={panel}>
              <h2>Data Scope & Limitations</h2>
              <p style={muted}>
                Account created: {analytics.account?.createdAt
                  ? new Date(analytics.account.createdAt).toLocaleString()
                  : "Unavailable"}
              </p>
              <ul style={muted}>
                {(analytics.limitations ?? []).map((item: any, index: number) => (
                  <li key={index}>
                    {typeof item === "string" ? item : JSON.stringify(item)}
                  </li>
                ))}
              </ul>
              <p style={muted}>
                These metrics describe the authenticated account only.
                They do not represent platform-wide revenue, retention
                or customer activity.
              </p>
            </article>
          </>}
        </>}

        {/* QORIQ_INTELLIGENCE_MODULES */}
        <section style={{marginTop:32}}>
          <div style={{fontSize:11,letterSpacing:3,color:"#829bb8",marginBottom:10}}>
            QORIQ / INTELLIGENCE MODULES
          </div>
          <h2 style={{fontSize:26,letterSpacing:-1,margin:"0 0 18px",color:"#e7edf5"}}>
            COMMAND CENTER<span style={{color:"#829bb8"}}>.</span>
          </h2>
          <div style={{
            display:"grid",
            gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,230px),1fr))",
            gap:14
          }}>
            {[
              {name:"AI LAB",code:"01",desc:"Dataset profiling, machine learning, model training and experiment tracking.",href:"/ai-lab",tags:"DATA SCIENCE · AUTOML"},
              {name:"SENTINEL",code:"02",desc:"Heartbeat interval analysis and anomaly signals for human review.",href:"/sentinel",tags:"ISOLATION FOREST · ANOMALY DETECTION"},
              {name:"PERCEPT",code:"03",desc:"Computer vision, object detection and spatial scene analysis.",href:"/percept",tags:"COMPUTER VISION · VISUAL AI"},
              {name:"BUSINESS ANALYTICS",code:"04",desc:"Authenticated account analytics and heartbeat activity insights.",href:"/business-analytics",tags:"ACCOUNT METRICS · ANALYTICS"}
            ].map((item) => (
              <article key={item.code} style={{
                background:"linear-gradient(145deg,#111923,#0a0e14)",
                border:"1px solid #29394c",
                borderRadius:8,
                padding:21,
                minWidth:0
              }}>
                <div style={{fontSize:10,letterSpacing:2,color:"#819bb9"}}>
                  MODULE / {item.code}
                </div>
                <h3 style={{fontSize:21,margin:"20px 0 10px",color:"#e7edf5"}}>
                  {item.name}
                </h3>
                <p style={{fontSize:12,lineHeight:1.8,color:"#9aa9bb",minHeight:66}}>
                  {item.desc}
                </p>
                <div style={{fontSize:9,letterSpacing:1,color:"#788da6",margin:"15px 0"}}>
                  {item.tags}
                </div>
                <a href={item.href} style={{
                  display:"block",
                  textAlign:"center",
                  padding:"12px",
                  border:"1px solid #526a85",
                  borderRadius:4,
                  color:"#e5edf7",
                  textDecoration:"none",
                  fontSize:10,
                  letterSpacing:1.5
                }}>
                  OPEN MODULE ↗
                </a>
              </article>
            ))}
          </div>
        </section>
        <p style={{
          ...muted,
          marginTop: 30,
          borderTop: "1px solid #202b3b",
          paddingTop: 18
        }}>
          SECURITY: INACTIVITY â‰  PROOF OF DEATH.
          AI analysis cannot approve guardians or authorize asset release.
        </p>
      </section>
    </main>
  );
}









