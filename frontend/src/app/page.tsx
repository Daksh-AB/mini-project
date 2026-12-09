"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";

type Identity = { username: string; role: string; must_change: boolean };
type RecordItem = Record<string, string | number | null>;
type Report = { period: string; summary: Record<string, number | null> };

const API_BASE = process.env.NODE_ENV === "production"
  ? "/backend"
  : (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000");

export default function Home() {
  const [username, setUsername] = useState("manager");
  const [password, setPassword] = useState("");
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [token, setToken] = useState("");
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [reportPeriod, setReportPeriod] = useState("Weekly");
  const [predictionCount, setPredictionCount] = useState(0);
  const [recommendations, setRecommendations] = useState<RecordItem[]>([]);
  const [affectedAssignments, setAffectedAssignments] = useState<RecordItem[]>([]);
  const [selectedAffectedId, setSelectedAffectedId] = useState("");
  const [replacementRecommendations, setReplacementRecommendations] = useState<RecordItem[]>([]);
  const [replacementEmployeeId, setReplacementEmployeeId] = useState("");
  const [reallocationReason, setReallocationReason] = useState("Capacity or availability change");
  const [employeeName, setEmployeeName] = useState("");
  const [employeeSkills, setEmployeeSkills] = useState("");
  const [editingEmployeeId, setEditingEmployeeId] = useState("");
  const [editEmployeeName, setEditEmployeeName] = useState("");
  const [editEmployeeSkills, setEditEmployeeSkills] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskSkills, setTaskSkills] = useState("");
  const [taskHours, setTaskHours] = useState("1");
  const [editingTaskId, setEditingTaskId] = useState("");
  const [editTaskTitle, setEditTaskTitle] = useState("");
  const [editTaskSkills, setEditTaskSkills] = useState("");
  const [editTaskHours, setEditTaskHours] = useState("1");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeView, setActiveView] = useState<"Overview" | "Analytics">("Overview");

  useEffect(() => {
    const saved = sessionStorage.getItem("task-app-session");
    if (!saved) return;
    try {
      const result = JSON.parse(saved) as Identity & { access_token: string };
      if (!result.access_token || !result.username || !result.role) return;
      setIdentity(result);
      setToken(result.access_token);
      void loadWorkspace(result.access_token).then((workspace) => loadOperations(result.access_token, workspace.tasks, reportPeriod, result.role)).catch(() => {
        sessionStorage.removeItem("task-app-session");
        setIdentity(null);
        setToken("");
        setError("Your session expired. Please sign in again.");
      });
    } catch {
      sessionStorage.removeItem("task-app-session");
    }
  }, []);

  async function loadWorkspace(token: string): Promise<{ tasks: RecordItem[] }> {
    const headers = { Authorization: `Bearer ${token}` };
    const [employeeResponse, taskResponse] = await Promise.all([
      fetch(`${API_BASE}/api/v1/employees`, { headers }),
      fetch(`${API_BASE}/api/v1/tasks`, { headers }),
    ]);
    if (employeeResponse.status === 401 || taskResponse.status === 401) {
      handleLogout();
      throw new Error("Your session expired. Please sign in again.");
    }
    if (!employeeResponse.ok || !taskResponse.ok) {
      throw new Error("The API could not load workspace data.");
    }
    const loadedEmployees = await employeeResponse.json();
    const loadedTasks = await taskResponse.json();
    setEmployees(loadedEmployees);
    setTasks(loadedTasks);
    return { tasks: loadedTasks };
  }

  async function loadOperations(token: string, loadedTasks: RecordItem[], period = reportPeriod, role = identity?.role) {
    const headers = { Authorization: `Bearer ${token}` };
    const [reportResponse, predictionResponse] = await Promise.all([
      fetch(`${API_BASE}/api/v1/reports/${period}`, { headers }),
      fetch(`${API_BASE}/api/v1/predictions/history`, { headers }),
    ]);
    if (reportResponse.ok) setReport(await reportResponse.json());
    if (predictionResponse.ok) setPredictionCount((await predictionResponse.json()).length);
    const taskId = loadedTasks.find((task) => task.status === "Pending")?.task_id ?? loadedTasks[0]?.task_id;
    if (taskId) {
      const recommendationResponse = await fetch(`${API_BASE}/api/v1/allocation/recommendations/${taskId}`, { headers });
      if (recommendationResponse.ok) setRecommendations(await recommendationResponse.json());
    }
    if (role === "manager") {
      const affectedResponse = await fetch(`${API_BASE}/api/v1/reallocation/affected`, { headers });
      if (affectedResponse.ok) {
        const loadedAffected = await affectedResponse.json();
        setAffectedAssignments(loadedAffected);
        if (!loadedAffected.some((item: RecordItem) => String(item.assignment_id) === selectedAffectedId)) {
          setSelectedAffectedId("");
          setReplacementRecommendations([]);
          setReplacementEmployeeId("");
        }
      }
    }
  }

  async function loadReplacementOptions(assignmentId: string) {
    setSelectedAffectedId(assignmentId);
    setReplacementRecommendations([]);
    setReplacementEmployeeId("");
    const affected = affectedAssignments.find((item) => String(item.assignment_id) === assignmentId);
    if (!affected) return;
    const response = await fetch(`${API_BASE}/api/v1/reallocation/recommendations/${affected.task_id}/${affected.employee_id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) setReplacementRecommendations(await response.json());
  }

  async function approveSelectedReallocation() {
    const affected = affectedAssignments.find((item) => String(item.assignment_id) === selectedAffectedId);
    if (!affected || !replacementEmployeeId) {
      setNotice("Choose an affected assignment and replacement employee first.");
      return;
    }
    try {
      await createRecord("/api/v1/reallocation/approve", {
        task_id: Number(affected.task_id),
        old_employee_id: Number(affected.employee_id),
        new_employee_id: Number(replacementEmployeeId),
        reason: reallocationReason,
      });
      setSelectedAffectedId("");
      setReplacementRecommendations([]);
      setReplacementEmployeeId("");
      setNotice("Task reallocated successfully.");
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Unable to approve reallocation.");
    }
  }

  async function assignTopRecommendation() {
    const taskId = tasks.find((task) => task.status === "Pending")?.task_id ?? tasks[0]?.task_id;
    const employeeId = recommendations[0]?.employee_id;
    if (!taskId || !employeeId) {
      setNotice("Create a compatible employee and pending task first.");
      return;
    }
    try {
      await createRecord("/api/v1/allocation/assign", { task_id: Number(taskId), employee_id: Number(employeeId) });
      setNotice("Task assigned to the top recommendation.");
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Unable to assign task.");
    }
  }

  async function completeTask(taskId: number) {
    try {
      const response = await fetch(`${API_BASE}/api/v1/tasks/${taskId}/status`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Completed" }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.detail ?? "Unable to complete task.");
      }
      const workspace = await loadWorkspace(token);
      await loadOperations(token, workspace.tasks);
      setNotice("Task marked as completed.");
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Unable to complete task.");
    }
  }

  function beginTaskEdit(task: RecordItem) {
    setEditingTaskId(String(task.task_id));
    setEditTaskTitle(String(task.title ?? ""));
    setEditTaskSkills(String(task.required_skills ?? ""));
    setEditTaskHours(String(task.estimated_hours ?? "1"));
  }

  async function saveTaskEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const existingTask = tasks.find((task) => String(task.task_id) === editingTaskId);
      const response = await fetch(`${API_BASE}/api/v1/tasks/${editingTaskId}/details`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ title: editTaskTitle, description: existingTask?.description ?? "", required_skills: editTaskSkills, priority: existingTask?.priority ?? "Medium", estimated_hours: Number(editTaskHours), task_complexity: Number(existingTask?.task_complexity ?? 3) }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.detail ?? "Unable to update task.");
      }
      const workspace = await loadWorkspace(token);
      await loadOperations(token, workspace.tasks);
      setEditingTaskId("");
      setNotice("Task updated.");
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Unable to update task.");
    }
  }

  function beginEmployeeEdit(employee: RecordItem) {
    setEditingEmployeeId(String(employee.employee_id));
    setEditEmployeeName(String(employee.name ?? ""));
    setEditEmployeeSkills(String(employee.skills ?? ""));
  }

  async function saveEmployeeEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const existingEmployee = employees.find((employee) => String(employee.employee_id) === editingEmployeeId);
      const response = await fetch(`${API_BASE}/api/v1/employees/${editingEmployeeId}/details`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name: editEmployeeName, skills: editEmployeeSkills, availability: existingEmployee?.availability ?? "Available", max_capacity: Number(existingEmployee?.max_capacity ?? 40), current_workload: Number(existingEmployee?.current_workload ?? 0), experience_years: Number(existingEmployee?.experience_years ?? 0), historical_performance: Number(existingEmployee?.historical_performance ?? 1) }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.detail ?? "Unable to update employee.");
      }
      const workspace = await loadWorkspace(token);
      await loadOperations(token, workspace.tasks);
      setEditingEmployeeId("");
      setNotice("Employee updated.");
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Unable to update employee.");
    }
  }

  async function deleteRecord(path: string, label: string) {
    try {
      const response = await fetch(`${API_BASE}${path}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.detail ?? `Unable to delete ${label}.`);
      }
      const workspace = await loadWorkspace(token);
      await loadOperations(token, workspace.tasks);
      setNotice(`${label} deleted.`);
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : `Unable to delete ${label}.`);
    }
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
      sessionStorage.setItem("task-app-session", JSON.stringify(result));
      setIdentity(result);
      setToken(result.access_token);
      const workspace = await loadWorkspace(result.access_token);
      await loadOperations(result.access_token, workspace.tasks, reportPeriod, result.role);
    } catch (caught) {
      if (caught instanceof TypeError) {
        setError(`Unable to reach the API at ${API_BASE}. Check that the latest deployment is active.`);
      } else {
        setError(caught instanceof Error ? caught.message : "Unable to sign in.");
      }
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem("task-app-session");
    setIdentity(null);
    setToken("");
    setEmployees([]);
    setTasks([]);
    setReport(null);
    setRecommendations([]);
    setAffectedAssignments([]);
    setReplacementRecommendations([]);
    setNotice("You have been signed out.");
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
    const workspace = await loadWorkspace(token);
    await loadOperations(token, workspace.tasks);
    setNotice("Saved successfully.");
  }

  async function changeReportPeriod(period: string) {
    setReportPeriod(period);
    const response = await fetch(`${API_BASE}/api/v1/reports/${period}`, { headers: { Authorization: `Bearer ${token}` } });
    if (response.ok) setReport(await response.json());
  }

  async function downloadReport() {
    const response = await fetch(`${API_BASE}/api/v1/reports/${reportPeriod}/csv`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) {
      setNotice("Unable to download the report.");
      return;
    }
    const blob = await response.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${reportPeriod.toLowerCase()}-report.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    setNotice("Report downloaded.");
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
          <div className="flex items-center gap-3 text-sm text-[#617684]"><span>Signed in as {identity.username} · {identity.role}</span><button className="rounded-lg border border-[#d9d5cc] bg-white px-3 py-2 font-semibold hover:bg-[#f1eee8]" type="button" onClick={handleLogout}>Sign out</button></div>
        </header>
        <nav className="mt-6 flex flex-wrap gap-2 rounded-2xl bg-white p-2 shadow-sm" aria-label="Workspace views">
          {(["Overview", "Analytics"] as const).map((view) => <button key={view} type="button" onClick={() => setActiveView(view)} className={`rounded-xl px-4 py-2 text-sm font-bold ${activeView === view ? "bg-[#0f766e] text-white" : "text-[#617684] hover:bg-[#f7f5f0]"}`}>{view}</button>)}
        </nav>
        {activeView === "Analytics" && <AnalyticsPanel employees={employees} tasks={tasks} report={report} predictionCount={predictionCount} />}
        <section className="mt-8 grid gap-4 md:grid-cols-3">
          <Metric label="Employees" value={employees.length} />
          <Metric label="Tasks" value={tasks.length} />
          <Metric label="API status" value="Connected" />
        </section>
        <section className="mt-8 grid gap-6 lg:grid-cols-2">
          <DataCard title="Team" items={employees} primaryKey="name" secondaryKey="availability" empty="No employees yet." />
          <DataCard title="Tasks" items={tasks} primaryKey="title" secondaryKey="status" empty="No tasks yet." />
        </section>
        {identity.role === "manager" && <DeleteActions employees={employees} tasks={tasks} onDelete={deleteRecord} />}
        {identity.role === "manager" && <EmployeeActions employees={employees} editingId={editingEmployeeId} name={editEmployeeName} skills={editEmployeeSkills} onEdit={beginEmployeeEdit} onNameChange={setEditEmployeeName} onSkillsChange={setEditEmployeeSkills} onSave={saveEmployeeEdit} onCancel={() => setEditingEmployeeId("")} />}
        {identity.role === "manager" && <TaskActions tasks={tasks} onComplete={completeTask} onEdit={beginTaskEdit} editingTaskId={editingTaskId} editTitle={editTaskTitle} editSkills={editTaskSkills} editHours={editTaskHours} onTitleChange={setEditTaskTitle} onSkillsChange={setEditTaskSkills} onHoursChange={setEditTaskHours} onSaveEdit={saveTaskEdit} onCancelEdit={() => setEditingTaskId("")} />}
        {identity.role === "manager" && <section className="mt-8 grid gap-6 lg:grid-cols-2">
          <CreateCard title="Add employee" onSubmit={handleEmployeeSubmit} fields={<><input required className="rounded-xl border border-[#d9d5cc] p-3" placeholder="Name" value={employeeName} onChange={(event) => setEmployeeName(event.target.value)} /><input required className="rounded-xl border border-[#d9d5cc] p-3" placeholder="Skills, comma separated" value={employeeSkills} onChange={(event) => setEmployeeSkills(event.target.value)} /></>} />
          <CreateCard title="Add task" onSubmit={handleTaskSubmit} fields={<><input required className="rounded-xl border border-[#d9d5cc] p-3" placeholder="Task title" value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} /><input required className="rounded-xl border border-[#d9d5cc] p-3" placeholder="Required skills" value={taskSkills} onChange={(event) => setTaskSkills(event.target.value)} /><input required min="0.1" step="0.1" type="number" className="rounded-xl border border-[#d9d5cc] p-3" placeholder="Estimated hours" value={taskHours} onChange={(event) => setTaskHours(event.target.value)} /></>} />
        </section>}
        <section className="mt-8 grid gap-6 lg:grid-cols-3">
          <ReportCard report={report} period={reportPeriod} onPeriodChange={changeReportPeriod} onDownload={downloadReport} predictionCount={predictionCount} />
          <DataCard title="Top recommendation" items={recommendations.slice(0, 1)} primaryKey="name" secondaryKey="total_score" empty="Create a task to see recommendations." />
          <Metric label="Prediction history" value={predictionCount} />
        </section>
        {identity.role === "manager" && <section className="mt-8 grid gap-6 lg:grid-cols-2">
          <ActionCard title="Allocation action" description="Assign the first pending task to its highest-scoring eligible employee." actionLabel="Assign top recommendation" onAction={assignTopRecommendation} disabled={recommendations.length === 0} />
          <ReallocationCard assignments={affectedAssignments} selectedId={selectedAffectedId} recommendations={replacementRecommendations} selectedEmployeeId={replacementEmployeeId} reason={reallocationReason} onSelectAssignment={loadReplacementOptions} onSelectEmployee={setReplacementEmployeeId} onReasonChange={setReallocationReason} onApprove={approveSelectedReallocation} />
        </section>}
        {notice && <p className="mt-5 rounded-xl bg-white p-4 text-sm text-[#0f766e]">{notice}</p>}
      </div>
    </main>
  );
}

function CreateCard({ title, fields, onSubmit }: { title: string; fields: ReactNode; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <form className="rounded-2xl bg-white p-6 shadow-sm" onSubmit={onSubmit}><h2 className="text-xl font-bold">{title}</h2><div className="mt-4 grid gap-3">{fields}<button className="rounded-xl bg-[#0f766e] p-3 font-bold text-white hover:bg-[#0b625c]" type="submit">Save</button></div></form>;
}

function TaskActions({ tasks, onComplete, onEdit, editingTaskId, editTitle, editSkills, editHours, onTitleChange, onSkillsChange, onHoursChange, onSaveEdit, onCancelEdit }: { tasks: RecordItem[]; onComplete: (taskId: number) => void; onEdit: (task: RecordItem) => void; editingTaskId: string; editTitle: string; editSkills: string; editHours: string; onTitleChange: (value: string) => void; onSkillsChange: (value: string) => void; onHoursChange: (value: string) => void; onSaveEdit: (event: FormEvent<HTMLFormElement>) => void; onCancelEdit: () => void }) {
  const openTasks = tasks.filter((task) => task.status !== "Completed");
  return <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm"><h2 className="text-xl font-bold">Task actions</h2>{openTasks.length === 0 ? <p className="mt-3 text-[#617684]">No open tasks.</p> : <div className="mt-4 grid gap-3">{openTasks.slice(0, 8).map((task) => <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f7f5f0] p-3" key={String(task.task_id)}><div><p className="font-semibold">{String(task.title ?? "Untitled task")}</p><p className="text-sm text-[#617684]">{String(task.status ?? "Pending")}</p></div><div className="flex gap-2"><button className="rounded-lg border border-[#0f766e] px-3 py-2 text-sm font-bold text-[#0f766e]" type="button" onClick={() => onEdit(task)}>Edit</button><button className="rounded-lg bg-[#0f766e] px-3 py-2 text-sm font-bold text-white hover:bg-[#0b625c]" type="button" onClick={() => onComplete(Number(task.task_id))}>Mark completed</button></div></div>)}</div>}{editingTaskId && <form className="mt-5 grid gap-3 rounded-xl border border-[#d9d5cc] p-4" onSubmit={onSaveEdit}><h3 className="font-bold">Edit task</h3><input required className="rounded-xl border border-[#d9d5cc] p-3" value={editTitle} onChange={(event) => onTitleChange(event.target.value)} placeholder="Task title" /><input required className="rounded-xl border border-[#d9d5cc] p-3" value={editSkills} onChange={(event) => onSkillsChange(event.target.value)} placeholder="Required skills" /><input required min="0.1" step="0.1" type="number" className="rounded-xl border border-[#d9d5cc] p-3" value={editHours} onChange={(event) => onHoursChange(event.target.value)} placeholder="Estimated hours" /><div className="flex gap-2"><button className="rounded-lg bg-[#0f766e] px-3 py-2 font-bold text-white" type="submit">Save changes</button><button className="rounded-lg border border-[#d9d5cc] px-3 py-2 font-bold" type="button" onClick={onCancelEdit}>Cancel</button></div></form>}</section>;
}

function DeleteActions({ employees, tasks, onDelete }: { employees: RecordItem[]; tasks: RecordItem[]; onDelete: (path: string, label: string) => void }) {
  return <section className="mt-8 rounded-2xl border border-red-100 bg-white p-6 shadow-sm"><h2 className="text-xl font-bold">Delete records</h2><p className="mt-2 text-sm text-[#617684]">Deletion is blocked when a record still has related assignments.</p><div className="mt-4 grid gap-3 md:grid-cols-2">{employees.slice(0, 8).map((employee) => <button className="flex items-center justify-between rounded-xl border border-red-100 p-3 text-left hover:bg-red-50" type="button" key={`employee-${String(employee.employee_id)}`} onClick={() => { if (window.confirm(`Delete ${String(employee.name)}?`)) onDelete(`/api/v1/employees/${String(employee.employee_id)}`, "Employee"); }}><span>{String(employee.name)}</span><span className="text-sm font-semibold text-red-700">Delete</span></button>)}{tasks.slice(0, 8).map((task) => <button className="flex items-center justify-between rounded-xl border border-red-100 p-3 text-left hover:bg-red-50" type="button" key={`task-${String(task.task_id)}`} onClick={() => { if (window.confirm(`Delete ${String(task.title)}?`)) onDelete(`/api/v1/tasks/${String(task.task_id)}`, "Task"); }}><span>{String(task.title)}</span><span className="text-sm font-semibold text-red-700">Delete</span></button>)}</div></section>;
}

function EmployeeActions({ employees, editingId, name, skills, onEdit, onNameChange, onSkillsChange, onSave, onCancel }: { employees: RecordItem[]; editingId: string; name: string; skills: string; onEdit: (employee: RecordItem) => void; onNameChange: (value: string) => void; onSkillsChange: (value: string) => void; onSave: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) {
  return <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm"><h2 className="text-xl font-bold">Employee actions</h2><div className="mt-4 grid gap-3">{employees.slice(0, 8).map((employee) => <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f7f5f0] p-3" key={String(employee.employee_id)}><div><p className="font-semibold">{String(employee.name)}</p><p className="text-sm text-[#617684]">{String(employee.skills)}</p></div><button className="rounded-lg border border-[#0f766e] px-3 py-2 text-sm font-bold text-[#0f766e]" type="button" onClick={() => onEdit(employee)}>Edit</button></div>)}</div>{editingId && <form className="mt-5 grid gap-3 rounded-xl border border-[#d9d5cc] p-4" onSubmit={onSave}><h3 className="font-bold">Edit employee</h3><input required className="rounded-xl border border-[#d9d5cc] p-3" value={name} onChange={(event) => onNameChange(event.target.value)} placeholder="Name" /><input required className="rounded-xl border border-[#d9d5cc] p-3" value={skills} onChange={(event) => onSkillsChange(event.target.value)} placeholder="Skills, comma separated" /><div className="flex gap-2"><button className="rounded-lg bg-[#0f766e] px-3 py-2 font-bold text-white" type="submit">Save changes</button><button className="rounded-lg border border-[#d9d5cc] px-3 py-2 font-bold" type="button" onClick={onCancel}>Cancel</button></div></form>}</section>;
}

function ActionCard({ title, description, actionLabel, onAction, disabled }: { title: string; description: string; actionLabel: string; onAction: () => void; disabled: boolean }) {
  return <div className="rounded-2xl bg-white p-6 shadow-sm"><h2 className="text-xl font-bold">{title}</h2><p className="mt-2 text-sm text-[#617684]">{description}</p><button className="mt-5 rounded-xl bg-[#e4572e] px-4 py-3 font-bold text-white hover:bg-[#c74722] disabled:cursor-not-allowed disabled:opacity-50" type="button" onClick={onAction} disabled={disabled}>{actionLabel}</button></div>;
}

function ReallocationCard({ assignments, selectedId, recommendations, selectedEmployeeId, reason, onSelectAssignment, onSelectEmployee, onReasonChange, onApprove }: { assignments: RecordItem[]; selectedId: string; recommendations: RecordItem[]; selectedEmployeeId: string; reason: string; onSelectAssignment: (id: string) => void; onSelectEmployee: (id: string) => void; onReasonChange: (reason: string) => void; onApprove: () => void }) {
  return <div className="rounded-2xl bg-white p-6 shadow-sm"><h2 className="text-xl font-bold">Reallocate an assignment</h2>{assignments.length === 0 ? <p className="mt-3 text-[#617684]">No active assignments need reallocation.</p> : <div className="mt-4 grid gap-3"><label className="text-sm font-semibold">Affected assignment<select className="mt-2 w-full rounded-xl border border-[#d9d5cc] p-3" value={selectedId} onChange={(event) => onSelectAssignment(event.target.value)}><option value="">Choose an assignment</option>{assignments.map((item) => <option key={String(item.assignment_id)} value={String(item.assignment_id)}>{String(item.task_title)} · {String(item.employee_name)}</option>)}</select></label><label className="text-sm font-semibold">Replacement employee<select className="mt-2 w-full rounded-xl border border-[#d9d5cc] p-3" value={selectedEmployeeId} onChange={(event) => onSelectEmployee(event.target.value)} disabled={recommendations.length === 0}><option value="">Choose a recommendation</option>{recommendations.map((item) => <option key={String(item.employee_id)} value={String(item.employee_id)}>{String(item.name)} · score {String(item.total_score)}</option>)}</select></label><input className="rounded-xl border border-[#d9d5cc] p-3" value={reason} onChange={(event) => onReasonChange(event.target.value)} placeholder="Reason" /><button className="rounded-xl bg-[#e4572e] p-3 font-bold text-white hover:bg-[#c74722] disabled:opacity-50" type="button" onClick={onApprove} disabled={!selectedEmployeeId}>Approve reallocation</button></div>}</div>;
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-2xl bg-white p-5 shadow-sm"><p className="text-sm text-[#617684]">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p></div>;
}

function AnalyticsPanel({ employees, tasks, report, predictionCount }: { employees: RecordItem[]; tasks: RecordItem[]; report: Report | null; predictionCount: number }) {
  const completed = tasks.filter((task) => task.status === "Completed").length;
  const inProgress = tasks.filter((task) => task.status === "In Progress").length;
  const pending = tasks.filter((task) => task.status === "Pending").length;
  const completion = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const utilization = employees.length ? Math.round(employees.reduce((total, employee) => total + (Number(employee.current_workload ?? 0) / Math.max(Number(employee.max_capacity ?? 40), 1)) * 100, 0) / employees.length) : 0;
  return <section className="mt-8 rounded-3xl bg-[#0b1f2e] p-6 text-white shadow-xl"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-bold uppercase tracking-[0.2em] text-[#64d8cb]">Analytics & performance</p><h2 className="mt-2 text-3xl font-bold">A clearer view of operations.</h2><p className="mt-2 max-w-2xl text-[#b8d0d8]">Track completion, workload pressure, and recent operational activity without leaving the manager workspace.</p></div><div className="rounded-2xl bg-white/10 px-5 py-4 text-right"><p className="text-xs uppercase tracking-wider text-[#b8d0d8]">Predictions recorded</p><p className="mt-1 text-3xl font-bold">{predictionCount}</p></div></div><div className="mt-8 grid gap-4 md:grid-cols-3"><AnalyticsMetric label="Completion rate" value={`${completion}%`} detail={`${completed} completed · ${pending} pending`} /><AnalyticsMetric label="Active work" value={String(inProgress)} detail="Tasks currently in progress" /><AnalyticsMetric label="Avg. utilization" value={`${utilization}%`} detail={`${employees.length} employees measured`} /></div><div className="mt-8 grid gap-6 lg:grid-cols-2"><div><div className="flex justify-between text-sm"><span>Task completion</span><span>{completion}%</span></div><div className="mt-2 h-3 rounded-full bg-white/15"><div className="h-3 rounded-full bg-[#64d8cb]" style={{ width: `${completion}%` }} /></div></div><div><div className="flex justify-between text-sm"><span>Workload utilization</span><span>{utilization}%</span></div><div className="mt-2 h-3 rounded-full bg-white/15"><div className="h-3 rounded-full bg-[#e4572e]" style={{ width: `${Math.min(utilization, 100)}%` }} /></div></div></div>{report && <p className="mt-6 text-sm text-[#b8d0d8]">{report.period} report: {report.summary.assignments ?? 0} assignments, {report.summary.reallocations ?? 0} reallocations, and {report.summary.disturbances ?? 0} disturbances.</p>}</section>;
}

function AnalyticsMetric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="rounded-2xl bg-white/10 p-5"><p className="text-sm text-[#b8d0d8]">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p><p className="mt-1 text-xs text-[#b8d0d8]">{detail}</p></div>;
}

function ReportCard({ report, period, onPeriodChange, onDownload, predictionCount }: { report: Report | null; period: string; onPeriodChange: (period: string) => void; onDownload: () => void; predictionCount: number }) {
  const summary = report?.summary ?? {};
  return <div className="rounded-2xl bg-white p-6 shadow-sm"><div className="flex items-start justify-between gap-3"><div><p className="text-sm text-[#617684]">Operational report</p><h2 className="text-xl font-bold">{period} activity</h2></div><select className="rounded-lg border border-[#d9d5cc] p-2 text-sm" value={period} onChange={(event) => onPeriodChange(event.target.value)}><option>Weekly</option><option>Monthly</option><option>Quarterly</option></select></div><div className="mt-5 grid grid-cols-2 gap-3"><MiniMetric label="Assignments" value={summary.assignments ?? 0} /><MiniMetric label="Disturbances" value={summary.disturbances ?? 0} /><MiniMetric label="Reallocations" value={summary.reallocations ?? 0} /><MiniMetric label="Predictions" value={predictionCount} /></div><button className="mt-5 rounded-xl border border-[#0f766e] px-4 py-2 text-sm font-bold text-[#0f766e] hover:bg-[#ecfdf5]" type="button" onClick={onDownload}>Download CSV</button></div>;
}

function MiniMetric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl bg-[#f7f5f0] p-3"><p className="text-xs text-[#617684]">{label}</p><p className="mt-1 text-lg font-bold">{value}</p></div>;
}

function DataCard({ title, items, primaryKey, secondaryKey, empty }: { title: string; items: RecordItem[]; primaryKey: string; secondaryKey: string; empty: string }) {
  return <div className="rounded-2xl bg-white p-6 shadow-sm"><h2 className="text-xl font-bold">{title}</h2>{items.length === 0 ? <p className="mt-5 text-[#617684]">{empty}</p> : <div className="mt-4 space-y-3">{items.slice(0, 8).map((item, index) => <div className="flex items-center justify-between rounded-xl bg-[#f7f5f0] p-3" key={`${String(item[primaryKey])}-${index}`}><span className="font-semibold">{String(item[primaryKey] ?? "Unnamed")}</span><span className="text-sm text-[#617684]">{String(item[secondaryKey] ?? "—")}</span></div>)}</div>}</div>;
}

