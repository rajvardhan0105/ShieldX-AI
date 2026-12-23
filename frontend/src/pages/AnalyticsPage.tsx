import React, { useEffect, useState } from "react";
import { BarChart3, Cpu, Database, Layers } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../services/api";
import { CardSkeleton } from "../components/Skeletons";
import { useToast } from "../context/ToastContext";

type SuiteKey = "phishing_message" | "uci_sms_spam" | "url_threat";

export const AnalyticsPage: React.FC = () => {
  const [tab, setTab] = useState<"telemetry" | "ml">("telemetry");
  const [overview, setOverview] = useState<Record<string, any> | null>(null);
  const [mlMetrics, setMlMetrics] = useState<Record<string, any> | null>(null);
  const [suite, setSuite] = useState<SuiteKey>("phishing_message");
  const [loading, setLoading] = useState(true);
  const { pushToast } = useToast();

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.getOverview("all", true), api.getMlMetrics()])
      .then(([ov, ml]) => {
        if (!active) return;
        setOverview(ov);
        setMlMetrics(ml.available ? ml.metrics : null);
      })
      .catch((err: any) => {
        if (active) pushToast(err.message || "Failed to load analytics", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const charts = overview?.charts || {};
  const activeSuite = mlMetrics?.suites?.[suite];
  const selected = activeSuite?.selected_model;
  const cm = selected?.test_metrics?.confusion_matrix;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00E5FF]">
            Threat Analytics & Benchmarks
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            SOC Telemetry & Genuine ML Evaluation
          </h1>
        </div>

        <div className="flex rounded-xl border border-[#287BFF]/30 bg-[#0B1225]/80 p-1">
          <button
            type="button"
            onClick={() => setTab("telemetry")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === "telemetry" ? "bg-[#287BFF] text-white" : "text-[#9BAAC5] hover:text-white"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" /> Scan Telemetry
          </button>
          <button
            type="button"
            onClick={() => setTab("ml")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === "ml" ? "bg-[#287BFF] text-white" : "text-[#9BAAC5] hover:text-white"
            }`}
          >
            <Cpu className="h-3.5 w-3.5" /> ML Evaluation Suite
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <CardSkeleton lines={5} />
          <CardSkeleton lines={5} />
        </div>
      ) : tab === "telemetry" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Risk Distribution */}
          <div className="glass-panel rounded-2xl p-5">
            <h2 className="font-display text-base font-bold">Risk Score Band Distribution</h2>
            <p className="text-xs text-[#9BAAC5]">Low (0-29) • Medium (30-69) • High (70-100)</p>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.risk_distribution || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(155,170,197,0.14)" />
                  <XAxis dataKey="band" stroke="#9BAAC5" fontSize={11} />
                  <YAxis stroke="#9BAAC5" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B1225",
                      borderColor: "rgba(0,229,255,0.35)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    {(charts.risk_distribution || []).map((entry: any, i: number) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Channel Comparison */}
          <div className="glass-panel rounded-2xl p-5">
            <h2 className="font-display text-base font-bold">Channel Threat Comparison</h2>
            <p className="text-xs text-[#9BAAC5]">Safe vs Suspicious vs Phishing by Channel</p>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.channel_comparison || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(155,170,197,0.14)" />
                  <XAxis dataKey="channel" stroke="#9BAAC5" fontSize={11} />
                  <YAxis stroke="#9BAAC5" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B1225",
                      borderColor: "rgba(0,229,255,0.35)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="phishing" stackId="a" fill="#FF4567" name="Phishing" />
                  <Bar dataKey="suspicious" stackId="a" fill="#FFB547" name="Suspicious" />
                  <Bar dataKey="safe" stackId="a" fill="#16D9A0" name="Safe" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top Indicators */}
          <div className="glass-panel rounded-2xl p-5">
            <h2 className="font-display text-base font-bold">Top Triggered Risk Indicators</h2>
            <p className="text-xs text-[#9BAAC5]">Most frequent phrases and structural URL anomalies</p>
            <div className="mt-4 space-y-2.5">
              {(charts.top_indicators || []).length === 0 ? (
                <p className="py-8 text-center text-xs text-[#9BAAC5]">No indicators triggered yet.</p>
              ) : (
                (charts.top_indicators || []).map((item: any) => (
                  <div key={item.keyword} className="flex items-center justify-between rounded-xl border border-[#287BFF]/20 bg-[#050816]/65 px-3.5 py-2 text-xs">
                    <span className="font-mono text-[#F4F7FF]">{item.keyword}</span>
                    <span className="rounded-full bg-[#00E5FF]/15 px-2.5 py-0.5 font-mono font-bold text-[#00E5FF]">
                      {item.count}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Threat Categories */}
          <div className="glass-panel rounded-2xl p-5">
            <h2 className="font-display text-base font-bold">Attack Category Breakdown</h2>
            <p className="text-xs text-[#9BAAC5]">Observed social-engineering & URL threat tactics</p>
            <div className="mt-4 space-y-2.5">
              {(charts.threat_categories || []).length === 0 ? (
                <p className="py-8 text-center text-xs text-[#9BAAC5]">No threat categories recorded yet.</p>
              ) : (
                (charts.threat_categories || []).map((cat: any) => (
                  <div key={cat.category} className="flex items-center justify-between rounded-xl border border-[#905CFF]/25 bg-[#050816]/65 px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[#F4F7FF]">{cat.category}</span>
                    <span className="rounded-full bg-[#905CFF]/20 px-2.5 py-0.5 font-mono font-bold text-[#C4B5FD]">
                      {cat.count} scans
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : !mlMetrics ? (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#9BAAC5]">
          Training metrics unavailable. Run the ML training pipeline in Settings → AI Studio.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Suite Picker */}
          <div className="flex flex-wrap gap-2">
            {[
              { key: "phishing_message" as SuiteKey, label: "Phishing Email & Smishing (Primary)" },
              { key: "url_threat" as SuiteKey, label: "URL Threat Detector" },
              { key: "uci_sms_spam" as SuiteKey, label: "UCI SMS Spam Benchmark (Distinct)" },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setSuite(item.key)}
                className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                  suite === item.key
                    ? "border-[#00E5FF]/50 bg-[#00E5FF]/15 text-[#00E5FF]"
                    : "border-[#287BFF]/25 bg-[#0B1225]/70 text-[#9BAAC5] hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {activeSuite && selected && (
            <>
              {/* Dataset Provenance & Selected Winner */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="glass-panel rounded-2xl p-5 lg:col-span-6">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
                    <Database className="h-4 w-4" /> Dataset & Splits
                  </div>
                  <p className="mt-2 text-sm font-bold">{activeSuite.dataset.name}</p>
                  <p className="mt-1 text-xs text-[#9BAAC5]">{activeSuite.dataset.label_definition}</p>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl border border-[#287BFF]/20 bg-[#050816]/70 p-2.5">
                      <p className="text-[11px] text-[#9BAAC5]">Train (70%)</p>
                      <p className="mt-1 font-mono font-bold">{activeSuite.splits.train_count.toLocaleString()}</p>
                    </div>
                    <div className="rounded-xl border border-[#287BFF]/20 bg-[#050816]/70 p-2.5">
                      <p className="text-[11px] text-[#9BAAC5]">Validation (15%)</p>
                      <p className="mt-1 font-mono font-bold">{activeSuite.splits.validation_count.toLocaleString()}</p>
                    </div>
                    <div className="rounded-xl border border-[#287BFF]/20 bg-[#050816]/70 p-2.5">
                      <p className="text-[11px] text-[#9BAAC5]">Holdout Test (15%)</p>
                      <p className="mt-1 font-mono font-bold">{activeSuite.splits.test_count.toLocaleString()}</p>
                    </div>
                  </div>
                </div>

                <div className="glass-panel-glow rounded-2xl p-5 lg:col-span-6">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#16D9A0]">
                      <Layers className="h-4 w-4" /> Selected Champion Model
                    </span>
                    <span className="rounded-full border border-[#16D9A0]/40 bg-[#16D9A0]/15 px-2.5 py-0.5 font-mono text-[11px] text-[#16D9A0]">
                      {selected.best_hyperparams}
                    </span>
                  </div>
                  <p className="mt-2 font-display text-xl font-bold">{selected.model_name}</p>
                  <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {[
                      { label: "Accuracy", val: selected.test_metrics.accuracy },
                      { label: "Precision", val: selected.test_metrics.precision },
                      { label: "Recall", val: selected.test_metrics.recall },
                      { label: "F1 Score", val: selected.test_metrics.f1_score },
                    ].map((m) => (
                      <div key={m.label} className="rounded-xl border border-[#287BFF]/25 bg-[#050816]/75 p-2.5 text-center">
                        <p className="text-[11px] text-[#9BAAC5]">{m.label}</p>
                        <p className="mt-1 font-mono text-sm font-bold text-[#00E5FF]">
                          {(m.val * 100).toFixed(2)}%
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Confusion Matrix & Precision-Recall Curve */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {cm && (
                  <div className="glass-panel rounded-2xl p-5 lg:col-span-5">
                    <h3 className="font-display text-base font-bold">Holdout Test Confusion Matrix</h3>
                    <p className="text-xs text-[#9BAAC5]">
                      ROC-AUC: {selected.test_metrics.roc_auc} • PR-AUC: {selected.test_metrics.pr_auc} • Brier: {selected.test_metrics.brier_score}
                    </p>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-center">
                      <div className="rounded-xl border border-[#16D9A0]/35 bg-[#16D9A0]/10 p-4">
                        <p className="text-[11px] text-[#16D9A0]">True Negative (Safe)</p>
                        <p className="mt-1 font-mono text-2xl font-bold">{cm.tn}</p>
                      </div>
                      <div className="rounded-xl border border-[#FFB547]/35 bg-[#FFB547]/10 p-4">
                        <p className="text-[11px] text-[#FFB547]">False Positive</p>
                        <p className="mt-1 font-mono text-2xl font-bold">{cm.fp}</p>
                      </div>
                      <div className="rounded-xl border border-[#FF4567]/35 bg-[#FF4567]/10 p-4">
                        <p className="text-[11px] text-[#FF4567]">False Negative</p>
                        <p className="mt-1 font-mono text-2xl font-bold">{cm.fn}</p>
                      </div>
                      <div className="rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 p-4">
                        <p className="text-[11px] text-[#00E5FF]">True Positive (Threat)</p>
                        <p className="mt-1 font-mono text-2xl font-bold">{cm.tp}</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="glass-panel rounded-2xl p-5 lg:col-span-7">
                  <h3 className="font-display text-base font-bold">Precision-Recall Curve (Holdout Test)</h3>
                  <p className="text-xs text-[#9BAAC5]">Trade-off across classification probability thresholds</p>
                  <div className="mt-3 h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={selected.test_metrics.precision_recall_curve || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(155,170,197,0.14)" />
                        <XAxis dataKey="recall" stroke="#9BAAC5" fontSize={11} />
                        <YAxis domain={[0, 1]} stroke="#9BAAC5" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#0B1225",
                            borderColor: "rgba(0,229,255,0.35)",
                            borderRadius: "12px",
                            fontSize: "12px",
                          }}
                        />
                        <Line type="monotone" dataKey="precision" stroke="#00E5FF" strokeWidth={2.5} dot={false} name="Precision" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Model Comparison Table */}
              <div className="glass-panel overflow-x-auto rounded-2xl p-5">
                <h3 className="mb-3 font-display text-base font-bold">Algorithm Comparison (Test Set @ 0.50)</h3>
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#287BFF]/25 text-[#9BAAC5]">
                      <th className="py-2 pr-4">Model</th>
                      <th className="py-2 pr-4">Hyperparams</th>
                      <th className="py-2 pr-4">Accuracy</th>
                      <th className="py-2 pr-4">Precision</th>
                      <th className="py-2 pr-4">Recall</th>
                      <th className="py-2 pr-4">F1</th>
                      <th className="py-2 pr-4">ROC-AUC</th>
                      <th className="py-2">Brier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activeSuite.model_comparisons || []).map((c: any) => {
                      const m = c.test_metrics_at_0_50;
                      const isWinner = c.model_key === selected.model_key;
                      return (
                        <tr key={c.model_key} className="border-b border-[#287BFF]/10">
                          <td className="py-2.5 pr-4 font-semibold">
                            {c.model_name}{" "}
                            {isWinner && (
                              <span className="ml-1 rounded bg-[#16D9A0]/15 px-1.5 py-0.5 text-[10px] text-[#16D9A0]">
                                SELECTED
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-[#9BAAC5]">{c.best_hyperparams}</td>
                          <td className="py-2.5 pr-4 font-mono">{(m.accuracy * 100).toFixed(2)}%</td>
                          <td className="py-2.5 pr-4 font-mono">{(m.precision * 100).toFixed(2)}%</td>
                          <td className="py-2.5 pr-4 font-mono">{(m.recall * 100).toFixed(2)}%</td>
                          <td className="py-2.5 pr-4 font-mono text-[#00E5FF]">{(m.f1_score * 100).toFixed(2)}%</td>
                          <td className="py-2.5 pr-4 font-mono">{m.roc_auc}</td>
                          <td className="py-2.5 font-mono">{m.brier_score}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
