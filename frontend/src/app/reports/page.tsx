"use client";

import { useEffect, useState } from "react";

import AppShell from "@/components/AppShell";
import { API_BASE, apiFetch, type Identity } from "@/lib/api";

type ReportData = {
  period: string;
  summary: Record<string, number | null>;
};

function ReportsContent({ session }: { session: Identity }) {
  const [period, setPeriod] = useState<"Weekly" | "Monthly" | "Quarterly">("Weekly");
  const [report, setReport] = useState<ReportData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    apiFetch<ReportData>(`/api/v1/reports/${period}`, session.access_token)
      .then(setReport)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load report"));
  }, [period, session.access_token]);

  async function handleDownloadCsv() {
    setError("");
    try {
      const response = await fetch(`${API_BASE}/api/v1/reports/${period}/csv`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!response.ok) throw new Error("Failed to download CSV");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${period.toLowerCase()}-report.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download CSV");
    }
  }

  return (
    <div className="space-y-6">
      {error && <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex gap-2">
          {(["Weekly", "Monthly", "Quarterly"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                period === p ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => window.print()}
            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
          >
            Print / Save PDF
          </button>
          <button
            onClick={handleDownloadCsv}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
          >
            Download CSV
          </button>
        </div>
      </div>

      {report && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(report.summary).map(([key, val]) => (
            <div key={key} className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 transition-colors">
              <p className="text-xs text-slate-400">{key.replace(/_/g, " ")}</p>
              <p className="text-xl font-bold text-white mt-1">{val ?? 0}</p>
              <div className="mt-3 h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.min(100, Math.max(6, Number(val ?? 0)))}%` }} /></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <AppShell title="Reports" subtitle="Weekly, monthly, and quarterly operational summaries">
      {(session) => <ReportsContent session={session} />}
    </AppShell>
  );
}
