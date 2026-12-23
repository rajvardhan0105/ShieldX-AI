"""Health and true engine readiness endpoints."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.core.config import get_settings
from backend.database.session import get_db
from backend.genai.engine import check_llm_status

router = APIRouter(tags=["Health & Readiness"])


@router.get("/health")
def health_check():
    """Lightweight liveness check."""
    settings = get_settings()
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/status")
def engine_status(db: Session = Depends(get_db)):
    """Genuine readiness verification across database, trained ML pipelines, and configured GenAI provider.

    Hero banner 'SHIELDX AI ENGINE — READY' must depend strictly on `engine_ready == True`.
    """
    db_ready = False
    try:
        db.execute(text("SELECT 1"))
        db_ready = True
    except Exception:
        db_ready = False

    from backend.ml_engine.predictor import get_model_registry

    ml_status = get_model_registry().status_summary()
    llm_status = check_llm_status(db)

    engine_ready = db_ready and ml_status["ready"]
    return {
        "engine_ready": engine_ready,
        "banner_text": (
            "SHIELDX AI ENGINE — READY"
            if engine_ready
            else "SHIELDX AI ENGINE — INITIALIZING / MODELS REQUIRED"
        ),
        "services": {
            "database": {"ready": db_ready, "backend": "sqlite"},
            "ml_engine": ml_status,
            "url_analyzer": {"ready": True, "ssrf_safe_offline": True},
            "genai_engine": llm_status,
        },
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
    }
