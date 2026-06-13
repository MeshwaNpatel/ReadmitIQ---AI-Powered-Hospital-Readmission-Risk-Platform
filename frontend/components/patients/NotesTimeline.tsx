"use client";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Note {
  id: number;
  note: string;
  author: string;
  created_at: string;
}

interface Props { patientId: string }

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

function NoteItem({ note, onDelete, deleting }: { note: Note; onDelete: () => void; deleting: boolean }) {
  return (
    <div className="relative flex gap-3">
      <div className="flex flex-col items-center flex-shrink-0">
        <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 mt-1.5 ring-2 ring-indigo-100" />
      </div>
      <div className="flex-1 pb-3">
        <div className="bg-gray-50 rounded-xl p-3 group relative">
          <p className="text-sm text-gray-800 leading-relaxed">{note.note}</p>
          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 bg-indigo-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-indigo-700 text-[10px] font-bold">{note.author[0]?.toUpperCase()}</span>
              </div>
              <span className="text-xs text-gray-500 font-medium truncate max-w-[120px]">{note.author}</span>
              <span className="text-gray-300">·</span>
              <span className="text-xs text-gray-400">{timeAgo(note.created_at)}</span>
            </div>
            <button onClick={onDelete} disabled={deleting}
              className="text-gray-300 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all">
              <span className="material-symbols-outlined text-[15px]">{deleting ? "…" : "delete"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotesTimeline({ patientId }: Props) {
  const [notes, setNotes]           = useState<Note[]>([]);
  const [loading, setLoading]       = useState(true);
  const [newNote, setNewNote]       = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [author, setAuthor]         = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [modalOpen, setModalOpen]   = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setAuthor(data.user.email);
    });
  }, []);

  useEffect(() => {
    fetch(`${API_URL}/patients/${patientId}/notes`)
      .then((r) => r.json())
      .then((d) => setNotes(d.notes || []))
      .catch(() => setNotes([]))
      .finally(() => setLoading(false));
  }, [patientId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/patients/${patientId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: newNote.trim(), author: author || "Anonymous" }),
      });
      const data = await res.json();
      if (res.ok) { setNotes((prev) => [data, ...prev]); setNewNote(""); }
    } finally { setSubmitting(false); }
  };

  const handleDelete = async (noteId: number) => {
    setDeletingId(noteId);
    try {
      await fetch(`${API_URL}/patients/${patientId}/notes/${noteId}`, { method: "DELETE" });
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    } finally { setDeletingId(null); }
  };

  const preview = notes.slice(0, 1);
  const hasMore = notes.length > 1;

  return (
    <>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 h-full">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-gray-900 text-sm">Clinical Notes</h2>
            {notes.length > 0 && (
              <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-xs font-bold rounded-full">{notes.length}</span>
            )}
          </div>
          {notes.length > 0 && (
            <button onClick={() => setModalOpen(true)}
              className="flex items-center gap-1 text-xs text-indigo-600 font-semibold hover:underline">
              View all ({notes.length})
              <span className="material-symbols-outlined text-[14px]">open_in_new</span>
            </button>
          )}
        </div>

        {/* Add note form */}
        <form onSubmit={handleSubmit} className="space-y-2">
          <textarea
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Add a clinical note…"
            rows={2}
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none bg-gray-50 focus:bg-white transition-all"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400">
              Signing as <span className="font-medium text-gray-600">{author || "Anonymous"}</span>
            </span>
            <button type="submit" disabled={submitting || !newNote.trim()}
              className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 disabled:opacity-40 transition-colors">
              {submitting ? "Saving…" : "Add Note"}
            </button>
          </div>
        </form>

        {/* Preview: latest 2 notes */}
        {loading ? (
          <div className="flex items-center gap-2 py-3 text-gray-400 text-sm">
            <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            Loading notes…
          </div>
        ) : notes.length === 0 ? (
          <div className="text-center py-6 border-2 border-dashed border-gray-100 rounded-xl">
            <p className="text-sm text-gray-400">No notes yet. Add the first one above.</p>
          </div>
        ) : (
          <div className="space-y-0">
            {preview.map((note) => (
              <NoteItem key={note.id} note={note}
                onDelete={() => handleDelete(note.id)}
                deleting={deletingId === note.id} />
            ))}
            {hasMore && (
              <button onClick={() => setModalOpen(true)}
                className="w-full py-2 text-xs text-indigo-600 font-semibold border border-dashed border-indigo-200 rounded-xl hover:bg-indigo-50 transition-colors mt-1">
                + {notes.length - 1} more note{notes.length - 1 !== 1 ? "s" : ""} — View all
              </button>
            )}
          </div>
        )}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col">

            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-indigo-600 text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>clinical_notes</span>
                <h3 className="text-base font-semibold text-gray-900">Clinical Notes</h3>
                <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-xs font-bold rounded-full">{notes.length}</span>
              </div>
              <button onClick={() => setModalOpen(false)} className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors">
                <span className="material-symbols-outlined text-gray-400 text-[20px]">close</span>
              </button>
            </div>

            {/* Modal body */}
            <div className="overflow-y-auto flex-1 px-6 py-4 space-y-0">
              {notes.map((note) => (
                <NoteItem key={note.id} note={note}
                  onDelete={() => handleDelete(note.id)}
                  deleting={deletingId === note.id} />
              ))}
            </div>

            {/* Modal footer */}
            <div className="px-6 py-3 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
              <p className="text-xs text-gray-400 text-center">{notes.length} total notes · click outside to close</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
