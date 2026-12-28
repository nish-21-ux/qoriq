"use client";
const modules = [
  {
    code: "01",
    name: "AI LAB",
    subtitle: "MACHINE LEARNING WORKSPACE",
    description: "Profile datasets, train classification and regression models, compare candidates, inspect feature importance and manage saved experiments.",
    href: "/ai-lab",
    action: "OPEN AI LAB",
    tags: ["DATA SCIENCE", "AUTOML", "EXPERIMENTS"]
  },
  {
    code: "02",
    name: "SENTINEL",
    subtitle: "HEARTBEAT INTELLIGENCE",
    description: "Analyze heartbeat intervals for unusual inactivity patterns. Anomaly signals support human review; they do not establish death or authorize any action.",
    href: "/sentinel",
    action: "OPEN SENTINEL",
    tags: ["ANOMALY ANALYSIS", "ISOLATION FOREST", "REVIEW SIGNALS"]
  },
  {
    code: "03",
    name: "PERCEPT",
    subtitle: "VISUAL INTELLIGENCE",
    description: "Analyze images using open-vocabulary object detection, face detection and spatial proximity insights. Predictions and spatial associations require human verification.",
    href: "/percept",
    action: "OPEN PERCEPT",
    tags: ["COMPUTER VISION", "OBJECT DETECTION", "SCENE ANALYSIS"]
  }
];

const cardStyle = {
  background: "linear-gradient(145deg,#11161d,#090c11)",
  border: "1px solid #28313c",
  borderRadius: 10,
  padding: 24,
  minWidth: 0
};

export function CommandCenterContent() {
  return (
    <section style={{minHeight:"100vh",background:"#080b10",color:"#e7edf5",padding:"clamp(22px,5vw,64px)",fontFamily:"Arial, sans-serif"}}>
      <div style={{maxWidth:1180,margin:"0 auto"}}>
        <a href="/intelligence" style={{color:"#91a8c2",fontSize:11,letterSpacing:2,textDecoration:"none"}}>← INTELLIGENCE DIVISION</a>
        <div style={{marginTop:38,marginBottom:34}}>
          <div style={{fontSize:11,letterSpacing:3,color:"#8198b3"}}>QORIQ / INTELLIGENCE DIVISION / COMMAND CENTER</div>
          <h1 style={{fontSize:"clamp(36px,6vw,64px)",letterSpacing:-2,margin:"14px 0",fontWeight:650}}>INTELLIGENCE<span style={{color:"#718ba9"}}>.</span></h1>
          <p style={{maxWidth:720,color:"#9aa7b7",fontSize:14,lineHeight:1.8}}>
            One workspace for machine learning, heartbeat anomaly analysis and visual intelligence. Each module retains its own workflow and local engine integration.
          </p>
        </div>

        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,300px),1fr))",gap:16}}>
          {modules.map((item) => (
            <section key={item.code} style={cardStyle}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{fontSize:11,letterSpacing:2,color:"#8198b3"}}>MODULE / {item.code}</span>
                <span style={{fontSize:10,color:"#7f9bba",border:"1px solid #344354",padding:"5px 8px",borderRadius:4}}>AVAILABLE</span>
              </div>
              <div style={{fontSize:10,letterSpacing:2,color:"#72849a",marginTop:30}}>{item.subtitle}</div>
              <h2 style={{fontSize:30,letterSpacing:-1,margin:"9px 0 12px"}}>{item.name}<span style={{color:"#718ba9"}}>.</span></h2>
              <p style={{fontSize:13,lineHeight:1.8,color:"#a4afbd",minHeight:94}}>{item.description}</p>
              <div style={{display:"flex",flexWrap:"wrap",gap:7,margin:"20px 0 24px"}}>
                {item.tags.map(tag => <span key={tag} style={{fontSize:9,letterSpacing:1,color:"#91a0b2",border:"1px solid #293440",padding:"6px 8px",borderRadius:3}}>{tag}</span>)}
              </div>
              <a href={item.href} style={{display:"block",border:"1px solid #52677f",borderRadius:5,padding:"13px 15px",color:"#e1eaf4",fontSize:10,letterSpacing:1.5,textDecoration:"none",textAlign:"center"}}>
                {item.action} ↗
              </a>
            </section>
          ))}
        </div>

                <a href="/business-analytics" style={{display:"inline-flex",alignItems:"center",gap:9,margin:"0 0 22px",padding:"12px 16px",border:"1px solid #344354",borderRadius:5,color:"#dce5ef",background:"#10151c",fontSize:10,fontWeight:700,letterSpacing:"1.3px",textDecoration:"none"}}>OPEN BUSINESS ANALYTICS ↗</a>{/* QORIQ_BUSINESS_ANALYTICS_LINK */}
        <section style={{marginTop:22,padding:"20px 22px",border:"1px solid #293440",borderRadius:8,background:"#0d1218"}}>
          <div style={{fontSize:10,letterSpacing:2,color:"#8da5bf",marginBottom:10}}>SYSTEM PRINCIPLES</div>
          <p style={{fontSize:12,lineHeight:1.9,color:"#9aa7b7",margin:0}}>
            INACTIVITY ≠ PROOF OF DEATH. Model predictions are signals, not decisions. Visual detections and spatial proximity do not establish identity, intent or real-world interaction. Guardian approval and authorization remain independent of AI analysis.
          </p>
        </section>

        <footer style={{marginTop:30,paddingTop:18,borderTop:"1px solid #202a35",fontSize:10,letterSpacing:1.5,color:"#68788b"}}>
          QORIQ · INTELLIGENCE DIVISION · LOCAL PROCESSING WORKSPACE
        </footer>
      </div>
    </section>
  );
}


