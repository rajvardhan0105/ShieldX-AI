"""Zero-network, SSRF-safe URL heuristic, homograph, anatomy, and ML threat analyzer.

SECURITY INVARIANT:
This module NEVER opens URLs, performs DNS lookups, opens sockets, follows redirects,
or downloads remote content. All inspection is strictly static and offline.
"""

from __future__ import annotations

import ipaddress
import math
import re
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import parse_qs, unquote

from backend.ml_engine.text_utils import SHORTENER_DOMAINS, SUSPICIOUS_TLDS, safe_urlparse

BRAND_TARGETS = (
    "paypal",
    "google",
    "microsoft",
    "apple",
    "amazon",
    "netflix",
    "facebook",
    "instagram",
    "whatsapp",
    "sbi",
    "hdfc",
    "icici",
    "axisbank",
    "paytm",
    "phonepe",
    "chase",
    "wellsfargo",
    "bankofamerica",
    "binance",
    "coinbase",
)

CONFUSABLE_CHARS = set("аеорсуіјѕһԁԛԝАВЕКМНОРСТХ")  # Cyrillic/confusable characters commonly used in IDN homographs

SUSPICIOUS_URL_KEYWORDS = (
    "login",
    "signin",
    "sign-in",
    "verify",
    "verification",
    "secure",
    "security",
    "update",
    "account",
    "banking",
    "confirm",
    "wallet",
    "webscr",
    "auth",
    "token",
    "password",
    "passcode",
    "kyc",
    "otp",
    "invoice",
    "claim",
    "prize",
    "suspend",
    "unlock",
    "billing",
    "refund",
)

LEET_TRANS = str.maketrans({"0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s"})


def _shannon_entropy(text: str) -> float:
    if not text:
        return 0.0
    counts = Counter(text)
    length = len(text)
    return round(-sum((c / length) * math.log2(c / length) for c in counts.values()), 3)


def _check_ip_literal(host: str) -> Tuple[bool, bool, Optional[str]]:
    """Return (is_ip, is_private_or_internal, ip_version)."""
    clean = host.strip("[]")
    try:
        ip_obj = ipaddress.ip_address(clean)
        is_internal = (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_reserved
            or ip_obj.is_unspecified
        )
        return True, is_internal, f"IPv{ip_obj.version}"
    except ValueError:
        return False, False, None


def _detect_brand_lookalike(host: str) -> List[str]:
    """Detect brand names embedded in subdomains/hyphenated hosts or leet-substituted lookalikes."""
    labels = [lbl for lbl in host.split(".") if lbl]
    if len(labels) < 2:
        return []
    registered = ".".join(labels[-2:])
    findings: List[str] = []
    norm_host = host.translate(LEET_TRANS)
    for brand in BRAND_TARGETS:
        # Legitimate exact root domain check (e.g., paypal.com or www.paypal.com)
        if registered.startswith(f"{brand}.") and len(labels) <= 3 and labels[-2] == brand:
            continue
        sld = labels[-2]
        sld_dehyphen = sld.replace("-", "")
        if brand in sld and sld != brand:
            findings.append(f"Hyphenated/affixed brand pattern around '{brand}' in '{sld}'")
        elif brand in sld_dehyphen and brand not in sld:
            findings.append(f"Hyphen-obfuscated brand lookalike targeting '{brand}' in '{sld}'")
        elif brand in host and sld != brand:
            findings.append(f"Brand '{brand}' appears outside root domain ({registered})")
        elif brand in norm_host and brand not in host:
            findings.append(f"Character-substitution lookalike targeting '{brand}'")
    return findings


def _detect_homograph(raw_host: str) -> List[str]:
    findings: List[str] = []
    if "xn--" in raw_host.lower():
        findings.append("Punycode (xn--) internationalized domain label detected")
    non_ascii = [ch for ch in raw_host if ord(ch) > 127]
    if non_ascii:
        findings.append(f"Non-ASCII characters ({len(non_ascii)}) present in hostname")
    if any(ch in CONFUSABLE_CHARS for ch in raw_host):
        findings.append("Mixed-script Unicode homoglyph/confusable characters detected in hostname")
    return findings


def analyze_url_static(
    raw_url: str,
    ml_probability: Optional[float] = None,
    low_max: int = 29,
    medium_max: int = 69,
) -> Dict[str, Any]:
    """Perform comprehensive zero-network static heuristic + ML URL analysis."""
    trimmed = (raw_url or "").strip()
    has_explicit_scheme = bool(
        re.match(r"^(?:[a-zA-Z][a-zA-Z0-9+.-]*://|(?:javascript|data|vbscript|file):)", trimmed, re.IGNORECASE)
    )
    candidate = trimmed if has_explicit_scheme else f"http://{trimmed}"
    parsed = safe_urlparse(candidate)

    scheme = (parsed.scheme or "http").lower()
    netloc = parsed.netloc or ""
    try:
        raw_host = (parsed.hostname or "").lower()
    except ValueError:
        raw_host = netloc.split("@")[-1].split(":")[0].lower()
    try:
        port = parsed.port
    except ValueError:
        port = None
    userinfo = parsed.username or ""
    path = parsed.path or "/"
    query = parsed.query or ""
    fragment = parsed.fragment or ""

    # Unsafe / non-HTTP schemes check
    indicators: List[Dict[str, Any]] = []
    score = 0

    if scheme not in ("http", "https"):
        indicators.append(
            {
                "id": "unsafe_scheme",
                "label": f"Non-standard URL scheme '{scheme}://'",
                "severity": "critical",
                "detail": "Schemes like javascript:, data:, or file: can execute local payloads or bypass filters.",
                "portion": "scheme",
            }
        )
        score += 45
    elif scheme == "http":
        indicators.append(
            {
                "id": "no_https",
                "label": "Unencrypted HTTP (No TLS/HTTPS)",
                "severity": "medium",
                "detail": "Traffic over HTTP is unencrypted; however, HTTPS alone also never proves a site is trustworthy.",
                "portion": "scheme",
            }
        )
        score += 14

    is_ip, is_internal_ip, ip_ver = _check_ip_literal(raw_host)
    is_internal_hostname = raw_host in {"localhost", "localhost.localdomain", "metadata.google.internal"} or raw_host.endswith((".local", ".internal"))

    if is_ip:
        indicators.append(
            {
                "id": "ip_literal_host",
                "label": f"IP-based URL ({ip_ver}: {raw_host})",
                "severity": "high",
                "detail": "Phishing kits frequently use raw IP hosts to avoid domain registration takedowns.",
                "portion": "domain",
            }
        )
        score += 30

    if is_internal_ip or is_internal_hostname:
        indicators.append(
            {
                "id": "ssrf_internal_target",
                "label": "Private/Loopback/Internal Network Target Blocked",
                "severity": "critical",
                "detail": "ShieldX AI performs strictly offline static parsing and blocks internal network targets (SSRF defense).",
                "portion": "domain",
            }
        )
        score += 35

    if userinfo or "@" in netloc:
        indicators.append(
            {
                "id": "userinfo_at_trick",
                "label": "Embedded '@' Userinfo Credential Obfuscation",
                "severity": "critical",
                "detail": "Browsers treat text before '@' as credentials and route to the host after '@', misleading users.",
                "portion": "userinfo",
            }
        )
        score += 35
        userinfo_lower = netloc.rsplit("@", 1)[0].lower()
        spoofed_brands = [b for b in BRAND_TARGETS if b in userinfo_lower]
        if spoofed_brands:
            indicators.append(
                {
                    "id": "userinfo_brand_spoof",
                    "label": f"Brand Impersonation Before '@' ({', '.join(spoofed_brands[:3])})",
                    "severity": "critical",
                    "detail": f"Attacker embedded trusted brand name(s) before '@' while routing traffic to '{raw_host}'.",
                    "portion": "userinfo",
                }
            )
            score += 30

    # Subdomain / domain / TLD decomposition
    labels = [lbl for lbl in raw_host.split(".") if lbl] if not is_ip and raw_host else []
    tld = labels[-1] if len(labels) >= 2 else ""
    root_domain = ".".join(labels[-2:]) if len(labels) >= 2 else raw_host
    subdomains = labels[:-2] if len(labels) > 2 else []
    subdomain_count = len(subdomains)

    if subdomain_count >= 3:
        indicators.append(
            {
                "id": "excessive_subdomains",
                "label": f"Excessive Subdomains ({subdomain_count} levels)",
                "severity": "high",
                "detail": "Deeply nested subdomains are often used to mimic trusted brands before the real domain.",
                "portion": "subdomain",
            }
        )
        score += 18
    elif subdomain_count == 2:
        score += 6

    if tld in SUSPICIOUS_TLDS:
        indicators.append(
            {
                "id": "suspicious_tld",
                "label": f"High-Risk / Frequently Abused TLD (.{tld})",
                "severity": "high",
                "detail": f"The '.{tld}' top-level domain has high statistical abuse in disposable phishing campaigns.",
                "portion": "tld",
            }
        )
        score += 18

    if raw_host in SHORTENER_DOMAINS:
        indicators.append(
            {
                "id": "url_shortener",
                "label": f"URL Shortener Service ({raw_host})",
                "severity": "high",
                "detail": "Shorteners conceal the true destination domain. ShieldX AI never auto-follows redirects.",
                "portion": "domain",
            }
        )
        score += 24

    # Length & suspicious characters
    url_len = len(trimmed)
    if url_len >= 120:
        indicators.append(
            {
                "id": "long_url",
                "label": f"Abnormally Long URL ({url_len} characters)",
                "severity": "medium",
                "detail": "Long URLs with heavy parameters are often used to push real domain names out of mobile viewports.",
                "portion": "query",
            }
        )
        score += 14
    elif url_len >= 75:
        score += 6

    hyphen_count = raw_host.count("-")
    if hyphen_count >= 3:
        indicators.append(
            {
                "id": "many_hyphens",
                "label": f"Multiple Hyphens in Domain ({hyphen_count})",
                "severity": "medium",
                "detail": "Attackers chain hyphens (e.g., bank-secure-login-verify) to resemble legitimate portals.",
                "portion": "domain",
            }
        )
        score += 14

    pct_encoded = len(re.findall(r"%[0-9a-fA-F]{2}", trimmed))
    if pct_encoded >= 4:
        indicators.append(
            {
                "id": "heavy_encoding",
                "label": f"Heavy Percent-Encoding ({pct_encoded} sequences)",
                "severity": "medium",
                "detail": "Excessive percent-encoding can obscure redirect targets or malicious payloads.",
                "portion": "query",
            }
        )
        score += 12

    if "//" in path.lstrip("/"):
        indicators.append(
            {
                "id": "double_slash_path",
                "label": "Double-Slash Redirect Pattern in Path",
                "severity": "medium",
                "detail": "Embedded '//' in URL path often signals open-redirect chains.",
                "portion": "path",
            }
        )
        score += 12

    # Suspicious keywords
    decoded_lower = unquote(trimmed).lower()
    matched_keywords = [kw for kw in SUSPICIOUS_URL_KEYWORDS if kw in decoded_lower]
    if matched_keywords:
        indicators.append(
            {
                "id": "suspicious_keywords",
                "label": f"Phishing Lure Keywords ({', '.join(matched_keywords[:5])})",
                "severity": "high" if len(matched_keywords) >= 2 else "medium",
                "detail": "Credential-harvesting or urgency terms embedded inside the URL structure.",
                "portion": "path",
            }
        )
        score += min(24, 8 * len(matched_keywords))

    # Homograph & brand lookalikes
    homographs = _detect_homograph(raw_host)
    for hg in homographs:
        indicators.append(
            {
                "id": "homograph",
                "label": hg,
                "severity": "critical",
                "detail": "Homograph attacks substitute visually similar Unicode characters to impersonate trusted domains.",
                "portion": "domain",
            }
        )
        score += 32

    brand_lookalikes = _detect_brand_lookalike(raw_host)
    for bl in brand_lookalikes:
        indicators.append(
            {
                "id": "brand_lookalike",
                "label": bl,
                "severity": "critical",
                "detail": "Domain structure references a known brand outside its official root domain.",
                "portion": "domain",
            }
        )
        score += 30

    domain_entropy = _shannon_entropy(raw_host.replace(".", ""))
    if domain_entropy >= 3.85 and len(raw_host) >= 16:
        indicators.append(
            {
                "id": "high_entropy_domain",
                "label": f"High Domain Entropy ({domain_entropy} bits)",
                "severity": "medium",
                "detail": "Random-looking character distribution consistent with algorithmically generated domains.",
                "portion": "domain",
            }
        )
        score += 10

    heuristic_score = min(100, score)

    # Blend deterministic static heuristics with real trained URL ML probability when available
    if ml_probability is not None:
        ml_score = ml_probability * 100.0
        # High heuristic signals (like IP/homograph/userinfo) act as a floor boost so obvious lures aren't missed
        if heuristic_score >= 60:
            final_score = int(round(max(heuristic_score * 0.65 + ml_score * 0.35, heuristic_score * 0.85)))
        else:
            final_score = int(round(0.55 * ml_score + 0.45 * heuristic_score))
    else:
        final_score = heuristic_score

    final_score = max(0, min(100, final_score))

    if final_score <= low_max:
        classification = "SAFE / LIKELY SAFE"
        risk_band = "Low Risk"
    elif final_score <= medium_max:
        classification = "SUSPICIOUS"
        risk_band = "Medium Risk"
    else:
        classification = "PHISHING / HIGH RISK"
        risk_band = "High Risk"

    suspicious_portions = sorted({ind["portion"] for ind in indicators})
    query_params = {k: v[:2] for k, v in parse_qs(query, keep_blank_values=True).items()}

    return {
        "normalized_url": trimmed,
        "scheme": scheme,
        "https_available": scheme == "https",
        "https_trust_note": "HTTPS only encrypts traffic in transit; phishing sites routinely obtain TLS certificates.",
        "ssrf_protection_active": True,
        "network_requests_made": 0,
        "classification": classification,
        "risk_band": risk_band,
        "risk_score": final_score,
        "heuristic_score": heuristic_score,
        "ml_probability": round(ml_probability, 4) if ml_probability is not None else None,
        "metrics": {
            "url_length": url_len,
            "host_length": len(raw_host),
            "subdomain_count": subdomain_count,
            "hyphen_count": hyphen_count,
            "percent_encoded_count": pct_encoded,
            "domain_entropy": domain_entropy,
            "is_ip_based": is_ip,
            "is_internal_ssrf_target": is_internal_ip or is_internal_hostname,
            "is_url_shortener": raw_host in SHORTENER_DOMAINS,
            "has_userinfo_trick": bool(userinfo or "@" in netloc),
            "has_homograph_signals": len(homographs) > 0,
            "matched_keywords": matched_keywords,
        },
        "anatomy": {
            "scheme": scheme,
            "userinfo": userinfo or None,
            "subdomains": subdomains,
            "root_domain": root_domain,
            "tld": tld,
            "port": port,
            "path": path,
            "query_params": query_params,
            "fragment": fragment or None,
            "suspicious_portions": suspicious_portions,
        },
        "indicators": indicators,
    }
