export default function ObsidianAtmosphere() {
  return (
    <div className="qoriq-atmosphere" aria-hidden="true">
      <div className="qoriq-atmosphere-grid" />
      <div className="qoriq-atmosphere-glow qoriq-atmosphere-glow-a" />
      <div className="qoriq-atmosphere-glow qoriq-atmosphere-glow-b" />
      <div className="qoriq-atmosphere-core-wrap">
        <div className="qoriq-atmosphere-orbit orbit-one"><i /></div>
        <div className="qoriq-atmosphere-orbit orbit-two"><i /></div>
        <div className="qoriq-atmosphere-orbit orbit-three"><i /></div>
        <div className="qoriq-atmosphere-core">
          <span className="qoriq-atmosphere-core-mark">Q</span>
          <span className="qoriq-atmosphere-core-shine" />
        </div>
      </div>
      <span className="qoriq-atmosphere-particle particle-a" />
      <span className="qoriq-atmosphere-particle particle-b" />
      <span className="qoriq-atmosphere-particle particle-c" />
      <span className="qoriq-atmosphere-particle particle-d" />
    </div>
  );
}
