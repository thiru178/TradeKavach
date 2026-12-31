"""
TradeKavach 2.0 — Phase 4 PDF Analytics & Learning Progress Generator (ReportLab)

Generates a downloadable A4 PDF containing:
  - Executive KPI summary (Virtual Equity, Realized P&L, Current Risk Score, Warnings Followed)
  - Mood vs Average P&L vector bar chart (Calm / Bayam / Avasaram)
  - Warning Impact Summary & Multi-Armed Bandit Effectiveness chart
  - Stock Market Academy Quiz Score Before vs After improvement chart
  - Educational Disclaimer footer on every page

Usage:
  python3 backend/pdf_report.py input_analytics.json output_report.pdf
"""

from __future__ import annotations

import json
import sys
from datetime import datetime
from typing import Any, Dict, List

from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.charts.legends import Legend
from reportlab.graphics.shapes import Drawing, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

DISCLAIMER_TEXT = (
    "Educational purpose only. Not SEBI-registered investment advice. "
    "No buy/sell tips or profit guarantees."
)

# TradeKavach 2.0 palette
PRIMARY_TEAL = colors.HexColor("#0F766E")
SLATE_900 = colors.HexColor("#0F172A")
SLATE_600 = colors.HexColor("#475569")
SLATE_200 = colors.HexColor("#E2E8F0")
SLATE_50 = colors.HexColor("#F8FAFC")
EMERALD = colors.HexColor("#15803D")
AMBER = colors.HexColor("#B45309")
CRIMSON = colors.HexColor("#B91C1C")


def _draw_footer(canvas, doc) -> None:
    canvas.saveState()
    width, _ = A4
    canvas.setStrokeColor(SLATE_200)
    canvas.setLineWidth(0.5)
    canvas.line(1.6 * cm, 1.45 * cm, width - 1.6 * cm, 1.45 * cm)
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(SLATE_600)
    canvas.drawString(1.6 * cm, 1.0 * cm, DISCLAIMER_TEXT)
    canvas.drawRightString(width - 1.6 * cm, 1.0 * cm, f"Page {doc.page}")
    canvas.restoreState()


def _format_inr(amount: float) -> str:
    sign = "-" if amount < 0 else ""
    return f"{sign}INR {abs(amount):,.2f}"


def _build_mood_chart(mood_stats: List[Dict[str, Any]]) -> Drawing:
    drawing = Drawing(490, 190)
    labels = [str(m.get("mood", "")) for m in mood_stats] or ["Calm", "Bayam", "Avasaram"]
    values = [round(float(m.get("avgPnl", 0.0)), 2) for m in mood_stats] or [0.0, 0.0, 0.0]

    chart = VerticalBarChart()
    chart.x = 55
    chart.y = 32
    chart.width = 400
    chart.height = 125
    chart.data = [values]
    chart.categoryAxis.categoryNames = labels
    chart.categoryAxis.labels.fontName = "Helvetica"
    chart.categoryAxis.labels.fontSize = 9
    chart.valueAxis.labels.fontName = "Helvetica"
    chart.valueAxis.labels.fontSize = 8
    chart.valueAxis.forceZero = True

    min_v = min(values + [0])
    max_v = max(values + [0])
    spread = max(abs(max_v - min_v), 200)
    chart.valueAxis.valueMin = round(min_v - spread * 0.18, -1)
    chart.valueAxis.valueMax = round(max_v + spread * 0.18, -1)

    chart.bars[0].fillColor = PRIMARY_TEAL
    chart.bars[0].strokeColor = PRIMARY_TEAL
    chart.barWidth = 36
    chart.barLabelFormat = "%.0f"
    chart.barLabels.nudge = 6
    chart.barLabels.fontSize = 8
    chart.barLabels.fillColor = SLATE_900

    drawing.add(chart)
    drawing.add(String(55, 170, "Average Realized P&L by Pre-Order Mood (INR)", fontName="Helvetica-Bold", fontSize=10, fillColor=SLATE_900))
    return drawing


def _build_bandit_chart(bandit_stats: List[Dict[str, Any]]) -> Drawing:
    drawing = Drawing(490, 175)
    labels = [str(b.get("label", b.get("armName", ""))) for b in bandit_stats] or [
        "Text Warning",
        "Tamil Voice",
        "60s Wait Timer",
    ]
    rates = [round(float(b.get("cancelRate", 0.0)) * 100, 1) for b in bandit_stats] or [0.0, 0.0, 0.0]

    chart = VerticalBarChart()
    chart.x = 55
    chart.y = 30
    chart.width = 400
    chart.height = 115
    chart.data = [rates]
    chart.categoryAxis.categoryNames = labels
    chart.categoryAxis.labels.fontSize = 8.5
    chart.valueAxis.valueMin = 0
    chart.valueAxis.valueMax = 100
    chart.valueAxis.valueStep = 25
    chart.bars[0].fillColor = EMERALD
    chart.bars[0].strokeColor = EMERALD
    chart.barWidth = 38
    chart.barLabelFormat = "%.1f%%"
    chart.barLabels.nudge = 6
    chart.barLabels.fontSize = 8

    drawing.add(chart)
    drawing.add(String(55, 158, "Warning Type Effectiveness — Cancel Rate (%)", fontName="Helvetica-Bold", fontSize=10, fillColor=SLATE_900))
    return drawing


def _build_quiz_chart(quiz_progress: List[Dict[str, Any]]) -> Drawing:
    drawing = Drawing(490, 195)
    subset = quiz_progress[:6]
    labels = [str(q.get("shortTitle", q.get("lessonTitle", "")))[:14] for q in subset] or ["No Quiz Yet"]
    before_scores = [round(float(q.get("beforeScore", 0.0)), 1) for q in subset] or [0.0]
    after_scores = [round(float(q.get("afterScore", 0.0)), 1) for q in subset] or [0.0]

    chart = VerticalBarChart()
    chart.x = 55
    chart.y = 40
    chart.width = 405
    chart.height = 120
    chart.data = [before_scores, after_scores]
    chart.categoryAxis.categoryNames = labels
    chart.categoryAxis.labels.fontSize = 8
    chart.valueAxis.valueMin = 0
    chart.valueAxis.valueMax = 100
    chart.valueAxis.valueStep = 25
    chart.bars[0].fillColor = colors.HexColor("#94A3B8")
    chart.bars[1].fillColor = PRIMARY_TEAL
    chart.barSpacing = 2
    chart.groupSpacing = 12

    legend = Legend()
    legend.x = 310
    legend.y = 175
    legend.fontSize = 8
    legend.columnMaximum = 1
    legend.colorNamePairs = [
        (colors.HexColor("#94A3B8"), "Pre-Test (%)"),
        (PRIMARY_TEAL, "Post-Test (%)"),
    ]

    drawing.add(chart)
    drawing.add(legend)
    drawing.add(String(55, 173, "Academy Quiz Progress — Before vs After (%)", fontName="Helvetica-Bold", fontSize=10, fillColor=SLATE_900))
    return drawing


def generate_pdf_report(payload: Dict[str, Any], output_path: str) -> str:
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=1.6 * cm,
        rightMargin=1.6 * cm,
        topMargin=1.5 * cm,
        bottomMargin=2.0 * cm,
        title="TradeKavach 2.0 Smart Analytics & Learning Report",
        author="TradeKavach 2.0",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "TitleTK",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=19,
        textColor=SLATE_900,
        alignment=0,
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "SubtitleTK",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        textColor=SLATE_600,
        spaceAfter=14,
    )
    section_style = ParagraphStyle(
        "SectionTK",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12.5,
        textColor=SLATE_900,
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "BodyTK",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=13,
        textColor=SLATE_600,
    )

    summary = payload.get("summary", {})
    warning_impact = payload.get("warningImpact", {})
    mood_stats = payload.get("moodStats", [])
    bandit_stats = payload.get("banditStats", [])
    quiz_progress = payload.get("quizProgress", [])
    generated_at = payload.get("generatedAt") or datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")

    story: List[Any] = [
        Paragraph("TradeKavach 2.0 — Analytics & Learning Report", title_style),
        Paragraph(
            f"Generated {generated_at}  ·  Trader: {payload.get('displayName', 'Student Trader')}  ·  Educational Study Report",
            subtitle_style,
        ),
    ]

    # Executive Summary Table
    kpi_rows = [
        ["Virtual Equity", "Realized P&L", "Current Risk Score", "Avg Quiz Gain"],
        [
            _format_inr(float(summary.get("equity", 100000))),
            _format_inr(float(summary.get("totalRealizedPnl", 0))),
            f"{int(summary.get('riskScore', 0))} / 100",
            f"+{float(summary.get('avgQuizGain', 0)):.1f}%",
        ],
    ]
    kpi_table = Table(kpi_rows, colWidths=[122, 122, 122, 122])
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), SLATE_50),
                ("TEXTCOLOR", (0, 0), (-1, 0), SLATE_600),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica"),
                ("FONTSIZE", (0, 0), (-1, 0), 8),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 1), (-1, 1), 12),
                ("TEXTCOLOR", (0, 1), (-1, 1), SLATE_900),
                ("BOX", (0, 0), (-1, -1), 0.75, SLATE_200),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(kpi_table)
    story.append(Spacer(1, 10))

    # Mood vs P&L Chart
    story.append(Paragraph("1. Pre-Order Mood vs Profit & Loss", section_style))
    story.append(_build_mood_chart(mood_stats))
    story.append(Spacer(1, 6))

    mood_rows = [["Mood", "Trades", "Win Rate", "Total P&L", "Avg P&L / Trade"]]
    for row in mood_stats:
        mood_rows.append(
            [
                str(row.get("mood", "")),
                str(int(row.get("trades", 0))),
                f"{float(row.get('winRate', 0)) * 100:.1f}%",
                _format_inr(float(row.get("totalPnl", 0))),
                _format_inr(float(row.get("avgPnl", 0))),
            ]
        )
    mood_table = Table(mood_rows, colWidths=[98, 70, 88, 116, 116])
    mood_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), SLATE_50),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(mood_table)
    story.append(Spacer(1, 10))

    # Warning Impact Summary
    story.append(Paragraph("2. Warning Impact Summary & Bandit Personalization", section_style))
    impact_rows = [
        ["Warnings Triggered", "Followed (Cancelled)", "Ignored (Proceeded)", "Blocked", "Est. Loss Saved"],
        [
            str(int(warning_impact.get("totalWarnings", 0))),
            str(int(warning_impact.get("followed", 0))),
            str(int(warning_impact.get("ignored", 0))),
            str(int(warning_impact.get("blocked", 0))),
            _format_inr(float(warning_impact.get("estimatedLossSaved", 0))),
        ],
    ]
    impact_table = Table(impact_rows, colWidths=[96, 98, 98, 72, 124])
    impact_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), SLATE_50),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("TEXTCOLOR", (4, 1), (4, 1), EMERALD),
                ("FONTNAME", (4, 1), (4, 1), "Helvetica-Bold"),
            ]
        )
    )
    story.append(impact_table)
    story.append(Spacer(1, 8))
    story.append(_build_bandit_chart(bandit_stats))
    story.append(Spacer(1, 8))

    # Quiz Progress
    story.append(Paragraph("3. Stock Market Academy Learning Progress", section_style))
    story.append(_build_quiz_chart(quiz_progress))
    story.append(Spacer(1, 6))

    if quiz_progress:
        q_rows = [["Lesson Module", "Pre-Test", "Post-Test", "Improvement"]]
        for q in quiz_progress:
            delta = float(q.get("afterScore", 0)) - float(q.get("beforeScore", 0))
            q_rows.append(
                [
                    str(q.get("lessonTitle", "")),
                    f"{float(q.get('beforeScore', 0)):.0f}%",
                    f"{float(q.get('afterScore', 0)):.0f}%",
                    f"{'+' if delta >= 0 else ''}{delta:.0f}%",
                ]
            )
        q_table = Table(q_rows, colWidths=[240, 82, 82, 84])
        q_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), SLATE_50),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                    ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(q_table)
    else:
        story.append(Paragraph("No quiz attempts recorded yet. Complete Academy pre/post tests to track learning gains.", body_style))

    story.append(Spacer(1, 14))
    story.append(
        Paragraph(
            f"<b>Educational Disclaimer:</b> {DISCLAIMER_TEXT} Virtual prices and analytics in this document are generated strictly for financial literacy study.",
            body_style,
        )
    )

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    return output_path


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python3 backend/pdf_report.py <input.json> <output.pdf>", file=sys.stderr)
        sys.exit(1)
    with open(sys.argv[1], "r", encoding="utf-8") as fp:
        data = json.load(fp)
    generate_pdf_report(data, sys.argv[2])
