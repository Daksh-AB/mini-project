"use client";

import { useEffect, useState } from "react";

import AppShell from "@/components/AppShell";
import AvailabilityBadge from "@/components/AvailabilityBadge";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

function ReallocationContent({ session }: { session: Identity }) {
  const [affected, setAffected] = useState<RecordItem[]>([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [replacements, setReplacements] = useState<RecordItem[]>([]);
  const [reason, setReason] = useState("Capacity or availability change");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadAffected() {
    try {
      const data = await apiFetch<RecordItem[]>("/api/v1/reallocation/affected", session.access_token);
      setAffected(data);
      if (data.length > 0 && !selectedKey) {
        setSelectedKey(`${data[0].task_id}:${data[0].employee_id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load affected assignments");
    }
  }

  useEffect(() => {
    void loadAffected();
  }, [session.access_token]);

  useEffect(() => {
    if (!selectedKey) {
      setReplacements([]);
      return;
    }
    const [taskId, oldEmpId] = selectedKey.split(":");
    apiFetch<RecordItem[]>(
      `/api/v1/reallocation/recommendations/${taskId}/${oldEmpId}`,
      session.access_token
    )
      .then(setReplacements)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load replacements"));
  }, [selectedKey, session.access_token]);

  async function handleApprove(newEmployeeId: number) {
    const [taskId, oldEmployeeId] = selectedKey.split(":").map(Number);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch<{ message: string }>("/api/v1/reallocation/approve", session.access_token, {
        method: "POST",
        body: JSON.stringify({
          task_id: taskId,
          old_employee_id: oldEmployeeId,
          new_employee_id: newEmployeeId,
          reason,
        }),
      });
      setNotice(res.message || "Reallocation approved.");
      setSelectedKey("");
      await loadAffected();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve reallocation");
    }
  }

  return (
    <div className="space-y-6">
      {notice && <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200">{notice}</div>}
      {error && <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>}

      <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Affected Assignment</label>
          <select
            value={selectedKey}
            onChange={(e) => setSelectedKey(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
          >
            {affected.length === 0 && <option value="">No affected assignments</option>}
            {affected.map((item) => {
              const key = `${item.task_id}:${item.employee_id}`;
              return (
                <option key={key} value={key}>
                  Task #{String(item.task_id)} ({String(item.task_title ?? "")}) — {String(item.employee_name ?? item.employee_id)}
                </option>
              );
            })}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Reallocation Reason</label>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
          />
        </div>
      </div>

      <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs text-slate-400">
            <tr>
              <th className="p-3">Replacement Employee</th>
              <th className="p-3">Score</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {replacements.map((rep) => {
              const empId = Number(rep.employee_id);
              return (
                <tr key={empId}>
                  <td className="p-3 font-medium text-white"><span className="inline-flex items-center gap-2">{String(rep.name ?? rep.employee_name ?? empId)} <AvailabilityBadge employee={rep} compact /></span></td>
                  <td className="p-3 text-indigo-300 font-semibold">{Number(rep.score ?? 0).toFixed(2)}</td>
                  <td className="p-3">
                    <button
                      onClick={() => handleApprove(empId)}
                      className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Approve Reallocation
                    </button>
                  </td>
                </tr>
              );
            })}
            {replacements.length === 0 && (
              <tr>
                <td colSpan={3} className="p-4 text-center text-xs text-slate-500">
                  No replacement recommendations available.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {replacements.length > 0 && <div className="p-5 rounded-xl bg-slate-900 border border-slate-800"><div className="flex items-center justify-between mb-4"><div><h3 className="text-sm font-semibold text-white">Replacement confidence</h3><p className="text-xs text-slate-500 mt-1">Higher scores indicate a better fit for the affected task.</p></div><span className="text-[10px] text-slate-500">Review the green flag before approving</span></div><div className="grid grid-cols-1 md:grid-cols-2 gap-4">{replacements.slice(0, 6).map((rep, index) => { const score = Number(rep.score ?? 0); const width = Math.min(100, Math.max(5, score * 10)); return <div key={`confidence-${String(rep.employee_id ?? index)}`} className="rounded-lg bg-slate-950 border border-slate-800 p-3"><div className="flex items-center justify-between text-xs"><span className="text-slate-200">{String(rep.name ?? rep.employee_name ?? rep.employee_id)}</span><span className="font-semibold text-indigo-300">{score.toFixed(2)}</span></div><div className="mt-2 h-2 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400" style={{ width: `${width}%` }} /></div></div>; })}</div></div>}
    </div>
  );
}

export default function ReallocationPage() {
  return (
    <AppShell title="Dynamic Reallocation" subtitle="Review affected assignments and approve replacements">
      {(session) => <ReallocationContent session={session} />}
    </AppShell>
  );
}
