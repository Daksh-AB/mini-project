"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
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

function AnalyticsContent({ session }: { session: Identity }) {
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [disturbances, setDisturbances] = useState<RecordItem[]>([]);
  const [predictions, setPredictions] = useState<RecordItem[]>([]);
  const [modelEval, setModelEval] = useState<Record<string, unknown> | null>(null);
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

  const workloadData = employees.map((emp) => ({
    name: String(emp.name ?? emp.employee_id ?? ""),
    current: Number(emp.current_workload ?? 0),
    capacity: Number(emp.max_capacity ?? 40),
  }));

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
                <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", color: "#f8fafc" }} />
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
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", color: "#f8fafc" }} />
                <Legend />
                <Bar dataKey="current" name="Current Workload" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="capacity" name="Max Capacity" fill="#334155" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {modelEval && Boolean(modelEval.available) && (
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg shadow-slate-950/60">
          <h3 className="text-sm font-semibold text-white mb-3">ML Model Evaluation</h3>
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
