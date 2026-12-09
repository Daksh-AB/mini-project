"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import AppShell from "@/components/AppShell";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

function TasksContent({ session }: { session: Identity }) {
  const [tasks, setTasks] = useState<RecordItem[]>([]);
  const [title, setTitle] = useState("");
  const [skills, setSkills] = useState("");
  const [hours, setHours] = useState("4");
  const [priority, setPriority] = useState("Medium");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSkills, setEditSkills] = useState("");
  const [editHours, setEditHours] = useState("4");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [nlQuery, setNlQuery] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  function handleQuickParse() {
    if (!nlQuery.trim()) return;
    const text = nlQuery.trim();
    const lower = text.toLowerCase();
    const hoursMatch = lower.match(/(\d+(?:\.\d+)?)\s*h/);
    if (hoursMatch) setHours(hoursMatch[1]);
    if (lower.includes("critical") || lower.includes("urgent")) setPriority("Critical");
    else if (lower.includes("high")) setPriority("High");
    else if (lower.includes("low")) setPriority("Low");
    else setPriority("Medium");

    const knownSkills = ["python", "react", "sql", "fastapi", "ml", "docker", "typescript", "node", "aws", "ui"];
    const found = knownSkills.filter((s) => lower.includes(s));
    if (found.length > 0) setSkills(found.join(", "));
    setTitle(text.replace(/(\d+(?:\.\d+)?)\s*h/i, "").trim());
    setNlQuery("");
  }

  async function loadTasks() {
    try {
      const data = await apiFetch<RecordItem[]>("/api/v1/tasks", session.access_token);
      setTasks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tasks");
    }
  }

  useEffect(() => {
    void loadTasks();
  }, [session.access_token]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/v1/tasks", session.access_token, {
        method: "POST",
        body: JSON.stringify({
          title,
          required_skills: skills,
          estimated_hours: Number(hours) || 1,
          priority,
        }),
      });
      setTitle("");
      setSkills("");
      setNotice("Task added.");
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add task");
    }
  }

  async function handleSaveEdit(id: number) {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/v1/tasks/${id}/details`, session.access_token, {
        method: "PUT",
        body: JSON.stringify({
          title: editTitle,
          required_skills: editSkills,
          estimated_hours: Number(editHours) || 1,
        }),
      });
      setEditingId(null);
      setNotice("Task updated.");
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update task");
    }
  }

  async function handleComplete(id: number) {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/v1/tasks/${id}/status`, session.access_token, {
        method: "PATCH",
        body: JSON.stringify({ status: "Completed" }),
      });
      setNotice("Task marked completed.");
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete task");
    }
  }

  async function handleDelete(id: number) {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/v1/tasks/${id}`, session.access_token, { method: "DELETE" });
      setNotice("Task deleted.");
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete task");
    }
  }

  const isManager = session.role === "manager";
  const visibleTasks = tasks.filter((task) => {
    const matchesSearch = `${task.title ?? ""} ${task.required_skills ?? ""}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (statusFilter === "All" || task.status === statusFilter);
  });

  function exportTasks() {
    const headers = ["task_id", "title", "required_skills", "priority", "estimated_hours", "status"];
    const csv = [headers.join(","), ...visibleTasks.map((task) => headers.map((key) => JSON.stringify(task[key] ?? "")).join(","))].join("\n");
    const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); link.download = "tasks.csv"; link.click(); URL.revokeObjectURL(link.href);
  }

  return (
    <div className="space-y-6">
      {notice && <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200">{notice}</div>}
      {error && <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>}

      {isManager && (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap gap-2 items-center">
            <input
              value={nlQuery}
              onChange={(e) => setNlQuery(e.target.value)}
              placeholder='Quick parse: e.g. "Urgent Python SQL migration 6h"'
              className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <button
              type="button"
              onClick={handleQuickParse}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-indigo-300 cursor-pointer"
            >
              Auto-Fill Task
            </button>
          </div>
          <form onSubmit={handleAdd} className="p-5 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} required className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Required Skills</label>
            <input value={skills} onChange={(e) => setSkills(e.target.value)} required className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Est. Hours</label>
            <input type="number" step="0.5" min="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Priority</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white">
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white cursor-pointer">
            Add Task
          </button>
        </form>
        </div>
      )}

      <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-x-auto">
        <div className="p-3 border-b border-slate-800 flex flex-wrap gap-2"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks or skills..." className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" /><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"><option>All</option><option>Pending</option><option>In Progress</option><option>Completed</option><option>Delayed</option></select><button type="button" onClick={exportTasks} className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-indigo-300 cursor-pointer">Export CSV</button></div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs text-slate-400">
            <tr>
              <th className="p-3">ID</th>
              <th className="p-3">Title</th>
              <th className="p-3">Skills</th>
              <th className="p-3">Priority</th>
              <th className="p-3">Hours</th>
              <th className="p-3">Status</th>
              {isManager && <th className="p-3">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {visibleTasks.map((task, idx) => {
              const id = Number(task.task_id ?? task.id);
              const isEditing = editingId === id;
              return (
                <tr key={id || idx} className="hover:bg-slate-800/40 transition-colors">
                  <td className="p-3 text-slate-400 font-mono text-xs">#{idx + 1} (ID: {id})</td>
                  <td className="p-3 font-medium text-white">
                    {isEditing ? (
                      <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-sm text-white" />
                    ) : (
                      String(task.title ?? "")
                    )}
                  </td>
                  <td className="p-3 text-slate-300">
                    {isEditing ? (
                      <input value={editSkills} onChange={(e) => setEditSkills(e.target.value)} className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-sm text-white" />
                    ) : (
                      String(task.required_skills ?? "")
                    )}
                  </td>
                  <td className="p-3 text-slate-300">{String(task.priority ?? "Medium")}</td>
                  <td className="p-3 text-slate-300">
                    {isEditing ? (
                      <input type="number" value={editHours} onChange={(e) => setEditHours(e.target.value)} className="w-20 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-sm text-white" />
                    ) : (
                      `${Number(task.estimated_hours ?? 0)}h`
                    )}
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-200">
                      {String(task.status ?? "Pending")}
                    </span>
                  </td>
                  {isManager && (
                    <td className="p-3 space-x-2 whitespace-nowrap">
                      {isEditing ? (
                        <>
                          <button onClick={() => handleSaveEdit(id)} className="text-xs text-emerald-400 hover:underline cursor-pointer">Save</button>
                          <button onClick={() => setEditingId(null)} className="text-xs text-slate-400 hover:underline cursor-pointer">Cancel</button>
                        </>
                      ) : (
                        <>
                          {task.status !== "Completed" && (
                            <button onClick={() => handleComplete(id)} className="text-xs text-emerald-400 hover:underline cursor-pointer">Complete</button>
                          )}
                          <button
                            onClick={() => {
                              setEditingId(id);
                              setEditTitle(String(task.title ?? ""));
                              setEditSkills(String(task.required_skills ?? ""));
                              setEditHours(String(task.estimated_hours ?? "1"));
                            }}
                            className="text-xs text-indigo-400 hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                          <button onClick={() => { if (window.confirm(`Delete ${String(task.title)}? This cannot be undone.`)) void handleDelete(id); }} className="text-xs text-red-400 hover:underline cursor-pointer">Delete</button>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
            {visibleTasks.length === 0 && <tr><td colSpan={isManager ? 7 : 6} className="p-8 text-center text-sm text-slate-500">No tasks match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function TasksPage() {
  return (
    <AppShell title="Tasks" subtitle="Create, edit, complete, and manage tasks">
      {(session) => <TasksContent session={session} />}
    </AppShell>
  );
}
