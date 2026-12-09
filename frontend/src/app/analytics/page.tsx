"use client";

import { useEffect, useState } from "react";

import AppShell from "@/components/AppShell";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

function AnalyticsContent({ session }: { session: Identity }) {
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [disturbances, setDisturbances] = useState<RecordItem[]>([]);
  const [predictions, setPredictions] = useState<RecordItem[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<RecordItem[]>("/api/v1/employees", session.access_token),
      apiFetch<RecordItem[]>("/api/v1/tasks", session.access_token),
      apiFetch<RecordItem[]>("/api/v1/disturbances", session.access_token),
      apiFetch<RecordItem[]>("/api/v1/predictions/history", session.access_token),
    ])
      .then(([emps, tks, dists, preds]) => {
        setEmployees(emps);
        setTasks(tks);
        setDisturbances(dists);
        setPredictions(preds);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load analytics"));
  }, [session.access_token]);

  const totalTasks = tasks.length || 1;
  const statusCounts = {
    Pending: tasks.filter((t) => t.status === "Pending").length,
    "In Progress": tasks.filter((t) => t.status === "In Progress").length,
    Completed: tasks.filter((t) => t.status === "Completed").length,
    Delayed: tasks.filter((t) => t.status === "Delayed").length,
  };
  const completionRate = Math.round((statusCounts.Completed / totalTasks) * 100);

  return (
    <div className="space-y-6">
      {error && <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400">Completion Rate</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{completionRate}%</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400">Total Tasks</p>
          <p className="text-2xl font-bold text-white mt-1">{tasks.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400">Disturbances</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{disturbances.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400">ML Predictions</p>
          <p className="text-2xl font-bold text-indigo-400 mt-1">{predictions.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-white">Task Status Distribution</h3>
          <div className="space-y-3">
            {Object.entries(statusCounts).map(([label, count]) => {
              const pct = Math.round((count / totalTasks) * 100);
              return (
                <div key={label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{label}</span>
                    <span className="text-slate-400">{count} ({pct}%)</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-white">Employee Utilization</h3>
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {employees.map((emp) => {
              const cur = Number(emp.current_workload ?? 0);
              const max = Number(emp.max_capacity ?? 40) || 40;
              const pct = Math.min(100, Math.round((cur / max) * 100));
              const barColor = pct > 90 ? "bg-red-500" : pct > 70 ? "bg-amber-500" : "bg-emerald-500";
              return (
                <div key={String(emp.id)} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{String(emp.name ?? emp.id)}</span>
                    <span className="text-slate-400">{cur} / {max} hrs ({pct}%)</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className={`h-full ${barColor} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <AppShell title="Analytics" subtitle="Task distribution, employee utilization, and operational metrics">
      {(session) => <AnalyticsContent session={session} />}
    </AppShell>
  );
}
