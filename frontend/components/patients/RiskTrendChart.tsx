"use client";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer, Dot
} from "recharts";

interface HistoryPoint {
  risk_score: number;
  risk_level: string;
  recorded_at: string;
}

interface Props {
  history: HistoryPoint[];
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" });
}

function getDotColor(score: number) {
  if (score >= 0.6) return "#ef4444";
  if (score >= 0.3) return "#f59e0b";
  return "#22c55e";
}

export function RiskTrendChart({ history }: Props) {
  if (history.length === 0) {
    return (
      <p className="text-sm text-gray-400 text-center py-8">
        No history recorded yet.
      </p>
    );
  }

  const data = history.map((h, i) => ({
    label:      history.length === 1 ? "Initial" : i === 0 ? "Initial" : `Visit ${i + 1}`,
    date:       formatDate(h.recorded_at),
    score:      +(h.risk_score * 100).toFixed(1),
    risk_level: h.risk_level,
  }));

  const latest = data[data.length - 1];
  const first  = data[0];
  const change = latest.score - first.score;
  const improved = change < 0;

  return (
    <div className="space-y-3">
      {/* Trend summary */}
      {data.length > 1 && (
        <div className="flex items-center gap-2 text-sm">
          <span className={`font-semibold ${improved ? "text-green-600" : "text-red-600"}`}>
            {improved ? "▼" : "▲"} {Math.abs(change).toFixed(1)}%
          </span>
          <span className="text-gray-500">
            {improved ? "improvement" : "increase"} since first visit
            ({first.score}% → {latest.score}%)
          </span>
        </div>
      )}

      <div className="h-[350px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" fontSize={11} />
            <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} fontSize={11} />
            <Tooltip
              formatter={(v) => [`${v}%`, "Risk Score"]}
              labelFormatter={(label) => `Date: ${label}`}
            />
            {/* Risk zone reference lines */}
            <ReferenceLine y={60} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "High", fontSize: 10, fill: "#ef4444" }} />
            <ReferenceLine y={30} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: "Medium", fontSize: 10, fill: "#f59e0b" }} />
            <Line
              type="monotone"
              dataKey="score"
              stroke="#6366f1"
              strokeWidth={2}
              dot={(props) => {
                const { cx, cy, payload } = props;
                return (
                  <Dot
                    key={payload.label}
                    cx={cx}
                    cy={cy}
                    r={5}
                    fill={getDotColor(payload.score / 100)}
                    stroke="white"
                    strokeWidth={2}
                  />
                );
              }}
              activeDot={{ r: 7 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
