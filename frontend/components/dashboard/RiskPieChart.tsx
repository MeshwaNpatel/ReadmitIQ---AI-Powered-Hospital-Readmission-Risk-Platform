"use client";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

interface Props {
  high: number;
  medium: number;
  low: number;
}

export function RiskPieChart({ high, medium, low }: Props) {
  const total = high + medium + low;

  const data = [
    { name: "High Risk",   value: high,   color: "#dc2626", bg: "bg-red-600"    },
    { name: "Medium Risk", value: medium, color: "#d97706", bg: "bg-amber-600"  },
    { name: "Low Risk",    value: low,    color: "#4f46e5", bg: "bg-indigo-600" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={76}
              dataKey="value"
              strokeWidth={2}
              stroke="#fff"
            >
              {data.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(v) => [Number(v).toLocaleString(), "Patients"]}
              contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e5e7eb" }}
            />
          </PieChart>
        </ResponsiveContainer>
        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-bold text-gray-900">{total.toLocaleString()}</span>
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total</span>
        </div>
      </div>

      {/* Legend */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        {data.map((d) => (
          <div key={d.name} className="flex items-center gap-1.5 text-xs text-gray-600">
            <span className={`w-3 h-3 rounded-sm flex-shrink-0 ${d.bg}`} />
            <span className="font-medium">{d.name}</span>
            <span className="font-bold text-gray-800">
              ({total > 0 ? ((d.value / total) * 100).toFixed(0) : 0}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
