import { Card } from "./Card";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from "recharts";

const COLORS = ["var(--accent)", "var(--green)", "var(--amber)", "var(--violet)", "var(--teal)", "var(--red)"];

export function DonutCard({ title, data = [], height = 220 }) {
  return (
    <Card title={title}>
      {data.length === 0 ? (
        <div className="chart-empty-state" style={{ minHeight: height }}>
          No chart data available.
        </div>
      ) : (
        <div style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={4}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
              />
              <Legend formatter={(value) => <span style={{ color: "var(--text)", fontSize: 12, fontWeight: 500 }}>{value}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
