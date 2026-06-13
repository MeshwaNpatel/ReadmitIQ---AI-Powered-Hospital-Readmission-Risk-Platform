"use client";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchInterventions, addIntervention, updateIntervention, deleteIntervention } from "@/lib/api";
import { Intervention } from "@/lib/types";

const PRESETS = [
  "Schedule follow-up",
  "Medication review",
  "Contact PCP",
  "Discharge planning",
  "Specialist referral",
  "Lab work ordered",
  "Patient education",
  "Care coordination",
];

function timeAgo(iso: string) {
  const diff  = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins < 1)   return "just now";
  if (mins < 60)  return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7)   return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" });
}

interface RowProps {
  item: Intervention;
  toggling: boolean;
  deleting: boolean;
  onToggle: () => void;
  onDelete: () => void;
}

function InterventionRow({ item, toggling, deleting, onToggle, onDelete }: RowProps) {
  const done = item.status === "done";
  return (
    <div className={`group flex items-start gap-3 p-3 rounded-xl border transition-colors ${
      done ? "bg-gray-50 border-gray-100" : "bg-white border-gray-200"
    }`}>
      <button
        onClick={onToggle}
        disabled={toggling}
        className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
          done ? "bg-green-500 border-green-500" : "border-gray-300 hover:border-indigo-400"
        } ${toggling ? "opacity-50" : ""}`}
      >
        {done && (
          <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        )}
      </button>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium ${done ? "line-through text-gray-400" : "text-gray-800"}`}>
          {item.action}
        </p>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <div className="w-4 h-4 bg-indigo-100 rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-indigo-700 text-[10px] font-bold leading-none">
              {item.author[0]?.toUpperCase()}
            </span>
          </div>
          <span className="text-xs text-gray-500">{item.author}</span>
          <span className="text-gray-300">·</span>
          <span className="text-xs text-gray-400">{timeAgo(item.created_at)}</span>
          {done && item.resolved_at && (
            <>
              <span className="text-gray-300">·</span>
              <span className="text-xs text-green-500">Done {timeAgo(item.resolved_at)}</span>
            </>
          )}
        </div>
      </div>
      <button
        onClick={onDelete}
        disabled={deleting}
        className="text-gray-300 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all flex-shrink-0"
      >
        <span className="material-symbols-outlined text-[16px]">{deleting ? "…" : "delete"}</span>
      </button>
    </div>
  );
}

interface Props { patientId: string }

export function InterventionTracker({ patientId }: Props) {
  const [items, setItems]           = useState<Intervention[]>([]);
  const [loading, setLoading]       = useState(true);
  const [action, setAction]         = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [author, setAuthor]         = useState("");
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [modalOpen, setModalOpen]   = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setAuthor(data.user.email);
    });
  }, []);

  useEffect(() => {
    fetchInterventions(patientId)
      .then((d) => setItems(d.interventions || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [patientId]);

  const open    = items.filter((i) => i.status === "open");
  const done    = items.filter((i) => i.status === "done");
  // Show only 1: most recent open, or done if no open
  const preview = [...open, ...done].slice(0, 1);
  const hasMore = items.length > 1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!action.trim()) return;
    setSubmitting(true);
    try {
      const newItem = await addIntervention(patientId, action.trim(), author || "Anonymous");
      setItems((prev) => [newItem, ...prev]);
      setAction("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (item: Intervention) => {
    setTogglingId(item.id);
    try {
      const updated = await updateIntervention(patientId, item.id, item.status === "open" ? "done" : "open");
      setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await deleteIntervention(patientId, id);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } finally {
      setDeletingId(null);
    }
  };

  const rowProps = (item: Intervention) => ({
    item,
    toggling: togglingId === item.id,
    deleting: deletingId === item.id,
    onToggle: () => handleToggle(item),
    onDelete: () => handleDelete(item.id),
  });

  return (
    <>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 h-full">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-gray-900 text-sm">Interventions</h2>
            {open.length > 0 && (
              <span className="px-2 py-0.5 bg-amber-50 text-amber-700 text-xs font-bold rounded-full border border-amber-100">
                {open.length} open
              </span>
            )}
          </div>
          {items.length > 0 && (
            <button
              onClick={() => setModalOpen(true)}
              className="flex items-center gap-1 text-xs text-indigo-600 font-semibold hover:underline"
            >
              View all ({items.length})
              <span className="material-symbols-outlined text-[14px]">open_in_new</span>
            </button>
          )}
        </div>

        {/* Add form */}
        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAction(preset)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                  action === preset
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-gray-600 border-gray-200 hover:border-indigo-300 hover:text-indigo-600"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={action}
              onChange={(e) => setAction(e.target.value)}
              placeholder="Or type a custom intervention…"
              className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={submitting || !action.trim()}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 disabled:opacity-40 transition-colors"
            >
              {submitting ? "Logging…" : "Log"}
            </button>
          </div>
          <p className="text-xs text-gray-400">
            Signing as <span className="text-gray-600 font-medium">{author || "Anonymous"}</span>
          </p>
        </form>

        {/* Latest 2 preview */}
        {loading ? (
          <p className="text-sm text-gray-400 text-center py-3">Loading…</p>
        ) : items.length === 0 ? (
          <div className="text-center py-6 border-2 border-dashed border-gray-100 rounded-xl">
            <p className="text-sm text-gray-400">No interventions logged yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {preview.map((item) => (
              <InterventionRow key={item.id} {...rowProps(item)} />
            ))}
            {hasMore && (
              <button
                onClick={() => setModalOpen(true)}
                className="w-full py-2 text-xs text-indigo-600 font-semibold border border-dashed border-indigo-200 rounded-xl hover:bg-indigo-50 transition-colors"
              >
                + {items.length - 1} more intervention{items.length - 1 !== 1 ? "s" : ""} — View all
              </button>
            )}
          </div>
        )}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setModalOpen(false)}
          />

          {/* Panel */}
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col">

            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-indigo-600 text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>assignment_turned_in</span>
                <h3 className="text-base font-semibold text-gray-900">All Interventions</h3>
                <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-xs font-bold rounded-full">{items.length}</span>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <span className="material-symbols-outlined text-gray-400 text-[20px]">close</span>
              </button>
            </div>

            {/* Modal body */}
            <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
              {open.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Open ({open.length})</p>
                  {open.map((item) => (
                    <InterventionRow key={item.id} {...rowProps(item)} />
                  ))}
                </div>
              )}
              {done.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Completed ({done.length})</p>
                  {done.map((item) => (
                    <InterventionRow key={item.id} {...rowProps(item)} />
                  ))}
                </div>
              )}
            </div>

            {/* Modal footer */}
            <div className="px-6 py-3 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
              <p className="text-xs text-gray-400 text-center">
                {open.length} open · {done.length} completed · click outside to close
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
