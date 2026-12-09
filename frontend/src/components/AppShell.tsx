"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { clearSession, getSavedSession, type Identity } from "@/lib/api";

type NavItem = {
  href: string;
  label: string;
  managerOnly?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/employees", label: "Employees" },
  { href: "/tasks", label: "Tasks" },
  { href: "/allocation", label: "Allocation" },
  { href: "/reallocation", label: "Reallocation", managerOnly: true },
  { href: "/disturbances", label: "Disturbances" },
  { href: "/predictions", label: "ML Predictions" },
  { href: "/reports", label: "Reports" },
  { href: "/analytics", label: "Analytics" },
  { href: "/users", label: "Users & Audit", managerOnly: true },
];

export default function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: (session: Identity) => ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<Identity | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const saved = getSavedSession();
    if (!saved) {
      router.replace("/");
      return;
    }
    setSession(saved);
    setChecked(true);
  }, [router]);

  function handleLogout() {
    clearSession();
    router.replace("/");
  }

  if (!checked || !session) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">
        <p className="text-sm text-slate-400">Loading workspace...</p>
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.managerOnly || session.role === "manager"
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-slate-900 border-b md:border-b-0 md:border-r border-slate-800 p-4 flex flex-col justify-between shrink-0">
        <div>
          <div className="mb-6">
            <h1 className="text-base font-bold tracking-tight text-white">
              Task Allocation
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Human-Aware Operations
            </p>
          </div>
          <nav className="flex md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0">
            {visibleNav.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? "bg-indigo-600 text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:block pt-4 border-t border-slate-800 mt-6">
          <div className="text-xs text-slate-400 mb-2">
            Signed in as{" "}
            <span className="text-slate-200 font-semibold">{session.username}</span>{" "}
            <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300 ml-1">
              {session.role}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-4 md:p-8 overflow-y-auto">
        <header className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-white">{title}</h2>
            {subtitle && (
              <p className="text-sm text-slate-400 mt-1">{subtitle}</p>
            )}
          </div>
          <button
            onClick={handleLogout}
            className="md:hidden px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-medium text-slate-200"
          >
            Sign out
          </button>
        </header>
        {children(session)}
      </main>
    </div>
  );
}
