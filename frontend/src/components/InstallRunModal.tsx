import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  MonitorDown,
  Play,
  RefreshCw,
  Server,
  Smartphone,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import { useInstall } from "../context/InstallContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, AiOverview, EngineStatus } from "../services/api";

export const InstallRunModal: React.FC = () => {
  const { installModalOpen, setInstallModalOpen, canInstallPrompt, isInstalled, triggerAppInstall } =
    useInstall();
  const { user } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [publicStatus, setPublicStatus] = useState<EngineStatus | null>(null);
  const [aiOverview, setAiOverview] = useState<AiOverview | null>(null);
  const [busy, setBusy] = useState(false);
  const [pullProgress, setPullProgress] = useState<{ status: string; percent?: number | null } | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);

  const refresh = async () => {
    try {
      const st = await api.getStatus();
      setPublicStatus(st);
    } catch {
      setPublicStatus(null);
    }
    if (user) {
      try {
        const ov = await api.getAiOverview();
        setAiOverview(ov);
      } catch {
        setAiOverview(null);
      }
    }
  };

  useEffect(() => {
    if (installModalOpen) {
      refresh();
    }
  }, [installModalOpen, user]);

  if (!installModalOpen) return null;

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    pushToast(`${label} copied to clipboard.`, "success");
  };

  const handleStartOllama = async () => {
    setBusy(true);
    try {
      const res = await api.startOllama();
      pushToast(
        res.already_running ? "Local Ollama AI is already running." : "Local Ollama AI started!",
        "success"
      );
      await refresh();
    } catch (err: any) {
      pushToast(err.message || "Could not start Ollama", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleInstallFastModel = async (tag = "llama3.2:1b") => {
    setBusy(true);
    setPullProgress({ status: `Starting download for ${tag}...`, percent: 0 });
    try {
      await api.pullOllamaModelStream(tag, (ev) => {
        setPullProgress({ status: ev.status, percent: ev.percent });
        if (ev.error) {
          pushToast(ev.error, "error");
        }
      });
      pushToast(`Installed and activated ${tag}!`, "success");
      await refresh();
    } catch (err: any) {
      pushToast(err.message || "Model install failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleRunAiTest = async () => {
    setBusy(true);
    setTestResult(null);
    try {
      const res = await api.testAiStack();
      setTestResult(
        `ML: ${res.ml_ok ? "READY" : "MISSING"} (${res.ml_latency_ms}ms) • LLM (${res.llm_provider}/${
          res.llm_model || "none"
        }): ${res.llm_ok ? `ONLINE (${res.llm_latency_ms}ms) — "${res.preview}"` : res.error || "Offline"}`
      );
      pushToast(res.llm_ok ? "ShieldX AI Stack verified online!" : "ML ready; LLM in fallback mode.", res.llm_ok ? "success" : "info");
    } catch (err: any) {
      pushToast(err.message || "AI test failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleRunApp = () => {
    setInstallModalOpen(false);
    navigate(user ? "/assistant" : "/auth");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="glass-panel-glow relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 sm:p-7">
        <button
          onClick={() => setInstallModalOpen(false)}
          className="absolute right-4 top-4 rounded-xl border border-[#287BFF]/25 p-2 text-[#9BAAC5] hover:text-white"
          aria-label="Close Install and Run Studio"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#287BFF] to-[#00E5FF] text-white shadow-cyber-glow">
            <MonitorDown className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold">Install & Run ShieldX AI</h2>
            <p className="text-xs text-[#9BAAC5]">
              One-click Desktop Launcher, Browser App Install, and Live AI Engine Control
            </p>
          </div>
        </div>

        {/* Live System Status Strip */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#287BFF]/25 bg-[#050816]/70 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-[#9BAAC5]">
                <Server className="h-3.5 w-3.5 text-[#00E5FF]" /> Backend API
              </span>
              <span className={publicStatus ? "text-[#16D9A0]" : "text-[#FF4567]"}>
                {publicStatus ? "Online" : "Offline"}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#9BAAC5]">
              SQLite + FastAPI {publicStatus?.services.database.ready ? "Healthy" : "Check"}
            </p>
          </div>

          <div className="rounded-2xl border border-[#287BFF]/25 bg-[#050816]/70 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-[#9BAAC5]">
                <Cpu className="h-3.5 w-3.5 text-[#905CFF]" /> ML Classifiers
              </span>
              <span className={publicStatus?.services.ml_engine.ready ? "text-[#16D9A0]" : "text-[#FFB547]"}>
                {publicStatus?.services.ml_engine.ready ? "Ready" : "Needs Train"}
              </span>
            </div>
            <p className="mt-1 truncate text-[11px] text-[#9BAAC5]">
              {publicStatus?.services.ml_engine.phishing_model_name || "3 Scikit-learn pipelines"}
            </p>
          </div>

          <div className="rounded-2xl border border-[#287BFF]/25 bg-[#050816]/70 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-[#9BAAC5]">
                <Sparkles className="h-3.5 w-3.5 text-[#16D9A0]" /> GenAI Brain
              </span>
              <span className={publicStatus?.services.genai_engine.available ? "text-[#16D9A0]" : "text-[#FFB547]"}>
                {publicStatus?.services.genai_engine.available
                  ? publicStatus.services.genai_engine.provider.toUpperCase()
                  : "Fallback"}
              </span>
            </div>
            <p className="mt-1 truncate text-[11px] text-[#9BAAC5]">
              {publicStatus?.services.genai_engine.model || "No active LLM model"}
            </p>
          </div>
        </div>

        {/* Section 1: Install as Standalone App */}
        <div className="mt-5 rounded-2xl border border-[#00E5FF]/25 bg-[#0B1225]/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#F4F7FF]">
                1. Install ShieldX AI App (Standalone Desktop / PWA)
              </h3>
              <p className="mt-0.5 text-xs text-[#9BAAC5]">
                {isInstalled
                  ? "ShieldX AI is currently running in standalone installed app mode."
                  : canInstallPrompt
                  ? "Your browser supports instant 1-click app installation."
                  : "Use Chrome/Edge address-bar Install icon or run the included Windows Desktop Launcher."}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (canInstallPrompt) {
                  await triggerAppInstall();
                } else {
                  pushToast("In Chrome/Edge, click the 'Install ShieldX AI' icon in the address bar, or run Install_and_Run.bat!", "info");
                }
              }}
              disabled={isInstalled}
              className="cyber-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {isInstalled ? <CheckCircle2 className="h-4 w-4" /> : <Download className="h-4 w-4" />}
              <span>{isInstalled ? "Installed" : "Install App"}</span>
            </button>
          </div>

          {/* Local Windows One-Click Install & Run Launcher Info */}
          <div className="mt-3 rounded-xl border border-[#287BFF]/20 bg-[#050816]/85 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-semibold text-[#00E5FF]">
                <Terminal className="h-3.5 w-3.5" /> Local Windows 1-Click Installer & GUI Launcher
              </span>
              <button
                type="button"
                onClick={() => handleCopy("Install_and_Run.bat", "Launcher filename")}
                className="inline-flex items-center gap-1 rounded-lg border border-[#287BFF]/30 px-2 py-1 text-[11px] text-[#9BAAC5] hover:text-white"
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[#9BAAC5]">
              Double-click <code className="text-[#F4F7FF]">Install_and_Run.bat</code> (or{" "}
              <code className="text-[#F4F7FF]">ShieldX_Launcher.py</code>) in your ShieldX AI folder to
              open the desktop GUI with dedicated <strong>Install</strong>, <strong>Run</strong>, and{" "}
              <strong>Run (Phone / Wi-Fi)</strong> buttons.
            </p>
          </div>

          {/* Mobile / Phone Access */}
          <div className="mt-2.5 rounded-xl border border-[#16D9A0]/25 bg-[#050816]/85 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-semibold text-[#16D9A0]">
                <Smartphone className="h-3.5 w-3.5" /> Run on Phone (Android / iPhone)
              </span>
              <button
                type="button"
                onClick={() => handleCopy("run_mobile.bat", "Mobile launcher filename")}
                className="inline-flex items-center gap-1 rounded-lg border border-[#16D9A0]/30 px-2 py-1 text-[11px] text-[#9BAAC5] hover:text-white"
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[#9BAAC5]">
              Run <code className="text-[#F4F7FF]">run_mobile.bat</code> on your PC (same Wi-Fi), open the printed{" "}
              <code className="text-[#F4F7FF]">http://&lt;PC-IP&gt;:8000</code> URL in Chrome/Safari, and tap{" "}
              <strong>Add to Home Screen</strong>. For full offline PWA install off Wi-Fi, expose port{" "}
              <code className="text-[#F4F7FF]">8000</code> over HTTPS (e.g., Cloudflare Tunnel or ngrok).
            </p>
          </div>
        </div>

        {/* Section 2: Install & Run Local AI Engine */}
        <div className="mt-4 rounded-2xl border border-[#905CFF]/30 bg-[#0B1225]/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#F4F7FF]">
                2. Install & Run Local Generative AI (Ollama + ML)
              </h3>
              <p className="mt-0.5 text-xs text-[#9BAAC5]">
                Start Ollama, install a fast local LLM, or test the full ML + GenAI pipeline live.
              </p>
            </div>
            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1 rounded-xl border border-[#287BFF]/30 px-3 py-1.5 text-xs text-[#9BAAC5] hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          {user ? (
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleStartOllama}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#16D9A0]/40 bg-[#16D9A0]/15 px-3.5 py-2 text-xs font-semibold text-[#16D9A0] hover:bg-[#16D9A0]/25 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  {aiOverview?.ollama.running ? "Ollama Running" : "Start Local Ollama"}
                </button>
                <button
                  type="button"
                  disabled={busy || !aiOverview?.ollama.running}
                  onClick={() => handleInstallFastModel("llama3.2:1b")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/15 px-3.5 py-2 text-xs font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/25 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Install Fast CPU Model (llama3.2:1b)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRunAiTest}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#905CFF]/45 bg-[#905CFF]/15 px-3.5 py-2 text-xs font-semibold text-[#C4B5FD] hover:bg-[#905CFF]/25 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Run AI Self-Test
                </button>
              </div>

              {pullProgress && (
                <div className="rounded-xl border border-[#00E5FF]/30 bg-[#050816]/80 p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#00E5FF]">{pullProgress.status}</span>
                    {typeof pullProgress.percent === "number" && (
                      <span className="font-mono">{pullProgress.percent}%</span>
                    )}
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#111C33]">
                    <div
                      className="h-full bg-gradient-to-r from-[#287BFF] to-[#00E5FF] transition-all"
                      style={{ width: `${pullProgress.percent ?? 18}%` }}
                    />
                  </div>
                </div>
              )}

              {testResult && (
                <div className="rounded-xl border border-[#16D9A0]/35 bg-[#16D9A0]/10 p-3 text-xs text-[#F4F7FF]">
                  {testResult}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#9BAAC5]">
                <span>
                  Installed Ollama Models:{" "}
                  {aiOverview?.ollama.installed_models.length
                    ? aiOverview.ollama.installed_models.map((m) => m.name).join(", ")
                    : "None detected"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setInstallModalOpen(false);
                    navigate("/settings");
                  }}
                  className="font-semibold text-[#00E5FF] hover:underline"
                >
                  Open Full AI Studio →
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#287BFF]/20 bg-[#050816]/80 p-3 text-xs">
              <span className="text-[#9BAAC5]">
                Sign in (or use the 1-click Demo Analyst account) to install models, switch Gemini/OpenAI/Ollama, and run live AI scans.
              </span>
              <button
                type="button"
                onClick={handleRunApp}
                className="cyber-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold text-white"
              >
                <Play className="h-3.5 w-3.5" /> Sign In & Run AI
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setInstallModalOpen(false)}
            className="rounded-xl border border-[#287BFF]/30 px-4 py-2 text-xs font-semibold text-[#9BAAC5] hover:text-white"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleRunApp}
            className="cyber-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-bold text-white"
          >
            <Play className="h-4 w-4" />
            <span>{user ? "Run Pord AI" : "Launch & Run ShieldX AI"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
