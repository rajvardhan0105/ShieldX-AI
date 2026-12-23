import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  Bot,
  Database,
  Download,
  Link2,
  MessageSquareWarning,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../services/api";
import { KpiCard } from "../components/KpiCard";
import { CardSkeleton } from "../components/Skeletons";
import { useInstall } from "../context/InstallContext";
import { useToast } from "../context/ToastContext";

export const DashboardPage: React.FC = () => {
  const [overview, setOverview] = useState<Record<string, any> | null>(null);
  const [timeframe, setTimeframe] = useState("all");
  const [includeDemo, setIncludeDemo] = useState(true);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [quickInput, setQuickInput] = useState("");

  const navigate = useNavigate();
  const { setInstallModalOpen } = useInstall();
  const { pushToast } = useToast();

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.getOverview(timeframe, includeDemo);
      setOverview(res);
    } catch (err: any) {
      pushToast(err.message || "Failed to load dashboard telemetry", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [timeframe, includeDemo]);

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const res = await api.seedDemoScans();
      pushToast(res.message, "info");
      await loadData();
    } catch (err: any) {
      pushToast(err.message || "Failed to load sample scans", "error");
    } finally {
      setSeeding(false);
    }
  };

  const handleQuickAiLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    const val = quickInput.trim();
    if (!val) return;
    const looksLikeUrl = /^(https?:\/\/|www\.)/i.test(val) || (!val.includes(" ") && /\.[a-z]{2,}/i.test(val));
    if (looksLikeUrl) {
      navigate(`/lab/url?q=${encodeURIComponent(val)}`);
    } else {
      navigate(`/lab/message?q=${encodeURIComponent(val)}`);
    }
  };

  const kpis = overview?.kpis || {};
  const charts = overview?.charts || {};
  const live = overview?.live_activity || {};
  const prov = overview?.data_provenance || {};
  const genaiSvc = live?.service_status?.genai_engine || {};
  const mlSvc = live?.service_status?.ml_engine || {};

  return (
    <div className="space-y-6">
      {/* Header + Install & Run Action Strip */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00E5FF]">
            ShieldX AI Command Center
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            AI Threat Intelligence & SOC Telemetry
          </h1>
          <p className="mt-1 text-xs text-[#9BAAC5]">
            ML engine: <span className="text-[#16D9A0]">{mlSvc.ready ? mlSvc.phishing_model_name : "Loading"}</span> •
            GenAI:{" "}
            <span className={genaiSvc.available ? "text-[#00E5FF]" : "text-[#FFB547]"}>
              {genaiSvc.available ? `${genaiSvc.provider} (${genaiSvc.model})` : "Deterministic Evidence Mode"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setInstallModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/45 bg-[#00E5FF]/15 px-3.5 py-2 text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/25"
          >
            <Download className="h-3.5 w-3.5" /> Install & Run AI
          </button>
          <button
            type="button"
            onClick={() => navigate("/assistant")}
            className="cyber-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
          >
            <Bot className="h-3.5 w-3.5" /> Open Pord AI
          </button>
        </div>
      </div>

      {/* Quick AI Omni-Scanner Bar */}
      <form
        onSubmit={handleQuickAiLaunch}
        className="glass-panel-glow flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-[#00E5FF]">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>Quick AI Scan</span>
        </div>
        <input
          type="text"
          value={quickInput}
          onChange={(e) => setQuickInput(e.target.value)}
          placeholder="Paste any suspicious SMS, WhatsApp text, Email snippet, or URL to run AI analysis..."
          className="flex-1 rounded-xl border border-[#287BFF]/30 bg-[#050816]/80 px-4 py-2.5 text-sm text-[#F4F7FF] outline-none focus:border-[#00E5FF]"
        />
        <button
          type="submit"
          className="cyber-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white"
        >
          <Play className="h-3.5 w-3.5" /> Run AI Scan
        </button>
      </form>

      {/* Filter & Data Provenance Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "today", label: "Today" },
            { id: "7d", label: "7 Days" },
            { id: "30d", label: "30 Days" },
            { id: "all", label: "All Time" },
          ].map((tf) => (
            <button
              key={tf.id}
              type="button"
              onClick={() => setTimeframe(tf.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                timeframe === tf.id
                  ? "border-[#00E5FF]/50 bg-[#00E5FF]/15 text-[#00E5FF]"
                  : "border-[#287BFF]/25 bg-[#0B1225]/70 text-[#9BAAC5] hover:text-white"
              }`}
            >
              {tf.label}
            </button>
          ))}

          <label className="ml-2 flex cursor-pointer items-center gap-2 rounded-xl border border-[#287BFF]/25 bg-[#0B1225]/70 px-3 py-1.5 text-xs text-[#9BAAC5]">
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={(e) => setIncludeDemo(e.target.checked)}
              className="accent-[#00E5FF]"
            />
            <span>Include Labeled Demo Samples ({prov.demo_sample_records ?? 0})</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSeedDemo}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#905CFF]/40 bg-[#905CFF]/15 px-3 py-1.5 text-xs font-semibold text-[#C4B5FD] hover:bg-[#905CFF]/25 disabled:opacity-50"
          >
            <Database className="h-3.5 w-3.5" />
            {seeding ? "Loading..." : "Load Demo Samples"}
          </button>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#287BFF]/25 bg-[#0B1225]/70 px-3 py-1.5 text-xs text-[#9BAAC5] hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Row */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="Total Scans Executed"
            value={kpis.total_scans ?? 0}
            subtitle={`${prov.live_user_records ?? 0} live • ${prov.demo_sample_records ?? 0} demo samples`}
            trend="SQLite Live"
            icon={Activity}
            accentColor="#00E5FF"
          />
          <KpiCard
            title="Phishing Detected"
            value={kpis.phishing_detected ?? 0}
            subtitle={`${kpis.suspicious_messages ?? 0} additional suspicious flagged`}
            trend="High Risk"
            icon={ShieldAlert}
            accentColor="#FF4567"
          />
          <KpiCard
            title="URLs Inspected Offline"
            value={kpis.urls_analyzed ?? 0}
            subtitle="Zero-network SSRF-safe structural + ML"
            trend="Offline Shield"
            icon={Link2}
            accentColor="#905CFF"
          />
          <KpiCard
            title="ML Phishing F1 Score"
            value={kpis.detection_performance_f1 ?? 0}
            suffix="%"
            subtitle={`Holdout test recall: ${kpis.detection_recall ?? 0}%`}
            trend="Verified Test"
            icon={ShieldCheck}
            accentColor="#16D9A0"
          />
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold">Scan & Threat Timeline</h2>
              <p className="text-xs text-[#9BAAC5]">Daily safe, suspicious, and phishing scan counts</p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/analytics")}
              className="text-xs font-semibold text-[#00E5FF] hover:underline"
            >
              Deep ML Analytics →
            </button>
          </div>
          <div className="h-64 w-full">
            {(charts.daily_activity || []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.daily_activity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(155,170,197,0.14)" />
                  <XAxis dataKey="date" stroke="#9BAAC5" fontSize={11} />
                  <YAxis stroke="#9BAAC5" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B1225",
                      borderColor: "rgba(0,229,255,0.35)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Area type="monotone" dataKey="phishing" stackId="1" stroke="#FF4567" fill="#FF4567" fillOpacity={0.35} name="Phishing" />
                  <Area type="monotone" dataKey="suspicious" stackId="1" stroke="#FFB547" fill="#FFB547" fillOpacity={0.3} name="Suspicious" />
                  <Area type="monotone" dataKey="safe" stackId="1" stroke="#16D9A0" fill="#16D9A0" fillOpacity={0.25} name="Safe" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs text-[#9BAAC5]">
                <p>No scans recorded for this filter yet.</p>
                <button
                  type="button"
                  onClick={handleSeedDemo}
                  className="mt-2 rounded-lg border border-[#00E5FF]/40 px-3 py-1.5 text-[#00E5FF]"
                >
                  Load Demo Samples or Run a Scan
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 lg:col-span-4">
          <h2 className="font-display text-base font-bold">Classification Breakdown</h2>
          <p className="text-xs text-[#9BAAC5]">Distribution across saved scans</p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.classification_distribution || []}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={4}
                >
                  {(charts.classification_distribution || []).map((entry: any, index: number) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0B1225",
                    borderColor: "rgba(40,123,255,0.35)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 text-xs">
            {(charts.classification_distribution || []).map((item: any) => (
              <div key={item.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#9BAAC5]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.name}
                </span>
                <span className="font-mono font-bold">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom: Quick Modules + Recent Scans */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Recent Threat Scans</h2>
            <button
              type="button"
              onClick={() => navigate("/history")}
              className="text-xs font-semibold text-[#00E5FF] hover:underline"
            >
              View All History →
            </button>
          </div>
          <div className="space-y-2.5">
            {(live.recent_scans || []).length === 0 ? (
              <p className="py-8 text-center text-xs text-[#9BAAC5]">
                No scans yet. Start with Message Intelligence or URL Threat Lab.
              </p>
            ) : (
              (live.recent_scans || []).map((s: any) => {
                const clr =
                  s.classification === "PHISHING / HIGH RISK"
                    ? "text-[#FF4567] border-[#FF4567]/35 bg-[#FF4567]/10"
                    : s.classification === "SUSPICIOUS"
                    ? "text-[#FFB547] border-[#FFB547]/35 bg-[#FFB547]/10"
                    : "text-[#16D9A0] border-[#16D9A0]/35 bg-[#16D9A0]/10";
                return (
                  <div
                    key={s.scan_id}
                    onClick={() => navigate(`/assistant?scanId=${encodeURIComponent(s.scan_id)}`)}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#287BFF]/20 bg-[#050816]/60 p-3 transition hover:border-[#00E5FF]/45"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#00E5FF]">{s.scan_code}</span>
                        <span className="rounded bg-[#111C33] px-1.5 py-0.5 text-[10px] text-[#9BAAC5]">{s.channel}</span>
                        {s.is_demo && (
                          <span className="rounded bg-[#FFB547]/15 px-1.5 py-0.5 text-[10px] text-[#FFB547]">DEMO</span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs text-[#F4F7FF]">{s.redacted_preview}</p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold ${clr}`}>
                      {s.risk_score}/100
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 lg:col-span-5">
          <h2 className="font-display text-base font-bold">Launch AI Workspaces</h2>
          <p className="text-xs text-[#9BAAC5]">Jump directly into any protection engine</p>
          <div className="mt-4 space-y-3">
            <button
              type="button"
              onClick={() => navigate("/lab/message")}
              className="flex w-full items-center justify-between rounded-xl border border-[#287BFF]/30 bg-[#0B1225]/80 p-3.5 text-left transition hover:border-[#00E5FF]/55"
            >
              <div className="flex items-center gap-3">
                <MessageSquareWarning className="h-5 w-5 text-[#287BFF]" />
                <div>
                  <p className="text-sm font-bold">Message Intelligence Lab</p>
                  <p className="text-xs text-[#9BAAC5]">7-stage SSE ML + GenAI smishing/email scan</p>
                </div>
              </div>
              <Play className="h-4 w-4 text-[#00E5FF]" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/lab/url")}
              className="flex w-full items-center justify-between rounded-xl border border-[#00E5FF]/30 bg-[#0B1225]/80 p-3.5 text-left transition hover:border-[#00E5FF]/55"
            >
              <div className="flex items-center gap-3">
                <Link2 className="h-5 w-5 text-[#00E5FF]" />
                <div>
                  <p className="text-sm font-bold">URL Threat Lab</p>
                  <p className="text-xs text-[#9BAAC5]">SSRF-safe offline anatomy & homograph guard</p>
                </div>
              </div>
              <Play className="h-4 w-4 text-[#00E5FF]" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/assistant")}
              className="flex w-full items-center justify-between rounded-xl border border-[#905CFF]/35 bg-[#0B1225]/80 p-3.5 text-left transition hover:border-[#905CFF]/65"
            >
              <div className="flex items-center gap-3">
                <Bot className="h-5 w-5 text-[#16D9A0]" />
                <div>
                  <p className="text-sm font-bold">Pord AI Copilot</p>
                  <p className="text-xs text-[#9BAAC5]">Live streaming AI chat with automatic threat tools</p>
                </div>
              </div>
              <Play className="h-4 w-4 text-[#16D9A0]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
