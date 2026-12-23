import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Bot,
  Loader2,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  api,
  AssistantMessage,
  AssistantSession,
  InlineScanSummary,
  ScanResult,
} from "../services/api";
import { CyberGuardAvatar } from "../components/CyberGuardAvatar";
import { useToast } from "../context/ToastContext";

interface LocalChatMsg extends AssistantMessage {
  inline_scan?: InlineScanSummary | null;
}

const InlineToolCard: React.FC<{ scan: InlineScanSummary }> = ({ scan }) => {
  const isHigh = scan.classification === "PHISHING / HIGH RISK";
  const isMed = scan.classification === "SUSPICIOUS";
  const clr = isHigh
    ? "border-[#FF4567]/45 bg-[#FF4567]/12 text-[#FF4567]"
    : isMed
    ? "border-[#FFB547]/45 bg-[#FFB547]/12 text-[#FFB547]"
    : "border-[#16D9A0]/45 bg-[#16D9A0]/12 text-[#16D9A0]";

  return (
    <div className="mb-3 rounded-xl border border-[#00E5FF]/35 bg-[#050816]/85 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#00E5FF]">
          {isHigh ? <ShieldAlert className="h-3.5 w-3.5 text-[#FF4567]" /> : <ShieldCheck className="h-3.5 w-3.5 text-[#16D9A0]" />}
          Live AI Tool: {scan.tool}
        </span>
        <span className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold ${clr}`}>
          {scan.classification} ({scan.risk_score}/100)
        </span>
      </div>
      <p className="mt-1.5 truncate font-mono text-[11px] text-[#9BAAC5]">{scan.target}</p>
      {scan.indicators && scan.indicators.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {scan.indicators.map((ind, i) => (
            <span
              key={i}
              className="rounded border border-[#287BFF]/30 bg-[#111C33] px-1.5 py-0.5 text-[10px] text-[#93C5FD]"
            >
              {ind}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export const AssistantPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialScanId = searchParams.get("scanId");

  const [sessions, setSessions] = useState<AssistantSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LocalChatMsg[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recentScans, setRecentScans] = useState<ScanResult[]>([]);
  const [selectedScanId, setSelectedScanId] = useState<string>(initialScanId || "");
  const [includeLatestScan, setIncludeLatestScan] = useState(true);

  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [stageLabel, setStageLabel] = useState<string | null>(null);
  const [streamingReply, setStreamingReply] = useState("");
  const [streamingInlineScan, setStreamingInlineScan] = useState<InlineScanSummary | null>(null);
  const [activeProviderLabel, setActiveProviderLabel] = useState<string>("Detecting AI...");

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const { pushToast } = useToast();

  const loadBootstrap = async () => {
    try {
      const [sessRes, sugRes, histRes, stRes] = await Promise.all([
        api.getSessions(),
        api.getSuggestions(),
        api.getHistory({ limit: 12 }),
        api.getStatus(),
      ]);
      setSessions(sessRes.sessions);
      setSuggestions(sugRes.suggestions);
      setRecentScans(histRes.items);
      const ge = stRes.services.genai_engine;
      setActiveProviderLabel(ge.available ? `${ge.provider} • ${ge.model}` : "Offline Evidence Fallback");
      if (!activeSessionId && sessRes.sessions.length > 0 && !initialScanId) {
        setActiveSessionId(sessRes.sessions[0].id);
        setMessages(sessRes.sessions[0].messages);
      }
    } catch (err: any) {
      pushToast(err.message || "Failed to load Pord AI workspace", "error");
    }
  };

  useEffect(() => {
    loadBootstrap();
  }, []);

  useEffect(() => {
    if (initialScanId) {
      setSelectedScanId(initialScanId);
      setActiveSessionId(null);
      setMessages([]);
      setInput("Why was this scan flagged, and what should I do next?");
    }
  }, [initialScanId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingReply, stageLabel]);

  const handleSelectSession = (s: AssistantSession) => {
    setActiveSessionId(s.id);
    setMessages(s.messages);
  };

  const handleNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
  };

  const handleClearAll = async () => {
    try {
      await api.clearChatSessions();
      setSessions([]);
      setActiveSessionId(null);
      setMessages([]);
      pushToast("Cleared all chat sessions.", "info");
    } catch (err: any) {
      pushToast(err.message || "Failed to clear chats", "error");
    }
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || streaming) return;

    const optimisticUserMsg: LocalChatMsg = {
      id: `local-${Date.now()}`,
      role: "user",
      content: trimmed,
      provider: "user",
      is_fallback: false,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setInput("");
    setStreaming(true);
    setStageLabel("Starting Pord AI...");
    setStreamingReply("");
    setStreamingInlineScan(null);

    try {
      const finalRes = await api.chatStream(
        {
          message: trimmed,
          session_id: activeSessionId,
          scan_id: selectedScanId || null,
          include_latest_scan_context: includeLatestScan,
        },
        (ev) => {
          if (ev.type === "stage" && ev.label) {
            setStageLabel(ev.label);
          } else if (ev.type === "inline_scan" && ev.inline_scan) {
            setStreamingInlineScan(ev.inline_scan);
          } else if (ev.type === "token" && ev.text) {
            setStreamingReply((prev) => prev + ev.text);
          } else if (ev.type === "reset" && ev.text) {
            setStreamingReply(ev.text);
          }
        }
      );

      setActiveSessionId(finalRes.session_id);
      const replyWithTool: LocalChatMsg = {
        ...finalRes.reply,
        inline_scan: finalRes.inline_scan || streamingInlineScan,
      };
      setMessages((prev) => [...prev, replyWithTool]);
      setSuggestions(finalRes.follow_up_suggestions);
      const refreshed = await api.getSessions();
      setSessions(refreshed.sessions);
    } catch (err: any) {
      pushToast(err.message || "Pord AI failed to reply", "error");
    } finally {
      setStreaming(false);
      setStageLabel(null);
      setStreamingReply("");
      setStreamingInlineScan(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left Sessions Sidebar */}
      <aside className="glass-panel flex flex-col justify-between rounded-3xl p-4 lg:col-span-3 lg:h-[calc(100vh-7.5rem)]">
        <div className="space-y-3 overflow-hidden">
          <button
            type="button"
            onClick={handleNewChat}
            className="cyber-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" /> New AI Consultation
          </button>

          <div className="space-y-1.5 overflow-y-auto pr-1" style={{ maxHeight: "46vh" }}>
            <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-[#9BAAC5]">
              Conversations ({sessions.length})
            </p>
            {sessions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSelectSession(s)}
                className={`w-full truncate rounded-xl border px-3 py-2 text-left text-xs transition ${
                  activeSessionId === s.id
                    ? "border-[#00E5FF]/45 bg-[#00E5FF]/15 text-[#F4F7FF]"
                    : "border-transparent bg-[#050816]/50 text-[#9BAAC5] hover:border-[#287BFF]/30 hover:text-white"
                }`}
              >
                {s.title}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-3 border-t border-[#287BFF]/20 pt-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#9BAAC5]">
              Attach Scan Context
            </label>
            <select
              value={selectedScanId}
              onChange={(e) => setSelectedScanId(e.target.value)}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-2.5 py-2 text-xs text-[#F4F7FF] outline-none"
            >
              <option value="">Auto (Latest Scan)</option>
              {recentScans.map((sc) => (
                <option key={sc.scan_id} value={sc.scan_id}>
                  {sc.scan_code} ({sc.risk_score}/100 • {sc.channel})
                </option>
              ))}
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#9BAAC5]">
            <input
              type="checkbox"
              checked={includeLatestScan}
              onChange={(e) => setIncludeLatestScan(e.target.checked)}
              className="accent-[#00E5FF]"
            />
            <span>Include scan evidence in AI context</span>
          </label>

          {sessions.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#FF4567]/30 bg-[#FF4567]/10 py-2 text-xs font-semibold text-[#FF4567] hover:bg-[#FF4567]/20"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear History
            </button>
          )}
        </div>
      </aside>

      {/* Main Chat Pane */}
      <section className="glass-panel-glow flex flex-col rounded-3xl p-4 sm:p-5 lg:col-span-9 lg:h-[calc(100vh-7.5rem)]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#287BFF]/20 pb-3">
          <div className="flex items-center gap-3">
            <CyberGuardAvatar thinking={streaming} size={44} />
            <div>
              <h1 className="font-display text-lg font-bold">Pord AI</h1>
              <p className="text-[11px] text-[#9BAAC5]">
                Agentic Cybersecurity Copilot • Paste any URL or message to auto-scan inline
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-3 py-1 font-mono text-[11px] text-[#00E5FF]">
            <Sparkles className="h-3 w-3" /> {activeProviderLabel}
          </span>
        </div>

        {/* Messages Scroll Area */}
        <div className="flex-1 space-y-4 overflow-y-auto py-4 pr-1">
          {messages.length === 0 && !streaming && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Bot className="h-12 w-12 text-[#00E5FF]" />
              <h2 className="mt-3 font-display text-xl font-bold">Ask Pord AI Anything</h2>
              <p className="mt-1 max-w-lg text-xs text-[#9BAAC5]">
                Ask about phishing tactics, paste a suspicious link or SMS directly in chat for instant ML verification, or ask why your latest scan was flagged.
              </p>
              <div className="mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
                {suggestions.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => sendPrompt(sug)}
                    className="rounded-xl border border-[#287BFF]/30 bg-[#0B1225]/80 px-3.5 py-2 text-left text-xs text-[#93C5FD] transition hover:border-[#00E5FF]/55 hover:text-white"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[78%] ${
                  m.role === "user"
                    ? "bg-gradient-to-br from-[#287BFF] to-[#00B4D8] text-white"
                    : "border border-[#287BFF]/25 bg-[#0B1225]/90 text-[#F4F7FF]"
                }`}
              >
                {m.inline_scan && <InlineToolCard scan={m.inline_scan} />}
                <div className="whitespace-pre-wrap text-xs sm:text-sm">{m.content}</div>
                {m.role === "assistant" && (
                  <div className="mt-2 flex items-center justify-between gap-3 border-t border-[#287BFF]/15 pt-1.5 text-[10px] text-[#9BAAC5]">
                    <span className="font-mono">{m.provider}</span>
                    {m.is_fallback && <span className="text-[#FFB547]">Fallback KB</span>}
                  </div>
                )}
              </div>
            </div>
          ))}

          {streaming && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl border border-[#00E5FF]/35 bg-[#0B1225]/95 px-4 py-3 text-sm">
                {stageLabel && (
                  <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold text-[#00E5FF]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{stageLabel}</span>
                  </div>
                )}
                {streamingInlineScan && <InlineToolCard scan={streamingInlineScan} />}
                <div className="whitespace-pre-wrap text-xs sm:text-sm">
                  {streamingReply || "Thinking..."}
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Follow-up Suggestions */}
        {messages.length > 0 && !streaming && suggestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pb-2">
            {suggestions.slice(0, 3).map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => sendPrompt(sug)}
                className="rounded-lg border border-[#287BFF]/25 bg-[#050816]/70 px-2.5 py-1 text-[11px] text-[#9BAAC5] hover:border-[#00E5FF]/50 hover:text-white"
              >
                {sug}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <form onSubmit={handleSubmit} className="flex gap-2.5 pt-1">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a security question or paste a suspicious message/URL to analyze..."
            className="flex-1 rounded-xl border border-[#287BFF]/35 bg-[#050816]/85 px-4 py-3 text-sm text-[#F4F7FF] outline-none focus:border-[#00E5FF]"
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="cyber-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-bold text-white disabled:opacity-50"
          >
            {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Send</span>
          </button>
        </form>
      </section>
    </div>
  );
};
