"""Thread-safe ML model registry and inference wrapper for ShieldX AI."""

from __future__ import annotations

import json
import sys
import threading
from pathlib import Path
from typing import Any, Dict, Optional

import joblib

from backend.core.config import MODELS_DIR
from backend.ml_engine.preprocessing import (
    CyberLexicalTransformer,
    TextNormalizerTransformer,
    UrlStructuralTransformer,
    extract_message_indicators,
)


def _load_joblib_safely(path: Path) -> Any:
    """Load a joblib pipeline, resolving legacy __main__ transformer references if needed."""
    try:
        return joblib.load(path)
    except AttributeError:
        main_mod = sys.modules.get("__main__")
        if main_mod is None:
            raise
        patched = {}
        mapping = {
            "UrlStructuralTransformer": UrlStructuralTransformer,
            "CyberLexicalTransformer": CyberLexicalTransformer,
            "TextNormalizerTransformer": TextNormalizerTransformer,
        }
        for attr, cls in mapping.items():
            if not hasattr(main_mod, attr):
                setattr(main_mod, attr, cls)
                patched[attr] = True
        try:
            return joblib.load(path)
        finally:
            for attr in patched:
                try:
                    delattr(main_mod, attr)
                except AttributeError:
                    pass


class ModelRegistry:
    """Lazy, thread-safe registry for trained Joblib pipelines and real evaluation metrics."""

    def __init__(self, models_dir: Path = MODELS_DIR) -> None:
        self._dir = models_dir
        self._lock = threading.Lock()
        self._loaded = False
        self._phishing_model = None
        self._uci_sms_model = None
        self._url_model = None
        self._metrics: Optional[Dict[str, Any]] = None
        self._load_error: Optional[str] = None

    def load(self, force: bool = False) -> None:
        with self._lock:
            if self._loaded and not force:
                return
            self._load_error = None
            errors: list[str] = []

            msg_path = self._dir / "phishing_message_model.joblib"
            uci_path = self._dir / "uci_sms_spam_model.joblib"
            url_path = self._dir / "url_threat_model.joblib"
            metrics_path = self._dir / "training_metrics.json"

            if metrics_path.exists():
                try:
                    with open(metrics_path, "r", encoding="utf-8") as f:
                        self._metrics = json.load(f)
                except Exception as exc:
                    errors.append(f"metrics: {exc}")

            for attr_name, path in (
                ("_phishing_model", msg_path),
                ("_uci_sms_model", uci_path),
                ("_url_model", url_path),
            ):
                if path.exists():
                    try:
                        setattr(self, attr_name, _load_joblib_safely(path))
                    except Exception as exc:
                        setattr(self, attr_name, None)
                        errors.append(f"{path.name}: {exc}")

            if errors:
                self._load_error = "; ".join(errors)
            self._loaded = self._phishing_model is not None and self._url_model is not None

    @property
    def is_ready(self) -> bool:
        self.load()
        return self._phishing_model is not None and self._url_model is not None

    @property
    def metrics(self) -> Optional[Dict[str, Any]]:
        self.load()
        return self._metrics

    def status_summary(self) -> Dict[str, Any]:
        self.load()
        suites = (self._metrics or {}).get("suites", {})
        phish_sel = suites.get("phishing_message", {}).get("selected_model", {})
        uci_sel = suites.get("uci_sms_spam", {}).get("selected_model", {})
        url_sel = suites.get("url_threat", {}).get("selected_model", {})
        return {
            "ready": self.is_ready,
            "phishing_model_loaded": self._phishing_model is not None,
            "uci_sms_model_loaded": self._uci_sms_model is not None,
            "url_model_loaded": self._url_model is not None,
            "load_error": self._load_error,
            "trained_at_utc": (self._metrics or {}).get("generated_at_utc"),
            "phishing_model_name": phish_sel.get("model_name"),
            "uci_sms_model_name": uci_sel.get("model_name"),
            "url_model_name": url_sel.get("model_name"),
        }

    def predict_message(
        self,
        raw_text: str,
        channel: str = "SMS",
        low_max: int = 29,
        medium_max: int = 69,
    ) -> Dict[str, Any]:
        """Run calibrated ML classification + deterministic indicator extraction on a message."""
        self.load()
        if self._phishing_model is None:
            raise RuntimeError(
                "Trained phishing message model is not available. Run `python -m backend.ml_engine.train_pipeline` first."
            )

        indicators = extract_message_indicators(raw_text)
        prob = float(self._phishing_model.predict_proba([raw_text])[0][1])

        # Calibrated confidence reflects distance from decision boundary (only exposed when calibrated)
        confidence = round(max(prob, 1.0 - prob), 4)

        uci_spam_prob: Optional[float] = None
        if self._uci_sms_model is not None:
            uci_spam_prob = round(float(self._uci_sms_model.predict_proba([raw_text])[0][1]), 4)

        # Primary score comes directly from calibrated ML probability; deterministic high-severity
        # multi-indicator triggers prevent silent misses on short smishing lures
        ml_score = prob * 100.0
        severe_hits = (
            len(indicators["credential_indicators"])
            + len(indicators["urgency_indicators"])
            + len(indicators["financial_indicators"])
            + sum(2 for lnk in indicators["suspicious_links"] if lnk["is_suspicious"])
        )
        if severe_hits >= 3 and ml_score < 65.0:
            risk_score = int(round(max(ml_score, 62.0)))
        else:
            risk_score = int(round(ml_score))
        risk_score = max(0, min(100, risk_score))

        if risk_score <= low_max:
            classification = "SAFE / LIKELY SAFE"
            risk_band = "Low Risk"
        elif risk_score <= medium_max:
            classification = "SUSPICIOUS"
            risk_band = "Medium Risk"
        else:
            classification = "PHISHING / HIGH RISK"
            risk_band = "High Risk"

        suites = (self._metrics or {}).get("suites", {})
        sel = suites.get("phishing_message", {}).get("selected_model", {})
        model_name = sel.get("model_name", "Calibrated Phishing Classifier")
        rec_thr = sel.get("recommended_threshold")
        note = (
            f"Calibrated probability ({prob:.1%}); validation F2-optimized threshold = {rec_thr}. "
            + (f"Separate UCI SMS Spam benchmark score = {uci_spam_prob:.1%} (spam ≠ phishing)." if uci_spam_prob is not None and channel == "SMS" else "")
        ).strip()

        return {
            "classification": classification,
            "risk_band": risk_band,
            "risk_score": risk_score,
            "ml_probability": round(prob, 4),
            "ml_confidence": confidence,
            "confidence_calibrated": True,
            "model_name": model_name,
            "model_benchmark_note": note,
            "uci_sms_spam_probability": uci_spam_prob,
            "indicators": indicators,
        }

    def predict_url_probability(self, raw_url: str) -> Dict[str, Any]:
        """Return calibrated URL ML probability and model metadata if loaded."""
        self.load()
        if self._url_model is None:
            return {"probability": None, "model_name": "Static Heuristic Analyzer (ML Model Missing)"}
        prob = float(self._url_model.predict_proba([raw_url])[0][1])
        suites = (self._metrics or {}).get("suites", {})
        sel = suites.get("url_threat", {}).get("selected_model", {})
        return {
            "probability": round(prob, 4),
            "model_name": sel.get("model_name", "URL Char-Ngram ML Classifier"),
        }


_registry = ModelRegistry()


def get_model_registry() -> ModelRegistry:
    """Return global singleton ModelRegistry."""
    return _registry
