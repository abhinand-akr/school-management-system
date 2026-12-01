export function DataTable({ children, label = "Data table", className = "" }) {
  return (
    <div
      className={`data-table-wrap ${className}`.trim()}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      {children}
    </div>
  );
}
