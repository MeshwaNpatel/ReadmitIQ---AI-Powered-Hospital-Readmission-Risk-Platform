"use client";

interface Props {
  shapValues: Record<string, number>;
}

const FEATURE_LABELS: Record<string, string> = {
  age:                    "Age",
  gender_encoded:         "Gender",
  num_total_visits:       "Total Visits",
  num_emergency_visits:   "Emergency Visits",
  num_inpatient_visits:   "Inpatient Visits",
  avg_visit_duration_hrs: "Avg Visit Duration",
  days_since_last_visit:  "Days Since Last Visit",
  num_chronic_conditions: "Chronic Conditions",
  num_medications:        "Medications",
  had_emergency_visit:    "Had Emergency Visit",
  has_diabetes:           "Diabetes",
  has_hypertension:       "Hypertension",
  has_heart_disease:      "Heart Disease",
  has_copd:               "COPD",
};

export function ShapChart({ shapValues }: Props) {
  const data = Object.entries(shapValues)
    .map(([key, value]) => ({ label: FEATURE_LABELS[key] || key, value }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    .slice(0, 8);

  const maxAbs = Math.max(...data.map((d) => Math.abs(d.value)), 0.001);

  return (
    <div className="space-y-3">
      {data.map((item, i) => {
        const pct   = Math.round((Math.abs(item.value) / maxAbs) * 100);
        const pos   = item.value > 0;
        const barCls = pos ? "bg-red-500" : "bg-green-500";
        const valCls = pos ? "text-red-600" : "text-green-600";
        const sign   = pos ? "+" : "";

        return (
          <div key={i} className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-400 w-4 text-right">{i + 1}</span>
                <span className="text-sm font-medium text-gray-800">{item.label}</span>
              </div>
              <span className={`text-xs font-bold tabular-nums ${valCls}`}>
                {sign}{item.value.toFixed(3)}
              </span>
            </div>
            <div className="ml-6 h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${barCls} transition-all`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}

      <p className="text-[10px] text-gray-400 pt-1 ml-6">
        <span className="text-red-500 font-semibold">Red</span> increases risk ·{" "}
        <span className="text-green-500 font-semibold">Green</span> decreases risk
      </p>
    </div>
  );
}
