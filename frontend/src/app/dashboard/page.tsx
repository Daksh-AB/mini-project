"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import AppShell from "@/components/AppShell";
import AvailabilityBadge from "@/components/AvailabilityBadge";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

function DashboardContent({ session }: { session: Identity }) {
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [disturbances, setDisturbances] = useState<RecordItem[]>([]);
  const [teams, setTeams] = useState<RecordItem[]>([]);
  const [health, setHealth] = useState<{ database?: boolean; model?: boolean; ready?: boolean } | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [simNotice, setSimNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<RecordItem[]>("/api/v1/employees", session.access_token),
      apiFetch<RecordItem[]>("/api/v1/tasks", session.access_token),
      apiFetch<RecordItem[]>("/api/v1/disturbances", session.access_token),
      apiFetch<RecordItem[]>("/api/v1/teams", session.access_token),
      apiFetch<{ database?: boolean; model?: boolean; ready?: boolean }>("/api/v1/health", session.access_token).catch(() => null),
    ])
      .then(([emps, tks, dists, teamData, hlth]) => {
        setEmployees(emps);
        setTasks(tks);
        setDisturbances(dists);
        setTeams(teamData);
        setHealth(hlth);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"));
  }, [session.access_token]);

  const activeTasks = tasks.filter((t) => t.status === "In Progress").length;
  const pendingTasks = tasks.filter((t) => t.status === "Pending").length;
  const completedTasks = tasks.filter((t) => t.status === "Completed").length;
  const activeDisturbances = disturbances.filter((d) => d.status !== "Resolved").length;
  const atRiskTasks = tasks.filter((t) => t.status === "Delayed" || (t.status !== "Completed" && ["High", "Critical"].includes(String(t.priority))));
  const availableEmployees = employees.filter((e) => String(e.availability ?? "Available") === "Available" && Number(e.current_workload ?? 0) < Number(e.max_capacity ?? 40)).length;
  const overloadedEmployees = employees.length - availableEmployees;
  const completionRate = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const teamUtilization = employees.length ? Math.round(employees.reduce((sum, e) => sum + Number(e.current_workload ?? 0) / (Number(e.max_capacity ?? 40) || 40), 0) / employees.length * 100) : 0;

  async function handleSimulateDisturbance() {
    if (employees.length === 0) return;
    setSimulating(true);
    setSimNotice("");
    setError("");
    try {
      const targetEmp = employees[0];
      const empId = Number(targetEmp.employee_id ?? targetEmp.id);
      await apiFetch("/api/v1/disturbances", session.access_token, {
        method: "POST",
        body: JSON.stringify({
          disturbance_type: "workload_overload",
          employee_id: empId,
          new_workload: Number(targetEmp.max_capacity ?? 40) + 12,
          description: "Live demo: sudden sprint overload simulation",
        }),
      });
      const updatedDists = await apiFetch<RecordItem[]>("/api/v1/disturbances", session.access_token);
      setDisturbances(updatedDists);
      setSimNotice(`Simulated overload on ${String(targetEmp.name ?? empId)}. Open Reallocation to review AI replacements!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setSimulating(false);
    }
  }

  return (
    <div className="space-y-6">
      {simNotice && (
        <div className="p-3 rounded-lg bg-indigo-950/60 border border-indigo-700 text-xs text-indigo-200 flex items-center justify-between gap-2">
          <span>{simNotice}</span>
          <Link href="/reallocation" className="px-2.5 py-1 rounded bg-indigo-600 text-white font-semibold shrink-0">
            Go to Reallocation
          </Link>
        </div>
      )}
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[{ label: "Available capacity", value: availableEmployees, detail: `${availableEmployees} of ${employees.length} assignable`, dot: "bg-emerald-400" }, { label: "Review required", value: overloadedEmployees, detail: "unavailable or at capacity", dot: "bg-red-400" }, { label: "Completion rate", value: `${completionRate}%`, detail: `${completedTasks} completed tasks`, dot: "bg-indigo-400" }, { label: "Team utilization", value: `${teamUtilization}%`, detail: "average capacity used", dot: "bg-cyan-400" }].map((metric) => (
          <div key={metric.label} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/80">
            <div className="flex items-center justify-between"><p className="text-[10px] uppercase tracking-wide text-slate-500">{metric.label}</p><span className={`h-2 w-2 rounded-full ${metric.dot}`} /></div>
            <p className="text-xl font-bold text-white mt-2">{metric.value}</p><p className="text-[11px] text-slate-500 mt-0.5">{metric.detail}</p>
          </div>
        ))}
      </div>

      <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-white mb-2">System Health</h3>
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
        {session.role === "manager" && employees.length > 0 && (
          <button
            onClick={handleSimulateDisturbance}
            disabled={simulating}
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white shadow-md cursor-pointer transition-colors"
          >
            {simulating ? "Simulating..." : "Simulate Disturbance (Demo)"}
          </button>
        )}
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

      {teams.length > 0 && <div className="p-5 rounded-xl bg-slate-900 border border-slate-800"><div className="flex items-center justify-between mb-3"><div><h3 className="text-sm font-semibold text-white">Team operations</h3><p className="text-xs text-slate-500 mt-1">Headcount, workload, and active tasks by team.</p></div><Link href="/teams" className="text-xs text-indigo-400 hover:underline">Manage teams →</Link></div><div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">{teams.map((team) => { const load = Number(team.workload_hours ?? 0); const cap = Number(team.capacity_hours ?? 0) || 1; return <div key={String(team.team_id)} className="p-3 rounded-lg bg-slate-950 border border-slate-800"><div className="flex justify-between text-xs"><span className="font-semibold text-white">{String(team.name)}</span><span className="text-indigo-300">{String(team.employee_count ?? 0)} people</span></div><div className="mt-2 h-2 rounded-full bg-slate-800 overflow-hidden"><div className={`h-full rounded-full ${load / cap >= 1 ? "bg-red-500" : load / cap >= .85 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, load / cap * 100)}%` }} /></div><div className="mt-2 flex justify-between text-[11px] text-slate-500"><span>{load.toFixed(1)} / {cap.toFixed(1)}h</span><span>{String(team.task_count ?? 0)} active tasks</span></div></div>; })}</div></div>}

      {employees.some((e) => (Number(e.current_workload ?? 0) / (Number(e.max_capacity ?? 40) || 40)) >= 0.85) && (
        <div className="p-5 rounded-xl bg-slate-900 border border-amber-500/40 shadow-lg shadow-slate-950/60">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-amber-400">Burnout & Overload Risk Radar (&ge;85% Capacity)</h3>
            <Link href="/reallocation" className="text-xs text-indigo-400 hover:underline">Rebalance &rarr;</Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {employees
              .filter((e) => (Number(e.current_workload ?? 0) / (Number(e.max_capacity ?? 40) || 40)) >= 0.85)
              .map((emp) => {
                const cur = Number(emp.current_workload ?? 0);
                const max = Number(emp.max_capacity ?? 40) || 40;
                const pct = Math.round((cur / max) * 100);
                return (
                  <div key={String(emp.employee_id ?? emp.id)} className="p-3 rounded-lg bg-slate-950 border border-amber-500/30 flex items-center justify-between text-xs">
                    <span className="font-medium text-white">{String(emp.name ?? emp.employee_id)}</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 font-semibold">{pct}% ({cur}/{max}h)</span>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Team Utilization Snapshot</h3>
            <Link href="/analytics" className="text-xs text-indigo-400 hover:underline">Full Analytics &rarr;</Link>
          </div>
          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {employees.slice(0, 6).map((emp) => {
              const cur = Number(emp.current_workload ?? 0);
              const max = Number(emp.max_capacity ?? 40) || 40;
              const pct = Math.min(100, Math.round((cur / max) * 100));
              const barColor = pct > 90 ? "bg-red-500" : pct > 70 ? "bg-amber-500" : "bg-emerald-500";
              return (
                  <div key={String(emp.employee_id ?? emp.id)} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-slate-300"><span className="truncate">{String(emp.name ?? emp.employee_id)}</span><AvailabilityBadge employee={emp} compact /></span>
                    <span className="text-slate-400">{cur}/{max}h ({pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div className={`h-full ${barColor} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Pending Tasks Queue</h3>
            <Link href="/tasks" className="text-xs text-indigo-400 hover:underline">All Tasks &rarr;</Link>
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {tasks.filter((t) => t.status === "Pending").slice(0, 6).map((t) => (
              <div key={String(t.task_id ?? t.id)} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                <span className="font-medium text-white truncate pr-2">#{String(t.task_id ?? t.id)} {String(t.title ?? "")}</span>
                <span className="px-2 py-0.5 rounded-full bg-slate-800 text-indigo-300 shrink-0">{String(t.priority ?? "Medium")}</span>
              </div>
            ))}
            {pendingTasks === 0 && <p className="text-xs text-slate-500 py-4 text-center">No pending tasks in queue.</p>}
          </div>
        </div>
      </div>

      {atRiskTasks.length > 0 && (
        <div className="p-5 rounded-xl bg-slate-900 border border-red-500/40 shadow-lg shadow-slate-950/60">
          <div className="flex items-center justify-between mb-3"><h3 className="text-sm font-semibold text-red-400">Tasks needing attention ({atRiskTasks.length})</h3><Link href="/tasks" className="text-xs text-indigo-400 hover:underline">Review tasks →</Link></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{atRiskTasks.slice(0, 6).map((task) => <div key={String(task.task_id ?? task.id)} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-950 border border-red-500/20 text-xs"><span className="font-medium text-white truncate">{String(task.title ?? "Untitled task")}</span><span className="shrink-0 px-2 py-0.5 rounded-full bg-red-950 text-red-300">{String(task.status ?? task.priority)}</span></div>)}</div>
        </div>
      )}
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
