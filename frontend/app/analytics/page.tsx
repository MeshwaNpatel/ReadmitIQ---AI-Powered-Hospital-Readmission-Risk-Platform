"use client";
import { useEffect, useState } from "react";
import { fetchAnalyticsSummary, fetchCohorts } from "@/lib/api";
import { WakingScreen } from "@/components/layout/WakingScreen";
import { AnalyticsSummary, CohortEntry } from "@/lib/types";
import { RiskPieChart } from "@/components/dashboard/RiskPieChart";
import { AgeRiskChart } from "@/components/dashboard/AgeRiskChart";
import { FeatureImportanceChart } from "@/components/dashboard/FeatureImportanceChart";
import { CohortChart } from "@/components/dashboard/CohortChart";
import { RetrainCard } from "@/components/dashboard/RetrainCard";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [cohorts, setCohorts] = useState<CohortEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [waking, setWaking]   = useState(false);

  const load = () => {
    setLoading(true);
    setWaking(false);
    fetchAnalyticsSummary()
      .then(setSummary)
      .catch(() => setWaking(true))
      .finally(() => setLoading(false));

    fetchCohorts()
      .then((d) => setCohorts(d.cohorts))
      .catch(() => setCohorts([]));
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!waking) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/health`);
        if (res.ok) load();
      } catch {}
    }, 5000);
    return () => clearInterval(interval);
  }, [waking]);

  return (
    <div className="min-h-screen flex flex-col">

      {/* TopAppBar */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm h-16 w-full px-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-indigo-600 bg-indigo-50 p-1 rounded-lg text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>analytics</span>
          <h2 className="text-xl font-bold text-indigo-700">Analytics</h2>
          <div className="hidden sm:block h-6 w-px bg-gray-200" />
          <span className="hidden sm:block text-sm text-gray-400">Model insights and population statistics</span>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">refresh</span>
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </header>

      {/* Content */}
      <div className="p-6 max-w-[1280px] mx-auto w-full space-y-6">

        {waking ? (
          <WakingScreen />
        ) : loading ? (
          <div className="flex items-center justify-center py-20 gap-3 text-gray-400 text-sm">
            <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Loading analytics…
          </div>
        ) : !summary ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <span className="material-symbols-outlined text-gray-300 text-5xl">cloud_off</span>
            <p className="text-xl font-semibold text-gray-900">Unable to load analytics</p>
            <p className="text-gray-500 text-sm">Ensure the FastAPI backend is running.</p>
            <button onClick={load} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-colors">
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* KPI cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between h-28">
                <div className="flex justify-between items-start">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Patients</span>
                  <span className="material-symbols-outlined text-indigo-600 bg-indigo-50 p-1.5 rounded-lg text-[18px]">group</span>
                </div>
                <div>
                  <div className="text-2xl font-bold text-gray-900">{summary.total_patients.toLocaleString()}</div>
                  <div className="text-xs text-indigo-600 font-bold mt-0.5">in database</div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between h-28">
                <div className="flex justify-between items-start">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Readmission Rate</span>
                  <span className="material-symbols-outlined text-red-700 bg-red-100 p-1.5 rounded-lg text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>history</span>
                </div>
                <div>
                  <div className="text-2xl font-bold text-red-700">{(summary.readmission_rate * 100).toFixed(1)}%</div>
                  <div className="text-xs text-red-500 font-bold mt-0.5">30-day readmission</div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between h-28">
                <div className="flex justify-between items-start">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">High Risk</span>
                  <span className="material-symbols-outlined text-red-700 bg-red-100 p-1.5 rounded-lg text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>priority_high</span>
                </div>
                <div>
                  <div className="text-2xl font-bold text-red-700">{summary.high_risk_count.toLocaleString()}</div>
                  <div className="text-xs text-red-500 font-bold mt-0.5">
                    {((summary.high_risk_count / summary.total_patients) * 100).toFixed(1)}% of total
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between h-28">
                <div className="flex justify-between items-start">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Avg Risk Score</span>
                  <span className="material-symbols-outlined text-orange-700 bg-orange-100 p-1.5 rounded-lg text-[18px]">show_chart</span>
                </div>
                <div>
                  <div className="text-2xl font-bold text-orange-700">{(summary.avg_risk_score * 100).toFixed(1)}%</div>
                  <div className="text-xs text-gray-400 font-bold mt-0.5">population average</div>
                </div>
              </div>
            </div>

            {/* Risk breakdown hero */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
              <div className="flex items-center gap-3 pb-4 border-b border-gray-100 mb-5">
                <span className="material-symbols-outlined text-indigo-600 bg-indigo-50 p-1.5 rounded-lg text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>donut_large</span>
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Risk Distribution Overview</h2>
                  <p className="text-xs text-gray-400">Breakdown of all patients by current risk level</p>
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-6">
                {[
                  { label: "High Risk", count: summary.high_risk_count, color: "text-red-700", bg: "bg-red-50 border-red-100", dot: "bg-red-600" },
                  { label: "Medium Risk", count: summary.medium_risk_count, color: "text-amber-700", bg: "bg-amber-50 border-amber-100", dot: "bg-amber-500" },
                  { label: "Low Risk", count: summary.low_risk_count, color: "text-indigo-700", bg: "bg-indigo-50 border-indigo-100", dot: "bg-indigo-500" },
                ].map((tier) => (
                  <div key={tier.label} className={`flex items-center gap-4 p-4 rounded-xl border ${tier.bg}`}>
                    <span className={`w-3 h-3 rounded-full flex-shrink-0 ${tier.dot}`} />
                    <div>
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">{tier.label}</p>
                      <p className={`text-2xl font-bold ${tier.color} mt-0.5`}>{tier.count.toLocaleString()}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {((tier.count / summary.total_patients) * 100).toFixed(1)}% of total
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Charts row */}
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <div className="flex items-center gap-2 mb-4">
                  <span className="material-symbols-outlined text-indigo-600 text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>pie_chart</span>
                  <h2 className="text-sm font-semibold text-gray-900">Risk Distribution</h2>
                </div>
                <RiskPieChart
                  high={summary.high_risk_count}
                  medium={summary.medium_risk_count}
                  low={summary.low_risk_count}
                />
              </div>

              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <div className="flex items-center gap-2 mb-4">
                  <span className="material-symbols-outlined text-indigo-600 text-[18px]">bar_chart</span>
                  <h2 className="text-sm font-semibold text-gray-900">Risk by Age Group</h2>
                </div>
                <AgeRiskChart data={summary.risk_by_age_group} />
              </div>

              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <div className="flex items-center gap-2 mb-4">
                  <span className="material-symbols-outlined text-orange-600 text-[18px]">stacked_bar_chart</span>
                  <h2 className="text-sm font-semibold text-gray-900">Top Risk Factors</h2>
                </div>
                <FeatureImportanceChart data={summary.top_risk_factors} />
              </div>
            </div>

            {/* Cohort analysis */}
            {cohorts.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                <div className="flex items-center gap-3 pb-4 border-b border-gray-100 mb-5">
                  <span className="material-symbols-outlined text-indigo-600 bg-indigo-50 p-1.5 rounded-lg text-[20px]">group_work</span>
                  <div>
                    <h2 className="text-base font-semibold text-gray-900">Cohort Risk Analysis</h2>
                    <p className="text-xs text-gray-400">Average readmission risk score and HIGH-risk rate by condition group</p>
                  </div>
                </div>
                <CohortChart data={cohorts} />
              </div>
            )}

            {/* Retrain card */}
            <RetrainCard />
          </>
        )}
      </div>
    </div>
  );
}
