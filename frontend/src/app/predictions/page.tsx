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

type ModelEvaluation = {
  available?: boolean;
  best_model?: string;
  total_records?: number;
  testing_records?: number;
  synthetic_data_notice?: string;
  results?: Array<{
    model: string;
    cv_rmse_mean?: number;
    test_mae?: number;
    test_rmse?: number;
    test_r2?: number;
  }>;
};
type RiskEvaluation = { available?: boolean; source?: string; records?: number; accuracy?: number; macro_f1?: number; notice?: string };

const numberValue = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

function explainDrivers(factors: Record<string, string | number>) {
  const workload = numberValue(factors.workload_ratio);
  const skills = numberValue(factors.skill_match_ratio, 1);
  const complexity = numberValue(factors.task_complexity, 3);
  const experience = numberValue(factors.experience_years);
  const performance = numberValue(factors.historical_performance, 1);
  return [
    { name: "Workload pressure", score: Math.round((workload - 0.65) * 100), detail: workload >= 0.85 ? "High current workload can delay start and create context switching." : workload <= 0.4 ? "Low workload leaves useful capacity available." : "Workload is in a moderate range." },
    { name: "Skill match", score: Math.round((0.8 - skills) * 100), detail: skills < 0.7 ? "Some required skills are missing, so ramp-up time is likely." : "The employee covers most or all required skills." },
    { name: "Task complexity", score: Math.round((complexity - 3) * 18), detail: complexity >= 4 ? "Higher complexity usually means more implementation and review time." : complexity <= 2 ? "Lower complexity reduces the expected effort." : "The task has average complexity." },
    { name: "Experience", score: Math.round((3 - experience) * 5), detail: experience < 2 ? "Less experience may increase discovery and support time." : "Experience is a helpful efficiency signal." },
    { name: "Historical performance", score: Math.round((1 - performance) * 35), detail: performance < 0.9 ? "Past throughput suggests adding delivery buffer." : performance > 1.05 ? "Past throughput suggests this employee may finish faster than baseline." : "Past throughput is close to the team baseline." },
  ].map((item) => ({ ...item, score: Math.max(-100, Math.min(100, item.score)) }));
}

function PredictionsContent({ session }: { session: Identity }) {
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [history, setHistory] = useState<RecordItem[]>([]);
  const [evaluation, setEvaluation] = useState<ModelEvaluation | null>(null);
  const [riskEvaluation, setRiskEvaluation] = useState<RiskEvaluation | null>(null);
  const [taskId, setTaskId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [savePrediction, setSavePrediction] = useState(true);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadData() {
    try {
      const [tks, emps, hist, modelEval, riskEval] = await Promise.all([
        apiFetch<RecordItem[]>("/api/v1/tasks", session.access_token),
        apiFetch<RecordItem[]>("/api/v1/employees", session.access_token),
        apiFetch<RecordItem[]>("/api/v1/predictions/history", session.access_token),
        apiFetch<ModelEvaluation>("/api/v1/model/evaluation", session.access_token),
        apiFetch<RiskEvaluation>("/api/v1/model/risk/evaluation", session.access_token),
      ]);
      setTasks(tks);
      setEmployees(emps);
      setHistory(hist);
      setEvaluation(modelEval);
      setRiskEvaluation(riskEval);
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
        <div className="p-5 rounded-xl bg-slate-900 border border-indigo-700/60 space-y-5">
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-4">
              <p className="text-xs font-semibold text-white">What does {result.predicted_hours} hours mean?</p>
              <p className="mt-2 text-xs leading-5 text-slate-400">
                This is the model&apos;s expected active completion time for the selected task and employee. It is a planning signal, not a guarantee: interruptions, dependencies, and changing requirements can move the actual finish time.
              </p>
              <div className="mt-3 h-3 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.min(100, Math.max(8, result.predicted_hours / Math.max(1, numberValue(result.factors.estimated_hours, result.predicted_hours) * 1.75) * 100))}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-slate-500"><span>Predicted: {result.predicted_hours}h</span><span>Original estimate: {numberValue(result.factors.estimated_hours).toFixed(1)}h</span></div>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-4">
              <p className="text-xs font-semibold text-white">Reading the inputs</p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-400">
                <li><span className="text-slate-200">Workload ratio</span> is current hours divided by capacity; 1.0 means fully allocated.</li>
                <li><span className="text-slate-200">Skill match</span> is the share of required skills found on the employee profile.</li>
                <li><span className="text-slate-200">Performance</span> is relative historical throughput; 1.0 is the baseline.</li>
              </ul>
            </div>
          </div>
          <div>
            <p className="text-xs text-slate-400 mb-2">Directional driver analysis</p>
            <div className="space-y-2">
              {explainDrivers(result.factors).map((driver) => (
                <div key={driver.name} className="grid grid-cols-[120px_1fr_42px] items-center gap-2 text-[11px]">
                  <span className="text-slate-300">{driver.name}</span>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden"><div className={`h-full rounded-full ${driver.score >= 0 ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${Math.max(4, Math.abs(driver.score))}%` }} /></div>
                  <span className={driver.score >= 0 ? "text-amber-300" : "text-emerald-300"}>{driver.score >= 0 ? "+" : ""}{driver.score}</span>
                  <p className="col-span-3 text-slate-500 pl-0">{driver.detail}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-slate-500">These directions explain the inputs supplied to the model; they are not causal claims or individual feature-attribution guarantees.</p>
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

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <div className="flex items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-white">Model benchmark</h3><p className="text-xs text-slate-500 mt-1">Lower MAE is better; R² closer to 1 means the model explains more variation.</p></div>{evaluation?.best_model && <span className="text-[10px] px-2 py-1 rounded-full bg-indigo-500/15 text-indigo-300">Selected: {evaluation.best_model}</span>}</div>
          {evaluation?.results?.length ? <div className="h-56 mt-4"><ResponsiveContainer width="100%" height="100%"><BarChart data={evaluation.results.filter((item) => item.test_mae !== undefined)} layout="vertical" margin={{ left: 8, right: 12 }}><XAxis type="number" stroke="#64748b" fontSize={10} /><YAxis type="category" dataKey="model" width={125} stroke="#94a3b8" fontSize={10} /><Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", color: "#f8fafc" }} formatter={(value) => [`${Number(value).toFixed(2)} hours`, "Test MAE"]} /><Bar dataKey="test_mae" fill="#818cf8" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div> : <p className="mt-5 text-xs text-slate-500">Benchmark metrics are not available yet.</p>}
          <p className="mt-2 text-[11px] text-amber-300/80">{evaluation?.synthetic_data_notice ?? "Metrics are historical test-set measurements, not a promise about future tasks."}</p>
        </div>
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <h3 className="text-sm font-semibold text-white">Prediction history at a glance</h3><p className="text-xs text-slate-500 mt-1">Saved predictions show how the planning signal is being used over time.</p>
          {history.length ? <div className="h-56 mt-4"><ResponsiveContainer width="100%" height="100%"><BarChart data={history.slice(0, 12).map((item, index) => ({ name: `#${String(item.task_id ?? index + 1)}`, predicted: numberValue(item.predicted_hours) }))}><XAxis dataKey="name" stroke="#64748b" fontSize={10} /><YAxis stroke="#64748b" fontSize={10} unit="h" /><Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", color: "#f8fafc" }} formatter={(value) => [`${Number(value).toFixed(2)}h`, "Predicted"]} /><Bar dataKey="predicted" fill="#22d3ee" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <p className="mt-5 text-xs text-slate-500">Save a prediction to populate this chart.</p>}
        </div>
      </div>
      {riskEvaluation?.available && (
        <div className="p-5 rounded-xl bg-slate-900 border border-amber-500/30">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-white">Separate project-risk model</h3><p className="text-xs text-slate-400 mt-1">This signal describes project delivery risk; it is not an employee rating and does not replace completion-time prediction.</p></div><span className="text-[10px] px-2 py-1 rounded-full bg-amber-500/15 text-amber-300">Kaggle-backed</span></div>
          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs"><div className="rounded-lg bg-slate-950 p-3"><span className="text-slate-500">Records</span><strong className="block mt-1 text-white">{riskEvaluation.records?.toLocaleString()}</strong></div><div className="rounded-lg bg-slate-950 p-3"><span className="text-slate-500">Accuracy</span><strong className="block mt-1 text-white">{((riskEvaluation.accuracy ?? 0) * 100).toFixed(1)}%</strong></div><div className="rounded-lg bg-slate-950 p-3"><span className="text-slate-500">Macro F1</span><strong className="block mt-1 text-white">{((riskEvaluation.macro_f1 ?? 0) * 100).toFixed(1)}%</strong></div><div className="rounded-lg bg-slate-950 p-3"><span className="text-slate-500">Source</span><strong className="block mt-1 truncate text-white" title={riskEvaluation.source}>{riskEvaluation.source?.replace("Kaggle: ", "")}</strong></div></div>
          <p className="mt-3 text-[11px] text-amber-300/80">{riskEvaluation.notice}</p>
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
