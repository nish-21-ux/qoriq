"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const API = (process.env.NEXT_PUBLIC_AI_URL || "http://127.0.0.1:8000");
const HISTORY_KEY = "qoriq_percept_history_v1";
const DEFAULT_PROMPTS = "person, book, eyeglasses case, glasses case, spectacles, sunglasses, mobile phone, laptop, computer mouse, keyboard, water bottle, cup, wallet, keys, handbag, remote control, watch, pen, notebook, chair, table";

type Detection = { label: string; confidence: number; box: number[] };
type Analysis = {
  success: boolean;
  engine: string;
  detection_mode: string;
  prompt_classes: string[];
  image: { width: number; height: number };
  object_count: number;
  objects: Detection[];
  face_count: number;
  faces: { x: number; y: number; width: number; height: number }[];
  related_concepts: string[];
  relationships: any[];
  scene_groups: Record<string, number[]>;
  inference_ms: number;
  confidence_summary: { mean: number | null; minimum: number | null; maximum: number | null };
  notice: string;
};
type HistoryItem = { id: string; createdAt: string; filename: string; result: Analysis };

export default function PerceptPage() {
  const [result, setResult] = useState<Analysis | null>(null);
  const [selectedNode, setSelectedNode] = useState<any>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState("");
  const [camera, setCamera] = useState(false);
  const [prompts, setPrompts] = useState(DEFAULT_PROMPTS);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyReady, setHistoryReady] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [activeView, setActiveView] = useState("analysis");
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      if (saved) setHistory(JSON.parse(saved));
    } catch { /* Ignore an invalid local history entry. */ }
    finally { setHistoryReady(true); }
  }, []);

  useEffect(() => {
    if (!historyReady) return;
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 40))); }
    catch { setError("Local history storage is full. Clear older browser data to continue saving."); }
  }, [history, historyReady]);

  useEffect(() => () => {
    stream.current?.getTracks().forEach(track => track.stop());
  }, []);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const panel: React.CSSProperties = {
    background: "#0b1019", border: "1px solid #253247", borderRadius: 10,
    padding: 22, marginBottom: 16
  };
  const muted: React.CSSProperties = { color: "#91a1b7", fontSize: 13, lineHeight: 1.8 };
  const button: React.CSSProperties = {
    background: "#14243a", border: "1px solid #35577e", color: "#d9eaff",
    padding: "10px 14px", borderRadius: 5, cursor: "pointer", fontSize: 12, letterSpacing: 1
  };
  const graphConcepts = selectedNode?.type === "object"
    ? (result?.related_concepts ?? [])
    : result?.related_concepts ?? [];

  const historyFiltered = useMemo(() => history.filter(item => {
    const haystack = `${item.filename} ${item.result.objects.map(o => o.label).join(" ")} ${new Date(item.createdAt).toLocaleString()}`.toLowerCase();
    return haystack.includes(historySearch.toLowerCase());
  }), [history, historySearch]);

  const analytics = useMemo(() => {
    const all = history.flatMap(item => item.result.objects);
    const counts: Record<string, number> = {};
    all.forEach(item => counts[item.label] = (counts[item.label] || 0) + 1);
    return {
      scans: history.length,
      detections: all.length,
      meanConfidence: all.length ? all.reduce((sum, item) => sum + item.confidence, 0) / all.length : null,
      meanLatency: history.length ? history.reduce((sum, item) => sum + (item.result.inference_ms || 0), 0) / history.length : null,
      labels: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8)
    };
  }, [history]);

  async function analyze(file: File) {
    setLoading(true); setError(""); setSelectedNode(null); setActiveView("analysis");
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(file));
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("prompts", prompts);
      const response = await fetch(`${API}/vision/analyze`, { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Analysis failed.");
      setResult(data);
      const item: HistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(), filename: file.name, result: data
      };
      setHistory(previous => [item, ...previous].slice(0, 40));
    } catch (e: any) { setError(e.message || "Vision engine unavailable."); }
    finally { setLoading(false); }
  }

  async function startCamera() {
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.current = media; setCamera(true);
      window.setTimeout(() => { if (video.current) video.current.srcObject = media; }, 150);
    } catch { setError("Camera permission denied or unavailable."); }
  }
  function stopCamera() {
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null; setCamera(false);
  }
  function capture() {
    if (!video.current?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.current.videoWidth; canvas.height = video.current.videoHeight;
    canvas.getContext("2d")?.drawImage(video.current, 0, 0);
    canvas.toBlob(blob => { if (blob) void analyze(new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" })); }, "image/jpeg");
  }
  function openHistory(item: HistoryItem) {
    setResult(item.result); setPreview(""); setSelectedNode(null); setActiveView("analysis");
  }

  return (
    <main className="dashboard">
      <style>{`
        .qoriq-graph-edge { stroke-dasharray: 9 8; animation: qoriq-flow 3s linear infinite; }
        .qoriq-graph-node { transition: transform 220ms ease, filter 220ms ease; transform-box: fill-box; transform-origin: center; }
        .qoriq-graph-node:hover { transform: scale(1.08); filter: drop-shadow(0 0 8px #75baff); }
        @keyframes qoriq-flow { to { stroke-dashoffset: -34; } }
        .qoriq-tab { background:#0b1019; border:1px solid #26364b; color:#9fb2cb; padding:10px 14px; cursor:pointer; border-radius:4px; }
        .qoriq-tab.active { background:#17304e; border-color:#5c9ce5; color:#fff; }
        .qoriq-input { width:100%; box-sizing:border-box; background:#080e18; color:#dceaff; border:1px solid #30435c; border-radius:5px; padding:11px; }
      `}</style>
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon">Q</div><div><h2>QORIQ</h2><span>DECENTRALIZED LEGACY</span></div></div>
        <p className="nav-label">WORKSPACE</p>
        <a href="/" className="nav-item">OVERVIEW</a><a href="/digital-will" className="nav-item">DIGITAL WILL</a>
        <a href="/guardians" className="nav-item">GUARDIANS</a><a href="/heirs" className="nav-item">HEIRS</a><a href="/audit" className="nav-item">AUDIT TRAIL</a>
        <p className="nav-label">INTELLIGENCE</p>
        <a href="/intelligence" className="nav-item">INTELLIGENCE SUITE</a><a href="/sentinel" className="nav-item">SENTINEL</a><a href="/percept" className="nav-item active">PERCEPT</a>
        <div className="sidebar-bottom"><span>PROTOCOL DEMO ENVIRONMENT</span></div>
      </aside>

      <section className="main-content">
        <header className="topbar"><div><p className="eyebrow">QORIQ / COMPUTER VISION DIVISION</p><h1>PERCEPT.</h1><p className="muted">Visual signals. Open-vocabulary detection. Spatial context.</p></div></header>
        <nav style={{ display:"flex", gap:8, flexWrap:"wrap", margin:"18px 0 22px" }}>
          {[ ["analysis","LIVE ANALYSIS"], ["history","DETECTION HISTORY"], ["analytics","VISUAL ANALYTICS"] ].map(([key,label]) =>
            <button key={key} className={`qoriq-tab ${activeView===key ? "active" : ""}`} onClick={() => setActiveView(key)}>{label}</button>
          )}
        </nav>

        {activeView === "analysis" && <>
          <article style={panel}>
            <p style={muted}>01 / VISUAL INPUT</p><h2>Visual Intelligence Engine</h2>
            <p style={muted}>Upload an image or capture a camera frame. Add comma-separated object labels to guide open-vocabulary detection.</p>
            <label style={{ ...muted, display:"block", marginBottom:7 }}>CUSTOM VISUAL SEARCH PROMPTS</label>
            <textarea className="qoriq-input" rows={3} value={prompts} onChange={e => setPrompts(e.target.value)} placeholder="book, eyeglasses case, spectacles, laptop" />
            <p style={muted}>Up to 30 labels are sent to YOLO-World. Use concrete object names for best results.</p>
            <input type="file" accept="image/*" disabled={loading} onChange={e => { const file=e.target.files?.[0]; if(file) void analyze(file); e.currentTarget.value=""; }} />
            <div style={{ display:"flex", gap:10, marginTop:18, flexWrap:"wrap" }}>
              {!camera ? <button style={button} onClick={startCamera}>ACTIVATE CAMERA</button> : <><button style={button} onClick={capture} disabled={loading}>CAPTURE & ANALYZE</button><button style={button} onClick={stopCamera}>STOP CAMERA</button></>}
            </div>
            {camera && <video ref={video} autoPlay playsInline muted style={{ width:"100%", maxWidth:650, marginTop:18, borderRadius:8 }} />}
            {preview && <div style={{ position:"relative", display:"inline-block", maxWidth:"100%", marginTop:18, lineHeight:0 }}>
              <img src={preview} alt="Image submitted for visual analysis" style={{ display:"block", maxWidth:"100%", maxHeight:420, borderRadius:8 }} />
              {result && <svg viewBox={`0 0 ${result.image.width} ${result.image.height}`} preserveAspectRatio="xMidYMid meet" style={{ position:"absolute", inset:0, width:"100%", height:"100%", pointerEvents:"none", overflow:"visible" }}>
                {result.objects.map((obj,i) => { const [x1,y1,x2,y2]=obj.box; return <g key={i}><rect x={x1} y={y1} width={x2-x1} height={y2-y1} fill="none" stroke="#55aaff" strokeWidth="3"/><text x={x1} y={Math.max(18,y1-7)} fill="white" stroke="#07111f" strokeWidth="3" paintOrder="stroke" fontSize="16">{obj.label} {(obj.confidence*100).toFixed(0)}%</text></g>; })}
                {result.faces.map((face,i) => <rect key={`f${i}`} x={face.x} y={face.y} width={face.width} height={face.height} fill="none" stroke="#54e6c0" strokeWidth="3"/>)}
              </svg>}
            </div>}
            {loading && <p style={{ color:"#91bfff" }}>PERCEPT ENGINE PROCESSING...</p>}
            {error && <p style={{ color:"#ff8585" }}>{error}</p>}
          </article>

          {result && <>
            <p style={muted}>02 / DETECTION REPORT</p>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))", gap:12 }}>
              {[["OBJECTS",result.object_count],["FACES",result.face_count],["INFERENCE TIME",`${result.inference_ms} ms`],["MEAN CONFIDENCE",result.confidence_summary.mean==null?"â€”":`${(result.confidence_summary.mean*100).toFixed(1)}%`]].map(([label,value])=><article key={String(label)} style={panel}><p style={muted}>{label}</p><h2 style={{fontSize:27,color:"#d8e7ff"}}>{value}</h2></article>)}
            </div>
            <article style={panel}><h2>Object Recognition</h2>{result.objects.map((obj,i)=><div key={i} style={{padding:"11px 0",borderBottom:"1px solid #253247"}}><strong>{obj.label}</strong><span style={{float:"right",color:"#9fc5ff"}}>{(obj.confidence*100).toFixed(1)}%</span><p style={muted}>Bounding box: {obj.box.join(", ")}</p></div>)}{!result.objects.length&&<p style={muted}>No objects detected for the submitted vocabulary.</p>}</article>
            <article style={panel}><h2>Spatial Relationship Intelligence</h2><p style={muted}>Relations are calculated from bounding-box overlap and normalized center distance. They do not establish semantic interaction.</p>{result.relationships.length ? result.relationships.map((r,i)=><div key={i} style={{padding:"9px 0",borderBottom:"1px solid #253247",color:"#cbdcf2"}}><strong>{r.source_label}</strong> <span style={{color:"#8fbaff"}}>â†” {r.relation} â†”</span> <strong>{r.target_label}</strong><p style={muted}>Normalized distance: {r.normalized_distance} Â· IoU: {r.intersection_over_union}</p></div>) : <p style={muted}>No close or overlapping object pairs found in this frame.</p>}</article>
            <article style={panel}><h2>Scene Region Groups</h2><p style={muted}>Coarse position groups based on image coordinates, not semantic scene classification.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:10}}>{Object.entries(result.scene_groups).map(([name,indices])=><div key={name} style={{background:"#080e18",padding:12,border:"1px solid #26364b",borderRadius:5}}><p style={muted}>{name.toUpperCase()}</p><strong>{indices.length} objects</strong></div>)}</div></article>
            <article style={panel}><p style={muted}>03 / RELATIONSHIP INTELLIGENCE</p><h2>Visual Knowledge Graph</h2><p style={muted}>Select an object to inspect its detections and linked spatial observations.</p>
              <div style={{overflowX:"auto",marginTop:16}}><svg viewBox={`0 0 900 ${Math.max(360,Math.max(result.objects.length,result.related_concepts.length)*65+100)}`} style={{width:"100%",minWidth:620,background:"#080e18",borderRadius:8,border:"1px solid #253247"}}>
                {result.relationships.map((r,i)=>{const a=result.objects[r.source_index],b=result.objects[r.target_index];const ai=result.objects.indexOf(a),bi=result.objects.indexOf(b);return <line key={i} x1="245" y1={65+ai*65} x2="245" y2={65+bi*65} className="qoriq-graph-edge" stroke="#d4a85e" strokeWidth="2"/>;})}
                {result.objects.map((obj,i)=><g key={i} className="qoriq-graph-node" onClick={()=>setSelectedNode({type:"object",data:obj,index:i})} style={{cursor:"pointer",opacity:selectedNode?.type==="object"&&selectedNode.index!==i?0.3:1}}><circle cx="225" cy={65+i*65} r="10" fill="#55aaff"/><text x="200" y={70+i*65} textAnchor="end" fill="#d9eaff" fontSize="16">{obj.label}</text></g>)}
                {graphConcepts.slice(0,8).map((concept,i)=><g key={concept}><line x1="250" y1="65" x2="650" y2={65+i*38} className="qoriq-graph-edge" stroke="#42c9aa" strokeWidth="1.5" opacity=".5"/><circle cx="665" cy={65+i*38} r="7" fill="#54e6c0"/><text x="685" y={70+i*38} fill="#b8f5e4" fontSize="14">{concept}</text></g>)}
                <text x="25" y="28" fill="#91a1b7" fontSize="12">DETECTED OBJECTS</text><text x="650" y="28" fill="#91a1b7" fontSize="12">CURATED CONCEPTS</text>
              </svg></div>
              {selectedNode && <div style={{marginTop:14,padding:14,border:"1px solid #438bd5",borderRadius:6}}><strong>{selectedNode.data.label}</strong><p style={muted}>Confidence: {(selectedNode.data.confidence*100).toFixed(1)}% Â· Bounding box: {selectedNode.data.box.join(", ")}</p><button style={button} onClick={()=>setSelectedNode(null)}>CLEAR SELECTION</button></div>}
              <p style={{...muted,marginTop:12}}>Green nodes are curated category associations. Amber links indicate image-space proximity or overlap only.</p>
            </article>
            <article style={panel}><h2>Engine Details & Limitations</h2><p style={muted}>{result.engine}</p><p style={muted}>Vocabulary: {result.prompt_classes.join(", ")}</p><p style={muted}>{result.notice}</p></article>
          </>}
        </>}

        {activeView === "history" && <article style={panel}><h2>Local Detection History</h2><p style={muted}>Up to 40 recent scans are stored in this browser only. Images themselves are not saved.</p><input className="qoriq-input" value={historySearch} onChange={e=>setHistorySearch(e.target.value)} placeholder="Search filename, detected object or date..." />
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:14,gap:10,flexWrap:"wrap"}}><span style={muted}>{historyFiltered.length} matching scans</span><button style={button} onClick={()=>{if(confirm("Clear all locally stored PERCEPT scan history?"))setHistory([]);}}>CLEAR LOCAL HISTORY</button></div>
          {historyFiltered.map(item=><div key={item.id} style={{padding:14,borderBottom:"1px solid #26364b",display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}><div><strong>{item.filename}</strong><p style={muted}>{new Date(item.createdAt).toLocaleString()} Â· {item.result.object_count} objects Â· {item.result.inference_ms} ms</p><p style={muted}>{item.result.objects.map(o=>o.label).join(", ")||"No detections"}</p></div><button style={button} onClick={()=>openHistory(item)}>OPEN REPORT</button></div>)}
          {!historyFiltered.length&&<p style={muted}>No saved scans match this search.</p>}
        </article>}

        {activeView === "analytics" && <>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:12}}>{[["SAVED SCANS",analytics.scans],["TOTAL DETECTIONS",analytics.detections],["MEAN CONFIDENCE",analytics.meanConfidence==null?"â€”":`${(analytics.meanConfidence*100).toFixed(1)}%`],["MEAN INFERENCE",analytics.meanLatency==null?"â€”":`${analytics.meanLatency.toFixed(0)} ms`]].map(([label,value])=><article key={String(label)} style={panel}><p style={muted}>{label}</p><h2 style={{fontSize:27,color:"#d8e7ff"}}>{value}</h2></article>)}</div>
          <article style={panel}><h2>Most Frequent Detected Labels</h2><p style={muted}>Counts are calculated from locally saved scan reports in this browser.</p>{analytics.labels.map(([label,count])=><div key={label} style={{padding:"10px 0",borderBottom:"1px solid #26364b",display:"flex",justifyContent:"space-between"}}><span>{label}</span><strong>{count}</strong></div>)}{!analytics.labels.length&&<p style={muted}>Run an image analysis to build local analytics.</p>}</article>
          <article style={panel}><h2>Measurement Notes</h2><p style={muted}>Inference time is the elapsed request time measured by the AI service around model inference. Mean confidence summarizes model confidence scores; it is not accuracy. No labelled evaluation dataset is connected, so model precision, recall and accuracy are not reported.</p></article>
        </>}
        <p style={{...muted,marginTop:26,borderTop:"1px solid #253247",paddingTop:16}}>QORIQ PERCEPT | FACE DETECTION ONLY. NO IDENTITY RECOGNITION OR BIOMETRIC STORAGE.</p>
      </section>
    </main>
  );
}
