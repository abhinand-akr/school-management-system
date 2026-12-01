import { AlertCircle } from "lucide-react";

export function EmptyState({
  icon: Icon = AlertCircle,
  title,
  description,
  message = "No data available.",
}) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        <Icon size={24} />
      </div>
      {title && <strong>{title}</strong>}
      <p>{description || message}</p>
    </div>
  );
}
