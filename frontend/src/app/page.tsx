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
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });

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
    setEyeOffset({
      x: Math.max(-6, Math.min(6, nx * 6)),
      y: Math.max(-5, Math.min(5, ny * 5)),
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
  const pupilX = lookingAway ? -7 : eyeOffset.x;
  const pupilY = lookingAway ? -4 : eyeOffset.y;
  const tiltDeg = lookingAway ? -6 : eyeOffset.x * 0.9;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 overflow-hidden"
    >
      <div
        className={`relative w-full max-w-4xl rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2 transition-all duration-500 ${
          loginSuccess ? "scale-105 opacity-0 blur-xs" : "scale-100 opacity-100"
        }`}
      >
        {/* Left: Cute Interactive Characters */}
        <div className="relative bg-slate-800/50 p-8 flex items-end justify-center min-h-[280px] md:min-h-[460px] overflow-hidden">
          <div
            className={`relative flex items-end justify-center gap-1 select-none transition-transform duration-300 ${
              loginSuccess ? "-translate-y-8 scale-110" : ""
            }`}
          >
            {/* Purple tall character */}
            <div
              className="w-24 h-56 rounded-t-2xl bg-indigo-500 flex flex-col items-center pt-8 shadow-lg transition-transform duration-200 origin-bottom"
              style={{ transform: `rotate(${tiltDeg * 0.5}deg)` }}
            >
              <div className="flex gap-3">
                {[0, 1].map((i) => (
                  <div key={i} className="w-4 h-4 rounded-full bg-white flex items-center justify-center overflow-hidden">
                    <div
                      className="w-2 h-2 rounded-full bg-slate-950 transition-transform duration-100"
                      style={{ transform: `translate(${pupilX}px, ${pupilY}px)` }}
                    />
                  </div>
                ))}
              </div>
              <div className="w-4 h-1 rounded-full bg-slate-900/70 mt-3" />
            </div>

            {/* Dark tall character */}
            <div className="w-20 h-44 rounded-t-2xl bg-slate-950 border border-slate-700 flex flex-col items-center pt-7 shadow-lg -ml-4 z-10 transition-transform duration-300 hover:-translate-y-1">
              <div className="flex gap-2.5">
                {[0, 1].map((i) => (
                  <div key={i} className="w-4 h-4 rounded-full bg-white flex items-center justify-center overflow-hidden">
                    <div
                      className="w-2 h-2 rounded-full bg-slate-950 transition-transform duration-100"
                      style={{ transform: `translate(${pupilX}px, ${pupilY}px)` }}
                    />
                  </div>
                ))}
              </div>
              <div className="w-3 h-1 rounded-full bg-slate-400 mt-3" />
            </div>

            {/* Yellow rounded character */}
            <div className="w-20 h-32 rounded-t-full bg-amber-400 flex flex-col items-center pt-7 shadow-lg -ml-3 z-20 transition-transform duration-300 hover:-translate-y-1">
              <div className="flex gap-2.5">
                {[0, 1].map((i) => (
                  <div key={i} className="w-3.5 h-3.5 rounded-full bg-white flex items-center justify-center overflow-hidden">
                    <div
                      className="w-1.5 h-1.5 rounded-full bg-slate-950 transition-transform duration-100"
                      style={{ transform: `translate(${pupilX}px, ${pupilY}px)` }}
                    />
                  </div>
                ))}
              </div>
              <div className="w-4 h-1 rounded-full bg-slate-900/70 mt-3" />
            </div>

            {/* Orange semicircle character in front */}
            <div className="absolute bottom-0 -left-6 w-36 h-20 rounded-t-full bg-orange-500 flex flex-col items-center pt-6 shadow-xl z-30 transition-transform duration-300 hover:-translate-y-1">
              <div className="flex gap-4">
                {[0, 1].map((i) => (
                  <div key={i} className="w-3.5 h-3.5 rounded-full bg-white flex items-center justify-center overflow-hidden">
                    <div
                      className="w-1.5 h-1.5 rounded-full bg-slate-950 transition-transform duration-100"
                      style={{ transform: `translate(${pupilX}px, ${pupilY}px)` }}
                    />
                  </div>
                ))}
              </div>
              <div className="w-4 h-1.5 rounded-b-full bg-slate-950/70 mt-2" />
            </div>
          </div>
        </div>

        {/* Right: Login Form */}
        <div className="p-8 md:p-10 flex flex-col justify-center">
          <div className="flex items-center justify-between gap-2 mb-4">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              Human-Aware AI
            </span>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                apiReady === true
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : apiReady === false
                    ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                    : "bg-slate-800 text-slate-400 border-slate-700"
              }`}
            >
              {apiReady === true ? "API Online" : apiReady === false ? "Waking API..." : "Connecting..."}
            </span>
          </div>

          <h1 className="text-2xl font-bold text-white">Welcome back!</h1>
          <p className="text-sm text-slate-400 mt-1">
            Please enter your details to sign in.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                  placeholder="••••••••"
                  required
                  className="w-full px-3.5 py-2.5 pr-16 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-800 text-xs text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || loginSuccess}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-semibold text-white shadow-lg transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              {loginSuccess ? "Launching Dashboard..." : loading ? "Signing in..." : "Log in"}
            </button>
          </form>
        </div>
      </div>

      {loginSuccess && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-md animate-pulse">
          <p className="text-lg font-bold bg-gradient-to-r from-indigo-400 to-emerald-400 bg-clip-text text-transparent">
            Launching Command Center...
          </p>
          <div className="w-48 h-1.5 rounded-full bg-slate-800 mt-3 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 w-full animate-pulse" />
          </div>
        </div>
      )}
    </div>
  );
}
