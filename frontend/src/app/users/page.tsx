"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import AppShell from "@/components/AppShell";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

type AuditData = {
  assignments: RecordItem[];
  reallocations: RecordItem[];
};

function UsersContent({ session }: { session: Identity }) {
  const [users, setUsers] = useState<RecordItem[]>([]);
  const [audit, setAudit] = useState<AuditData | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"viewer" | "manager">("viewer");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [wipeConfirmation, setWipeConfirmation] = useState("");

  async function loadAll() {
    try {
      const [u, a] = await Promise.all([
        apiFetch<RecordItem[]>("/api/v1/users", session.access_token),
        apiFetch<AuditData>("/api/v1/audit", session.access_token),
      ]);
      setUsers(u);
      setAudit(a);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users & audit");
    }
  }

  useEffect(() => {
    void loadAll();
  }, [session.access_token]);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/v1/users", session.access_token, {
        method: "POST",
        body: JSON.stringify({ username, password, role }),
      });
      setUsername("");
      setPassword("");
      setNotice("User created.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user");
    }
  }

  async function handleDeleteUser(target: string) {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/v1/users/${encodeURIComponent(target)}`, session.access_token, {
        method: "DELETE",
      });
      setNotice(`User ${target} deleted.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete user");
    }
  }

  async function handleResetOperationalData() {
    setError("");
    setNotice("");
    if (wipeConfirmation !== "RESET_BOARD") {
      setError("Type RESET_BOARD exactly before clearing the board.");
      return;
    }
    try {
      const result = await apiFetch<{ deleted?: RecordItem }>("/api/v1/reset-operational-data", session.access_token, {
        method: "POST",
        body: JSON.stringify({ confirmation: wipeConfirmation }),
      });
      setWipeConfirmation("");
      setNotice(`Board cleared. Deleted: ${JSON.stringify(result.deleted ?? {})}`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear board");
    }
  }

  return (
    <div className="space-y-6">
      {notice && <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200">{notice}</div>}
      {error && <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>}

      <form onSubmit={handleCreateUser} className="p-5 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Username</label>
          <input value={username} onChange={(e) => setUsername(e.target.value)} required className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Password (min 6 chars)</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Role</label>
          <select value={role} onChange={(e) => setRole(e.target.value as "viewer" | "manager")} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white">
            <option value="viewer">Viewer</option>
            <option value="manager">Manager</option>
          </select>
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white cursor-pointer">
          Create User
        </button>
      </form>

      <section className="p-5 rounded-xl bg-red-950/20 border border-red-900/70 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-red-300">Clear operational board</h3>
          <p className="text-xs text-red-200/70 mt-1">Deletes employees, tasks, assignments, disturbances, predictions, reports and audit history. Your manager login and database schema stay intact.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input value={wipeConfirmation} onChange={(e) => setWipeConfirmation(e.target.value)} placeholder="Type RESET_BOARD" className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-red-900 text-sm text-white" />
          <button type="button" onClick={() => void handleResetOperationalData()} className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-sm font-semibold text-white cursor-pointer">Clear board</button>
        </div>
      </section>

      <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs text-slate-400">
            <tr>
              <th className="p-3">Username</th>
              <th className="p-3">Role</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {users.map((u) => {
              const uname = String(u.username);
              return (
                <tr key={uname}>
                  <td className="p-3 font-medium text-white">{uname}</td>
                  <td className="p-3 text-slate-300 uppercase text-xs">{String(u.role)}</td>
                  <td className="p-3">
                    {uname !== session.username && (
                      <button onClick={() => handleDeleteUser(uname)} className="text-xs text-red-400 hover:underline cursor-pointer">
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {audit && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <h3 className="text-sm font-semibold text-white mb-3">Recent Assignments ({audit.assignments.length})</h3>
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs text-slate-300">
              {audit.assignments.map((a) => (
                <div key={String(a.id)} className="p-2 rounded bg-slate-950 border border-slate-800">
                  Task #{String(a.task_id)} → Employee #{String(a.employee_id)} ({String(a.assigned_at ?? "")})
                </div>
              ))}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <h3 className="text-sm font-semibold text-white mb-3">Recent Reallocations ({audit.reallocations.length})</h3>
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs text-slate-300">
              {audit.reallocations.map((r) => (
                <div key={String(r.id)} className="p-2 rounded bg-slate-950 border border-slate-800">
                  Task #{String(r.task_id)}: #{String(r.old_employee_id)} → #{String(r.new_employee_id)} ({String(r.reason ?? "")})
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function UsersPage() {
  return (
    <AppShell title="Users & Audit" subtitle="Manager-only user administration and assignment audit logs">
      {(session) => <UsersContent session={session} />}
    </AppShell>
  );
}
