import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, KeyRound, Lock, Mail, ShieldCheck, User, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import { CyberBackground } from "../components/CyberBackground";
import { ShieldLogo } from "../components/ShieldLogo";

export const AuthPage: React.FC = () => {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const probe = async () => {
      try {
        await api.getStatus();
        if (active) setBackendOnline(true);
      } catch {
        if (active) {
          setBackendOnline(false);
          timer = window.setTimeout(probe, 2000);
        }
      }
    };
    probe();
    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  const waitForBackend = async (): Promise<void> => {
    if (backendOnline) return;
    for (let i = 0; i < 15; i += 1) {
      try {
        await api.getStatus();
        setBackendOnline(true);
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    throw new Error("ShieldX AI backend (port 8000) is not responding. Start the backend server via Install_and_Run.bat or run.bat.");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await waitForBackend();
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, fullName, password);
      }
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await waitForBackend();
      await login("analyst@shieldx.ai", "ShieldX@2026!");
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message || "Demo account login failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <CyberBackground intensity="hero" />

      <div className="glass-panel-glow relative z-10 w-full max-w-md rounded-3xl p-7 sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <ShieldLogo size={42} animated />
            <div>
              <h1 className="font-display text-lg font-bold tracking-wider">
                SHIELD<span className="text-[#00E5FF]">X</span> AI
              </h1>
              <p className="text-[11px] text-[#9BAAC5]">Secure Access Gateway</p>
            </div>
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#16D9A0]/40 bg-[#16D9A0]/10 px-2.5 py-1 text-[10px] font-semibold text-[#16D9A0]">
            <Lock className="h-3 w-3" /> Argon2id
          </span>
        </div>

        {/* Mode Switch */}
        <div className="mb-6 grid grid-cols-2 rounded-xl border border-[#287BFF]/25 bg-[#050816]/70 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "login"
                ? "bg-[#287BFF] text-white shadow-cyber-glow"
                : "text-[#9BAAC5] hover:text-white"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "register"
                ? "bg-[#287BFF] text-white shadow-cyber-glow"
                : "text-[#9BAAC5] hover:text-white"
            }`}
          >
            Create Account
          </button>
        </div>

        {backendOnline === false && (
          <div className="mb-4 rounded-xl border border-[#FFB547]/50 bg-[#FFB547]/12 px-3.5 py-2.5 text-xs text-[#FDE68A]">
            Connecting to ShieldX AI backend on port 8000... Please wait a few seconds.
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-[#FF4567]/50 bg-[#FF4567]/12 px-3.5 py-2.5 text-xs text-[#FF4567]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#9BAAC5]">Full Name</label>
              <div className="relative">
                <User className="absolute left-3.5 top-3 h-4 w-4 text-[#9BAAC5]" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Security Analyst Name"
                  className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/80 py-2.5 pl-10 pr-4 text-sm text-[#F4F7FF] outline-none focus:border-[#00E5FF]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#9BAAC5]">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-[#9BAAC5]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="analyst@organization.com"
                className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/80 py-2.5 pl-10 pr-4 text-sm text-[#F4F7FF] outline-none focus:border-[#00E5FF]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#9BAAC5]">Password</label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-3 h-4 w-4 text-[#9BAAC5]" />
              <input
                type="password"
                required
                minLength={mode === "register" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "register" ? "Minimum 8 characters" : "Enter password"}
                className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/80 py-2.5 pl-10 pr-4 text-sm text-[#F4F7FF] outline-none focus:border-[#00E5FF]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="cyber-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>
              {submitting
                ? "Authenticating..."
                : mode === "login"
                ? "Enter Command Center"
                : "Register Analyst Account"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Explicit Labeled Demo Account Shortcut */}
        <div className="mt-6 border-t border-[#287BFF]/20 pt-5">
          <div className="mb-2 flex items-center justify-between text-[11px] text-[#9BAAC5]">
            <span>Capstone Demo Account</span>
            <span className="font-mono text-[#00E5FF]">analyst@shieldx.ai</span>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={handleDemoLogin}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 py-2.5 text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/20 disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Sign In with Labeled Demo Analyst Account
          </button>
        </div>
      </div>
    </div>
  );
};
