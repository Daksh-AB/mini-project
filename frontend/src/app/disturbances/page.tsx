"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import AppShell from "@/components/AppShell";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

function DisturbancesContent({ session }: { session: Identity }) {
  const [disturbances, setDisturbances] = useState<RecordItem[]>([]);
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [disturbanceType, setDisturbanceType] = useState<"unavailability" | "workload_overload" | "task_delay">("unavailability");
  const [employeeId, setEmployeeId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [newWorkload, setNewWorkload] = useState("45");
  const [description, setDescription] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadAll() {
    try {
      const [dists, emps, tks] = await Promise.all([
        apiFetch<RecordItem[]>("/api/v1/disturbances", session.access_token),
        apiFetch<RecordItem[]>("/api/v1/employees", session.access_token),
        apiFetch<RecordItem[]>("/api/v1/tasks", session.access_token),
      ]);
      setDisturbances(dists);
      setEmployees(emps);
      setTasks(tks);
      if (emps.length > 0 && !employeeId) setEmployeeId(String(emps[0].employee_id ?? emps[0].id));
      if (tks.length > 0 && !taskId) setTaskId(String(tks[0].task_id ?? tks[0].id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load disturbances");
    }
  }

  useEffect(() => {
    void loadAll();
  }, [session.access_token]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      const payload: Record<string, unknown> = {
        disturbance_type: disturbanceType,
        description,
      };
      if (disturbanceType === "task_delay") {
        payload.task_id = Number(taskId);
      } else {
        payload.employee_id = Number(employeeId);
      }
      if (disturbanceType === "workload_overload") {
        payload.new_workload = Number(newWorkload);
      }
      const res = await apiFetch<{ message: string }>("/api/v1/disturbances", session.access_token, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setDescription("");
      setNotice(res.message || "Disturbance reported.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to report disturbance");
    }
  }

  async function handleResolve(id: number) {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/v1/disturbances/${id}`, session.access_token, {
        method: "PUT",
        body: JSON.stringify({ status: "Resolved" }),
      });
      setNotice("Disturbance marked resolved.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update disturbance");
    }
  }

  async function handleDelete(id: number) {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/v1/disturbances/${id}`, session.access_token, { method: "DELETE" });
      setNotice("Disturbance deleted.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete disturbance");
    }
  }

  const isManager = session.role === "manager";

  return (
    <div className="space-y-6">
      {notice && <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200">{notice}</div>}
      {error && <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>}

      {isManager && (
        <form onSubmit={handleSubmit} className="p-5 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Type</label>
            <select
              value={disturbanceType}
              onChange={(e) => setDisturbanceType(e.target.value as typeof disturbanceType)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
            >
              <option value="unavailability">Employee Unavailability</option>
              <option value="workload_overload">Workload Overload</option>
              <option value="task_delay">Task Delay</option>
            </select>
          </div>

          {disturbanceType === "task_delay" ? (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Task</label>
              <select value={taskId} onChange={(e) => setTaskId(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white">
                {tasks.map((t) => {
                  const tid = String(t.task_id ?? t.id);
                  return <option key={tid} value={tid}>#{tid} — {String(t.title)}</option>;
                })}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Employee</label>
              <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white">
                {employees.map((emp) => {
                  const eid = String(emp.employee_id ?? emp.id);
                  return <option key={eid} value={eid}>#{eid} — {String(emp.name)}</option>;
                })}
              </select>
            </div>
          )}

          {disturbanceType === "workload_overload" && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">New Workload (hrs)</label>
              <input type="number" value={newWorkload} onChange={(e) => setNewWorkload(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
          )}

          <div className={disturbanceType === "workload_overload" ? "md:col-span-3" : ""}>
            <label className="block text-xs text-slate-400 mb-1">Description</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="Reason or details..." className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>

          <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white cursor-pointer">
            Report Disturbance
          </button>
        </form>
      )}

      <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs text-slate-400">
            <tr>
              <th className="p-3">ID</th>
              <th className="p-3">Type</th>
              <th className="p-3">Description</th>
              <th className="p-3">Status</th>
              {isManager && <th className="p-3">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {disturbances.map((d, idx) => {
              const id = Number(d.disturbance_id ?? d.id);
              return (
                <tr key={id || idx} className="hover:bg-slate-800/40 transition-colors">
                  <td className="p-3 text-slate-400 font-mono text-xs">#{idx + 1} (ID: {id})</td>
                  <td className="p-3 font-medium text-white">{String(d.disturbance_type ?? d.type ?? "")}</td>
                  <td className="p-3 text-slate-300">{String(d.description ?? "")}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-200">
                      {String(d.status ?? "Active")}
                    </span>
                  </td>
                  {isManager && (
                    <td className="p-3 space-x-2">
                      {d.status !== "Resolved" && (
                        <button onClick={() => handleResolve(id)} className="text-xs text-emerald-400 hover:underline cursor-pointer">Resolve</button>
                      )}
                      <button onClick={() => handleDelete(id)} className="text-xs text-red-400 hover:underline cursor-pointer">Delete</button>
                    </td>
                  )}
                </tr>
              );
            })}
            {disturbances.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-xs text-slate-500">No disturbances recorded.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function DisturbancesPage() {
  return (
    <AppShell title="Disturbances" subtitle="Report unavailability, workload overload, and task delays">
      {(session) => <DisturbancesContent session={session} />}
    </AppShell>
  );
}
