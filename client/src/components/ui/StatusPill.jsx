export function StatusPill({ status }) {
  const norm = String(status || "pending").toLowerCase();
  return (
    <span className={`status-pill ${norm}`}>
      {status || "Pending"}
    </span>
  );
}
