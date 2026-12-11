"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import AppShell from "@/components/AppShell";
import AvailabilityBadge from "@/components/AvailabilityBadge";
import { apiFetch, type Identity, type RecordItem } from "@/lib/api";

function EmployeesContent({ session }: { session: Identity }) {
  const [employees, setEmployees] = useState<RecordItem[]>([]);
  const [name, setName] = useState("");
  const [skills, setSkills] = useState("");
  const [email, setEmail] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [maxCapacity, setMaxCapacity] = useState("40");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editSkills, setEditSkills] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRegistration, setEditRegistration] = useState("");
  const [editPhotoFile, setEditPhotoFile] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  async function loadEmployees() {
    try {
      const data = await apiFetch<RecordItem[]>("/api/v1/employees", session.access_token);
      setEmployees(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load employees");
    }
  }

  useEffect(() => {
    void loadEmployees();
  }, [session.access_token]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      const created = await apiFetch<RecordItem>("/api/v1/employees", session.access_token, {
        method: "POST",
        body: JSON.stringify({
          name,
          skills,
          email,
          registration_number: registrationNumber,
          max_capacity: Number(maxCapacity) || 40,
        }),
      });
      if (photoFile && created.employee_id) {
        const reader = new FileReader();
        reader.onload = async () => {
          await apiFetch(`/api/v1/employees/${created.employee_id}/image`, session.access_token, { method: "PATCH", body: JSON.stringify({ image_url: String(reader.result) }) });
          await loadEmployees();
        };
        reader.readAsDataURL(photoFile);
      }
      setName("");
      setSkills("");
      setEmail("");
      setRegistrationNumber("");
      setPhotoFile(null);
      setNotice("Employee added.");
      await loadEmployees();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add employee");
    }
  }

  async function handleSaveEdit(id: number) {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/v1/employees/${id}/details`, session.access_token, {
        method: "PUT",
        body: JSON.stringify({ name: editName, skills: editSkills, email: editEmail, registration_number: editRegistration }),
      });
      if (editPhotoFile) {
        const reader = new FileReader();
        reader.onload = async () => { await apiFetch(`/api/v1/employees/${id}/image`, session.access_token, { method: "PATCH", body: JSON.stringify({ image_url: String(reader.result) }) }); await loadEmployees(); };
        reader.readAsDataURL(editPhotoFile);
      }
      setEditingId(null);
      setNotice("Employee updated.");
      await loadEmployees();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update employee");
    }
  }

  async function handleDelete(id: number) {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/v1/employees/${id}`, session.access_token, { method: "DELETE" });
      setNotice("Employee deleted.");
      await loadEmployees();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete employee");
    }
  }

  const isManager = session.role === "manager";
  const visibleEmployees = employees.filter((employee) => `${employee.name ?? ""} ${employee.skills ?? ""}`.toLowerCase().includes(search.toLowerCase()));

  function exportEmployees() {
    const headers = ["employee_id", "registration_number", "name", "email", "team_name", "skills", "availability", "current_workload", "max_capacity"];
    const csv = [headers.join(","), ...visibleEmployees.map((employee) => headers.map((key) => JSON.stringify(employee[key] ?? "")).join(","))].join("\n");
    const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); link.download = "employees.csv"; link.click(); URL.revokeObjectURL(link.href);
  }

  return (
    <div className="space-y-6">
      {notice && <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200">{notice}</div>}
      {error && <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>}

      {isManager && (
        <form onSubmit={handleAdd} className="p-5 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Skills (comma-separated)</label>
            <input value={skills} onChange={(e) => setSkills(e.target.value)} required className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Registration no.</label>
            <input value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} placeholder="e.g. 1MV24IS038" className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Max Capacity (hrs)</label>
            <input type="number" value={maxCapacity} onChange={(e) => setMaxCapacity(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Profile photo</label>
            <input type="file" accept="image/*" onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-400 file:mr-2 file:rounded file:border-0 file:bg-slate-800 file:px-2 file:py-1 file:text-xs file:text-white" />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white cursor-pointer">
            Add Employee
          </button>
        </form>
      )}

      <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-x-auto">
        <div className="p-3 border-b border-slate-800 flex flex-wrap gap-2"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employees or skills..." className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white" /><button type="button" onClick={exportEmployees} className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-indigo-300 cursor-pointer">Export CSV</button></div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs text-slate-400">
            <tr>
              <th className="p-3">ID</th>
              <th className="p-3">Name</th>
              <th className="p-3">Team</th>
              <th className="p-3">Email</th>
              <th className="p-3">Skills</th>
              <th className="p-3">Availability</th>
              <th className="p-3">Workload</th>
              {isManager && <th className="p-3">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {visibleEmployees.map((emp, idx) => {
              const id = Number(emp.employee_id ?? emp.id);
              const isEditing = editingId === id;
              return (
                <tr key={id || idx} className="hover:bg-slate-800/40 transition-colors">
                  <td className="p-3 text-slate-400 font-mono text-xs">#{idx + 1} (ID: {id})</td>
                  <td className="p-3 font-medium text-white">
                    <div className="flex items-center gap-2">
                    {emp.profile_image_url ? <img src={String(emp.profile_image_url)} alt="" className="h-8 w-8 rounded-full object-cover border border-slate-700" /> : <div className="h-8 w-8 rounded-full bg-indigo-900/60 grid place-items-center text-xs text-indigo-200">{String(emp.name ?? "?").slice(0, 1).toUpperCase()}</div>}
                    {isEditing ? (
                      <div className="space-y-1"><input value={editName} onChange={(e) => setEditName(e.target.value)} className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-sm text-white" /><input value={editRegistration} onChange={(e) => setEditRegistration(e.target.value)} placeholder="Registration no." className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-white" /></div>
                    ) : (
                      <span><span className="inline-flex items-center gap-2">{String(emp.name ?? "")} <AvailabilityBadge employee={emp} compact /></span><span className="block text-[10px] text-indigo-300 font-mono">{String(emp.registration_number ?? `REG-${id}`)}</span></span>
                    )}
                    </div>
                    {isEditing && <input type="file" accept="image/*" onChange={(e) => setEditPhotoFile(e.target.files?.[0] ?? null)} className="mt-1 w-40 text-[10px] text-slate-500" />}
                  </td>
                  <td className="p-3 text-slate-300">{String(emp.team_name ?? "Unassigned")}</td>
                  <td className="p-3 text-slate-400 text-xs">{isEditing ? <input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-white" /> : String(emp.email ?? "-")}</td>
                  <td className="p-3 text-slate-300">
                    {isEditing ? (
                      <input value={editSkills} onChange={(e) => setEditSkills(e.target.value)} className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-sm text-white" />
                    ) : (
                      String(emp.skills ?? "")
                    )}
                  </td>
                  <td className="p-3"><AvailabilityBadge employee={emp} /></td>
                  <td className="p-3 text-slate-300">
                    {Number(emp.current_workload ?? 0)} / {Number(emp.max_capacity ?? 40)} hrs
                  </td>
                  {isManager && (
                    <td className="p-3 space-x-2">
                      {isEditing ? (
                        <>
                          <button onClick={() => handleSaveEdit(id)} className="text-xs text-emerald-400 hover:underline cursor-pointer">Save</button>
                          <button onClick={() => setEditingId(null)} className="text-xs text-slate-400 hover:underline cursor-pointer">Cancel</button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              setEditingId(id);
                              setEditName(String(emp.name ?? ""));
                              setEditSkills(String(emp.skills ?? ""));
                              setEditEmail(String(emp.email ?? ""));
                              setEditRegistration(String(emp.registration_number ?? `REG-${id}`));
                              setEditPhotoFile(null);
                            }}
                            className="text-xs text-indigo-400 hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                          <button onClick={() => { if (window.confirm(`Delete ${String(emp.name)}? This cannot be undone.`)) void handleDelete(id); }} className="text-xs text-red-400 hover:underline cursor-pointer">
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
            {visibleEmployees.length === 0 && <tr><td colSpan={isManager ? 8 : 7} className="p-8 text-center text-sm text-slate-500">No employees match this search.</td></tr>}
          </tbody>
        </table>
      </div>
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3"><div><h3 className="text-sm font-semibold text-white">Capacity board</h3><p className="text-xs text-slate-500 mt-1">A quick operational view of who can safely receive more work.</p></div><span className="text-[10px] text-slate-500">Hover a flag for remaining hours</span></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {visibleEmployees.map((emp) => {
            const current = Number(emp.current_workload ?? 0);
            const capacity = Number(emp.max_capacity ?? 40) || 40;
            const pct = Math.min(120, Math.round((current / capacity) * 100));
            const bar = pct >= 100 ? "bg-red-500" : pct >= 85 ? "bg-amber-500" : "bg-emerald-500";
            return <div key={`card-${String(emp.employee_id ?? emp.id)}`} className="rounded-xl bg-slate-900 border border-slate-800 p-4 hover:border-indigo-500/50 transition-colors">
              <div className="flex items-start justify-between gap-2"><div><p className="text-sm font-semibold text-white">{String(emp.name ?? "Unnamed")}</p><p className="text-[11px] text-slate-500">Employee #{String(emp.employee_id ?? emp.id)}</p></div><AvailabilityBadge employee={emp} compact /></div>
              <div className="mt-4 flex items-end justify-between text-xs"><span className="text-slate-400">Utilization</span><span className="font-semibold text-slate-200">{pct}%</span></div>
              <div className="mt-1.5 h-2 rounded-full bg-slate-800 overflow-hidden"><div className={`h-full rounded-full ${bar} transition-all`} style={{ width: `${Math.min(100, pct)}%` }} /></div>
              <div className="mt-2 flex justify-between text-[11px] text-slate-500"><span>{current.toFixed(1)}h assigned</span><span>{Math.max(0, capacity - current).toFixed(1)}h free</span></div>
            </div>;
          })}
        </div>
      </section>
    </div>
  );
}

export default function EmployeesPage() {
  return (
    <AppShell title="Employees" subtitle="Manage team members, skills, and capacity">
      {(session) => <EmployeesContent session={session} />}
    </AppShell>
  );
}
