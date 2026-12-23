"""User preferences, privacy retention controls, risk thresholds, and non-secret service status."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.core.config import get_settings
from backend.core.security import get_current_user
from backend.database.models import User, UserSettings
from backend.database.session import get_db
from backend.genai.engine import check_llm_status
from backend.models.schemas import UserSettingsOut, UserSettingsUpdate

router = APIRouter(prefix="/settings", tags=["Settings"])


def _ensure_settings(db: Session, user: User) -> UserSettings:
    if user.settings:
        return user.settings
    cfg = get_settings()
    s = UserSettings(
        user_id=user.id,
        risk_low_max=cfg.risk_low_max,
        risk_medium_max=cfg.risk_medium_max,
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    return s


@router.get("", response_model=UserSettingsOut)
def get_user_settings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Fetch user preferences and privacy controls."""
    s = _ensure_settings(db, current_user)
    return UserSettingsOut(
        theme=s.theme,
        language=s.language,
        email_notifications=s.email_notifications,
        high_risk_alerts=s.high_risk_alerts,
        store_scan_content=s.store_scan_content,
        risk_low_max=s.risk_low_max,
        risk_medium_max=s.risk_medium_max,
        updated_at=s.updated_at,
    )


@router.put("", response_model=UserSettingsOut)
def update_user_settings(
    payload: UserSettingsUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update theme, language, notifications, content retention, and risk thresholds."""
    s = _ensure_settings(db, current_user)
    new_low = payload.risk_low_max if payload.risk_low_max is not None else s.risk_low_max
    new_med = payload.risk_medium_max if payload.risk_medium_max is not None else s.risk_medium_max
    if new_low >= new_med:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Low-risk upper threshold must be strictly lower than medium-risk upper threshold.",
        )

    if payload.theme is not None:
        s.theme = payload.theme
    if payload.language is not None:
        s.language = payload.language
    if payload.email_notifications is not None:
        s.email_notifications = payload.email_notifications
    if payload.high_risk_alerts is not None:
        s.high_risk_alerts = payload.high_risk_alerts
    if payload.store_scan_content is not None:
        s.store_scan_content = payload.store_scan_content
    s.risk_low_max = new_low
    s.risk_medium_max = new_med

    db.add(s)
    db.commit()
    db.refresh(s)
    return UserSettingsOut(
        theme=s.theme,
        language=s.language,
        email_notifications=s.email_notifications,
        high_risk_alerts=s.high_risk_alerts,
        store_scan_content=s.store_scan_content,
        risk_low_max=s.risk_low_max,
        risk_medium_max=s.risk_medium_max,
        updated_at=s.updated_at,
    )


@router.get("/diagnostics")
def get_service_diagnostics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return non-secret ML and GenAI integration status (never exposes API keys)."""
    cfg = get_settings()
    from backend.ml_engine.predictor import get_model_registry

    ml = get_model_registry().status_summary()
    llm = check_llm_status(db)
    return {
        "app_name": cfg.app_name,
        "app_version": cfg.app_version,
        "environment": cfg.app_env,
        "user_role": current_user.role,
        "ml_engine": ml,
        "genai_engine": llm,
        "privacy_defaults": {
            "store_scan_content_default": False,
            "ssrf_offline_url_analysis": True,
        },
    }
