"""Pord AI conversational assistant API routes (sync + real-time SSE streaming)."""

from __future__ import annotations

import json
import uuid
from typing import Iterator, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session

from backend.core.security import get_current_user
from backend.database.models import ChatMessage, ChatSession, ScanRecord, User, UserSettings
from backend.database.session import SessionLocal, get_db
from backend.genai.assistant import generate_cyberguard_reply, stream_cyberguard_reply
from backend.models.schemas import (
    AssistantChatRequest,
    AssistantChatResponse,
    AssistantMessageOut,
    AssistantSessionOut,
)

router = APIRouter(prefix="/assistant", tags=["Pord AI Assistant"])

SUGGESTED_QUESTIONS = [
    "What is phishing?",
    "Check this URL: http://paypa1-secure-verify.xyz/login",
    "Why was my message flagged?",
    "Analyze: Urgent! Your SBI KYC expired. Share OTP at http://bit.ly/3xDemo now!",
    "What should I do after clicking a suspicious link?",
    "How can I protect my WhatsApp account?",
    "How can I report cyber fraud?",
]


def _scan_record_to_ctx(rec: ScanRecord) -> dict:
    return {
        "id": rec.id,
        "scan_code": rec.scan_code,
        "scan_type": rec.scan_type,
        "channel": rec.channel,
        "classification": rec.classification,
        "risk_score": rec.risk_score,
        "model_name": rec.model_name,
        "redacted_preview": rec.redacted_preview,
        "indicators": json.loads(rec.indicators_json),
        "genai_explanation": json.loads(rec.genai_explanation_json),
        "is_demo": rec.is_demo,
    }


def _get_scan_context(db: Session, user: User, scan_id: Optional[str], include_latest: bool) -> dict | None:
    if scan_id:
        q = db.query(ScanRecord).filter(ScanRecord.id == scan_id)
        if user.role != "admin":
            q = q.filter(ScanRecord.user_id == user.id)
        rec = q.first()
        if rec:
            return _scan_record_to_ctx(rec)
    if not include_latest:
        return None
    rec = (
        db.query(ScanRecord)
        .filter(ScanRecord.user_id == user.id)
        .order_by(desc(ScanRecord.created_at))
        .first()
    )
    return _scan_record_to_ctx(rec) if rec else None


def _get_user_language(db: Session, user_id: str) -> str:
    s = db.query(UserSettings).filter(UserSettings.user_id == user_id).first()
    return (s.language or "en") if s else "en"


@router.get("/suggestions")
def get_suggestions():
    """Return recommended cybersecurity prompts for Pord AI."""
    return {"suggestions": SUGGESTED_QUESTIONS}


@router.get("/sessions")
def list_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List user's Pord AI chat sessions."""
    sessions = (
        db.query(ChatSession)
        .filter(ChatSession.user_id == current_user.id)
        .order_by(desc(ChatSession.updated_at))
        .limit(20)
        .all()
    )
    return {
        "sessions": [
            AssistantSessionOut(
                id=s.id,
                title=s.title,
                created_at=s.created_at,
                updated_at=s.updated_at,
                messages=[
                    AssistantMessageOut(
                        id=m.id,
                        role=m.role,
                        content=m.content,
                        provider=m.provider,
                        is_fallback=m.is_fallback,
                        related_scan_id=m.related_scan_id,
                        created_at=m.created_at,
                    )
                    for m in s.messages
                ],
            )
            for s in sessions
        ]
    }


def _resolve_or_create_session(
    db: Session,
    current_user: User,
    session_id: Optional[str],
    message_text: str,
) -> ChatSession:
    if session_id:
        session = (
            db.query(ChatSession)
            .filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
            .first()
        )
        if not session:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat session not found.")
        return session

    title = message_text.strip()[:60] or "Pord AI Consultation"
    session = ChatSession(id=str(uuid.uuid4()), user_id=current_user.id, title=title)
    db.add(session)
    db.flush()
    return session


@router.post("/chat", response_model=AssistantChatResponse)
def chat_with_cyberguard(
    payload: AssistantChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Send a message to Pord AI using the configured LLM + agentic scan tools."""
    session = _resolve_or_create_session(db, current_user, payload.session_id, payload.message)
    history_msgs = [{"role": m.role, "content": m.content} for m in session.messages]
    scan_ctx = _get_scan_context(db, current_user, payload.scan_id, payload.include_latest_scan_context)
    user_lang = _get_user_language(db, current_user.id)

    user_msg = ChatMessage(
        id=str(uuid.uuid4()),
        session_id=session.id,
        role="user",
        content=payload.message.strip(),
        provider="user",
        is_fallback=False,
        related_scan_id=scan_ctx["id"] if scan_ctx else None,
    )
    db.add(user_msg)
    db.flush()

    ai_out = generate_cyberguard_reply(
        user_query=payload.message.strip(),
        chat_history=history_msgs,
        latest_scan=scan_ctx,
        language=user_lang,
        db=db,
    )

    ai_msg = ChatMessage(
        id=str(uuid.uuid4()),
        session_id=session.id,
        role="assistant",
        content=ai_out["content"],
        provider=f"{ai_out['provider']}:{ai_out['model']}",
        is_fallback=bool(ai_out["is_fallback"]),
        related_scan_id=scan_ctx["id"] if scan_ctx else None,
    )
    db.add(ai_msg)
    db.commit()
    db.refresh(ai_msg)
    db.refresh(session)

    return AssistantChatResponse(
        session_id=session.id,
        title=session.title,
        reply=AssistantMessageOut(
            id=ai_msg.id,
            role=ai_msg.role,
            content=ai_msg.content,
            provider=ai_msg.provider,
            is_fallback=ai_msg.is_fallback,
            related_scan_id=ai_msg.related_scan_id,
            created_at=ai_msg.created_at,
        ),
        follow_up_suggestions=ai_out["follow_up_suggestions"],
        latest_scan_used=scan_ctx["scan_code"] if scan_ctx else None,
        inline_scan=ai_out.get("inline_scan"),
    )


@router.post("/chat/stream")
def stream_chat_with_cyberguard(
    payload: AssistantChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Stream Pord AI tool execution and tokens live over Server-Sent Events (SSE)."""
    session = _resolve_or_create_session(db, current_user, payload.session_id, payload.message)
    history_msgs = [{"role": m.role, "content": m.content} for m in session.messages]
    scan_ctx = _get_scan_context(db, current_user, payload.scan_id, payload.include_latest_scan_context)
    user_lang = _get_user_language(db, current_user.id)

    user_msg = ChatMessage(
        id=str(uuid.uuid4()),
        session_id=session.id,
        role="user",
        content=payload.message.strip(),
        provider="user",
        is_fallback=False,
        related_scan_id=scan_ctx["id"] if scan_ctx else None,
    )
    db.add(user_msg)
    db.commit()

    def _sse(data: dict) -> str:
        return f"data: {json.dumps(data)}\n\n"

    def _event_stream() -> Iterator[str]:
        stream_db = SessionLocal()
        try:
            final_payload: dict | None = None
            for ev in stream_cyberguard_reply(
                user_query=payload.message.strip(),
                chat_history=history_msgs,
                latest_scan=scan_ctx,
                language=user_lang,
                db=stream_db,
            ):
                if ev["type"] == "final":
                    final_payload = ev
                else:
                    yield _sse(ev)

            if final_payload:
                ai_msg = ChatMessage(
                    id=str(uuid.uuid4()),
                    session_id=session.id,
                    role="assistant",
                    content=final_payload["content"],
                    provider=f"{final_payload['provider']}:{final_payload['model']}",
                    is_fallback=bool(final_payload["is_fallback"]),
                    related_scan_id=scan_ctx["id"] if scan_ctx else None,
                )
                stream_db.add(ai_msg)
                stream_db.commit()
                stream_db.refresh(ai_msg)

                resp = AssistantChatResponse(
                    session_id=session.id,
                    title=session.title,
                    reply=AssistantMessageOut(
                        id=ai_msg.id,
                        role=ai_msg.role,
                        content=ai_msg.content,
                        provider=ai_msg.provider,
                        is_fallback=ai_msg.is_fallback,
                        related_scan_id=ai_msg.related_scan_id,
                        created_at=ai_msg.created_at,
                    ),
                    follow_up_suggestions=final_payload["follow_up_suggestions"],
                    latest_scan_used=scan_ctx["scan_code"] if scan_ctx else None,
                    inline_scan=final_payload.get("inline_scan"),
                )
                yield _sse({"type": "done", "response": resp.model_dump(mode="json")})
        finally:
            stream_db.close()

    return StreamingResponse(_event_stream(), media_type="text/event-stream")


@router.delete("/sessions/{session_id}")
def delete_chat_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a specific Pord AI chat session."""
    s = (
        db.query(ChatSession)
        .filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
        .first()
    )
    if not s:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat session not found.")
    db.delete(s)
    db.commit()
    return {"deleted": True, "session_id": session_id}


@router.delete("/sessions")
def clear_all_chat_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Clear all Pord AI chat history for the authenticated user."""
    deleted = (
        db.query(ChatSession)
        .filter(ChatSession.user_id == current_user.id)
        .delete(synchronize_session=False)
    )
    db.commit()
    return {"deleted_sessions": deleted}
