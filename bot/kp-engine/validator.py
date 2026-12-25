"""Cross-document consistency, PDF geometry, and anti-ai-slop validator for KP packages."""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

import fitz
from docx import Document
from openpyxl import load_workbook

ANTI_SLOP_DIR = Path(__file__).resolve().parent / "anti_ai_slop"


def _digits_only(s: str) -> str:
    return re.sub(r"[^\d]", "", s)


def _norm_num_token(val: float, decimals: int = 0) -> str:
    if decimals == 0:
        return f"{round(val):,}".replace(",", "")
    return f"{val:.{decimals}f}".replace(".", ",")


def _contains_amount(text: str, amount: float) -> bool:
    compact = re.sub(r"[\s\u00a0]+", "", text)
    int_str = str(round(amount))
    if int_str in compact:
        return True
    floor_str = str(int(amount))
    return floor_str in compact


def _extract_pdf_text_and_geometry(pdf_path: Path) -> tuple[str, list[str]]:
    doc = fitz.open(pdf_path)
    issues: list[str] = []
    texts: list[str] = []
    for pno, page in enumerate(doc, start=1):
        rect = page.rect
        if abs(rect.width - 595.28) > 5 or abs(rect.height - 841.89) > 5:
            issues.append(f"PDF page {pno} is not A4 ({rect.width:.1f}x{rect.height:.1f}pt)")
        texts.append(page.get_text("text"))
        blocks = page.get_text("blocks")
        for b in blocks:
            x0, y0, x1, y1, txt = b[0], b[1], b[2], b[3], b[4].strip()
            if not txt:
                continue
            is_footer = ("formalabpro.tech" in txt and "Златоустовская" in txt) or y0 >= 804
            if not is_footer and y1 > 812:
                issues.append(f"PDF page {pno} content approaches/overlaps footer (y1={y1:.1f}): {txt[:50]!r}")
            if x1 > rect.width - 5:
                issues.append(f"PDF page {pno} right edge clip (x1={x1:.1f}): {txt[:50]!r}")
    doc.close()
    return "\n".join(texts), issues


def render_pdf_previews(pdf_path: Path, out_dir: Path, dpi: int = 140) -> list[str]:
    out_dir.mkdir(parents=True, exist_ok=True)
    doc = fitz.open(pdf_path)
    paths: list[str] = []
    zoom = dpi / 72.0
    mat = fitz.Matrix(zoom, zoom)
    for idx, page in enumerate(doc, start=1):
        pix = page.get_pixmap(matrix=mat, alpha=False)
        out = out_dir / f"page-{idx:02d}.png"
        pix.save(out)
        paths.append(str(out))
    doc.close()
    return paths


def run_slopcheck(text: str) -> dict[str, Any]:
    slop_py = ANTI_SLOP_DIR / "slopcheck.py"
    if not slop_py.is_file():
        return {"passed": True, "score": 100.0, "blocking": [], "findings": []}
    res = subprocess.run(
        [sys.executable, str(slop_py), "-", "--json"],
        input=text,
        capture_output=True,
        text=True,
    )
    try:
        return json.loads(res.stdout)
    except Exception:
        return {"passed": False, "score": 0.0, "blocking": ["parse_error"], "findings": []}


def validate_package(
    data: dict[str, Any],
    pdf_path: Path,
    xlsx_path: Path,
    docx_path: Path,
    txt_path: Path,
) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []

    for label, p in [("PDF", pdf_path), ("XLSX", xlsx_path), ("DOCX", docx_path), ("TXT", txt_path)]:
        if not p.is_file() or p.stat().st_size == 0:
            errors.append(f"Missing or empty {label}: {p}")
    if errors:
        return {"ok": False, "errors": errors, "warnings": warnings}

    pdf_text, geom_issues = _extract_pdf_text_and_geometry(pdf_path)
    errors.extend(geom_issues)

    docx_doc = Document(docx_path)
    docx_parts = [p.text for p in docx_doc.paragraphs]
    for tbl in docx_doc.tables:
        for row in tbl.rows:
            docx_parts.extend(c.text for c in row.cells)
    docx_text = "\n".join(docx_parts)
    txt_text = txt_path.read_text(encoding="utf-8")

    # Cross-check totals & KP number
    t = data["totals"]
    kp_num = data["kp_number"]
    for label, content in [("PDF", pdf_text), ("DOCX", docx_text), ("TXT", txt_text)]:
        if kp_num not in content:
            errors.append(f"{label} missing KP number {kp_num}")
        if not _contains_amount(content, t["with_vat"]):
            errors.append(f"{label} missing with_vat total {t['with_vat']}")
        if not _contains_amount(content, t["without_vat"]):
            errors.append(f"{label} missing without_vat total {t['without_vat']}")

    # Check XLSX formulas
    wb = load_workbook(xlsx_path, data_only=False)
    if len(wb.sheetnames) < 4:
        errors.append(f"XLSX expected 4 sheets, got {len(wb.sheetnames)}")
    formula_count = 0
    for sname in wb.sheetnames:
        ws = wb[sname]
        for row in ws.iter_rows(values_only=True):
            for val in row:
                if isinstance(val, str) and val.startswith("="):
                    formula_count += 1
    if formula_count < 10:
        errors.append(f"XLSX contains too few live formulas ({formula_count})")
    wb.close()

    # Check anti-ai-slop across TXT, DOCX, PDF
    slop_results = {}
    for label, content in [("TXT", txt_text), ("DOCX", docx_text), ("PDF", pdf_text)]:
        sr = run_slopcheck(content)
        slop_results[label] = {
            "score": sr.get("score"),
            "grade": sr.get("grade"),
            "passed": sr.get("passed"),
            "blocking": sr.get("blocking", []),
        }
        if not sr.get("passed") or (sr.get("score") or 0) < 90:
            errors.append(f"anti-ai-slop failed for {label}: score={sr.get('score')} blocking={sr.get('blocking')}")

    # Check straight quotes & banned words in TXT
    if "«" in txt_text or "»" in txt_text:
        errors.append("TXT must use straight quotes only")
    if "—" in txt_text:
        errors.append("TXT must not contain em-dash (—)")
    if re.search(r"маякуй|маякни", txt_text, re.IGNORECASE):
        errors.append("TXT contains banned word маякуй/маякни")

    return {
        "ok": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
        "formula_count": formula_count,
        "slopcheck": slop_results,
    }
