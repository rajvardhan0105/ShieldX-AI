import React from "react";
import { AlertTriangle, Lock, Unlock, ShieldCheck } from "lucide-react";

interface UrlAnatomyProps {
  anatomy: {
    scheme: string;
    userinfo?: string | null;
    subdomains: string[];
    root_domain: string;
    tld: string;
    port?: number | null;
    path: string;
    query_params: Record<string, string[]>;
    fragment?: string | null;
    suspicious_portions: string[];
  };
  httpsAvailable: boolean;
}

export const UrlAnatomyDiagram: React.FC<UrlAnatomyProps> = ({
  anatomy,
  httpsAvailable,
}) => {
  const susp = new Set(anatomy.suspicious_portions || []);

  const Segment: React.FC<{
    label: string;
    value: string;
    flagged?: boolean;
    tone?: "cyan" | "blue" | "purple" | "red";
  }> = ({ label, value, flagged, tone = "blue" }) => {
    const baseStyle = flagged
      ? "border-[#FF4567]/60 bg-[#FF4567]/12 text-[#FF4567]"
      : tone === "cyan"
      ? "border-[#00E5FF]/35 bg-[#00E5FF]/10 text-[#00E5FF]"
      : tone === "purple"
      ? "border-[#905CFF]/35 bg-[#905CFF]/10 text-[#C4B5FD]"
      : "border-[#287BFF]/35 bg-[#287BFF]/10 text-[#93C5FD]";

    return (
      <div className={`flex flex-col rounded-xl border px-3 py-2.5 ${baseStyle}`}>
        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider opacity-85">
          <span>{label}</span>
          {flagged && <AlertTriangle className="h-3 w-3 text-[#FF4567]" />}
        </div>
        <span className="mt-1 break-all font-mono text-xs font-semibold text-[#F4F7FF] dark:text-[#F4F7FF]">
          {value}
        </span>
      </div>
    );
  };

  const querySummary =
    Object.keys(anatomy.query_params || {}).length > 0
      ? Object.entries(anatomy.query_params)
          .map(([k, v]) => `${k}=${v.join(",")}`)
          .join("&")
      : "None";

  return (
    <div className="glass-panel rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#00E5FF]">
            Visual URL Anatomy Diagram
          </h3>
          <p className="text-xs text-[#9BAAC5]">
            Structural breakdown — flagged components are highlighted in threat red
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              httpsAvailable
                ? "border-[#16D9A0]/40 bg-[#16D9A0]/10 text-[#16D9A0]"
                : "border-[#FFB547]/40 bg-[#FFB547]/10 text-[#FFB547]"
            }`}
          >
            {httpsAvailable ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            {httpsAvailable ? "TLS/HTTPS Present (Not Proof of Trust)" : "Unencrypted HTTP"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2.5 py-1 text-xs font-medium text-[#00E5FF]">
            <ShieldCheck className="h-3.5 w-3.5" />
            SSRF-Safe Offline Parse
          </span>
        </div>
      </div>

      {/* Horizontal Flow Ribbon */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Segment
          label="Protocol Scheme"
          value={`${anatomy.scheme}://`}
          flagged={susp.has("scheme")}
          tone="cyan"
        />
        {anatomy.userinfo && (
          <Segment
            label="Userinfo (@ Spoof)"
            value={`${anatomy.userinfo}@`}
            flagged={true}
            tone="red"
          />
        )}
        <Segment
          label="Subdomains"
          value={anatomy.subdomains.length > 0 ? anatomy.subdomains.join(".") : "(none)"}
          flagged={susp.has("subdomain")}
          tone="purple"
        />
        <Segment
          label="Root Domain"
          value={anatomy.root_domain || "(unknown)"}
          flagged={susp.has("domain")}
          tone="blue"
        />
        <Segment
          label="Top-Level Domain"
          value={anatomy.tld ? `.${anatomy.tld}` : "(IP / none)"}
          flagged={susp.has("tld")}
          tone="cyan"
        />
        <Segment
          label="Resource Path"
          value={anatomy.path || "/"}
          flagged={susp.has("path")}
          tone="purple"
        />
        <Segment
          label="Query Parameters"
          value={querySummary}
          flagged={susp.has("query")}
          tone="blue"
        />
        {anatomy.port && (
          <Segment label="Explicit Port" value={String(anatomy.port)} flagged={true} tone="red" />
        )}
      </div>
    </div>
  );
};
