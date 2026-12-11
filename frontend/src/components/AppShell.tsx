"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { clearSession, getSavedSession, type Identity } from "@/lib/api";
import { LANG_LABELS, NAV_TRANSLATIONS, type Lang } from "@/lib/i18n";

type NavItem = {
  href: string;
  label: string;
  section: "Workspace" | "Intelligence" | "Administration";
  managerOnly?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", section: "Workspace" },
  { href: "/employees", label: "Employees", section: "Workspace" },
  { href: "/teams", label: "Teams", section: "Workspace" },
  { href: "/projects", label: "Projects", section: "Workspace" },
  { href: "/tasks", label: "Tasks", section: "Workspace" },
  { href: "/allocation", label: "Allocation", section: "Workspace" },
  { href: "/reallocation", label: "Reallocation", section: "Workspace", managerOnly: true },
  { href: "/disturbances", label: "Disturbances", section: "Workspace" },
  { href: "/predictions", label: "ML Predictions", section: "Intelligence" },
  { href: "/reports", label: "Reports", section: "Intelligence" },
  { href: "/analytics", label: "Analytics", section: "Intelligence" },
  { href: "/users", label: "Users & Audit", section: "Administration", managerOnly: true },
];

export default function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: (session: Identity) => ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<Identity | null>(null);
  const [checked, setChecked] = useState(false);
  const [lang, setLang] = useState<Lang>("en");
  const [lightMode, setLightMode] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [archOpen, setArchOpen] = useState(false);
  const [archLatency, setArchLatency] = useState<number | null>(null);
  const [archHealth, setArchHealth] = useState<{ database?: boolean; model?: boolean; ready?: boolean } | null>(null);

  useEffect(() => {
    const saved = getSavedSession();
    if (!saved) {
      router.replace("/");
      return;
    }
    setSession(saved);
    const savedLang = localStorage.getItem("task-app-lang") as Lang | null;
    if (savedLang && LANG_LABELS[savedLang]) setLang(savedLang);
    const savedTheme = localStorage.getItem("task-app-theme");
    if (savedTheme === "light") {
      setLightMode(true);
      document.documentElement.classList.add("light");
    } else {
      document.documentElement.classList.remove("light");
    }
    setChecked(true);
  }, [router]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
        setCmdQuery("");
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function handleLogout() {
    clearSession();
    router.replace("/");
  }

  function changeLang(next: Lang) {
    setLang(next);
    localStorage.setItem("task-app-lang", next);
  }

  function toggleTheme() {
    const next = !lightMode;
    setLightMode(next);
    localStorage.setItem("task-app-theme", next ? "light" : "dark");
    document.documentElement.classList.toggle("light", next);
  }

  async function openArchitecture() {
    setArchOpen(true);
    const start = performance.now();
    try {
      const { API_BASE } = await import("@/lib/api");
      const res = await fetch(`${API_BASE}/api/v1/health`);
      const data = await res.json();
      setArchLatency(Math.round(performance.now() - start));
      setArchHealth(data);
    } catch {
      setArchLatency(null);
      setArchHealth(null);
    }
  }

  if (!checked || !session) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">
        <p className="text-sm text-slate-400">Loading workspace...</p>
        {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.managerOnly || session.role === "manager"
  );
  const filteredNav = visibleNav.filter((item) => {
    const translated = NAV_TRANSLATIONS[lang][item.href] ?? item.label;
    return (
      translated.toLowerCase().includes(cmdQuery.toLowerCase()) ||
      item.href.toLowerCase().includes(cmdQuery.toLowerCase())
    );
  });

  return (
    <div
      className={`min-h-screen flex flex-col md:flex-row transition-colors ${
        lightMode ? "bg-slate-100 text-slate-900" : "bg-slate-950 text-slate-100"
      }`}
    >
      <aside
        className={`w-full md:w-64 border-b md:border-b-0 md:border-r p-4 flex flex-col justify-between shrink-0 overflow-x-hidden ${
          lightMode ? "bg-white border-slate-200" : "bg-slate-900 border-slate-800"
        }`}
      >
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h1 className="text-base font-bold tracking-tight">Task Allocation</h1>
              <p className="text-xs text-slate-400 mt-0.5">Human-Aware Operations</p>
              {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
            <button
              onClick={toggleTheme}
              title="Toggle theme"
              className="px-2 py-1 rounded-md text-xs bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              {lightMode ? "Dark" : "Light"}
            </button>
            {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>

          <button
            onClick={() => {
              setCmdOpen(true);
              setCmdQuery("");
            }}
            className="w-full mb-4 px-3 py-1.5 rounded-lg border border-slate-700/60 bg-slate-800/40 text-xs text-slate-400 flex items-center justify-between hover:border-indigo-500 transition-colors cursor-pointer"
          >
            <span>Quick Jump...</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300">Ctrl+K</kbd>
          </button>

          <nav className="flex flex-col gap-2 overflow-hidden pb-0 w-full">
            {["Workspace", "Intelligence", "Administration"].map((section) => <div key={section} className="w-full flex flex-col gap-1">
              <p className="hidden md:block px-3 text-[10px] uppercase tracking-[0.18em] text-slate-500">{section}</p>
              {visibleNav.filter((item) => item.section === section).map((item) => {
              const active = pathname === item.href;
              const label = NAV_TRANSLATIONS[lang][item.href] ?? item.label;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`block w-full px-3 py-1.5 rounded-lg text-sm font-medium truncate transition-all duration-150 ${
                    active
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/50"
                      : lightMode
                        ? "text-slate-700 hover:bg-slate-100"
                        : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {label}
                </Link>
              );
              })}
            </div>)}
          </nav>
          {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>

        <div className="hidden md:block pt-4 border-t border-slate-800/60 mt-6 space-y-3">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
              Language
            </label>
            <select
              value={lang}
              onChange={(e) => changeLang(e.target.value as Lang)}
              className="w-full px-2 py-1 rounded bg-slate-800 text-xs text-slate-200 border border-slate-700"
            >
              {Object.entries(LANG_LABELS).map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
            {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
          <div className="text-xs text-slate-400">
            Signed in as{" "}
            <span className="font-semibold text-indigo-400">{session.username}</span>{" "}
            <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300 ml-1">
              {session.role}
            </span>
            {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
          <button
            onClick={openArchitecture}
            className="w-full px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-xs font-medium text-indigo-300 transition-colors cursor-pointer"
          >
            System Architecture
          </button>
          <button
            onClick={handleLogout}
            className="w-full px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            Sign out
          </button>
          {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
      </aside>

      <main className="flex-1 p-4 md:p-8 overflow-y-auto">
        <header className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold">{title}</h2>
            {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
            {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
          <button
            onClick={openArchitecture}
            className="w-full px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-xs font-medium text-indigo-300 transition-colors cursor-pointer"
          >
            System Architecture
          </button>
          <button
            onClick={handleLogout}
            className="md:hidden px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-medium text-slate-200"
          >
            Sign out
          </button>
        </header>
        {children(session)}
      </main>

      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-24 p-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              autoFocus
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder="Type a page name..."
              className="w-full px-4 py-3 bg-slate-950 text-sm text-white border-b border-slate-800 focus:outline-none"
            />
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-800/60">
              {filteredNav.map((item) => (
                <button
                  key={item.href}
                  onClick={() => {
                    setCmdOpen(false);
                    router.push(item.href);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-slate-200 hover:bg-indigo-600 hover:text-white flex items-center justify-between cursor-pointer"
                >
                  <span>{NAV_TRANSLATIONS[lang][item.href] ?? item.label}</span>
                  <span className="text-xs text-slate-400">{item.href}</span>
                </button>
              ))}
              {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
            {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
          {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
      )}
      {archOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setArchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Live System Architecture</h3>
              <button onClick={() => setArchOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Frontend</p>
                <p className="text-white font-semibold mt-0.5">Next.js 16 (Vercel)</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Backend API</p>
                <p className="text-white font-semibold mt-0.5">FastAPI (Render) {archLatency !== null ? `· ${archLatency}ms` : ""}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">Database</p>
                <p className="text-emerald-400 font-semibold mt-0.5">{archHealth?.database ? "Neon PostgreSQL (Connected)" : "Checking..."}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400">ML Engine</p>
                <p className="text-indigo-400 font-semibold mt-0.5">{archHealth?.model ? "Scikit-Learn (Loaded)" : "Checking..."}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
