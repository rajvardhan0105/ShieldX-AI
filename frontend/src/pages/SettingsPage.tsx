import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Download,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  Save,
  Server,
  Sparkles,
  User,
} from "lucide-react";
import { api, AiOverview, UserSettings } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useInstall } from "../context/InstallContext";
import { useToast } from "../context/ToastContext";

export const SettingsPage: React.FC = () => {
  const { user, settings, refreshUser, updateSettingsLocal } = useAuth();
  const { triggerAppInstall, isInstalled } = useInstall();
  const { pushToast } = useToast();

  // Profile & Preferences
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [formSettings, setFormSettings] = useState<Partial<UserSettings>>({});
  const [savingPrefs, setSavingPrefs] = useState(false);

  // AI Engine Studio State
  const [aiOverview, setAiOverview] = useState<AiOverview | null>(null);
  const [provider, setProvider] = useState<"auto" | "ollama" | "gemini" | "openai" | "disabled">("auto");
  const [ollamaModel, setOllamaModel] = useState("phishguard-ai:latest");
  const [geminiModel, setGeminiModel] = useState("gemini-2.5-flash");
  const [geminiKey, setGeminiKey] = useState("");
  const [openaiModel, setOpenaiModel] = useState("gpt-4o-mini");
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState("https://api.openai.com/v1");
  const [openaiKey, setOpenaiKey] = useState("");
  const [timeoutSec, setTimeoutSec] = useState(90);

  const [customPullTag, setCustomPullTag] = useState("");
  const [busyAi, setBusyAi] = useState(false);
  const [pullProgress, setPullProgress] = useState<{ status: string; percent?: number | null } | null>(null);
  const [mlLogs, setMlLogs] = useState<string[]>([]);
  const [testOutput, setTestOutput] = useState<Record<string, any> | null>(null);

  const loadAi = async () => {
    try {
      const ov = await api.getAiOverview();
      setAiOverview(ov);
      setProvider(ov.config.llm_provider);
      setOllamaModel(ov.config.ollama_model);
      setGeminiModel(ov.config.gemini_model);
      setOpenaiModel(ov.config.openai_model);
      setOpenaiBaseUrl(ov.config.openai_base_url);
      setTimeoutSec(ov.config.llm_timeout_seconds);
    } catch (err: any) {
      pushToast(err.message || "Failed to load AI Studio", "error");
    }
  };

  useEffect(() => {
    if (user) setFullName(user.full_name);
    if (settings) setFormSettings(settings);
    loadAi();
  }, [user, settings]);

  const handleSaveProfileAndPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      if (fullName.trim() && fullName.trim() !== user?.full_name) {
        await api.updateProfile(fullName.trim());
        await refreshUser();
      }
      const updated = await api.updateSettings({
        theme: formSettings.theme,
        language: formSettings.language,
        email_notifications: formSettings.email_notifications,
        high_risk_alerts: formSettings.high_risk_alerts,
        store_scan_content: formSettings.store_scan_content,
        risk_low_max: formSettings.risk_low_max,
        risk_medium_max: formSettings.risk_medium_max,
      });
      updateSettingsLocal(updated);
      pushToast("Preferences & security thresholds saved.", "success");
    } catch (err: any) {
      pushToast(err.message || "Failed to save settings", "error");
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSaveAiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAi(true);
    try {
      const payload: Record<string, any> = {
        llm_provider: provider,
        llm_timeout_seconds: timeoutSec,
        ollama_model: ollamaModel,
        gemini_model: geminiModel,
        openai_model: openaiModel,
        openai_base_url: openaiBaseUrl,
      };
      if (geminiKey.trim()) payload.gemini_api_key = geminiKey.trim();
      if (openaiKey.trim()) payload.openai_api_key = openaiKey.trim();

      await api.updateAiConfig(payload);
      setGeminiKey("");
      setOpenaiKey("");
      await loadAi();
      pushToast("AI Engine configuration updated!", "success");
    } catch (err: any) {
      pushToast(err.message || "Failed to update AI config", "error");
    } finally {
      setBusyAi(false);
    }
  };

  const handleStartOllama = async () => {
    setBusyAi(true);
    try {
      const res = await api.startOllama();
      pushToast(res.already_running ? "Ollama is already running." : "Ollama daemon started!", "success");
      await loadAi();
    } catch (err: any) {
      pushToast(err.message || "Could not start Ollama", "error");
    } finally {
      setBusyAi(false);
    }
  };

  const handleInstallModel = async (tag: string) => {
    const clean = tag.trim();
    if (!clean) return;
    setBusyAi(true);
    setPullProgress({ status: `Installing ${clean}...`, percent: 0 });
    try {
      await api.pullOllamaModelStream(clean, (ev) => {
        setPullProgress({ status: ev.status, percent: ev.percent });
        if (ev.error) pushToast(ev.error, "error");
      });
      pushToast(`Model ${clean} installed and set active!`, "success");
      setCustomPullTag("");
      await loadAi();
    } catch (err: any) {
      pushToast(err.message || "Model install failed", "error");
    } finally {
      setBusyAi(false);
    }
  };

  const handleTestAi = async () => {
    setBusyAi(true);
    setTestOutput(null);
    try {
      const res = await api.testAiStack();
      setTestOutput(res);
      pushToast(res.llm_ok ? "Live AI & ML diagnostics passed!" : "ML ready; LLM check returned fallback/error.", res.llm_ok ? "success" : "info");
    } catch (err: any) {
      pushToast(err.message || "AI test failed", "error");
    } finally {
      setBusyAi(false);
    }
  };

  const handleRetrainMl = async () => {
    setBusyAi(true);
    setMlLogs(["Starting Scikit-learn training pipeline..."]);
    try {
      await api.retrainMlStream((ev) => {
        if (ev.message) {
          setMlLogs((prev) => [...prev.slice(-14), ev.message!]);
        }
        if (ev.error) {
          pushToast(ev.error, "error");
        }
      });
      pushToast("ML pipelines trained and hot-reloaded!", "success");
      await loadAi();
    } catch (err: any) {
      pushToast(err.message || "ML training failed", "error");
    } finally {
      setBusyAi(false);
    }
  };

  const installedNames = new Set((aiOverview?.ollama.installed_models || []).map((m) => m.name));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00E5FF]">
            AI Engine Studio & Preferences
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Install, Configure & Run ShieldX AI
          </h1>
        </div>

        <button
          type="button"
          onClick={() => triggerAppInstall()}
          className="cyber-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white"
        >
          <Download className="h-4 w-4" />
          <span>{isInstalled ? "App Installed (Launcher Info)" : "Install ShieldX App"}</span>
        </button>
      </div>

      {/* AI Engine Install & Run Studio */}
      <section className="glass-panel-glow space-y-5 rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-[#00E5FF]" />
            <div>
              <h2 className="font-display text-lg font-bold">Generative AI & ML Runtime Studio</h2>
              <p className="text-xs text-[#9BAAC5]">
                Active LLM:{" "}
                <strong className="text-[#16D9A0]">
                  {aiOverview?.llm_status.available
                    ? `${aiOverview.llm_status.provider} (${aiOverview.llm_status.model})`
                    : aiOverview?.llm_status.reason || "Checking..."}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyAi}
              onClick={handleStartOllama}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#16D9A0]/45 bg-[#16D9A0]/15 px-3.5 py-2 text-xs font-semibold text-[#16D9A0] hover:bg-[#16D9A0]/25 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {aiOverview?.ollama.running ? "Ollama Online" : "Start Ollama"}
            </button>
            <button
              type="button"
              disabled={busyAi}
              onClick={handleTestAi}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/45 bg-[#00E5FF]/15 px-3.5 py-2 text-xs font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/25 disabled:opacity-50"
            >
              {busyAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Server className="h-3.5 w-3.5" />}
              Test & Run AI Stack
            </button>
            <button
              type="button"
              disabled={busyAi}
              onClick={handleRetrainMl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#905CFF]/45 bg-[#905CFF]/15 px-3.5 py-2 text-xs font-semibold text-[#C4B5FD] hover:bg-[#905CFF]/25 disabled:opacity-50"
            >
              <Cpu className="h-3.5 w-3.5" />
              Train / Reload ML
            </button>
            <button
              type="button"
              onClick={loadAi}
              className="rounded-xl border border-[#287BFF]/30 p-2 text-[#9BAAC5] hover:text-white"
              aria-label="Refresh AI status"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {testOutput && (
          <div className="rounded-2xl border border-[#00E5FF]/35 bg-[#050816]/80 p-4 text-xs">
            <div className="flex flex-wrap gap-4 font-mono">
              <span className={testOutput.ml_ok ? "text-[#16D9A0]" : "text-[#FF4567]"}>
                ML: {testOutput.ml_ok ? `PASS (${testOutput.ml_latency_ms}ms)` : "FAIL"}
              </span>
              <span className={testOutput.llm_ok ? "text-[#16D9A0]" : "text-[#FFB547]"}>
                LLM ({testOutput.llm_provider}/{testOutput.llm_model || "none"}):{" "}
                {testOutput.llm_ok ? `PASS (${testOutput.llm_latency_ms}ms)` : testOutput.error || "OFFLINE"}
              </span>
            </div>
            {testOutput.preview && <p className="mt-2 text-[#F4F7FF]">"{testOutput.preview}"</p>}
          </div>
        )}

        {mlLogs.length > 0 && (
          <div className="rounded-2xl border border-[#905CFF]/35 bg-[#050816]/90 p-3.5 font-mono text-[11px] text-[#C4B5FD]">
            {mlLogs.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        )}

        {/* Provider & Key Form */}
        <form onSubmit={handleSaveAiConfig} className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">Active AI Provider</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as any)}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            >
              <option value="auto">Auto (Gemini → OpenAI → Local Ollama)</option>
              <option value="ollama">Local Ollama Only</option>
              <option value="gemini">Google Gemini API</option>
              <option value="openai">OpenAI-Compatible API</option>
              <option value="disabled">Disabled (Deterministic Evidence Fallback)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">Active Ollama Model</label>
            <select
              value={ollamaModel}
              onChange={(e) => setOllamaModel(e.target.value)}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            >
              {Array.from(
                new Set([
                  ollamaModel,
                  ...(aiOverview?.ollama.installed_models.map((m) => m.name) || []),
                ])
              ).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">AI Timeout (seconds)</label>
            <input
              type="number"
              min={10}
              max={300}
              value={timeoutSec}
              onChange={(e) => setTimeoutSec(Number(e.target.value))}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-medium text-[#9BAAC5]">
              <span>Gemini API Key {aiOverview?.config.gemini_key_hint ? `(${aiOverview.config.gemini_key_hint})` : ""}</span>
              <KeyRound className="h-3 w-3 text-[#00E5FF]" />
            </label>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder={aiOverview?.config.has_gemini_key ? "Stored (enter new key to replace)" : "AIza..."}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">Gemini Model</label>
            <input
              type="text"
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">
              OpenAI API Key {aiOverview?.config.openai_key_hint ? `(${aiOverview.config.openai_key_hint})` : ""}
            </label>
            <input
              type="password"
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
              placeholder={aiOverview?.config.has_openai_key ? "Stored (enter new key to replace)" : "sk-..."}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">OpenAI Base URL</label>
            <input
              type="text"
              value={openaiBaseUrl}
              onChange={(e) => setOpenaiBaseUrl(e.target.value)}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">OpenAI Model</label>
            <input
              type="text"
              value={openaiModel}
              onChange={(e) => setOpenaiModel(e.target.value)}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={busyAi}
              className="cyber-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold text-white disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> Save AI Config
            </button>
          </div>
        </form>

        {/* One-Click Local Ollama Model Installer Catalog */}
        <div className="border-t border-[#287BFF]/20 pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold">Install & Run Local Ollama AI Models</h3>
              <p className="text-xs text-[#9BAAC5]">
                Pull lightweight CPU-friendly or full 8B local models directly into ShieldX AI.
              </p>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customPullTag}
                onChange={(e) => setCustomPullTag(e.target.value)}
                placeholder="Custom tag (e.g. phi3:mini)"
                className="rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-1.5 text-xs text-[#F4F7FF] outline-none"
              />
              <button
                type="button"
                disabled={busyAi || !customPullTag.trim()}
                onClick={() => handleInstallModel(customPullTag)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/15 px-3 py-1.5 text-xs font-semibold text-[#00E5FF] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" /> Install
              </button>
            </div>
          </div>

          {pullProgress && (
            <div className="mb-3 rounded-xl border border-[#00E5FF]/35 bg-[#050816]/85 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-[#00E5FF]">{pullProgress.status}</span>
                {typeof pullProgress.percent === "number" && (
                  <span className="font-mono">{pullProgress.percent}%</span>
                )}
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#111C33]">
                <div
                  className="h-full bg-gradient-to-r from-[#287BFF] to-[#00E5FF] transition-all"
                  style={{ width: `${pullProgress.percent ?? 16}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {(aiOverview?.ollama.recommended_catalog || []).map((item) => {
              const isInst = installedNames.has(item.tag);
              const isActive = ollamaModel === item.tag && provider !== "disabled";
              return (
                <div
                  key={item.tag}
                  className="flex flex-col justify-between rounded-2xl border border-[#287BFF]/25 bg-[#050816]/75 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#00E5FF]">{item.tag}</span>
                      <span className="rounded bg-[#111C33] px-2 py-0.5 text-[10px] text-[#9BAAC5]">
                        {item.size} • {item.speed}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#F4F7FF]">{item.label}</p>
                    <p className="mt-1 text-[11px] text-[#9BAAC5]">{item.description}</p>
                  </div>

                  <div className="mt-3 flex gap-2">
                    {isInst ? (
                      <button
                        type="button"
                        disabled={busyAi}
                        onClick={async () => {
                          setOllamaModel(item.tag);
                          setProvider("ollama");
                          await api.updateAiConfig({ ollama_model: item.tag, llm_provider: "ollama" });
                          await loadAi();
                          pushToast(`Switched active AI model to ${item.tag}`, "success");
                        }}
                        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                          isActive
                            ? "border-[#16D9A0]/50 bg-[#16D9A0]/20 text-[#16D9A0]"
                            : "border-[#287BFF]/40 bg-[#287BFF]/15 text-[#93C5FD] hover:bg-[#287BFF]/25"
                        }`}
                      >
                        {isActive ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        <span>{isActive ? "Active Model" : "Run Model"}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyAi || !aiOverview?.ollama.running}
                        onClick={() => handleInstallModel(item.tag)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/15 px-3 py-1.5 text-xs font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/25 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Install & Run</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Profile, Privacy & Risk Thresholds */}
      <form onSubmit={handleSaveProfileAndPrefs} className="glass-panel space-y-5 rounded-3xl p-6">
        <div className="flex items-center gap-2">
          <User className="h-5 w-5 text-[#287BFF]" />
          <h2 className="font-display text-lg font-bold">Analyst Profile, Language & Risk Thresholds</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">AI Response Language</label>
            <select
              value={formSettings.language || "en"}
              onChange={(e) => setFormSettings((s) => ({ ...s, language: e.target.value as any }))}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            >
              <option value="en">English</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="es">Spanish (Español)</option>
              <option value="fr">French (Français)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">UI Theme</label>
            <select
              value={formSettings.theme || "dark"}
              onChange={(e) => setFormSettings((s) => ({ ...s, theme: e.target.value as any }))}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            >
              <option value="dark">Cyber Dark</option>
              <option value="light">Clean Light</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">
              Low Risk Max Score (5–70)
            </label>
            <input
              type="number"
              min={5}
              max={70}
              value={formSettings.risk_low_max ?? 29}
              onChange={(e) => setFormSettings((s) => ({ ...s, risk_low_max: Number(e.target.value) }))}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BAAC5]">
              Medium Risk Max Score (20–95)
            </label>
            <input
              type="number"
              min={20}
              max={95}
              value={formSettings.risk_medium_max ?? 69}
              onChange={(e) => setFormSettings((s) => ({ ...s, risk_medium_max: Number(e.target.value) }))}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2.5 text-xs text-[#F4F7FF] outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 text-xs text-[#9BAAC5]">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(formSettings.store_scan_content)}
              onChange={(e) => setFormSettings((s) => ({ ...s, store_scan_content: e.target.checked }))}
              className="accent-[#00E5FF]"
            />
            <span>Store full unredacted message text in SQLite (off by default for privacy)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(formSettings.high_risk_alerts)}
              onChange={(e) => setFormSettings((s) => ({ ...s, high_risk_alerts: e.target.checked }))}
              className="accent-[#00E5FF]"
            />
            <span>High-Risk Threat Alerts</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={savingPrefs}
          className="cyber-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-bold text-white disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>{savingPrefs ? "Saving..." : "Save Profile & Preferences"}</span>
        </button>
      </form>
    </div>
  );
};
