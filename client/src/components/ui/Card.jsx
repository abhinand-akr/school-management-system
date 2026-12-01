export function Card({ title, actionLabel, onAction, children, style = {}, className = "" }) {
  return (
    <section className={`ui-card ${className}`.trim()} style={style}>
      {title && (
        <div className="ui-card-header">
          <h3 className="ui-card-title">{title}</h3>
          {actionLabel && (
            <button type="button" className="ui-card-action" onClick={onAction}>
              {actionLabel}
            </button>
          )}
        </div>
      )}
      {children}
    </section>
  );
}
