"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import AvailabilityBadge from "@/components/AvailabilityBadge";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

type TeamDetail = { team: RecordItem; members: RecordItem[]; tasks: RecordItem[] };

function TeamsContent({ session }: { session: Identity }) {
  const [teams, setTeams] = useState<RecordItem[]>([]);
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [detail, setDetail] = useState<TeamDetail | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [memberId, setMemberId] = useState("");
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadTeams() {
    const data = await apiFetch<RecordItem[]>("/api/v1/teams", session.access_token);
    setTeams(data);
    if (selected === null && data.length) setSelected(Number(data[0].team_id));
  }
  async function loadDetail(teamId: number) { setDetail(await apiFetch<TeamDetail>(`/api/v1/teams/${teamId}`, session.access_token)); }
  useEffect(() => { Promise.all([loadTeams(), apiFetch<RecordItem[]>("/api/v1/employees", session.access_token)]).then(([, data]) => setEmployees(data)).catch((err) => setError(err instanceof Error ? err.message : "Failed to load teams")); }, [session.access_token]);
  useEffect(() => { if (selected !== null) void loadDetail(selected).catch((err) => setError(err instanceof Error ? err.message : "Failed to load team")); }, [selected, session.access_token]);

  async function createTeam() {
    if (!name.trim()) return;
    try { await apiFetch("/api/v1/teams", session.access_token, { method: "POST", body: JSON.stringify({ name, description }) }); setName(""); setDescription(""); setNotice("Team created."); await loadTeams(); } catch (err) { setError(err instanceof Error ? err.message : "Failed to create team"); }
  }
  async function saveTeam() {
    if (selected === null || !name.trim()) return;
    try { await apiFetch(`/api/v1/teams/${selected}`, session.access_token, { method: "PUT", body: JSON.stringify({ name, description }) }); setEditing(false); setNotice("Team updated."); await Promise.all([loadTeams(), loadDetail(selected)]); } catch (err) { setError(err instanceof Error ? err.message : "Failed to update team"); }
  }
  async function deleteTeam() {
    if (selected === null || !window.confirm("Delete this team? Members will become unassigned.")) return;
    try { await apiFetch(`/api/v1/teams/${selected}`, session.access_token, { method: "DELETE" }); setSelected(null); setDetail(null); setNotice("Team deleted."); await loadTeams(); } catch (err) { setError(err instanceof Error ? err.message : "Failed to delete team"); }
  }
  async function addMember() {
    if (selected === null || !memberId) return;
    try { await apiFetch(`/api/v1/teams/${selected}/members`, session.access_token, { method: "POST", body: JSON.stringify({ employee_id: Number(memberId) }) }); setMemberId(""); setNotice("Employee added to team."); await Promise.all([loadTeams(), loadDetail(selected)]); } catch (err) { setError(err instanceof Error ? err.message : "Failed to add team member"); }
  }
  async function removeMember(employeeId: number) {
    if (selected === null) return;
    try { await apiFetch(`/api/v1/teams/${selected}/members/${employeeId}`, session.access_token, { method: "DELETE" }); setNotice("Employee removed from team."); await Promise.all([loadTeams(), loadDetail(selected)]); } catch (err) { setError(err instanceof Error ? err.message : "Failed to remove team member"); }
  }

  const unassigned = employees.filter((employee) => !employee.team_id);
  return <div className="space-y-6">
    {notice && <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200">{notice}</div>}
    {error && <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>}
    {session.role === "manager" && <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end"><div><label className="block text-xs text-slate-400 mb-1">Team name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Development" className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" /></div><div><label className="block text-xs text-slate-400 mb-1">Description</label><input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Team responsibilities" className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" /></div><button onClick={() => void (editing ? saveTeam() : createTeam())} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white">{editing ? "Save changes" : "Create team"}</button></div>}
    <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-5">
      <div className="space-y-2">{teams.map((team) => { const load = Number(team.workload_hours ?? 0); const capacity = Number(team.capacity_hours ?? 0) || 1; return <button key={String(team.team_id)} onClick={() => setSelected(Number(team.team_id))} className={`w-full text-left p-4 rounded-xl border transition-colors ${selected === Number(team.team_id) ? "bg-indigo-600/20 border-indigo-500" : "bg-slate-900 border-slate-800 hover:border-indigo-500/50"}`}><div className="flex justify-between gap-2"><span className="font-semibold text-white">{String(team.name)}</span><span className="text-xs text-indigo-300">{String(team.employee_count ?? 0)}</span></div><p className="text-[11px] text-slate-500 mt-2">{load.toFixed(1)}h workload · {String(team.task_count ?? 0)} tasks</p><div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-indigo-500" style={{ width: `${Math.min(100, load / capacity * 100)}%` }} /></div></button>; })}{teams.length === 0 && <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-500">No teams created yet.</div>}</div>
      {detail ? <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-5"><div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold text-white">{String(detail.team.name)}</h2><p className="text-xs text-slate-400 mt-1">{String(detail.team.description ?? "Team workspace")}</p></div>{session.role === "manager" && <div className="flex gap-3"><button onClick={() => { setName(String(detail.team.name)); setDescription(String(detail.team.description ?? "")); setEditing(true); }} className="text-xs text-indigo-300 hover:underline">Edit team</button><button onClick={() => void deleteTeam()} className="text-xs text-red-400 hover:underline">Delete team</button></div>}</div>{session.role === "manager" && <div className="flex gap-2"><select value={memberId} onChange={(e) => setMemberId(e.target.value)} className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"><option value="">Add an unassigned employee...</option>{unassigned.map((employee) => <option key={String(employee.employee_id)} value={String(employee.employee_id)}>{String(employee.name)} · #{String(employee.employee_id)}</option>)}</select><button onClick={() => void addMember()} className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white">Add member</button></div>}<div className="grid grid-cols-1 md:grid-cols-2 gap-3">{detail.members.map((member) => <div key={String(member.employee_id)} className="p-4 rounded-lg bg-slate-950 border border-slate-800"><div className="flex items-start justify-between gap-2"><div><p className="font-semibold text-white">{String(member.name)}</p><p className="text-[11px] text-slate-500">{String(member.email ?? "No email")}</p></div><AvailabilityBadge employee={member} compact /></div><p className="text-xs text-slate-400 mt-3">Skills: {String(member.skills ?? "-")}</p><div className="flex justify-between text-[11px] text-slate-500 mt-2"><span>{Number(member.current_workload ?? 0)} / {Number(member.max_capacity ?? 0)}h</span><span>{String(member.assigned_task_count ?? 0)} assigned tasks</span></div>{session.role === "manager" && <button onClick={() => void removeMember(Number(member.employee_id))} className="mt-3 text-[11px] text-red-400 hover:underline">Remove from team</button>}</div>)}{detail.members.length === 0 && <p className="text-xs text-slate-500">No members yet. Add employees above.</p>}</div><div><h3 className="text-sm font-semibold text-white mb-2">Team tasks</h3><div className="space-y-2">{detail.tasks.slice(0, 10).map((task) => <div key={String(task.task_id)} className="flex items-center justify-between p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs"><span className="text-slate-200">#{String(task.task_id)} {String(task.title)}</span><span className="text-indigo-300">{String(task.status)}</span></div>)}{detail.tasks.length === 0 && <p className="text-xs text-slate-500">No assigned tasks for this team.</p>}</div></div></div> : <div className="p-8 rounded-xl bg-slate-900 border border-slate-800 text-center text-sm text-slate-500">Select a team to view its members and workload.</div>}
    </div>
  </div>;
}

export default function TeamsPage() { return <AppShell title="Teams" subtitle="Organize employees, workload, and tasks by team">{(session) => <TeamsContent session={session} />}</AppShell>; }
