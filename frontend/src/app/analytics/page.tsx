"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import AppShell from "@/components/AppShell";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

const STATUS_COLORS = ["#6366f1", "#f59e0b", "#10b981", "#ef4444"];
const DISTURBANCE_COLORS = ["#f43f5e", "#f59e0b", "#8b5cf6"];

function AnalyticsContent({ session }: { session: Identity }) {
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [disturbances, setDisturbances] = useState<RecordItem[]>([]);
  const [predictions, setPredictions] = useState<RecordItem[]>([]);
  const [modelEval, setModelEval] = useState<Record<string, unknown> | null>(null);
  const [retraining, setRetraining] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<RecordItem[]>("/api/v1/employees", session.access_token),
      apiFetch<RecordItem[]>("/api/v1/tasks", session.access_token),
      apiFetch<RecordItem[]>("/api/v1/disturbances", session.access_token),
      apiFetch<RecordItem[]>("/api/v1/predictions/history", session.access_token),
      apiFetch<Record<string, unknown>>("/api/v1/model/evaluation", session.access_token).catch(() => null),
    ])
      .then(([emps, tks, dists, preds, evalData]) => {
        setEmployees(emps);
        setTasks(tks);
        setDisturbances(dists);
        setPredictions(preds);
        setModelEval(evalData);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load analytics"));
  }, [session.access_token]);

  const totalTasks = tasks.length || 1;
  const statusData = [
    { name: "Pending", value: tasks.filter((t) => t.status === "Pending").length },
    { name: "In Progress", value: tasks.filter((t) => t.status === "In Progress").length },
    { name: "Completed", value: tasks.filter((t) => t.status === "Completed").length },
    { name: "Delayed", value: tasks.filter((t) => t.status === "Delayed").length },
  ];
  const completionRate = Math.round((statusData[2].value / totalTasks) * 100);

  const priorityData = ["Low", "Medium", "High", "Critical"].map((p) => ({
    name: p,
    count: tasks.filter((t) => t.priority === p).length,
  }));

  const workloadData = employees.map((emp) => {
    const cur = Number(emp.current_workload ?? 0);
    const cap = Number(emp.max_capacity ?? 40) || 40;
    return {
      name: String(emp.name ?? emp.employee_id ?? ""),
      current: cur,
      capacity: cap,
      utilization: Math.min(100, Math.round((cur / cap) * 100)),
    };
  });

  const disturbanceTypes = ["unavailability", "workload_overload", "task_delay"].map((dt) => ({
    name: dt.replace(/_/g, " "),
    value: disturbances.filter((d) => (d.disturbance_type ?? d.type) === dt).length,
  }));

  const actualVsEstimated = tasks
    .filter((t) => t.actual_hours != null && Number(t.actual_hours) > 0)
    .slice(0, 10)
    .map((t) => ({
      name: String(t.title ?? `#${t.task_id}`).slice(0, 14),
      estimated: Number(t.estimated_hours ?? 0),
      actual: Number(t.actual_hours ?? 0),
    }));

  const tooltipStyle = { backgroundColor: "#0f172a", borderColor: "#334155", color: "#f8fafc" };

  // Fairness & Bias Audit: Workload Equity Score (100 - stdDev of utilization)
  const utils = workloadData.map((w) => w.utilization);
  const meanUtil = utils.length ? utils.reduce((a, b) => a + b, 0) / utils.length : 0;
  const variance = utils.length ? utils.reduce((a, b) => a + (b - meanUtil) ** 2, 0) / utils.length : 0;
  const equityScore = Math.max(0, Math.round(100 - Math.sqrt(variance)));

  // Skill-Gap & Hiring Radar: compare required task skills vs available employee skills
  const skillMap = new Map<string, { required: number; available: number }>();
  tasks.forEach((t) => {
    String(t.required_skills ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .forEach((s) => {
        const entry = skillMap.get(s) ?? { required: 0, available: 0 };
        entry.required += 1;
        skillMap.set(s, entry);
      });
  });
  employees.forEach((e) => {
    String(e.skills ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .forEach((s) => {
        const entry = skillMap.get(s) ?? { required: 0, available: 0 };
        entry.available += 1;
        skillMap.set(s, entry);
      });
  });
  const skillGapData = Array.from(skillMap.entries())
    .slice(0, 8)
    .map(([skill, counts]) => ({ skill, ...counts }));

  async function handleRetrain() {
    setRetraining(true);
    try {
      const res = await apiFetch<{ metrics: Record<string, unknown> }>("/api/v1/model/retrain", session.access_token, {
        method: "POST",
      });
      if (res.metrics) setModelEval({ available: true, ...res.metrics });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Retrain failed");
    } finally {
      setRetraining(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 hover:-translate-y-0.5 hover:border-emerald-500/50 transition-all duration-200">
          <p className="text-xs text-slate-400">Completion Rate</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{completionRate}%</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 hover:-translate-y-0.5 hover:border-indigo-500/50 transition-all duration-200">
          <p className="text-xs text-slate-400">Total Tasks</p>
          <p className="text-2xl font-bold text-white mt-1">{tasks.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 hover:-translate-y-0.5 hover:border-amber-500/50 transition-all duration-200">
          <p className="text-xs text-slate-400">Disturbances</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{disturbances.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 hover:-translate-y-0.5 hover:border-indigo-500/50 transition-all duration-200">
          <p className="text-xs text-slate-400">ML Predictions</p>
          <p className="text-2xl font-bold text-indigo-400 mt-1">{predictions.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60">
          <h3 className="text-sm font-semibold text-white mb-4">Task Status Distribution</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {statusData.map((_, idx) => (
                    <Cell key={idx} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip cursor={{ fill: "rgba(99, 102, 241, 0.12)" }} contentStyle={tooltipStyle} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60">
          <h3 className="text-sm font-semibold text-white mb-4">Employee Workload vs Capacity (hrs)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workloadData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip cursor={{ fill: "rgba(99, 102, 241, 0.12)" }} contentStyle={tooltipStyle} />
                <Legend />
                <Bar dataKey="current" name="Current Workload" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="capacity" name="Max Capacity" fill="#334155" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60">
          <h3 className="text-sm font-semibold text-white mb-4">Task Priority Breakdown</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                <Tooltip cursor={{ fill: "rgba(99, 102, 241, 0.12)" }} contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Tasks" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60">
          <h3 className="text-sm font-semibold text-white mb-4">Employee Utilization (%)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workloadData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} />
                <Tooltip cursor={{ fill: "rgba(99, 102, 241, 0.12)" }} contentStyle={tooltipStyle} />
                <Bar dataKey="utilization" name="Utilization %" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60">
          <h3 className="text-sm font-semibold text-white mb-4">Disturbance Breakdown</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={disturbanceTypes} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {disturbanceTypes.map((_, idx) => (
                    <Cell key={idx} fill={DISTURBANCE_COLORS[idx % DISTURBANCE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip cursor={{ fill: "rgba(99, 102, 241, 0.12)" }} contentStyle={tooltipStyle} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60">
          <h3 className="text-sm font-semibold text-white mb-4">Actual vs Estimated Hours (Completed)</h3>
          <div className="h-72">
            {actualVsEstimated.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={actualVsEstimated}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip cursor={{ fill: "rgba(99, 102, 241, 0.12)" }} contentStyle={tooltipStyle} />
                  <Legend />
                  <Bar dataKey="estimated" name="Estimated" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="actual" name="Actual" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Complete tasks with actual hours to see this comparison.
              </div>
            )}
          </div>
        </div>
      </div>

      {modelEval && Boolean(modelEval.available) && (
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">ML Model Evaluation &amp; Fairness Audit</h3>
              <p className="text-xs text-slate-400 mt-0.5">Workload Equity Score: <span className="text-emerald-400 font-semibold">{equityScore}%</span></p>
            </div>
            {session.role === "manager" && (
              <button
                onClick={handleRetrain}
                disabled={retraining}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
              >
                {retraining ? "Refreshing..." : "Refresh / Retrain Model"}
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            {Object.entries(modelEval)
              .filter(([k, v]) => k !== "available" && (typeof v === "number" || typeof v === "string"))
              .map(([key, val]) => (
                <div key={key} className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <p className="text-slate-400">{key.replace(/_/g, " ")}</p>
                  <p className="text-white font-semibold mt-0.5">
                    {typeof val === "number" ? val.toFixed(3) : String(val)}
                  </p>
                </div>
              ))}
          </div>
        </div>
      )}

      {skillGapData.length > 0 && (
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60">
          <h3 className="text-sm font-semibold text-white mb-4">Skill-Gap &amp; Hiring Radar (Required vs Available)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skillGapData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="skill" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                <Tooltip cursor={{ fill: "rgba(99, 102, 241, 0.12)" }} contentStyle={tooltipStyle} />
                <Legend />
                <Bar dataKey="required" name="Required by Tasks" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="available" name="Available in Team" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <AppShell title="Analytics" subtitle="Interactive charts, employee utilization, and ML model evaluation">
      {(session) => <AnalyticsContent session={session} />}
    </AppShell>
  );
}
