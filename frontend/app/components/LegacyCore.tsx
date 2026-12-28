"use client";

import { useState } from "react";
import "./legacy-core.css";

type Tilt = { x: number; y: number };

export default function LegacyCore() {
  const [tilt, setTilt] = useState<Tilt>({ x: 0, y: 0 });

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    setTilt({ x: y * -13, y: x * 17 });
  }

  function resetTilt() {
    setTilt({ x: 0, y: 0 });
  }

  return (
    <div
      className="legacy-core-scene"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      role="img"
      aria-label="Interactive three-dimensional QORIQ legacy core with rotating orbital security rings"
    >
      <div className="legacy-core-label legacy-core-label-top">
        <span className="legacy-core-live-dot" /> CORE SYSTEM / ONLINE
      </div>

      <div
        className="legacy-core-stage"
        style={{
          transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        }}
      >
        <div className="legacy-core-aura" />
        <div className="legacy-core-orbit legacy-core-orbit-a">
          <span className="legacy-core-orbit-node node-a" />
          <span className="legacy-core-orbit-node node-b" />
        </div>
        <div className="legacy-core-orbit legacy-core-orbit-b">
          <span className="legacy-core-orbit-node node-c" />
        </div>
        <div className="legacy-core-orbit legacy-core-orbit-c" />

        <div className="legacy-core-sphere">
          <div className="legacy-core-sphere-shadow" />
          <div className="legacy-core-latitude latitude-one" />
          <div className="legacy-core-latitude latitude-two" />
          <div className="legacy-core-longitude longitude-one" />
          <div className="legacy-core-longitude longitude-two" />
          <div className="legacy-core-specular" />
          <div className="legacy-core-insignia">Q</div>
        </div>

        <span className="legacy-core-particle particle-one" />
        <span className="legacy-core-particle particle-two" />
        <span className="legacy-core-particle particle-three" />
        <span className="legacy-core-particle particle-four" />
      </div>

      <div className="legacy-core-label legacy-core-label-bottom">
        <span>HIVE</span><i /> <span>NILLION</span><i /> <span>GUARDIAN NETWORK</span>
      </div>
    </div>
  );
}
