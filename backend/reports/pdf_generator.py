"""ReportLab PDF security audit report generator with vector ShieldX AI branding."""

from __future__ import annotations

import io
from datetime import datetime, timezone
from typing import Any, Dict, List
from xml.sax.saxutils import escape

from reportlab.graphics.shapes import Circle, Drawing, Line, Polygon
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

NAVY_DARK = colors.HexColor("#050816")
NAVY_SURFACE = colors.HexColor("#0B1225")
CARD_BG = colors.HexColor("#F4F7FF")
BORDER_GRAY = colors.HexColor("#D0DCF0")
ELECTRIC_BLUE = colors.HexColor("#287BFF")
NEON_CYAN = colors.HexColor("#00B4D8")
AI_PURPLE = colors.HexColor("#6E44FF")
SAFE_GREEN = colors.HexColor("#10B981")
WARN_ORANGE = colors.HexColor("#F59E0B")
THREAT_RED = colors.HexColor("#E11D48")
TEXT_DARK = colors.HexColor("#0F172A")
TEXT_MUTED = colors.HexColor("#475569")


def _draw_shield_logo(size: float = 42.0) -> Drawing:
    """Create vector ShieldX AI logo (futuristic shield + central neural nodes)."""
    d = Drawing(size, size)
    s = size / 40.0
    # Outer shield silhouette
    shield = Polygon(
        [
            20 * s, 38 * s,
            35 * s, 32 * s,
            33 * s, 14 * s,
            20 * s, 2 * s,
            7 * s, 14 * s,
            5 * s, 32 * s,
        ],
        fillColor=NAVY_SURFACE,
        strokeColor=NEON_CYAN,
        strokeWidth=1.8,
    )
    d.add(shield)
    inner = Polygon(
        [
            20 * s, 34 * s,
            31 * s, 29 * s,
            29 * s, 16 * s,
            20 * s, 6 * s,
            11 * s, 16 * s,
            9 * s, 29 * s,
        ],
        fillColor=None,
        strokeColor=ELECTRIC_BLUE,
        strokeWidth=0.9,
    )
    d.add(inner)
    # Central AI neural network lines & nodes
    nodes = [(20 * s, 26 * s), (14 * s, 19 * s), (26 * s, 19 * s), (20 * s, 13 * s)]
    for x1, y1 in nodes:
        for x2, y2 in nodes:
            if (x1, y1) < (x2, y2):
                d.add(Line(x1, y1, x2, y2, strokeColor=ELECTRIC_BLUE, strokeWidth=0.9))
    for i, (nx, ny) in enumerate(nodes):
        d.add(
            Circle(
                nx,
                ny,
                2.0 * s if i == 0 else 1.5 * s,
                fillColor=NEON_CYAN if i % 2 == 0 else ELECTRIC_BLUE,
                strokeColor=colors.white,
                strokeWidth=0.4,
            )
        )
    return d


def _risk_color(score: int) -> colors.Color:
    if score >= 70:
        return THREAT_RED
    if score >= 30:
        return WARN_ORANGE
    return SAFE_GREEN


def generate_scan_pdf_bytes(scan: Dict[str, Any]) -> bytes:
    """Render a professional cybersecurity audit PDF report and return raw PDF bytes."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=16 * mm,
        title=f"ShieldX AI Security Audit - {scan.get('scan_code', '')}",
        author="ShieldX AI Security Platform",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ShieldXTitle",
        parent=styles["Heading1"],
        fontSize=16,
        leading=20,
        textColor=colors.white,
        fontName="Helvetica-Bold",
    )
    subtitle_style = ParagraphStyle(
        "ShieldXSub",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor("#93C5FD"),
    )
    section_style = ParagraphStyle(
        "SectionHeader",
        parent=styles["Heading2"],
        fontSize=11,
        leading=15,
        textColor=NAVY_SURFACE,
        fontName="Helvetica-Bold",
        spaceBefore=10,
        spaceAfter=5,
    )
    body_style = ParagraphStyle(
        "AuditBody",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        textColor=TEXT_DARK,
    )
    muted_style = ParagraphStyle(
        "AuditMuted",
        parent=styles["Normal"],
        fontSize=8,
        leading=11.5,
        textColor=TEXT_MUTED,
    )

    elements: List[Any] = []

    # --- Branded Dark SOC Header Banner ---
    logo = _draw_shield_logo(38)
    header_text = [
        Paragraph("SHIELDX AI — SECURITY AUDIT REPORT", title_style),
        Paragraph("Think Smarter. Detect Faster. Stay Protected. | Automated ML + GenAI Threat Assessment", subtitle_style),
    ]
    banner_table = Table(
        [[logo, header_text]],
        colWidths=[16 * mm, 162 * mm],
    )
    banner_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY_SURFACE),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    elements.append(banner_table)
    elements.append(Spacer(1, 8))

    # --- Audit Metadata & Verdict Summary ---
    risk_score = int(scan.get("risk_score", 0))
    verdict_color = _risk_color(risk_score)
    classification = escape(str(scan.get("classification", "UNKNOWN")))
    scan_code = escape(str(scan.get("scan_code", "N/A")))
    scan_type = escape(str(scan.get("scan_type", "message")).upper())
    channel = escape(str(scan.get("channel", "SMS")))
    created_at = escape(str(scan.get("created_at", datetime.now(timezone.utc).isoformat())))
    demo_tag = " [DEMO SAMPLE]" if scan.get("is_demo") else ""

    meta_rows = [
        [
            Paragraph("<b>Scan Audit ID:</b>", body_style),
            Paragraph(f"{scan_code}{escape(demo_tag)}", body_style),
            Paragraph("<b>Timestamp (UTC):</b>", body_style),
            Paragraph(created_at, body_style),
        ],
        [
            Paragraph("<b>Category / Channel:</b>", body_style),
            Paragraph(f"{scan_type} ({channel})", body_style),
            Paragraph("<b>Classification:</b>", body_style),
            Paragraph(f"<b><font color='{verdict_color.hexval()}'>{classification}</font></b>", body_style),
        ],
        [
            Paragraph("<b>Risk Score:</b>", body_style),
            Paragraph(f"<b><font color='{verdict_color.hexval()}'>{risk_score} / 100</font></b> ({escape(str(scan.get('risk_band', '')))})", body_style),
            Paragraph("<b>Primary ML Model:</b>", body_style),
            Paragraph(escape(str(scan.get("model_name", "Unknown"))), body_style),
        ],
    ]
    meta_table = Table(meta_rows, colWidths=[34 * mm, 55 * mm, 34 * mm, 55 * mm])
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), CARD_BG),
                ("BOX", (0, 0), (-1, -1), 0.75, BORDER_GRAY),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, BORDER_GRAY),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(meta_table)
    elements.append(Spacer(1, 6))

    # --- Redacted Content Preview ---
    preview = escape(str(scan.get("redacted_preview", "")))
    elements.append(Paragraph("Analyzed Target Preview (Privacy-Redacted)", section_style))
    preview_box = Table([[Paragraph(f"<font face='Courier'>{preview}</font>", body_style)]], colWidths=[178 * mm])
    preview_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER_GRAY),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(preview_box)

    # --- Section 1: Machine Learning & Deterministic Indicator Findings ---
    elements.append(Paragraph("1. Machine Learning & Heuristic Findings (Primary Detection)", section_style))
    ml_prob = scan.get("ml_probability")
    ml_conf = scan.get("ml_confidence")
    prob_str = f"{ml_prob:.1%}" if isinstance(ml_prob, (int, float)) else "Not applicable"
    conf_str = f"{ml_conf:.1%} (calibrated)" if isinstance(ml_conf, (int, float)) and scan.get("confidence_calibrated") else "Unavailable"

    indicators = scan.get("indicators") or {}
    if scan.get("scan_type") == "url":
        ind_items = [i.get("label", "") for i in indicators.get("indicators", []) if i.get("label")]
    else:
        ind_items = indicators.get("suspicious_phrases", [])

    ml_rows = [
        [Paragraph("<b>Calibrated Threat Probability</b>", body_style), Paragraph(prob_str, body_style)],
        [Paragraph("<b>Model Confidence</b>", body_style), Paragraph(conf_str, body_style)],
        [
            Paragraph("<b>Detected Indicators</b>", body_style),
            Paragraph(escape(", ".join(ind_items[:12])) if ind_items else "No explicit lexical/structural red flags matched", body_style),
        ],
    ]
    ml_table = Table(ml_rows, colWidths=[54 * mm, 124 * mm])
    ml_table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER_GRAY),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, BORDER_GRAY),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#EFF6FF")),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    elements.append(ml_table)

    # --- Section 2: Generative AI Explanation (Clearly Distinguished from ML Prediction) ---
    genai = scan.get("genai_explanation") or {}
    is_fb = genai.get("is_fallback", True)
    provider_label = (
        "Deterministic Evidence Fallback (LLM offline)"
        if is_fb
        else f"LLM Provider: {genai.get('provider', 'llm')} ({genai.get('model', '')})"
    )
    elements.append(
        Paragraph(
            f"2. Generative AI Explanation <font size='8' color='#475569'>[{escape(provider_label)}]</font>",
            section_style,
        )
    )
    elements.append(Paragraph(f"<b>Summary:</b> {escape(str(genai.get('simple_summary', '')))}", body_style))
    elements.append(Spacer(1, 3))
    elements.append(Paragraph(f"<b>Reasoning:</b> {escape(str(genai.get('reason_for_classification', '')))}", body_style))
    elements.append(Spacer(1, 4))

    def _bullet_block(title: str, items: List[str]) -> None:
        if not items:
            return
        elements.append(Paragraph(f"<b>{escape(title)}:</b>", body_style))
        for item in items[:6]:
            elements.append(Paragraph(f"• {escape(str(item))}", body_style))
        elements.append(Spacer(1, 3))

    _bullet_block("Possible Phishing Techniques", genai.get("possible_phishing_techniques", []))
    _bullet_block("Evidence from Submission", genai.get("evidence_from_message", []))
    _bullet_block("Potential Consequences", genai.get("potential_consequences", []))
    _bullet_block("Recommended Actions", genai.get("recommended_actions", []))

    # --- Section 3: Limitations & Security Disclaimer ---
    elements.append(Paragraph("3. Model Limitations & Security Disclaimer", section_style))
    limitations = escape(
        str(
            genai.get(
                "uncertainty_and_limitations",
                "Machine learning scores reflect statistical patterns and never replace human verification.",
            )
        )
    )
    disclaimer = escape(
        str(
            scan.get(
                "safety_disclaimer",
                "A low risk score reduces observed indicators in automated checks but NEVER guarantees that a message or link is safe. "
                "ShieldX AI never visits user-submitted URLs (SSRF-safe static analysis) and never asks for OTPs, PINs, or passwords.",
            )
        )
    )
    disc_table = Table(
        [
            [Paragraph(f"<b>Uncertainty:</b> {limitations}", muted_style)],
            [Paragraph(f"<b>Security Disclaimer:</b> {disclaimer}", muted_style)],
        ],
        colWidths=[178 * mm],
    )
    disc_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FFFBEB")),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#FCD34D")),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    elements.append(disc_table)

    def _footer(canvas_obj, _doc):
        canvas_obj.saveState()
        canvas_obj.setFont("Helvetica", 7.5)
        canvas_obj.setFillColor(TEXT_MUTED)
        canvas_obj.drawString(
            16 * mm,
            10 * mm,
            "ShieldX AI — Generative AI Cybersecurity & Phishing Intelligence Platform | Confidential Audit Record",
        )
        canvas_obj.drawRightString(194 * mm, 10 * mm, f"Page {canvas_obj.getPageNumber()}")
        canvas_obj.restoreState()

    doc.build(elements, onFirstPage=_footer, onLaterPages=_footer)
    return buffer.getvalue()
