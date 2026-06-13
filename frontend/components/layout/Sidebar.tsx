"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

const NAV_LINKS = [
  { href: "/",          label: "Dashboard", icon: "dashboard" },
  { href: "/patients",  label: "Patients",  icon: "group" },
  { href: "/predict",   label: "Predict",   icon: "psychology" },
  { href: "/watch",     label: "Watch",     icon: "visibility", alert: true },
  { href: "/analytics", label: "Analytics", icon: "analytics" },
];

export function Sidebar() {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (pathname === "/login") return null;

  const handleLogout = async () => {
    await createClient().auth.signOut();
    window.location.href = "/login";
  };

  const initials = user?.email?.[0].toUpperCase() ?? "?";

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="fixed left-0 top-0 h-screen w-[260px] flex flex-col py-6 bg-white border-r border-gray-200 z-40 hidden md:flex">
        {/* Logo */}
        <div className="px-6 mb-8 flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-white" style={{ fontVariationSettings: "'FILL' 1" }}>
              medication
            </span>
          </div>
          <div>
            <h1 className="text-lg font-bold text-indigo-700 leading-tight">ReadmitIQ</h1>
            <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest leading-tight">Clinical Intelligence</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 space-y-0.5">
          {NAV_LINKS.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all ${
                  active
                    ? "bg-indigo-50 text-indigo-800 border-l-4 border-indigo-600"
                    : "text-gray-500 hover:bg-gray-100 hover:text-gray-900 border-l-4 border-transparent"
                }`}
              >
                <span className="material-symbols-outlined text-[20px]"
                  style={active ? { fontVariationSettings: "'FILL' 1" } : {}}>
                  {link.icon}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider">{link.label}</span>
                {link.alert && !active && (
                  <span className="ml-auto w-2 h-2 bg-red-500 rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* New Prediction button */}
        <div className="px-3 mb-4">
          <Link
            href="/predict"
            className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 shadow-md hover:bg-indigo-700 active:scale-95 transition-all text-sm"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            New Prediction
          </Link>
        </div>

        {/* Footer links */}
        <div className="px-3 pt-4 border-t border-gray-100 space-y-0.5">
          {user && (
            <div className="flex items-center gap-3 px-4 py-2.5 mb-1">
              <div className="w-7 h-7 bg-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-gray-800 truncate">{user.email}</p>
                <p className="text-[10px] text-gray-400">Clinical Staff</p>
              </div>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
            <span className="text-xs font-bold uppercase tracking-wider">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-14 bg-white border-b border-gray-200 z-40 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <span className="material-symbols-outlined text-white text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>medication</span>
          </div>
          <span className="font-bold text-indigo-700 text-sm">ReadmitIQ</span>
        </div>
        <button onClick={() => setMenuOpen(!menuOpen)} className="p-2 rounded-lg text-gray-500 hover:bg-gray-100">
          <span className="material-symbols-outlined">{menuOpen ? "close" : "menu"}</span>
        </button>
      </div>

      {/* Mobile Dropdown Menu */}
      {menuOpen && (
        <div className="md:hidden fixed top-14 left-0 right-0 bg-white border-b border-gray-200 z-40 p-3 space-y-0.5">
          {NAV_LINKS.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all ${
                  active ? "bg-indigo-50 text-indigo-800" : "text-gray-500 hover:bg-gray-100"
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">{link.icon}</span>
                {link.label}
              </Link>
            );
          })}
          {user && (
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-600 hover:bg-red-50 rounded-lg"
            >
              <span className="material-symbols-outlined text-[20px]">logout</span>
              Sign Out
            </button>
          )}
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-white border-t border-gray-200 flex items-center justify-around z-40">
        {NAV_LINKS.slice(0, 4).map((link) => {
          const active = isActive(link.href);
          return (
            <Link key={link.href} href={link.href} className={`flex flex-col items-center gap-0.5 ${active ? "text-indigo-600" : "text-gray-400"}`}>
              <span className="material-symbols-outlined text-[22px]"
                style={active ? { fontVariationSettings: "'FILL' 1" } : {}}>
                {link.icon}
              </span>
              <span className="text-[9px] font-bold uppercase tracking-wider">{link.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
