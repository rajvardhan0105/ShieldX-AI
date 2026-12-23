import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  FileText,
  Layers,
  Link2,
  Lock,
  MessageSquareWarning,
  Play,
  Presentation,
  Radar,
  ShieldAlert,
  Sparkles,
  Terminal,
} from "lucide-react";
import { api, EngineStatus } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useInstall } from "../context/InstallContext";
import { CyberBackground } from "../components/CyberBackground";
import { ShieldLogo } from "../components/ShieldLogo";

const FEATURES = [
  {
    title: "AI Message Intelligence",
    desc: "Multi-stage TF-IDF + cybersecurity lexical classification across SMS, WhatsApp, and Email with highlighted threat phrases.",
    icon: MessageSquareWarning,
    to: "/lab/message",
    accent: "#287BFF",
  },
  {
    title: "Smart URL Threat Detection",
    desc: "Zero-network SSRF-safe structural URL analyzer detecting homographs, IP hosts, shorteners, and brand spoofing.",
    icon: Link2,
    to: "/lab/url",
    accent: "#00E5FF",
  },
  {
    title: "Generative AI Explanations",
    desc: "Prompt-injection hardened LLM layer translating ML probabilities into plain-language evidence and action steps.",
    icon: Sparkles,
    to: "/lab/message",
    accent: "#905CFF",
  },
  {
    title: "Cybersecurity AI Assistant",
    desc: "Meet Pord AI — context-aware conversational guidance able to explain your latest scan results.",
    icon: Bot,
    to: "/assistant",
    accent: "#16D9A0",
  },
  {
    title: "Threat Analytics",
    desc: "Interactive Recharts telemetry over real SQLite scan history and genuine validation/test ML metrics.",
    icon: BarChart3,
    to: "/analytics",
    accent: "#FFB547",
  },
  {
    title: "Intelligent Security Reports",
    desc: "Export audit-grade ReportLab PDF documents distinguishing ML findings, GenAI explanations, and disclaimers.",
    icon: FileText,
    to: "/history",
    accent: "#FF4567",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Untrusted Input Ingestion",
    detail: "Message or URL enters via nonce-isolated input validation; URLs are never visited or fetched over the network.",
  },
  {
    step: "02",
    title: "ML & Lexical Classification",
    detail: "Trained scikit-learn pipelines (TF-IDF word+char n-grams + cybersecurity lexical features) output calibrated risk probabilities.",
  },
  {
    step: "03",
    title: "Evidence & Anatomy Extraction",
    detail: "Deterministic rule extractors highlight urgency, financial lures, OTP requests, homographs, and structural URL segments.",
  },
  {
    step: "04",
    title: "GenAI Synthesis & Audit PDF",
    detail: "Configured LLM explains the verified evidence in 8 structured fields, persisted privately in SQLite and exportable to PDF.",
  },
];

export const LandingPage: React.FC = () => {
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const { user } = useAuth();
  const { setInstallModalOpen, triggerAppInstall, isInstalled } = useInstall();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    api
      .getStatus()
      .then((res) => {
        if (active) setStatus(res);
      })
      .catch(() => {
        if (active) setStatus(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const engineReady = Boolean(status?.engine_ready);

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <CyberBackground intensity="hero" />

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#287BFF]/20 bg-[#050816]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <ShieldLogo size={38} animated />
            <div>
              <span className="font-display text-lg font-bold tracking-wider">
                SHIELD<span className="text-[#00E5FF]">X</span> AI
              </span>
              <span className="hidden text-[11px] text-[#9BAAC5] sm:block">
                Think Smarter. Detect Faster. Stay Protected.
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#9BAAC5] md:flex">
            <a href="#capabilities" className="transition hover:text-[#00E5FF]">
              Capabilities
            </a>
            <a href="#workflow" className="transition hover:text-[#00E5FF]">
              How It Works
            </a>
            <a href="#technology" className="transition hover:text-[#00E5FF]">
              Technology
            </a>
            <Link to="/presentation" className="transition hover:text-[#00E5FF]">
              Presentation Mode
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => triggerAppInstall()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/12 px-3.5 py-2 text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/22"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isInstalled ? "Installed" : "Install App"}</span>
            </button>
            <Link
              to="/presentation"
              className="hidden items-center gap-1.5 rounded-xl border border-[#905CFF]/40 bg-[#905CFF]/15 px-3.5 py-2 text-xs font-semibold text-[#C4B5FD] transition hover:bg-[#905CFF]/25 sm:inline-flex"
            >
              <Presentation className="h-3.5 w-3.5" />
              Capstone Deck
            </Link>
            <button
              onClick={() => navigate(user ? "/dashboard" : "/auth")}
              className="cyber-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-cyber-glow sm:text-sm"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{user ? "Run Command Center" : "Run ShieldX AI"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-7"
          >
            {/* Real Backend Readiness Banner */}
            <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-[#00E5FF]/35 bg-[#111C33]/80 px-4 py-1.5 text-xs font-semibold tracking-wider backdrop-blur-md">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  engineReady
                    ? "bg-[#16D9A0] shadow-[0_0_10px_#16D9A0]"
                    : "bg-[#FFB547] shadow-[0_0_10px_#FFB547]"
                }`}
              />
              <span className={engineReady ? "text-[#16D9A0]" : "text-[#FFB547]"}>
                {engineReady
                  ? "SHIELDX AI ENGINE — READY"
                  : status === null
                  ? "SHIELDX AI ENGINE — CONNECTING TO BACKEND..."
                  : "SHIELDX AI ENGINE — MODELS REQUIRED"}
              </span>
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              <span className="cyber-gradient-text">YOUR DIGITAL WORLD.</span>
              <br />
              <span>PROTECTED BY INTELLIGENCE.</span>
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#9BAAC5] sm:text-lg">
              Meet ShieldX AI — an intelligent cybersecurity platform that detects phishing,
              analyzes suspicious links, and explains digital threats before they become your
              problem.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                onClick={() => navigate(user ? "/assistant" : "/auth")}
                className="cyber-btn-primary inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-bold tracking-wide text-white shadow-cyber-glow"
              >
                <Play className="h-5 w-5" />
                RUN SHIELDX AI
              </button>
              <button
                type="button"
                onClick={() => setInstallModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-2xl border border-[#00E5FF]/45 bg-[#00E5FF]/15 px-6 py-3.5 text-sm font-bold text-[#00E5FF] transition hover:bg-[#00E5FF]/25"
              >
                <Download className="h-4 w-4" />
                INSTALL &amp; SETUP
              </button>
              <a
                href="#technology"
                className="inline-flex items-center gap-2 rounded-2xl border border-[#287BFF]/40 bg-[#111C33]/75 px-6 py-3.5 text-sm font-semibold text-[#F4F7FF] transition hover:border-[#00E5FF]/60 hover:bg-[#111C33]"
              >
                <Cpu className="h-4 w-4 text-[#00E5FF]" />
                EXPLORE TECHNOLOGY
              </a>
            </div>

            {/* Live Component Health Pills */}
            <div className="mt-8 flex flex-wrap gap-3 text-xs">
              <div className="glass-panel flex items-center gap-2 rounded-xl px-3.5 py-2">
                <Database className="h-3.5 w-3.5 text-[#16D9A0]" />
                <span>SQLite Audit Store</span>
              </div>
              <div className="glass-panel flex items-center gap-2 rounded-xl px-3.5 py-2">
                <Radar className="h-3.5 w-3.5 text-[#00E5FF]" />
                <span>
                  {status?.services.ml_engine.ready
                    ? `ML Ready (${status.services.ml_engine.phishing_model_name})`
                    : "Scikit-learn TF-IDF Pipeline"}
                </span>
              </div>
              <div className="glass-panel flex items-center gap-2 rounded-xl px-3.5 py-2">
                <Bot className="h-3.5 w-3.5 text-[#16D9A0]" />
                <span>
                  {status?.services.genai_engine.available
                    ? `AI Ready (${status.services.genai_engine.provider}: ${status.services.genai_engine.model})`
                    : "GenAI + Evidence Engine"}
                </span>
              </div>
              <div className="glass-panel flex items-center gap-2 rounded-xl px-3.5 py-2">
                <Lock className="h-3.5 w-3.5 text-[#905CFF]" />
                <span>Zero-Network SSRF URL Shield</span>
              </div>
            </div>
          </motion.div>

          {/* Holographic 3D-Inspired Shield Showcase */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.1 }}
            className="relative flex items-center justify-center lg:col-span-5"
          >
            <div className="relative flex h-[360px] w-[360px] items-center justify-center sm:h-[420px] sm:w-[420px]">
              {/* Concentric Orbiting Cyber Rings */}
              <div className="animate-radar absolute inset-2 rounded-full border border-dashed border-[#00E5FF]/35" />
              <div className="animate-pulse-ring absolute inset-8 rounded-full border border-[#287BFF]/40 bg-[#287BFF]/5" />
              <div className="absolute inset-16 rounded-full border border-[#905CFF]/30 bg-gradient-to-br from-[#287BFF]/15 via-transparent to-[#905CFF]/15 blur-[1px]" />

              {/* Core Holographic Shield */}
              <div className="relative z-10 flex flex-col items-center justify-center">
                <ShieldLogo size={185} animated className="drop-shadow-[0_0_32px_rgba(0,229,255,0.38)]" />
                <span className="mt-3 rounded-full border border-[#00E5FF]/40 bg-[#0B1225]/90 px-3.5 py-1 font-mono text-[11px] font-semibold text-[#00E5FF]">
                  {engineReady ? "PROTECTION ACTIVE" : "STANDBY TELEMETRY"}
                </span>
              </div>

              {/* Floating Threat Defense Cards */}
              <div className="glass-panel-glow absolute -left-2 top-10 rounded-xl px-3 py-2 text-xs sm:-left-6">
                <div className="flex items-center gap-2 font-semibold text-[#FF4567]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Smishing Lure Guard
                </div>
                <p className="mt-0.5 text-[10px] text-[#9BAAC5]">Urgency • OTP • Prize Signals</p>
              </div>

              <div className="glass-panel-glow absolute -right-2 bottom-16 rounded-xl px-3 py-2 text-xs sm:-right-6">
                <div className="flex items-center gap-2 font-semibold text-[#00E5FF]">
                  <Link2 className="h-3.5 w-3.5" />
                  Static URL Anatomy
                </div>
                <p className="mt-0.5 text-[10px] text-[#9BAAC5]">Homograph & SSRF Safe</p>
              </div>

              <div className="glass-panel-glow absolute bottom-2 left-8 rounded-xl px-3 py-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-[#16D9A0]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Calibrated ML + GenAI
                </div>
                <p className="mt-0.5 text-[10px] text-[#9BAAC5]">Evidence-grounded outputs</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Feature Showcase */}
      <section id="capabilities" className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#00E5FF]">
              Platform Capabilities
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Six Specialized Cybersecurity Engines
            </h2>
          </div>
          <p className="max-w-md text-sm text-[#9BAAC5]">
            Every module executes real backend intelligence — click any capability card to launch
            that workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, idx) => {
            const Icon = f.icon;
            return (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.05 }}
              >
                <Link
                  to={user ? f.to : "/auth"}
                  className="glass-panel group flex h-full flex-col justify-between rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1.5 hover:border-[#00E5FF]/50 hover:shadow-cyber-glow"
                >
                  <div>
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-xl border"
                      style={{
                        backgroundColor: `${f.accent}1A`,
                        borderColor: `${f.accent}45`,
                        color: f.accent,
                      }}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold group-hover:text-[#00E5FF]">
                      {f.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#9BAAC5]">{f.desc}</p>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#00E5FF]">
                    <span>Open Module</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Real-World Problem & Security Workflow */}
      <section id="workflow" className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="glass-panel-glow rounded-3xl p-7 lg:col-span-5">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#FF4567]">
              Why Phishing Still Succeeds
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
              The Modern Social-Engineering Threat Landscape
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#9BAAC5]">
              Attackers exploit everyday mobile channels — SMS (smishing), WhatsApp, and email —
              combining urgency threats, unexpected financial rewards, fake KYC notices, and
              lookalike domains. Even when a link uses HTTPS, the underlying domain may impersonate a
              trusted bank or courier.
            </p>
            <div className="mt-6 space-y-3 text-sm">
              {[
                "Shortened URLs and Punycode homographs disguise malicious destinations.",
                "Traditional blocklists miss newly generated phishing messages and lures.",
                "Opaque risk scores without plain-language explanations leave users confused.",
              ].map((pt) => (
                <div key={pt} className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#FFB547]" />
                  <span className="text-[#F4F7FF]">{pt}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00E5FF]">
              Security Workflow
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
              How ShieldX AI Evaluates Every Threat
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {WORKFLOW_STEPS.map((w) => (
                <div key={w.step} className="glass-panel rounded-2xl p-5">
                  <span className="font-mono text-xs font-bold text-[#00E5FF]">STAGE {w.step}</span>
                  <h3 className="mt-1.5 font-display text-base font-bold">{w.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#9BAAC5]">{w.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Technology Stack & Capstone Info */}
      <section id="technology" className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="glass-panel rounded-3xl p-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#905CFF]">
                Capstone Engineering Stack
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
                Built Like a Production Security Operations Platform
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#9BAAC5]">
                Designed for the Samsung Innovation Campus Generative AI Capstone Project with
                strict separation between primary ML prediction, deterministic evidence extraction,
                and prompt-injection-hardened Generative AI explanations.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/presentation"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/15 px-4 py-2.5 text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/25"
                >
                  <Presentation className="h-4 w-4" />
                  Launch Interactive Presentation Mode
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              {[
                {
                  icon: Layers,
                  title: "Frontend Command UI",
                  items: "React 18 • TypeScript • Tailwind CSS • Framer Motion • Recharts • Lucide",
                },
                {
                  icon: Terminal,
                  title: "Backend & Security",
                  items: "FastAPI • Pydantic • SQLAlchemy • SQLite WAL • Argon2id • JWT Auth",
                },
                {
                  icon: Cpu,
                  title: "Machine Learning Engine",
                  items: "Scikit-learn • TF-IDF (Word + Char) • Logistic Regression • Multinomial NB • Calibrated Linear SVM",
                },
                {
                  icon: Sparkles,
                  title: "GenAI & Audit Reports",
                  items: "Ollama / OpenAI / Gemini Integration • Strict JSON Schema • ReportLab Vector PDFs",
                },
              ].map((stack) => {
                const Icon = stack.icon;
                return (
                  <div key={stack.title} className="rounded-2xl border border-[#287BFF]/20 bg-[#0B1225]/70 p-4">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#F4F7FF]">
                      <Icon className="h-4 w-4 text-[#00E5FF]" />
                      {stack.title}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#9BAAC5]">{stack.items}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[#287BFF]/20 bg-[#0B1225]/80 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <ShieldLogo size={30} />
            <div>
              <p className="font-display text-sm font-bold tracking-wider">SHIELDX AI</p>
              <p className="text-xs text-[#9BAAC5]">Think Smarter. Detect Faster. Stay Protected.</p>
            </div>
          </div>
          <p className="text-center text-xs text-[#9BAAC5]">
            Samsung Innovation Campus Generative AI Capstone • Privacy-First & SSRF-Safe Architecture
          </p>
        </div>
      </footer>
    </div>
  );
};
