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
  const [isSignup, setIsSignup] = useState(false);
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
      const endpoint = isSignup ? "/api/v1/auth/signup" : "/api/v1/auth/login";
      const response = await fetch(`${API_BASE}${endpoint}`, {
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

  const pwChecks = [
    { label: "8+ characters", ok: password.length >= 8 },
    { label: "Uppercase (A-Z)", ok: /[A-Z]/.test(password) },
    { label: "Lowercase (a-z)", ok: /[a-z]/.test(password) },
    { label: "Number (0-9)", ok: /\d/.test(password) },
    { label: "Special (!@#$...)", ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const pwValid = pwChecks.every((c) => c.ok);

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 overflow-hidden"
    >
      <div
        className={`w-full max-w-4xl rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2 transition-all duration-500 ${
          loginSuccess ? "scale-105 opacity-0" : "scale-100 opacity-100"
        }`}
      >
        {/* Left: Cute Interactive Characters */}
        <div className="relative bg-slate-800/40 p-8 flex items-end justify-center min-h-[300px] md:min-h-[480px] overflow-hidden">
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

        {/* Right: Dark Theme Login Form */}
        <div className="p-8 md:p-12 flex flex-col justify-center bg-slate-900">
          <div className="flex items-center justify-between gap-2 mb-6">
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

          <h1 className="text-2xl font-bold text-white">
            {isSignup ? "Create viewer account" : "Welcome back!"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isSignup ? "Sign up with read-only viewer access" : "Please enter your details"}
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Username</label>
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
              <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                  placeholder="••••••••"
                  required
                  className="w-full px-3.5 py-2.5 pr-14 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {isSignup && (
              <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-1">
                {pwChecks.map((c) => (
                  <span key={c.label} className={c.ok ? "text-emerald-400" : "text-slate-500"}>
                    {c.ok ? "✓" : "○"} {c.label}
                  </span>
                ))}
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-xl bg-red-950/60 border border-red-800 text-xs text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || loginSuccess || (isSignup && !pwValid)}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-semibold text-white shadow-lg transition-all duration-200 hover:-translate-y-0.5 cursor-pointer mt-2"
            >
              {loginSuccess ? "Launching..." : loading ? "Please wait..." : isSignup ? "Sign up (Viewer)" : "Log in"}
            </button>
          </form>

          <p className="text-xs text-slate-400 text-center mt-5">
            {isSignup ? "Already have an account?" : "New here?"}{" "}
            <button
              type="button"
              onClick={() => {
                setIsSignup((prev) => !prev);
                setError("");
              }}
              className="text-indigo-400 hover:underline font-medium cursor-pointer"
            >
              {isSignup ? "Log in" : "Sign up as Viewer"}
            </button>
          </p>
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
