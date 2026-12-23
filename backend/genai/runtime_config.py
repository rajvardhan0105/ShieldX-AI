"""Dynamic runtime AI configuration backed by SQLite + .env defaults."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from backend.core.config import get_settings
from backend.database.models import AIRuntimeConfig
from backend.database.session import SessionLocal


@dataclass(frozen=True)
class EffectiveAIConfig:
    """Resolved AI configuration merging env settings and persisted runtime overrides."""

    llm_provider: str
    llm_timeout_seconds: int
    ollama_base_url: str
    ollama_model: str
    openai_api_key: str
    openai_base_url: str
    openai_model: str
    gemini_api_key: str
    gemini_model: str


def _mask_secret(secret: str) -> Optional[str]:
    clean = (secret or "").strip()
    if not clean:
        return None
    if len(clean) <= 8:
        return "••••"
    return f"{clean[:4]}••••{clean[-4:]}"


def get_effective_ai_config(db: Optional[Session] = None) -> EffectiveAIConfig:
    """Load effective AI provider/model settings from DB runtime config or .env fallback."""
    settings = get_settings()
    own_session = False
    if db is None:
        db = SessionLocal()
        own_session = True
    try:
        row = db.query(AIRuntimeConfig).filter(AIRuntimeConfig.id == 1).first()
        if not row:
            return EffectiveAIConfig(
                llm_provider=settings.llm_provider,
                llm_timeout_seconds=settings.llm_timeout_seconds,
                ollama_base_url=settings.ollama_base_url,
                ollama_model=settings.ollama_model,
                openai_api_key=settings.openai_api_key,
                openai_base_url=settings.openai_base_url,
                openai_model=settings.openai_model,
                gemini_api_key=settings.gemini_api_key,
                gemini_model=settings.gemini_model,
            )
        return EffectiveAIConfig(
            llm_provider=row.llm_provider or settings.llm_provider,
            llm_timeout_seconds=row.llm_timeout_seconds or settings.llm_timeout_seconds,
            ollama_base_url=row.ollama_base_url or settings.ollama_base_url,
            ollama_model=row.ollama_model or settings.ollama_model,
            openai_api_key=row.openai_api_key or settings.openai_api_key,
            openai_base_url=row.openai_base_url or settings.openai_base_url,
            openai_model=row.openai_model or settings.openai_model,
            gemini_api_key=row.gemini_api_key or settings.gemini_api_key,
            gemini_model=row.gemini_model or settings.gemini_model,
        )
    except Exception:
        return EffectiveAIConfig(
            llm_provider=settings.llm_provider,
            llm_timeout_seconds=settings.llm_timeout_seconds,
            ollama_base_url=settings.ollama_base_url,
            ollama_model=settings.ollama_model,
            openai_api_key=settings.openai_api_key,
            openai_base_url=settings.openai_base_url,
            openai_model=settings.openai_model,
            gemini_api_key=settings.gemini_api_key,
            gemini_model=settings.gemini_model,
        )
    finally:
        if own_session:
            db.close()


def get_masked_ai_config(db: Session) -> Dict[str, Any]:
    """Return non-secret AI configuration safe to expose to the authenticated UI."""
    cfg = get_effective_ai_config(db)
    return {
        "llm_provider": cfg.llm_provider,
        "llm_timeout_seconds": cfg.llm_timeout_seconds,
        "ollama_base_url": cfg.ollama_base_url,
        "ollama_model": cfg.ollama_model,
        "openai_base_url": cfg.openai_base_url,
        "openai_model": cfg.openai_model,
        "has_openai_key": bool(cfg.openai_api_key.strip()),
        "openai_key_hint": _mask_secret(cfg.openai_api_key),
        "gemini_model": cfg.gemini_model,
        "has_gemini_key": bool(cfg.gemini_api_key.strip()),
        "gemini_key_hint": _mask_secret(cfg.gemini_api_key),
    }


def upsert_ai_config(db: Session, updates: Dict[str, Any]) -> Dict[str, Any]:
    """Create or update the singleton AIRuntimeConfig row in SQLite."""
    settings = get_settings()
    row = db.query(AIRuntimeConfig).filter(AIRuntimeConfig.id == 1).first()
    if not row:
        row = AIRuntimeConfig(
            id=1,
            llm_provider=settings.llm_provider,
            llm_timeout_seconds=settings.llm_timeout_seconds,
            ollama_base_url=settings.ollama_base_url,
            ollama_model=settings.ollama_model,
            openai_api_key=settings.openai_api_key,
            openai_base_url=settings.openai_base_url,
            openai_model=settings.openai_model,
            gemini_api_key=settings.gemini_api_key,
            gemini_model=settings.gemini_model,
        )
        db.add(row)

    if updates.get("llm_provider"):
        row.llm_provider = updates["llm_provider"]
    if updates.get("llm_timeout_seconds") is not None:
        row.llm_timeout_seconds = int(updates["llm_timeout_seconds"])
    if updates.get("ollama_model"):
        row.ollama_model = updates["ollama_model"].strip()
    if updates.get("openai_model"):
        row.openai_model = updates["openai_model"].strip()
    if updates.get("openai_base_url"):
        url = updates["openai_base_url"].strip()
        if url.startswith(("https://", "http://")):
            row.openai_base_url = url
    if updates.get("gemini_model"):
        row.gemini_model = updates["gemini_model"].strip()

    if updates.get("clear_openai_key"):
        row.openai_api_key = ""
    elif updates.get("openai_api_key") is not None and updates["openai_api_key"].strip():
        row.openai_api_key = updates["openai_api_key"].strip()

    if updates.get("clear_gemini_key"):
        row.gemini_api_key = ""
    elif updates.get("gemini_api_key") is not None and updates["gemini_api_key"].strip():
        row.gemini_api_key = updates["gemini_api_key"].strip()

    db.commit()
    db.refresh(row)
    return get_masked_ai_config(db)
