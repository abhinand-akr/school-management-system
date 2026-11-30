import { TrendingUp } from "lucide-react";

export function StatCard({ icon: Icon, label, value, trend, trendType = "positive", color = "accent" }) {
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
    <div className="stat-card">
      <div
        className="stat-icon"
        style={{ background: currentTheme.bg, color: currentTheme.text }}
      >
        <Icon size={22} />
      </div>
      <div className="stat-content">
        <p className="stat-label">{label}</p>
        <h3 className="stat-value">{value}</h3>
        {trend && (
          <div className={`stat-trend ${trendType}`}>
            <TrendingUp size={14} />
            <span>{trend}</span>
          </div>
        )}
      </div>
    </div>
  );
}
