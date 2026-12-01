import { Bell, CalendarDays, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { EmptyState } from "./EmptyState";

const typeIcons = {
  info: Info,
  event: CalendarDays,
  success: CheckCircle2,
  warning: ShieldAlert,
};

function formatTime(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function NotificationFeed({ items = [] }) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={Bell}
        title="You're all caught up"
        description="New notices will appear here."
      />
    );
  }

  return (
    <div className="notification-feed">
      {items.map((item, index) => {
        const type = String(item.type || "info").toLowerCase();
        const Icon = typeIcons[type] || Info;
        const time = formatTime(item.time || item.createdAt);

        return (
          <article
            className="notification-feed-item"
            data-type={type}
            key={item._id || `${item.title || "notice"}-${index}`}
          >
            <span className="notification-feed-icon">
              <Icon size={18} />
            </span>
            <div className="notification-feed-copy">
              <div className="notification-feed-heading">
                <strong>{item.title || "Notice"}</strong>
                {time && <time>{time}</time>}
              </div>
              <p>{item.body || item.content || item.description || ""}</p>
            </div>
          </article>
        );
      })}
    </div>
  );
}
