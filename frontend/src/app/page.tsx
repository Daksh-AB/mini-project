"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";

type Identity = { username: string; role: string; must_change: boolean };
type RecordItem = Record<string, string | number | null>;

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

export default function Home() {
  const [username, setUsername] = useState("manager");
  const [password, setPassword] = useState("");
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [token, setToken] = useState("");
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [employeeName, setEmployeeName] = useState("");
  const [employeeSkills, setEmployeeSkills] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskSkills, setTaskSkills] = useState("");
  const [taskHours, setTaskHours] = useState("1");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadWorkspace(token: string) {
    const headers = { Authorization: `Bearer ${token}` };
    const [employeeResponse, taskResponse] = await Promise.all([
      fetch(`${API_BASE}/api/v1/employees`, { headers }),
      fetch(`${API_BASE}/api/v1/tasks`, { headers }),
    ]);
    if (!employeeResponse.ok || !taskResponse.ok) {
      throw new Error("The API could not load workspace data.");
    }
    setEmployees(await employeeResponse.json());
    setTasks(await taskResponse.json());
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) throw new Error("Incorrect username or password.");
      const result = await response.json();
      setIdentity(result);
      setToken(result.access_token);
      await loadWorkspace(result.access_token);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  async function createRecord(path: string, body: object) {
    setNotice("");
    const response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.detail ?? "The record could not be created.");
    }
    await loadWorkspace(token);
    setNotice("Saved successfully.");
  }

  async function handleEmployeeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await createRecord("/api/v1/employees", { name: employeeName, skills: employeeSkills });
      setEmployeeName("");
      setEmployeeSkills("");
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Unable to save employee.");
    }
  }

  async function handleTaskSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await createRecord("/api/v1/tasks", {
        title: taskTitle,
        description: "",
        required_skills: taskSkills,
        priority: "Medium",
        estimated_hours: Number(taskHours),
        task_complexity: 3,
      });
      setTaskTitle("");
      setTaskSkills("");
      setTaskHours("1");
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Unable to save task.");
    }
  }

  if (!identity) {
    return (
      <main className="min-h-screen bg-[#f7f5f0] px-6 py-16 text-[#0b1f2e]">
        <div className="mx-auto max-w-md rounded-3xl bg-white p-8 shadow-xl shadow-[#0b1f2e]/10">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.22em] text-[#0f766e]">Workforce operations</p>
          <h1 className="text-4xl font-bold tracking-tight">Welcome back.</h1>
          <p className="mt-3 text-[#617684]">Sign in to manage tasks, people, and allocation decisions.</p>
          <form className="mt-8 space-y-4" onSubmit={handleLogin}>
            <label className="block text-sm font-semibold">Username<input className="mt-2 w-full rounded-xl border border-[#d9d5cc] p-3" value={username} onChange={(event) => setUsername(event.target.value)} /></label>
            <label className="block text-sm font-semibold">Password<input className="mt-2 w-full rounded-xl border border-[#d9d5cc] p-3" type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button className="w-full rounded-xl bg-[#0f766e] p-3 font-bold text-white hover:bg-[#0b625c] disabled:opacity-50" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f5f0] px-6 py-10 text-[#0b1f2e]">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-sm font-bold uppercase tracking-[0.22em] text-[#e4572e]">Manager workspace</p><h1 className="mt-2 text-4xl font-bold">Plan. Allocate. Adapt.</h1></div>
          <p className="text-sm text-[#617684]">Signed in as {identity.username} · {identity.role}</p>
        </header>
        <section className="mt-8 grid gap-4 md:grid-cols-3">
          <Metric label="Employees" value={employees.length} />
          <Metric label="Tasks" value={tasks.length} />
          <Metric label="API status" value="Connected" />
        </section>
        <section className="mt-8 grid gap-6 lg:grid-cols-2">
          <DataCard title="Team" items={employees} primaryKey="name" secondaryKey="availability" empty="No employees yet." />
          <DataCard title="Tasks" items={tasks} primaryKey="title" secondaryKey="status" empty="No tasks yet." />
        </section>
        {identity.role === "manager" && <section className="mt-8 grid gap-6 lg:grid-cols-2">
          <CreateCard title="Add employee" onSubmit={handleEmployeeSubmit} fields={<><input required className="rounded-xl border border-[#d9d5cc] p-3" placeholder="Name" value={employeeName} onChange={(event) => setEmployeeName(event.target.value)} /><input required className="rounded-xl border border-[#d9d5cc] p-3" placeholder="Skills, comma separated" value={employeeSkills} onChange={(event) => setEmployeeSkills(event.target.value)} /></>} />
          <CreateCard title="Add task" onSubmit={handleTaskSubmit} fields={<><input required className="rounded-xl border border-[#d9d5cc] p-3" placeholder="Task title" value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} /><input required className="rounded-xl border border-[#d9d5cc] p-3" placeholder="Required skills" value={taskSkills} onChange={(event) => setTaskSkills(event.target.value)} /><input required min="0.1" step="0.1" type="number" className="rounded-xl border border-[#d9d5cc] p-3" placeholder="Estimated hours" value={taskHours} onChange={(event) => setTaskHours(event.target.value)} /></>} />
        </section>}
        {notice && <p className="mt-5 rounded-xl bg-white p-4 text-sm text-[#0f766e]">{notice}</p>}
      </div>
    </main>
  );
}

function CreateCard({ title, fields, onSubmit }: { title: string; fields: ReactNode; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <form className="rounded-2xl bg-white p-6 shadow-sm" onSubmit={onSubmit}><h2 className="text-xl font-bold">{title}</h2><div className="mt-4 grid gap-3">{fields}<button className="rounded-xl bg-[#0f766e] p-3 font-bold text-white hover:bg-[#0b625c]" type="submit">Save</button></div></form>;
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-2xl bg-white p-5 shadow-sm"><p className="text-sm text-[#617684]">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p></div>;
}

function DataCard({ title, items, primaryKey, secondaryKey, empty }: { title: string; items: RecordItem[]; primaryKey: string; secondaryKey: string; empty: string }) {
  return <div className="rounded-2xl bg-white p-6 shadow-sm"><h2 className="text-xl font-bold">{title}</h2>{items.length === 0 ? <p className="mt-5 text-[#617684]">{empty}</p> : <div className="mt-4 space-y-3">{items.slice(0, 8).map((item, index) => <div className="flex items-center justify-between rounded-xl bg-[#f7f5f0] p-3" key={`${String(item[primaryKey])}-${index}`}><span className="font-semibold">{String(item[primaryKey] ?? "Unnamed")}</span><span className="text-sm text-[#617684]">{String(item[secondaryKey] ?? "—")}</span></div>)}</div>}</div>;
}

