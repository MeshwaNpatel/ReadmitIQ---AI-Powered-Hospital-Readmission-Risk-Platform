"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchEscalations } from "@/lib/api";
import { EscalationEntry } from "@/lib/types";
import { RiskBadge } from "@/components/patients/RiskBadge";
import { WakingScreen } from "@/components/layout/WakingScreen";

const THRESHOLDS = [
  { label: "Any",  value: 0    },
  { label: ">5%",  value: 0.05 },
  { label: ">10%", value: 0.10 },
  { label: ">20%", value: 0.20 },
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

function DeltaBadge({ delta }: { delta: number }) {
  const pct = (delta * 100).toFixed(1);
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-600 border border-red-100">
      <span className="material-symbols-outlined text-[14px]">trending_up</span>
      +{pct}%
    </span>
  );
}

function ScoreBar({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color = score >= 0.6 ? "bg-red-500" : score >= 0.3 ? "bg-amber-400" : "bg-indigo-400";
  return (
    <div className="flex items-center gap-2">
      <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-sm font-semibold text-gray-800 tabular-nums">{pct}%</span>
    </div>
  );
}

export default function WatchPage() {
  const [threshold, setThreshold] = useState(0);
  const [entries, setEntries]     = useState<EscalationEntry[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(false);
  const [waking, setWaking]       = useState(false);

  const load = (t: number) => {
    setLoading(true);
    setError(false);
    fetchEscalations(t)
      .then((data) => { setEntries(data.escalations); setWaking(false); })
      .catch(() => setWaking(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(threshold); }, [threshold]);

  useEffect(() => {
    if (!waking) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/health`);
        if (res.ok) load(threshold);
      } catch {}
    }, 5000);
    return () => clearInterval(interval);
  }, [waking, threshold]);

  const highCount    = entries.filter((e) => e.current_level === "HIGH").length;
  const largestDelta = entries.length > 0 ? entries[0].delta : 0;

  if (waking) return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm h-16 w-full px-6 flex items-center gap-3">
        <span className="material-symbols-outlined text-red-600 bg-red-50 p-1 rounded-lg text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>notifications_active</span>
        <h2 className="text-xl font-bold text-indigo-700">Patients to Watch</h2>
      </header>
      <WakingScreen />
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">

      {/* TopAppBar */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm h-16 w-full px-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-red-600 bg-red-50 p-1 rounded-lg text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>notifications_active</span>
          <h2 className="text-xl font-bold text-indigo-700">Patients to Watch</h2>
          {!loading && !error && (
            <span className="bg-red-100 text-red-700 px-2.5 py-0.5 rounded-full text-xs font-bold">
              {entries.length} escalating
            </span>
          )}
        </div>
        {/* Threshold filter */}
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
          {THRESHOLDS.map((t) => (
            <button
              key={t.value}
              onClick={() => setThreshold(t.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                threshold === t.value
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* Content */}
      <div className="p-6 max-w-[1280px] mx-auto w-full space-y-6">

        {/* Subtitle */}
        <p className="text-sm text-gray-500">
          Patients whose risk score rose between their two most recent assessments
        </p>

        {/* Stat strip */}
        {!loading && !error && entries.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between h-28">
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Escalating</span>
                <span className="material-symbols-outlined text-red-700 bg-red-100 p-1.5 rounded-lg text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>notifications_active</span>
              </div>
              <div>
                <div className="text-2xl font-bold text-red-700">{entries.length}</div>
                <div className="text-xs text-red-500 font-bold mt-0.5">patients flagged</div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between h-28">
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Now HIGH Risk</span>
                <span className="material-symbols-outlined text-orange-700 bg-orange-100 p-1.5 rounded-lg text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>priority_high</span>
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{highCount}</div>
                <div className="text-xs text-gray-400 font-bold mt-0.5">of flagged patients</div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between h-28">
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Largest Increase</span>
                <span className="material-symbols-outlined text-indigo-600 bg-indigo-50 p-1.5 rounded-lg text-[18px]">trending_up</span>
              </div>
              <div>
                <div className="text-2xl font-bold text-red-600">+{(largestDelta * 100).toFixed(1)}%</div>
                <div className="text-xs text-gray-400 font-bold mt-0.5 truncate">
                  {entries[0].name ?? entries[0].patient_id.slice(0, 8)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Table card */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">

          {loading ? (
            <div className="flex items-center justify-center py-20 gap-3 text-gray-400 text-sm">
              <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Loading escalations…
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <span className="material-symbols-outlined text-gray-300 text-5xl">wifi_off</span>
              <p className="text-gray-600 font-semibold">Unable to load escalations</p>
              <p className="text-gray-400 text-sm">Ensure the backend is running.</p>
            </div>
          ) : entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="w-14 h-14 bg-green-50 rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined text-green-500 text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
              </div>
              <p className="text-gray-700 font-semibold text-lg">No patients to watch</p>
              <p className="text-gray-400 text-sm">No patients match the selected threshold. Try a lower filter.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="text-left px-5 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Patient</th>
                    <th className="text-left px-5 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Increase</th>
                    <th className="text-left px-5 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Previous Score</th>
                    <th className="text-left px-5 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Current Score</th>
                    <th className="text-left px-5 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Level Change</th>
                    <th className="text-left px-5 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Last Assessed</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {entries.map((entry) => (
                    <tr key={entry.patient_id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-xs font-bold text-red-700 flex-shrink-0">
                            {entry.name ? entry.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase() : "??"}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900">{entry.name ?? "Unnamed Patient"}</p>
                            <p className="text-xs text-gray-400 font-mono mt-0.5">{entry.patient_id.slice(0, 8)}…</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <DeltaBadge delta={entry.delta} />
                      </td>
                      <td className="px-5 py-4">
                        <ScoreBar score={entry.previous_score} />
                      </td>
                      <td className="px-5 py-4">
                        <ScoreBar score={entry.current_score} />
                      </td>
                      <td className="px-5 py-4">
                        {entry.previous_level === entry.current_level ? (
                          <RiskBadge level={entry.current_level} />
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <RiskBadge level={entry.previous_level} />
                            <span className="material-symbols-outlined text-gray-400 text-[16px]">arrow_forward</span>
                            <RiskBadge level={entry.current_level} />
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4 text-gray-500 text-sm">{formatDate(entry.latest_at)}</td>
                      <td className="px-5 py-4">
                        <Link
                          href={`/patients/${entry.patient_id}`}
                          className="flex items-center gap-1 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-semibold hover:bg-indigo-100 transition-colors"
                        >
                          View
                          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
