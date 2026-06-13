"use client";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchMedications, addMedication, stopMedication, deleteMedication } from "@/lib/api";
import { Medication } from "@/lib/types";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

interface StopFormProps {
  med: Medication;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
  stopping: boolean;
}

function StopForm({ med, onConfirm, onCancel, stopping }: StopFormProps) {
  const [reason, setReason] = useState("");
  return (
    <div className="mt-2 p-3 bg-red-50 border border-red-100 rounded-lg space-y-2">
      <p className="text-xs font-medium text-red-700">Reason for stopping {med.drug_name}?</p>
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="e.g. Adverse reaction, treatment complete…"
        className="w-full px-3 py-1.5 text-sm border border-red-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-400"
      />
      <div className="flex gap-2">
        <button onClick={() => onConfirm(reason)} disabled={stopping}
          className="px-3 py-1 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">
          {stopping ? "Stopping…" : "Confirm"}
        </button>
        <button onClick={onCancel} className="px-3 py-1 text-xs text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
          Cancel
        </button>
      </div>
    </div>
  );
}

interface Props { patientId: string }

export function MedicationTracker({ patientId }: Props) {
  const [meds, setMeds]             = useState<Medication[]>([]);
  const [loading, setLoading]       = useState(true);
  const [author, setAuthor]         = useState("");
  const [drugName, setDrugName]     = useState("");
  const [dose, setDose]             = useState("");
  const [reason, setReason]         = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [stoppingId, setStoppingId] = useState<number | null>(null);
  const [showStopForm, setShowStopForm] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setAuthor(data.user.email);
    });
  }, []);

  useEffect(() => {
    fetchMedications(patientId)
      .then((d) => setMeds(d.medications || []))
      .catch(() => setMeds([]))
      .finally(() => setLoading(false));
  }, [patientId]);

  const active  = meds.filter((m) => m.status === "active");
  const stopped = meds.filter((m) => m.status === "stopped");
  const polypharmacy = active.length >= 5;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!drugName.trim()) return;
    setSubmitting(true);
    try {
      const med = await addMedication(patientId, drugName.trim(), dose.trim(), reason.trim(), author || "Anonymous");
      setMeds((prev) => [med, ...prev]);
      setDrugName(""); setDose(""); setReason("");
      setShowAddForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStop = async (med: Medication, stopReason: string) => {
    setStoppingId(med.id);
    try {
      const updated = await stopMedication(patientId, med.id, stopReason);
      setMeds((prev) => prev.map((m) => (m.id === med.id ? updated : m)));
      setShowStopForm(null);
    } finally {
      setStoppingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await deleteMedication(patientId, id);
      setMeds((prev) => prev.filter((m) => m.id !== id));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden h-full">

      {/* Header */}
      <div className="px-5 py-4 flex items-center justify-between border-b border-gray-100">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-violet-600 bg-violet-50 p-1.5 rounded-lg text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>medication</span>
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Medication &amp; Risk Profile</h2>
            <p className="text-xs text-gray-400 mt-0.5">{active.length} active · {stopped.length} discontinued</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {polypharmacy && (
            <span className="flex items-center gap-1.5 px-3 py-1 bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold rounded-full">
              <span className="material-symbols-outlined text-[14px]">warning</span>
              Polypharmacy Alert
            </span>
          )}
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <span className="material-symbols-outlined text-[14px]">{showAddForm ? "close" : "add"}</span>
            {showAddForm ? "Cancel" : "Add Medication"}
          </button>
        </div>
      </div>

      {/* Add form */}
      {showAddForm && (
        <form onSubmit={handleAdd} className="px-5 py-4 bg-indigo-50/50 border-b border-indigo-100 space-y-3">
          <div className="grid sm:grid-cols-3 gap-2">
            <input value={drugName} onChange={(e) => setDrugName(e.target.value)} placeholder="Drug name (required)" required
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
            <input value={dose} onChange={(e) => setDose(e.target.value)} placeholder="Dose (e.g. 10mg QD)"
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)"
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
          </div>
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-400">Adding as <span className="font-medium text-gray-600">{author || "Anonymous"}</span></p>
            <button type="submit" disabled={submitting || !drugName.trim()}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 disabled:opacity-40">
              {submitting ? "Adding…" : "Save Medication"}
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-10 text-gray-400 text-sm gap-2">
          <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
          Loading medications…
        </div>
      ) : meds.length === 0 ? (
        <div className="text-center py-10">
          <span className="material-symbols-outlined text-gray-200 text-4xl">medication</span>
          <p className="text-sm text-gray-400 mt-2">No medications logged yet.</p>
          <button onClick={() => setShowAddForm(true)} className="mt-2 text-indigo-600 text-xs font-semibold hover:underline">
            + Add first medication
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-5 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Medication</th>
                <th className="text-left px-5 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Dosage</th>
                <th className="text-left px-5 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Status</th>
                <th className="text-left px-5 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Interactions</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {[...active, ...stopped].map((med) => {
                const isActive = med.status === "active";
                const hasInteractionRisk = isActive && polypharmacy;
                return (
                  <tr key={med.id} className={`group hover:bg-gray-50 transition-colors ${!isActive ? "opacity-70" : ""}`}>
                    {/* Medication */}
                    <td className="px-5 py-3.5">
                      <div>
                        <span className={`font-semibold ${isActive ? "text-gray-900" : "text-gray-400 line-through"}`}>
                          {med.drug_name}
                        </span>
                        {med.reason && (
                          <p className="text-xs text-gray-400 mt-0.5">{isActive ? "For: " : "Stopped: "}{med.reason}</p>
                        )}
                      </div>
                    </td>
                    {/* Dosage */}
                    <td className="px-5 py-3.5 text-gray-600">
                      {isActive ? (med.dose || <span className="text-gray-300">—</span>) : "Discontinued"}
                    </td>
                    {/* Status badge */}
                    <td className="px-5 py-3.5">
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-bold rounded-full">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-gray-100 text-gray-500 text-xs font-bold rounded-full">
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                          Past
                        </span>
                      )}
                    </td>
                    {/* Interactions */}
                    <td className="px-5 py-3.5">
                      {!isActive ? (
                        <span className="text-gray-300 font-bold">—</span>
                      ) : hasInteractionRisk ? (
                        <span className="flex items-center gap-1 text-orange-500" title="Polypharmacy interaction risk">
                          <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-green-500" title="No known interactions">
                          <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        </span>
                      )}
                    </td>
                    {/* Actions */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all">
                        {isActive && showStopForm !== med.id && (
                          <button onClick={() => setShowStopForm(med.id)}
                            className="text-xs text-red-500 hover:text-red-700 font-medium flex items-center gap-0.5">
                            <span className="material-symbols-outlined text-[14px]">stop_circle</span>
                            Stop
                          </button>
                        )}
                        <button onClick={() => handleDelete(med.id)} disabled={deletingId === med.id}
                          className="text-gray-300 hover:text-red-400 transition-colors">
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Stop forms rendered below table */}
          {showStopForm !== null && (
            <div className="px-5 pb-4">
              {meds.filter((m) => m.id === showStopForm).map((med) => (
                <StopForm key={med.id} med={med}
                  onConfirm={(r) => handleStop(med, r)}
                  onCancel={() => setShowStopForm(null)}
                  stopping={stoppingId === med.id}
                />
              ))}
            </div>
          )}

          {/* Dates footer */}
          <div className="px-5 py-3 border-t border-gray-100 flex flex-wrap gap-4">
            {active.map((med) => (
              <span key={med.id} className="text-[11px] text-gray-400">
                <span className="font-medium text-gray-600">{med.drug_name}</span> · started {formatDate(med.started_at)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
