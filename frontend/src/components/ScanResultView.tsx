import React from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  FileDown,
  Info,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api, ScanResult } from "../services/api";
import { RiskGauge } from "./RiskGauge";
import { UrlAnatomyDiagram } from "./UrlAnatomyDiagram";
import { useToast } from "../context/ToastContext";

interface HighlightSpan {
  start: number;
  end: number;
  text: string;
  category: string;
  severity: string;
}

const HighlightedMessage: React.FC<{ content: string; spans: HighlightSpan[] }> = ({
  content,
  spans,
}) => {
  if (!spans || spans.length === 0) {
    return <p className="whitespace-pre-wrap font-mono text-xs leading-relaxed">{content}</p>;
  }
  const sorted = [...spans].sort((a, b) => a.start - b.start);
  const parts: React.ReactNode[] = [];
  let cursor = 0;

  sorted.forEach((sp, idx) => {
    if (sp.start > cursor) {
      parts.push(<span key={`t-${idx}`}>{content.slice(cursor, sp.start)}</span>);
    }
    const badgeColor =
      sp.severity === "critical" || sp.category === "credential"
        ? "bg-[#FF4567]/25 border-[#FF4567]/60 text-[#FF8FA3]"
        : sp.severity === "high"
        ? "bg-[#FFB547]/25 border-[#FFB547]/60 text-[#FFD180]"
        : "bg-[#00E5FF]/20 border-[#00E5FF]/50 text-[#7CEEFF]";
    parts.push(
      <mark
        key={`m-${idx}`}
        title={`${sp.category.toUpperCase()} (${sp.severity})`}
        className={`rounded border px-1 py-0.5 font-semibold ${badgeColor}`}
      >
        {content.slice(sp.start, sp.end)}
      </mark>
    );
    cursor = Math.max(cursor, sp.end);
  });
  if (cursor < content.length) {
    parts.push(<span key="tail">{content.slice(cursor)}</span>);
  }
  return <p className="whitespace-pre-wrap font-mono text-xs leading-relaxed">{parts}</p>;
};

export const ScanResultView: React.FC<{
  result: ScanResult;
  rawInput?: string;
}> = ({ result, rawInput }) => {
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const isHigh = result.classification === "PHISHING / HIGH RISK";
  const isMed = result.classification === "SUSPICIOUS";
  const badgeStyle = isHigh
    ? "border-[#FF4567]/50 bg-[#FF4567]/15 text-[#FF4567]"
    : isMed
    ? "border-[#FFB547]/50 bg-[#FFB547]/15 text-[#FFB547]"
    : "border-[#16D9A0]/50 bg-[#16D9A0]/15 text-[#16D9A0]";

  const handleDownloadPdf = async () => {
    try {
      await api.downloadPdfReport(result.scan_id, result.scan_code);
      pushToast(`Downloaded ShieldX_Audit_${result.scan_code}.pdf`, "success");
    } catch (err: any) {
      pushToast(err.message || "PDF export failed", "error");
    }
  };

  const handleAskCyberGuard = () => {
    navigate(`/assistant?scanId=${encodeURIComponent(result.scan_id)}`);
  };

  const textToShow = rawInput || result.stored_content || result.redacted_preview;
  const spans: HighlightSpan[] =
    result.scan_type === "message" && rawInput ? result.indicators?.highlighted_spans || [] : [];

  return (
    <div className="space-y-5">
      {/* Verdict Header Card */}
      <div className="glass-panel-glow rounded-3xl p-6">
        <div className="flex flex-col items-center gap-6 lg:flex-row lg:items-start">
          <div className="shrink-0">
            <RiskGauge
              score={result.risk_score}
              classification={result.classification}
              lowMax={result.thresholds_used?.low_max ?? 29}
              mediumMax={result.thresholds_used?.medium_max ?? 69}
            />
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${badgeStyle}`}>
                  {isHigh ? <ShieldAlert className="h-3.5 w-3.5" /> : isMed ? <AlertTriangle className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                  {result.classification}
                </span>
                <span className="rounded-full border border-[#287BFF]/35 bg-[#287BFF]/10 px-3 py-1 font-mono text-xs text-[#93C5FD]">
                  {result.scan_code}
                </span>
                <span className="rounded-full border border-[#905CFF]/35 bg-[#905CFF]/10 px-2.5 py-1 text-xs font-medium text-[#C4B5FD]">
                  {result.channel}
                </span>
                {result.is_demo && (
                  <span className="rounded-full border border-[#FFB547]/40 bg-[#FFB547]/15 px-2.5 py-1 text-[11px] font-bold text-[#FFB547]">
                    DEMO SAMPLE
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleAskCyberGuard}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/45 bg-[#00E5FF]/15 px-3.5 py-2 text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/25"
                >
                  <Bot className="h-3.5 w-3.5" /> Ask Pord AI
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#287BFF]/45 bg-[#287BFF]/15 px-3.5 py-2 text-xs font-semibold text-[#93C5FD] transition hover:bg-[#287BFF]/25"
                >
                  <FileDown className="h-3.5 w-3.5" /> Export Audit PDF
                </button>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#F4F7FF]">
              {result.genai_explanation.simple_summary}
            </p>

            {/* Primary ML Telemetry Strip */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#287BFF]/20 bg-[#050816]/65 p-3">
                <span className="flex items-center gap-1 text-[11px] text-[#9BAAC5]">
                  <Cpu className="h-3 w-3 text-[#00E5FF]" /> Primary ML Model
                </span>
                <p className="mt-1 truncate text-xs font-bold">{result.model_name}</p>
              </div>
              <div className="rounded-xl border border-[#287BFF]/20 bg-[#050816]/65 p-3">
                <span className="text-[11px] text-[#9BAAC5]">Calibrated Threat Probability</span>
                <p className="mt-1 font-mono text-sm font-bold text-[#00E5FF]">
                  {result.ml_probability !== null ? `${(result.ml_probability * 100).toFixed(1)}%` : "Heuristic Only"}
                </p>
              </div>
              <div className="rounded-xl border border-[#287BFF]/20 bg-[#050816]/65 p-3">
                <span className="text-[11px] text-[#9BAAC5]">GenAI Explanation Engine</span>
                <p className="mt-1 truncate font-mono text-xs font-bold text-[#C4B5FD]">
                  {result.genai_explanation.is_fallback
                    ? "Deterministic Evidence Fallback"
                    : `${result.genai_explanation.provider} (${result.genai_explanation.model})`}
                </p>
              </div>
            </div>

            {result.model_benchmark_note && (
              <p className="text-[11px] text-[#9BAAC5]">{result.model_benchmark_note}</p>
            )}
          </div>
        </div>
      </div>

      {/* Highlighted Input or URL Anatomy */}
      {result.scan_type === "url" && result.indicators?.anatomy ? (
        <UrlAnatomyDiagram
          anatomy={result.indicators.anatomy}
          httpsAvailable={Boolean(result.indicators.https_available)}
        />
      ) : (
        <div className="glass-panel rounded-2xl p-5">
          <h3 className="mb-2.5 font-display text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
            Analyzed Content & Highlighted Risk Signals
          </h3>
          <div className="rounded-xl border border-[#287BFF]/25 bg-[#050816]/75 p-4">
            <HighlightedMessage content={textToShow} spans={spans} />
          </div>
        </div>
      )}

      {/* URL Heuristic Indicators or Message Phishing Phrase Badges */}
      {result.scan_type === "url" && Array.isArray(result.indicators?.indicators) && result.indicators.indicators.length > 0 && (
        <div className="glass-panel rounded-2xl p-5">
          <h3 className="mb-3 font-display text-xs font-bold uppercase tracking-wider text-[#FFB547]">
            Detected Static URL Threat Indicators
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {result.indicators.indicators.map((ind: any, idx: number) => (
              <div
                key={`${ind.id}-${idx}`}
                className="rounded-xl border border-[#FF4567]/30 bg-[#FF4567]/8 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#F4F7FF]">{ind.label}</span>
                  <span className="rounded-full bg-[#FF4567]/20 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FF4567]">
                    {ind.severity}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#9BAAC5]">{ind.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8-Part Structured Generative AI Breakdown */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#905CFF]" />
            <h3 className="font-display text-base font-bold">
              Generative AI Security Explanation
            </h3>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              result.genai_explanation.is_fallback
                ? "border-[#FFB547]/40 bg-[#FFB547]/10 text-[#FFB547]"
                : "border-[#16D9A0]/40 bg-[#16D9A0]/10 text-[#16D9A0]"
            }`}
          >
            {result.genai_explanation.is_fallback
              ? "Offline Evidence Fallback"
              : `Live LLM • ${result.genai_explanation.provider}:${result.genai_explanation.model}`}
          </span>
        </div>

        <p className="rounded-xl border border-[#287BFF]/20 bg-[#050816]/60 p-3.5 text-xs leading-relaxed text-[#F4F7FF]">
          <strong className="text-[#00E5FF]">Reasoning: </strong>
          {result.genai_explanation.reason_for_classification}
        </p>

        {result.genai_explanation.suspicious_phrases.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9BAAC5]">
              Suspicious Phrases & Signals
            </p>
            <div className="flex flex-wrap gap-2">
              {result.genai_explanation.suspicious_phrases.map((ph, i) => (
                <span
                  key={i}
                  className="rounded-lg border border-[#FF4567]/40 bg-[#FF4567]/12 px-2.5 py-1 font-mono text-xs text-[#FF8FA3]"
                >
                  {ph}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#287BFF]/20 bg-[#0B1225]/70 p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#905CFF]">
              Possible Phishing Techniques
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs text-[#F4F7FF]">
              {result.genai_explanation.possible_phishing_techniques.map((t, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#905CFF]" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#287BFF]/20 bg-[#0B1225]/70 p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
              Evidence From Submission
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs text-[#F4F7FF]">
              {result.genai_explanation.evidence_from_message.map((e, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#00E5FF]" />
                  <span>{e}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#FFB547]/25 bg-[#0B1225]/70 p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#FFB547]">
              Potential Consequences
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs text-[#F4F7FF]">
              {result.genai_explanation.potential_consequences.map((c, i) => (
                <li key={i} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFB547]" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#16D9A0]/25 bg-[#0B1225]/70 p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#16D9A0]">
              Recommended Actions
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs text-[#F4F7FF]">
              {result.genai_explanation.recommended_actions.map((a, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16D9A0]" />
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#FFB547]/30 bg-[#FFB547]/10 p-3.5 text-xs text-[#FDE68A]">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#FFB547]" />
            <div>
              <p>
                <strong>Uncertainty & Limitations:</strong>{" "}
                {result.genai_explanation.uncertainty_and_limitations}
              </p>
              <p className="mt-1 opacity-90">{result.safety_disclaimer}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
