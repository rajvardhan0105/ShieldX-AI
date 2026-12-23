"""ShieldX AI FastAPI application entrypoint."""

from __future__ import annotations

from contextlib import asynccontextmanager
import threading

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.api import ai_engine, analytics, assistant, auth, health, reports, scans, settings
from backend.core.config import ROOT_DIR, get_settings
from backend.database.init_db import initialize_database
from backend.database.session import SessionLocal


def _warmup_ml_models() -> None:
    try:
        from backend.ml_engine.predictor import get_model_registry

        get_model_registry().load()
    except Exception:
        pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite schema synchronously and warm up ML pipelines asynchronously so HTTP binds fast."""
    db = SessionLocal()
    try:
        initialize_database(db)
    finally:
        db.close()
    threading.Thread(target=_warmup_ml_models, daemon=True).start()
    yield


def create_app() -> FastAPI:
    cfg = get_settings()
    app = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        description=(
            "ShieldX AI — Generative AI Cybersecurity & Phishing Intelligence Platform. "
            "ML-driven phishing/smishing classification, zero-network SSRF-safe URL analysis, "
            "structured GenAI explanations, Pord AI assistant, and audit PDF reporting."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    api_prefix = "/api"
    app.include_router(health.router, prefix=api_prefix)
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(scans.router, prefix=api_prefix)
    app.include_router(analytics.router, prefix=api_prefix)
    app.include_router(assistant.router, prefix=api_prefix)
    app.include_router(reports.router, prefix=api_prefix)
    app.include_router(settings.router, prefix=api_prefix)
    app.include_router(ai_engine.router, prefix=api_prefix)

    # Serve production frontend build if present so ShieldX AI also runs on a single port
    dist_dir = ROOT_DIR / "frontend" / "dist"
    if (dist_dir / "index.html").exists():
        assets_dir = dist_dir / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str):
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="API endpoint not found")
            candidate = (dist_dir / full_path).resolve()
            if full_path and candidate.is_file() and dist_dir.resolve() in candidate.parents:
                return FileResponse(candidate)
            return FileResponse(dist_dir / "index.html")

    return app


app = create_app()
