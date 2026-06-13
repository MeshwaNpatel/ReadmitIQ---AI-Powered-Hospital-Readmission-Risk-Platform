"use client";
import { useState, useEffect } from "react";
import { fetchTimeline } from "@/lib/api";
import { TimelineEvent } from "@/lib/types";

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

interface EventConfig {
  label: string;
  dotColor: string;
  bgColor: string;
  textColor: string;
  icon: React.ReactNode;
  renderContent: (e: TimelineEvent) => React.ReactNode;
}

const EVENT_CONFIG: Record<TimelineEvent["type"], EventConfig> = {
  risk_change: {
    label: "Risk recorded",
    dotColor: "bg-indigo-500",
    bgColor: "bg-indigo-50",
    textColor: "text-indigo-700",
    icon: (
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
    renderContent: (e) => (
      <span>
        Risk score recorded:{" "}
        <span className={`font-semibold ${(e.risk_score ?? 0) >= 0.6 ? "text-red-600" : (e.risk_score ?? 0) >= 0.3 ? "text-amber-600" : "text-green-600"}`}>
          {((e.risk_score ?? 0) * 100).toFixed(1)}%
        </span>{" "}
        <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${
          e.risk_level === "HIGH" ? "bg-red-50 text-red-600" :
          e.risk_level === "MEDIUM" ? "bg-amber-50 text-amber-600" :
          "bg-green-50 text-green-600"
        }`}>{e.risk_level}</span>
      </span>
    ),
  },
  note: {
    label: "Clinical note",
    dotColor: "bg-blue-500",
    bgColor: "bg-blue-50",
    textColor: "text-blue-700",
    icon: (
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
      </svg>
    ),
    renderContent: (e) => (
      <span>
        <span className="font-medium">Note:</span>{" "}
        <span className="text-gray-600">{e.text && e.text.length > 120 ? e.text.slice(0, 120) + "…" : e.text}</span>
        {e.author && <span className="ml-1.5 text-xs text-gray-400">— {e.author}</span>}
      </span>
    ),
  },
  intervention_created: {
    label: "Intervention logged",
    dotColor: "bg-gray-400",
    bgColor: "bg-gray-50",
    textColor: "text-gray-600",
    icon: (
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
    renderContent: (e) => (
      <span>
        <span className="font-medium">Action logged:</span>{" "}
        <span className="text-gray-600">{e.action}</span>
        {e.author && <span className="ml-1.5 text-xs text-gray-400">— {e.author}</span>}
      </span>
    ),
  },
  intervention_completed: {
    label: "Intervention completed",
    dotColor: "bg-green-500",
    bgColor: "bg-green-50",
    textColor: "text-green-700",
    icon: (
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
    ),
    renderContent: (e) => (
      <span>
        <span className="font-medium">Completed:</span>{" "}
        <span className="text-gray-600">{e.action}</span>
      </span>
    ),
  },
  medication_started: {
    label: "Medication started",
    dotColor: "bg-purple-500",
    bgColor: "bg-purple-50",
    textColor: "text-purple-700",
    icon: (
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
      </svg>
    ),
    renderContent: (e) => (
      <span>
        <span className="font-medium">Started:</span>{" "}
        <span className="text-gray-800 font-medium">{e.drug_name}</span>
        {e.dose && <span className="text-gray-500"> {e.dose}</span>}
        {e.reason && <span className="text-gray-500"> — {e.reason}</span>}
        {e.added_by && <span className="ml-1.5 text-xs text-gray-400">by {e.added_by}</span>}
      </span>
    ),
  },
  medication_stopped: {
    label: "Medication stopped",
    dotColor: "bg-red-400",
    bgColor: "bg-red-50",
    textColor: "text-red-600",
    icon: (
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    ),
    renderContent: (e) => (
      <span>
        <span className="font-medium">Stopped:</span>{" "}
        <span className="text-gray-600 line-through">{e.drug_name}</span>
        {e.dose && <span className="text-gray-400"> {e.dose}</span>}
        {e.reason && <span className="text-gray-500"> — {e.reason}</span>}
      </span>
    ),
  },
};

function TimelineList({ events }: { events: TimelineEvent[] }) {
  return (
    <div className="space-y-0">
      {events.map((event, i) => {
        const cfg = EVENT_CONFIG[event.type];
        return (
          <div key={`${event.type}-${event.id}-${event.timestamp}`} className="flex gap-3">
            <div className="flex flex-col items-center flex-shrink-0">
              <div className={`w-6 h-6 rounded-full ${cfg.bgColor} flex items-center justify-center flex-shrink-0 ${cfg.textColor}`}>
                {cfg.icon}
              </div>
              {i < events.length - 1 && (
                <div className="w-px flex-1 bg-gray-100 my-1" />
              )}
            </div>
            <div className="flex-1 pb-4">
              <p className="text-sm text-gray-800 leading-relaxed">
                {cfg.renderContent(event)}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">{formatDateTime(event.timestamp)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface Props { patientId: string }

export function UnifiedTimeline({ patientId }: Props) {
  const [events, setEvents]     = useState<TimelineEvent[]>([]);
  const [loading, setLoading]   = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    fetchTimeline(patientId)
      .then((d) => setEvents(d.events || []))
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, [patientId]);

  const preview = events.slice(0, 2);
  const hasMore = events.length > 2;

  return (
    <>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 h-full">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-semibold text-gray-900 text-sm">Activity Timeline</h2>
            <p className="text-xs text-gray-400 mt-0.5">Risk changes, notes, interventions, medications</p>
          </div>
          {events.length > 0 && (
            <button
              onClick={() => setModalOpen(true)}
              className="flex items-center gap-1 text-xs text-indigo-600 font-semibold hover:underline"
            >
              View all ({events.length})
              <span className="material-symbols-outlined text-[14px]">open_in_new</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-6 gap-2 text-gray-400 text-sm">
            <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            Loading timeline…
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-8 border-2 border-dashed border-gray-100 rounded-xl">
            <p className="text-sm text-gray-400">No activity recorded yet.</p>
            <p className="text-xs text-gray-300 mt-1">Events appear as clinical data is added.</p>
          </div>
        ) : (
          <>
            <TimelineList events={preview} />
            {hasMore && (
              <button
                onClick={() => setModalOpen(true)}
                className="w-full mt-1 py-2 text-xs text-indigo-600 font-semibold border border-dashed border-indigo-200 rounded-xl hover:bg-indigo-50 transition-colors"
              >
                + {events.length - 2} more event{events.length - 2 !== 1 ? "s" : ""} — View all
              </button>
            )}
          </>
        )}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col">

            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-indigo-600 text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>timeline</span>
                <h3 className="text-base font-semibold text-gray-900">Activity Timeline</h3>
                <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-xs font-bold rounded-full">{events.length} events</span>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <span className="material-symbols-outlined text-gray-400 text-[20px]">close</span>
              </button>
            </div>

            {/* Modal body */}
            <div className="overflow-y-auto flex-1 px-6 py-4">
              <TimelineList events={events} />
            </div>

            {/* Modal footer */}
            <div className="px-6 py-3 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
              <p className="text-xs text-gray-400 text-center">
                {events.length} total events · click outside to close
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
