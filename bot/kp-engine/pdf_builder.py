"""Editorial A4 PDF builder for FORMALAB PRO using Headless Chrome."""
from __future__ import annotations

import html
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any

from schema import REPO_ROOT, fmt_date_ru, fmt_rub_html


def find_chrome() -> str:
    candidates = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        shutil.which("google-chrome"),
        shutil.which("chromium"),
        shutil.which("chromium-browser"),
    ]
    for c in candidates:
        if c and Path(c).is_file():
            return c
    raise RuntimeError("Google Chrome / Chromium binary not found for PDF rendering.")


def _esc(s: Any) -> str:
    return html.escape(str(s or ""))


def _brand_svg(light: bool = True) -> str:
    main_fill = "#F3EEE5" if light else "#11110F"
    brass_fill = "#C5A46D"
    sub_fill = "#DFC28F" if light else "#8A6242"
    return f"""
    <div class="brand-lockup">
      <svg viewBox="0 0 256 256" fill="none" class="brand-mark-svg">
        <path fill="{main_fill}" d="M60 48H208L180 76H88L60 48Z" />
        <path fill="{main_fill}" d="M48 60L76 88V114H156L128 142H76V208H48V60Z" />
        <path fill="{brass_fill}" d="M180 124L208 96V192L192 208H96L124 180H180V124Z" />
      </svg>
      <div>
        <div class="brand-name" style="color:{main_fill}">FORMALAB PRO</div>
        <div class="brand-sub" style="color:{sub_fill}">СТОЛЯРНАЯ МАСТЕРСКАЯ &middot; МОСКВА</div>
      </div>
    </div>
    """


def _header_bar(data: dict[str, Any], page_num: int, total_pages: int) -> str:
    return f"""
    <header class="page-head">
      {_brand_svg(light=False)}
      <div class="head-meta">
        <div>КП № {_esc(data["kp_number"])} от {fmt_date_ru(data["date"])}</div>
        <div>Для {_esc(data["client"]["name"])} &middot; Стр. {page_num:02d} из {total_pages:02d}</div>
      </div>
    </header>
    """


def _footer_bar(data: dict[str, Any], dark: bool = False) -> str:
    st = data["studio"]
    cls = "page-foot page-foot-dark" if dark else "page-foot"
    return f"""
    <footer class="{cls}">
      <span>FORMALAB PRO &middot; {_esc(st["address"])}</span>
      <span>{_esc(st["phone"])} &middot; {_esc(st["email"])} &middot; formalabpro.tech</span>
    </footer>
    """


def _photo_uri(rel_path: str) -> str:
    abs_path = REPO_ROOT / rel_path
    if abs_path.is_file():
        return abs_path.as_uri()
    return ""


def _paginate_rows(data: dict[str, Any], max_rows_per_page: int = 13) -> list[list[dict[str, Any]]]:
    """Group items by zone with group headers and subtotals, capped <= 15 lines per A4 page."""
    grouped: list[tuple[str, list[dict[str, Any]]]] = []
    zone_index: dict[str, int] = {}
    for it in data["items"]:
        z = it["zone"]
        if z not in zone_index:
            zone_index[z] = len(grouped)
            grouped.append((z, []))
        grouped[zone_index[z]][1].append(it)

    all_rows: list[dict[str, Any]] = []
    for z_name, z_items in grouped:
        all_rows.append({"kind": "group", "label": z_name, "count": len(z_items)})
        z_mat = z_hw = z_work = z_mont = z_sum = 0
        for it in z_items:
            all_rows.append({"kind": "item", "item": it})
            z_mat += it["material_total"]
            z_hw += it["hardware_total"]
            z_work += it["workshop_total"]
            z_mont += it["montage_total"]
            z_sum += it["subtotal"]
        all_rows.append(
            {
                "kind": "subtotal",
                "label": f"Итого по зоне: {z_name}",
                "mat": z_mat,
                "hw": z_hw,
                "work": z_work,
                "mont": z_mont,
                "sum": z_sum,
            }
        )

    # Extra service rows
    t = data["totals"]
    if t["kd"] > 0:
        all_rows.append(
            {
                "kind": "service",
                "label": f"Инженерная КД ({data['engineering_kd'].get('percent', 7)}%)",
                "unit": "компл.",
                "qty": "1",
                "work": t["kd"],
                "sum": t["kd"],
            }
        )
    if t["montage"] > 0:
        lbl = "Ночной монтаж штатной бригадой" if data["logistics"].get("night_window") else "Чистый монтаж штатной бригадой"
        all_rows.append(
            {
                "kind": "service",
                "label": f"{lbl} ({data['logistics'].get('montage_percent', 12)}%)",
                "unit": "компл.",
                "qty": "1",
                "mont": t["montage"],
                "sum": t["montage"],
            }
        )
    if t["delivery"] > 0:
        lbl = "Жёсткая обрешётка и шеф-монтаж (регионы)" if data["logistics"].get("region_crating") else "Доставка, подъём и защитная упаковка"
        all_rows.append(
            {
                "kind": "service",
                "label": lbl,
                "unit": "рейс",
                "qty": "1",
                "mont": t["delivery"],
                "sum": t["delivery"],
            }
        )

    if len(all_rows) <= max_rows_per_page + 2 and len(all_rows) <= 17:
        return [all_rows]
    pages: list[list[dict[str, Any]]] = []
    cur: list[dict[str, Any]] = []
    for row in all_rows:
        if len(cur) >= max_rows_per_page:
            pages.append(cur)
            cur = []
        cur.append(row)
    if cur:
        pages.append(cur)
    return pages or [[]]


def build_html(data: dict[str, Any]) -> str:
    fonts_dir = (REPO_ROOT / "src" / "assets" / "fonts").as_uri()
    estimate_pages = _paginate_rows(data, max_rows_per_page=15)
    total_pages = 2 + len(estimate_pages) + 2

    t = data["totals"]
    vat_rate = data["vat_rate"]
    is_usn_primary = data["tax_mode"] == "usn"
    primary_label = "СТОИМОСТЬ БЕЗ НДС (УСН)" if is_usn_primary else f"СТОИМОСТЬ С НДС {vat_rate}%"
    alt_line = (
        f"Вариант с НДС {vat_rate}%: {fmt_rub_html(t['with_vat'])}"
        if is_usn_primary
        else f"Без НДС (УСН ИП): {fmt_rub_html(t['without_vat'], 2)}"
    )

    cover_photos = data["portfolio_photos"][:2]
    cover_imgs_html = "\n".join(
        f"""
        <div class="cover-photo">
          <img src="{_photo_uri(p["image"])}" alt="{_esc(p["title"])}" />
          <div class="cover-photo-cap"><span>{_esc(p["title"])}</span><span>{_esc(p["category"])}</span></div>
        </div>
        """
        for p in cover_photos
    )

    # Page 2: Summary table, charts, RAL swatches, audit cards
    summary_rows_html = "\n".join(
        f"""
        <tr>
          <td><strong>{_esc(z["zone"])}</strong></td>
          <td class="num">{fmt_rub_html(z["amount"])}</td>
          <td class="num">{z["share_pct"]:.1f}%</td>
        </tr>
        """
        for z in data["zones_summary"]
    )
    zone_bars_html = "\n".join(
        f"""
        <div class="bar-row">
          <div class="bar-label"><span>{_esc(z["zone"])}</span><span class="num">{z["share_pct"]:.1f}%</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:{min(100, max(4, z['share_pct']))}%"></div></div>
        </div>
        """
        for z in data["zones_summary"][:6]
    )
    cost_colors = ["#8A6242", "#C5A46D", "#1E2226", "#5E635A"]
    cost_bars_html = "\n".join(
        f"""
        <div class="bar-row">
          <div class="bar-label"><span>{_esc(c["label"])}</span><span class="num">{fmt_rub_html(c["amount"])} ({c["share_pct"]:.1f}%)</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:{min(100, max(2, c['share_pct']))}%; background:{cost_colors[i % len(cost_colors)]}"></div></div>
        </div>
        """
        for i, c in enumerate(data["cost_structure"])
    )

    swatches_html = ""
    if data["color_swatches"]:
        cards = "\n".join(
            f"""
            <div class="swatch-card">
              <div class="swatch-chip" style="background:{_esc(s['hex'])}"></div>
              <div class="swatch-info">
                <div class="swatch-code">{_esc(s["code"])}</div>
                <div class="swatch-name">{_esc(s["name"])}</div>
                <div class="swatch-meta">{_esc(s["finish"])} &middot; {_esc(s["zone"])}</div>
              </div>
            </div>
            """
            for s in data["color_swatches"][:6]
        )
        swatches_html = f"""
        <div class="section-block">
          <div class="kicker-sm">КОЛОРИСТИКА И ОТДЕЛКА &middot; RAL / NCS</div>
          <div class="swatch-grid">{cards}</div>
        </div>
        """

    audit_cards = data["audit_notes"][:6]
    audit_html = "\n".join(
        f"""
        <div class="audit-card">
          <div class="audit-title">{i}. {_esc(n["title"])}</div>
          <div class="audit-text">{_esc(n["text"])}</div>
        </div>
        """
        for i, n in enumerate(audit_cards, start=1)
    )

    # Pages 3..K: itemized estimate
    estimate_pages_html = []
    for p_idx, rows in enumerate(estimate_pages):
        page_num = 3 + p_idx
        is_last_est = p_idx == len(estimate_pages) - 1
        row_html_list = []
        for r in rows:
            if r["kind"] == "group":
                row_html_list.append(f'<tr class="row-group"><td colspan="8">{_esc(r["label"])} ({r["count"]}&nbsp;поз.)</td></tr>')
            elif r["kind"] == "subtotal":
                row_html_list.append(
                    f'<tr class="row-sub"><td colspan="3">{_esc(r["label"])}</td>'
                    f'<td class="num">{fmt_rub_html(r["mat"]) if r["mat"] else "&middot;"}</td>'
                    f'<td class="num">{fmt_rub_html(r["hw"]) if r["hw"] else "&middot;"}</td>'
                    f'<td class="num">{fmt_rub_html(r["work"]) if r["work"] else "&middot;"}</td>'
                    f'<td class="num">{fmt_rub_html(r["mont"]) if r["mont"] else "&middot;"}</td>'
                    f'<td class="num">{fmt_rub_html(r["sum"])}</td></tr>'
                )
            elif r["kind"] == "service":
                row_html_list.append(
                    f'<tr><td class="num">&middot;</td><td><strong>{_esc(r["label"])}</strong></td>'
                    f'<td class="ctr">{_esc(r["qty"])}&nbsp;{_esc(r["unit"])}</td>'
                    f'<td class="num">&middot;</td><td class="num">&middot;</td>'
                    f'<td class="num">{fmt_rub_html(r["work"]) if r.get("work") else "&middot;"}</td>'
                    f'<td class="num">{fmt_rub_html(r["mont"]) if r.get("mont") else "&middot;"}</td>'
                    f'<td class="num"><strong>{fmt_rub_html(r["sum"])}</strong></td></tr>'
                )
            else:
                it = r["item"]
                flags_str = ", ".join(it["flag_labels"]) if it["flag_labels"] else ""
                sub_parts = [p for p in [it["dimensions"], it["materials"], flags_str] if p]
                sub_line = f'<div class="item-sub">{_esc(" · ".join(sub_parts))}</div>' if sub_parts else ""
                row_html_list.append(
                    f'<tr><td class="num">{it["index"]}</td>'
                    f'<td><strong>{_esc(it["name"])}</strong>{sub_line}</td>'
                    f'<td class="ctr">{it["qty"]:g}&nbsp;{_esc(it["unit"])}</td>'
                    f'<td class="num">{fmt_rub_html(it["material_total"]) if it["material_total"] else "&middot;"}</td>'
                    f'<td class="num">{fmt_rub_html(it["hardware_total"]) if it["hardware_total"] else "&middot;"}</td>'
                    f'<td class="num">{fmt_rub_html(it["workshop_total"]) if it["workshop_total"] else "&middot;"}</td>'
                    f'<td class="num">{fmt_rub_html(it["montage_total"]) if it["montage_total"] else "&middot;"}</td>'
                    f'<td class="num"><strong>{fmt_rub_html(it["subtotal"])}</strong></td></tr>'
                )

        totals_block = ""
        if is_last_est:
            disc_row = (
                f'<tr class="row-sub"><td colspan="7">Скидка на объём ({t["discount_percent"]:g}%)</td>'
                f'<td class="num">&minus;{fmt_rub_html(t["discount_amount"])}</td></tr>'
                if t["discount_amount"] > 0
                else ""
            )
            totals_block = f"""
            {disc_row}
            <tr class="row-total">
              <td colspan="7">ИТОГО С НДС {vat_rate}% (в т.ч. НДС {fmt_rub_html(t["vat_amount"], 2)})</td>
              <td class="num">{fmt_rub_html(t["with_vat"])}</td>
            </tr>
            <tr class="row-alt">
              <td colspan="7">Альтернативный вариант: без НДС (УСН ИП)</td>
              <td class="num">{fmt_rub_html(t["without_vat"], 2)}</td>
            </tr>
            """

        estimate_pages_html.append(
            f"""
            <section class="page page-light">
              {_header_bar(data, page_num, total_pages)}
              <div class="page-body">
                <div class="kicker">02 &middot; ПОПОЗИЦИОННАЯ СМЕТА ({p_idx + 1} ИЗ {len(estimate_pages)})</div>
                <h2 class="h2-editorial">Детализация изделий, работ и логистики</h2>
                <p class="body-note">Все расчёты сведены в единой таблице Excel с живыми формулами. Пояснения по узлам, материалам и размерам приведены под каждой позицией.</p>
                <table class="est-table">
                  <thead>
                    <tr>
                      <th style="width:26px">№</th>
                      <th>Изделие / узел / спецификация</th>
                      <th style="width:58px">Кол-во</th>
                      <th style="width:74px">Мат.</th>
                      <th style="width:68px">Фурн.</th>
                      <th style="width:72px">Цех/КД</th>
                      <th style="width:70px">Монтаж</th>
                      <th style="width:82px">Итого</th>
                    </tr>
                  </thead>
                  <tbody>
                    {"".join(row_html_list)}
                    {totals_block}
                  </tbody>
                </table>
                {"<div class='est-footer-cards'><div class='panel-card'><div class='kicker-sm'>ПОЯСНЕНИЯ ПО РАСЧЁТУ</div><div class='audit-text'>Стоимость включает указанные в позициях материалы, фурнитуру, цеховую доводку, малярную отделку и сухую сборку. Итог в Excel считается живыми формулами.</div></div><div class='panel-card'><div class='kicker-sm'>НАЛОГОВЫЙ РЕЖИМ И ОПТИМИЗАЦИЯ</div><div class='audit-text'>Суммы показаны с НДС " + str(vat_rate) + "% и справочно без НДС (УСН ИП). Срок фиксации расчёта: " + str(data['valid_days']) + " календарных дней.</div></div></div>" if is_last_est else ""}
              </div>
              {_footer_bar(data)}
            </section>
            """
        )

    # Final portfolio photos
    final_photos_html = "\n".join(
        f"""
        <div class="port-card">
          <img src="{_photo_uri(p["image"])}" alt="{_esc(p["title"])}" />
          <div class="port-cat">{_esc(p["category"])}</div>
          <div class="port-title">{_esc(p["title"])}</div>
          <div class="port-cap">{_esc(p["caption"])}</div>
        </div>
        """
        for p in data["portfolio_photos"][:3]
    )

    inc_li = "".join(f"<li>{_esc(x)}</li>" for x in data["included"][:6])
    exc_li = "".join(f"<li>{_esc(x)}</li>" for x in data["excluded"][:6])

    return f"""<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<style>
  @font-face {{
    font-family: "PP Editorial Old";
    font-weight: 300;
    font-style: normal;
    src: url("{fonts_dir}/atoll/PPEditorialOldUltraLight.woff2") format("woff2");
    unicode-range: U+0000-00FF, U+2000-206F, U+2212;
  }}
  @font-face {{
    font-family: "PP Editorial Old";
    font-weight: 300;
    font-style: normal;
    src: url("{fonts_dir}/atoll/EditorialCyrillic-300-Normal.woff2") format("woff2");
    unicode-range: U+0301, U+0400-045F, U+2116;
  }}
  @font-face {{
    font-family: "Lay Grotesk";
    font-weight: 400;
    font-style: normal;
    src: url("{fonts_dir}/Manrope/Manrope-Regular.woff2") format("woff2");
  }}
  @font-face {{
    font-family: "Lay Grotesk";
    font-weight: 600;
    font-style: normal;
    src: url("{fonts_dir}/Manrope/Manrope-SemiBold.woff2") format("woff2");
  }}
  @page {{ size: A4; margin: 0; }}
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{ width: 210mm; background: #070706; font-family: "Lay Grotesk", sans-serif; color: #11110F; }}
  .page {{
    width: 210mm;
    height: 297mm;
    position: relative;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
  }}
  .page:last-child {{ page-break-after: auto; break-after: auto; }}
  .page-dark {{ background: #070706; color: #F3EEE5; padding: 14mm 14mm 16mm; }}
  .page-light {{ background: #F3EEE5; color: #11110F; padding: 11mm 14mm 16mm; }}
  .page-head {{
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 4mm;
    border-bottom: 0.8pt solid rgba(17,17,15,0.14);
    margin-bottom: 4.5mm;
  }}
  .cover-head {{
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 14mm;
  }}
  .brand-lockup {{ display: flex; align-items: center; gap: 3.5mm; }}
  .brand-mark-svg {{ width: 10.5mm; height: 10.5mm; }}
  .brand-name {{ font-family: "PP Editorial Old", Georgia, serif; font-size: 16pt; letter-spacing: 0.04em; line-height: 1; }}
  .brand-sub {{ font-size: 6.1pt; letter-spacing: 0.16em; margin-top: 1.4mm; font-weight: 600; }}
  .head-meta {{ text-align: right; font-size: 7pt; color: #6B6254; line-height: 1.45; }}
  .cover-meta {{ text-align: right; font-size: 7.4pt; color: #C9BDAA; line-height: 1.5; }}
  .cover-grid {{ display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 9mm; }}
  .kicker {{ font-size: 6.8pt; letter-spacing: 0.14em; color: #8A6242; font-weight: 600; margin-bottom: 2.2mm; }}
  .kicker-gold {{ font-size: 6.8pt; letter-spacing: 0.16em; color: #C5A46D; font-weight: 600; margin-bottom: 4mm; }}
  .kicker-sm {{ font-size: 6.4pt; letter-spacing: 0.14em; color: #8A6242; font-weight: 600; margin-bottom: 2.5mm; }}
  .cover-h1 {{ font-family: "PP Editorial Old", Georgia, serif; font-size: 31pt; font-weight: 300; line-height: 1.03; color: #FBF8F3; margin-bottom: 6mm; }}
  .cover-lead {{ font-size: 8.6pt; line-height: 1.55; color: #C9BDAA; margin-bottom: 7mm; }}
  .req-box {{ border-left: 1.8pt solid #C5A46D; padding-left: 4mm; font-size: 7.8pt; line-height: 1.6; color: #F3EEE5; margin-bottom: 7mm; }}
  .req-box span {{ color: #C9BDAA; }}
  .scope-box {{
    border: 0.8pt solid rgba(197,164,109,0.45);
    border-radius: 3mm;
    padding: 3.5mm 4mm;
    font-size: 6.8pt;
    line-height: 1.5;
    color: #DFC28F;
    letter-spacing: 0.04em;
    background: rgba(197,164,109,0.06);
  }}
  .cover-photos {{ display: flex; flex-direction: column; gap: 4mm; }}
  .cover-photo {{ position: relative; border-radius: 2.5mm; overflow: hidden; border: 0.6pt solid rgba(243,238,229,0.14); height: 61mm; }}
  .cover-photo img {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
  .cover-photo-cap {{
    position: absolute; left: 0; right: 0; bottom: 0;
    padding: 2mm 3mm;
    background: linear-gradient(180deg, transparent, rgba(7,7,6,0.9));
    display: flex; justify-content: space-between;
    font-size: 6.2pt; letter-spacing: 0.06em; color: #F3EEE5;
  }}
  .kpi-grid {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 3.5mm; margin-top: 12mm; }}
  .kpi-card {{
    border: 0.7pt solid rgba(243,238,229,0.16);
    border-radius: 3mm;
    padding: 4mm;
    background: #11110F;
  }}
  .kpi-card-brass {{ border-color: #C5A46D; background: rgba(197,164,109,0.09); }}
  .kpi-label {{ font-size: 6pt; letter-spacing: 0.12em; color: #C9BDAA; margin-bottom: 2.2mm; }}
  .kpi-value {{ font-family: "PP Editorial Old", Georgia, serif; font-size: 16.5pt; color: #FBF8F3; line-height: 1.05; }}
  .kpi-value-gold {{ color: #DFC28F; }}
  .kpi-sub {{ font-size: 6.5pt; color: #C9BDAA; margin-top: 2mm; line-height: 1.35; }}
  .h2-editorial {{ font-family: "PP Editorial Old", Georgia, serif; font-size: 20pt; font-weight: 300; line-height: 1.08; color: #11110F; margin-bottom: 2.5mm; }}
  .body-note {{ font-size: 7.4pt; line-height: 1.45; color: #544D43; margin-bottom: 4.5mm; }}
  .sum-table, .est-table {{ width: 100%; border-collapse: collapse; font-size: 7pt; margin-bottom: 4.5mm; }}
  .sum-table th, .est-table th {{
    background: #11110F; color: #F3EEE5; font-weight: 600; text-align: left;
    padding: 2.2mm 2.2mm; font-size: 6.4pt;
  }}
  .sum-table td {{
    padding: 2.1mm 2.2mm; border-bottom: 0.5pt solid rgba(17,17,15,0.12); vertical-align: top;
  }}
  .sum-notes {{
    display: grid; grid-template-columns: 1fr 1fr; gap: 3.5mm; margin-top: 3mm;
  }}
  .sum-notes .panel-card {{ padding: 2.6mm 3mm; }}
  .sum-notes .list-tight {{ font-size: 6.2pt; line-height: 1.38; }}
  .est-footer-cards {{
    display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; margin-top: 5mm;
  }}
  .est-table td {{
    padding: 1.75mm 2mm; border-bottom: 0.5pt solid rgba(17,17,15,0.12); vertical-align: top;
  }}
  .num {{ text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }}
  .ctr {{ text-align: center; white-space: nowrap; }}
  .row-group td {{ background: #E7DFD1; font-weight: 600; color: #11110F; padding: 1.9mm 2.2mm; }}
  .row-sub td {{ background: #EDE6D9; font-weight: 600; }}
  .row-total td {{ background: #11110F; color: #DFC28F; font-weight: 600; font-size: 7.4pt; padding: 2.5mm 2.2mm; }}
  .row-alt td {{ background: rgba(197,164,109,0.18); font-weight: 600; color: #11110F; padding: 2.2mm 2.2mm; }}
  .item-sub {{ font-size: 6pt; color: #6B6254; margin-top: 0.6mm; line-height: 1.3; }}
  .charts-grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; margin-bottom: 4.5mm; }}
  .panel-card {{ background: #FBF8F3; border: 0.6pt solid rgba(17,17,15,0.1); border-radius: 2.5mm; padding: 3.5mm; }}
  .bar-row {{ margin-bottom: 2.3mm; }}
  .bar-label {{ display: flex; justify-content: space-between; font-size: 6.3pt; margin-bottom: 1mm; color: #2D2923; }}
  .bar-track {{ height: 2.2mm; border-radius: 1mm; background: rgba(17,17,15,0.08); overflow: hidden; }}
  .bar-fill {{ height: 100%; background: #C5A46D; border-radius: 1mm; }}
  .section-block {{ margin-bottom: 4.2mm; }}
  .swatch-grid {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 2.5mm; }}
  .swatch-card {{ display: flex; gap: 2.5mm; align-items: center; background: #FBF8F3; border: 0.6pt solid rgba(17,17,15,0.1); border-radius: 2mm; padding: 2mm; }}
  .swatch-chip {{ width: 9mm; height: 9mm; border-radius: 1.5mm; border: 0.5pt solid rgba(0,0,0,0.18); flex-shrink: 0; }}
  .swatch-code {{ font-size: 6.8pt; font-weight: 600; }}
  .swatch-name {{ font-size: 6pt; color: #4A443B; }}
  .swatch-meta {{ font-size: 5.5pt; color: #7B7265; }}
  .audit-grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 2.8mm; margin-bottom: 4mm; }}
  .audit-card {{ background: #FBF8F3; border: 0.6pt solid rgba(17,17,15,0.1); border-radius: 2mm; padding: 2.6mm 3mm; }}
  .audit-title {{ font-size: 6.6pt; font-weight: 600; margin-bottom: 0.8mm; }}
  .audit-text {{ font-size: 6.1pt; line-height: 1.38; color: #4B453C; }}
  .two-col {{ display: grid; grid-template-columns: 1fr 1fr; gap: 3.5mm; margin-bottom: 3.2mm; }}
  .list-tight {{ padding-left: 3.5mm; font-size: 6.4pt; line-height: 1.4; color: #3C362E; }}
  .list-tight li {{ margin-bottom: 0.85mm; }}
  .timeline-grid {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; margin-bottom: 5mm; }}
  .tl-card {{ background: #FBF8F3; border: 0.6pt solid rgba(17,17,15,0.12); border-top: 2pt solid #C5A46D; border-radius: 2mm; padding: 3mm; }}
  .tl-phase {{ font-size: 6pt; color: #8A6242; font-weight: 600; letter-spacing: 0.08em; margin-bottom: 1mm; }}
  .tl-title {{ font-size: 7.4pt; font-weight: 600; margin-bottom: 1.2mm; }}
  .tl-text {{ font-size: 6.3pt; line-height: 1.42; color: #4D463D; }}
  .terms-bar {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; background: #11110F; color: #F3EEE5; border-radius: 3mm; padding: 4.5mm; }}
  .terms-label {{ font-size: 6pt; letter-spacing: 0.12em; color: #C5A46D; margin-bottom: 1.5mm; }}
  .terms-val {{ font-size: 7.2pt; line-height: 1.45; }}
  .port-grid {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; margin-bottom: 6mm; }}
  .port-card {{ background: #FBF8F3; border: 0.6pt solid rgba(17,17,15,0.12); border-radius: 2.5mm; overflow: hidden; padding-bottom: 3mm; }}
  .port-card img {{ width: 100%; height: 48mm; object-fit: cover; display: block; margin-bottom: 2.5mm; }}
  .port-cat {{ font-size: 5.8pt; letter-spacing: 0.1em; color: #8A6242; font-weight: 600; padding: 0 3mm; margin-bottom: 0.8mm; }}
  .port-title {{ font-size: 7.8pt; font-weight: 600; padding: 0 3mm; margin-bottom: 1mm; }}
  .port-cap {{ font-size: 6.3pt; line-height: 1.4; color: #544D43; padding: 0 3mm; }}
  .workshop-box {{ background: #FBF8F3; border: 0.8pt solid rgba(197,164,109,0.55); border-radius: 3mm; padding: 5mm; margin-bottom: 7mm; }}
  .cta-dark {{ background: #070706; color: #F3EEE5; border-radius: 3.5mm; padding: 7mm; }}
  .cta-h3 {{ font-family: "PP Editorial Old", Georgia, serif; font-size: 19pt; color: #FBF8F3; margin: 2mm 0 3mm; }}
  .cta-grid {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; margin-top: 5mm; padding-top: 4mm; border-top: 0.6pt solid rgba(243,238,229,0.14); font-size: 7.6pt; }}
  .sign-row {{ display: flex; justify-content: space-between; margin-top: 7mm; font-size: 7.4pt; color: #3D372F; }}
  .page-foot {{
    position: absolute; left: 14mm; right: 14mm; bottom: 7mm;
    border-top: 0.6pt solid rgba(17,17,15,0.14);
    padding-top: 2mm;
    display: flex; justify-content: space-between;
    font-size: 6.1pt; color: #6B6254;
    white-space: nowrap;
  }}
  .page-foot-dark {{ border-top-color: rgba(243,238,229,0.16); color: #C9BDAA; }}
</style>
</head>
<body>
  <section class="page page-dark">
    <div class="cover-head">
      {_brand_svg(light=True)}
      <div class="cover-meta">
        <div>№ {_esc(data["kp_number"])}</div>
        <div>от {fmt_date_ru(data["date"])} г.</div>
        <div>Действительно {data["valid_days"]} кал. дней</div>
      </div>
    </div>
    <div class="cover-grid">
      <div>
        <div class="kicker-gold">КОММЕРЧЕСКОЕ ПРЕДЛОЖЕНИЕ &middot; ЗАКАЗНАЯ МЕБЕЛЬ</div>
        <h1 class="cover-h1">{_esc(data["client"]["object_name"])}</h1>
        <p class="cover-lead">{_esc(data["lead"])}</p>
        <div class="req-box">
          <div><span>Заказчик:</span> {_esc(data["client"]["name"])}</div>
          <div><span>Объект:</span> {_esc(data["client"]["object_name"])}</div>
          <div><span>Адрес:</span> {_esc(data["client"]["address"])}</div>
          <div><span>Исполнитель:</span> FORMALAB PRO ({_esc(data["studio"]["director"])})</div>
          <div><span>Налоговый режим:</span> {"Без НДС (УСН ИП)" if is_usn_primary else f"с НДС {vat_rate}% и альтернатива УСН"}</div>
        </div>
        <div class="scope-box">
          ПОЗИЦИЙ В РАСЧЁТЕ: {t["items_count"]} &middot; ТОЧНОСТЬ ЧПУ &plusmn;0,5 ММ &middot; СУХАЯ КОНТРОЛЬНАЯ СБОРКА В ЦЕХУ &middot; ШТАТНЫЙ МОНТАЖ И ГАРАНТИЯ {_esc(data["terms"]["warranty"].upper())}
        </div>
      </div>
      <div class="cover-photos">
        {cover_imgs_html}
      </div>
    </div>
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">СОСТАВ ЗАКАЗА</div>
        <div class="kpi-value">{t["items_count"]} поз.</div>
        <div class="kpi-sub">{len(data["zones_summary"])} зон / комплектов изделий</div>
      </div>
      <div class="kpi-card kpi-card-brass">
        <div class="kpi-label">{primary_label}</div>
        <div class="kpi-value kpi-value-gold">{fmt_rub_html(t["primary_total"])}</div>
        <div class="kpi-sub">{alt_line}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">СРОК ПРОИЗВОДСТВА</div>
        <div class="kpi-value">{_esc(data["terms"]["production_term"].split(" ")[0])} дн.</div>
        <div class="kpi-sub">После КД, выкрасов и аванса</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">СТАНДАРТ ТОЧНОСТИ</div>
        <div class="kpi-value">&plusmn;0,5 мм</div>
        <div class="kpi-sub">Зазор 1,5 мм &middot; Гарантия {_esc(data["terms"]["warranty"])}</div>
      </div>
    </div>
    {_footer_bar(data, dark=True)}
  </section>

  <section class="page page-light">
    {_header_bar(data, 2, total_pages)}
    <div class="kicker">01 &middot; СВОДКА БЮДЖЕТА И АУДИТ ВХОДЯЩЕГО ТЗ</div>
    <h2 class="h2-editorial">Итоговая стоимость и распределение затрат</h2>
    <table class="sum-table">
      <thead>
        <tr>
          <th>Зона / комплект изделий</th>
          <th style="width:110px">Сумма, ₽</th>
          <th style="width:70px">Доля, %</th>
        </tr>
      </thead>
      <tbody>
        {summary_rows_html}
        <tr class="row-total">
          <td>ИТОГО ПО КП (С НДС {vat_rate}%, в т.ч. НДС {fmt_rub_html(t["vat_amount"], 2)})</td>
          <td class="num">{fmt_rub_html(t["with_vat"])}</td>
          <td class="num">100,0%</td>
        </tr>
        <tr class="row-alt">
          <td>Альтернатива: без НДС (субподряд ИП на УСН)</td>
          <td class="num">{fmt_rub_html(t["without_vat"], 2)}</td>
          <td class="num">&middot;</td>
        </tr>
      </tbody>
    </table>

    <div class="charts-grid">
      <div class="panel-card">
        <div class="kicker-sm">РАСПРЕДЕЛЕНИЕ БЮДЖЕТА ПО ЗОНАМ</div>
        {zone_bars_html}
      </div>
      <div class="panel-card">
        <div class="kicker-sm">СТРУКТУРА ЗАТРАТ</div>
        {cost_bars_html}
      </div>
    </div>

    {swatches_html}

    {"<div class='section-block'><div class='kicker-sm'>ИНЖЕНЕРНЫЙ АУДИТ ВХОДЯЩЕГО ТЗ</div><div class='audit-grid'>" + audit_html + "</div></div>" if audit_html else ""}

    <div class="two-col">
      <div class="panel-card">
        <div class="kicker-sm">ЧТО ВХОДИТ В СТОИМОСТЬ</div>
        <ul class="list-tight">{inc_li}</ul>
      </div>
      <div class="panel-card">
        <div class="kicker-sm">ИСКЛЮЧЕНО / УТОЧНЯЕТСЯ НА ЗАМЕРЕ</div>
        <ul class="list-tight">{exc_li}</ul>
      </div>
    </div>
    {_footer_bar(data)}
  </section>

  {"".join(estimate_pages_html)}

  <section class="page page-light">
    {_header_bar(data, total_pages - 1, total_pages)}
    <div class="kicker">03 &middot; ТЕХНОЛОГИЯ, ГРАФИК И ГРАНИЦЫ ОТВЕТСТВЕННОСТИ</div>
    <h2 class="h2-editorial">Порядок производства и монтажа</h2>
    <p class="body-note">Один контур ответственности от конструкторской документации до регулировки фасадов на объекте без сторонних субподрядчиков.</p>

    <div class="two-col">
      <div class="panel-card">
        <div class="kicker-sm">А &middot; ИНЖЕНЕРИЯ, ЧПУ И ОТДЕЛКА</div>
        <ul class="list-tight">
          <li><strong>Лазерный замер и КД:</strong> проверка ниш, нагрузок, вентиляции техники и выводов инженерии.</li>
          <li><strong>Сквозной подбор шпона:</strong> листы из одного кноля на весь объект без разнотона.</li>
          <li><strong>ЧПУ-раскрой &plusmn;0,5 мм:</strong> чистые плоскости, запилы под 45&deg;, теневые зазоры 1&ndash;1,5 мм.</li>
          <li><strong>Малярная камера:</strong> 2K полиуретановые эмали, лаки и согласованные живые выкрасы RAL/NCS.</li>
        </ul>
      </div>
      <div class="panel-card">
        <div class="kicker-sm">Б &middot; КОМБИНИРОВАННЫЕ УЗЛЫ И СБОРКА</div>
        <ul class="list-tight">
          <li><strong>Скрытый металлокаркас:</strong> стальные рамы исключают прогиб широких пролётов и камня.</li>
          <li><strong>Стекло, камень, латунь:</strong> стыкуем Optiwhite (УФ-склейка), кварц и латунь внутри одного комплекта КД.</li>
          <li><strong>Сухая сборка в цеху:</strong> проверяем радиусные стыки и примыкания на стапеле до покраски.</li>
          <li><strong>Чистый монтаж:</strong> штатные бригады с рабочими чертежами, регулировка фурнитуры и паспорт ухода.</li>
        </ul>
      </div>
    </div>

    <div class="kicker-sm">КАЛЕНДАРНЫЙ ГРАФИК &middot; {_esc(data["terms"]["production_term"].upper())}</div>
    <div class="timeline-grid">
      <div class="tl-card">
        <div class="tl-phase">ЭТАП 01</div>
        <div class="tl-title">Замеры и КД</div>
        <div class="tl-text">Лазерное сканирование, рабочие чертежи DWG/PDF, привязки электрики и воды.</div>
      </div>
      <div class="tl-card">
        <div class="tl-phase">ЭТАП 02</div>
        <div class="tl-title">Выкрасы и кноль</div>
        <div class="tl-text">Отбор пачек шпона, живые выкрасы эмалей RAL/NCS и утверждение образцов.</div>
      </div>
      <div class="tl-card">
        <div class="tl-phase">ЭТАП 03</div>
        <div class="tl-title">Цех и стапель</div>
        <div class="tl-text">ЧПУ-раскрой, фанеровка, сухая контрольная сборка и многослойная отделка.</div>
      </div>
      <div class="tl-card">
        <div class="tl-phase">ЭТАП 04</div>
        <div class="tl-title">Монтаж и сдача</div>
        <div class="tl-text">Доставка в таре, чистая сборка на объекте, регулировка и передача паспорта.</div>
      </div>
    </div>

    <div class="two-col">
      <div class="panel-card">
        <div class="kicker-sm">ВКЛЮЧЕНО В ДОГОВОР</div>
        <ul class="list-tight">{inc_li}</ul>
      </div>
      <div class="panel-card">
        <div class="kicker-sm">НЕ ВКЛЮЧЕНО</div>
        <ul class="list-tight">{exc_li}</ul>
      </div>
    </div>

    <div class="terms-bar">
      <div>
        <div class="terms-label">ГРАФИК ОПЛАТЫ</div>
        <div class="terms-val">{_esc(data["terms"]["payment_schedule"])}<br />Аванс &middot; готовность в цеху &middot; акт сдачи</div>
      </div>
      <div>
        <div class="terms-label">ГАРАНТИЯ И ФИКСАЦИЯ ЦЕН</div>
        <div class="terms-val">Гарантия {_esc(data["terms"]["warranty"])}. Цены фиксируются на {data["valid_days"]} календарных дней с даты КП.</div>
      </div>
      <div>
        <div class="terms-label">ФОРМАТ ДОГОВОРА</div>
        <div class="terms-val">С НДС {vat_rate}% ({fmt_rub_html(t["with_vat"])}) либо ИП на УСН без НДС ({fmt_rub_html(t["without_vat"], 2)}).</div>
      </div>
    </div>
    {_footer_bar(data)}
  </section>

  <section class="page page-light">
    {_header_bar(data, total_pages, total_pages)}
    <div class="kicker">04 &middot; РЕАЛИЗОВАННЫЕ ОБЪЕКТЫ И СЛЕДУЮЩИЙ ШАГ</div>
    <h2 class="h2-editorial">Подтверждённые проекты FORMALAB PRO</h2>
    <p class="body-note">Частные интерьеры, рестораны, кофейни и торговые пространства Москвы и регионов, выполненные в одном производственном цикле.</p>

    <div class="port-grid">{final_photos_html}</div>

    <div class="workshop-box">
      <div class="kicker-sm">ПРОИЗВОДСТВО В МОСКВЕ &middot; УЛ. ЗЛАТОУСТОВСКАЯ, 15А</div>
      <div style="font-family:'PP Editorial Old', Georgia, serif; font-size:15pt; margin-bottom:2mm;">Приглашаем в цех на отбор материалов и контрольную сборку</div>
      <div style="font-size:7.6pt; line-height:1.5; color:#4A443B;">{_esc(data["terms"]["workshop_note"])} Координаты цеха: {_esc(data["studio"]["coordinates"])} ({_esc(data["studio"]["coordinatesDms"])}).</div>
    </div>

    <div class="cta-dark">
      <div class="kicker-gold">СЛЕДУЮЩИЙ ШАГ &middot; ЗАМЕР И ВЫКРАСЫ</div>
      <div class="cta-h3">Готовы обсудить узлы и согласовать выезд на объект</div>
      <div style="font-size:7.8pt; line-height:1.5; color:#C9BDAA; max-width:130mm;">
        Подтвердим спецификацию материалов, покажем образцы шпона и эмалей по вашему проекту, зафиксируем календарный график производства.
      </div>
      <div class="cta-grid">
        <div><div class="terms-label">ТЕЛЕФОН / TG / WA</div><div>{_esc(data["studio"]["phone"])}</div></div>
        <div><div class="terms-label">ПОЧТА ДЛЯ ЧЕРТЕЖЕЙ</div><div>{_esc(data["studio"]["email"])}</div></div>
        <div><div class="terms-label">ПОРТФОЛИО</div><div>formalabpro.tech</div></div>
      </div>
    </div>

    <div class="sign-row">
      <div>
        С уважением,<br />
        <strong>{_esc(data["studio"]["director"])}</strong><br />
        Руководитель мастерской FORMALAB PRO
      </div>
      <div style="text-align:right">
        КП № {_esc(data["kp_number"])}<br />
        {fmt_date_ru(data["date"])} г.
      </div>
    </div>
    {_footer_bar(data)}
  </section>
</body>
</html>
"""


def build_pdf(data: dict[str, Any], out_pdf: Path) -> Path:
    chrome = find_chrome()
    html_content = build_html(data)
    out_pdf.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="flp-kp-pdf-") as tmp:
        html_path = Path(tmp) / "kp.html"
        html_path.write_text(html_content, encoding="utf-8")
        cmd = [
            chrome,
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            "--allow-file-access-from-files",
            "--print-to-pdf-no-header",
            f"--print-to-pdf={out_pdf}",
            html_path.as_uri(),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
        if res.returncode != 0 or not out_pdf.is_file():
            raise RuntimeError(f"Chrome PDF failed ({res.returncode}): {res.stderr[:500]}")
    return out_pdf
