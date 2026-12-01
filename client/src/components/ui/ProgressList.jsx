export function ProgressList({ items = [] }) {
  return (
    <div className="ui-progress-list">
      {items.map((item, index) => {
        const value = Number(item.value);
        const percentage = Number.isFinite(value)
          ? Math.max(0, Math.min(100, value))
          : 0;

        return (
          <div className="ui-progress-item" key={item.id || item.label || index}>
            <div className="ui-progress-item-header">
              <span>{item.label}</span>
              <span>
                {item.detail || `${percentage}%`}
              </span>
            </div>
            <div
              className="ui-progress-track"
              role="progressbar"
              aria-label={item.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percentage}
            >
              <span
                className="ui-progress-fill"
                style={{
                  width: `${percentage}%`,
                  background: item.color || "var(--accent)",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
