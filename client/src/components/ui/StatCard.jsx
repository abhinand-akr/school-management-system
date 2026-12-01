import { TrendingUp } from "lucide-react";

export function StatCard({ icon: Icon, label, value, description, trend, trendType = "positive", color = "accent", className = "" }) {
  const colorMap = {
    accent: { bg: "var(--accent-soft)", text: "var(--accent)" },
    green: { bg: "var(--green-soft)", text: "var(--green)" },
    violet: { bg: "var(--violet-soft)", text: "var(--violet)" },
    amber: { bg: "var(--amber-soft)", text: "var(--amber)" },
    teal: { bg: "var(--teal-soft)", text: "var(--teal)" },
    red: { bg: "var(--red-soft)", text: "var(--red)" },
  };

  const currentTheme = colorMap[color] || colorMap.accent;

  return (
    <article className={`ui-stat-card ${className}`.trim()}>
      <div
        className="ui-stat-card-icon"
        style={{ background: currentTheme.bg, color: currentTheme.text }}
      >
        <Icon size={22} />
      </div>
      <div className="ui-stat-card-content">
        <p className="ui-stat-card-label">{label}</p>
        <p className="ui-stat-card-value">{value ?? 0}</p>
        {description && <p className="ui-stat-card-description">{description}</p>}
        {trend && (
          <div className={`ui-stat-card-trend ${trendType}`}>
            <TrendingUp size={14} />
            <span>{trend}</span>
          </div>
        )}
      </div>
    </article>
  );
}
