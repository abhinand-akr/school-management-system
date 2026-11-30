import { AlertCircle } from "lucide-react";

export function EmptyState({ message = "No data available." }) {
  return (
    <div className="empty-state">
      <AlertCircle size={24} />
      <p style={{ margin: 0, fontSize: 13, fontWeight: 500 }}>{message}</p>
    </div>
  );
}
