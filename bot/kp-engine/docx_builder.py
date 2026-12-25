"""Branded DOCX cover letter builder for FORMALAB PRO."""
from __future__ import annotations

from pathlib import Path
from typing import Any

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Cm, Pt, RGBColor

from schema import REPO_ROOT, fmt_date_ru, fmt_rub_plain

COLOR_INK = RGBColor(0x11, 0x11, 0x0F)
COLOR_BRASS = RGBColor(0x8A, 0x62, 0x42)
COLOR_MUTED = RGBColor(0x5C, 0x54, 0x47)


def _set_cell_bg(cell, hex_color: str) -> None:
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def _add_bottom_border(paragraph, color: str = "C5A46D", size: str = "12") -> None:
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), size)
    bottom.set(qn("w:space"), "4")
    bottom.set(qn("w:color"), color)
    pBdr.append(bottom)
    pPr.append(pBdr)


def build_docx(data: dict[str, Any], out_docx: Path) -> Path:
    doc = Document()
    for sec in doc.sections:
        sec.page_width = Cm(21.0)
        sec.page_height = Cm(29.7)
        sec.top_margin = Cm(1.4)
        sec.bottom_margin = Cm(1.4)
        sec.left_margin = Cm(1.8)
        sec.right_margin = Cm(1.8)

    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(10)
    style.font.color.rgb = COLOR_INK

    # Branded header table
    hdr = doc.add_table(rows=1, cols=3)
    hdr.alignment = WD_TABLE_ALIGNMENT.CENTER
    hdr.autofit = False
    hdr.columns[0].width = Cm(1.8)
    hdr.columns[1].width = Cm(9.0)
    hdr.columns[2].width = Cm(6.6)
    c0, c1, c2 = hdr.rows[0].cells
    logo_path = REPO_ROOT / "public" / "logo-mark.png"
    if logo_path.is_file():
        p_logo = c0.paragraphs[0]
        p_logo.add_run().add_picture(str(logo_path), width=Cm(1.35))
    p_brand = c1.paragraphs[0]
    r_b = p_brand.add_run("FORMALAB PRO\n")
    r_b.bold = True
    r_b.font.size = Pt(15)
    r_b.font.color.rgb = COLOR_INK
    r_s = p_brand.add_run("СТОЛЯРНАЯ МАСТЕРСКАЯ · МОСКВА")
    r_s.font.size = Pt(7.5)
    r_s.font.color.rgb = COLOR_BRASS

    p_cnt = c2.paragraphs[0]
    p_cnt.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r_c = p_cnt.add_run(
        f"{data['studio']['address']}\n"
        f"Тел.: {data['studio']['phone']}\n"
        f"{data['studio']['email']} · formalabpro.tech"
    )
    r_c.font.size = Pt(8)
    r_c.font.color.rgb = COLOR_MUTED

    rule = doc.add_paragraph()
    _add_bottom_border(rule)

    # Meta row
    meta = doc.add_table(rows=1, cols=2)
    meta.alignment = WD_TABLE_ALIGNMENT.CENTER
    meta.columns[0].width = Cm(8.7)
    meta.columns[1].width = Cm(8.7)
    mp0 = meta.rows[0].cells[0].paragraphs[0]
    r_m = mp0.add_run(f"Исх. № {data['kp_number']} от {fmt_date_ru(data['date'])} г.\n")
    r_m.bold = True
    r_m.font.size = Pt(9.5)
    r_m2 = mp0.add_run(f"Срок действия цен: {data['valid_days']} календарных дней")
    r_m2.font.size = Pt(8.5)
    r_m2.font.color.rgb = COLOR_MUTED

    mp1 = meta.rows[0].cells[1].paragraphs[0]
    mp1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r_to = mp1.add_run(f"Кому: {data['client']['name']}\n")
    r_to.bold = True
    r_to.font.size = Pt(9.5)
    r_ob = mp1.add_run(f"Объект: {data['client']['object_name']}\n{data['client']['address']}")
    r_ob.font.size = Pt(8.5)
    r_ob.font.color.rgb = COLOR_MUTED

    doc.add_paragraph()
    h = doc.add_paragraph()
    rh = h.add_run(f"Сопроводительное письмо к коммерческому предложению ({data['client']['object_name']})")
    rh.bold = True
    rh.font.size = Pt(13)

    p_hi = doc.add_paragraph("Добрый день!")
    p_hi.paragraph_format.space_after = Pt(6)

    p_intro = doc.add_paragraph(
        f"Направляем коммерческое предложение № {data['kp_number']} и попозиционную смету Excel "
        f"на изготовление и чистый монтаж мебели по объекту \"{data['client']['object_name']}\" "
        f"({data['client']['address']}). Расчёт выполнен с разбивкой по зонам, материалам, цеховым работам, "
        f"инженерной КД и доставке."
    )
    p_intro.paragraph_format.space_after = Pt(8)

    # Summary table
    t = data["totals"]
    vat_rate = data["vat_rate"]
    tbl = doc.add_table(rows=1, cols=3)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    widths = [Cm(8.6), Cm(4.4), Cm(4.4)]
    hdrs = ["Зона / показатель", f"С НДС {vat_rate}%", "Без НДС (УСН)"]
    for i, text in enumerate(hdrs):
        cell = tbl.rows[0].cells[i]
        cell.width = widths[i]
        _set_cell_bg(cell, "11110F")
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT if i == 0 else WD_ALIGN_PARAGRAPH.RIGHT
        r = p.add_run(text)
        r.bold = True
        r.font.size = Pt(8.5)
        r.font.color.rgb = RGBColor(0xF3, 0xEE, 0xE5)

    for z in data["zones_summary"]:
        rc = tbl.add_row().cells
        z_with = round(z["amount"]) if data["tax_mode"] != "usn" else round(z["amount"] * (1 + vat_rate / 100))
        z_wo = round(z["amount"] / (1 + vat_rate / 100), 2) if data["tax_mode"] != "usn" else round(z["amount"], 2)
        vals = [z["zone"], fmt_rub_plain(z_with), fmt_rub_plain(z_wo, 2)]
        for i, v in enumerate(vals):
            rc[i].width = widths[i]
            p = rc[i].paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT if i == 0 else WD_ALIGN_PARAGRAPH.RIGHT
            r = p.add_run(v)
            r.font.size = Pt(8.5)

    tot_cells = tbl.add_row().cells
    tot_vals = [
        f"Итого по КП ({t['items_count']} поз., вкл. монтаж и доставку)",
        fmt_rub_plain(t["with_vat"]),
        fmt_rub_plain(t["without_vat"], 2),
    ]
    for i, v in enumerate(tot_vals):
        tot_cells[i].width = widths[i]
        _set_cell_bg(tot_cells[i], "11110F")
        p = tot_cells[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT if i == 0 else WD_ALIGN_PARAGRAPH.RIGHT
        r = p.add_run(v)
        r.bold = True
        r.font.size = Pt(8.5)
        r.font.color.rgb = RGBColor(0xDF, 0xC2, 0x8F)

    if data["audit_notes"]:
        p_aud = doc.add_paragraph()
        p_aud.paragraph_format.space_before = Pt(8)
        p_aud.add_run("Ключевые уточнения по результатам проверки ТЗ:").bold = True
        for n in data["audit_notes"][:5]:
            pn = doc.add_paragraph(f"· {n['title']}: {n['text']}")
            pn.paragraph_format.space_after = Pt(2)
            pn.runs[0].font.size = Pt(9)

    p_term = doc.add_paragraph()
    p_term.paragraph_format.space_before = Pt(8)
    p_term.add_run(
        f"Срок производства: {data['terms']['production_term']} после утверждения рабочих чертежей КД, "
        f"живых выкрасов и аванса ({data['terms']['payment_schedule']}). "
        f"Гарантия: {data['terms']['warranty']}. "
        f"Во вложении: презентационное КП в PDF, Excel-смета с живыми формулами (4 листа) и текст письма."
    )

    p_thanks = doc.add_paragraph(
        f"Благодарю за обращение! Готовы согласовать выезд на замер или пригласить в цех "
        f"на ул. Златоустовской, 15А для отбора шпона и согласования выкрасов."
    )
    p_thanks.paragraph_format.space_before = Pt(6)

    p_sig = doc.add_paragraph()
    p_sig.paragraph_format.space_before = Pt(10)
    r_sw = p_sig.add_run("С уважением,\n")
    r_sw.font.size = Pt(9.5)
    r_nm = p_sig.add_run(f"{data['studio']['director']}\n")
    r_nm.bold = True
    r_nm.font.size = Pt(10.5)
    r_rl = p_sig.add_run(
        f"Руководитель столярной мастерской FORMALAB PRO\n"
        f"Тел.: {data['studio']['phone']} · E-mail: {data['studio']['email']} · https://formalabpro.tech"
    )
    r_rl.font.size = Pt(8.5)
    r_rl.font.color.rgb = COLOR_MUTED

    out_docx.parent.mkdir(parents=True, exist_ok=True)
    doc.save(out_docx)
    return out_docx
