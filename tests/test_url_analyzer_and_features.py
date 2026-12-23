"""Unit & integration tests for URL analyzer hardening, batch triage, exports, and custom thresholds."""

from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

from backend.api.scans import _csv_safe
from backend.main import app
from backend.url_analyzer.analyzer import _detect_brand_lookalike, analyze_url_static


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
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_brand_lookalike_variants_and_legit_domains():
    assert _detect_brand_lookalike("paypal.com") == []
    assert _detect_brand_lookalike("www.paypal.com") == []

    affixed = _detect_brand_lookalike("paypal-secure.xyz")
    assert any("Hyphenated/affixed" in f for f in affixed)

    hyphen_obf = _detect_brand_lookalike("pay-pal.com")
    assert any("Hyphen-obfuscated" in f for f in hyphen_obf)

    sub_spoof = _detect_brand_lookalike("paypal.com.evil.xyz")
    assert any("outside root domain" in f for f in sub_spoof)

    leet = _detect_brand_lookalike("paypa1.xyz")
    assert any("Character-substitution" in f for f in leet)


def test_static_url_analyzer_homograph_userinfo_and_scheme():
    homograph = analyze_url_static("https://xn--pple-43d.com/login")
    assert homograph["network_requests_made"] == 0
    assert homograph["metrics"]["has_homograph_signals"] is True

    userinfo = analyze_url_static("https://paypal.com@evil.xyz/signin")
    assert userinfo["metrics"]["has_userinfo_trick"] is True
    assert userinfo["classification"] == "PHISHING / HIGH RISK"

    unsafe = analyze_url_static("javascript:alert(1)")
    assert any(i["id"] == "unsafe_scheme" for i in unsafe["indicators"])


def test_csv_formula_injection_neutralization():
    assert _csv_safe("=HYPERLINK('http://evil')") == "'=HYPERLINK('http://evil')"
    assert _csv_safe("+12345") == "'+12345"
    assert _csv_safe("-cmd") == "'-cmd"
    assert _csv_safe("@SUM(A1)") == "'@SUM(A1)"
    assert _csv_safe("SHX-20261219-ABC123") == "SHX-20261219-ABC123"


def test_batch_url_triage_and_history_export(client: TestClient, auth_headers: dict[str, str]):
    urls = [
        "http://paypa1-secure-verify.xyz/login",
        "http://127.0.0.1:8080/sbi/kyc/otp",
        "https://docs.python.org/3/library/urllib.parse.html",
        "http://paypa1-secure-verify.xyz/login",  # duplicate should be deduplicated
    ]
    res = client.post(
        "/api/scans/url/batch",
        headers=auth_headers,
        json={"urls": urls, "save_to_history": True},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["total"] == 3
    assert body["phishing_count"] >= 2
    assert body["items"][0]["risk_score"] >= body["items"][-1]["risk_score"]
    created_ids = [item["scan_id"] for item in body["items"] if item["scan_id"]]
    assert len(created_ids) == 3

    try:
        csv_res = client.get("/api/scans/export?format=csv", headers=auth_headers)
        assert csv_res.status_code == 200
        assert csv_res.headers["content-type"].startswith("text/csv")
        assert "scan_code,created_at_utc" in csv_res.text

        json_res = client.get("/api/scans/export?format=json", headers=auth_headers)
        assert json_res.status_code == 200
        parsed = json.loads(json_res.text)
        assert parsed["record_count"] >= 3
        assert "records" in parsed
    finally:
        for sid in created_ids:
            client.delete(f"/api/scans/{sid}", headers=auth_headers)


def test_analytics_honors_custom_user_thresholds(client: TestClient, auth_headers: dict[str, str]):
    orig = client.get("/api/settings", headers=auth_headers).json()
    try:
        upd = client.put(
            "/api/settings",
            headers=auth_headers,
            json={"risk_low_max": 20, "risk_medium_max": 60},
        )
        assert upd.status_code == 200, upd.text

        ov = client.get("/api/analytics/overview", headers=auth_headers)
        assert ov.status_code == 200
        bands = [b["band"] for b in ov.json()["charts"]["risk_distribution"]]
        assert bands == ["Low (0-20)", "Medium (21-60)", "High (61-100)"]
    finally:
        client.put(
            "/api/settings",
            headers=auth_headers,
            json={
                "risk_low_max": orig["risk_low_max"],
                "risk_medium_max": orig["risk_medium_max"],
            },
        )
