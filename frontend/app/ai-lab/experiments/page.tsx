"use client";
import { useEffect, useState } from "react";

const API = (process.env.NEXT_PUBLIC_AI_URL || "http://127.0.0.1:8000");
const css = `
.wrap{max-width:1180px;margin:auto;padding:34px 26px;color:#e8edf4}
.kicker{font-size:10px;letter-spacing:3px;color:#8b9bad}
h1{font-size:42px;letter-spacing:-2px;margin:10px 0}
.sub{color:#8e9aaa;font-size:13px;margin-bottom:28px}
.panel{background:#10151d;border:1px solid #27313d;border-radius:12px;padding:20px;margin:16px 0}
.btn{background:#dce6f1;color:#10151d;border:0;border-radius:6px;padding:11px 16px;font-weight:700;cursor:pointer}
.btn2{background:#192330;color:#dce6f1;border:1px solid #344253;border-radius:6px;padding:9px 13px;cursor:pointer}
input,select,textarea{background:#090e14;color:#e8edf4;border:1px solid #344253;border-radius:6px;padding:10px;width:100%;margin:7px 0 13px}
label{font-size:11px;color:#9baaba;letter-spacing:1px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
small,.muted{color:#8e9aaa;font-size:12px}
table{width:100%;border-collapse:collapse;font-size:12px}td,th{text-align:left;padding:11px;border-bottom:1px solid #26313e}
.error{color:#ff9b9b}.ok{color:#9ed9b0}
`;
export default function ExperimentsPage(){
 const [csv,setCsv]=useState(""); const [target,setTarget]=useState("final_result");
 const [task,setTask]=useState("classification"); const [history,setHistory]=useState<any[]>([]);
 const [result,setResult]=useState<any>(null); const [assistant,setAssistant]=useState<any>(null);
 const [busy,setBusy]=useState(false); const [msg,setMsg]=useState("");
 async function load(){try{const r=await fetch(API+"/ai-lab/experiments");const j=await r.json();setHistory(j.experiments||[])}catch{setMsg("AI Engine unavailable. Start the local engine on port 8000.")}}
 useEffect(()=>{load()},[]);
 async function train(){
  setBusy(true);setMsg("");setResult(null);setAssistant(null);
  try{const r=await fetch(API+"/ai-lab/advanced/train",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({csv_text:csv,target,task})});
   const j=await r.json();if(!r.ok)throw new Error(j.detail||"Training failed");setResult(j);await load();
  }catch(e:any){setMsg(e.message)}finally{setBusy(false)}
 }
 async function explain(){
  if(!result)return;setBusy(true);
  try{const r=await fetch(API+"/ai-lab/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({experiment:result})});const j=await r.json();if(!r.ok)throw new Error(j.detail||"Assistant unavailable");setAssistant(j)}
  catch(e:any){setMsg(e.message)}finally{setBusy(false)}
 }
 return <main className="wrap"><style>{css}</style>
  <div className="kicker">QORIQ / INTELLIGENCE DIVISION / EXPERIMENT ARCHIVE</div>
  <a href="/ai-lab" style={{display:"inline-flex",margin:"8px 0 18px",color:"#aabbd0",fontSize:11,letterSpacing:"1px",textDecoration:"none"}}>← ORIGINAL AI LAB {/* QORIQ_RETURN_TO_AILAB */}</a>
<h1>MODEL WORKSPACE<span style={{color:"#8198b4"}}>.</span></h1>
  <p className="sub">Persistent experiments · Classification · Regression · Model export · Local research assistant</p>
  <div className="panel"><div className="kicker">01 / NEW EXPERIMENT</div>
   <div className="grid"><div><label>CSV DATASET</label><textarea rows={5} placeholder="Paste CSV including the header row..." value={csv} onChange={e=>setCsv(e.target.value)}/></div>
   <div><label>TARGET COLUMN</label><input value={target} onChange={e=>setTarget(e.target.value)} placeholder="target"/>
    <label>LEARNING TASK</label><select value={task} onChange={e=>setTask(e.target.value)}><option value="classification">Classification</option><option value="regression">Regression</option></select>
    <button className="btn" disabled={busy||!csv.trim()||!target.trim()} onClick={train}>{busy?"PROCESSING...":"TRAIN & SAVE EXPERIMENT →"}</button></div></div>
   {msg&&<p className="error">{msg}</p>}
  </div>
  {result&&<div className="panel"><div className="kicker">02 / EXPERIMENT RESULT</div><h2>{result.best_model}</h2>
   <p className="muted">{result.task} · Target: {result.target} · {result.rows} rows · {result.features?.length} features · Test: {result.test_rows}</p>
   <table><thead><tr><th>MODEL</th><th>METRICS</th></tr></thead><tbody>{result.comparison?.map((x:any)=><tr key={x.model}><td>{x.model}</td><td>{x.error||JSON.stringify(x.metrics)}</td></tr>)}</tbody></table>
   <p><a className="btn2" href={API+result.model_download}>DOWNLOAD TRAINED MODEL (.joblib)</a> <button className="btn2" onClick={explain}>ASK QORIQ RESEARCH ASSISTANT</button></p>
  </div>}
  {assistant&&<div className="panel"><div className="kicker">03 / RESEARCH ASSISTANT</div><h3>{assistant.summary}</h3><ul>{assistant.recommendations?.map((x:string,i:number)=><li key={i} style={{margin:"10px 0",color:"#b9c5d2"}}>{x}</li>)}</ul><small>{assistant.validation_note}</small></div>}
  <div className="panel"><div className="kicker">04 / SAVED EXPERIMENT HISTORY</div>
   {!history.length?<p className="muted">No saved experiments yet. Train a model to create your first record.</p>:
   <table><thead><tr><th>MODEL</th><th>TASK</th><th>TARGET</th><th>ROWS</th><th>MODEL FILE</th></tr></thead><tbody>{history.map((x:any)=><tr key={x.id}><td>{x.best_model||"Saved experiment"}</td><td>{x.task||"—"}</td><td>{x.target||"—"}</td><td>{x.rows||"—"}</td><td>{x.id?<a href={API+"/ai-lab/models/"+x.id+"/download"}>Download</a>:"—"}</td></tr>)}</tbody></table>}
   <button className="btn2" onClick={load}>REFRESH HISTORY</button>
  </div>
  <p className="muted">QORIQ AI LAB · Models and experiment records are stored locally on this machine. Validate models independently before real-world use.</p>
 </main>
}

