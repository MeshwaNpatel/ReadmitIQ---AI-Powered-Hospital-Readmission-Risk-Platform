"use client";
import { useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface RetrainResult {
  status: string;
  patients_used: number;
  positive_rate: number;
  auc_score: number | null;
  scale_pos_weight: number;
  training_time_sec: number;
  retrained_at: string;
}

export function RetrainCard() {
  const [loading, setLoading]   = useState(false);
  const [result, setResult]     = useState<RetrainResult | null>(null);
  const [error, setError]       = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const handleRetrain = async () => {
    setLoading(true);
    setError("");
    setConfirmed(false);
    try {
      const res = await fetch(`${API_URL}/admin/retrain`, { method: "POST" });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Retrain failed");
      setResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Retrain failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="font-semibold text-gray-900">Model Retraining</h2>
          <p className="text-sm text-gray-500 mt-1">
            Retrain XGBoost on all current patients in the database.
            Run this after adding new patients to improve predictions.
          </p>
        </div>
        <div className="flex-shrink-0 w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
          <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </div>
      </div>

      {/* Result card */}
      {result && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500"></div>
            <span className="text-sm font-semibold text-indigo-900">Retraining complete</span>
            <span className="text-xs text-indigo-400 ml-auto">
              {new Date(result.retrained_at).toLocaleString()}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Patients used",    value: result.patients_used.toLocaleString() },
              { label: "AUC-ROC",          value: result.auc_score ? result.auc_score.toFixed(4) : "N/A" },
              { label: "Readmission rate", value: `${(result.positive_rate * 100).toFixed(1)}%` },
              { label: "Training time",    value: `${result.training_time_sec}s` },
            ].map((m) => (
              <div key={m.label} className="bg-white rounded-lg p-3 border border-indigo-100">
                <p className="text-xs text-gray-500">{m.label}</p>
                <p className="text-lg font-bold text-indigo-700 mt-0.5">{m.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Confirm + button */}
      {!confirmed && !loading ? (
        <div className="flex items-center gap-3">
          <button
            onClick={() => setConfirmed(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Retrain Model
          </button>
          <span className="text-xs text-gray-400">
            This may take 30–60 seconds on the server
          </span>
        </div>
      ) : confirmed && !loading ? (
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-700">Retrain on all {"{"}current{"}"} patients?</span>
          <button
            onClick={handleRetrain}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700"
          >
            Yes, retrain
          </button>
          <button
            onClick={() => setConfirmed(false)}
            className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-sm hover:bg-gray-50"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <svg className="animate-spin w-5 h-5 text-indigo-600" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
          </svg>
          <span className="text-sm text-gray-600">Training model on all patients… please wait</span>
        </div>
      )}
    </div>
  );
}
