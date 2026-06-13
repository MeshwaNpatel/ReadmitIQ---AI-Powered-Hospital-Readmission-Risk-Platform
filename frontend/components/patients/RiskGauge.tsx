interface Props { score: number }  // 0.0 to 1.0

export function RiskGauge({ score }: Props) {
  const pct = Math.round(score * 100);
  const circumference = 2 * Math.PI * 54;
  const offset = circumference - (pct / 100) * circumference;
  const color = pct >= 60 ? "#ef4444" : pct >= 30 ? "#f59e0b" : "#22c55e";

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r="54" fill="none" stroke="#e5e7eb" strokeWidth="12" />
        <circle
          cx="70" cy="70" r="54" fill="none"
          stroke={color} strokeWidth="12"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 70 70)"
          style={{ transition: "stroke-dashoffset 0.5s ease" }}
        />
        <text x="70" y="66" textAnchor="middle" fontSize="28" fontWeight="600" fill={color}>
          {pct}%
        </text>
        <text x="70" y="84" textAnchor="middle" fontSize="11" fill="#6b7280">
          risk score
        </text>
      </svg>
    </div>
  );
}
