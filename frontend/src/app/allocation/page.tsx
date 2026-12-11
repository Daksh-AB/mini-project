"use client";

import { useEffect, useState } from "react";

import AppShell from "@/components/AppShell";
import AvailabilityBadge from "@/components/AvailabilityBadge";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

function AllocationContent({ session }: { session: Identity }) {
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [teams, setTeams] = useState<RecordItem[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [recommendations, setRecommendations] = useState<RecordItem[]>([]);
  const [capacityDropPct, setCapacityDropPct] = useState(0);
  const [autoScheduling, setAutoScheduling] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadTasks() {
    try {
      const [data, teamData] = await Promise.all([apiFetch<RecordItem[]>("/api/v1/tasks", session.access_token), apiFetch<RecordItem[]>("/api/v1/teams", session.access_token)]);
      setTeams(teamData);
      const pending = data.filter((t) => t.status === "Pending");
      setTasks(pending);
      if (pending.length > 0 && !selectedTaskId) {
        setSelectedTaskId(String(pending[0].task_id ?? pending[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tasks");
    }
  }

  useEffect(() => {
    void loadTasks();
  }, [session.access_token]);

  useEffect(() => {
    if (!selectedTaskId) {
      setRecommendations([]);
      return;
    }
    apiFetch<RecordItem[]>(`/api/v1/allocation/recommendations/${selectedTaskId}`, session.access_token)
      .then((data) => setRecommendations(selectedTeamId ? data.filter((item) => String(item.team_id ?? "") === selectedTeamId) : data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load recommendations"));
  }, [selectedTaskId, selectedTeamId, session.access_token]);

  async function handleAssign(employeeId: number) {
    setError("");
    setNotice("");
    try {
      const res = await apiFetch<{ message: string }>("/api/v1/allocation/assign", session.access_token, {
        method: "POST",
        body: JSON.stringify({ task_id: Number(selectedTaskId), employee_id: employeeId }),
      });
      setNotice(res.message || "Task assigned.");
      setSelectedTaskId("");
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign task");
    }
  }

  async function handleAutoSchedule() {
    setError("");
    setNotice("");
    setAutoScheduling(true);
    try {
      const res = await apiFetch<{ assigned_count: number }>("/api/v1/allocation/auto-schedule", session.access_token, {
        method: "POST",
      });
      setNotice(`AI Auto-Scheduler assigned ${res.assigned_count} pending task(s).`);
      setSelectedTaskId("");
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Auto-schedule failed");
    } finally {
      setAutoScheduling(false);
    }
  }

  return (
    <div className="space-y-6">
      {notice && <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200">{notice}</div>}
      {error && <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>}

      <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-end justify-between gap-4">
        <div>
          <label className="block text-xs text-slate-400 mb-2">Select Pending Task</label>
          <select
            value={selectedTaskId}
            onChange={(e) => setSelectedTaskId(e.target.value)}
            className="w-full md:w-96 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
          >
            {tasks.length === 0 && <option value="">No pending tasks</option>}
            {tasks.map((t) => {
              const tid = String(t.task_id ?? t.id);
              return (
                <option key={tid} value={tid}>
                  #{tid} — {String(t.title)} ({String(t.priority)})
                </option>
              );
            })}
          </select>
        </div>
        <div><label className="block text-xs text-slate-400 mb-2">Limit to team</label><select value={selectedTeamId} onChange={(e) => setSelectedTeamId(e.target.value)} className="w-full md:w-64 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"><option value="">All teams</option>{teams.map((team) => <option key={String(team.team_id)} value={String(team.team_id)}>{String(team.name)}</option>)}</select></div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="w-48">
            <label className="block text-xs text-slate-400 mb-1">
              What-If Capacity Drop: <span className="text-amber-400 font-semibold">{capacityDropPct}%</span>
            </label>
            <input
              type="range"
              min={0}
              max={50}
              step={5}
              value={capacityDropPct}
              onChange={(e) => setCapacityDropPct(Number(e.target.value))}
              className="w-full accent-indigo-500"
            />
          </div>
          {session.role === "manager" && tasks.length > 0 && (
            <button
              onClick={handleAutoSchedule}
              disabled={autoScheduling}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 disabled:opacity-50 text-xs font-semibold text-white shadow-md cursor-pointer"
            >
              {autoScheduling ? "Scheduling..." : "AI Auto-Schedule All"}
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs text-slate-400">
            <tr>
              <th className="p-3">Employee</th>
              <th className="p-3">Score</th>
              <th className="p-3">Skill Match</th>
              <th className="p-3">Workload</th>
              {session.role === "manager" && <th className="p-3">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {recommendations.map((rec, idx) => {
              const empId = Number(rec.employee_id ?? rec.id);
              return (
                <tr key={empId || idx} className="hover:bg-slate-800/40 transition-colors">
                  <td className="p-3 font-medium text-white"><span className="inline-flex items-center gap-2">#{idx + 1} {String(rec.name ?? rec.employee_name ?? empId)} <AvailabilityBadge employee={rec} compact /></span></td>
                  <td className="p-3 text-indigo-300 font-semibold">
                    {Math.max(0, Number(rec.total_score ?? rec.score ?? 0) * (1 - capacityDropPct / 200)).toFixed(2)}
                  </td>
                  <td className="p-3 text-slate-300">{String(rec.matching_skills ?? rec.skill_match ?? "-")}</td>
                  <td className="p-3 text-slate-300">{String(rec.current_workload ?? "-")} / {String(rec.max_capacity ?? "-")}</td>
                  {session.role === "manager" && (
                    <td className="p-3">
                      <button
                        onClick={() => handleAssign(empId)}
                        className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        Assign
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
            {recommendations.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-xs text-slate-500">
                  No recommendations available.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex items-center justify-between mb-4"><div><h3 className="text-sm font-semibold text-white">Recommendation landscape</h3><p className="text-xs text-slate-500 mt-1">Scores combine skill fit, availability, workload, and task requirements.</p></div><span className="text-[10px] text-slate-500">What-if drop: {capacityDropPct}%</span></div>
        <div className="space-y-3">
          {recommendations.slice(0, 6).map((rec, index) => { const score = Math.max(0, Number(rec.total_score ?? rec.score ?? 0) * (1 - capacityDropPct / 200)); const width = Math.min(100, score); return <div key={`chart-${String(rec.employee_id ?? index)}`}><div className="flex justify-between text-xs mb-1"><span className="text-slate-300">{index + 1}. {String(rec.name ?? rec.employee_name ?? rec.employee_id)}</span><span className="text-indigo-300 font-semibold">{score.toFixed(2)}</span></div><div className="h-2 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400" style={{ width: `${width}%` }} /></div></div>; })}
          {recommendations.length === 0 && <p className="text-xs text-slate-500">Choose a pending task to see the recommendation chart.</p>}
        </div>
      </div>
    </div>
  );
}

export default function AllocationPage() {
  return (
    <AppShell title="Task Allocation" subtitle="Ranked employee recommendations for pending tasks">
      {(session) => <AllocationContent session={session} />}
    </AppShell>
  );
}
