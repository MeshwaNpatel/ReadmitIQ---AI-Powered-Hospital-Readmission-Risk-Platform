"use client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ResponsiveContainer } from "recharts";

interface Props {
  high: number;
  medium: number;
  low: number;
}

export function RiskDistributionChart({ high, medium, low }: Props) {
  const data = [
    { name: "High", value: high, color: "#ef4444" },
    { name: "Medium", value: medium, color: "#f59e0b" },
    { name: "Low", value: low, color: "#22c55e" },
  ];

  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" fontSize={13} />
          <YAxis fontSize={12} />
          <Tooltip formatter={(v) => [Number(v).toLocaleString(), "Patients"]} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
