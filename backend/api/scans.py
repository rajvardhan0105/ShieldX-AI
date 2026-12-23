"""Message & URL scanning (including real SSE stage progress) and scan history CRUD."""

from __future__ import annotations

import csv
import hashlib
import io
import json
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Iterator, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session

from backend.core.config import get_settings
from backend.core.security import get_current_user
from backend.database.models import ScanRecord, User, UserSettings
from backend.database.session import SessionLocal, get_db
from backend.genai.engine import (
    build_deterministic_fallback_explanation,
    generate_security_explanation,
)
from backend.ml_engine.text_utils import normalize_for_ml, redact_pii
from backend.models.schemas import (
    BatchUrlScanItem,
    BatchUrlScanRequest,
    BatchUrlScanResponse,
    GenAIExplanation,
    MessageScanRequest,
    ScanResultOut,
    UrlScanRequest,
)
from backend.url_analyzer.analyzer import analyze_url_static

router = APIRouter(prefix="/scans", tags=["Scanning & History"])

SAFETY_DISCLAIMER = (
    "A low risk score reduces observed indicators in automated detection but NEVER guarantees that a message or link is safe. "
    "Always verify unexpected financial, KYC, or credential requests through official channels."
)


def _get_thresholds_and_retention(db: Session, user: User) -> tuple[int, int, bool, str]:
    cfg = get_settings()
    settings_row = db.query(UserSettings).filter(UserSettings.user_id == user.id).first()
    if settings_row:
        return (
            settings_row.risk_low_max,
            settings_row.risk_medium_max,
            settings_row.store_scan_content,
            settings_row.language or "en",
        )
    return cfg.risk_low_max, cfg.risk_medium_max, False, "en"


def _record_to_out(rec: ScanRecord, low_max: int = 29, med_max: int = 69) -> ScanResultOut:
    indicators = json.loads(rec.indicators_json)
    genai_raw = json.loads(rec.genai_explanation_json)
    genai = GenAIExplanation(**genai_raw)
    if rec.risk_score <= low_max:
        band = "Low Risk"
    elif rec.risk_score <= med_max:
        band = "Medium Risk"
    else:
        band = "High Risk"

    return ScanResultOut(
        scan_id=rec.id,
        scan_code=rec.scan_code,
        scan_type=rec.scan_type,
        channel=rec.channel,
        classification=rec.classification,
        risk_band=band,
        risk_score=rec.risk_score,
        ml_probability=rec.ml_probability,
        ml_confidence=rec.ml_confidence,
        confidence_calibrated=rec.ml_confidence is not None,
        model_name=rec.model_name,
        model_benchmark_note=indicators.get("model_benchmark_note"),
        redacted_preview=rec.redacted_preview,
        stored_content=rec.stored_content,
        indicators=indicators,
        genai_explanation=genai,
        thresholds_used={"low_max": low_max, "medium_max": med_max},
        safety_disclaimer=SAFETY_DISCLAIMER,
        is_demo=rec.is_demo,
        created_at=rec.created_at,
    )


def _persist_scan(
    db: Session,
    user: User,
    scan_type: str,
    channel: str,
    raw_content: str,
    classification: str,
    risk_score: int,
    ml_probability: Optional[float],
    ml_confidence: Optional[float],
    model_name: str,
    indicators: Dict[str, Any],
    genai: GenAIExplanation,
    retain_content: bool,
    save_to_history: bool,
) -> ScanRecord:
    scan_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    scan_code = f"SHX-{now.strftime('%Y%m%d')}-{scan_id[:6].upper()}"
    content_hash = hashlib.sha256(raw_content.encode("utf-8")).hexdigest()
    preview = redact_pii(raw_content, max_len=190) if scan_type == "message" else raw_content.strip()[:190]

    rec = ScanRecord(
        id=scan_id,
        scan_code=scan_code,
        user_id=user.id,
        scan_type=scan_type,
        channel=channel,
        content_hash=content_hash,
        redacted_preview=preview,
        stored_content=raw_content if retain_content else None,
        classification=classification,
        risk_score=risk_score,
        ml_probability=ml_probability,
        ml_confidence=ml_confidence,
        model_name=model_name,
        indicators_json=json.dumps(indicators),
        genai_explanation_json=json.dumps(genai.model_dump()),
        is_demo=False,
        created_at=now,
    )
    if save_to_history:
        db.add(rec)
        db.commit()
        db.refresh(rec)
    return rec


@router.post("/message", response_model=ScanResultOut)
def scan_message(
    payload: MessageScanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Run synchronous ML + indicator + GenAI message threat scan."""
    from backend.ml_engine.predictor import get_model_registry

    registry = get_model_registry()
    if not registry.is_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Trained ML models are not loaded yet. Run the training pipeline first.",
        )

    low_max, med_max, default_retain, user_lang = _get_thresholds_and_retention(db, current_user)
    retain = payload.retain_content_override if payload.retain_content_override is not None else default_retain

    ml_out = registry.predict_message(
        payload.message,
        channel=payload.channel,
        low_max=low_max,
        medium_max=med_max,
    )
    indicators = ml_out["indicators"]
    indicators["model_benchmark_note"] = ml_out.get("model_benchmark_note")
    if ml_out.get("uci_sms_spam_probability") is not None:
        indicators["uci_sms_spam_probability"] = ml_out["uci_sms_spam_probability"]

    genai = generate_security_explanation(
        raw_input=payload.message,
        scan_type="message",
        channel=payload.channel,
        classification=ml_out["classification"],
        risk_score=ml_out["risk_score"],
        ml_probability=ml_out["ml_probability"],
        model_name=ml_out["model_name"],
        indicators=indicators,
        language=user_lang,
        db=db,
    )

    rec = _persist_scan(
        db=db,
        user=current_user,
        scan_type="message",
        channel=payload.channel,
        raw_content=payload.message,
        classification=ml_out["classification"],
        risk_score=ml_out["risk_score"],
        ml_probability=ml_out["ml_probability"],
        ml_confidence=ml_out["ml_confidence"],
        model_name=ml_out["model_name"],
        indicators=indicators,
        genai=genai,
        retain_content=retain,
        save_to_history=payload.save_to_history,
    )
    return _record_to_out(rec, low_max, med_max)


@router.post("/message/stream")
def scan_message_stream(
    payload: MessageScanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Stream genuine step-by-step backend execution progress via Server-Sent Events (SSE)."""
    from backend.ml_engine.predictor import get_model_registry

    registry = get_model_registry()
    if not registry.is_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Trained ML models are not loaded yet.",
        )

    low_max, med_max, default_retain, user_lang = _get_thresholds_and_retention(db, current_user)
    retain = payload.retain_content_override if payload.retain_content_override is not None else default_retain

    def _event(stage: str, step: int, label: str, detail: str, data: Optional[Dict[str, Any]] = None) -> str:
        body = {
            "stage": stage,
            "step": step,
            "total_steps": 7,
            "label": label,
            "detail": detail,
            "timestamp_ms": int(time.time() * 1000),
        }
        if data is not None:
            body["result"] = data
        return f"data: {json.dumps(body)}\n\n"

    def _stream() -> Iterator[str]:
        # Stage 1: Input received
        yield _event(
            "input_received",
            1,
            "Input received",
            f"Validated {len(payload.message)} characters across {payload.channel} channel.",
        )

        # Stage 2: Text preprocessing
        normalized = normalize_for_ml(payload.message)
        yield _event(
            "text_preprocessing",
            2,
            "Text preprocessing",
            f"Unicode NFKC normalized & tokenized ({len(normalized.split())} tokens).",
        )

        # Stage 3: ML classification
        ml_out = registry.predict_message(
            payload.message,
            channel=payload.channel,
            low_max=low_max,
            medium_max=med_max,
        )
        yield _event(
            "ml_classification",
            3,
            "ML classification",
            f"{ml_out['model_name']} scored probability {ml_out['ml_probability']:.1%}.",
        )

        # Stage 4: Suspicious indicator extraction
        indicators = ml_out["indicators"]
        indicators["model_benchmark_note"] = ml_out.get("model_benchmark_note")
        if ml_out.get("uci_sms_spam_probability") is not None:
            indicators["uci_sms_spam_probability"] = ml_out["uci_sms_spam_probability"]
        phrase_cnt = len(indicators.get("suspicious_phrases", []))
        link_cnt = len(indicators.get("suspicious_links", []))
        yield _event(
            "indicator_extraction",
            4,
            "Suspicious indicator extraction",
            f"Extracted {phrase_cnt} suspicious phrase(s) and {link_cnt} embedded URL(s).",
        )

        # Stage 5: Risk scoring
        yield _event(
            "risk_scoring",
            5,
            "Risk scoring",
            f"Assigned {ml_out['classification']} (Risk Score: {ml_out['risk_score']}/100).",
        )

        stream_db = SessionLocal()
        try:
            # Stage 6: Generative AI explanation
            genai = generate_security_explanation(
                raw_input=payload.message,
                scan_type="message",
                channel=payload.channel,
                classification=ml_out["classification"],
                risk_score=ml_out["risk_score"],
                ml_probability=ml_out["ml_probability"],
                model_name=ml_out["model_name"],
                indicators=indicators,
                language=user_lang,
                db=stream_db,
            )
            yield _event(
                "genai_explanation",
                6,
                "Generative AI explanation",
                f"Completed via {genai.provider} ({'fallback' if genai.is_fallback else genai.model}).",
            )

            # Stage 7: Security report generated
            rec = _persist_scan(
                db=stream_db,
                user=current_user,
                scan_type="message",
                channel=payload.channel,
                raw_content=payload.message,
                classification=ml_out["classification"],
                risk_score=ml_out["risk_score"],
                ml_probability=ml_out["ml_probability"],
                ml_confidence=ml_out["ml_confidence"],
                model_name=ml_out["model_name"],
                indicators=indicators,
                genai=genai,
                retain_content=retain,
                save_to_history=payload.save_to_history,
            )
            out = _record_to_out(rec, low_max, med_max).model_dump(mode="json")
            yield _event(
                "report_generated",
                7,
                "Security report generated",
                f"Audit ID {rec.scan_code} ready.",
                data=out,
            )
        finally:
            stream_db.close()

    return StreamingResponse(_stream(), media_type="text/event-stream")


@router.post("/url", response_model=ScanResultOut)
def scan_url(
    payload: UrlScanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Run zero-network SSRF-safe URL threat intelligence analysis + URL ML model + GenAI explanation."""
    low_max, med_max, default_retain, user_lang = _get_thresholds_and_retention(db, current_user)
    retain = payload.retain_content_override if payload.retain_content_override is not None else default_retain

    from backend.ml_engine.predictor import get_model_registry

    registry = get_model_registry()
    ml_res = registry.predict_url_probability(payload.url)
    ml_prob = ml_res.get("probability")
    url_model_name = ml_res.get("model_name", "Static Heuristic Analyzer")

    analysis = analyze_url_static(
        raw_url=payload.url,
        ml_probability=ml_prob,
        low_max=low_max,
        medium_max=med_max,
    )
    ml_conf = round(max(ml_prob, 1.0 - ml_prob), 4) if ml_prob is not None else None
    combined_model_label = f"{url_model_name} + Static Heuristic Engine"

    genai = generate_security_explanation(
        raw_input=payload.url,
        scan_type="url",
        channel="URL",
        classification=analysis["classification"],
        risk_score=analysis["risk_score"],
        ml_probability=ml_prob,
        model_name=combined_model_label,
        indicators=analysis,
        language=user_lang,
        db=db,
    )

    rec = _persist_scan(
        db=db,
        user=current_user,
        scan_type="url",
        channel="URL",
        raw_content=payload.url,
        classification=analysis["classification"],
        risk_score=analysis["risk_score"],
        ml_probability=ml_prob,
        ml_confidence=ml_conf,
        model_name=combined_model_label,
        indicators=analysis,
        genai=genai,
        retain_content=retain,
        save_to_history=payload.save_to_history,
    )
    return _record_to_out(rec, low_max, med_max)


@router.post("/url/batch", response_model=BatchUrlScanResponse)
def scan_urls_batch(
    payload: BatchUrlScanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Run zero-network SSRF-safe batch triage on up to 25 URLs in a single request."""
    low_max, med_max, default_retain, _ = _get_thresholds_and_retention(db, current_user)
    cleaned_urls = []
    seen = set()
    for raw in payload.urls:
        u = (raw or "").strip()
        if len(u) < 4 or u in seen:
            continue
        seen.add(u)
        cleaned_urls.append(u[:2048])

    if not cleaned_urls:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide at least one valid URL (minimum 4 characters).",
        )

    from backend.ml_engine.predictor import get_model_registry

    registry = get_model_registry()
    items: list[BatchUrlScanItem] = []
    safe_cnt = susp_cnt = phish_cnt = 0
    total_score = 0

    for u in cleaned_urls:
        ml_res = registry.predict_url_probability(u)
        ml_prob = ml_res.get("probability")
        url_model_name = ml_res.get("model_name", "Static Heuristic Analyzer")
        analysis = analyze_url_static(
            raw_url=u,
            ml_probability=ml_prob,
            low_max=low_max,
            medium_max=med_max,
        )
        cls = analysis["classification"]
        if cls == "SAFE / LIKELY SAFE":
            safe_cnt += 1
        elif cls == "SUSPICIOUS":
            susp_cnt += 1
        else:
            phish_cnt += 1
        total_score += analysis["risk_score"]

        scan_id = None
        scan_code = None
        if payload.save_to_history:
            ml_conf = round(max(ml_prob, 1.0 - ml_prob), 4) if ml_prob is not None else None
            combined_model_label = f"{url_model_name} + Static Heuristic Engine"
            genai = build_deterministic_fallback_explanation(
                raw_input=u,
                scan_type="url",
                channel="URL",
                classification=cls,
                risk_score=analysis["risk_score"],
                ml_probability=ml_prob,
                indicators=analysis,
                reason_prefix="Batch triage fast static explanation",
            )
            rec = _persist_scan(
                db=db,
                user=current_user,
                scan_type="url",
                channel="URL",
                raw_content=u,
                classification=cls,
                risk_score=analysis["risk_score"],
                ml_probability=ml_prob,
                ml_confidence=ml_conf,
                model_name=combined_model_label,
                indicators=analysis,
                genai=genai,
                retain_content=default_retain,
                save_to_history=True,
            )
            scan_id = rec.id
            scan_code = rec.scan_code

        inds = analysis.get("indicators", [])
        items.append(
            BatchUrlScanItem(
                url=u,
                scan_id=scan_id,
                scan_code=scan_code,
                classification=cls,
                risk_band=analysis["risk_band"],
                risk_score=analysis["risk_score"],
                heuristic_score=analysis["heuristic_score"],
                ml_probability=ml_prob,
                indicator_count=len(inds),
                top_indicator=inds[0]["label"] if inds else None,
                is_internal_ssrf_target=bool(analysis["metrics"].get("is_internal_ssrf_target")),
                network_requests_made=0,
            )
        )

    items.sort(key=lambda x: x.risk_score, reverse=True)
    return BatchUrlScanResponse(
        total=len(items),
        safe_count=safe_cnt,
        suspicious_count=susp_cnt,
        phishing_count=phish_cnt,
        avg_risk_score=round(total_score / len(items), 1),
        items=items,
    )


def _csv_safe(value: Any) -> str:
    """Prevent spreadsheet formula injection (CWE-1236) in exported CSV cells."""
    text = "" if value is None else str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text}"
    return text


def _build_filtered_history_query(
    db: Session,
    user: User,
    search: Optional[str],
    scan_type: Optional[str],
    classification: Optional[str],
    sort: str,
    include_demo: bool,
):
    query = db.query(ScanRecord).filter(ScanRecord.user_id == user.id)
    if not include_demo:
        query = query.filter(ScanRecord.is_demo.is_(False))
    if scan_type and scan_type != "all":
        query = query.filter(ScanRecord.scan_type == scan_type)
    if classification and classification != "all":
        query = query.filter(ScanRecord.classification == classification)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            (ScanRecord.scan_code.ilike(term))
            | (ScanRecord.redacted_preview.ilike(term))
            | (ScanRecord.channel.ilike(term))
            | (ScanRecord.model_name.ilike(term))
        )
    if sort == "oldest":
        query = query.order_by(ScanRecord.created_at.asc())
    elif sort == "highest_risk":
        query = query.order_by(desc(ScanRecord.risk_score), desc(ScanRecord.created_at))
    elif sort == "lowest_risk":
        query = query.order_by(ScanRecord.risk_score.asc(), desc(ScanRecord.created_at))
    else:
        query = query.order_by(desc(ScanRecord.created_at))
    return query


@router.get("/history")
def list_scan_history(
    search: Optional[str] = Query(default=None, max_length=120),
    scan_type: Optional[str] = Query(default=None),
    classification: Optional[str] = Query(default=None),
    sort: str = Query(default="newest"),
    include_demo: bool = Query(default=True),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Search, filter, sort, and paginate user scan history."""
    low_max, med_max, _, _ = _get_thresholds_and_retention(db, current_user)
    query = _build_filtered_history_query(db, current_user, search, scan_type, classification, sort, include_demo)
    total = query.count()
    records = query.offset(offset).limit(limit).all()
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "items": [_record_to_out(r, low_max, med_max) for r in records],
    }


@router.get("/export")
def export_scan_history(
    format: str = Query(default="csv", pattern="^(csv|json)$"),
    search: Optional[str] = Query(default=None, max_length=120),
    scan_type: Optional[str] = Query(default=None),
    classification: Optional[str] = Query(default=None),
    sort: str = Query(default="newest"),
    include_demo: bool = Query(default=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Export filtered scan history as CSV (formula-injection safe) or structured JSON."""
    low_max, med_max, _, _ = _get_thresholds_and_retention(db, current_user)
    query = _build_filtered_history_query(db, current_user, search, scan_type, classification, sort, include_demo)
    records = query.limit(500).all()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")

    if format == "json":
        payload = {
            "exported_at_utc": datetime.now(timezone.utc).isoformat(),
            "record_count": len(records),
            "records": [_record_to_out(r, low_max, med_max).model_dump(mode="json") for r in records],
        }
        return Response(
            content=json.dumps(payload, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": f'attachment; filename="ShieldX_History_{stamp}.json"'},
        )

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "scan_code",
            "created_at_utc",
            "scan_type",
            "channel",
            "classification",
            "risk_score",
            "ml_probability",
            "model_name",
            "is_demo",
            "redacted_preview",
        ]
    )
    for r in records:
        writer.writerow(
            [
                _csv_safe(r.scan_code),
                _csv_safe(r.created_at.isoformat()),
                _csv_safe(r.scan_type),
                _csv_safe(r.channel),
                _csv_safe(r.classification),
                r.risk_score,
                "" if r.ml_probability is None else f"{r.ml_probability:.4f}",
                _csv_safe(r.model_name),
                r.is_demo,
                _csv_safe(r.redacted_preview),
            ]
        )
    return Response(
        content=buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="ShieldX_History_{stamp}.csv"'},
    )


@router.get("/{scan_id}", response_model=ScanResultOut)
def get_scan_detail(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Fetch a single scan record owned by the authenticated user (or any record for admin)."""
    low_max, med_max, _, _ = _get_thresholds_and_retention(db, current_user)
    q = db.query(ScanRecord).filter(ScanRecord.id == scan_id)
    if current_user.role != "admin":
        q = q.filter(ScanRecord.user_id == current_user.id)
    rec = q.first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan record not found.")
    return _record_to_out(rec, low_max, med_max)


@router.delete("/{scan_id}")
def delete_scan(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete an individual scan record."""
    q = db.query(ScanRecord).filter(ScanRecord.id == scan_id)
    if current_user.role != "admin":
        q = q.filter(ScanRecord.user_id == current_user.id)
    rec = q.first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan record not found.")
    db.delete(rec)
    db.commit()
    return {"deleted": True, "scan_id": scan_id}


@router.delete("")
def clear_scan_history(
    demo_only: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Clear scan history (all records or only labeled demo records) for the current user."""
    q = db.query(ScanRecord).filter(ScanRecord.user_id == current_user.id)
    if demo_only:
        q = q.filter(ScanRecord.is_demo.is_(True))
    deleted = q.delete(synchronize_session=False)
    db.commit()
    return {"deleted_count": deleted, "demo_only": demo_only}
