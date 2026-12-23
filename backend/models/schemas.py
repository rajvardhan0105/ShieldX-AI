"""Strict Pydantic request and response contracts for ShieldX AI."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field, model_validator


# --- Authentication ---
class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)


class UserPublic(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    is_demo_account: bool
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


# --- Settings ---
class UserSettingsUpdate(BaseModel):
    theme: Optional[Literal["dark", "light"]] = None
    language: Optional[Literal["en", "hi", "es", "fr"]] = None
    email_notifications: Optional[bool] = None
    high_risk_alerts: Optional[bool] = None
    store_scan_content: Optional[bool] = None
    risk_low_max: Optional[int] = Field(default=None, ge=5, le=70)
    risk_medium_max: Optional[int] = Field(default=None, ge=20, le=95)

    @model_validator(mode="after")
    def validate_threshold_order(self) -> "UserSettingsUpdate":
        if (
            self.risk_low_max is not None
            and self.risk_medium_max is not None
            and self.risk_low_max >= self.risk_medium_max
        ):
            raise ValueError("risk_low_max must be strictly less than risk_medium_max")
        return self


class UserSettingsOut(BaseModel):
    theme: str
    language: str
    email_notifications: bool
    high_risk_alerts: bool
    store_scan_content: bool
    risk_low_max: int
    risk_medium_max: int
    updated_at: datetime


# --- Message & URL Analysis ---
class MessageScanRequest(BaseModel):
    message: str = Field(min_length=3, max_length=12000)
    channel: Literal["SMS", "WhatsApp", "Email", "Other"] = "SMS"
    save_to_history: bool = True
    retain_content_override: Optional[bool] = None


class UrlScanRequest(BaseModel):
    url: str = Field(min_length=4, max_length=2048)
    save_to_history: bool = True
    retain_content_override: Optional[bool] = None


class BatchUrlScanRequest(BaseModel):
    urls: List[str] = Field(min_length=1, max_length=25)
    save_to_history: bool = False


class BatchUrlScanItem(BaseModel):
    url: str
    scan_id: Optional[str] = None
    scan_code: Optional[str] = None
    classification: str
    risk_band: str
    risk_score: int
    heuristic_score: int
    ml_probability: Optional[float] = None
    indicator_count: int
    top_indicator: Optional[str] = None
    is_internal_ssrf_target: bool = False
    network_requests_made: int = 0


class BatchUrlScanResponse(BaseModel):
    total: int
    safe_count: int
    suspicious_count: int
    phishing_count: int
    avg_risk_score: float
    items: List[BatchUrlScanItem]


class GenAIExplanation(BaseModel):
    simple_summary: str
    reason_for_classification: str
    suspicious_phrases: List[str]
    possible_phishing_techniques: List[str]
    evidence_from_message: List[str]
    potential_consequences: List[str]
    recommended_actions: List[str]
    uncertainty_and_limitations: str
    provider: str = "deterministic-fallback"
    model: str = "rule-evidence-v1"
    is_fallback: bool = True


class HighlightedSpan(BaseModel):
    start: int
    end: int
    text: str
    category: str
    severity: str


class ScanResultOut(BaseModel):
    scan_id: str
    scan_code: str
    scan_type: str
    channel: str
    classification: str
    risk_band: str
    risk_score: int
    ml_probability: Optional[float] = None
    ml_confidence: Optional[float] = None
    confidence_calibrated: bool
    model_name: str
    model_benchmark_note: Optional[str] = None
    redacted_preview: str
    stored_content: Optional[str] = None
    indicators: Dict[str, Any]
    genai_explanation: GenAIExplanation
    thresholds_used: Dict[str, int]
    safety_disclaimer: str
    is_demo: bool = False
    created_at: datetime


# --- Assistant ---
class AssistantChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    session_id: Optional[str] = None
    scan_id: Optional[str] = None
    include_latest_scan_context: bool = True


class AssistantMessageOut(BaseModel):
    id: str
    role: str
    content: str
    provider: str
    is_fallback: bool
    related_scan_id: Optional[str] = None
    created_at: datetime


class AssistantSessionOut(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime
    messages: List[AssistantMessageOut]


class AssistantChatResponse(BaseModel):
    session_id: str
    title: str
    reply: AssistantMessageOut
    follow_up_suggestions: List[str]
    latest_scan_used: Optional[str] = None
    inline_scan: Optional[Dict[str, Any]] = None


# --- AI Engine Management & Setup ---
class AIConfigUpdateRequest(BaseModel):
    llm_provider: Optional[Literal["auto", "ollama", "gemini", "openai", "disabled"]] = None
    llm_timeout_seconds: Optional[int] = Field(default=None, ge=10, le=300)
    ollama_model: Optional[str] = Field(default=None, min_length=1, max_length=120)
    openai_api_key: Optional[str] = Field(default=None, max_length=300)
    openai_base_url: Optional[str] = Field(default=None, max_length=255)
    openai_model: Optional[str] = Field(default=None, min_length=1, max_length=120)
    gemini_api_key: Optional[str] = Field(default=None, max_length=300)
    gemini_model: Optional[str] = Field(default=None, min_length=1, max_length=120)
    clear_openai_key: bool = False
    clear_gemini_key: bool = False


class OllamaPullRequest(BaseModel):
    model: str = Field(min_length=2, max_length=80, pattern=r"^[a-zA-Z0-9._:/-]+$")
