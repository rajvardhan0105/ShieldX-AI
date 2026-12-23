"""Command Center & Threat Analytics endpoints grounded strictly in real DB records & training metrics."""

from __future__ import annotations

import json
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc
from sqlalchemy.orm import Session

from backend.core.config import get_settings
from backend.core.security import get_current_user
from backend.database.init_db import seed_labeled_demo_scans
from backend.database.models import ScanRecord, User, UserSettings
from backend.database.session import get_db
from backend.genai.engine import check_llm_status

router = APIRouter(prefix="/analytics", tags=["Analytics & Dashboard"])


def _filter_timeframe(records: List[ScanRecord], timeframe: str) -> List[ScanRecord]:
    now = datetime.now(timezone.utc)
    if timeframe == "today":
        cutoff = now.replace(hour=0, minute=0, second=0, microsecond=0)
    elif timeframe == "7d":
        cutoff = now - timedelta(days=7)
    elif timeframe == "30d":
        cutoff = now - timedelta(days=30)
    else:
        return records

    filtered = []
    for r in records:
        ts = r.created_at
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        if ts >= cutoff:
            filtered.append(r)
    return filtered


@router.post("/demo-seed")
def populate_demo_scans(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Explicitly insert clearly labeled (`is_demo=True`) sample records for academic/SOC dashboard visualization."""
    added = seed_labeled_demo_scans(db, current_user.id)
    return {
        "inserted_count": added,
        "is_demo_data": True,
        "message": (
            f"Loaded {added} clearly labeled DEMO SAMPLE scans."
            if added > 0
            else "Demo sample scans are already loaded in your workspace."
        ),
    }


@router.get("/overview")
def get_dashboard_overview(
    timeframe: str = Query(default="all", pattern="^(today|7d|30d|all)$"),
    include_demo: bool = Query(default=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Aggregate real SQLite scan records + real ML evaluation metrics for Command Center & Analytics."""
    q = db.query(ScanRecord).filter(ScanRecord.user_id == current_user.id)
    if not include_demo:
        q = q.filter(ScanRecord.is_demo.is_(False))
    all_records = q.order_by(desc(ScanRecord.created_at)).all()
    records = _filter_timeframe(all_records, timeframe)

    total_scans = len(records)
    demo_count = sum(1 for r in records if r.is_demo)
    live_count = total_scans - demo_count
    safe_count = sum(1 for r in records if r.classification == "SAFE / LIKELY SAFE")
    suspicious_count = sum(1 for r in records if r.classification == "SUSPICIOUS")
    phishing_count = sum(1 for r in records if r.classification == "PHISHING / HIGH RISK")
    url_count = sum(1 for r in records if r.scan_type == "url")

    # Classification donut breakdown
    classification_dist = [
        {"name": "Safe / Likely Safe", "value": safe_count, "color": "#16D9A0"},
        {"name": "Suspicious", "value": suspicious_count, "color": "#FFB547"},
        {"name": "Phishing / High Risk", "value": phishing_count, "color": "#FF4567"},
    ]

    # Daily scanning & threat activity series
    by_day: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"date": "", "safe": 0, "suspicious": 0, "phishing": 0, "total": 0, "urls": 0}
    )
    for r in reversed(records):
        day_str = r.created_at.strftime("%Y-%m-%d")
        bucket = by_day[day_str]
        bucket["date"] = day_str
        bucket["total"] += 1
        if r.scan_type == "url":
            bucket["urls"] += 1
        if r.classification == "SAFE / LIKELY SAFE":
            bucket["safe"] += 1
        elif r.classification == "SUSPICIOUS":
            bucket["suspicious"] += 1
        else:
            bucket["phishing"] += 1
    daily_series = list(by_day.values())

    cfg = get_settings()
    user_settings = db.query(UserSettings).filter(UserSettings.user_id == current_user.id).first()
    low_max = user_settings.risk_low_max if user_settings else cfg.risk_low_max
    med_max = user_settings.risk_medium_max if user_settings else cfg.risk_medium_max

    # Risk-level distribution using user's configured thresholds
    risk_buckets = [
        {"band": f"Low (0-{low_max})", "count": sum(1 for r in records if r.risk_score <= low_max), "fill": "#16D9A0"},
        {"band": f"Medium ({low_max + 1}-{med_max})", "count": sum(1 for r in records if low_max < r.risk_score <= med_max), "fill": "#FFB547"},
        {"band": f"High ({med_max + 1}-100)", "count": sum(1 for r in records if r.risk_score > med_max), "fill": "#FF4567"},
    ]

    # Message-type / channel comparison
    by_channel: Dict[str, Dict[str, Any]] = {}
    for ch in ("SMS", "WhatsApp", "Email", "Other", "URL"):
        ch_recs = [r for r in records if r.channel == ch]
        by_channel[ch] = {
            "channel": ch,
            "total": len(ch_recs),
            "phishing": sum(1 for r in ch_recs if r.classification == "PHISHING / HIGH RISK"),
            "suspicious": sum(1 for r in ch_recs if r.classification == "SUSPICIOUS"),
            "safe": sum(1 for r in ch_recs if r.classification == "SAFE / LIKELY SAFE"),
            "avg_risk": round(sum(r.risk_score for r in ch_recs) / len(ch_recs), 1) if ch_recs else 0,
        }

    # URL threat classification breakdown & indicator mining
    url_recs = [r for r in records if r.scan_type == "url"]
    url_breakdown = [
        {
            "name": "Safe URLs",
            "count": sum(1 for r in url_recs if r.classification == "SAFE / LIKELY SAFE"),
            "fill": "#16D9A0",
        },
        {
            "name": "Suspicious URLs",
            "count": sum(1 for r in url_recs if r.classification == "SUSPICIOUS"),
            "fill": "#FFB547",
        },
        {
            "name": "Phishing URLs",
            "count": sum(1 for r in url_recs if r.classification == "PHISHING / HIGH RISK"),
            "fill": "#FF4567",
        },
    ]

    phrase_counter: Counter[str] = Counter()
    category_counter: Counter[str] = Counter()
    for r in records:
        try:
            ind = json.loads(r.indicators_json)
        except Exception:
            ind = {}
        if r.scan_type == "message":
            for p in ind.get("suspicious_phrases", []):
                phrase_counter[p.lower()] += 1
            if ind.get("urgency_indicators"):
                category_counter["Urgency Lures"] += 1
            if ind.get("financial_indicators"):
                category_counter["Financial / Prize Lures"] += 1
            if ind.get("credential_indicators"):
                category_counter["Credential / OTP / KYC"] += 1
            if ind.get("impersonation_indicators"):
                category_counter["Brand Impersonation"] += 1
            if ind.get("suspicious_links"):
                category_counter["Embedded Links"] += 1
        else:
            for item in ind.get("indicators", []):
                lbl = item.get("label")
                if lbl:
                    phrase_counter[lbl] += 1
            category_counter["URL Structural Threats"] += 1 if r.risk_score >= 30 else 0

    top_indicators = [{"keyword": k, "count": c} for k, c in phrase_counter.most_common(10)]
    threat_categories = [{"category": k, "count": v} for k, v in category_counter.most_common() if v > 0]

    # Recent scans + latest high-risk detection
    recent_scans = [
        {
            "scan_id": r.id,
            "scan_code": r.scan_code,
            "scan_type": r.scan_type,
            "channel": r.channel,
            "classification": r.classification,
            "risk_score": r.risk_score,
            "redacted_preview": r.redacted_preview,
            "is_demo": r.is_demo,
            "created_at": r.created_at.isoformat(),
        }
        for r in records[:8]
    ]
    high_risk_reports = [
        {
            "scan_id": r.id,
            "scan_code": r.scan_code,
            "channel": r.channel,
            "risk_score": r.risk_score,
            "redacted_preview": r.redacted_preview,
            "is_demo": r.is_demo,
            "created_at": r.created_at.isoformat(),
        }
        for r in records
        if r.classification == "PHISHING / HIGH RISK"
    ][:6]

    from backend.ml_engine.predictor import get_model_registry

    registry = get_model_registry()
    ml_metrics = registry.metrics or {}
    phish_test = (
        ml_metrics.get("suites", {})
        .get("phishing_message", {})
        .get("selected_model", {})
        .get("test_metrics", {})
    )
    perf_f1 = phish_test.get("f1_score")
    perf_recall = phish_test.get("recall")

    return {
        "data_provenance": {
            "total_records": total_scans,
            "live_user_records": live_count,
            "demo_sample_records": demo_count,
            "contains_demo_data": demo_count > 0,
            "timeframe": timeframe,
        },
        "kpis": {
            "total_scans": total_scans,
            "safe_messages": safe_count,
            "suspicious_messages": suspicious_count,
            "phishing_detected": phishing_count,
            "urls_analyzed": url_count,
            "detection_performance_f1": round(perf_f1 * 100, 1) if isinstance(perf_f1, float) else None,
            "detection_recall": round(perf_recall * 100, 1) if isinstance(perf_recall, float) else None,
        },
        "charts": {
            "classification_distribution": classification_dist,
            "daily_activity": daily_series,
            "risk_distribution": risk_buckets,
            "channel_comparison": list(by_channel.values()),
            "url_classification": url_breakdown,
            "top_indicators": top_indicators,
            "threat_categories": threat_categories,
        },
        "live_activity": {
            "recent_scans": recent_scans,
            "latest_high_risk": high_risk_reports[0] if high_risk_reports else None,
            "high_risk_reports": high_risk_reports,
            "common_indicators": top_indicators[:5],
            "recommendations": [
                "Enable Two-Step Verification on WhatsApp, email, and primary banking logins.",
                "Never click shortened or misspelled banking KYC links; always open official apps directly.",
                "Audit High-Risk detections in Scan History and export PDF reports when escalating fraud.",
            ],
            "service_status": {
                "ml_engine": registry.status_summary(),
                "genai_engine": check_llm_status(db),
            },
        },
    }


@router.get("/ml-metrics")
def get_real_ml_evaluation_metrics(current_user: User = Depends(get_current_user)):
    """Return actual computed model comparison, confusion matrices, and PR curves from training_metrics.json."""
    from backend.ml_engine.predictor import get_model_registry

    registry = get_model_registry()
    metrics = registry.metrics
    if not metrics:
        return {
            "available": False,
            "message": "No training_metrics.json found. Run `python -m backend.ml_engine.train_pipeline`.",
        }
    return {"available": True, "metrics": metrics}
