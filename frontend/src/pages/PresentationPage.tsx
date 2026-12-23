import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Cpu,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api, EngineStatus } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { CyberBackground } from "../components/CyberBackground";
import { ShieldLogo } from "../components/ShieldLogo";

const SLIDES = [
  {
    badge: "SLIDE 01 • MISSION",
    title: "ShieldX AI: Generative AI Cybersecurity Intelligence",
    subtitle: "Think Smarter. Detect Faster. Stay Protected.",
    points: [
      "Detects SMS smishing, WhatsApp lures, phishing emails, and deceptive URLs in real time.",
      "Separates calibrated Machine Learning predictions from Generative AI explanations for auditability.",
      "Protects users with plain-language threat breakdowns, evidence highlights, and actionable next steps.",
    ],
  },
  {
    badge: "SLIDE 02 • PROBLEM & THREAT LANDSCAPE",
    title: "Why Everyday Users Fall for Social Engineering",
    subtitle: "Urgency, Brand Impersonation, Shorteners & Homographs",
    points: [
      "Attackers abuse trusted channels (SMS, WhatsApp, email) with KYC suspension and prize scams.",
      "HTTPS padlocks no longer prove safety — phishing domains use valid TLS certificates and Punycode lookalikes.",
      "Raw blocklists fail on newly minted lures, and opaque scores don't teach users why a message is dangerous.",
    ],
  },
  {
    badge: "SLIDE 03 • HYBRID AI + ML ARCHITECTURE",
    title: "3 Specialized Scikit-Learn Models + Agentic LLM Layer",
    subtitle: "Zero Label Conflation • Calibrated Probabilities • Streaming Explanations",
    points: [
      "Message Phishing Detector: Word + Char_wb TF-IDF + Cybersecurity Lexical features (Calibrated Linear SVM, 98.3% test accuracy).",
      "URL Threat Detector: URL Char N-gram TF-IDF + Structural URL transformer (Calibrated Linear SVM, 96.71% test accuracy).",
      "UCI SMS Spam Benchmark evaluated independently so promotional spam is never blindly labeled as credential phishing.",
    ],
  },
  {
    badge: "SLIDE 04 • SECURITY-BY-DESIGN",
    title: "SSRF-Safe Offline URL Shield & Prompt-Injection Defense",
    subtitle: "Built to Resist Adversarial Attacks Against the Analyzer Itself",
    points: [
      "Zero-network static URL analyzer: 0 outbound HTTP requests, 0 DNS lookups, blocking private/loopback SSRF vectors.",
      "Nonce-isolated <UNTRUSTED_DATA_...> boundaries prevent malicious text from overriding ML scores or hijacking prompts.",
      "Privacy-first storage redacts emails, phones, and numbers by default, backed by Argon2id + JWT authentication.",
    ],
  },
  {
    badge: "SLIDE 05 • LIVE PLATFORM CAPABILITIES",
    title: "Pord AI Copilot, Streaming Scans & Audit PDFs",
    subtitle: "End-to-End SOC Workflow Ready for Desktop & Web",
    points: [
      "7-stage SSE streaming Message Lab with inline span highlighting across urgency, financial, and OTP cues.",
      "Pord AI agentic chat automatically invokes ML/URL analyzers when users paste suspicious links or texts.",
      "Exports ReportLab vector-branded Security Audit PDFs and installs cleanly as a standalone App + Local Ollama AI.",
    ],
  },
];

export const PresentationPage: React.FC = () => {
  const [idx, setIdx] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.getStatus().then(setStatus).catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setIdx((i) => Math.min(SLIDES.length - 1, i + 1));
      if (e.key === "ArrowLeft") setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.();
      setFullscreen(true);
    } else {
      await document.exitFullscreen?.();
      setFullscreen(false);
    }
  };

  const slide = SLIDES[idx];

  return (
    <div className="relative flex min-h-screen flex-col justify-between px-4 py-6 sm:px-8">
      <CyberBackground intensity="hero" />

      {/* Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between">
        <Link to={user ? "/dashboard" : "/"} className="flex items-center gap-3">
          <ShieldLogo size={36} animated />
          <div>
            <span className="font-display text-base font-bold tracking-wider">
              SHIELD<span className="text-[#00E5FF]">X</span> AI
            </span>
            <p className="text-[11px] text-[#9BAAC5]">Interactive Capstone Deck</p>
          </div>
        </Link>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#287BFF]/35 bg-[#0B1225]/80 px-3 py-2 text-xs font-semibold text-[#9BAAC5] hover:text-white"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{fullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(user ? "/lab/message" : "/auth")}
            className="cyber-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
          >
            <Play className="h-3.5 w-3.5" /> Live Demo
          </button>
        </div>
      </header>

      {/* Main Slide Card */}
      <main className="relative z-10 mx-auto my-8 w-full max-w-5xl">
        <div className="glass-panel-glow rounded-3xl p-7 sm:p-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-3.5 py-1 font-mono text-xs font-semibold text-[#00E5FF]">
            <Sparkles className="h-3.5 w-3.5" /> {slide.badge}
          </span>

          <h1 className="mt-5 font-display text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
            <span className="cyber-gradient-text">{slide.title}</span>
          </h1>
          <p className="mt-3 text-base font-medium text-[#93C5FD] sm:text-lg">{slide.subtitle}</p>

          <div className="mt-8 space-y-4">
            {slide.points.map((pt, i) => (
              <div
                key={i}
                className="flex items-start gap-3.5 rounded-2xl border border-[#287BFF]/20 bg-[#050816]/65 p-4 text-sm sm:text-base"
              >
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#16D9A0]" />
                <span className="text-[#F4F7FF]">{pt}</span>
              </div>
            ))}
          </div>

          {/* Live Telemetry Footer on Slide */}
          <div className="mt-8 grid grid-cols-1 gap-3 border-t border-[#287BFF]/20 pt-5 text-xs sm:grid-cols-3">
            <div className="flex items-center gap-2 text-[#9BAAC5]">
              <Cpu className="h-4 w-4 text-[#00E5FF]" />
              <span>
                ML Status:{" "}
                <strong className="text-[#16D9A0]">
                  {status?.services.ml_engine.ready ? "3 Models Loaded" : "Checking..."}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-[#9BAAC5]">
              <Bot className="h-4 w-4 text-[#905CFF]" />
              <span>
                GenAI:{" "}
                <strong className="text-[#00E5FF]">
                  {status?.services.genai_engine.available
                    ? `${status.services.genai_engine.provider} (${status.services.genai_engine.model})`
                    : "Evidence Fallback"}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-[#9BAAC5]">
              <Lock className="h-4 w-4 text-[#16D9A0]" />
              <span>SSRF Protection: <strong className="text-[#F4F7FF]">Offline Static Parse</strong></span>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Controls */}
      <footer className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
        <button
          type="button"
          disabled={idx === 0}
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
          className="inline-flex items-center gap-2 rounded-xl border border-[#287BFF]/35 bg-[#0B1225]/85 px-4 py-2.5 text-xs font-semibold text-[#F4F7FF] disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" /> Previous
        </button>

        <div className="flex items-center gap-2">
          {SLIDES.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIdx(i)}
              aria-label={`Go to slide ${i + 1}`}
              className={`h-2.5 rounded-full transition-all ${
                i === idx ? "w-8 bg-[#00E5FF]" : "w-2.5 bg-[#287BFF]/40 hover:bg-[#00E5FF]/60"
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          disabled={idx === SLIDES.length - 1}
          onClick={() => setIdx((i) => Math.min(SLIDES.length - 1, i + 1))}
          className="inline-flex items-center gap-2 rounded-xl border border-[#287BFF]/35 bg-[#0B1225]/85 px-4 py-2.5 text-xs font-semibold text-[#F4F7FF] disabled:opacity-40"
        >
          <span>Next</span> <ArrowRight className="h-4 w-4" />
        </button>
      </footer>
    </div>
  );
};
