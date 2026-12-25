"""Clean plain-text cover email/messenger builder following owner prose rules."""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path
from typing import Any

from schema import fmt_date_ru, fmt_rub_plain

ANTI_SLOP_DIR = Path(__file__).resolve().parent / "anti_ai_slop"


def build_txt(data: dict[str, Any], out_txt: Path) -> Path:
    t = data["totals"]
    vat_rate = data["vat_rate"]

    zone_lines = []
    for z in data["zones_summary"]:
        amt = z["amount"]
        z_with = round(amt) if data["tax_mode"] != "usn" else round(amt * (1 + vat_rate / 100))
        zone_lines.append(f"- {z['zone']}: {fmt_rub_plain(z_with)}")

    swatches_line = ""
    if data["color_swatches"]:
        codes = ", ".join(s["code"] for s in data["color_swatches"][:6])
        swatches_line = f"Оттенки отделки по вееру: {codes}.\n\n"

    audit_lines = []
    for i, n in enumerate(data["audit_notes"][:4], start=1):
        audit_lines.append(f"{i}. {n['title']}: {n['text']}")

    text_blocks = [
        "Добрый день!",
        (
            f"Направляю коммерческое предложение № {data['kp_number']} от {fmt_date_ru(data['date'])} "
            f"на изготовление и монтаж мебели для объекта \"{data['client']['object_name']}\" "
            f"({data['client']['address']})."
        ),
        (
            f"Основные цифры по расчёту ({t['items_count']} поз.):\n"
            + "\n".join(zone_lines)
            + f"\n- Итого с НДС {vat_rate}%: {fmt_rub_plain(t['with_vat'])} "
            + f"(в т.ч. НДС {vat_rate}%: {fmt_rub_plain(t['vat_amount'], 2)})."
            + f"\n- Вариант без НДС (ИП на УСН): {fmt_rub_plain(t['without_vat'], 2)}"
            + f"\n- Срок производства: {data['terms']['production_term']}. Оплата: {data['terms']['payment_schedule']}. Гарантия: {data['terms']['warranty']}."
        ),
    ]
    if swatches_line:
        text_blocks.append(swatches_line.strip())
    if audit_lines:
        text_blocks.append("Что учли по итогам проверки ТЗ:\n" + "\n".join(audit_lines))

    text_blocks.extend(
        [
            (
                "Во вложении:\n"
                "1. Презентационное КП в PDF с графиком, диаграммами и попозиционной сметой.\n"
                "2. Excel-смета (4 листа) с живыми формулами и пересчётом без НДС.\n"
                "3. Сопроводительное письмо на фирменном бланке (DOCX)."
            ),
            (
                f"Благодарю за обращение! Если удобно, приезжайте в цех на ул. Златоустовской, 15А "
                f"отобрать шпон и утвердить живые выкрасы. Пишите в ответ или звоните: {data['studio']['phone']}."
            ),
            (
                "С уважением,\n"
                f"{data['studio']['director']}\n"
                "FORMALAB PRO\n"
                f"https://formalabpro.tech | {data['studio']['phone']} | {data['studio']['email']}"
            ),
        ]
    )

    body = "\n\n".join(text_blocks)
    # Enforce straight quotes and no em-dashes
    body = body.replace("\u2014", ", ").replace("«", '"').replace("»", '"')
    body += "\n"

    out_txt.parent.mkdir(parents=True, exist_ok=True)
    out_txt.write_text(body, encoding="utf-8")

    sanitize_py = ANTI_SLOP_DIR / "sanitize.py"
    if sanitize_py.is_file():
        subprocess.run([sys.executable, str(sanitize_py), str(out_txt), "--fix"], check=False, capture_output=True)
    return out_txt
