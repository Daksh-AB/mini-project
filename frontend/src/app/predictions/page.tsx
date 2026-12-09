"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import AppShell from "@/components/AppShell";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

type PredictionResult = {
  task_id: number;
  employee_id: number;
  predicted_hours: number;
  factors: Record<string, string | number>;
  saved: boolean;
};

function PredictionsContent({ session }: { session: Identity }) {
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [history, setHistory] = useState<RecordItem[]>([]);
  const [taskId, setTaskId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [savePrediction, setSavePrediction] = useState(true);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadData() {
    try {
      const [tks, emps, hist] = await Promise.all([
        apiFetch<RecordItem[]>("/api/v1/tasks", session.access_token),
        apiFetch<RecordItem[]>("/api/v1/employees", session.access_token),
        apiFetch<RecordItem[]>("/api/v1/predictions/history", session.access_token),
      ]);
      setTasks(tks);
      setEmployees(emps);
      setHistory(hist);
      if (tks.length > 0 && !taskId) setTaskId(String(tks[0].task_id ?? tks[0].id));
      if (emps.length > 0 && !employeeId) setEmployeeId(String(emps[0].employee_id ?? emps[0].id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load prediction data");
    }
  }

  useEffect(() => {
    void loadData();
  }, [session.access_token]);

  async function handlePredict(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<PredictionResult>("/api/v1/predictions", session.access_token, {
        method: "POST",
        body: JSON.stringify({
          task_id: Number(taskId),
          employee_id: Number(employeeId),
          save: savePrediction,
        }),
      });
      setResult(res);
      if (savePrediction) {
        const hist = await apiFetch<RecordItem[]>("/api/v1/predictions/history", session.access_token);
        setHistory(hist);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate prediction");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>}

      <form onSubmit={handlePredict} className="p-5 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Task</label>
          <select value={taskId} onChange={(e) => setTaskId(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white">
            {tasks.map((t) => {
              const tid = String(t.task_id ?? t.id);
              return <option key={tid} value={tid}>#{tid} — {String(t.title)}</option>;
            })}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Employee</label>
          <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white">
            {employees.map((emp) => {
              const eid = String(emp.employee_id ?? emp.id);
              return <option key={eid} value={eid}>#{eid} — {String(emp.name)}</option>;
            })}
          </select>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-300 py-2">
          <input type="checkbox" checked={savePrediction} onChange={(e) => setSavePrediction(e.target.checked)} />
          Save to prediction history
        </label>
        <button type="submit" disabled={loading || !taskId || !employeeId} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-semibold text-white cursor-pointer">
          {loading ? "Predicting..." : "Predict Completion Time"}
        </button>
      </form>

      {result && (
        <div className="p-5 rounded-xl bg-slate-900 border border-indigo-700/60 space-y-4">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-slate-300">Predicted Completion Time</h3>
            <span className="text-3xl font-bold text-indigo-400">{result.predicted_hours} hrs</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            {Object.entries(result.factors).map(([key, val]) => (
              <div key={key} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <p className="text-slate-400">{key}</p>
                <p className="text-white font-semibold mt-0.5">{String(val)}</p>
              </div>
            ))}
          </div>
          <div className="pt-2">
            <p className="text-xs text-slate-400 mb-2">Explainable AI (XAI) — Factor Impact</p>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={Object.entries(result.factors)
                    .filter(([, v]) => typeof v === "number")
                    .map(([k, v]) => ({ factor: k.replace(/_/g, " "), value: Number(v) }))}
                >
                  <XAxis dataKey="factor" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", color: "#f8fafc" }} />
                  <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-x-auto">
        <div className="p-4 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-white">Prediction History ({history.length})</h3>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs text-slate-400">
            <tr>
              <th className="p-3">Task ID</th>
              <th className="p-3">Employee ID</th>
              <th className="p-3">Predicted Hours</th>
              <th className="p-3">Model</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {history.slice(0, 25).map((item, idx) => (
              <tr key={idx}>
                <td className="p-3 text-slate-300">{String(item.task_id ?? "-")}</td>
                <td className="p-3 text-slate-300">{String(item.employee_id ?? "-")}</td>
                <td className="p-3 font-medium text-indigo-300">{Number(item.predicted_hours ?? 0).toFixed(2)}h</td>
                <td className="p-3 text-slate-400">{String(item.model_version ?? "v1")}</td>
              </tr>
            ))}
            {history.length === 0 && (
              <tr>
                <td colSpan={4} className="p-4 text-center text-xs text-slate-500">No predictions saved yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function PredictionsPage() {
  return (
    <AppShell title="ML Predictions" subtitle="Predict task completion time and inspect contributing factors">
      {(session) => <PredictionsContent session={session} />}
    </AppShell>
  );
}
