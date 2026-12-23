import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bot, Eye, FileDown, Search, Trash2, X } from "lucide-react";
import { api, ScanResult } from "../services/api";
import { ScanResultView } from "../components/ScanResultView";
import { CardSkeleton } from "../components/Skeletons";
import { useToast } from "../context/ToastContext";

export const HistoryPage: React.FC = () => {
  const [items, setItems] = useState<ScanResult[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [scanType, setScanType] = useState("all");
  const [classification, setClassification] = useState("all");
  const [sort, setSort] = useState("newest");
  const [includeDemo, setIncludeDemo] = useState(true);
  const [inspected, setInspected] = useState<ScanResult | null>(null);

  const navigate = useNavigate();
  const { pushToast } = useToast();

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await api.getHistory({
        search: search || undefined,
        scan_type: scanType,
        classification,
        sort,
        include_demo: includeDemo,
        limit: 100,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err: any) {
      pushToast(err.message || "Failed to load scan history", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchHistory, 180);
    return () => clearTimeout(t);
  }, [search, scanType, classification, sort, includeDemo]);

  const handleDelete = async (scanId: string) => {
    try {
      await api.deleteScan(scanId);
      setItems((prev) => prev.filter((i) => i.scan_id !== scanId));
      setTotal((t) => Math.max(0, t - 1));
      if (inspected?.scan_id === scanId) setInspected(null);
      pushToast("Scan record deleted.", "info");
    } catch (err: any) {
      pushToast(err.message || "Delete failed", "error");
    }
  };

  const handleClear = async (demoOnly: boolean) => {
    try {
      const res = await api.clearHistory(demoOnly);
      pushToast(`Removed ${res.deleted_count} record(s).`, "info");
      fetchHistory();
    } catch (err: any) {
      pushToast(err.message || "Clear history failed", "error");
    }
  };

  const handleDownloadPdf = async (scan: ScanResult) => {
    try {
      await api.downloadPdfReport(scan.scan_id, scan.scan_code);
      pushToast(`Downloaded ShieldX_Audit_${scan.scan_code}.pdf`, "success");
    } catch (err: any) {
      pushToast(err.message || "PDF export failed", "error");
    }
  };

  const handleExport = async (format: "csv" | "json") => {
    try {
      await api.exportHistory({
        format,
        search: search || undefined,
        scan_type: scanType,
        classification,
        sort,
        include_demo: includeDemo,
      });
      pushToast(`Exported filtered history as ${format.toUpperCase()}.`, "success");
    } catch (err: any) {
      pushToast(err.message || `${format.toUpperCase()} export failed`, "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00E5FF]">
            Audit & Forensics Archive
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Scan History ({total})
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleExport("csv")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-3.5 py-2 text-xs font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/20"
          >
            <FileDown className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport("json")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#287BFF]/35 bg-[#287BFF]/10 px-3.5 py-2 text-xs font-semibold text-[#93C5FD] hover:bg-[#287BFF]/20"
          >
            <FileDown className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => handleClear(true)}
            className="rounded-xl border border-[#FFB547]/35 bg-[#FFB547]/10 px-3.5 py-2 text-xs font-semibold text-[#FFB547] hover:bg-[#FFB547]/20"
          >
            Clear Demo Records
          </button>
          <button
            type="button"
            onClick={() => handleClear(false)}
            className="rounded-xl border border-[#FF4567]/35 bg-[#FF4567]/10 px-3.5 py-2 text-xs font-semibold text-[#FF4567] hover:bg-[#FF4567]/20"
          >
            Clear All History
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-panel grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#9BAAC5]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by audit ID, channel, preview, or model..."
            className="w-full rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 py-2 pl-9 pr-3 text-xs text-[#F4F7FF] outline-none focus:border-[#00E5FF]"
          />
        </div>

        <select
          value={scanType}
          onChange={(e) => setScanType(e.target.value)}
          className="rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2 text-xs text-[#F4F7FF] outline-none"
        >
          <option value="all">All Types</option>
          <option value="message">Messages Only</option>
          <option value="url">URLs Only</option>
        </select>

        <select
          value={classification}
          onChange={(e) => setClassification(e.target.value)}
          className="rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2 text-xs text-[#F4F7FF] outline-none"
        >
          <option value="all">All Verdicts</option>
          <option value="PHISHING / HIGH RISK">Phishing / High Risk</option>
          <option value="SUSPICIOUS">Suspicious</option>
          <option value="SAFE / LIKELY SAFE">Safe / Likely Safe</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-xl border border-[#287BFF]/30 bg-[#050816]/85 px-3 py-2 text-xs text-[#F4F7FF] outline-none"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="highest_risk">Highest Risk First</option>
          <option value="lowest_risk">Lowest Risk First</option>
        </select>
      </div>

      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#9BAAC5]">
        <input
          type="checkbox"
          checked={includeDemo}
          onChange={(e) => setIncludeDemo(e.target.checked)}
          className="accent-[#00E5FF]"
        />
        <span>Show labeled demo sample scans</span>
      </label>

      {loading ? (
        <div className="space-y-3">
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
        </div>
      ) : items.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center text-sm text-[#9BAAC5]">
          No scan records match your filters.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isHigh = item.classification === "PHISHING / HIGH RISK";
            const isMed = item.classification === "SUSPICIOUS";
            const clr = isHigh
              ? "border-[#FF4567]/45 bg-[#FF4567]/12 text-[#FF4567]"
              : isMed
              ? "border-[#FFB547]/45 bg-[#FFB547]/12 text-[#FFB547]"
              : "border-[#16D9A0]/45 bg-[#16D9A0]/12 text-[#16D9A0]";

            return (
              <div
                key={item.scan_id}
                className="glass-panel flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#00E5FF]">{item.scan_code}</span>
                    <span className="rounded bg-[#111C33] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#9BAAC5]">
                      {item.scan_type} • {item.channel}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${clr}`}>
                      {item.classification} ({item.risk_score}/100)
                    </span>
                    {item.is_demo && (
                      <span className="rounded bg-[#FFB547]/20 px-2 py-0.5 text-[10px] font-bold text-[#FFB547]">
                        DEMO SAMPLE
                      </span>
                    )}
                  </div>
                  <p className="truncate font-mono text-xs text-[#F4F7FF]">{item.redacted_preview}</p>
                  <p className="text-[11px] text-[#9BAAC5]">
                    {item.model_name} • {new Date(item.created_at).toLocaleString()}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setInspected(item)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#287BFF]/35 bg-[#287BFF]/15 px-3 py-1.5 text-xs font-semibold text-[#93C5FD] hover:bg-[#287BFF]/25"
                  >
                    <Eye className="h-3.5 w-3.5" /> Inspect
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/assistant?scanId=${encodeURIComponent(item.scan_id)}`)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/12 px-3 py-1.5 text-xs font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/20"
                  >
                    <Bot className="h-3.5 w-3.5" /> Ask AI
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(item)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#905CFF]/35 bg-[#905CFF]/15 px-3 py-1.5 text-xs font-semibold text-[#C4B5FD] hover:bg-[#905CFF]/25"
                  >
                    <FileDown className="h-3.5 w-3.5" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.scan_id)}
                    className="rounded-xl border border-[#FF4567]/30 p-1.5 text-[#FF4567] hover:bg-[#FF4567]/15"
                    aria-label="Delete scan"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detailed Inspect Modal */}
      {inspected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#00E5FF]/30 bg-[#050816] p-5 sm:p-6">
            <button
              type="button"
              onClick={() => setInspected(null)}
              className="sticky float-right top-0 z-10 rounded-xl border border-[#287BFF]/30 bg-[#0B1225] p-2 text-[#9BAAC5] hover:text-white"
              aria-label="Close inspection modal"
            >
              <X className="h-4 w-4" />
            </button>
            <ScanResultView result={inspected} rawInput={inspected.stored_content || undefined} />
          </div>
        </div>
      )}
    </div>
  );
};
