"use client";
import { useState, useEffect } from "react";
import { generateTrajectory } from "@/lib/api";

interface Props { patientId: string }

export function TrajectoryCard({ patientId }: Props) {
  const [summary, setSummary] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");

  const fetchTrajectory = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await generateTrajectory(patientId);
      setSummary(data.trajectory);
    } catch {
      setError("Unable to generate summary. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Auto-fetch on mount
  useEffect(() => { fetchTrajectory(); }, []);

  const bullets = summary
    .split("\n")
    .map((line) => line.replace(/^[-•]\s*/, "").trim())
    .filter(Boolean);

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 h-full">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="font-semibold text-gray-900 text-sm">Clinical Trajectory</h2>
          <p className="text-xs text-gray-400 mt-0.5">AI-generated summary of this patient&apos;s clinical journey</p>
        </div>
        <button
          onClick={fetchTrajectory}
          disabled={loading}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-sm border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors font-medium"
        >
          {loading ? (
            <>
              <svg className="animate-spin w-3.5 h-3.5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
              Generating…
            </>
          ) : (
            <>
              <span className="material-symbols-outlined text-[15px]">refresh</span>
              Regenerate
            </>
          )}
        </button>
      </div>

      {loading && !summary && (
        <div className="flex items-center gap-2 py-4 text-gray-400 text-sm">
          <svg className="animate-spin w-4 h-4 text-indigo-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Generating clinical trajectory…
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {bullets.length > 0 && (
        <ul className="space-y-3">
          {bullets.map((bullet, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-500 flex-shrink-0" />
              <p className="text-sm text-gray-700 leading-relaxed">{bullet}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
