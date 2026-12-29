"use client";

import { useState } from "react";

const API = (process.env.NEXT_PUBLIC_AI_URL || "http://127.0.0.1:8000");

export default function AILabPage() {
  const [file, setFile] = useState<File | null>(null);
  const [csv, setCsv] = useState("");
  const [profile, setProfile] = useState<any>(null);
  const [target, setTarget] = useState("");
  const [task, setTask] = useState("auto");
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [stage, setStage] = useState("");

  async function upload(selected: File | null) {
    setFile(selected);
    setProfile(null);
    setResult(null);
    setError("");
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith(".csv")) {
      setError("Please upload a CSV file.");
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setError("Maximum CSV size is 5 MB.");
      return;
    }
    setLoading(true);
    setStage("READING DATASET");
    try {
      const text = await selected.text();
      setCsv(text);
      setStage("PROFILING DATASET");
      const response = await fetch(`${API}/ai-lab/profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv_text: text })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Dataset profiling failed.");
      setProfile(data);
      setTarget(data.columns?.[0]?.name || "");
    } catch (e: any) {
      setError(e.message || "AI engine unavailable.");
    } finally {
      setLoading(false);
      setStage("");
    }
  }

  async function train() {
    if (!csv || !target) return;
    setLoading(true);
    setError("");
    setResult(null);
    setStage("TRAINING AND COMPARING MODELS");
    try {
      const response = await fetch(`${API}/ai-lab/train`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv_text: csv, target, task })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Model training failed.");
      setResult(data);
    } catch (e: any) {
      setError(e.message || "Training failed.");
    } finally {
      setLoading(false);
      setStage("");
    }
  }

  const metricNames = (metrics: any) => Object.entries(metrics || {});
  const pct = (v: any) => `${(Number(v) * 100).toFixed(1)}%`;

  return (
    <main className="lab">
      <style jsx global>{`
        .lab{min-height:100vh;background:#080b10;color:#e9eef6;padding:34px clamp(18px,4vw,56px);font-family:Arial,sans-serif}
        .lab *{box-sizing:border-box}.lab a{color:#a9c8ef;text-decoration:none}
        .lab-top{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;border-bottom:1px solid #202b38;padding-bottom:22px;margin-bottom:30px}
        .lab-brand{font-size:12px;letter-spacing:4px;color:#9ab6d7}.lab-nav{display:flex;gap:18px;flex-wrap:wrap;font-size:12px;color:#8d9bad}
        .lab-kicker{font-size:11px;letter-spacing:3px;color:#82b9ed;margin:0 0 12px}.lab h1{font-size:clamp(32px,5vw,54px);letter-spacing:-2px;margin:0}.lab-sub{color:#91a0b3;line-height:1.7;max-width:700px;font-size:14px}
        .lab-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:26px 0}
        .lab-card{background:#101720;border:1px solid #253242;border-radius:12px;padding:20px;min-width:0}
        .lab-card h3{font-size:13px;letter-spacing:1px;margin:0 0 14px;color:#cbd8e7}
        .lab-number{font-size:28px;font-weight:650}.lab-muted{color:#8292a6;font-size:12px}
        .lab-upload{border:1px dashed #45617d;background:#0d141d;border-radius:12px;padding:28px;text-align:center;margin:22px 0}
        .lab input,.lab select{background:#0a1018;color:#eaf2fb;border:1px solid #33465b;border-radius:7px;padding:12px;width:100%;margin-top:8px}
        .lab button{background:#dcecff;color:#0a1420;border:0;padding:13px 20px;border-radius:7px;font-weight:700;cursor:pointer;margin-top:14px}
        .lab button:disabled{opacity:.45;cursor:not-allowed}.lab table{border-collapse:collapse;width:100%;font-size:12px;min-width:500px}
        .lab th,.lab td{text-align:left;padding:11px;border-bottom:1px solid #253242}.lab th{color:#8faac6;font-weight:600}
        .lab-scroll{overflow:auto}.lab-bar{height:7px;background:#263443;border-radius:8px;overflow:hidden;margin-top:7px}.lab-bar span{display:block;height:100%;background:#79b9f4}
        .lab-error{color:#ff9d9d;background:#281719;border:1px solid #66363b;padding:13px;border-radius:8px;margin:16px 0}
        .lab-status{color:#9fc9f2;font-size:12px;letter-spacing:2px;margin:16px 0}
        .lab-best{border-color:#52799d;background:linear-gradient(135deg,#142333,#101720)}
        @media(max-width:800px){.lab-grid{grid-template-columns:1fr 1fr}}@media(max-width:520px){.lab-grid{grid-template-columns:1fr}.lab{padding:22px 14px}}
      `}</style>

      <header className="lab-top">
        <div className="lab-brand">QORIQ / INTELLIGENCE DIVISION</div>
        <nav className="lab-nav">
          <a href="/">OVERVIEW</a><a href="/intelligence">INTELLIGENCE</a>
          <a href="/sentinel">SENTINEL</a><a href="/percept">PERCEPT</a>
          <a href="/audit">AUDIT</a>
        </nav>
      </header>

      <p className="lab-kicker"><a href="/ai-lab/experiments" style={{display:"inline-flex",alignItems:"center",gap:10,margin:"12px 0 20px",padding:"11px 16px",border:"1px solid #343b45",borderRadius:7,color:"#dce5ef",background:"#11151b",fontSize:11,fontWeight:700,letterSpacing:"1.2px",textDecoration:"none"}}>ADVANCED EXPERIMENTS <span style={{color:"#8ca9c8"}}>↗</span></a>{/* QORIQ_ADVANCED_EXPERIMENTS_LINK */}
MACHINE LEARNING WORKSPACE / 01</p>
      <h1>AI LAB<span style={{color:"#78b9f2"}}>.</span></h1>
      <p className="lab-sub">Dataset intelligence, automated model experiments and explainable machine learning — powered by your local QORIQ AI engine.</p>

      <section className="lab-grid">
        <div className="lab-card"><div className="lab-muted">ENGINE</div><div className="lab-number">LOCAL</div><div className="lab-muted">Private processing on your machine</div></div>
        <div className="lab-card"><div className="lab-muted">TASK MODES</div><div className="lab-number">02</div><div className="lab-muted">Classification / Regression</div></div>
        <div className="lab-card"><div className="lab-muted">EXPERIMENTS</div><div className="lab-number">AUTO</div><div className="lab-muted">Compare candidate models</div></div>
      </section>

      <section className="lab-card">
        <h3>01 / DATASET INGESTION</h3>
        <div className="lab-upload">
          <div style={{fontSize:26,marginBottom:10}}>↑</div>
          <strong>Upload a CSV dataset</strong>
          <p className="lab-muted">Maximum 5 MB · Processed locally by your AI engine</p>
          <input type="file" accept=".csv,text/csv" onChange={e => upload(e.target.files?.[0] || null)} />
          {file && <p className="lab-muted">Selected: {file.name}</p>}
        </div>
        {loading && <div className="lab-status">{stage}...</div>}
        {error && <div className="lab-error">{error}</div>}
      </section>

      {profile && <>
        <section className="lab-grid">
          <div className="lab-card"><div className="lab-muted">ROWS</div><div className="lab-number">{profile.rows}</div></div>
          <div className="lab-card"><div className="lab-muted">FEATURE COLUMNS</div><div className="lab-number">{profile.columns_count}</div></div>
          <div className="lab-card"><div className="lab-muted">DUPLICATE ROWS</div><div className="lab-number">{profile.duplicate_rows}</div></div>
        </section>

        <section className="lab-card">
          <h3>02 / DATASET PROFILE</h3>
          <div className="lab-scroll"><table>
            <thead><tr><th>FEATURE</th><th>TYPE</th><th>MISSING</th><th>UNIQUE</th></tr></thead>
            <tbody>{profile.columns.map((c:any) => <tr key={c.name}><td>{c.name}</td><td>{c.dtype}</td><td>{c.missing}</td><td>{c.unique}</td></tr>)}</tbody>
          </table></div>
        </section>

        <section className="lab-card" style={{marginTop:14}}>
          <h3>03 / EXPERIMENT CONFIGURATION</h3>
          <div className="lab-grid" style={{gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))"}}>
            <label className="lab-muted">TARGET COLUMN
              <select value={target} onChange={e=>setTarget(e.target.value)}>
                {profile.columns.map((c:any)=><option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </label>
            <label className="lab-muted">LEARNING TASK
              <select value={task} onChange={e=>setTask(e.target.value)}>
                <option value="auto">Auto detect</option><option value="classification">Classification</option><option value="regression">Regression</option>
              </select>
            </label>
          </div>
          <button onClick={train} disabled={loading || !target}>RUN MODEL EXPERIMENTS →</button>
        </section>

        <section className="lab-card" style={{marginTop:14}}>
          <h3>04 / DATA PREVIEW</h3>
          <div className="lab-scroll"><table>
            <thead><tr>{profile.columns.map((c:any)=><th key={c.name}>{c.name}</th>)}</tr></thead>
            <tbody>{profile.preview.map((row:any,i:number)=><tr key={i}>{profile.columns.map((c:any)=><td key={c.name}>{String(row[c.name] ?? "—").slice(0,70)}</td>)}</tr>)}</tbody>
          </table></div>
        </section>
      </>}

      {result && <>
        <section className="lab-card lab-best" style={{marginTop:18}}>
          <p className="lab-kicker">EXPERIMENT COMPLETE / BEST CANDIDATE</p>
          <div style={{fontSize:27,fontWeight:700}}>{result.best_model}</div>
          <p className="lab-muted">{result.task.toUpperCase()} · Target: {result.target} · {result.rows_used} usable rows · {result.features_used} features</p>
          <p className="lab-muted">Train: {result.train_rows} rows / Test: {result.test_rows} rows</p>
        </section>

        <section className="lab-card" style={{marginTop:14}}>
          <h3>05 / MODEL COMPARISON</h3>
          <div className="lab-scroll"><table>
            <thead><tr><th>MODEL</th><th>METRICS</th></tr></thead>
            <tbody>{result.models.map((m:any)=><tr key={m.model}><td>{m.model}{m.model===result.best_model?" ★":""}</td><td>{m.error || metricNames(m.metrics).map(([k,v])=>`${k}: ${v}`).join(" · ")}</td></tr>)}</tbody>
          </table></div>
        </section>

        <section className="lab-card" style={{marginTop:14}}>
          <h3>06 / EXPLAINABILITY — PERMUTATION IMPORTANCE</h3>
          {result.feature_importance?.length ? result.feature_importance.map((f:any)=><div key={f.feature} style={{margin:"15px 0"}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:10,fontSize:12}}><span>{f.feature}</span><span>{f.importance}</span></div>
            <div className="lab-bar"><span style={{width:`${Math.max(2,Math.min(100,Math.abs(f.importance)*100))}%`}} /></div>
          </div>) : <p className="lab-muted">Feature importance unavailable for this experiment.</p>}
          <p className="lab-muted">Permutation importance measures how model performance changes when a feature is shuffled. It does not establish causation.</p>
        </section>

        {result.confusion_matrix && <section className="lab-card" style={{marginTop:14}}>
          <h3>07 / CONFUSION MATRIX</h3>
          <div className="lab-scroll"><table>
            <thead><tr><th>ACTUAL / PREDICTED</th>{result.confusion_matrix.labels.map((l:any)=><th key={l}>{l}</th>)}</tr></thead>
            <tbody>{result.confusion_matrix.matrix.map((row:any[],i:number)=><tr key={i}><th>{result.confusion_matrix.labels[i]}</th>{row.map((v:any,j:number)=><td key={j}>{v}</td>)}</tr>)}</tbody>
          </table></div>
        </section>}
        <p className="lab-muted" style={{marginTop:18}}>{result.notice}</p>
      </>}
      <footer className="lab-muted" style={{borderTop:"1px solid #202b38",marginTop:32,paddingTop:18}}>
        QORIQ AI LAB · Local ML workspace · Model outputs require independent validation.
      </footer>
    </main>
  );
}

