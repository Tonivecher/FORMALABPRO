"""4-sheet Excel estimate builder for FORMALAB PRO with live formulas and logo."""
from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any

from openpyxl import Workbook
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from schema import REPO_ROOT, fmt_date_ru

INK = "11110F"
BRASS = "C5A46D"
BRASS_SOFT = "EFE3CA"
PAPER = "F3EEE5"
PAPER_LIGHT = "FBF8F3"
SUB_BG = "E7DFD1"
TEXT_MUTED = "5C5447"

THIN_SIDE = Side(style="thin", color="D4CBB8")
BRASS_SIDE = Side(style="medium", color=BRASS)
BORDER_CELL = Border(left=THIN_SIDE, right=THIN_SIDE, top=THIN_SIDE, bottom=THIN_SIDE)
BORDER_HEAD = Border(left=THIN_SIDE, right=THIN_SIDE, top=BRASS_SIDE, bottom=BRASS_SIDE)

RUB_FMT = '#,##0 "₽"'
RUB2_FMT = '#,##0.00 "₽"'
PCT_FMT = '0.0"%"'


def _add_logo(ws, cell: str = "A1", size_px: int = 40) -> None:
    logo_path = REPO_ROOT / "public" / "logo-mark.png"
    if not logo_path.is_file():
        return
    try:
        img = XLImage(str(logo_path))
        img.width = size_px
        img.height = size_px
        ws.add_image(img, cell)
    except Exception:
        pass


def _style_banner(ws, max_col: int, title: str, subtitle: str) -> None:
    end_col = get_column_letter(max_col)
    ws.merge_cells(f"A1:{end_col}1")
    ws.merge_cells(f"A2:{end_col}2")
    ws["A1"] = f"        {title}"
    ws["A1"].fill = PatternFill("solid", fgColor=INK)
    ws["A1"].font = Font(name="Calibri", size=14, bold=True, color="F3EEE5")
    ws["A1"].alignment = Alignment(vertical="center", horizontal="left")
    ws.row_dimensions[1].height = 30

    ws["A2"] = f"        {subtitle}"
    ws["A2"].fill = PatternFill("solid", fgColor="1E1E1B")
    ws["A2"].font = Font(name="Calibri", size=9.5, color="DFC28F")
    ws["A2"].alignment = Alignment(vertical="center", horizontal="left", wrap_text=True)
    ws.row_dimensions[2].height = 22
    _add_logo(ws, "A1", 34)


def _auto_widths(ws, widths: list[float]) -> None:
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w


def recalc_with_soffice(xlsx_path: Path) -> bool:
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice and Path("/Applications/LibreOffice.app/Contents/MacOS/soffice").is_file():
        soffice = "/Applications/LibreOffice.app/Contents/MacOS/soffice"
    if not soffice:
        return False
    with tempfile.TemporaryDirectory(prefix="flp-calc-") as tmp:
        res = subprocess.run(
            [soffice, "--headless", "--convert-to", "xlsx", "--outdir", tmp, str(xlsx_path)],
            capture_output=True,
            text=True,
            timeout=90,
        )
        out = Path(tmp) / xlsx_path.name
        if res.returncode == 0 and out.is_file():
            shutil.copyfile(out, xlsx_path)
            return True
    return False


def build_xlsx(data: dict[str, Any], out_xlsx: Path) -> dict[str, Any]:
    wb = Workbook()
    vat_rate = data["vat_rate"]
    vat_factor = 1 + vat_rate / 100.0
    is_usn_primary = data["tax_mode"] == "usn"

    # ---------------- Sheet 1: Попозиционная смета ----------------
    ws1 = wb.active
    ws1.title = "Попозиционная смета"
    ws1.views.sheetView[0].showGridLines = True
    _style_banner(
        ws1,
        10,
        f"FORMALAB PRO  ·  СМЕТА КП № {data['kp_number']} ОТ {fmt_date_ru(data['date'])}",
        f"Объект: {data['client']['object_name']} ({data['client']['address']})  ·  Заказчик: {data['client']['name']}",
    )
    ws1.merge_cells("A4:J4")
    ws1["A4"] = (
        f"Исполнитель: FORMALAB PRO ({data['studio']['director']})  |  "
        f"{data['studio']['address']}  |  {data['studio']['phone']}  |  {data['studio']['email']}"
    )
    ws1["A4"].font = Font(size=9, italic=True, color=TEXT_MUTED)
    ws1.row_dimensions[4].height = 18

    headers1 = [
        "№",
        "Наименование / зона / спецификация",
        "Габариты",
        "Ед.",
        "Кол-во",
        "Мат./ед., ₽",
        "Цех/ед., ₽",
        "Мат. всего, ₽",
        "Цех всего, ₽",
        "ИТОГО, ₽",
    ]
    row = 6
    for c, h in enumerate(headers1, start=1):
        cell = ws1.cell(row, c, h)
        cell.fill = PatternFill("solid", fgColor=INK)
        cell.font = Font(size=9.5, bold=True, color="F3EEE5")
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = BORDER_HEAD
    ws1.row_dimensions[row].height = 28

    # Group by zone preserving order
    zones_order: list[str] = []
    zone_rows: dict[str, list[dict[str, Any]]] = {}
    for it in data["items"]:
        z = it["zone"]
        if z not in zone_rows:
            zones_order.append(z)
            zone_rows[z] = []
        zone_rows[z].append(it)

    subtotal_refs: list[tuple[str, int]] = []
    row += 1
    for z in zones_order:
        ws1.merge_cells(start_row=row, start_column=1, end_row=row, end_column=10)
        zcell = ws1.cell(row, 1, f"ЗОНА: {z.upper()}")
        zcell.fill = PatternFill("solid", fgColor=SUB_BG)
        zcell.font = Font(size=10, bold=True, color=INK)
        zcell.alignment = Alignment(horizontal="left", vertical="center")
        for c in range(1, 11):
            ws1.cell(row, c).border = BORDER_CELL
        ws1.row_dimensions[row].height = 22
        row += 1

        start_r = row
        for it in zone_rows[z]:
            desc = it["name"]
            if it["materials"]:
                desc += f" ({it['materials']})"
            # Merge hardware & montage into material/workshop columns cleanly while preserving exact total
            mat_eff = it["material_unit"] + it["hardware_unit"]
            work_eff = it["workshop_unit"] + it["montage_unit"]
            vals = [
                it["index"],
                desc,
                it["dimensions"] or "·",
                it["unit"],
                it["qty"],
                mat_eff,
                work_eff,
                f"=E{row}*F{row}",
                f"=E{row}*G{row}",
                f"=H{row}+I{row}",
            ]
            for c, v in enumerate(vals, start=1):
                cell = ws1.cell(row, c, v)
                cell.border = BORDER_CELL
                cell.fill = PatternFill("solid", fgColor=PAPER_LIGHT if row % 2 == 0 else "FFFFFF")
                cell.font = Font(size=9.5, color=INK)
                if c in (1, 3, 4):
                    cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
                elif c == 2:
                    cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
                elif c == 5:
                    cell.alignment = Alignment(horizontal="center", vertical="center")
                    cell.number_format = "0.##"
                else:
                    cell.alignment = Alignment(horizontal="right", vertical="center")
                    cell.number_format = RUB_FMT
            ws1.row_dimensions[row].height = 28
            row += 1
        end_r = row - 1

        ws1.merge_cells(start_row=row, start_column=1, end_row=row, end_column=7)
        scell = ws1.cell(row, 1, f"Итого по зоне: {z}")
        scell.font = Font(size=9.5, bold=True, color=INK)
        scell.alignment = Alignment(horizontal="right", vertical="center")
        ws1.cell(row, 8, f"=SUM(H{start_r}:H{end_r})").number_format = RUB_FMT
        ws1.cell(row, 9, f"=SUM(I{start_r}:I{end_r})").number_format = RUB_FMT
        ws1.cell(row, 10, f"=SUM(J{start_r}:J{end_r})").number_format = RUB_FMT
        for c in range(1, 11):
            ws1.cell(row, c).fill = PatternFill("solid", fgColor=PAPER)
            ws1.cell(row, c).font = Font(size=9.5, bold=True, color=INK)
            ws1.cell(row, c).border = BORDER_CELL
            if c >= 8:
                ws1.cell(row, c).alignment = Alignment(horizontal="right", vertical="center")
        subtotal_refs.append((z, row))
        ws1.row_dimensions[row].height = 22
        row += 1

    # Service rows (KD, montage, delivery)
    t = data["totals"]
    service_rows_start = row
    services = []
    if t["kd"] > 0:
        services.append(("Инженерная КД", f"{data['engineering_kd'].get('percent', 7)}%", "компл.", 1, 0, t["kd"]))
    if t["montage"] > 0:
        lbl = "Ночной монтаж ТЦ / БЦ" if data["logistics"].get("night_window") else "Чистый монтаж штатной бригадой"
        services.append((lbl, f"{data['logistics'].get('montage_percent', 12)}%", "компл.", 1, 0, t["montage"]))
    if t["delivery"] > 0:
        lbl = "Жёсткая обрешётка и шеф-монтаж (регионы)" if data["logistics"].get("region_crating") else "Доставка, подъём и защитная упаковка"
        services.append((lbl, "·", "рейс", 1, 0, t["delivery"]))

    for s_idx, (sname, sdim, sunit, sqty, smat, swork) in enumerate(services, start=1):
        vals = [f"У{s_idx}", sname, sdim, sunit, sqty, smat, swork, f"=E{row}*F{row}", f"=E{row}*G{row}", f"=H{row}+I{row}"]
        for c, v in enumerate(vals, start=1):
            cell = ws1.cell(row, c, v)
            cell.border = BORDER_CELL
            cell.fill = PatternFill("solid", fgColor=PAPER_LIGHT)
            cell.font = Font(size=9.5, color=INK)
            cell.alignment = Alignment(horizontal="right" if c >= 6 else ("left" if c == 2 else "center"), vertical="center", wrap_text=True)
            if c >= 6:
                cell.number_format = RUB_FMT
        ws1.row_dimensions[row].height = 22
        row += 1
    service_rows_end = row - 1

    # Grand totals
    sum_mat_terms = [f"H{r}" for _, r in subtotal_refs] + ([f"SUM(H{service_rows_start}:H{service_rows_end})"] if services else [])
    sum_work_terms = [f"I{r}" for _, r in subtotal_refs] + ([f"SUM(I{service_rows_start}:I{service_rows_end})"] if services else [])
    sum_all_terms = [f"J{r}" for _, r in subtotal_refs] + ([f"SUM(J{service_rows_start}:J{service_rows_end})"] if services else [])

    pre_disc_row = row
    ws1.merge_cells(start_row=row, start_column=1, end_row=row, end_column=7)
    ws1.cell(row, 1, "Итого до скидки:").alignment = Alignment(horizontal="right", vertical="center")
    ws1.cell(row, 8, "=" + "+".join(sum_mat_terms)).number_format = RUB_FMT
    ws1.cell(row, 9, "=" + "+".join(sum_work_terms)).number_format = RUB_FMT
    ws1.cell(row, 10, "=" + "+".join(sum_all_terms)).number_format = RUB_FMT
    for c in range(1, 11):
        ws1.cell(row, c).border = BORDER_CELL
        ws1.cell(row, c).font = Font(size=9.5, bold=True, color=INK)
        ws1.cell(row, c).fill = PatternFill("solid", fgColor=SUB_BG)
    row += 1

    net_row = row
    if t["discount_amount"] > 0:
        disc_row = row
        ws1.merge_cells(start_row=row, start_column=1, end_row=row, end_column=9)
        ws1.cell(row, 1, f"Скидка на объём ({t['discount_percent']:g}%):").alignment = Alignment(horizontal="right", vertical="center")
        ws1.cell(row, 10, f"=-ROUND(J{pre_disc_row}*{t['discount_percent']/100},0)").number_format = RUB_FMT
        for c in range(1, 11):
            ws1.cell(row, c).border = BORDER_CELL
        row += 1
        net_row = row
        ws1.merge_cells(start_row=row, start_column=1, end_row=row, end_column=9)
        ws1.cell(row, 1, f"ИТОГО ({'БЕЗ НДС УСН' if is_usn_primary else f'С НДС {vat_rate}%'}):").alignment = Alignment(horizontal="right", vertical="center")
        ws1.cell(row, 10, f"=J{pre_disc_row}+J{disc_row}").number_format = RUB_FMT
    else:
        ws1.merge_cells(start_row=row, start_column=1, end_row=row, end_column=9)
        ws1.cell(row, 1, f"ИТОГО ({'БЕЗ НДС УСН' if is_usn_primary else f'С НДС {vat_rate}%'}):").alignment = Alignment(horizontal="right", vertical="center")
        ws1.cell(row, 10, f"=J{pre_disc_row}").number_format = RUB_FMT
    for c in range(1, 11):
        ws1.cell(row, c).fill = PatternFill("solid", fgColor=INK)
        ws1.cell(row, c).font = Font(size=10.5, bold=True, color="DFC28F")
        ws1.cell(row, c).border = BORDER_HEAD
    ws1.row_dimensions[row].height = 26
    row += 1

    vat_row = row
    ws1.merge_cells(start_row=row, start_column=1, end_row=row, end_column=9)
    if is_usn_primary:
        ws1.cell(row, 1, f"Справочно: вариант с НДС {vat_rate}% (× {vat_factor:.2f}):").alignment = Alignment(horizontal="right", vertical="center")
        ws1.cell(row, 10, f"=ROUND(J{net_row}*{vat_factor},0)").number_format = RUB_FMT
    else:
        ws1.cell(row, 1, f"В том числе НДС {vat_rate}% ({vat_rate}/{100+vat_rate}):").alignment = Alignment(horizontal="right", vertical="center")
        ws1.cell(row, 10, f"=ROUND(J{net_row}*{vat_rate}/{100+vat_rate},2)").number_format = RUB2_FMT
    for c in range(1, 11):
        ws1.cell(row, c).fill = PatternFill("solid", fgColor=BRASS_SOFT)
        ws1.cell(row, c).font = Font(size=9.5, bold=True, color=INK)
        ws1.cell(row, c).border = BORDER_CELL
    row += 1

    alt_row = row
    ws1.merge_cells(start_row=row, start_column=1, end_row=row, end_column=9)
    if is_usn_primary:
        ws1.cell(row, 1, "Альтернатива: НДС сверху:").alignment = Alignment(horizontal="right", vertical="center")
        ws1.cell(row, 10, f"=J{vat_row}-J{net_row}").number_format = RUB2_FMT
    else:
        ws1.cell(row, 1, f"Альтернатива: без НДС (УСН ИП, ÷ {vat_factor:.2f}):").alignment = Alignment(horizontal="right", vertical="center")
        ws1.cell(row, 10, f"=ROUND(J{net_row}/{vat_factor},2)").number_format = RUB2_FMT
    for c in range(1, 11):
        ws1.cell(row, c).fill = PatternFill("solid", fgColor=PAPER)
        ws1.cell(row, c).font = Font(size=9.5, bold=True, color=INK)
        ws1.cell(row, c).border = BORDER_CELL

    _auto_widths(ws1, [6, 42, 16, 8, 9, 14, 14, 15, 15, 17])

    # ---------------- Sheet 2: Сводка по позициям ----------------
    ws2 = wb.create_sheet("Сводка по позициям")
    _style_banner(ws2, 6, f"СВОДКА ПО ЗОНАМ  ·  КП № {data['kp_number']}", f"Объект: {data['client']['object_name']}  ·  Заказчик: {data['client']['name']}")
    headers2 = ["Зона / комплект", "Материалы, ₽", "Цех / работы, ₽", "Итого, ₽", "Доля, %", "Без НДС (УСН), ₽"]
    for c, h in enumerate(headers2, start=1):
        cell = ws2.cell(5, c, h)
        cell.fill = PatternFill("solid", fgColor=INK)
        cell.font = Font(size=9.5, bold=True, color="F3EEE5")
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = BORDER_HEAD
    r2 = 6
    s2_start = r2
    for zname, sref in subtotal_refs:
        ws2.cell(r2, 1, zname).alignment = Alignment(horizontal="left", vertical="center")
        ws2.cell(r2, 2, f"='Попозиционная смета'!H{sref}").number_format = RUB_FMT
        ws2.cell(r2, 3, f"='Попозиционная смета'!I{sref}").number_format = RUB_FMT
        ws2.cell(r2, 4, f"='Попозиционная смета'!J{sref}").number_format = RUB_FMT
        ws2.cell(r2, 5, f"=IF($D${s2_start+len(subtotal_refs)}>0,D{r2}/$D${s2_start+len(subtotal_refs)}*100,0)").number_format = PCT_FMT
        ws2.cell(r2, 6, f"=ROUND(D{r2}/{vat_factor},2)" if not is_usn_primary else f"=D{r2}").number_format = RUB2_FMT
        for c in range(1, 7):
            ws2.cell(r2, c).border = BORDER_CELL
            ws2.cell(r2, c).fill = PatternFill("solid", fgColor=PAPER_LIGHT if r2 % 2 == 0 else "FFFFFF")
        r2 += 1
    ws2.cell(r2, 1, "Итого по зонам (изделия)").font = Font(bold=True)
    ws2.cell(r2, 2, f"=SUM(B{s2_start}:B{r2-1})").number_format = RUB_FMT
    ws2.cell(r2, 3, f"=SUM(C{s2_start}:C{r2-1})").number_format = RUB_FMT
    ws2.cell(r2, 4, f"=SUM(D{s2_start}:D{r2-1})").number_format = RUB_FMT
    ws2.cell(r2, 5, 100.0).number_format = PCT_FMT
    ws2.cell(r2, 6, f"=SUM(F{s2_start}:F{r2-1})").number_format = RUB2_FMT
    for c in range(1, 7):
        ws2.cell(r2, c).fill = PatternFill("solid", fgColor=SUB_BG)
        ws2.cell(r2, c).font = Font(bold=True)
        ws2.cell(r2, c).border = BORDER_CELL
    r2 += 2
    ws2.cell(r2, 1, "ВСЕГО ПО КП (с услугами и скидкой):").font = Font(bold=True, color="DFC28F")
    ws2.cell(r2, 4, f"='Попозиционная смета'!J{net_row}").number_format = RUB_FMT
    ws2.cell(r2, 6, f"='Попозиционная смета'!J{alt_row if not is_usn_primary else net_row}").number_format = RUB2_FMT
    for c in range(1, 7):
        ws2.cell(r2, c).fill = PatternFill("solid", fgColor=INK)
        ws2.cell(r2, c).font = Font(bold=True, color="DFC28F")
        ws2.cell(r2, c).border = BORDER_HEAD
    _auto_widths(ws2, [34, 16, 16, 17, 11, 18])

    # ---------------- Sheet 3: Альтернативный налоговый режим ----------------
    alt_title = f"Вариант с НДС {vat_rate}%" if is_usn_primary else "Вариант без НДС (УСН)"
    ws3 = wb.create_sheet(alt_title)
    _style_banner(ws3, 5, f"{alt_title.upper()}  ·  КП № {data['kp_number']}", f"Пересчёт выполнен формулами от листа «Попозиционная смета» (коэф. {vat_factor:.2f})")
    headers3 = ["№", "Позиция", "Кол-во", "Основной вариант, ₽", f"{alt_title}, ₽"]
    for c, h in enumerate(headers3, start=1):
        cell = ws3.cell(5, c, h)
        cell.fill = PatternFill("solid", fgColor=INK)
        cell.font = Font(size=9.5, bold=True, color="F3EEE5")
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = BORDER_HEAD
    r3 = 6
    for it in data["items"]:
        ws3.cell(r3, 1, it["index"]).alignment = Alignment(horizontal="center")
        ws3.cell(r3, 2, f"{it['zone']} · {it['name']}")
        ws3.cell(r3, 3, it["qty"]).alignment = Alignment(horizontal="center")
        ws3.cell(r3, 4, it["subtotal"]).number_format = RUB_FMT
        ws3.cell(r3, 5, f"=ROUND(D{r3}*{vat_factor},2)" if is_usn_primary else f"=ROUND(D{r3}/{vat_factor},2)").number_format = RUB2_FMT
        for c in range(1, 6):
            ws3.cell(r3, c).border = BORDER_CELL
        r3 += 1
    ws3.cell(r3, 2, "ИТОГО ПО КП (с услугами и скидкой):").font = Font(bold=True, color="DFC28F")
    ws3.cell(r3, 4, f"='Попозиционная смета'!J{net_row}").number_format = RUB_FMT
    ws3.cell(r3, 5, f"='Попозиционная смета'!J{vat_row if is_usn_primary else alt_row}").number_format = RUB2_FMT
    for c in range(1, 6):
        ws3.cell(r3, c).fill = PatternFill("solid", fgColor=INK)
        ws3.cell(r3, c).font = Font(bold=True, color="DFC28F")
        ws3.cell(r3, c).border = BORDER_HEAD
    _auto_widths(ws3, [6, 48, 10, 20, 22])

    # ---------------- Sheet 4: Спецификация материалов и ТЗ ----------------
    ws4 = wb.create_sheet("Спецификация материалов и ТЗ")
    _style_banner(ws4, 3, f"СПЕЦИФИКАЦИЯ, RAL/NCS И АУДИТ ТЗ  ·  КП № {data['kp_number']}", "Сводка материалов, оттенков, границ ответственности и замечаний")
    for c, h in enumerate(["Раздел / код", "Параметр / материал", "Примечание / решение"], start=1):
        cell = ws4.cell(5, c, h)
        cell.fill = PatternFill("solid", fgColor=INK)
        cell.font = Font(size=9.5, bold=True, color="F3EEE5")
        cell.border = BORDER_HEAD
    r4 = 6
    for sw in data["color_swatches"]:
        ws4.cell(r4, 1, sw["code"]).font = Font(bold=True)
        ws4.cell(r4, 2, f"{sw['name']} ({sw['finish']})")
        ws4.cell(r4, 3, f"Зона: {sw['zone']} · HEX {sw['hex']}")
        for c in range(1, 4):
            ws4.cell(r4, c).border = BORDER_CELL
        r4 += 1
    for n in data["audit_notes"]:
        ws4.cell(r4, 1, n["title"]).font = Font(bold=True)
        ws4.cell(r4, 2, "Аудит входящего ТЗ")
        ws4.cell(r4, 3, n["text"]).alignment = Alignment(wrap_text=True)
        for c in range(1, 4):
            ws4.cell(r4, c).border = BORDER_CELL
        ws4.row_dimensions[r4].height = 28
        r4 += 1
    for inc in data["included"]:
        ws4.cell(r4, 1, "Входит")
        ws4.cell(r4, 2, inc)
        ws4.cell(r4, 3, "Включено в стоимость КП")
        for c in range(1, 4):
            ws4.cell(r4, c).border = BORDER_CELL
        r4 += 1
    for exc in data["excluded"]:
        ws4.cell(r4, 1, "Исключено")
        ws4.cell(r4, 2, exc)
        ws4.cell(r4, 3, "Оплачивается отдельно / зона смежников")
        for c in range(1, 4):
            ws4.cell(r4, c).border = BORDER_CELL
        r4 += 1
    _auto_widths(ws4, [24, 46, 48])

    out_xlsx.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out_xlsx)
    cache_recalc = recalc_with_soffice(out_xlsx)
    return {"path": str(out_xlsx), "formula_cache_recalculated": cache_recalc}
