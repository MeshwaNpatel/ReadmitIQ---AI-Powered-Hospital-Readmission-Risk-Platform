"use client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const LABELS: Record<string, string> = {
  age: "Age",
  gender_encoded: "Gender",
  num_total_visits: "Total visits",
  num_emergency_visits: "Emergency visits",
  num_inpatient_visits: "Inpatient visits",
  avg_visit_duration_hrs: "Avg duration",
  days_since_last_visit: "Days since visit",
  num_chronic_conditions: "Chronic conditions",
  num_medications: "Medications",
  had_emergency_visit: "Had emergency",
  has_diabetes: "Diabetes",
  has_hypertension: "Hypertension",
  has_heart_disease: "Heart disease",
  has_copd: "COPD",
};

interface Props {
  data: Array<{ feature: string; importance: number }>;
}

export function FeatureImportanceChart({ data }: Props) {
  const formatted = data.map((d) => ({
    feature: LABELS[d.feature] || d.feature,
    importance: +(d.importance * 100).toFixed(2),
  }));

  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} layout="vertical" margin={{ left: 90, right: 10 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" fontSize={11} tickFormatter={(v) => `${v}%`} />
          <YAxis type="category" dataKey="feature" fontSize={11} width={85} />
          <Tooltip formatter={(v) => [`${v}%`, "Importance"]} />
          <Bar dataKey="importance" fill="#6366f1" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
