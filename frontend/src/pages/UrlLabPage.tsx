import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Layers, Link2, Loader2, Lock, Play } from "lucide-react";
import { api, BatchUrlScanResponse, ScanResult } from "../services/api";
import { ScanResultView } from "../components/ScanResultView";
import { useToast } from "../context/ToastContext";

const URL_PRESETS = [
  {
    label: "PayPal Lookalike (.xyz)",
    url: "http://paypa1-secure-login-verify.xyz/auth/confirm?session=98234",
  },
  {
    label: "IP-Literal Phishing Path",
    url: "http://198.51.100.42/sbi/kyc/update-otp.php?id=881",
  },
  {
    label: "Shortener Redirect",
    url: "https://bit.ly/3xDemoVerifyAccount",
  },
  {
    label: "Official Python Docs",
    url: "https://docs.python.org/3/library/urllib.parse.html",
  },
];

const BATCH_SAMPLE = URL_PRESETS.map((p) => p.url).join("\n");

export const UrlLabPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<"single" | "batch">("single");
  const [urlInput, setUrlInput] = useState("");
  const [batchInput, setBatchInput] = useState("");
  const [saveHistory, setSaveHistory] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [batchResult, setBatchResult] = useState<BatchUrlScanResponse | null>(null);
  const [analyzedUrl, setAnalyzedUrl] = useState("");
  const { pushToast } = useToast();

  useEffect(() => {
    const q = searchParams.get("q");
    if (q) setUrlInput(q);
  }, [searchParams]);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (trimmed.length < 4) {
      pushToast("Enter a valid URL (at least 4 characters).", "error");
      return;
    }

    setScanning(true);
    setResult(null);
    setAnalyzedUrl(trimmed);

    try {
      const res = await api.scanUrl(trimmed, saveHistory);
      setResult(res);
      pushToast(`URL Audit ${res.scan_code} complete (${res.classification})`, "success");
    } catch (err: any) {
      pushToast(err.message || "URL scan failed", "error");
    } finally {
      setScanning(false);
    }
  };

  const handleBatchScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = batchInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 4);
    if (lines.length === 0) {
      pushToast("Paste at least one URL (one per line).", "error");
      return;
    }
    if (lines.length > 25) {
      pushToast("Maximum 25 URLs per batch triage run.", "error");
      return;
    }

    setScanning(true);
    setBatchResult(null);
    try {
      const res = await api.scanUrlsBatch(lines, saveHistory);
      setBatchResult(res);
      pushToast(
        `Batch complete: ${res.phishing_count} high-risk, ${res.suspicious_count} suspicious, ${res.safe_count} safe.`,
        "success"
      );
    } catch (err: any) {
      pushToast(err.message || "Batch URL triage failed", "error");
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00E5FF]">
            URL Threat Lab
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Zero-Network SSRF-Safe URL & Anatomy Analyzer
          </h1>
          <p className="mt-1 text-xs text-[#9BAAC5]">
            Combines character n-gram ML classification with offline homograph, brand-spoofing, and structural URL anatomy checks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-[#287BFF]/30 bg-[#0B1225]/80 p-1">
            <button
              type="button"
              onClick={() => setMode("single")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "single" ? "bg-[#287BFF] text-white" : "text-[#9BAAC5] hover:text-white"
              }`}
            >
              <Link2 className="h-3.5 w-3.5" /> Single URL
            </button>
            <button
              type="button"
              onClick={() => setMode("batch")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "batch" ? "bg-[#287BFF] text-white" : "text-[#9BAAC5] hover:text-white"
              }`}
            >
              <Layers className="h-3.5 w-3.5" /> Batch Triage
            </button>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#16D9A0]/40 bg-[#16D9A0]/10 px-3.5 py-1.5 text-xs font-semibold text-[#16D9A0]">
            <Lock className="h-3.5 w-3.5" /> 0 Network Requests (SSRF Safe)
          </span>
        </div>
      </div>

      {mode === "single" ? (
        <>
          {/* Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#9BAAC5]">URL Test Presets:</span>
            {URL_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setUrlInput(p.url)}
                className="rounded-xl border border-[#287BFF]/30 bg-[#0B1225]/80 px-3 py-1.5 text-xs font-medium text-[#93C5FD] transition hover:border-[#00E5FF]/55 hover:text-white"
              >
                {p.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleScan} className="glass-panel-glow space-y-4 rounded-3xl p-6">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Link2 className="absolute left-3.5 top-3.5 h-4 w-4 text-[#00E5FF]" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Enter any URL to dissect offline (e.g., http://paypa1-verify.xyz/login)..."
                  className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 py-3 pl-10 pr-4 font-mono text-xs text-[#F4F7FF] outline-none focus:border-[#00E5FF]"
                />
              </div>
              <button
                type="submit"
                disabled={scanning}
                className="cyber-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-xs font-bold text-white disabled:opacity-60"
              >
                {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                <span>{scanning ? "Analyzing Offline..." : "Run URL Analysis"}</span>
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#9BAAC5]">
              <input
                type="checkbox"
                checked={saveHistory}
                onChange={(e) => setSaveHistory(e.target.checked)}
                className="accent-[#00E5FF]"
              />
              <span>Save URL analysis to Scan History</span>
            </label>
          </form>

          {result && <ScanResultView result={result} rawInput={analyzedUrl} />}

          {!result && !scanning && (
            <div className="glass-panel flex flex-col items-center justify-center rounded-3xl p-10 text-center">
              <Link2 className="h-10 w-10 text-[#00E5FF]" />
              <p className="mt-3 font-display text-base font-bold">Zero-Network URL Inspection Ready</p>
              <p className="mt-1 max-w-md text-xs text-[#9BAAC5]">
                ShieldX AI never visits, fetches, or follows redirects on submitted links. Submit any URL above to inspect its visual anatomy, ML probability, and GenAI risk brief.
              </p>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#9BAAC5]">Quick Batch:</span>
            <button
              type="button"
              onClick={() => setBatchInput(BATCH_SAMPLE)}
              className="rounded-xl border border-[#287BFF]/30 bg-[#0B1225]/80 px-3 py-1.5 text-xs font-medium text-[#93C5FD] transition hover:border-[#00E5FF]/55 hover:text-white"
            >
              Load 4 Mixed Sample URLs
            </button>
          </div>

          <form onSubmit={handleBatchScan} className="glass-panel-glow space-y-4 rounded-3xl p-6">
            <textarea
              rows={6}
              value={batchInput}
              onChange={(e) => setBatchInput(e.target.value)}
              placeholder={"Paste up to 25 URLs (one per line) for instant zero-network triage...\nhttp://paypa1-verify.xyz/login\nhttps://docs.python.org/3/"}
              className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 p-4 font-mono text-xs text-[#F4F7FF] outline-none focus:border-[#00E5FF]"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#9BAAC5]">
                <input
                  type="checkbox"
                  checked={saveHistory}
                  onChange={(e) => setSaveHistory(e.target.checked)}
                  className="accent-[#00E5FF]"
                />
                <span>Save batch triage items to Scan History</span>
              </label>
              <button
                type="submit"
                disabled={scanning}
                className="cyber-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-xs font-bold text-white disabled:opacity-60"
              >
                {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
                <span>{scanning ? "Triaging URLs..." : "Run Batch Triage"}</span>
              </button>
            </div>
          </form>

          {batchResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-[11px] text-[#9BAAC5]">Total Scanned</p>
                  <p className="mt-1 font-display text-2xl font-bold">{batchResult.total}</p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-[11px] text-[#FF4567]">Phishing / High</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#FF4567]">{batchResult.phishing_count}</p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-[11px] text-[#FFB547]">Suspicious</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#FFB547]">{batchResult.suspicious_count}</p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-[11px] text-[#16D9A0]">Safe</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#16D9A0]">{batchResult.safe_count}</p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-[11px] text-[#00E5FF]">Avg Risk</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#00E5FF]">{batchResult.avg_risk_score}</p>
                </div>
              </div>

              <div className="glass-panel overflow-x-auto rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#287BFF]/25 text-[11px] uppercase tracking-wider text-[#9BAAC5]">
                    <tr>
                      <th className="px-4 py-3">Risk</th>
                      <th className="px-4 py-3">Classification</th>
                      <th className="px-4 py-3">URL</th>
                      <th className="px-4 py-3">Top Signal</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#287BFF]/15">
                    {batchResult.items.map((item) => {
                      const clsColor =
                        item.classification === "PHISHING / HIGH RISK"
                          ? "text-[#FF4567]"
                          : item.classification === "SUSPICIOUS"
                          ? "text-[#FFB547]"
                          : "text-[#16D9A0]";
                      return (
                        <tr key={item.url} className="hover:bg-[#287BFF]/5">
                          <td className={`px-4 py-3 font-mono font-bold ${clsColor}`}>{item.risk_score}/100</td>
                          <td className={`px-4 py-3 font-semibold ${clsColor}`}>{item.classification}</td>
                          <td className="max-w-xs truncate px-4 py-3 font-mono text-[#E2E8F0]" title={item.url}>
                            {item.url}
                          </td>
                          <td className="px-4 py-3 text-[#9BAAC5]">
                            {item.top_indicator || "No major static red flags"}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => {
                                setUrlInput(item.url);
                                setMode("single");
                              }}
                              className="text-xs font-semibold text-[#00E5FF] hover:underline"
                            >
                              Inspect
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
