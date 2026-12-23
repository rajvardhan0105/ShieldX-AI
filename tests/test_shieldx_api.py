"""Comprehensive integration tests for ShieldX AI backend, ML pipelines, URL shield, AI engine, and PDF reports."""

from __future__ import annotations

import json
import pytest
from fastapi.testclient import TestClient

from backend.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="module")
def auth_headers(client: TestClient) -> dict[str, str]:
    res = client.post(
        "/api/auth/login",
        json={"email": "analyst@shieldx.ai", "password": "ShieldX@2026!"},
    )
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_engine_status_ready(client: TestClient):
    res = client.get("/api/status")
    assert res.status_code == 200
    body = res.json()
    assert body["engine_ready"] is True
    assert body["banner_text"] == "SHIELDX AI ENGINE — READY"
    ml = body["services"]["ml_engine"]
    assert ml["ready"] is True
    assert ml["phishing_model_loaded"] is True
    assert ml["uci_sms_model_loaded"] is True
    assert ml["url_model_loaded"] is True


def test_spa_and_manifest_served(client: TestClient):
    res = client.get("/")
    assert res.status_code == 200
    assert "ShieldX AI" in res.text

    manifest = client.get("/manifest.webmanifest")
    assert manifest.status_code == 200
    assert manifest.json()["short_name"] == "ShieldX AI"


def test_message_scan_stream_and_pdf_export(client: TestClient, auth_headers: dict[str, str]):
    # Temporarily force disabled fallback for deterministic fast test execution without waiting on CPU LLM
    cfg_res = client.post(
        "/api/ai/config",
        headers=auth_headers,
        json={"llm_provider": "disabled"},
    )
    assert cfg_res.status_code == 200

    try:
        stages = []
        final_result = None
        with client.stream(
            "POST",
            "/api/scans/message/stream",
            headers=auth_headers,
            json={
                "message": "URGENT: Your SBI bank account will be suspended! Share OTP at http://bit.ly/3xDemo now.",
                "channel": "SMS",
                "save_to_history": True,
            },
        ) as resp:
            assert resp.status_code == 200
            for line in resp.iter_lines():
                if not line or not line.startswith("data: "):
                    continue
                ev = json.loads(line[6:])
                stages.append(ev["stage"])
                if ev.get("result"):
                    final_result = ev["result"]

        assert len(stages) == 7
        assert final_result is not None
        assert final_result["classification"] == "PHISHING / HIGH RISK"
        assert final_result["risk_score"] >= 70
        assert final_result["ml_probability"] >= 0.7

        scan_id = final_result["scan_id"]
        pdf_res = client.get(f"/api/reports/{scan_id}/pdf", headers=auth_headers)
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"
        assert pdf_res.content.startswith(b"%PDF-")

        # Cleanup scan record
        del_res = client.delete(f"/api/scans/{scan_id}", headers=auth_headers)
        assert del_res.status_code == 200
    finally:
        client.post("/api/ai/config", headers=auth_headers, json={"llm_provider": "auto"})


def test_url_ssrf_safe_analysis(client: TestClient, auth_headers: dict[str, str]):
    client.post("/api/ai/config", headers=auth_headers, json={"llm_provider": "disabled"})
    try:
        res = client.post(
            "/api/scans/url",
            headers=auth_headers,
            json={
                "url": "http://127.0.0.1:8080/paypa1/login?verify=otp",
                "save_to_history": True,
            },
        )
        assert res.status_code == 200, res.text
        data = res.json()
        assert data["classification"] == "PHISHING / HIGH RISK"
        assert data["indicators"]["network_requests_made"] == 0
        assert data["indicators"]["ssrf_protection_active"] is True
        assert data["indicators"]["metrics"]["is_internal_ssrf_target"] is True
        client.delete(f"/api/scans/{data['scan_id']}", headers=auth_headers)
    finally:
        client.post("/api/ai/config", headers=auth_headers, json={"llm_provider": "auto"})


def test_cyberguard_agentic_inline_scan_stream(client: TestClient, auth_headers: dict[str, str]):
    client.post("/api/ai/config", headers=auth_headers, json={"llm_provider": "disabled"})
    try:
        events = []
        with client.stream(
            "POST",
            "/api/assistant/chat/stream",
            headers=auth_headers,
            json={"message": "Check this URL: http://paypa1-secure-verify.xyz/login"},
        ) as resp:
            assert resp.status_code == 200
            for line in resp.iter_lines():
                if not line or not line.startswith("data: "):
                    continue
                events.append(json.loads(line[6:]))

        inline_evs = [e for e in events if e["type"] == "inline_scan"]
        done_evs = [e for e in events if e["type"] == "done"]
        assert len(inline_evs) == 1
        assert inline_evs[0]["inline_scan"]["classification"] == "PHISHING / HIGH RISK"
        assert len(done_evs) == 1
        sid = done_evs[0]["response"]["session_id"]
        client.delete(f"/api/assistant/sessions/{sid}", headers=auth_headers)
    finally:
        client.post("/api/ai/config", headers=auth_headers, json={"llm_provider": "auto"})


def test_ai_overview_masks_secrets_and_reads_ollama(client: TestClient, auth_headers: dict[str, str]):
    res = client.get("/api/ai/overview", headers=auth_headers)
    assert res.status_code == 200
    body = res.json()
    assert "openai_api_key" not in body["config"]
    assert "gemini_api_key" not in body["config"]
    assert body["ml_engine"]["ready"] is True
    assert "recommended_catalog" in body["ollama"]
