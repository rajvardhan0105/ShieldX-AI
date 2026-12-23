/** Typed API & SSE streaming client for ShieldX AI backend. */

export interface UserPublic {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_demo_account: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserPublic;
}

export interface UserSettings {
  theme: "dark" | "light";
  language: "en" | "hi" | "es" | "fr";
  email_notifications: boolean;
  high_risk_alerts: boolean;
  store_scan_content: boolean;
  risk_low_max: number;
  risk_medium_max: number;
  updated_at: string;
}

export interface GenAIExplanation {
  simple_summary: string;
  reason_for_classification: string;
  suspicious_phrases: string[];
  possible_phishing_techniques: string[];
  evidence_from_message: string[];
  potential_consequences: string[];
  recommended_actions: string[];
  uncertainty_and_limitations: string;
  provider: string;
  model: string;
  is_fallback: boolean;
}

export interface ScanResult {
  scan_id: string;
  scan_code: string;
  scan_type: "message" | "url";
  channel: string;
  classification: "SAFE / LIKELY SAFE" | "SUSPICIOUS" | "PHISHING / HIGH RISK";
  risk_band: string;
  risk_score: number;
  ml_probability: number | null;
  ml_confidence: number | null;
  confidence_calibrated: boolean;
  model_name: string;
  model_benchmark_note?: string | null;
  redacted_preview: string;
  stored_content?: string | null;
  indicators: Record<string, any>;
  genai_explanation: GenAIExplanation;
  thresholds_used: { low_max: number; medium_max: number };
  safety_disclaimer: string;
  is_demo: boolean;
  created_at: string;
}

export interface BatchUrlScanItem {
  url: string;
  scan_id?: string | null;
  scan_code?: string | null;
  classification: "SAFE / LIKELY SAFE" | "SUSPICIOUS" | "PHISHING / HIGH RISK";
  risk_band: string;
  risk_score: number;
  heuristic_score: number;
  ml_probability: number | null;
  indicator_count: number;
  top_indicator?: string | null;
  is_internal_ssrf_target: boolean;
  network_requests_made: number;
}

export interface BatchUrlScanResponse {
  total: number;
  safe_count: number;
  suspicious_count: number;
  phishing_count: number;
  avg_risk_score: number;
  items: BatchUrlScanItem[];
}

export interface ScanStreamEvent {
  stage: string;
  step: number;
  total_steps: number;
  label: string;
  detail: string;
  timestamp_ms: number;
  result?: ScanResult;
}

export interface EngineStatus {
  engine_ready: boolean;
  banner_text: string;
  services: {
    database: { ready: boolean; backend: string };
    ml_engine: {
      ready: boolean;
      phishing_model_loaded: boolean;
      uci_sms_model_loaded: boolean;
      url_model_loaded: boolean;
      trained_at_utc?: string;
      phishing_model_name?: string;
      uci_sms_model_name?: string;
      url_model_name?: string;
    };
    url_analyzer: { ready: boolean; ssrf_safe_offline: boolean };
    genai_engine: {
      available: boolean;
      provider: string;
      model: string | null;
      reason: string;
    };
  };
  timestamp_utc: string;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  provider: string;
  is_fallback: boolean;
  related_scan_id?: string | null;
  created_at: string;
}

export interface AssistantSession {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  messages: AssistantMessage[];
}

export interface InlineScanSummary {
  tool: string;
  target: string;
  classification: "SAFE / LIKELY SAFE" | "SUSPICIOUS" | "PHISHING / HIGH RISK";
  risk_band: string;
  risk_score: number;
  ml_probability: number | null;
  model_name: string;
  indicators: string[];
  embedded_urls?: string[];
  ssrf_safe_offline?: boolean;
}

export interface AssistantChatResponse {
  session_id: string;
  title: string;
  reply: AssistantMessage;
  follow_up_suggestions: string[];
  latest_scan_used: string | null;
  inline_scan?: InlineScanSummary | null;
}

export interface AssistantStreamEvent {
  type: "stage" | "inline_scan" | "token" | "reset" | "done";
  label?: string;
  text?: string;
  provider?: string;
  model?: string;
  inline_scan?: InlineScanSummary;
  response?: AssistantChatResponse;
}

export interface AiOverview {
  ml_engine: EngineStatus["services"]["ml_engine"] & { load_error?: string | null };
  llm_status: EngineStatus["services"]["genai_engine"] & { available_models?: string[] };
  config: {
    llm_provider: "auto" | "ollama" | "gemini" | "openai" | "disabled";
    llm_timeout_seconds: number;
    ollama_base_url: string;
    ollama_model: string;
    openai_base_url: string;
    openai_model: string;
    has_openai_key: boolean;
    openai_key_hint: string | null;
    gemini_model: string;
    has_gemini_key: boolean;
    gemini_key_hint: string | null;
  };
  ollama: {
    cli_installed: boolean;
    running: boolean;
    installed_models: Array<{
      name: string;
      size_gb: number;
      parameter_size?: string;
      modified_at?: string;
    }>;
    recommended_catalog: Array<{
      tag: string;
      label: string;
      size: string;
      speed: string;
      description: string;
    }>;
  };
  user_role: string;
}

const API_BASE = "/api";

function getStoredToken(): string | null {
  return localStorage.getItem("shieldx_token");
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem("shieldx_token", token);
  } else {
    localStorage.removeItem("shieldx_token");
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch {
    throw new Error("Cannot reach ShieldX AI backend. Make sure the backend server is running.");
  }

  if (!res.ok) {
    let msg =
      res.status >= 500
        ? `Server error (${res.status}). Ensure ShieldX AI backend on port 8000 is running.`
        : `Request failed (${res.status})`;
    try {
      const text = await res.text();
      if (text) {
        try {
          const errBody = JSON.parse(text);
          msg = errBody.detail || errBody.message || msg;
        } catch {
          if (text.length < 220 && !text.startsWith("<")) {
            msg = text;
          }
        }
      }
    } catch {
      // keep friendly error
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export const api = {
  getStatus: () => request<EngineStatus>("/status"),

  // Auth
  register: (email: string, full_name: string, password: string) =>
    request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, full_name, password }),
    }),
  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<{ message: string }>("/auth/logout", { method: "POST" }),
  getMe: () => request<UserPublic>("/auth/me"),
  updateProfile: (full_name: string) =>
    request<UserPublic>("/auth/profile", {
      method: "PUT",
      body: JSON.stringify({ full_name }),
    }),

  // Settings
  getSettings: () => request<UserSettings>("/settings"),
  updateSettings: (payload: Partial<UserSettings>) =>
    request<UserSettings>("/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getDiagnostics: () => request<Record<string, any>>("/settings/diagnostics"),

  // Scans
  scanMessage: (
    message: string,
    channel: string,
    save_to_history = true,
    retain_content_override?: boolean
  ) =>
    request<ScanResult>("/scans/message", {
      method: "POST",
      body: JSON.stringify({
        message,
        channel,
        save_to_history,
        retain_content_override,
      }),
    }),

  scanMessageStream: async (
    payload: {
      message: string;
      channel: string;
      save_to_history?: boolean;
      retain_content_override?: boolean;
    },
    onEvent: (ev: ScanStreamEvent) => void
  ): Promise<ScanResult> => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/scans/message/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    if (!res.ok || !res.body) {
      let msg = `Stream request failed (${res.status})`;
      try {
        const err = await res.json();
        msg = err.detail || msg;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalResult: ScanResult | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";
      for (const chunk of parts) {
        const line = chunk
          .split("\n")
          .find((l) => l.startsWith("data: "));
        if (!line) continue;
        const parsed = JSON.parse(line.slice(6)) as ScanStreamEvent;
        onEvent(parsed);
        if (parsed.result) {
          finalResult = parsed.result;
        }
      }
    }

    if (!finalResult) {
      throw new Error("Scan stream completed without a final result.");
    }
    return finalResult;
  },

  scanUrl: (url: string, save_to_history = true, retain_content_override?: boolean) =>
    request<ScanResult>("/scans/url", {
      method: "POST",
      body: JSON.stringify({ url, save_to_history, retain_content_override }),
    }),

  scanUrlsBatch: (urls: string[], save_to_history = false) =>
    request<BatchUrlScanResponse>("/scans/url/batch", {
      method: "POST",
      body: JSON.stringify({ urls, save_to_history }),
    }),

  exportHistory: async (params: {
    format: "csv" | "json";
    search?: string;
    scan_type?: string;
    classification?: string;
    sort?: string;
    include_demo?: boolean;
  }) => {
    const token = getStoredToken();
    const qs = new URLSearchParams();
    qs.set("format", params.format);
    if (params.search) qs.set("search", params.search);
    if (params.scan_type) qs.set("scan_type", params.scan_type);
    if (params.classification) qs.set("classification", params.classification);
    if (params.sort) qs.set("sort", params.sort);
    if (params.include_demo !== undefined) qs.set("include_demo", String(params.include_demo));
    const res = await fetch(`${API_BASE}/scans/export?${qs.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
    if (!res.ok) {
      throw new Error(`Failed to export ${params.format.toUpperCase()} history.`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ShieldX_History.${params.format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  getHistory: (params: {
    search?: string;
    scan_type?: string;
    classification?: string;
    sort?: string;
    include_demo?: boolean;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.scan_type) qs.set("scan_type", params.scan_type);
    if (params.classification) qs.set("classification", params.classification);
    if (params.sort) qs.set("sort", params.sort);
    if (params.include_demo !== undefined) qs.set("include_demo", String(params.include_demo));
    if (params.limit) qs.set("limit", String(params.limit));
    return request<{ total: number; items: ScanResult[] }>(`/scans/history?${qs.toString()}`);
  },
  getScan: (scanId: string) => request<ScanResult>(`/scans/${scanId}`),
  deleteScan: (scanId: string) => request<{ deleted: boolean }>(`/scans/${scanId}`, { method: "DELETE" }),
  clearHistory: (demo_only = false) =>
    request<{ deleted_count: number }>(`/scans?demo_only=${demo_only}`, { method: "DELETE" }),

  // Analytics
  getOverview: (timeframe = "all", include_demo = true) =>
    request<Record<string, any>>(
      `/analytics/overview?timeframe=${timeframe}&include_demo=${include_demo}`
    ),
  seedDemoScans: () =>
    request<{ inserted_count: number; message: string }>("/analytics/demo-seed", {
      method: "POST",
    }),
  getMlMetrics: () => request<{ available: boolean; metrics?: any; message?: string }>("/analytics/ml-metrics"),

  // Assistant
  getSuggestions: () => request<{ suggestions: string[] }>("/assistant/suggestions"),
  getSessions: () => request<{ sessions: AssistantSession[] }>("/assistant/sessions"),
  sendChat: (
    message: string,
    session_id?: string | null,
    include_latest_scan_context = true,
    scan_id?: string | null
  ) =>
    request<AssistantChatResponse>("/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ message, session_id, include_latest_scan_context, scan_id }),
    }),
  chatStream: async (
    payload: {
      message: string;
      session_id?: string | null;
      scan_id?: string | null;
      include_latest_scan_context?: boolean;
    },
    onEvent: (ev: AssistantStreamEvent) => void
  ): Promise<AssistantChatResponse> => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/assistant/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    if (!res.ok || !res.body) {
      let msg = `Chat stream failed (${res.status})`;
      try {
        const err = await res.json();
        msg = err.detail || msg;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalRes: AssistantChatResponse | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";
      for (const chunk of parts) {
        const line = chunk.split("\n").find((l) => l.startsWith("data: "));
        if (!line) continue;
        const parsed = JSON.parse(line.slice(6)) as AssistantStreamEvent;
        onEvent(parsed);
        if (parsed.type === "done" && parsed.response) {
          finalRes = parsed.response;
        }
      }
    }
    if (!finalRes) {
      throw new Error("Assistant stream completed without final payload.");
    }
    return finalRes;
  },
  deleteChatSession: (sessionId: string) =>
    request<{ deleted: boolean }>(`/assistant/sessions/${sessionId}`, { method: "DELETE" }),
  clearChatSessions: () => request<{ deleted_sessions: number }>("/assistant/sessions", { method: "DELETE" }),

  // AI Engine Install & Run Management
  getAiOverview: () => request<AiOverview>("/ai/overview"),
  updateAiConfig: (payload: Record<string, any>) =>
    request<{ config: AiOverview["config"]; llm_status: AiOverview["llm_status"] }>("/ai/config", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  testAiStack: () =>
    request<{
      ml_ok: boolean;
      ml_latency_ms: number;
      ml_sample?: { classification: string; risk_score: number; model_name: string } | null;
      llm_ok: boolean;
      llm_provider: string;
      llm_model: string | null;
      llm_latency_ms: number;
      preview: string;
      error?: string | null;
    }>("/ai/test", { method: "POST" }),
  startOllama: () =>
    request<{ started: boolean; already_running: boolean; models: any[] }>("/ai/ollama/start", {
      method: "POST",
    }),
  pullOllamaModelStream: async (
    model: string,
    onEvent: (ev: { status: string; percent?: number | null; error?: string; done?: boolean; model?: string }) => void
  ): Promise<void> => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/ai/ollama/pull`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
      body: JSON.stringify({ model }),
    });
    if (!res.ok || !res.body) {
      let msg = `Model install failed (${res.status})`;
      try {
        const err = await res.json();
        msg = err.detail || msg;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";
      for (const chunk of parts) {
        const line = chunk.split("\n").find((l) => l.startsWith("data: "));
        if (!line) continue;
        onEvent(JSON.parse(line.slice(6)));
      }
    }
  },
  retrainMlStream: async (
    onEvent: (ev: { stage: string; message?: string; error?: string; done?: boolean }) => void
  ): Promise<void> => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/ai/ml/retrain`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
    });
    if (!res.ok || !res.body) {
      throw new Error(`ML training failed (${res.status})`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";
      for (const chunk of parts) {
        const line = chunk.split("\n").find((l) => l.startsWith("data: "));
        if (!line) continue;
        onEvent(JSON.parse(line.slice(6)));
      }
    }
  },

  // PDF Report Download
  downloadPdfReport: async (scanId: string, scanCode: string) => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/reports/${scanId}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
    if (!res.ok) {
      throw new Error("Failed to download PDF report.");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ShieldX_Audit_${scanCode}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
