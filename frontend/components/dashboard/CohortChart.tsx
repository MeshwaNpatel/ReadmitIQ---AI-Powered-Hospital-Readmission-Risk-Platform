"use client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import { CohortEntry } from "@/lib/types";

interface Props {
  data: CohortEntry[];
}

const COHORT_COLORS: Record<string, string> = {
  "Multi-Condition": "#6366f1",
  "Diabetes":        "#f97316",
  "Hypertension":    "#a855f7",
  "Heart Disease":   "#ef4444",
  "COPD":            "#3b82f6",
  "No Conditions":   "#22c55e",
};

function riskColor(score: number) {
  if (score >= 0.6) return "text-red-600";
  if (score >= 0.3) return "text-amber-600";
  return "text-green-600";
}

interface TooltipProps {
  active?: boolean;
  payload?: Array<{ payload: CohortEntry }>;
}

function CustomTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[160px]">
      <p className="font-semibold text-gray-900 mb-2">{d.label}</p>
      <div className="flex justify-between gap-4">
        <span className="text-gray-500">Patients</span>
        <span className="font-medium text-gray-900">{d.count.toLocaleString()}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-gray-500">Avg Risk</span>
        <span className={`font-bold ${riskColor(d.avg_risk_score)}`}>
          {(d.avg_risk_score * 100).toFixed(1)}%
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-gray-500">HIGH risk</span>
        <span className="font-medium text-red-600">{(d.high_pct * 100).toFixed(1)}%</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-gray-500">Avg Medications</span>
        <span className="font-medium text-gray-900">{d.avg_medications}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-gray-500">Avg Age</span>
        <span className="font-medium text-gray-900">{d.avg_age} yrs</span>
      </div>
    </div>
  );
}

export function CohortChart({ data }: Props) {
  const chartData = data.map((d) => ({
    ...d,
    pct: +(d.avg_risk_score * 100).toFixed(1),
  }));

  return (
    <div className="space-y-6">
      {/* Bar chart */}
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 5, right: 16, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              fontSize={11}
              tick={{ fill: "#6b7280" }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tickFormatter={(v) => `${v}%`}
              fontSize={11}
              tick={{ fill: "#6b7280" }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
            <Bar dataKey="pct" radius={[4, 4, 0, 0]} maxBarSize={56}>
              {chartData.map((entry) => (
                <Cell
                  key={entry.label}
                  fill={COHORT_COLORS[entry.label] ?? "#94a3b8"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3">
        {data.map((d) => (
          <div key={d.label} className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
              style={{ backgroundColor: COHORT_COLORS[d.label] ?? "#94a3b8" }}
            />
            <span className="text-xs text-gray-600">{d.label}</span>
          </div>
        ))}
      </div>

      {/* Summary table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Cohort</th>
              <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Patients</th>
              <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Avg Risk</th>
              <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">HIGH %</th>
              <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Avg Meds</th>
              <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Avg Age</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.map((d, i) => (
              <tr key={d.label} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-sm flex-shrink-0"
                      style={{ backgroundColor: COHORT_COLORS[d.label] ?? "#94a3b8" }}
                    />
                    <span className="font-medium text-gray-800">{d.label}</span>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-right text-gray-700">
                  {d.count.toLocaleString()}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <span className={`font-bold ${riskColor(d.avg_risk_score)}`}>
                    {(d.avg_risk_score * 100).toFixed(1)}%
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right">
                  <span className="font-medium text-red-600">
                    {(d.high_pct * 100).toFixed(1)}%
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right text-gray-700">{d.avg_medications}</td>
                <td className="px-4 py-2.5 text-right text-gray-700">{d.avg_age}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-gray-400">
        Cohorts overlap — patients with multiple conditions appear in each applicable group.
        Multi-Condition = 2 or more chronic conditions.
      </p>
    </div>
  );
}
