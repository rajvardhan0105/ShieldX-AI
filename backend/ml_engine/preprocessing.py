"""Scikit-learn transformers for ShieldX AI pipelines (re-exporting pure-Python text utilities)."""

from __future__ import annotations

import re
from typing import Any, List

import numpy as np
from sklearn.base import BaseEstimator, TransformerMixin

from backend.ml_engine.text_utils import (
    COMPILED_PATTERNS,
    CURRENCY_REGEX,
    EMAIL_REGEX,
    INDICATOR_PATTERNS,
    PHONE_REGEX,
    SHORTENER_DOMAINS,
    SUSPICIOUS_TLDS,
    URL_REGEX,
    _compute_lexical_vector,
    extract_message_indicators,
    normalize_for_ml,
    normalize_unicode,
    redact_pii,
    safe_urlparse,
)

__all__ = [
    "COMPILED_PATTERNS",
    "CURRENCY_REGEX",
    "EMAIL_REGEX",
    "INDICATOR_PATTERNS",
    "PHONE_REGEX",
    "SHORTENER_DOMAINS",
    "SUSPICIOUS_TLDS",
    "URL_REGEX",
    "CyberLexicalTransformer",
    "TextNormalizerTransformer",
    "UrlStructuralTransformer",
    "extract_message_indicators",
    "normalize_for_ml",
    "normalize_unicode",
    "redact_pii",
    "safe_urlparse",
]


class CyberLexicalTransformer(BaseEstimator, TransformerMixin):
    """Scikit-learn compatible transformer extracting non-negative cybersecurity lexical features."""

    def fit(self, X: Any, y: Any = None) -> "CyberLexicalTransformer":
        return self

    def transform(self, X: Any) -> np.ndarray:
        return np.asarray([_compute_lexical_vector(str(item)) for item in X], dtype=np.float64)


class TextNormalizerTransformer(BaseEstimator, TransformerMixin):
    """Scikit-learn compatible transformer applying cybersecurity-aware text normalization."""

    def fit(self, X: Any, y: Any = None) -> "TextNormalizerTransformer":
        return self

    def transform(self, X: Any) -> List[str]:
        return [normalize_for_ml(str(item)) for item in X]


class UrlStructuralTransformer(BaseEstimator, TransformerMixin):
    """Non-negative structural feature extractor for raw URL strings."""

    SUSPICIOUS_TOKENS = (
        "login",
        "signin",
        "verify",
        "secure",
        "update",
        "account",
        "banking",
        "confirm",
        "wallet",
        "paypal",
        "webscr",
        "cmd=",
        "auth",
        "token",
        "password",
        "kyc",
        "invoice",
        "claim",
        "prize",
    )

    def fit(self, X: Any, y: Any = None) -> "UrlStructuralTransformer":
        return self

    def transform(self, X: Any) -> np.ndarray:
        rows: List[List[float]] = []
        for raw in X:
            s = str(raw).strip()
            cand = s if "://" in s else f"http://{s}"
            parsed = safe_urlparse(cand)
            try:
                host = (parsed.hostname or "").lower()
            except ValueError:
                host = ""
            path_q = (parsed.path or "") + "?" + (parsed.query or "")
            digit_cnt = sum(c.isdigit() for c in s)
            hyphen_cnt = host.count("-")
            dot_cnt = host.count(".")
            special_cnt = sum(s.count(ch) for ch in ("@", "?", "=", "&", "%", "_", "~"))
            kw_hits = sum(1 for kw in self.SUSPICIOUS_TOKENS if kw in s.lower())
            has_ip = 1.0 if re.fullmatch(r"(?:\d{1,3}\.){3}\d{1,3}", host) else 0.0
            is_http = 1.0 if s.lower().startswith("http://") else 0.0
            has_puny = 1.0 if "xn--" in host else 0.0
            rows.append(
                [
                    min(len(s) / 200.0, 2.0),
                    min(len(host) / 80.0, 2.0),
                    min(len(path_q) / 150.0, 2.0),
                    min(dot_cnt / 6.0, 2.0),
                    min(hyphen_cnt / 6.0, 2.0),
                    min(digit_cnt / max(len(s), 1), 1.0),
                    min(special_cnt / 12.0, 2.0),
                    min(kw_hits / 5.0, 2.0),
                    has_ip,
                    is_http,
                    has_puny,
                ]
            )
        return np.asarray(rows, dtype=np.float64)
