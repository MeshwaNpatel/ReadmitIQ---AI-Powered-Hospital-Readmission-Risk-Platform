"use client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface Props {
  data: Array<{ age_group: string; avg_risk_score: number }>;
}

export function AgeRiskChart({ data }: Props) {
  const formatted = data.map((d) => ({
    ...d,
    pct: +(d.avg_risk_score * 100).toFixed(1),
  }));

  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="age_group" fontSize={13} />
          <YAxis fontSize={12} tickFormatter={(v) => `${v}%`} />
          <Tooltip formatter={(v) => [`${v}%`, "Avg Risk Score"]} />
          <Bar dataKey="pct" fill="#3b82f6" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
