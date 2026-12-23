"""SQLAlchemy ORM models for ShieldX AI."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.session import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    """Registered user account (hashed credentials, RBAC role)."""

    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(24), default="analyst", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_demo_account: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    settings: Mapped["UserSettings"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    scans: Mapped[list["ScanRecord"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    chat_sessions: Mapped[list["ChatSession"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class UserSettings(Base):
    """Per-user UI, privacy retention, and risk threshold preferences."""

    __tablename__ = "user_settings"

    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    theme: Mapped[str] = mapped_column(String(16), default="dark", nullable=False)
    language: Mapped[str] = mapped_column(String(16), default="en", nullable=False)
    email_notifications: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    high_risk_alerts: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Privacy-by-design: do NOT store full personal messages unless explicitly opted in
    store_scan_content: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    risk_low_max: Mapped[int] = mapped_column(Integer, default=29, nullable=False)
    risk_medium_max: Mapped[int] = mapped_column(Integer, default=69, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    user: Mapped[User] = relationship(back_populates="settings")


class ScanRecord(Base):
    """Persistent security scan record (message or URL)."""

    __tablename__ = "scan_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    scan_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    scan_type: Mapped[str] = mapped_column(String(16), index=True, nullable=False)  # message | url
    channel: Mapped[str] = mapped_column(String(24), index=True, nullable=False)  # SMS | WhatsApp | Email | Other | URL
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    redacted_preview: Mapped[str] = mapped_column(String(220), nullable=False)
    stored_content: Mapped[str | None] = mapped_column(Text, nullable=True)
    classification: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    risk_score: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    ml_probability: Mapped[float | None] = mapped_column(Float, nullable=True)
    ml_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    model_name: Mapped[str] = mapped_column(String(80), nullable=False)
    indicators_json: Mapped[str] = mapped_column(Text, nullable=False)
    genai_explanation_json: Mapped[str] = mapped_column(Text, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, index=True, nullable=False
    )

    user: Mapped[User] = relationship(back_populates="scans")


class ChatSession(Base):
    """Pord AI conversation session."""

    __tablename__ = "chat_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(140), default="New Security Consultation", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    user: Mapped[User] = relationship(back_populates="chat_sessions")
    messages: Mapped[list["ChatMessage"]] = relationship(
        back_populates="session", cascade="all, delete-orphan", order_by="ChatMessage.created_at"
    )


class ChatMessage(Base):
    """Individual turn in a Pord AI conversation."""

    __tablename__ = "chat_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    session_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("chat_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    role: Mapped[str] = mapped_column(String(16), nullable=False)  # user | assistant
    content: Mapped[str] = mapped_column(Text, nullable=False)
    provider: Mapped[str] = mapped_column(String(48), default="local", nullable=False)
    is_fallback: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    related_scan_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    session: Mapped[ChatSession] = relationship(back_populates="messages")


class AIRuntimeConfig(Base):
    """Persistent runtime configuration for Generative AI providers and models."""

    __tablename__ = "ai_runtime_config"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    llm_provider: Mapped[str] = mapped_column(String(32), default="auto", nullable=False)
    llm_timeout_seconds: Mapped[int] = mapped_column(Integer, default=90, nullable=False)
    ollama_base_url: Mapped[str] = mapped_column(String(255), default="http://127.0.0.1:11434", nullable=False)
    ollama_model: Mapped[str] = mapped_column(String(120), default="phishguard-ai:latest", nullable=False)
    openai_api_key: Mapped[str] = mapped_column(Text, default="", nullable=False)
    openai_base_url: Mapped[str] = mapped_column(String(255), default="https://api.openai.com/v1", nullable=False)
    openai_model: Mapped[str] = mapped_column(String(120), default="gpt-4o-mini", nullable=False)
    gemini_api_key: Mapped[str] = mapped_column(Text, default="", nullable=False)
    gemini_model: Mapped[str] = mapped_column(String(120), default="gemini-2.5-flash", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )
