#!/usr/bin/env python3
"""Generate crisp, editorial, standalone A4 PDF study guides for every R26 unit/module.

Outputs PDFs to: study-guides/<CODE>/<CODE>-unit-<N>.pdf
Idempotently registers generated PDFs in: data/materials/index.json (id prefix: 'guide-').

Usage:
    python3 scripts/generate_study_guides.py
    python3 scripts/generate_study_guides.py --courses 26PYC02 26EGC02
    python3 scripts/generate_study_guides.py --no-register
"""

import argparse
import json
import os
import re
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    HRFlowable,
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data")
OUT_ROOT = os.path.join(ROOT, "study-guides")
MAT_INDEX_PATH = os.path.join(DATA_DIR, "materials", "index.json")

# Site light palette (zero violet/purple)
INK = colors.HexColor("#1c2b30")
MUTED = colors.HexColor("#56656b")
TEAL = colors.HexColor("#1f5f5b")
TEAL_DARK = colors.HexColor("#174a47")
TEAL_SOFT = colors.HexColor("#eaf2f1")
IVORY = colors.HexColor("#f6f2ea")
SURFACE = colors.HexColor("#f1ece3")
PAPER_WHITE = colors.HexColor("#ffffff")
RULE = colors.HexColor("#d6d0c5")
AMBER = colors.HexColor("#b7791f")
AMBER_TEXT = colors.HexColor("#8a5a12")
AMBER_SOFT = colors.HexColor("#fbf3e4")
OK_TEXT = colors.HexColor("#0f7d45")
ERR_TEXT = colors.HexColor("#b42318")

ROMAN = {1: "I", 2: "II", 3: "III", 4: "IV", 5: "V"}

FALLBACK_SHORTS = {
    "26MTC01": "CNM",
    "26PYC01": "OQT",
    "26CSC01": "PSPC",
    "26EGC01": "CE",
    "26ECC40": "BES",
    "26PYC02": "OQT Lab",
    "26EGC02": "CS Lab",
    "26CSC02": "PSPC Lab",
    "26MEC02": "CAED",
    "26ECC41": "BES Lab",
}


def safe(text):
    """Escape text for ReportLab Paragraph XML and normalize newlines."""
    if text is None:
        return ""
    s = str(text).strip()
    s = escape(s)
    s = s.replace("\n", "<br/>")
    return s


def unit_label(unit_num, is_lab):
    if is_lab:
        return f"Module {unit_num}"
    return f"Unit {ROMAN.get(unit_num, str(unit_num))}"


def clean_topic_short(title):
    """Extract concise topic label after colon if present."""
    if ":" in title:
        return title.split(":", 1)[1].strip()
    return title.strip()


def register_fonts():
    """Register LiberationSans Unicode TrueType family when available (covers IPA & math)."""
    base = "/usr/share/fonts/liberation-sans-fonts"
    files = {
        "Body": "LiberationSans-Regular.ttf",
        "Body-Bold": "LiberationSans-Bold.ttf",
        "Body-Italic": "LiberationSans-Italic.ttf",
        "Body-BoldItalic": "LiberationSans-BoldItalic.ttf",
    }
    if all(os.path.exists(os.path.join(base, fn)) for fn in files.values()):
        for name, fn in files.items():
            if name not in pdfmetrics.getRegisteredFontNames():
                pdfmetrics.registerFont(TTFont(name, os.path.join(base, fn)))
        pdfmetrics.registerFontFamily(
            "Body",
            normal="Body",
            bold="Body-Bold",
            italic="Body-Italic",
            boldItalic="Body-BoldItalic",
        )
        return "Body", "Body-Bold", "Body-Italic"
    return "Helvetica", "Helvetica-Bold", "Helvetica-Oblique"


FONT_REGULAR, FONT_BOLD, FONT_ITALIC = register_fonts()


def build_styles():
    return {
        "kicker": ParagraphStyle(
            "kicker",
            fontName=FONT_BOLD,
            fontSize=8.0,
            leading=11,
            textColor=TEAL,
            spaceAfter=3,
        ),
        "title": ParagraphStyle(
            "title",
            fontName=FONT_BOLD,
            fontSize=19.5,
            leading=24,
            textColor=INK,
            spaceAfter=4,
        ),
        "subtitle": ParagraphStyle(
            "subtitle",
            fontName=FONT_REGULAR,
            fontSize=9.8,
            leading=13.5,
            textColor=MUTED,
            spaceAfter=10,
        ),
        "section": ParagraphStyle(
            "section",
            fontName=FONT_BOLD,
            fontSize=12.0,
            leading=16,
            textColor=INK,
            spaceBefore=12,
            spaceAfter=5,
            keepWithNext=True,
        ),
        "section_kicker": ParagraphStyle(
            "section_kicker",
            fontName=FONT_BOLD,
            fontSize=7.2,
            leading=9.5,
            textColor=TEAL,
            spaceBefore=10,
            spaceAfter=1,
            keepWithNext=True,
        ),
        "body": ParagraphStyle(
            "body",
            fontName=FONT_REGULAR,
            fontSize=9.3,
            leading=13.8,
            textColor=INK,
            spaceAfter=4,
            alignment=TA_LEFT,
        ),
        "body_muted": ParagraphStyle(
            "body_muted",
            fontName=FONT_REGULAR,
            fontSize=8.5,
            leading=12.2,
            textColor=MUTED,
            spaceAfter=2,
        ),
        "callout_label": ParagraphStyle(
            "callout_label",
            fontName=FONT_BOLD,
            fontSize=7.5,
            leading=10,
            textColor=TEAL,
            spaceAfter=2,
        ),
        "amber_label": ParagraphStyle(
            "amber_label",
            fontName=FONT_BOLD,
            fontSize=7.5,
            leading=10,
            textColor=AMBER_TEXT,
            spaceAfter=2,
        ),
        "concept_num": ParagraphStyle(
            "concept_num",
            fontName=FONT_BOLD,
            fontSize=8.5,
            leading=12,
            textColor=TEAL,
            alignment=TA_CENTER,
        ),
        "q_meta": ParagraphStyle(
            "q_meta",
            fontName=FONT_BOLD,
            fontSize=7.6,
            leading=10,
            textColor=MUTED,
            spaceAfter=2,
        ),
        "q_text": ParagraphStyle(
            "q_text",
            fontName=FONT_BOLD,
            fontSize=9.2,
            leading=13.2,
            textColor=INK,
            spaceAfter=3,
        ),
        "opt": ParagraphStyle(
            "opt",
            fontName=FONT_REGULAR,
            fontSize=8.7,
            leading=12.0,
            textColor=INK,
            leftIndent=10,
            spaceAfter=1.2,
        ),
        "table_hdr": ParagraphStyle(
            "table_hdr",
            fontName=FONT_BOLD,
            fontSize=7.8,
            leading=10.5,
            textColor=PAPER_WHITE,
        ),
        "table_cell": ParagraphStyle(
            "table_cell",
            fontName=FONT_REGULAR,
            fontSize=8.2,
            leading=11.4,
            textColor=INK,
        ),
        "key_head": ParagraphStyle(
            "key_head",
            fontName=FONT_BOLD,
            fontSize=8.5,
            leading=11.6,
            textColor=INK,
            spaceAfter=1.5,
        ),
        "key_body": ParagraphStyle(
            "key_body",
            fontName=FONT_REGULAR,
            fontSize=8.2,
            leading=11.4,
            textColor=INK,
            spaceAfter=1.5,
        ),
        "key_hint": ParagraphStyle(
            "key_hint",
            fontName=FONT_ITALIC,
            fontSize=8.0,
            leading=11.0,
            textColor=MUTED,
            spaceAfter=1,
        ),
    }


class NumberedCanvas(canvas.Canvas):
    """Two-pass canvas printing running header/footer with 'Page X of Y'."""

    def __init__(self, *args, meta_left="", meta_right="", **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []
        self._meta_left = meta_left
        self._meta_right = meta_right

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_chrome(num_pages)
            super().showPage()
        super().save()

    def _draw_chrome(self, total_pages):
        w, h = A4
        left = 17 * mm
        right = w - 17 * mm
        page_num = self._pageNumber

        self.saveState()
        if page_num == 1:
            # Subtle editorial top accent stripe on page 1
            self.setFillColor(TEAL)
            self.rect(0, h - 3.5 * mm, w, 3.5 * mm, stroke=0, fill=1)
        else:
            self.setStrokeColor(RULE)
            self.setLineWidth(0.5)
            self.line(left, h - 13.5 * mm, right, h - 13.5 * mm)
            self.setFont(FONT_BOLD, 7.2)
            self.setFillColor(TEAL)
            self.drawString(left, h - 11.5 * mm, self._meta_left)
            self.setFont(FONT_REGULAR, 7.2)
            self.setFillColor(MUTED)
            self.drawRightString(right, h - 11.5 * mm, self._meta_right)

        # Bottom footer on all pages
        self.setStrokeColor(RULE)
        self.setLineWidth(0.5)
        self.line(left, 13.5 * mm, right, 13.5 * mm)
        self.setFont(FONT_REGULAR, 7.2)
        self.setFillColor(MUTED)
        self.drawString(left, 9.2 * mm, "Chaitanya Saraswati  ·  CBIT R26 Semester-1 Study Guide")
        self.setFont(FONT_BOLD, 7.2)
        self.setFillColor(INK)
        self.drawRightString(right, 9.2 * mm, f"Page {page_num} of {total_pages}")
        self.restoreState()


def make_section_heading(kicker_text, title_text, styles):
    return [
        Paragraph(safe(kicker_text.upper()), styles["section_kicker"]),
        Paragraph(safe(title_text), styles["section"]),
        HRFlowable(width="100%", thickness=0.75, color=RULE, spaceBefore=0, spaceAfter=6),
    ]


def filter_experiments_for_module(experiments, unit_obj):
    """Select experiments belonging to a lab module based on title/syllabusTopics range."""
    if not experiments:
        return []
    title = unit_obj.get("title", "")
    # EGC02 has CALL-1..5 and ICS-1..5
    if "CALL" in title:
        return [e for e in experiments if str(e.get("no", "")).startswith("CALL")]
    if "ICS" in title:
        return [e for e in experiments if str(e.get("no", "")).startswith("ICS")]
    # ECC41 Module 2 includes Enquiries and 11 (A/B)
    if "Exps 7-11B" in title or "Enquiries" in title:
        return [
            e for e in experiments
            if re.match(r"^(7|8|9|10|11)", str(e.get("no", "")))
            or "Enquiry" in str(e.get("no", ""))
        ]
    # Generic numeric range Exps A-B
    m = re.search(r"Exps?\s+(\d+)\s*[-–]\s*(\d+)", title)
    if m:
        lo, hi = int(m.group(1)), int(m.group(2))
        out = []
        for e in experiments:
            nm = re.match(r"^(\d+)", str(e.get("no", "")))
            if nm and lo <= int(nm.group(1)) <= hi:
                out.append(e)
        return out
    return experiments


def diff_color_hex(diff):
    d = (diff or "").lower()
    if d == "easy":
        return "#0f7d45"
    if d == "hard":
        return "#b42318"
    return "#8a5a12"


def load_practice_questions(code, unit_num, unit_obj, styles):
    """Load practice set from data/practice/<CODE>.json; fallback to unit questionBank."""
    p_path = os.path.join(DATA_DIR, "practice", f"{code}.json")
    if os.path.exists(p_path):
        pdata = json.load(open(p_path, encoding="utf-8"))
        for u in pdata.get("units", []):
            if int(u.get("unit", -1)) == int(unit_num):
                return u.get("questions", []), True
    # Fallback to syllabus questionBank if practice JSON isn't present yet
    fb = []
    for q in unit_obj.get("questionBank", []):
        fb.append({
            "id": q.get("id", ""),
            "type": (q.get("type") or "short").lower().replace(" answer", ""),
            "difficulty": q.get("difficulty", "Medium"),
            "topic": q.get("source", "Syllabus"),
            "question": q.get("question", ""),
            "answerText": "",
            "hint": q.get("hint", ""),
            "explanation": q.get("hint", ""),
        })
    return fb, False


def render_unit_pdf(course, unit_obj, experiments, out_path):
    code = course["code"]
    short = course.get("short") or FALLBACK_SHORTS.get(code, code)
    is_lab = course["type"] == "Practical"
    u_num = int(unit_obj["unit"])
    u_lbl = unit_label(u_num, is_lab)
    u_title = unit_obj.get("title", f"{u_lbl}")
    content_w = A4[0] - 34 * mm  # 176mm usable width

    styles = build_styles()
    story = []

    # ── Masthead ──
    course_kind = "PRACTICAL / LAB" if is_lab else "THEORY"
    kicker = f"{short}  ·  {code}  ·  {course_kind}  ·  {course['credits']:g} CREDITS  ·  {u_lbl.upper()}"
    story.append(Paragraph(safe(kicker), styles["kicker"]))
    story.append(Paragraph(safe(u_title), styles["title"]))
    story.append(
        Paragraph(
            safe(f"{course['title']}  |  CIE {course['cie']} · SEE {course['see']} · {course['hours']} hrs/week"),
            styles["subtitle"],
        )
    )

    # Syllabus Topics Box
    syl_text = unit_obj.get("syllabusTopics", "").strip()
    if syl_text:
        syl_box = Table(
            [[
                [
                    Paragraph("OFFICIAL R26 SYLLABUS TOPICS", styles["callout_label"]),
                    Paragraph(safe(syl_text), styles["body"]),
                ]
            ]],
            colWidths=[content_w],
        )
        syl_box.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), IVORY),
            ("LINEBEFORE", (0, 0), (0, -1), 3.0, TEAL),
            ("LINEABOVE", (0, 0), (-1, 0), 0.4, RULE),
            ("LINEBELOW", (0, -1), (-1, -1), 0.4, RULE),
            ("LINERIGHT", (-1, 0), (-1, -1), 0.4, RULE),
            ("LEFTPADDING", (0, 0), (-1, -1), 10),
            ("RIGHTPADDING", (0, 0), (-1, -1), 10),
            ("TOPPADDING", (0, 0), (-1, -1), 7),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ]))
        story.append(syl_box)
        story.append(Spacer(1, 5))

    # ── Section 1: Core Notes & Key Concepts ──
    story.extend(make_section_heading("Section 01  ·  Core Study Notes", "Summary & Key Concepts", styles))
    summary = unit_obj.get("summary", "").strip()
    if summary:
        story.append(Paragraph(safe(summary), styles["body"]))
        story.append(Spacer(1, 4))

    concepts = unit_obj.get("keyConcepts", [])
    if concepts:
        rows = []
        for idx, ctext in enumerate(concepts, start=1):
            rows.append([
                Paragraph(f"{idx:02d}", styles["concept_num"]),
                Paragraph(safe(ctext), styles["body"]),
            ])
        ctable = Table(rows, colWidths=[11 * mm, content_w - 11 * mm], repeatRows=0)
        ctable.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("BACKGROUND", (0, 0), (0, -1), TEAL_SOFT),
            ("BACKGROUND", (1, 0), (1, -1), PAPER_WHITE),
            ("GRID", (0, 0), (-1, -1), 0.4, RULE),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(ctable)
        story.append(Spacer(1, 4))

    # For Lab courses: compact Experiments overview table
    mod_exps = filter_experiments_for_module(experiments, unit_obj) if is_lab else []
    if mod_exps:
        story.append(Spacer(1, 4))
        story.append(Paragraph("MODULE EXPERIMENTS AT A GLANCE", styles["callout_label"]))
        exp_rows = [[
            Paragraph("Exp", styles["table_hdr"]),
            Paragraph("Experiment Title & Core Procedure", styles["table_hdr"]),
        ]]
        for e in mod_exps:
            eno = safe(str(e.get("no", "")))
            etitle = safe(e.get("title", ""))
            eproc = safe(e.get("procedure", ""))
            exp_rows.append([
                Paragraph(f"<b>{eno}</b>", styles["table_cell"]),
                Paragraph(f"<b>{etitle}</b><br/><font color='#56656b'>{eproc}</font>", styles["table_cell"]),
            ])
        etable = Table(exp_rows, colWidths=[17 * mm, content_w - 17 * mm], repeatRows=1)
        etable.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), INK),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [PAPER_WHITE, IVORY]),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("GRID", (0, 0), (-1, -1), 0.35, RULE),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 4.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
        ]))
        story.append(etable)
        story.append(Spacer(1, 4))

    # ── Section 2: Quick-Glance Reference Table ──
    qg = unit_obj.get("quickGlance", [])
    if qg:
        story.extend(make_section_heading("Section 02  ·  Rapid Revision", "Quick-Glance Reference Sheet", styles))
        qg_rows = [[
            Paragraph("#", styles["table_hdr"]),
            Paragraph("Key Fact / Formula / Rule to Remember", styles["table_hdr"]),
        ]]
        for idx, item in enumerate(qg, start=1):
            qg_rows.append([
                Paragraph(f"<b>{idx}</b>", styles["table_cell"]),
                Paragraph(safe(item), styles["table_cell"]),
            ])
        qgt = Table(qg_rows, colWidths=[10 * mm, content_w - 10 * mm], repeatRows=1)
        qgt.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), TEAL_DARK),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [PAPER_WHITE, TEAL_SOFT]),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("GRID", (0, 0), (-1, -1), 0.35, RULE),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 7),
            ("TOPPADDING", (0, 0), (-1, -1), 4.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
        ]))
        story.append(qgt)
        story.append(Spacer(1, 4))

    # ── Section 3: Worked Example ──
    worked = unit_obj.get("workedExample", "").strip()
    if worked:
        wk_block = [
            *make_section_heading("Section 03  ·  Application", "Step-by-Step Worked Example", styles),
        ]
        wk_box = Table(
            [[
                [
                    Paragraph("WORKED SOLUTION", styles["amber_label"]),
                    Paragraph(safe(worked), styles["body"]),
                ]
            ]],
            colWidths=[content_w],
        )
        wk_box.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), AMBER_SOFT),
            ("LINEBEFORE", (0, 0), (0, -1), 3.0, AMBER),
            ("LINEABOVE", (0, 0), (-1, 0), 0.4, RULE),
            ("LINEBELOW", (0, -1), (-1, -1), 0.4, RULE),
            ("LINERIGHT", (-1, 0), (-1, -1), 0.4, RULE),
            ("LEFTPADDING", (0, 0), (-1, -1), 10),
            ("RIGHTPADDING", (0, 0), (-1, -1), 10),
            ("TOPPADDING", (0, 0), (-1, -1), 7),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ]))
        wk_block.append(wk_box)
        story.append(KeepTogether(wk_block))

    # ── Section 4: Practice Questions ──
    questions, has_full_practice = load_practice_questions(code, u_num, unit_obj, styles)
    if questions:
        story.append(PageBreak())
        q_subtitle = (
            f"Practice Questions ({len(questions)} Original Exam-Ready Items)"
            if has_full_practice
            else f"Practice Questions ({len(questions)} Syllabus Prompts)"
        )
        story.extend(make_section_heading("Section 04  ·  Self-Test", q_subtitle, styles))
        story.append(
            Paragraph(
                "Attempt all questions before checking the Hints &amp; Answer Key at the back. "
                "This PDF also works side-by-side with the interactive practice pane on the portal.",
                styles["body_muted"],
            )
        )
        story.append(Spacer(1, 5))

        for idx, q in enumerate(questions, start=1):
            qtype = (q.get("type") or "short").upper()
            diff = q.get("difficulty") or "Medium"
            dcol = diff_color_hex(diff)
            topic = q.get("topic") or "Core"
            qid = q.get("id") or f"Q{idx:02d}"

            inner = [
                Paragraph(
                    f"<font color='#1f5f5b'><b>Q{idx:02d}</b></font>  ·  "
                    f"<b>{safe(qtype)}</b>  ·  "
                    f"<font color='{dcol}'><b>{safe(diff)}</b></font>  ·  "
                    f"{safe(topic)}  "
                    f"<font color='#9aa6ab'>({safe(qid)})</font>",
                    styles["q_meta"],
                ),
                Paragraph(safe(q.get("question", "")), styles["q_text"]),
            ]

            opts = q.get("options")
            if isinstance(opts, list) and opts:
                letters = ["A", "B", "C", "D"]
                for oi, otext in enumerate(opts):
                    lbl = letters[oi] if oi < len(letters) else str(oi + 1)
                    inner.append(Paragraph(f"<b>({lbl})</b>  {safe(otext)}", styles["opt"]))
            else:
                # Subtle answer-space line for written practice
                inner.append(Spacer(1, 2))
                inner.append(
                    Paragraph(
                        "<font color='#8c989e'><i>Write your steps/answer concisely, then verify in the Answer Key.</i></font>",
                        styles["body_muted"],
                    )
                )

            card = Table([[inner]], colWidths=[content_w])
            card.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), PAPER_WHITE),
                ("BOX", (0, 0), (-1, -1), 0.45, RULE),
                ("LINEBEFORE", (0, 0), (0, -1), 2.2, TEAL if qtype == "MCQ" else AMBER),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 5.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5.5),
            ]))
            story.append(KeepTogether([card, Spacer(1, 4.5)]))

        # ── Section 5: Hints & Answer Key ──
        story.append(PageBreak())
        story.extend(make_section_heading("Section 05  ·  Check Your Work", "Hints, Answers & Explanations", styles))

        for idx, q in enumerate(questions, start=1):
            qtype = (q.get("type") or "short").upper()
            hint = q.get("hint", "").strip()
            ans_text = q.get("answerText", "").strip()
            expl = q.get("explanation", "").strip()
            opts = q.get("options")
            ans_idx = q.get("answer")

            ans_prefix = ""
            if isinstance(opts, list) and isinstance(ans_idx, int) and 0 <= ans_idx < len(opts):
                letters = ["A", "B", "C", "D"]
                ans_prefix = f"({letters[ans_idx]}) "
                if not ans_text:
                    ans_text = str(opts[ans_idx])

            parts = [
                Paragraph(
                    f"<font color='#1f5f5b'><b>Q{idx:02d}</b></font>  ·  {safe(qtype)}  ·  {safe(q.get('topic', ''))}",
                    styles["key_head"],
                )
            ]
            if ans_text:
                parts.append(
                    Paragraph(
                        f"<font color='#0f7d45'><b>Answer:</b></font> {safe(ans_prefix + ans_text)}",
                        styles["key_body"],
                    )
                )
            if hint:
                parts.append(Paragraph(f"<b>Hint:</b> {safe(hint)}", styles["key_hint"]))
            if expl and expl != hint:
                parts.append(Paragraph(f"<b>Explanation:</b> {safe(expl)}", styles["key_body"]))

            kcard = Table([[parts]], colWidths=[content_w])
            kcard.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), IVORY if idx % 2 == 0 else PAPER_WHITE),
                ("BOX", (0, 0), (-1, -1), 0.35, RULE),
                ("LEFTPADDING", (0, 0), (-1, -1), 7.5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7.5),
                ("TOPPADDING", (0, 0), (-1, -1), 4.2),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4.2),
            ]))
            story.append(KeepTogether([kcard, Spacer(1, 3.2)]))

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    doc = SimpleDocTemplate(
        out_path,
        pagesize=A4,
        leftMargin=17 * mm,
        rightMargin=17 * mm,
        topMargin=19 * mm,
        bottomMargin=17 * mm,
        title=f"{short} {code} — {u_title}",
        author="Chaitanya Saraswati",
        subject=f"CBIT R26 Semester-1 {u_lbl} Study Guide",
    )

    meta_left = f"{short}  ·  {code}  ·  {u_lbl}"
    meta_right = clean_topic_short(u_title)[:58]

    doc.build(
        story,
        canvasmaker=lambda *args, **kwargs: NumberedCanvas(
            *args, meta_left=meta_left, meta_right=meta_right, **kwargs
        ),
    )


def register_guides_in_index(courses):
    """Idempotently replace all id='guide-*' entries in data/materials/index.json."""
    mdata = json.load(open(MAT_INDEX_PATH, encoding="utf-8"))
    kept = [m for m in mdata.get("materials", []) if not str(m.get("id", "")).startswith("guide-")]

    new_entries = []
    for c in courses:
        code = c["code"]
        short = c.get("short") or FALLBACK_SHORTS.get(code, code)
        is_lab = c["type"] == "Practical"
        udata = json.load(open(os.path.join(DATA_DIR, "units", f"{code}.json"), encoding="utf-8"))
        for u in sorted(udata["units"], key=lambda x: int(x["unit"])):
            u_num = int(u["unit"])
            rel_path = f"study-guides/{code}/{code}-unit-{u_num}.pdf"
            abs_path = os.path.join(ROOT, rel_path)
            if not os.path.exists(abs_path):
                continue
            u_lbl = unit_label(u_num, is_lab)
            topic = clean_topic_short(u.get("title", u_lbl))
            new_entries.append({
                "id": f"guide-{code.lower()}-unit-{u_num}",
                "title": f"{short} {u_lbl} Study Guide & Practice Set",
                "fileName": f"{code}-unit-{u_num}.pdf",
                "course": code,
                "unit": u_lbl,
                "topic": topic,
                "category": "Study Guide",
                "format": "PDF",
                "sizeBytes": os.path.getsize(abs_path),
                "file": rel_path,
                "previewFile": rel_path,
                "notes": f"Generated R26 {short} ({code}) {u_lbl} study guide with core notes, quick-glance sheet, worked example, practice questions, hints & answer key.",
            })

    mdata["materials"] = kept + new_entries
    mdata["totalFiles"] = len(mdata["materials"])
    json.dump(mdata, open(MAT_INDEX_PATH, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    open(MAT_INDEX_PATH, "a", encoding="utf-8").write("\n")
    return len(new_entries), mdata["totalFiles"]


def main():
    parser = argparse.ArgumentParser(description="Generate editorial R26 PDF study guides.")
    parser.add_argument("--courses", nargs="*", help="Optional subset of course codes (e.g. 26PYC02).")
    parser.add_argument("--no-register", action="store_true", help="Skip updating data/materials/index.json.")
    args = parser.parse_args()

    cdata = json.load(open(os.path.join(DATA_DIR, "courses.json"), encoding="utf-8"))
    all_courses = cdata["courses"]
    target_set = set(args.courses) if args.courses else None
    selected = [c for c in all_courses if not target_set or c["code"] in target_set]

    generated = 0
    for c in selected:
        code = c["code"]
        udata = json.load(open(os.path.join(DATA_DIR, "units", f"{code}.json"), encoding="utf-8"))
        experiments = udata.get("experiments", [])
        for u in sorted(udata["units"], key=lambda x: int(x["unit"])):
            u_num = int(u["unit"])
            out_path = os.path.join(OUT_ROOT, code, f"{code}-unit-{u_num}.pdf")
            render_unit_pdf(c, u, experiments, out_path)
            sz_kb = os.path.getsize(out_path) / 1024.0
            print(f"Generated {os.path.relpath(out_path, ROOT)} ({sz_kb:.1f} KB)")
            generated += 1

    print(f"Done: generated {generated} PDF study guides.")
    if not args.no_register:
        reg_count, total = register_guides_in_index(all_courses)
        print(f"Registered {reg_count} guide-* entries in data/materials/index.json (totalFiles={total}).")


if __name__ == "__main__":
    main()
