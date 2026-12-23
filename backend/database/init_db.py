"""Database schema initialization and explicit sample/demo data helpers."""

from __future__ import annotations

import hashlib
import json
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from backend.core.config import get_settings
from backend.core.security import hash_password
from backend.database.models import ScanRecord, User, UserSettings
from backend.database.session import Base, engine


def initialize_database(db: Session) -> None:
    """Create tables if missing and seed labeled demo/admin accounts if enabled."""
    Base.metadata.create_all(bind=engine)
    settings = get_settings()
    if not settings.enable_demo_user_seed:
        return

    demo_email = "analyst@shieldx.ai"
    if not db.query(User).filter(User.email == demo_email).first():
        demo_user = User(
            id=str(uuid.uuid4()),
            email=demo_email,
            full_name="Aarav Mehta (SOC Analyst)",
            hashed_password=hash_password("ShieldX@2026!"),
            role="analyst",
            is_active=True,
            is_demo_account=True,
        )
        db.add(demo_user)
        db.flush()
        db.add(UserSettings(user_id=demo_user.id))

    admin_email = "admin@shieldx.ai"
    if not db.query(User).filter(User.email == admin_email).first():
        admin_user = User(
            id=str(uuid.uuid4()),
            email=admin_email,
            full_name="ShieldX Lead Architect",
            hashed_password=hash_password("AdminShieldX@2026!"),
            role="admin",
            is_active=True,
            is_demo_account=True,
        )
        db.add(admin_user)
        db.flush()
        db.add(UserSettings(user_id=admin_user.id))

    db.commit()


def seed_labeled_demo_scans(db: Session, user_id: str) -> int:
    """Insert clearly labeled sample scans (`is_demo=True`) for interactive dashboard demonstration."""
    existing_demo = db.query(ScanRecord).filter(ScanRecord.user_id == user_id, ScanRecord.is_demo.is_(True)).count()
    if existing_demo > 0:
        return 0

    now = datetime.now(timezone.utc)
    samples = [
        {
            "scan_type": "message",
            "channel": "SMS",
            "preview": "DEMO SAMPLE: Congratulations! You have won ₹50,000. Click immediately to claim your prize at [URL].",
            "classification": "PHISHING / HIGH RISK",
            "risk_score": 94,
            "ml_prob": 0.94,
            "phrases": ["won", "₹50,000", "Click immediately", "claim your prize"],
            "hours_ago": 2,
        },
        {
            "scan_type": "message",
            "channel": "WhatsApp",
            "preview": "DEMO SAMPLE: Urgent KYC alert: Your SBI bank account will be suspended in 24 hours. Share OTP at [URL].",
            "classification": "PHISHING / HIGH RISK",
            "risk_score": 97,
            "ml_prob": 0.97,
            "phrases": ["Urgent", "KYC", "bank account", "suspended", "OTP"],
            "hours_ago": 6,
        },
        {
            "scan_type": "url",
            "channel": "URL",
            "preview": "DEMO SAMPLE: http://paypa1-secure-login-verify.xyz/auth/confirm?session=98234",
            "classification": "PHISHING / HIGH RISK",
            "risk_score": 91,
            "ml_prob": 0.91,
            "phrases": ["Unencrypted HTTP", "High-Risk TLD (.xyz)", "Character-substitution lookalike targeting 'paypal'"],
            "hours_ago": 14,
        },
        {
            "scan_type": "message",
            "channel": "Email",
            "preview": "DEMO SAMPLE: Your parcel delivery fee is pending ($2.99). Confirm address details here before return.",
            "classification": "SUSPICIOUS",
            "risk_score": 58,
            "ml_prob": 0.58,
            "phrases": ["payment pending", "Confirm"],
            "hours_ago": 28,
        },
        {
            "scan_type": "url",
            "channel": "URL",
            "preview": "DEMO SAMPLE: https://bit.ly/3xDemoRedirect",
            "classification": "SUSPICIOUS",
            "risk_score": 48,
            "ml_prob": 0.44,
            "phrases": ["URL Shortener Service (bit.ly)"],
            "hours_ago": 44,
        },
        {
            "scan_type": "message",
            "channel": "Email",
            "preview": "DEMO SAMPLE: Team sync moved to 3:30 PM tomorrow in Conference Room B. Please review the sprint notes.",
            "classification": "SAFE / LIKELY SAFE",
            "risk_score": 6,
            "ml_prob": 0.06,
            "phrases": [],
            "hours_ago": 60,
        },
        {
            "scan_type": "message",
            "channel": "SMS",
            "preview": "DEMO SAMPLE: Hi! Running 10 mins late for dinner, see you outside the cafe soon.",
            "classification": "SAFE / LIKELY SAFE",
            "risk_score": 4,
            "ml_prob": 0.04,
            "phrases": [],
            "hours_ago": 88,
        },
        {
            "scan_type": "url",
            "channel": "URL",
            "preview": "DEMO SAMPLE: https://docs.python.org/3/library/urllib.parse.html",
            "classification": "SAFE / LIKELY SAFE",
            "risk_score": 5,
            "ml_prob": 0.05,
            "phrases": [],
            "hours_ago": 110,
        },
    ]

    for idx, s in enumerate(samples):
        ts = now - timedelta(hours=s["hours_ago"])
        scan_id = str(uuid.uuid4())
        scan_code = f"SHX-DEMO-{idx + 1:03d}"
        if s["scan_type"] == "url":
            ind = {
                "indicators": [{"label": p, "severity": "high", "detail": "Sample demonstration indicator"} for p in s["phrases"]],
                "metrics": {"url_length": len(s["preview"]), "subdomain_count": 0},
            }
        else:
            ind = {
                "suspicious_phrases": s["phrases"],
                "urgency_indicators": [p for p in s["phrases"] if "urgent" in p.lower() or "suspend" in p.lower() or "immediately" in p.lower()],
                "financial_indicators": [p for p in s["phrases"] if "won" in p.lower() or "₹" in p or "bank" in p.lower() or "prize" in p.lower()],
                "credential_indicators": [p for p in s["phrases"] if "otp" in p.lower() or "kyc" in p.lower()],
                "impersonation_indicators": [],
                "suspicious_links": [],
                "highlighted_spans": [],
            }
        genai = {
            "simple_summary": f"Clearly labeled DEMO SAMPLE record showing a {s['classification']} example.",
            "reason_for_classification": "Sample demonstration entry created for academic showcase and visual dashboard preview.",
            "suspicious_phrases": s["phrases"],
            "possible_phishing_techniques": ["Sample demonstration lure"] if s["risk_score"] >= 30 else ["No threat patterns flagged"],
            "evidence_from_message": s["phrases"] or ["No suspicious indicators present in this benign sample."],
            "potential_consequences": ["Sample illustration only — run live scans in the Message or URL Lab."],
            "recommended_actions": ["Run a real message or URL scan to test live ML + GenAI detection."],
            "uncertainty_and_limitations": "Explicitly labeled demonstration sample data (is_demo=True).",
            "provider": "demo-seed",
            "model": "sample-data",
            "is_fallback": True,
        }
        rec = ScanRecord(
            id=scan_id,
            scan_code=scan_code,
            user_id=user_id,
            scan_type=s["scan_type"],
            channel=s["channel"],
            content_hash=hashlib.sha256(s["preview"].encode()).hexdigest(),
            redacted_preview=s["preview"][:200],
            stored_content=None,
            classification=s["classification"],
            risk_score=s["risk_score"],
            ml_probability=s["ml_prob"],
            ml_confidence=round(max(s["ml_prob"], 1.0 - s["ml_prob"]), 4),
            model_name="Sample Demo Record (Labeled)",
            indicators_json=json.dumps(ind),
            genai_explanation_json=json.dumps(genai),
            is_demo=True,
            created_at=ts,
        )
        db.add(rec)
    db.commit()
    return len(samples)
