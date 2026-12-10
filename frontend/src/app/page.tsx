"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, MouseEvent } from "react";

import { API_BASE, getSavedSession, saveSession, type Identity } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [apiReady, setApiReady] = useState<boolean | null>(null);
  const [cursor, setCursor] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (getSavedSession()) {
      router.replace("/dashboard");
      return;
    }
    fetch(`${API_BASE}/api/v1/health`)
      .then((res) => setApiReady(res.ok))
      .catch(() => setApiReady(false));
  }, [router]);

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setCursor({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    });
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.detail || "Invalid username or password");
      }
      const data = (await response.json()) as Identity;
      saveSession(data);
      setLoginSuccess(true);
      setTimeout(() => {
        router.replace("/dashboard");
      }, 650);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign in");
    } finally {
      setLoading(false);
    }
  }

  const lookingAway = passwordFocused && !showPassword;
  const eyeX = lookingAway ? -7 : cursor.x * 6;
  const eyeY = lookingAway ? -2 : cursor.y * 5;
  const skew = lookingAway ? -8 : cursor.x * 6;
  const lean = lookingAway ? -5 : cursor.x * 4;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className="min-h-screen bg-[#f3f4f6] text-slate-900 flex items-center justify-center p-4 overflow-hidden"
    >
      <div
        className={`w-full max-w-4xl rounded-3xl bg-white shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2 transition-all duration-500 ${
          loginSuccess ? "scale-105 opacity-0" : "scale-100 opacity-100"
        }`}
      >
        {/* Left: Cute Interactive Characters */}
        <div className="relative bg-[#f4f4f5] p-8 flex items-end justify-center min-h-[300px] md:min-h-[480px] overflow-hidden">
          <div
            className={`relative flex items-end justify-center select-none transition-transform duration-500 ${
              loginSuccess ? "-translate-y-10 scale-110" : ""
            }`}
          >
            {/* Purple tall character */}
            <div
              className="w-24 h-60 rounded-t-xl bg-[#6c5ce7] flex flex-col items-center pt-8 shadow-md transition-transform duration-200 ease-out origin-bottom"
              style={{ transform: `skewX(${skew * 0.6}deg) rotate(${lean * 0.6}deg)` }}
            >
              <div
                className="flex gap-3 transition-transform duration-200"
                style={{ transform: `translateX(${lookingAway ? -14 : cursor.x * 4}px)` }}
              >
                {[0, 1].map((i) => (
                  <div key={i} className="w-4 h-4 rounded-full bg-white flex items-center justify-center overflow-hidden">
                    <div
                      className="w-2 h-2 rounded-full bg-slate-950 transition-transform duration-100"
                      style={{ transform: `translate(${eyeX}px, ${eyeY}px)` }}
                    />
                  </div>
                ))}
              </div>
              <div
                className="w-3.5 h-1 rounded-full bg-slate-950/70 mt-3 transition-transform duration-200"
                style={{ transform: `translateX(${lookingAway ? -14 : cursor.x * 4}px)` }}
              />
            </div>

            {/* Black tall character */}
            <div
              className="w-20 h-44 rounded-t-xl bg-[#18181b] flex flex-col items-center pt-7 shadow-md -ml-4 z-10 transition-transform duration-200 ease-out origin-bottom"
              style={{ transform: `skewX(${skew * 0.8}deg) rotate(${lean * 0.7}deg)` }}
            >
              <div
                className="flex gap-2.5 transition-transform duration-200"
                style={{ transform: `translateX(${lookingAway ? -12 : cursor.x * 4}px)` }}
              >
                {[0, 1].map((i) => (
                  <div key={i} className="w-4 h-4 rounded-full bg-white flex items-center justify-center overflow-hidden">
                    <div
                      className="w-2 h-2 rounded-full bg-slate-950 transition-transform duration-100"
                      style={{ transform: `translate(${eyeX}px, ${eyeY}px)` }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Yellow rounded-top character */}
            <div
              className="w-20 h-32 rounded-t-full bg-[#facc15] flex flex-col items-center pt-8 shadow-md -ml-3 z-20 transition-transform duration-200 ease-out origin-bottom"
              style={{ transform: `skewX(${skew * 0.5}deg) rotate(${lean * 0.5}deg)` }}
            >
              <div
                className="flex gap-3 transition-transform duration-200"
                style={{ transform: `translateX(${lookingAway ? -10 : cursor.x * 5}px)` }}
              >
                <div className="w-2 h-2 rounded-full bg-slate-950" />
                <div className="w-2 h-2 rounded-full bg-slate-950" />
              </div>
              <div
                className="w-4 h-0.5 rounded-full bg-slate-950 mt-3 transition-transform duration-200"
                style={{ transform: `translateX(${lookingAway ? -10 : cursor.x * 5}px)` }}
              />
            </div>

            {/* Orange semicircle character in front */}
            <div
              className="absolute bottom-0 -left-8 w-40 h-20 rounded-t-full bg-[#f97316] flex flex-col items-center pt-6 shadow-lg z-30 transition-transform duration-200 ease-out origin-bottom"
              style={{ transform: `skewX(${skew * 0.4}deg)` }}
            >
              <div
                className="flex gap-5 transition-transform duration-200"
                style={{ transform: `translateX(${lookingAway ? -14 : cursor.x * 6}px)` }}
              >
                <div className="w-2 h-2 rounded-full bg-slate-950" />
                <div className="w-2 h-2 rounded-full bg-slate-950" />
              </div>
              <div
                className="w-4 h-2 rounded-b-full bg-slate-950 mt-1.5 transition-transform duration-200"
                style={{ transform: `translateX(${lookingAway ? -14 : cursor.x * 6}px)` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Clean Minimal Login Form */}
        <div className="p-8 md:p-12 flex flex-col justify-center bg-white">
          <div className="flex items-center justify-between gap-2 mb-6">
            <span className="text-xs font-semibold text-slate-500">Human-Aware Task Allocation</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                apiReady === true
                  ? "bg-emerald-100 text-emerald-700"
                  : apiReady === false
                    ? "bg-amber-100 text-amber-700"
                    : "bg-slate-100 text-slate-500"
              }`}
            >
              {apiReady === true ? "API Online" : apiReady === false ? "Waking API..." : "Connecting..."}
            </span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900">Welcome back!</h1>
          <p className="text-xs text-slate-500 mt-1">Please enter your details</p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                required
                className="w-full px-3 py-2 border-b border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-slate-900 bg-transparent"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                  placeholder="••••••••"
                  required
                  className="w-full px-3 py-2 pr-14 border-b border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-slate-900 bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || loginSuccess}
              className="w-full py-2.5 rounded-full bg-slate-950 hover:bg-slate-800 disabled:opacity-50 text-sm font-semibold text-white transition-all duration-200 cursor-pointer mt-2"
            >
              {loginSuccess ? "Launching..." : loading ? "Signing in..." : "Log in"}
            </button>
          </form>
        </div>
      </div>

      {loginSuccess && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 text-white">
          <p className="text-lg font-bold tracking-tight">Launching Command Center...</p>
          <div className="w-48 h-1 rounded-full bg-slate-800 mt-3 overflow-hidden">
            <div className="h-full bg-indigo-500 w-full animate-pulse" />
          </div>
        </div>
      )}
    </div>
  );
}
