"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import AppShell from "@/components/AppShell";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

function DashboardContent({ session }: { session: Identity }) {
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [disturbances, setDisturbances] = useState<RecordItem[]>([]);
  const [health, setHealth] = useState<{ database?: boolean; model?: boolean; ready?: boolean } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<RecordItem[]>("/api/v1/employees", session.access_token),
      apiFetch<RecordItem[]>("/api/v1/tasks", session.access_token),
      apiFetch<RecordItem[]>("/api/v1/disturbances", session.access_token),
      apiFetch<{ database?: boolean; model?: boolean; ready?: boolean }>("/api/v1/health", session.access_token).catch(() => null),
    ])
      .then(([emps, tks, dists, hlth]) => {
        setEmployees(emps);
        setTasks(tks);
        setDisturbances(dists);
        setHealth(hlth);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"));
  }, [session.access_token]);

  const activeTasks = tasks.filter((t) => t.status === "In Progress").length;
  const pendingTasks = tasks.filter((t) => t.status === "Pending").length;
  const completedTasks = tasks.filter((t) => t.status === "Completed").length;
  const activeDisturbances = disturbances.filter((d) => d.status !== "Resolved").length;

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 hover:-translate-y-0.5 hover:border-indigo-500/50 transition-all duration-200">
          <p className="text-xs text-slate-400">Employees</p>
          <p className="text-2xl font-bold text-white mt-1">{employees.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 hover:-translate-y-0.5 hover:border-indigo-500/50 transition-all duration-200">
          <p className="text-xs text-slate-400">Active / Pending Tasks</p>
          <p className="text-2xl font-bold text-white mt-1">
            {activeTasks} / {pendingTasks}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 hover:-translate-y-0.5 hover:border-emerald-500/50 transition-all duration-200">
          <p className="text-xs text-slate-400">Completed Tasks</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{completedTasks}</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 hover:-translate-y-0.5 hover:border-amber-500/50 transition-all duration-200">
          <p className="text-xs text-slate-400">Active Disturbances</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{activeDisturbances}</p>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
        <h3 className="text-sm font-semibold text-white mb-3">System Health</h3>
        <div className="flex flex-wrap gap-3 text-xs">
          <span className={`px-2.5 py-1 rounded-full ${health?.ready ? "bg-emerald-950 text-emerald-300 border border-emerald-800" : "bg-slate-800 text-slate-300"}`}>
            API: {health?.ready ? "Ready" : "Checking..."}
          </span>
          <span className={`px-2.5 py-1 rounded-full ${health?.database ? "bg-emerald-950 text-emerald-300 border border-emerald-800" : "bg-slate-800 text-slate-300"}`}>
            Database: {health?.database ? "Connected" : "Unknown"}
          </span>
          <span className={`px-2.5 py-1 rounded-full ${health?.model ? "bg-emerald-950 text-emerald-300 border border-emerald-800" : "bg-slate-800 text-slate-300"}`}>
            ML Model: {health?.model ? "Loaded" : "Unknown"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/allocation" className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 hover:-translate-y-0.5 hover:border-indigo-500 transition-all duration-200">
          <h4 className="font-semibold text-white">Task Allocation</h4>
          <p className="text-xs text-slate-400 mt-1">Get AI-ranked employee recommendations and assign tasks.</p>
        </Link>
        <Link href="/disturbances" className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 hover:-translate-y-0.5 hover:border-indigo-500 transition-all duration-200">
          <h4 className="font-semibold text-white">Disturbances</h4>
          <p className="text-xs text-slate-400 mt-1">Report unavailability, workload overload, or task delays.</p>
        </Link>
        <Link href="/predictions" className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 hover:-translate-y-0.5 hover:border-indigo-500 transition-all duration-200">
          <h4 className="font-semibold text-white">ML Predictions</h4>
          <p className="text-xs text-slate-400 mt-1">Predict task completion time and inspect contributing factors.</p>
        </Link>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AppShell title="Dashboard" subtitle="Overview of workforce, tasks, and system health">
      {(session) => <DashboardContent session={session} />}
    </AppShell>
  );
}
