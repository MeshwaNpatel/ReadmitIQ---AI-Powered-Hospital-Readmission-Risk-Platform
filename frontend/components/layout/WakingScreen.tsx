"use client";

export function WakingScreen() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-5">
      <div className="relative w-20 h-20">
        <div className="absolute inset-0 border-4 border-indigo-600/20 rounded-full" />
        <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin" />
      </div>
      <div className="text-center">
        <h2 className="text-xl font-bold text-indigo-700">Backend is starting up</h2>
        <p className="text-gray-500 text-sm mt-1 max-w-xs text-center">
          This may take 30–60 seconds on the free tier while clinical models initialize.
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
        <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
        <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
      </div>
      <p className="text-xs text-gray-400">Retrying automatically every 5 seconds…</p>
    </div>
  );
}
