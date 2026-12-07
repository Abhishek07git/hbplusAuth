export default function Spinner({ fullScreen = false, label = "Loading…" }) {
  return (
    <div className={fullScreen ? "center-screen" : "center-inline"} role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span className="spinner-label">{label}</span>
    </div>
  );
}