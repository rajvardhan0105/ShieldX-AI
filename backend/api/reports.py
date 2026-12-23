"""PDF security audit report download route."""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from backend.core.config import get_settings
from backend.core.security import get_current_user
from backend.database.models import ScanRecord, User, UserSettings
from backend.database.session import get_db
from backend.reports.pdf_generator import generate_scan_pdf_bytes

router = APIRouter(prefix="/reports", tags=["PDF Security Reports"])


@router.get("/{scan_id}/pdf")
def download_scan_pdf_report(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate and stream a downloadable ShieldX AI cybersecurity audit PDF for a scan record."""
    q = db.query(ScanRecord).filter(ScanRecord.id == scan_id)
    if current_user.role != "admin":
        q = q.filter(ScanRecord.user_id == current_user.id)
    rec = q.first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan record not found.")

    cfg = get_settings()
    settings_row = db.query(UserSettings).filter(UserSettings.user_id == rec.user_id).first()
    low_max = settings_row.risk_low_max if settings_row else cfg.risk_low_max
    med_max = settings_row.risk_medium_max if settings_row else cfg.risk_medium_max

    band = (
        "Low Risk"
        if rec.risk_score <= low_max
        else ("Medium Risk" if rec.risk_score <= med_max else "High Risk")
    )
    scan_payload = {
        "scan_id": rec.id,
        "scan_code": rec.scan_code,
        "scan_type": rec.scan_type,
        "channel": rec.channel,
        "classification": rec.classification,
        "risk_band": band,
        "risk_score": rec.risk_score,
        "ml_probability": rec.ml_probability,
        "ml_confidence": rec.ml_confidence,
        "confidence_calibrated": rec.ml_confidence is not None,
        "model_name": rec.model_name,
        "redacted_preview": rec.redacted_preview,
        "indicators": json.loads(rec.indicators_json),
        "genai_explanation": json.loads(rec.genai_explanation_json),
        "is_demo": rec.is_demo,
        "created_at": rec.created_at.strftime("%Y-%m-%d %H:%M:%S UTC"),
    }
    pdf_bytes = generate_scan_pdf_bytes(scan_payload)
    filename = f"ShieldX_Audit_{rec.scan_code}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
