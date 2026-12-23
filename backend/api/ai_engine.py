"""AI Engine Install, Run, Configuration, and Live Diagnostics endpoints."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from backend.core.config import ROOT_DIR
from backend.core.security import get_current_user
from backend.database.models import User
from backend.database.session import SessionLocal, get_db
from backend.genai.engine import _invoke_llm_text, check_llm_status
from backend.genai.runtime_config import (
    get_effective_ai_config,
    get_masked_ai_config,
    upsert_ai_config,
)
from backend.models.schemas import AIConfigUpdateRequest, OllamaPullRequest

router = APIRouter(prefix="/ai", tags=["AI Engine Management"])

RECOMMENDED_OLLAMA_MODELS: List[Dict[str, str]] = [
    {
        "tag": "phishguard-ai:latest",
        "label": "PhishGuard AI (Custom Security 8B)",
        "size": "~4.7 GB",
        "speed": "Security-tuned",
        "description": "Custom ShieldX / PhishGuard Llama-3 security specialist model.",
    },
    {
        "tag": "llama3.2:1b",
        "label": "Llama 3.2 1B (Ultra-Fast CPU)",
        "size": "~1.3 GB",
        "speed": "Fastest",
        "description": "Lightweight local AI model ideal for fast responses on laptops without GPU.",
    },
    {
        "tag": "llama3.2:3b",
        "label": "Llama 3.2 3B (Balanced)",
        "size": "~2.0 GB",
        "speed": "Fast",
        "description": "Strong reasoning and JSON formatting with compact footprint.",
    },
    {
        "tag": "qwen2.5:3b",
        "label": "Qwen 2.5 3B (Structured JSON)",
        "size": "~1.9 GB",
        "speed": "Fast",
        "description": "High-accuracy multilingual & structured security JSON generation.",
    },
    {
        "tag": "llama3:latest",
        "label": "Llama 3 8B (Full Reasoning)",
        "size": "~4.7 GB",
        "speed": "Deep",
        "description": "Full 8B general reasoning model for detailed threat explanations.",
    },
]


def _find_ollama_executable() -> Optional[str]:
    found = shutil.which("ollama")
    if found:
        return found
    if sys.platform == "win32":
        local_app = os.environ.get("LOCALAPPDATA", "")
        candidates = [
            Path(local_app) / "Programs" / "Ollama" / "ollama.exe",
            Path(r"C:\Program Files\Ollama\ollama.exe"),
        ]
        for c in candidates:
            if c.exists():
                return str(c)
    return None


def _probe_ollama(base_url: str) -> Dict[str, Any]:
    try:
        with httpx.Client(timeout=2.5) as client:
            r = client.get(f"{base_url.rstrip('/')}/api/tags")
            if r.status_code == 200:
                raw_models = r.json().get("models", [])
                installed = [
                    {
                        "name": m.get("name"),
                        "size_gb": round((m.get("size") or 0) / (1024**3), 2),
                        "parameter_size": (m.get("details") or {}).get("parameter_size"),
                        "modified_at": m.get("modified_at"),
                    }
                    for m in raw_models
                    if m.get("name")
                ]
                return {"running": True, "installed_models": installed}
    except Exception:
        pass
    return {"running": False, "installed_models": []}


@router.get("/overview")
def get_ai_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return complete AI stack status: ML pipelines, active LLM, Ollama models, and install catalog."""
    from backend.ml_engine.predictor import get_model_registry

    cfg = get_effective_ai_config(db)
    ollama_probe = _probe_ollama(cfg.ollama_base_url)
    return {
        "ml_engine": get_model_registry().status_summary(),
        "llm_status": check_llm_status(db),
        "config": get_masked_ai_config(db),
        "ollama": {
            "cli_installed": _find_ollama_executable() is not None,
            "running": ollama_probe["running"],
            "installed_models": ollama_probe["installed_models"],
            "recommended_catalog": RECOMMENDED_OLLAMA_MODELS,
        },
        "user_role": current_user.role,
    }


@router.post("/config")
def update_ai_config(
    payload: AIConfigUpdateRequest,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update active AI provider, model selection, timeout, or API keys (returned masked)."""
    updated = upsert_ai_config(db, payload.model_dump(exclude_unset=True))
    return {
        "config": updated,
        "llm_status": check_llm_status(db),
    }


@router.post("/test")
def test_ai_stack(
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Run a live diagnostic probe against both the ML Classifier and active Generative AI provider."""
    from backend.ml_engine.predictor import get_model_registry

    registry = get_model_registry()
    t0 = time.perf_counter()
    ml_ok = False
    ml_sample: Optional[Dict[str, Any]] = None
    if registry.is_ready:
        pred = registry.predict_message(
            "URGENT: Verify your bank KYC within 2 hours or account will be blocked: http://bit.ly/demo",
            channel="SMS",
        )
        ml_ok = True
        ml_sample = {
            "classification": pred["classification"],
            "risk_score": pred["risk_score"],
            "model_name": pred["model_name"],
        }
    ml_ms = round((time.perf_counter() - t0) * 1000, 1)

    status_info = check_llm_status(db)
    t1 = time.perf_counter()
    llm_ok = False
    preview = ""
    error_msg: Optional[str] = None
    provider = status_info.get("provider", "deterministic-fallback")
    model = status_info.get("model")

    if status_info.get("available"):
        try:
            text, prov, mod = _invoke_llm_text(
                system_prompt="You are ShieldX AI diagnostic probe. Reply in 1 concise sentence.",
                user_prompt="Confirm you are online and ready to analyze phishing threats.",
                json_mode=False,
                db=db,
            )
            if text and text.strip():
                llm_ok = True
                provider = prov
                model = mod
                preview = text.strip()[:260]
        except Exception as exc:
            error_msg = str(exc)
    else:
        error_msg = status_info.get("reason")

    llm_ms = round((time.perf_counter() - t1) * 1000, 1)

    return {
        "ml_ok": ml_ok,
        "ml_latency_ms": ml_ms,
        "ml_sample": ml_sample,
        "llm_ok": llm_ok,
        "llm_provider": provider,
        "llm_model": model,
        "llm_latency_ms": llm_ms,
        "preview": preview,
        "error": error_msg,
    }


@router.post("/ollama/start")
def start_local_ollama(
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Start the local Ollama background service if installed and not already running."""
    cfg = get_effective_ai_config(db)
    probe = _probe_ollama(cfg.ollama_base_url)
    if probe["running"]:
        return {"started": True, "already_running": True, "models": probe["installed_models"]}

    exe = _find_ollama_executable()
    if not exe:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ollama CLI was not found on this system. Install Ollama from https://ollama.com/download first.",
        )

    kwargs: Dict[str, Any] = {
        "stdout": subprocess.DEVNULL,
        "stderr": subprocess.DEVNULL,
    }
    if sys.platform == "win32":
        kwargs["creationflags"] = subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP

    subprocess.Popen([exe, "serve"], **kwargs)

    for _ in range(16):
        time.sleep(0.5)
        probe = _probe_ollama(cfg.ollama_base_url)
        if probe["running"]:
            return {"started": True, "already_running": False, "models": probe["installed_models"]}

    raise HTTPException(
        status_code=status.HTTP_504_GATEWAY_TIMEOUT,
        detail="Started Ollama process, but the local API did not respond within 8 seconds.",
    )


@router.post("/ollama/pull")
def install_ollama_model(
    payload: OllamaPullRequest,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Install/pull a local Ollama AI model with live SSE progress updates."""
    cfg = get_effective_ai_config(db)
    model_tag = payload.model.strip()

    probe = _probe_ollama(cfg.ollama_base_url)
    if not probe["running"]:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Local Ollama daemon is not running. Click 'Start Ollama' first.",
        )

    def _sse(data: Dict[str, Any]) -> str:
        return f"data: {json.dumps(data)}\n\n"

    def _stream() -> Iterator[str]:
        yield _sse({"status": f"Contacting Ollama to install {model_tag}...", "percent": 0})
        stream_db = SessionLocal()
        try:
            with httpx.stream(
                "POST",
                f"{cfg.ollama_base_url.rstrip('/')}/api/pull",
                json={"name": model_tag, "stream": True},
                timeout=None,
            ) as resp:
                resp.raise_for_status()
                for line in resp.iter_lines():
                    if not line:
                        continue
                    try:
                        chunk = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    if chunk.get("error"):
                        yield _sse({"status": "error", "error": chunk["error"], "done": True})
                        return
                    total = chunk.get("total") or 0
                    completed = chunk.get("completed") or 0
                    pct = round((completed / total) * 100, 1) if total > 0 else None
                    yield _sse(
                        {
                            "status": chunk.get("status", "downloading"),
                            "completed": completed,
                            "total": total,
                            "percent": pct,
                        }
                    )
            upsert_ai_config(stream_db, {"ollama_model": model_tag, "llm_provider": "ollama"})
            yield _sse({"status": "success", "percent": 100, "model": model_tag, "done": True})
        except Exception as exc:
            yield _sse({"status": "error", "error": str(exc), "done": True})
        finally:
            stream_db.close()

    return StreamingResponse(_stream(), media_type="text/event-stream")


@router.post("/ml/retrain")
def retrain_ml_models(
    _current_user: User = Depends(get_current_user),
):
    """Run the Scikit-learn ML training pipeline and hot-reload Joblib models with SSE progress."""

    def _sse(data: Dict[str, Any]) -> str:
        return f"data: {json.dumps(data)}\n\n"

    def _stream() -> Iterator[str]:
        yield _sse({"stage": "starting", "message": "Launching ShieldX ML training pipeline across local datasets..."})
        proc = subprocess.Popen(
            [sys.executable, "-u", "-m", "backend.ml_engine.train_pipeline"],
            cwd=str(ROOT_DIR),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )
        assert proc.stdout is not None
        for raw_line in proc.stdout:
            line = raw_line.strip()
            if line:
                yield _sse({"stage": "training", "message": line})
        rc = proc.wait()
        if rc == 0:
            from backend.ml_engine.predictor import get_model_registry

            get_model_registry().load(force=True)
            yield _sse(
                {
                    "stage": "complete",
                    "message": "ML models trained and reloaded successfully.",
                    "status": get_model_registry().status_summary(),
                    "done": True,
                }
            )
        else:
            yield _sse({"stage": "error", "error": f"Training exited with code {rc}", "done": True})

    return StreamingResponse(_stream(), media_type="text/event-stream")
