"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchAnalyticsSummary, fetchPatients, fetchEscalations } from "@/lib/api";
import { RiskBadge } from "@/components/patients/RiskBadge";
import { RiskPieChart } from "@/components/dashboard/RiskPieChart";
import { AgeRiskChart } from "@/components/dashboard/AgeRiskChart";
import { AlertBanner } from "@/components/dashboard/AlertBanner";
import { AnalyticsSummary, Patient } from "@/lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function DashboardPage() {
  const [summary, setSummary]       = useState<AnalyticsSummary | null>(null);
  const [patients, setPatients]     = useState<Patient[]>([]);
  const [loading, setLoading]       = useState(true);
  const [waking, setWaking]         = useState(false);
  const [watchCount, setWatchCount] = useState<number | null>(null);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      fetchAnalyticsSummary(),
      fetchPatients({ page: 1, pageSize: 20 }),
    ])
      .then(([s, p]) => {
        setSummary(s);
        setPatients(p.patients);
        setWaking(false);
      })
      .catch(() => setWaking(true))
      .finally(() => setLoading(false));

    fetchEscalations(0).then((d) => setWatchCount(d.total)).catch(() => setWatchCount(0));
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    if (!waking) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/health`);
        if (res.ok) loadData();
      } catch {}
    }, 5000);
    return () => clearInterval(interval);
  }, [waking]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-400 text-sm">
        Loading dashboard…
      </div>
    );
  }

  if (waking || !summary) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-5">
        <div className="relative w-24 h-24">
          <div className="absolute inset-0 border-4 border-indigo-600/20 rounded-full" />
          <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin" />
        </div>
        <div className="text-center">
          <h2 className="text-xl font-bold text-indigo-700">Backend is starting up</h2>
          <p className="text-gray-500 text-sm mt-1 max-w-xs text-center">
            Initial synchronization in progress. This may take 30–60 seconds while clinical models initialize.
          </p>
        </div>
        <div className="flex items-center gap-1.5 mt-2">
          <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
          <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
          <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
        </div>
        <p className="text-xs text-gray-400">Retrying automatically every 5 seconds…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">

      {/* TopAppBar */}
      <header className="sticky top-0 z-30 bg-white h-16 border-b border-gray-200 shadow-sm flex items-center justify-between px-6">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-bold text-indigo-700">Dashboard</h2>
          <div className="hidden sm:block h-6 w-px bg-gray-200" />
          <span className="hidden sm:block text-sm text-gray-400">30-day readmission risk overview</span>
        </div>
        <button className="p-2 rounded-full hover:bg-gray-100 transition-colors relative">
          <span className="material-symbols-outlined text-gray-500">notifications</span>
          {summary.high_risk_count > 0 && (
            <span className="absolute top-2 right-2 w-2 h-2 bg-red-600 rounded-full border-2 border-white" />
          )}
        </button>
      </header>

      {/* Page content */}
      <div className="p-6 max-w-[1280px] mx-auto w-full space-y-6">

        <AlertBanner highRiskCount={summary.high_risk_count} mediumRiskCount={summary.medium_risk_count} />

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between h-32">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Patients</span>
              <span className="material-symbols-outlined text-indigo-600 bg-indigo-50 p-1.5 rounded-lg text-[18px]">group</span>
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-900">{summary.total_patients.toLocaleString()}</div>
              <div className="text-xs text-indigo-600 font-bold flex items-center gap-1 mt-0.5">
                <span className="material-symbols-outlined text-[12px]">trending_up</span> All registered
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between h-32">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">High Risk</span>
              <span className="material-symbols-outlined text-red-700 bg-red-100 p-1.5 rounded-lg text-[18px]">priority_high</span>
            </div>
            <div>
              <div className="text-2xl font-bold text-red-700">{summary.high_risk_count.toLocaleString()}</div>
              <div className="text-xs text-red-600 font-bold flex items-center gap-1 mt-0.5">
                <span className="material-symbols-outlined text-[12px]">warning</span> Needs attention
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between h-32">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Readmission Rate</span>
              <span className="material-symbols-outlined text-orange-700 bg-orange-100 p-1.5 rounded-lg text-[18px]">history</span>
            </div>
            <div>
              <div className="text-2xl font-bold text-orange-700">{(summary.readmission_rate * 100).toFixed(1)}%</div>
              <div className="text-xs text-gray-400 font-bold mt-0.5">30-day readmission</div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between h-32">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Avg Risk Score</span>
              <span className="material-symbols-outlined text-indigo-600 bg-indigo-50 p-1.5 rounded-lg text-[18px]">analytics</span>
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-900">{(summary.avg_risk_score * 100).toFixed(1)}%</div>
              <div className="text-xs text-gray-400 font-bold mt-0.5">Target: &lt; 30%</div>
            </div>
          </div>
        </div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Left: Attention card + Model confidence */}
          <div className="flex flex-col gap-4">
            {watchCount !== null && watchCount > 0 ? (
              <div className="bg-white p-6 rounded-xl border-2 border-orange-200 shadow-sm bg-gradient-to-br from-white to-orange-50/50">
                <div className="flex items-center gap-3 mb-4">
                  <span className="material-symbols-outlined text-orange-700 p-2 bg-orange-100 rounded-full text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>medical_information</span>
                  <h3 className="text-base font-semibold text-orange-800">Attention Required</h3>
                </div>
                <div className="p-3 bg-white border border-gray-200 rounded-lg flex items-center gap-4 mb-4">
                  <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center font-bold text-indigo-700 text-sm flex-shrink-0">
                    <span className="material-symbols-outlined text-[18px]">group</span>
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-sm">{watchCount} patient{watchCount !== 1 ? "s" : ""}</p>
                    <p className="text-xs text-gray-500">Risk escalated since last assessment</p>
                  </div>
                  <div className="ml-auto text-right">
                    <div className="text-red-700 font-bold text-sm">Watch</div>
                    <div className="text-[10px] uppercase text-gray-400">List</div>
                  </div>
                </div>
                <Link
                  href="/watch"
                  className="w-full py-2.5 bg-orange-700 text-white rounded-lg font-bold hover:opacity-90 transition-all flex items-center justify-center gap-2 text-sm"
                >
                  <span className="material-symbols-outlined text-sm">assignment_ind</span> Review Watch List
                </Link>
              </div>
            ) : (
              <div className="bg-white p-6 rounded-xl border-2 border-green-200 shadow-sm">
                <div className="flex items-center gap-3 mb-3">
                  <span className="material-symbols-outlined text-green-600 p-2 bg-green-100 rounded-full text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
                  <h3 className="text-base font-semibold text-green-800">All Patients Stable</h3>
                </div>
                <p className="text-sm text-gray-500">No risk escalations detected. All patients are stable since their last assessment.</p>
              </div>
            )}

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Model Confidence</span>
                <span className="font-bold text-indigo-600 text-sm">AUC 96.2%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-1.5 mb-2 overflow-hidden">
                <div className="bg-indigo-600 h-full rounded-full" style={{ width: "96%" }} />
              </div>
              <p className="text-[11px] text-gray-400 italic">XGBoost + SHAP · 8,032 Synthea patients</p>
            </div>
          </div>

          {/* Right: Charts */}
          <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-gray-900">Risk Distribution</h3>
                <span className="material-symbols-outlined text-gray-400 text-[18px]">info</span>
              </div>
              <RiskPieChart high={summary.high_risk_count} medium={summary.medium_risk_count} low={summary.low_risk_count} />
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-gray-900">Risk by Age Group</h3>
                <span className="material-symbols-outlined text-gray-400 text-[18px]">filter_alt</span>
              </div>
              <AgeRiskChart data={summary.risk_by_age_group} />
            </div>
          </div>
        </div>

        {/* Recent Patients Table */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
            <h3 className="text-base font-semibold text-gray-900">Most Recent Patients</h3>
            <Link className="text-indigo-600 text-xs font-bold hover:underline flex items-center gap-1" href="/patients">
              View all <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-gray-400 text-xs font-bold uppercase tracking-wide">
                  <th className="px-6 py-4">Name &amp; ID</th>
                  <th className="px-6 py-4">Age</th>
                  <th className="px-6 py-4">Risk Score</th>
                  <th className="px-6 py-4">Level</th>
                  <th className="px-6 py-4">Clinical Flags</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {patients.map((p) => {
                  const riskPct = Math.round(p.risk_score * 100);
                  const riskBarColor = p.risk_score >= 0.6 ? "bg-red-600" : p.risk_score >= 0.3 ? "bg-orange-500" : "bg-indigo-500";
                  const riskTextColor = p.risk_score >= 0.6 ? "text-red-700" : p.risk_score >= 0.3 ? "text-orange-700" : "text-indigo-700";
                  const flags = [
                    p.has_heart_disease && "HEART",
                    p.has_diabetes && "DIABETES",
                    p.has_hypertension && "HTN",
                    p.has_copd && "COPD",
                  ].filter(Boolean) as string[];
                  return (
                    <tr key={p.patient_id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <Link href={`/patients/${p.patient_id}`} className="group">
                          {p.name ? (
                            <div>
                              <div className="font-bold text-gray-900 text-sm group-hover:text-indigo-600 transition-colors">{p.name}</div>
                              <div className="text-xs text-gray-400 font-mono">{p.patient_id.slice(0, 10)}…</div>
                            </div>
                          ) : (
                            <span className="text-indigo-600 font-mono text-xs group-hover:underline">{p.patient_id.slice(0, 10)}…</span>
                          )}
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-gray-600 text-sm">{p.age}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-gray-100 rounded-full h-1.5 w-16 overflow-hidden">
                            <div className={`${riskBarColor} h-full rounded-full`} style={{ width: `${riskPct}%` }} />
                          </div>
                          <span className={`font-bold text-sm ${riskTextColor}`}>{riskPct}%</span>
                        </div>
                      </td>
                      <td className="px-6 py-4"><RiskBadge level={p.risk_level} /></td>
                      <td className="px-6 py-4">
                        {flags.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {flags.map((f) => (
                              <span key={f} className="px-2 py-0.5 bg-gray-100 rounded text-[10px] font-bold text-gray-500">{f}</span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 italic">No acute flags</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link href={`/patients/${p.patient_id}`} className="p-2 hover:bg-gray-100 rounded-full transition-colors inline-block">
                          <span className="material-symbols-outlined text-gray-400 text-[18px]">arrow_forward</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
