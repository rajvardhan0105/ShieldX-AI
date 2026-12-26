"""ShieldX AI Desktop Control Center — GUI with dedicated Install, Run, and AI Model Manager buttons."""

from __future__ import annotations

import os
import queue
import secrets
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path
import tkinter as tk
from tkinter import ttk, scrolledtext

ROOT_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = ROOT_DIR / "frontend"
MODELS_DIR = ROOT_DIR / "trained_models"
ENV_FILE = ROOT_DIR / ".env"
ENV_EXAMPLE = ROOT_DIR / ".env.example"


def _http_ok(url: str) -> bool:
    try:
        with urllib.request.urlopen(url, timeout=1.0) as resp:
            return 200 <= resp.status < 300
    except Exception:
        return False


def _port_open(host: str, port: int) -> bool:
    try:
        with socket.create_connection((host, port), timeout=0.6):
            return True
    except OSError:
        return False


def _get_lan_ip() -> str | None:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith(("127.", "169.254.")):
                return ip
    except OSError:
        pass
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith(("127.", "169.254.")):
                return ip
    except OSError:
        pass
    return None


def _find_ollama() -> str | None:
    exe = shutil.which("ollama")
    if exe:
        return exe
    local_app = os.environ.get("LOCALAPPDATA", "")
    for cand in (
        Path(local_app) / "Programs" / "Ollama" / "ollama.exe",
        Path(r"C:\Program Files\Ollama\ollama.exe"),
    ):
        if cand.exists():
            return str(cand)
    return None


class ShieldXLauncherApp:
    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.root.title("ShieldX AI — Install & Run Control Center")
        self.root.geometry("980x660")
        self.root.minsize(860, 560)
        self.root.configure(bg="#050816")

        self.log_queue: queue.Queue[str] = queue.Queue()
        self.backend_proc: subprocess.Popen | None = None
        self.frontend_proc: subprocess.Popen | None = None
        self.busy = False

        self._build_ui()
        self.root.protocol("WM_DELETE_WINDOW", self._on_close)
        self.root.after(120, self._drain_logs)
        self.root.after(300, self._refresh_status_loop)

    def _build_ui(self) -> None:
        # Header
        header = tk.Frame(self.root, bg="#0B1225", padx=20, pady=14, highlightthickness=1, highlightbackground="#1E3A8A")
        header.pack(fill="x", padx=16, pady=(14, 10))

        title_lbl = tk.Label(
            header,
            text="SHIELDX AI — INSTALL & RUN LAUNCHER",
            font=("Segoe UI", 15, "bold"),
            fg="#00E5FF",
            bg="#0B1225",
        )
        title_lbl.pack(anchor="w")

        sub_lbl = tk.Label(
            header,
            text="Generative AI Cybersecurity Platform • Local ML + Ollama / Cloud AI + Web Command Center",
            font=("Segoe UI", 9),
            fg="#9BAAC5",
            bg="#0B1225",
        )
        sub_lbl.pack(anchor="w", pady=(2, 0))

        # Status Grid
        status_frame = tk.Frame(self.root, bg="#050816")
        status_frame.pack(fill="x", padx=16, pady=(0, 10))

        self.status_labels: dict[str, tk.Label] = {}
        cards = [
            ("env", "Config (.env)"),
            ("ml", "ML Models"),
            ("fe", "Frontend Build"),
            ("ollama", "Ollama AI"),
            ("backend", "Backend :8000"),
            ("frontend", "Web UI :5173"),
        ]
        for idx, (key, title) in enumerate(cards):
            card = tk.Frame(status_frame, bg="#0B1225", padx=10, pady=8, highlightthickness=1, highlightbackground="#1D4ED8")
            card.grid(row=0, column=idx, sticky="nsew", padx=3)
            status_frame.columnconfigure(idx, weight=1)
            tk.Label(card, text=title, font=("Segoe UI", 8, "bold"), fg="#9BAAC5", bg="#0B1225").pack(anchor="w")
            lbl = tk.Label(card, text="Checking...", font=("Consolas", 9, "bold"), fg="#FFB547", bg="#0B1225")
            lbl.pack(anchor="w", pady=(2, 0))
            self.status_labels[key] = lbl

        # Primary Action Buttons (INSTALL, RUN, INSTALL & RUN, STOP, OPEN)
        btn_frame = tk.Frame(self.root, bg="#050816")
        btn_frame.pack(fill="x", padx=16, pady=(0, 10))

        btn_style = {"font": ("Segoe UI", 10, "bold"), "bd": 0, "cursor": "hand2", "padx": 16, "pady": 10}

        self.btn_install = tk.Button(
            btn_frame,
            text="INSTALL",
            bg="#0E7490",
            fg="#FFFFFF",
            activebackground="#0891B2",
            command=lambda: self._run_worker(self._task_install),
            **btn_style,
        )
        self.btn_install.pack(side="left", padx=(0, 8))

        self.btn_run = tk.Button(
            btn_frame,
            text="RUN",
            bg="#059669",
            fg="#FFFFFF",
            activebackground="#10B981",
            command=lambda: self._run_worker(self._task_run),
            **btn_style,
        )
        self.btn_run.pack(side="left", padx=(0, 8))

        self.btn_run_mobile = tk.Button(
            btn_frame,
            text="RUN (PHONE / WI-FI)",
            bg="#0891B2",
            fg="#FFFFFF",
            activebackground="#06B6D4",
            command=lambda: self._run_worker(self._task_run_mobile),
            **btn_style,
        )
        self.btn_run_mobile.pack(side="left", padx=(0, 8))

        self.btn_install_run = tk.Button(
            btn_frame,
            text="INSTALL & RUN ALL",
            bg="#287BFF",
            fg="#FFFFFF",
            activebackground="#00B4D8",
            command=lambda: self._run_worker(self._task_install_and_run),
            **btn_style,
        )
        self.btn_install_run.pack(side="left", padx=(0, 8))

        self.btn_open = tk.Button(
            btn_frame,
            text="OPEN APP",
            bg="#6D28D9",
            fg="#FFFFFF",
            activebackground="#7C3AED",
            command=self._open_browser,
            **btn_style,
        )
        self.btn_open.pack(side="left", padx=(0, 8))

        self.btn_stop = tk.Button(
            btn_frame,
            text="STOP",
            bg="#BE123C",
            fg="#FFFFFF",
            activebackground="#E11D48",
            command=self._stop_servers,
            **btn_style,
        )
        self.btn_stop.pack(side="right")

        # AI Model Installer Row
        ai_frame = tk.Frame(self.root, bg="#0B1225", padx=12, pady=10, highlightthickness=1, highlightbackground="#312E81")
        ai_frame.pack(fill="x", padx=16, pady=(0, 10))

        tk.Label(
            ai_frame,
            text="Local AI Model:",
            font=("Segoe UI", 9, "bold"),
            fg="#C4B5FD",
            bg="#0B1225",
        ).pack(side="left", padx=(0, 8))

        self.model_var = tk.StringVar(value="llama3.2:1b")
        model_combo = ttk.Combobox(
            ai_frame,
            textvariable=self.model_var,
            values=["phishguard-ai:latest", "llama3.2:1b", "llama3.2:3b", "qwen2.5:3b", "llama3:latest"],
            width=26,
        )
        model_combo.pack(side="left", padx=(0, 8))

        tk.Button(
            ai_frame,
            text="Install AI Model (Ollama Pull)",
            font=("Segoe UI", 9, "bold"),
            bg="#4F46E5",
            fg="#FFFFFF",
            bd=0,
            padx=12,
            pady=6,
            cursor="hand2",
            command=lambda: self._run_worker(self._task_pull_model),
        ).pack(side="left")

        tk.Label(
            ai_frame,
            text="Demo Login: analyst@shieldx.ai / ShieldX@2026!",
            font=("Consolas", 8),
            fg="#9BAAC5",
            bg="#0B1225",
        ).pack(side="right")

        # Console Output
        self.console = scrolledtext.ScrolledText(
            self.root,
            bg="#070B19",
            fg="#E2E8F0",
            insertbackground="#00E5FF",
            font=("Consolas", 9),
            relief="flat",
            padx=10,
            pady=10,
        )
        self.console.pack(fill="both", expand=True, padx=16, pady=(0, 14))
        self.log("ShieldX AI Launcher ready. Click INSTALL, RUN, or INSTALL & RUN ALL.")

    def log(self, msg: str) -> None:
        ts = time.strftime("%H:%M:%S")
        self.log_queue.put(f"[{ts}] {msg}\n")

    def _drain_logs(self) -> None:
        while not self.log_queue.empty():
            line = self.log_queue.get_nowait()
            self.console.insert(tk.END, line)
            self.console.see(tk.END)
        self.root.after(120, self._drain_logs)

    def _refresh_status_loop(self) -> None:
        self._set_badge("env", "Ready" if ENV_FILE.exists() else "Missing", ENV_FILE.exists())
        ml_ready = (
            (MODELS_DIR / "phishing_message_model.joblib").exists()
            and (MODELS_DIR / "url_threat_model.joblib").exists()
        )
        self._set_badge("ml", "3 Models OK" if ml_ready else "Needs Train", ml_ready)
        fe_ready = (FRONTEND_DIR / "node_modules").exists() and (FRONTEND_DIR / "dist" / "index.html").exists()
        self._set_badge("fe", "Built" if fe_ready else "Needs Install", fe_ready)
        ollama_up = _port_open("127.0.0.1", 11434)
        self._set_badge("ollama", "Online" if ollama_up else ("Installed" if _find_ollama() else "Not Found"), ollama_up)
        be_up = _port_open("127.0.0.1", 8000)
        self._set_badge("backend", "Running" if be_up else "Stopped", be_up)
        fe_up = _port_open("127.0.0.1", 5173)
        self._set_badge("frontend", "Running" if fe_up else "Stopped", fe_up)
        self.root.after(2500, self._refresh_status_loop)

    def _set_badge(self, key: str, text: str, ok: bool) -> None:
        lbl = self.status_labels.get(key)
        if lbl:
            lbl.configure(text=text, fg="#16D9A0" if ok else "#FFB547")

    def _run_worker(self, target) -> None:
        if self.busy:
            self.log("Another task is already running. Please wait...")
            return
        self.busy = True
        threading.Thread(target=self._wrapped_task, args=(target,), daemon=True).start()

    def _wrapped_task(self, target) -> None:
        try:
            target()
        except Exception as exc:
            self.log(f"ERROR: {exc}")
        finally:
            self.busy = False

    def _run_subprocess(self, cmd: list[str], cwd: Path) -> int:
        self.log(f"$ {' '.join(cmd)}")
        proc = subprocess.Popen(
            cmd,
            cwd=str(cwd),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            shell=sys.platform == "win32" and cmd[0].endswith(".cmd"),
        )
        assert proc.stdout is not None
        for line in proc.stdout:
            clean = line.rstrip()
            if clean:
                self.log(clean)
        return proc.wait()

    def _ensure_env(self) -> None:
        if not ENV_FILE.exists() and ENV_EXAMPLE.exists():
            txt = ENV_EXAMPLE.read_text(encoding="utf-8")
            txt = txt.replace(
                "change-this-to-a-64-char-cryptographically-random-secret-key",
                secrets.token_hex(32),
            )
            ENV_FILE.write_text(txt, encoding="utf-8")
            self.log("Created .env with secure random JWT_SECRET_KEY.")

    def _task_install(self) -> None:
        self.log("=== Starting ShieldX AI Installation ===")
        self._ensure_env()

        rc = self._run_subprocess([sys.executable, "-m", "pip", "install", "-r", "requirements.txt"], ROOT_DIR)
        if rc != 0:
            raise RuntimeError("Python dependency installation failed.")

        if not (MODELS_DIR / "phishing_message_model.joblib").exists() or not (MODELS_DIR / "url_threat_model.joblib").exists():
            self.log("Training ML models because trained artifacts were missing...")
            rc = self._run_subprocess([sys.executable, "-m", "backend.ml_engine.train_pipeline"], ROOT_DIR)
            if rc != 0:
                raise RuntimeError("ML pipeline training failed.")
        else:
            self.log("Trained ML artifacts already present in trained_models/.")

        npm_cmd = "npm.cmd" if sys.platform == "win32" else "npm"
        if not (FRONTEND_DIR / "node_modules").exists():
            rc = self._run_subprocess([npm_cmd, "install"], FRONTEND_DIR)
            if rc != 0:
                raise RuntimeError("Frontend npm install failed.")
        else:
            self.log("frontend/node_modules already installed.")

        rc = self._run_subprocess([npm_cmd, "run", "build"], FRONTEND_DIR)
        if rc != 0:
            raise RuntimeError("Frontend production build failed.")

        self.log("=== Installation Completed Successfully ===")

    def _ensure_ollama(self) -> None:
        if not _port_open("127.0.0.1", 11434):
            ollama_exe = _find_ollama()
            if ollama_exe:
                self.log("Starting local Ollama AI daemon...")
                kwargs = {"stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL}
                if sys.platform == "win32":
                    kwargs["creationflags"] = subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP
                subprocess.Popen([ollama_exe, "serve"], **kwargs)
                for _ in range(12):
                    if _port_open("127.0.0.1", 11434):
                        self.log("Ollama daemon is online.")
                        break
                    time.sleep(0.5)
            else:
                self.log("Ollama not detected; GenAI will use configured cloud keys or evidence fallback.")

    def _task_run(self) -> None:
        self.log("=== Launching ShieldX AI Services ===")
        self._ensure_env()
        self._ensure_ollama()

        # Start FastAPI Backend
        if not _port_open("127.0.0.1", 8000):
            self.log("Starting FastAPI Backend on http://127.0.0.1:8000 ...")
            self.backend_proc = subprocess.Popen(
                [sys.executable, "-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", "8000"],
                cwd=str(ROOT_DIR),
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
            )
            threading.Thread(target=self._pipe_reader, args=("BACKEND", self.backend_proc), daemon=True).start()
        else:
            self.log("Backend already listening on port 8000.")

        # Start Vite Frontend
        if not _port_open("127.0.0.1", 5173):
            npm_cmd = "npm.cmd" if sys.platform == "win32" else "npm"
            self.log("Starting Frontend UI on http://127.0.0.1:5173 ...")
            self.frontend_proc = subprocess.Popen(
                [npm_cmd, "run", "dev"],
                cwd=str(FRONTEND_DIR),
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                shell=sys.platform == "win32",
            )
            threading.Thread(target=self._pipe_reader, args=("FRONTEND", self.frontend_proc), daemon=True).start()
        else:
            self.log("Frontend already listening on port 5173.")

        # Wait for backend HTTP health + frontend readiness (up to 45s)
        for _ in range(90):
            if _http_ok("http://127.0.0.1:8000/api/health") and _port_open("127.0.0.1", 5173):
                break
            time.sleep(0.5)

        self.log("ShieldX AI is LIVE! Opening browser...")
        self._open_browser()

    def _task_run_mobile(self) -> None:
        self.log("=== Launching ShieldX AI in Phone / Same Wi-Fi Mode ===")
        self._ensure_env()
        self._ensure_ollama()

        if not (FRONTEND_DIR / "dist" / "index.html").exists():
            npm_cmd = "npm.cmd" if sys.platform == "win32" else "npm"
            if not (FRONTEND_DIR / "node_modules").exists():
                rc = self._run_subprocess([npm_cmd, "install"], FRONTEND_DIR)
                if rc != 0:
                    raise RuntimeError("Frontend npm install failed.")
            self.log("Building production frontend for single-port phone access...")
            rc = self._run_subprocess([npm_cmd, "run", "build"], FRONTEND_DIR)
            if rc != 0:
                raise RuntimeError("Frontend production build failed.")

        if _port_open("127.0.0.1", 8000):
            self.log("Port 8000 is already in use. Click STOP first to restart on 0.0.0.0:8000 for phone access.")
        else:
            self.log("Starting FastAPI + Built UI on http://0.0.0.0:8000 ...")
            self.backend_proc = subprocess.Popen(
                [sys.executable, "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"],
                cwd=str(ROOT_DIR),
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
            )
            threading.Thread(target=self._pipe_reader, args=("BACKEND", self.backend_proc), daemon=True).start()

        for _ in range(90):
            if _http_ok("http://127.0.0.1:8000/api/health"):
                break
            time.sleep(0.5)

        lan_ip = _get_lan_ip()
        if lan_ip:
            self.log(f"PHONE / WI-FI URL: http://{lan_ip}:8000")
        else:
            self.log("Could not auto-detect LAN IP. Run 'ipconfig' and open http://<YOUR_PC_IP>:8000")
        self.log("LOCAL PC URL: http://127.0.0.1:8000")
        self.log("Tip: Allow port 8000 in Windows Firewall if prompted; on phone use 'Add to Home Screen'.")
        webbrowser.open("http://127.0.0.1:8000")

    def _task_install_and_run(self) -> None:
        self._task_install()
        self._task_run()

    def _task_pull_model(self) -> None:
        tag = self.model_var.get().strip()
        if not tag:
            return
        exe = _find_ollama()
        if not exe:
            self.log("Ollama CLI not found. Install Ollama from https://ollama.com/download first.")
            return
        if not _port_open("127.0.0.1", 11434):
            self.log("Starting Ollama daemon before pulling model...")
            kwargs = {"stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL}
            if sys.platform == "win32":
                kwargs["creationflags"] = subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP
            subprocess.Popen([exe, "serve"], **kwargs)
            time.sleep(2.5)
        rc = self._run_subprocess([exe, "pull", tag], ROOT_DIR)
        self.log(f"Model '{tag}' install finished (exit code {rc})." if rc == 0 else f"Model pull failed ({rc}).")

    def _pipe_reader(self, label: str, proc: subprocess.Popen) -> None:
        if not proc.stdout:
            return
        for line in proc.stdout:
            clean = line.rstrip()
            if clean:
                self.log(f"[{label}] {clean}")

    def _open_browser(self) -> None:
        if _port_open("127.0.0.1", 5173):
            webbrowser.open("http://127.0.0.1:5173")
        elif _port_open("127.0.0.1", 8000):
            webbrowser.open("http://127.0.0.1:8000")
        else:
            self.log("Servers are not running yet. Click RUN first.")

    def _stop_servers(self) -> None:
        for name, proc in (("Backend", self.backend_proc), ("Frontend", self.frontend_proc)):
            if proc and proc.poll() is None:
                self.log(f"Stopping {name} process (PID {proc.pid})...")
                if sys.platform == "win32":
                    subprocess.run(["taskkill", "/F", "/T", "/PID", str(proc.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                else:
                    proc.terminate()
        self.backend_proc = None
        self.frontend_proc = None
        self.log("Servers stopped.")

    def _on_close(self) -> None:
        self._stop_servers()
        self.root.destroy()


def main() -> None:
    root = tk.Tk()
    ShieldXLauncherApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()
