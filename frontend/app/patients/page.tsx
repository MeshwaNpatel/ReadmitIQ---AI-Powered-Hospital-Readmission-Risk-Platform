"use client";
import { useState, useEffect } from "react";
import useSWR from "swr";
import Link from "next/link";
import { RiskBadge } from "@/components/patients/RiskBadge";
import { WakingScreen } from "@/components/layout/WakingScreen";
import { PatientListResponse } from "@/lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type RiskFilter = "ALL" | "HIGH" | "MEDIUM" | "LOW";
type DateFilter = "all" | "today" | "week" | "month";

const DATE_FILTERS: { label: string; value: DateFilter }[] = [
  { label: "All Time",   value: "all"   },
  { label: "Today",      value: "today" },
  { label: "This Week",  value: "week"  },
  { label: "This Month", value: "month" },
];

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function PatientsPage() {
  const [page, setPage]               = useState(1);
  const [risk, setRisk]               = useState<RiskFilter>("ALL");
  const [dateFilter, setDateFilter]   = useState<DateFilter>("all");
  const [search, setSearch]           = useState("");
  const [searchInput, setSearchInput] = useState("");

  const params = new URLSearchParams({ page: String(page), page_size: "50" });
  if (risk !== "ALL")          params.set("risk",        risk);
  if (search)                  params.set("search",      search);
  if (dateFilter !== "all")    params.set("date_filter", dateFilter);

  const [waking, setWaking] = useState(false);

  const { data, isLoading, mutate } = useSWR<PatientListResponse>(
    `${API_URL}/patients?${params}`,
    fetcher,
    { onError: () => setWaking(true) }
  );

  useEffect(() => {
    if (!waking) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/health`);
        if (res.ok) { setWaking(false); mutate(); }
      } catch {}
    }, 5000);
    return () => clearInterval(interval);
  }, [waking, mutate]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const handleRiskFilter  = (r: RiskFilter)  => { setRisk(r);        setPage(1); };
  const handleDateFilter  = (d: DateFilter)  => { setDateFilter(d);  setPage(1); };

  const riskDotColor: Record<RiskFilter, string> = {
    ALL:    "bg-gray-400",
    HIGH:   "bg-red-600",
    MEDIUM: "bg-orange-500",
    LOW:    "bg-indigo-500",
  };

  if (waking) return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm h-16 w-full px-6 flex items-center">
        <h2 className="text-xl font-bold text-indigo-700">Patients</h2>
      </header>
      <WakingScreen />
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">

      {/* TopAppBar */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm h-16 w-full px-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-indigo-700">Patients</h2>
          {data && (
            <span className="bg-gray-100 text-gray-500 px-2.5 py-0.5 rounded-full text-xs font-bold">
              {data.total.toLocaleString()} Total
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/patients/import"
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">upload_file</span>
            <span className="hidden sm:inline">Import CSV</span>
          </Link>
          <Link
            href="/patients/new"
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:opacity-90 transition-all shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            <span className="hidden sm:inline">Add Patient</span>
          </Link>
        </div>
      </header>

      {/* Content */}
      <div className="p-6 max-w-[1280px] mx-auto w-full space-y-6">

        {/* Search + Filters */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-4">
          {/* Search bar */}
          <form onSubmit={handleSearch} className="relative group">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 material-symbols-outlined text-gray-400 group-focus-within:text-indigo-600 transition-colors">search</span>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, ID, or condition..."
              className="w-full pl-12 pr-36 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-sm outline-none"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
              {search && (
                <button
                  type="button"
                  onClick={() => { setSearch(""); setSearchInput(""); setPage(1); }}
                  className="px-3 py-1.5 text-sm text-gray-500 hover:text-indigo-600 font-semibold transition-colors"
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                className="bg-indigo-50 text-indigo-700 px-4 py-1.5 rounded-lg font-semibold text-sm hover:bg-indigo-100 transition-all"
              >
                Search
              </button>
            </div>
          </form>

          {/* Filter row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            {/* Risk tabs */}
            <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-xl">
              {(["ALL", "HIGH", "MEDIUM", "LOW"] as RiskFilter[]).map((r) => (
                <button
                  key={r}
                  onClick={() => handleRiskFilter(r)}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    risk === r
                      ? "bg-white shadow-sm text-indigo-700"
                      : "text-gray-500 hover:bg-gray-200"
                  }`}
                >
                  {r !== "ALL" && <span className={`w-2 h-2 rounded-full ${riskDotColor[r]}`} />}
                  {r}
                </button>
              ))}
            </div>

            {/* Date filter */}
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Timeline</span>
              <div className="flex border border-gray-200 rounded-lg overflow-hidden">
                {DATE_FILTERS.map((d) => (
                  <button
                    key={d.value}
                    onClick={() => handleDateFilter(d.value)}
                    className={`px-3 py-2 text-xs font-semibold border-r border-gray-200 last:border-r-0 transition-colors ${
                      dateFilter === d.value
                        ? "bg-gray-100 text-gray-900"
                        : "bg-white text-gray-500 hover:bg-gray-50"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wide">Name / ID</th>
                  <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-wide">Demographics</th>
                  <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-wide text-center">Risk Score</th>
                  <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-wide">Status</th>
                  <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-wide">ER Visits</th>
                  <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-wide">Chronic Conditions</th>
                  <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-wide">Readmitted</th>
                  <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-wide">Date Added</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wide text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {isLoading && (
                  <tr>
                    <td colSpan={9} className="px-5 py-10 text-center text-gray-400 text-sm">
                      Loading patients…
                    </td>
                  </tr>
                )}
                {data?.patients.map((p) => {
                  const riskPct = Math.round(p.risk_score * 100);
                  const ringColor = p.risk_score >= 0.6 ? "border-red-200 text-red-700" : p.risk_score >= 0.3 ? "border-orange-200 text-orange-700" : "border-indigo-200 text-indigo-700";
                  const initials = p.name
                    ? p.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
                    : p.patient_id.slice(0, 2).toUpperCase();
                  const condTags = [
                    p.has_diabetes     && "Diabetes",
                    p.has_hypertension && "Hypertension",
                    p.has_heart_disease && "Heart Disease",
                    p.has_copd         && "COPD",
                  ].filter(Boolean) as string[];
                  return (
                    <tr key={p.patient_id} className="hover:bg-gray-50 transition-colors group">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center font-bold text-indigo-700 text-sm flex-shrink-0">
                            {initials}
                          </div>
                          <Link href={`/patients/${p.patient_id}`} className="group/link">
                            {p.name ? (
                              <div>
                                <div className="font-bold text-gray-900 text-sm group-hover/link:text-indigo-600 transition-colors">{p.name}</div>
                                <div className="text-xs text-gray-400 font-mono">{p.patient_id.slice(0, 12)}…</div>
                              </div>
                            ) : (
                              <span className="text-indigo-600 font-mono text-xs group-hover/link:underline">{p.patient_id.slice(0, 12)}…</span>
                            )}
                          </Link>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-700">
                        {p.age} / {p.gender_encoded === 1 ? "Male" : "Female"}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-center">
                          <div className={`w-12 h-12 rounded-full border-4 flex items-center justify-center font-bold text-sm ${ringColor}`}>
                            {riskPct}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <RiskBadge level={p.risk_level} />
                      </td>
                      <td className="px-4 py-4 text-center text-sm text-gray-700">
                        {p.num_emergency_visits}
                      </td>
                      <td className="px-4 py-4">
                        {condTags.length > 0 ? (
                          <div className="flex items-center gap-1">
                            {condTags.slice(0, 2).map((c) => (
                              <span key={c} className="px-2 py-0.5 bg-gray-100 rounded text-[10px] font-semibold text-gray-500 whitespace-nowrap">{c}</span>
                            ))}
                            {condTags.length > 2 && (
                              <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded text-[10px] font-bold whitespace-nowrap">+{condTags.length - 2}</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 italic">None</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        {p.readmitted_30days
                          ? <span className="text-sm font-bold italic underline decoration-dotted text-red-700">Yes</span>
                          : <span className="text-sm text-gray-400">No</span>}
                      </td>
                      <td className="px-4 py-4 text-xs text-gray-400">
                        {p.created_at
                          ? new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                          : "—"}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link href={`/patients/${p.patient_id}`} className="material-symbols-outlined text-gray-400 hover:text-indigo-600 transition-colors cursor-pointer">
                          arrow_forward
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {data && data.total_pages > 1 && (
            <div className="bg-white px-6 py-4 flex items-center justify-between border-t border-gray-100">
              <span className="text-xs font-bold text-gray-400">
                Showing page {data.page} of {data.total_pages} ({data.total.toLocaleString()} patients)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-xs font-bold text-gray-500 disabled:opacity-40 hover:bg-gray-50 flex items-center gap-1 transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">chevron_left</span>
                  Previous
                </button>
                <div className="flex items-center gap-1">
                  {page > 2 && (
                    <>
                      <button onClick={() => setPage(1)} className="w-8 h-8 rounded-lg hover:bg-gray-100 text-xs font-semibold text-gray-500 transition-colors">1</button>
                      {page > 3 && <span className="px-1 text-gray-400">…</span>}
                    </>
                  )}
                  {page > 1 && (
                    <button onClick={() => setPage(page - 1)} className="w-8 h-8 rounded-lg hover:bg-gray-100 text-xs font-semibold text-gray-500 transition-colors">{page - 1}</button>
                  )}
                  <button className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-bold text-xs">{page}</button>
                  {page < data.total_pages && (
                    <button onClick={() => setPage(page + 1)} className="w-8 h-8 rounded-lg hover:bg-gray-100 text-xs font-semibold text-gray-500 transition-colors">{page + 1}</button>
                  )}
                  {page < data.total_pages - 1 && (
                    <>
                      {page < data.total_pages - 2 && <span className="px-1 text-gray-400">…</span>}
                      <button onClick={() => setPage(data.total_pages)} className="w-8 h-8 rounded-lg hover:bg-gray-100 text-xs font-semibold text-gray-500 transition-colors">{data.total_pages}</button>
                    </>
                  )}
                </div>
                <button
                  onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
                  disabled={page === data.total_pages}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-xs font-bold text-gray-500 disabled:opacity-40 hover:bg-gray-50 flex items-center gap-1 transition-colors"
                >
                  Next
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
