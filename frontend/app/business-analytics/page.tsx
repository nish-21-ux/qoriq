"use client";

import { useCallback, useEffect, useState } from "react";

const API = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:4000");

function Panel({title,children}:any) {
  return <section style={{background:"#10151c",border:"1px solid #293440",borderRadius:8,padding:20,minWidth:0}}>
    <div style={{fontSize:10,letterSpacing:2,color:"#91a8c2",marginBottom:16}}>{title}</div>
    {children}
  </section>;
}

function DataView({data}:any) {
  if (data === null || data === undefined) return <p style={{color:"#8290a1"}}>No records returned.</p>;
  if (typeof data !== "object") return <span style={{color:"#dce5ef",overflowWrap:"anywhere"}}>{String(data)}</span>;
  if (Array.isArray(data)) {
    if (!data.length) return <p style={{color:"#8290a1"}}>No records available.</p>;
    if (typeof data[0] === "object" && data[0] !== null) {
      const keys = Array.from(new Set(data.slice(0,30).flatMap((x:any)=>Object.keys(x))));
      return <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
        <thead><tr>{keys.map(k=><th key={k} style={{textAlign:"left",padding:9,borderBottom:"1px solid #34404d",color:"#91a8c2"}}>{k}</th>)}</tr></thead>
        <tbody>{data.slice(0,50).map((row:any,i)=><tr key={i}>{keys.map(k=><td key={k} style={{padding:9,borderBottom:"1px solid #202a35",color:"#c4ceda"}}>{typeof row[k]==="object"?JSON.stringify(row[k]):String(row[k]??"—")}</td>)}</tr>)}</tbody>
      </table>{data.length>50&&<p style={{color:"#8290a1",fontSize:11}}>Showing 50 of {data.length} records.</p>}</div>;
    }
    return <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",color:"#c4ceda",fontSize:12}}>{JSON.stringify(data,null,2)}</pre>;
  }
  return <div style={{display:"grid",gap:10}}>
    {Object.entries(data).map(([key,value]:any)=><div key={key} style={{borderBottom:"1px solid #202a35",paddingBottom:9}}>
      <div style={{fontSize:10,color:"#8297ae",letterSpacing:1,marginBottom:5}}>{key.replace(/_/g," ").toUpperCase()}</div>
      {typeof value==="object"&&value!==null?<DataView data={value}/>:<div style={{fontSize:13,color:"#dce5ef",overflowWrap:"anywhere"}}>{String(value??"—")}</div>}
    </div>)}
  </div>;
}

export default function BusinessAnalyticsPage() {
  const [analytics,setAnalytics] = useState<any>(null);
  const [history,setHistory] = useState<any>(null);
  const [loading,setLoading] = useState(true);
  const [errors,setErrors] = useState<string[]>([]);
  const [updated,setUpdated] = useState("");

  const load = useCallback(async()=>{
    setLoading(true);
    setErrors([]);
    const token = typeof window!=="undefined" ? sessionStorage.getItem("aetherpulse_token") : null;
    const headers:HeadersInit = token ? {Authorization:`Bearer ${token}`} : {};
    const problems:string[] = [];
    const requests = [
      {url:`${API}/api/intelligence/analytics`,name:"Operational analytics",save:setAnalytics},
      {url:`${API}/api/intelligence/heartbeat-history`,name:"Heartbeat history",save:setHistory}
    ];
    await Promise.all(requests.map(async item=>{
      try {
        const response = await fetch(item.url,{headers,cache:"no-store"});
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        item.save(await response.json());
      } catch(error:any) {
        item.save(null);
        problems.push(`${item.name}: ${error.message||"Request failed"}`);
      }
    }));
    setErrors(problems);
    setUpdated(new Date().toLocaleString());
    setLoading(false);
  },[]);

  useEffect(()=>{load();},[load]);

  const countRecords = (value:any):number|null => {
    if(Array.isArray(value)) return value.length;
    if(value && typeof value==="object") {
      for(const [key,item] of Object.entries(value)) {
        if(Array.isArray(item) && /event|history|heartbeat|activity|record|audit/i.test(key)) return item.length;
      }
    }
    return null;
  };

  const heartbeatCount = countRecords(history);

  return <main style={{minHeight:"100vh",background:"#080b10",color:"#e7edf5",padding:"clamp(20px,5vw,60px)",fontFamily:"Arial,sans-serif"}}>
    <div style={{maxWidth:1180,margin:"0 auto"}}>
      <a href="/intelligence/command-center" style={{color:"#91a8c2",fontSize:11,letterSpacing:2,textDecoration:"none"}}>← INTELLIGENCE COMMAND CENTER</a>
      <header style={{margin:"36px 0"}}>
        <div style={{fontSize:10,letterSpacing:3,color:"#8198b3"}}>QORIQ / INTELLIGENCE DIVISION / BUSINESS ANALYTICS</div>
        <h1 style={{fontSize:"clamp(36px,6vw,62px)",letterSpacing:-2,margin:"12px 0"}}>BUSINESS ANALYTICS<span style={{color:"#718ba9"}}>.</span></h1>
        <p style={{maxWidth:700,color:"#9aa7b7",fontSize:13,lineHeight:1.8}}>Operational visibility from QORIQ backend records. Metrics are retrieved from existing APIs; unavailable data is never replaced with fabricated values.</p>
        <button onClick={load} disabled={loading} style={{marginTop:12,padding:"11px 16px",background:"#17212c",border:"1px solid #42566d",borderRadius:5,color:"#e1eaf4",cursor:"pointer",fontSize:10,letterSpacing:1.3}}>{loading?"REFRESHING...":"↻ REFRESH ANALYTICS"}</button>
        <span style={{fontSize:10,color:"#718195",marginLeft:14}}>Last refresh: {updated||"Not yet loaded"}</span>
      </header>

      {errors.length>0&&<div style={{padding:15,marginBottom:18,border:"1px solid #735b3c",background:"#211a12",borderRadius:6,color:"#e0c59c",fontSize:12}}>
        Some data sources could not be reached. Check that the QORIQ backend is running and that you are signed in.
        {errors.map(e=><div key={e} style={{marginTop:5}}>{e}</div>)}
      </div>}

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12,marginBottom:16}}>
        <Panel title="OPERATIONAL ANALYTICS"><div style={{fontSize:22}}>{loading?"…":analytics?"CONNECTED":"UNAVAILABLE"}</div><div style={{fontSize:11,color:"#8290a1",marginTop:6}}>Existing backend endpoint</div></Panel>
        <Panel title="HEARTBEAT HISTORY"><div style={{fontSize:22}}>{loading?"…":heartbeatCount===null?(history?"AVAILABLE":"—"):heartbeatCount}</div><div style={{fontSize:11,color:"#8290a1",marginTop:6}}>{heartbeatCount===null?"Records not exposed as a simple list":"Returned history records"}</div></Panel>
        <Panel title="DATA SOURCES"><div style={{fontSize:22}}>02</div><div style={{fontSize:11,color:"#8290a1",marginTop:6}}>Analytics + heartbeat history</div></Panel>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,420px),1fr))",gap:16}}>
        <Panel title="01 / OPERATIONAL METRICS">
          {loading?<p style={{color:"#8290a1"}}>Loading backend analytics…</p>:analytics?<DataView data={analytics}/>:<p style={{color:"#8290a1",fontSize:12}}>No analytics data returned. Sign in and verify the backend service.</p>}
        </Panel>
        <Panel title="02 / HEARTBEAT ACTIVITY">
          {loading?<p style={{color:"#8290a1"}}>Loading heartbeat history…</p>:history?<DataView data={history}/>:<p style={{color:"#8290a1",fontSize:12}}>Heartbeat history is currently unavailable.</p>}
        </Panel>
      </div>

      <Panel title="03 / INTELLIGENCE MODULES">
        <div style={{display:"flex",flexWrap:"wrap",gap:12}}>
          {[["AI LAB","/ai-lab"],["SENTINEL","/sentinel"],["PERCEPT","/percept"],["AUDIT","/audit"]].map(([name,url])=><a key={name} href={url} style={{padding:"12px 16px",border:"1px solid #344354",borderRadius:5,color:"#dce5ef",textDecoration:"none",fontSize:10,letterSpacing:1.2}}>{name} ↗</a>)}
        </div>
      </Panel>

      <footer style={{marginTop:28,paddingTop:18,borderTop:"1px solid #202a35",fontSize:10,lineHeight:1.8,color:"#718195"}}>
        QORIQ BUSINESS ANALYTICS · Existing backend data only · No synthetic KPIs.
        <br/>Heartbeat anomalies are review signals, not proof of death or authorization for asset release.
      </footer>
    </div>
  </main>;
}
