"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      window.location.href = "/";
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6"
      style={{
        backgroundImage: "radial-gradient(at 0% 0%, hsla(243,75%,95%,1) 0, transparent 50%), radial-gradient(at 100% 100%, hsla(243,75%,92%,1) 0, transparent 50%)"
      }}>

      {/* Subtle blur orbs */}
      <div className="fixed top-12 left-12 w-64 h-64 bg-indigo-600 opacity-[0.03] rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-12 right-12 w-96 h-96 bg-indigo-500 opacity-[0.04] rounded-full blur-3xl pointer-events-none" />

      <main className="w-full max-w-[440px] flex flex-col items-center relative z-10">

        {/* Logo */}
        <div className="mb-6 flex flex-col items-center">
          <div className="bg-indigo-700 p-3 rounded-xl mb-4 flex items-center justify-center shadow-md">
            <span className="material-symbols-outlined text-white text-4xl"
              style={{ fontVariationSettings: "'FILL' 1" }}>psychology</span>
          </div>
          <h1 className="text-2xl font-bold text-indigo-700 tracking-tight">ReadmitIQ</h1>
        </div>

        {/* Card */}
        <div className="bg-white w-full p-8 rounded-xl border border-gray-200 shadow-sm">
          <div className="text-center mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-1">Readmission Predictor</h2>
            <p className="text-sm text-gray-500">AI-powered 30-day hospital readmission risk prediction</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            {/* Email */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider" htmlFor="email">
                Email Address
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">mail</span>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@hospital.org"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm outline-none transition-all"
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider" htmlFor="password">
                  Password
                </label>
              </div>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">lock</span>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm outline-none transition-all"
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-700 text-white py-3 rounded-lg font-bold hover:bg-indigo-800 disabled:opacity-50 transition-all shadow-sm flex items-center justify-center gap-2 text-sm active:scale-[0.98]"
            >
              {loading ? (
                <>
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                  Verifying Credentials…
                </>
              ) : (
                <>
                  <span>Access Dashboard</span>
                  <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                </>
              )}
            </button>
          </form>

        </div>

        <footer className="mt-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-1">
            <span className="material-symbols-outlined text-[14px] text-gray-400">verified_user</span>
            <span className="text-xs text-gray-400 italic">Authorized clinical staff only</span>
          </div>
        </footer>

      </main>
    </div>
  );
}
