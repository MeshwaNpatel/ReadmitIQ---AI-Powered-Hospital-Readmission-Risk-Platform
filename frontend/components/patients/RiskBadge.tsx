interface Props { level: "HIGH" | "MEDIUM" | "LOW" }

export function RiskBadge({ level }: Props) {
  const styles = {
    HIGH:   { bg: "bg-red-100",    text: "text-red-900",    dot: "bg-red-700"    },
    MEDIUM: { bg: "bg-orange-100", text: "text-orange-800", dot: "bg-orange-600" },
    LOW:    { bg: "bg-indigo-100", text: "text-indigo-700", dot: "bg-indigo-500" },
  };
  const s = styles[level];
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {level} RISK
    </span>
  );
}
