# ShieldX AI — Generative AI Cybersecurity & Phishing Intelligence Platform

**Team ID:** `<ENTER_TEAM_ID>`

**Project ID:** `<ENTER_PROJECT_ID>`

**Project Overview:**
ShieldX AI ("Think Smarter. Detect Faster. Stay Protected.") is a full-stack Generative AI cybersecurity and phishing intelligence platform designed to detect, analyze, and explain SMS smishing, WhatsApp lures, phishing emails, and malicious URLs in real time. The platform separates calibrated Machine Learning classification from Generative AI explanation so every verdict is backed by quantitative probability scores and deterministic evidence rather than ungrounded LLM guesses. Its ML engine runs three dedicated Scikit-learn pipelines—a primary Phishing Email & Smishing Classifier (`Calibrated Linear SVM`, 98.30% holdout test accuracy, 0.998 ROC-AUC across 19,990 deduplicated records), a URL Threat Classifier (`Calibrated Linear SVM`, 96.71% test accuracy across a 120,000-URL stratified sample), and an independent UCI SMS Spam Benchmark (`Multinomial Naive Bayes`, 99.22% test accuracy) kept distinct from targeted phishing. For link inspection, a zero-network SSRF-safe static analyzer dissects URL anatomy, Punycode/Unicode homographs, raw IP literals, URL shorteners, and brand lookalikes without making any outbound network requests. Above the ML and heuristic layers, a prompt-injection-hardened GenAI engine (supporting local Ollama, Google Gemini, OpenAI-compatible APIs, and deterministic evidence fallback) generates 8-part plain-language explanations, powers the streaming **Pord AI** agentic cybersecurity copilot, and exports branded audit PDF reports via ReportLab, built with FastAPI, SQLite, Argon2id/JWT authentication, and a React 18 + TypeScript + Tailwind CSS + Recharts command center.

**Project Objective:**
- Detect phishing emails, SMS smishing, WhatsApp social-engineering lures, and deceptive URLs with high-recall calibrated ML models while keeping general commercial spam separated from credential phishing.
- Perform zero-network, SSRF-safe URL structural and homograph analysis (0 outbound HTTP requests or DNS lookups) with visual URL anatomy breakdowns.
- Translate technical ML scores and extracted indicators into clear, actionable, multilingual (`en`, `hi`, `es`, `fr`) Generative AI security explanations defended against prompt injection via nonce-isolated untrusted data boundaries.
- Provide an interactive **Pord AI** streaming assistant with automatic inline ML/URL tool invocation, real-time 7-stage SSE scan progress, privacy-first PII-redacted scan history, live threat analytics, and audit-grade PDF report downloads.
- Deliver effortless local deployment with one-click desktop **Install & Run** launchers, PWA installability, and an in-app AI Engine Studio to manage local Ollama or cloud LLM providers.

**Conclusion:**
ShieldX AI demonstrates how classical calibrated Machine Learning, deterministic cybersecurity heuristics, and prompt-hardened Generative AI can work together safely in a production-style Security Operations Center (SOC) platform. By locking primary threat scores to validated ML classifiers (`98.30%` message phishing accuracy and `96.71%` URL threat accuracy), enforcing strict offline URL parsing, redacting PII by default, and grounding every GenAI explanation and **Pord AI** response in verified indicators, the system empowers everyday users and analysts to spot modern phishing attacks faster, understand the exact manipulation techniques involved, and take safe defensive action.

**Team Members Details:**

| S.No. | SIC ID | Name of Student/Member | Email ID for GitHub | Role in Project |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `<SIC_ID_1>` | `<Member_1_Name>` | `<member1@example.com>` | `<Role_1>` |
| 2 | `<SIC_ID_2>` | `<Member_2_Name>` | `<member2@example.com>` | `<Role_2>` |
| 3 | `<SIC_ID_3>` | `<Member_3_Name>` | `<member3@example.com>` | `<Role_3>` |
| 4 | `<SIC_ID_4>` | `<Member_4_Name>` | `<member4@example.com>` | `<Role_4>` |

---

## 1-Click Install & Run (Windows)

### Option A: Desktop GUI Launcher (Recommended)
Double-click **`Install_and_Run.bat`** (or run `python ShieldX_Launcher.py`).  
The desktop control center gives you dedicated buttons for:
- **INSTALL** — Sets up `.env`, installs Python & npm dependencies, verifies/trains ML models, and builds the frontend.
- **RUN** — Starts Ollama (if installed), launches the FastAPI backend (`:8000`) + React UI (`:5173`), and opens the app in your browser.
- **RUN (PHONE / WI-FI)** — Builds the frontend if needed, starts the single-port server on `0.0.0.0:8000`, and prints the exact Wi-Fi URL for your phone.
- **INSTALL & RUN ALL** — Full end-to-end install and launch in one click.
- **Install AI Model (Ollama Pull)** — Pulls lightweight or specialist local AI models (`llama3.2:1b`, `llama3.2:3b`, `qwen2.5:3b`, `phishguard-ai:latest`, `llama3:latest`).

### Option B: CLI Batch Scripts
- Install dependencies & build frontend: `install.bat` (or `Install_and_Run.bat --cli`)
- Run servers & open browser: `run.bat`
- Run for phone / same Wi-Fi (single port `:8000`): `run_mobile.bat`

### Option C: In-App Install & Run Studio
Inside the web app, click **Install App** or **Install & Run AI** (in the Landing Page, Sidebar, or **Settings → AI Engine Studio**) to:
- Install ShieldX AI as a standalone browser/desktop PWA.
- Start local Ollama, install new AI models with a live progress bar, switch between **Ollama**, **Google Gemini**, and **OpenAI-compatible** providers, test AI latency, and retrain ML models.

---

## Run on Phone (Android / iPhone)

ShieldX AI runs its Python/ML/FastAPI backend on your PC or a server, and your phone connects to the mobile-ready web app / PWA.

### Same Wi-Fi (1-Click)
1. Double-click **`run_mobile.bat`** (or click **RUN (PHONE / WI-FI)** in `ShieldX_Launcher.py`).
2. Allow Python / port `8000` in Windows Defender Firewall if prompted.
3. On your phone (same Wi-Fi), open the printed **`http://<YOUR_PC_IP>:8000`** URL in Chrome (Android) or Safari (iPhone).
4. Tap the browser menu → **Add to Home Screen** (includes proper Android & iOS PWA icons).

### Full HTTPS PWA Install / Access Anywhere
Expose `http://127.0.0.1:8000` over HTTPS using a tunnel such as Cloudflare Tunnel (`cloudflared tunnel --url http://127.0.0.1:8000`) or `ngrok http 8000`, then open the `https://...` URL on your phone and tap **Install App** / **Add to Home Screen**.

---

## Clone from GitHub

```bash
git clone https://github.com/rajvardhan0105/ShieldX-AI.git
cd ShieldX-AI
Install_and_Run.bat
```

---

## Demo Account
- **Email:** `analyst@shieldx.ai`
- **Password:** `ShieldX@2026!` (or click **"Sign In with Labeled Demo Analyst Account"** on `/auth`).
