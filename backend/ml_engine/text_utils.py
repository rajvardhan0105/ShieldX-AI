"""Pure-Python cybersecurity text normalization, PII redaction, and indicator extraction (zero heavy ML imports)."""

from __future__ import annotations

import ipaddress
import re
import unicodedata
from typing import Any, Dict, List, Tuple
from urllib.parse import urlparse

URL_REGEX = re.compile(
    r"(?:https?://|www\.)[^\s<>\"'\]\)]+|(?:\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|net|org|in|co|io|xyz|top|tk|ml|ga|cf|gq|click|link|info|biz|ru|cn|support|online|site|club|live|vip|icu|work)\b(?:/[^\s<>\"'\]\)]*)?)",
    re.IGNORECASE,
)
EMAIL_REGEX = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
PHONE_REGEX = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?){2}\d{3,5}")
CURRENCY_REGEX = re.compile(
    r"(?:₹|rs\.?|inr|\$|usd|€|£)\s*\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s*(?:rupees|dollars|usd|inr|crore|lakh)\b",
    re.IGNORECASE,
)

SHORTENER_DOMAINS = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "ow.ly",
    "is.gd",
    "buff.ly",
    "rb.gy",
    "cutt.ly",
    "shorturl.at",
    "rebrand.ly",
    "tiny.cc",
    "clk.im",
}

SUSPICIOUS_TLDS = {
    "xyz",
    "top",
    "tk",
    "ml",
    "ga",
    "cf",
    "gq",
    "click",
    "link",
    "work",
    "zip",
    "mov",
    "icu",
    "club",
    "buzz",
    "vip",
    "loan",
    "win",
}

INDICATOR_PATTERNS: Dict[str, Tuple[str, List[str]]] = {
    "urgency": (
        "high",
        [
            r"\burgent(?:ly)?\b",
            r"\bimmediately\b",
            r"\bact\s+now\b",
            r"\bwithin\s+\d+\s+(?:hours?|hrs?|minutes?|mins?|days?)\b",
            r"\bexpires?\s+(?:today|soon|tonight|shortly)\b",
            r"\bfinal\s+(?:notice|warning|reminder)\b",
            r"\baccount\s+(?:suspended|blocked|locked|disabled|frozen|deactivated|restricted)\b",
            r"\bsuspend(?:ed)?\b",
            r"\bterminated?\b",
            r"\blast\s+chance\b",
            r"\brespond\s+(?:now|immediately|asap)\b",
            r"\bclick\s+(?:here|below|immediately|now)\b",
            r"\bdo\s+not\s+ignore\b",
            r"\baction\s+required\b",
        ],
    ),
    "financial": (
        "high",
        [
            r"\b(?:you\s+have\s+)?won\b",
            r"\bprize\b",
            r"\blottery\b",
            r"\bjackpot\b",
            r"\breward\b",
            r"\bcashback\b",
            r"\bclaim\s+(?:your|the|now)\b",
            r"\btax\s+refund\b",
            r"\bunclaimed\s+(?:funds|money|balance|reward)\b",
            r"\bbank\s+account\b",
            r"\bcredit\s+card\b",
            r"\bdebit\s+card\b",
            r"\bupi\b",
            r"\bwire\s+transfer\b",
            r"\brefund\b",
            r"\binvoice\b",
            r"\bpayment\s+(?:failed|pending|declined|overdue)\b",
            r"\bfree\s+(?:gift|voucher|bonus|money|iphone)\b",
        ],
    ),
    "credential": (
        "critical",
        [
            r"\botp\b",
            r"\bone[\s-]+time[\s-]+password\b",
            r"\bpin\b",
            r"\bcvv\b",
            r"\bpassword\b",
            r"\bpasscode\b",
            r"\bssn\b",
            r"\bkyc\b",
            r"\bupdate\s+(?:your\s+)?(?:kyc|pan|aadhaar|account|details|billing)\b",
            r"\bverify\s+(?:your\s+)?(?:account|identity|email|number|card|wallet|bank)\b",
            r"\bconfirm\s+(?:your\s+)?(?:identity|account|password|details)\b",
            r"\bsign\s+in\s+(?:now|here|immediately)\b",
            r"\blog\s*in\s+(?:here|now|to\s+verify)\b",
            r"\bsecurity\s+code\b",
            r"\bpan\s+card\b",
            r"\baadhaar\b",
        ],
    ),
    "impersonation": (
        "medium",
        [
            r"\b(?:sbi|hdfc|icici|axis\s+bank|kotak|paytm|phonepe|gpay)\b",
            r"\b(?:paypal|amazon|netflix|apple\s+id|microsoft|google\s+security|meta\s+support)\b",
            r"\b(?:irs|hmrc|income\s+tax|customs|fedex|dhl|usps|india\s+post)\b",
            r"\b(?:security\s+(?:team|alert|department)|customer\s+(?:care|support)|help\s*desk|admin(?:istrator)?)\b",
            r"\b(?:dear\s+(?:customer|user|valued\s+member|account\s+holder))\b",
        ],
    ),
}

COMPILED_PATTERNS: Dict[str, Tuple[str, List[re.Pattern[str]]]] = {
    category: (severity, [re.compile(p, re.IGNORECASE) for p in patterns])
    for category, (severity, patterns) in INDICATOR_PATTERNS.items()
}


def normalize_unicode(text: str) -> str:
    """Normalize Unicode compatibility characters and strip invisible zero-width chars."""
    cleaned = re.sub(r"[\u200b-\u200f\u202a-\u202e\ufeff]", "", text or "")
    return unicodedata.normalize("NFKC", cleaned)


def _is_ip_host(host: str) -> bool:
    host_clean = host.strip("[]").split(":")[0]
    try:
        ipaddress.ip_address(host_clean)
        return True
    except ValueError:
        return False


def safe_urlparse(url: str):
    """Parse URL safely without raising ValueError on malformed IPv6 brackets."""
    try:
        return urlparse(url)
    except ValueError:
        sanitized = url.replace("[", "").replace("]", "")
        try:
            return urlparse(sanitized)
        except ValueError:
            return urlparse("http://invalid.local")


def _safe_hostname(parsed) -> str:
    try:
        return (parsed.hostname or "").lower()
    except ValueError:
        return ""


def normalize_for_ml(text: str) -> str:
    """Produce ML-ready text retaining semantic tokens plus cybersecurity structural tags."""
    norm = normalize_unicode(text[:12000]).strip()
    if not norm:
        return ""

    def _replace_url(match: re.Match[str]) -> str:
        raw_url = match.group(0)
        candidate = raw_url if "://" in raw_url else f"http://{raw_url}"
        parsed = safe_urlparse(candidate)
        host = _safe_hostname(parsed)
        tags = [" __URL__ "]
        if host and _is_ip_host(host):
            tags.append(" __IP_URL__ ")
        if host in SHORTENER_DOMAINS:
            tags.append(" __SHORT_URL__ ")
        if "." in host and host.rsplit(".", 1)[-1] in SUSPICIOUS_TLDS:
            tags.append(" __SUSP_TLD__ ")
        if parsed.scheme == "http":
            tags.append(" __HTTP_URL__ ")
        domain_tokens = re.sub(r"[^a-z0-9]+", " ", host)
        path_tokens = re.sub(r"[^a-z0-9]+", " ", parsed.path or "")
        return "".join(tags) + f" {domain_tokens} {path_tokens} "

    out = URL_REGEX.sub(_replace_url, norm)
    out = EMAIL_REGEX.sub(" __EMAIL__ ", out)
    out = CURRENCY_REGEX.sub(lambda m: f" __CURRENCY__ {m.group(0)} ", out)
    out = PHONE_REGEX.sub(" __PHONE__ ", out)
    out = re.sub(r"\s+", " ", out).strip().lower()
    return out


def redact_pii(text: str, max_len: int = 160) -> str:
    """Mask PII (emails, phones, long digit strings, URL queries) for privacy-safe history previews."""
    masked = normalize_unicode(text).strip()
    masked = EMAIL_REGEX.sub("[EMAIL]", masked)
    masked = URL_REGEX.sub("[URL]", masked)
    masked = PHONE_REGEX.sub("[PHONE]", masked)
    masked = re.sub(r"\b\d{4,}\b", "[NUM]", masked)
    masked = re.sub(r"\s+", " ", masked).strip()
    if len(masked) > max_len:
        return masked[: max_len - 3].rstrip() + "..."
    return masked


def extract_message_indicators(raw_text: str) -> Dict[str, Any]:
    """Deterministically extract matched cybersecurity indicators and span offsets from raw text."""
    text = normalize_unicode(raw_text[:12000])
    matches_by_cat: Dict[str, List[str]] = {
        "urgency": [],
        "financial": [],
        "credential": [],
        "impersonation": [],
    }
    spans: List[Dict[str, Any]] = []
    seen_spans: set[Tuple[int, int, str]] = set()

    for category, (severity, patterns) in COMPILED_PATTERNS.items():
        seen_phrases: set[str] = set()
        for pat in patterns:
            for m in pat.finditer(text):
                phrase = m.group(0).strip()
                key = phrase.lower()
                if key and key not in seen_phrases:
                    seen_phrases.add(key)
                    matches_by_cat[category].append(phrase)
                span_key = (m.start(), m.end(), category)
                if span_key not in seen_spans:
                    seen_spans.add(span_key)
                    spans.append(
                        {
                            "start": m.start(),
                            "end": m.end(),
                            "text": phrase,
                            "category": category,
                            "severity": severity,
                        }
                    )

    for m in CURRENCY_REGEX.finditer(text):
        phrase = m.group(0).strip()
        if phrase and phrase not in matches_by_cat["financial"]:
            matches_by_cat["financial"].append(phrase)
        span_key = (m.start(), m.end(), "financial")
        if span_key not in seen_spans:
            seen_spans.add(span_key)
            spans.append(
                {
                    "start": m.start(),
                    "end": m.end(),
                    "text": phrase,
                    "category": "financial",
                    "severity": "medium",
                }
            )

    suspicious_links: List[Dict[str, Any]] = []
    seen_urls: set[str] = set()
    for m in URL_REGEX.finditer(text):
        raw_url = m.group(0).rstrip(".,);!?'\"")
        if raw_url.lower() in seen_urls:
            continue
        seen_urls.add(raw_url.lower())
        candidate = raw_url if "://" in raw_url else f"http://{raw_url}"
        parsed = safe_urlparse(candidate)
        host = _safe_hostname(parsed)
        flags: List[str] = []
        if host and _is_ip_host(host):
            flags.append("ip_literal_host")
        if host in SHORTENER_DOMAINS:
            flags.append("url_shortener")
        if "." in host and host.rsplit(".", 1)[-1] in SUSPICIOUS_TLDS:
            flags.append("high_risk_tld")
        if raw_url.lower().startswith("http://"):
            flags.append("unencrypted_http")
        if "@" in raw_url:
            flags.append("userinfo_obfuscation")
        if host.count(".") >= 3:
            flags.append("excessive_subdomains")
        if "xn--" in host:
            flags.append("punycode_idn")

        suspicious_links.append(
            {
                "url": raw_url,
                "domain": host or raw_url,
                "flags": flags,
                "is_suspicious": len(flags) > 0,
            }
        )
        spans.append(
            {
                "start": m.start(),
                "end": m.start() + len(raw_url),
                "text": raw_url,
                "category": "link",
                "severity": "high" if flags else "medium",
            }
        )

    spans.sort(key=lambda s: (s["start"], -(s["end"] - s["start"])))
    merged_spans: List[Dict[str, Any]] = []
    for sp in spans:
        if not merged_spans or sp["start"] >= merged_spans[-1]["end"]:
            merged_spans.append(sp)

    all_phrases: List[str] = []
    for cat in ("credential", "urgency", "financial", "impersonation"):
        for p in matches_by_cat[cat]:
            if p not in all_phrases:
                all_phrases.append(p)

    return {
        "urgency_indicators": matches_by_cat["urgency"],
        "financial_indicators": matches_by_cat["financial"],
        "credential_indicators": matches_by_cat["credential"],
        "impersonation_indicators": matches_by_cat["impersonation"],
        "suspicious_links": suspicious_links,
        "suspicious_phrases": all_phrases,
        "highlighted_spans": merged_spans,
    }


def _compute_lexical_vector(text: str) -> List[float]:
    """Compute bounded non-negative structural & cybersecurity lexical features for one message."""
    raw = normalize_unicode(text[:12000])
    length = max(len(raw), 1)
    upper_count = sum(1 for c in raw if c.isupper())
    digit_count = sum(1 for c in raw if c.isdigit())
    excl_count = raw.count("!")
    quest_count = raw.count("?")
    ind = extract_message_indicators(raw)
    links = ind["suspicious_links"]
    susp_link_count = sum(1 for lnk in links if lnk["is_suspicious"])

    return [
        min(len(raw) / 1000.0, 2.0),
        upper_count / length,
        digit_count / length,
        min(excl_count / 5.0, 2.0),
        min(quest_count / 5.0, 2.0),
        min(float(len(links)), 5.0) / 5.0,
        min(float(susp_link_count), 3.0) / 3.0,
        min(float(len(ind["urgency_indicators"])), 5.0) / 5.0,
        min(float(len(ind["financial_indicators"])), 5.0) / 5.0,
        min(float(len(ind["credential_indicators"])), 5.0) / 5.0,
        min(float(len(ind["impersonation_indicators"])), 5.0) / 5.0,
        1.0 if CURRENCY_REGEX.search(raw) else 0.0,
        1.0 if EMAIL_REGEX.search(raw) else 0.0,
        1.0 if PHONE_REGEX.search(raw) else 0.0,
    ]
