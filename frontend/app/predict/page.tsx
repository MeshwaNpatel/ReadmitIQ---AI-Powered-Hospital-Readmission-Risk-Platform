"use client";
import { useState } from "react";
import { predictRisk } from "@/lib/api";
import { RiskGauge } from "@/components/patients/RiskGauge";
import { RiskBadge } from "@/components/patients/RiskBadge";
import { ShapChart } from "@/components/prediction/ShapChart";
import { ExplainCard } from "@/components/prediction/ExplainCard";
import { PredictResponse } from "@/lib/types";

const DEFAULT_FORM = {
  age: 0,
  gender_encoded: 0,
  num_total_visits: 0,
  num_emergency_visits: 0,
  num_inpatient_visits: 0,
  avg_visit_duration_hrs: 0,
  days_since_last_visit: 0,
  num_chronic_conditions: 0,
  num_medications: 0,
  had_emergency_visit: 0,
  has_diabetes: 0,
  has_hypertension: 0,
  has_heart_disease: 0,
  has_copd: 0,
};

const SAMPLE_PATIENT = {
  age: 68,
  gender_encoded: 1,
  num_total_visits: 14,
  num_emergency_visits: 3,
  num_inpatient_visits: 4,
  avg_visit_duration_hrs: 12,
  days_since_last_visit: 22,
  num_chronic_conditions: 3,
  num_medications: 7,
  had_emergency_visit: 1,
  has_diabetes: 1,
  has_hypertension: 1,
  has_heart_disease: 1,
  has_copd: 0,
};

type FormState = typeof DEFAULT_FORM;

const NUMERIC_FIELDS: Array<{ key: keyof FormState; label: string; min: number; max: number; icon: string }> = [
  { key: "age",                    label: "Age",                     min: 0,   max: 120,  icon: "person" },
  { key: "num_total_visits",       label: "Total Visits",            min: 0,   max: 500,  icon: "calendar_month" },
  { key: "num_emergency_visits",   label: "Emergency Visits",        min: 0,   max: 100,  icon: "emergency" },
  { key: "num_inpatient_visits",   label: "Inpatient Visits",        min: 0,   max: 100,  icon: "hotel" },
  { key: "avg_visit_duration_hrs", label: "Avg Visit Duration (hrs)",min: 0,   max: 720,  icon: "schedule" },
  { key: "days_since_last_visit",  label: "Days Since Last Visit",   min: 0,   max: 3650, icon: "history" },
  { key: "num_chronic_conditions", label: "Chronic Conditions",      min: 0,   max: 50,   icon: "monitor_heart" },
  { key: "num_medications",        label: "Medications",             min: 0,   max: 50,   icon: "medication" },
];

const TOGGLE_FIELDS: Array<{ key: keyof FormState; label: string; icon: string }> = [
  { key: "had_emergency_visit", label: "Had Emergency Visit", icon: "emergency" },
  { key: "has_diabetes",        label: "Diabetes",            icon: "glucose" },
  { key: "has_hypertension",    label: "Hypertension",        icon: "favorite" },
  { key: "has_heart_disease",   label: "Heart Disease",       icon: "cardiology" },
  { key: "has_copd",            label: "COPD",                icon: "pulmonology" },
];

export default function PredictPage() {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleNumeric = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: Number(value) }));
  };

  const handleToggle = (key: keyof FormState) => {
    setForm((prev) => ({ ...prev, [key]: prev[key] === 1 ? 0 : 1 }));
  };

  const handleReset = () => {
    setForm(DEFAULT_FORM);
    setResult(null);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await predictRisk(form);
      setResult(data);
    } catch {
      setError("Prediction failed. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">

      {/* TopAppBar */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm h-16 w-full px-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-indigo-600 text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>labs</span>
          <h2 className="text-xl font-bold text-indigo-700">New Prediction</h2>
          <div className="hidden sm:block h-6 w-px bg-gray-200" />
          <span className="hidden sm:block text-sm text-gray-400">Manual 30-day readmission risk assessment</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setForm(SAMPLE_PATIENT); setResult(null); setError(""); }}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg text-sm font-semibold hover:bg-indigo-100 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">person_search</span>
            <span className="hidden sm:inline">Load Sample</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">restart_alt</span>
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </header>

      {/* Content */}
      <div className="p-6 max-w-[1280px] mx-auto w-full space-y-6">

        <div className={result ? "grid lg:grid-cols-2 gap-6 items-start" : ""}>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">

            {/* Patient Data */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
              <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
                <span className="material-symbols-outlined text-indigo-600 bg-indigo-50 p-1.5 rounded-lg text-[20px]">person_search</span>
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Patient Data</h2>
                  <p className="text-xs text-gray-400">Enter visit history and clinical measurements</p>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                {NUMERIC_FIELDS.map((f) => (
                  <div key={f.key}>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                      <span className="material-symbols-outlined text-gray-400 text-[14px]">{f.icon}</span>
                      {f.label}
                    </label>
                    <input
                      type="number"
                      min={f.min}
                      max={f.max}
                      value={form[f.key]}
                      onChange={(e) => handleNumeric(f.key, e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all bg-gray-50 focus:bg-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Clinical Flags */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
              <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
                <span className="material-symbols-outlined text-red-600 bg-red-50 p-1.5 rounded-lg text-[20px]">flag</span>
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Clinical Flags</h2>
                  <p className="text-xs text-gray-400">Toggle conditions and prior emergency visits</p>
                </div>
              </div>

              {/* Gender */}
              <div className="flex items-center gap-4">
                <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide w-16">Gender</label>
                <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden">
                  {[{ label: "Female", value: 0 }, { label: "Male", value: 1 }].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, gender_encoded: opt.value }))}
                      className={`px-6 py-2 text-sm font-semibold transition-colors ${
                        form.gender_encoded === opt.value
                          ? "bg-indigo-600 text-white"
                          : "bg-white text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="grid sm:grid-cols-2 gap-3">
                {TOGGLE_FIELDS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => handleToggle(f.key)}
                    className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-semibold transition-all ${
                      form[f.key]
                        ? "bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm"
                        : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`material-symbols-outlined text-[18px] ${form[f.key] ? "text-indigo-600" : "text-gray-400"}`} style={{ fontVariationSettings: form[f.key] ? "'FILL' 1" : "'FILL' 0" }}>{f.icon}</span>
                      <span>{f.label}</span>
                    </div>
                    <div className={`w-10 h-5 rounded-full transition-colors flex-shrink-0 ${form[f.key] ? "bg-indigo-500" : "bg-gray-300"}`}>
                      <span className={`block w-4 h-4 mt-0.5 rounded-full bg-white shadow transition-transform ${form[f.key] ? "translate-x-5" : "translate-x-0.5"}`} />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                <span className="material-symbols-outlined text-[18px]">error</span>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              {loading ? (
                <>
                  <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Running prediction…
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[20px]">troubleshoot</span>
                  Predict Readmission Risk
                </>
              )}
            </button>
          </form>

          {/* Result Panel */}
          {result && (
            <div className="space-y-6">

              {/* Risk Score Hero */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                <div className="flex items-center gap-3 pb-4 border-b border-gray-100 mb-5">
                  <span className="material-symbols-outlined text-indigo-600 bg-indigo-50 p-1.5 rounded-lg text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>assessment</span>
                  <h2 className="text-base font-semibold text-gray-900">Prediction Result</h2>
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  <RiskGauge score={result.risk_score} />
                  <div className="space-y-3 text-center sm:text-left">
                    <RiskBadge level={result.risk_level} />
                    <p className="text-3xl font-bold text-gray-900">
                      {(result.risk_score * 100).toFixed(1)}%
                    </p>
                    <p className="text-sm text-gray-500">
                      probability of readmission<br />within 30 days
                    </p>
                  </div>
                </div>
              </div>

              {/* SHAP Chart */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                <div className="flex items-center gap-3 pb-4 border-b border-gray-100 mb-4">
                  <span className="material-symbols-outlined text-orange-600 bg-orange-50 p-1.5 rounded-lg text-[20px]">bar_chart</span>
                  <div>
                    <h2 className="text-base font-semibold text-gray-900">Risk Factor Contributions (SHAP)</h2>
                    <p className="text-xs text-gray-400">Red bars increase risk · Green bars decrease it</p>
                  </div>
                </div>
                <ShapChart shapValues={result.shap_values} />
              </div>

              <ExplainCard
                riskScore={result.risk_score}
                shapValues={result.shap_values}
                age={form.age}
                numEmergencyVisits={form.num_emergency_visits}
                numChronicConditions={form.num_chronic_conditions}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
