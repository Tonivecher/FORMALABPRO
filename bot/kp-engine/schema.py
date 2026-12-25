"""Single Source of Truth normalizer and calculator for FORMALAB PRO KP engine."""
from __future__ import annotations

import datetime as dt
import re
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]

STUDIO_DEFAULT: dict[str, Any] = {
    "name": "FORMALAB PRO",
    "director": "Нижегородцев Павел Вячеславович",
    "directorShort": "Павел Нижегородцев",
    "city": "Москва",
    "streetShort": "ул. Златоустовская, 15А",
    "address": "г. Москва, ул. Златоустовская, 15А",
    "phone": "+7 985 219-04-45",
    "phoneRaw": "+79852190445",
    "email": "pavel@formalabpro.tech",
    "coordinates": "55.701719, 37.867574",
    "coordinatesDms": "55°42'N 37°52'E",
    "siteUrl": "https://formalabpro.tech",
    "defaultTerm": "45-70 календарных дней",
    "defaultWarranty": "24 месяца",
    "defaultValidDays": 30,
    "defaultPayment": "50% / 30% / 20%",
}

SEGMENT_PHOTOS: dict[str, list[dict[str, str]]] = {
    "private": [
        {
            "image": "public/projects/minimalist-glass-kitchen.webp",
            "title": "Кухня с витринами",
            "category": "Частный интерьер",
            "caption": "Матовые фасады soft-touch, шпон дуба, LED-витрины с зазором 2 мм.",
        },
        {
            "image": "public/projects/dynamic-island-kitchen.webp",
            "title": "Кухня с наклонным островом",
            "category": "Частный интерьер",
            "caption": "Пеналы до потолка, профиль Gola под латунь, камень с запилом 45°.",
        },
        {
            "image": "public/projects/burl-wood-dining-zone.webp",
            "title": "Стол из капа и комод",
            "category": "Частный интерьер",
            "caption": "Радиальная раскладка капа и зеркальные фасады со стыком под 45°.",
        },
    ],
    "horeca": [
        {
            "image": "public/projects/specialty-coffee-light-bar.webp",
            "title": "Световой кофейный бар",
            "category": "HoReCa",
            "caption": "Капсула в стальном портале, витрина Optiwhite и тёмный кварц.",
        },
        {
            "image": "public/projects/wine-cellar-brass-bar.webp",
            "title": "Винотека и латунный бар",
            "category": "HoReCa",
            "caption": "Климатическая винная комната и стойка в покрытии жидкой латунью.",
        },
        {
            "image": "public/projects/sartorial-restaurant-showcase.webp",
            "title": "Витринная стена 10 м",
            "category": "HoReCa",
            "caption": "Встроенный шкаф от пола до потолка с обслуживаемой подсветкой.",
        },
    ],
    "retail": [
        {
            "image": "public/projects/cheese-retail-corner.webp",
            "title": "Островной бутик",
            "category": "Retail",
            "caption": "Филенчатые фасады, кварцевый агломерат и встроенный холод.",
        },
        {
            "image": "public/projects/retail-kiosk.webp",
            "title": "Остров часового бутика",
            "category": "Retail",
            "caption": "Стекло Optiwhite с УФ-склейкой 45° и скрытыми замками.",
        },
        {
            "image": "public/projects/atrium-lounge-copper-station.webp",
            "title": "Медная сервисная станция",
            "category": "Retail / HoReCa",
            "caption": "Листовая медь, кварцевый прилавок и сталь с перфорацией.",
        },
    ],
    "office": [
        {
            "image": "public/projects/sartorial-restaurant-showcase.webp",
            "title": "Витринная система 10 м",
            "category": "Коммерция",
            "caption": "Несущий каркас, шпон ясеня и стекло Optiwhite.",
        },
        {
            "image": "public/projects/atrium-lounge-seating-hall.webp",
            "title": "Атриумная посадка",
            "category": "Общественные зоны",
            "caption": "Линейные модули посадки и столы из тонированного ясеня.",
        },
        {
            "image": "public/projects/floating-zen-console.webp",
            "title": "Парящая консоль",
            "category": "Детали / Материалы",
            "caption": "Слэб карагача на скрытой стальной раме в световой нише.",
        },
    ],
}

RAL_HEX: dict[str, tuple[str, str]] = {
    "RAL 9010": ("Чистый белый", "#F1ECE1"),
    "RAL 9003": ("Сигнальный белый", "#F4F5F0"),
    "RAL 9005": ("Глубокий чёрный", "#141413"),
    "RAL 7021": ("Чёрно-серый графит", "#2E3234"),
    "RAL 7016": ("Антрацитово-серый", "#383E42"),
    "RAL 7035": ("Светло-серый", "#C5C8C4"),
    "RAL 7044": ("Шёлково-серый", "#B7B1A3"),
    "RAL 1019": ("Серо-бежевый тауп", "#A4957D"),
    "RAL 1013": ("Жемчужно-белый", "#E3DAC8"),
    "RAL 8019": ("Серо-коричневый", "#3F3733"),
    "RAL 6009": ("Пихтовый зелёный", "#27352A"),
    "NCS S 0502-Y": ("Тёплый белый", "#F2EFE7"),
    "NCS S 2005-Y20R": ("Тёплый греж", "#C4B9A8"),
    "NCS S 7502-B": ("Холодный графит", "#42464A"),
}


def clean_text(value: Any) -> str:
    s = str(value or "")
    s = s.replace("\u2014", ", ").replace("\u00a0", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def fmt_rub_plain(val: float, decimals: int = 0) -> str:
    num = float(val or 0)
    if decimals == 0:
        return f"{round(num):,}".replace(",", " ") + " руб."
    formatted = f"{num:,.{decimals}f}".replace(",", " ").replace(".", ",")
    return f"{formatted} руб."


def fmt_rub_html(val: float, decimals: int = 0) -> str:
    num = float(val or 0)
    if decimals == 0:
        digits = f"{round(num):,}".replace(",", "&nbsp;")
    else:
        digits = f"{num:,.{decimals}f}".replace(",", "&nbsp;").replace(".", ",")
    return f"{digits}&nbsp;₽"


def fmt_date_ru(iso_date: str) -> str:
    try:
        d = dt.date.fromisoformat(str(iso_date)[:10])
        return d.strftime("%d.%m.%Y")
    except Exception:
        return str(iso_date)


def slug_filename(raw: str, fallback: str = "Объект") -> str:
    cleaned = re.sub(r"[^\wА-Яа-яЁё\- ]+", "", str(raw or "")).strip()
    cleaned = re.sub(r"\s+", "_", cleaned)
    return cleaned[:48] or fallback


def normalize_kp_data(raw: dict[str, Any]) -> dict[str, Any]:
    """Normalize raw JSON and recompute every derived figure deterministically."""
    studio = {**STUDIO_DEFAULT, **(raw.get("studio") or {})}
    for k in ("director", "directorShort"):
        if isinstance(studio.get(k), str):
            studio[k] = studio[k].replace("Нижегородев", "Нижегородцев")
    vat_rate = 20 if int(raw.get("vat_rate") or 22) == 20 else 22
    tax_mode = raw.get("tax_mode") if raw.get("tax_mode") in ("usn", "vat22", "vat20", "both") else "both"
    vat_factor = 1.0 + vat_rate / 100.0

    raw_items = raw.get("items") or []
    items: list[dict[str, Any]] = []
    tot_mat = 0
    tot_hw = 0
    tot_work = 0
    tot_item_mont = 0

    for idx, it in enumerate(raw_items, start=1):
        qty = float(it.get("qty") or 1)
        if qty <= 0:
            qty = 1.0
        complexity = float(it.get("complexity") or 1)
        if complexity <= 0:
            complexity = 1.0
        mat_unit = float(it.get("material_unit", it.get("materialUnit", 0)) or 0)
        hw_unit = float(it.get("hardware_unit", it.get("hardwareUnit", 0)) or 0)
        work_unit = float(it.get("workshop_unit", it.get("workshopUnit", 0)) or 0)
        mont_unit = float(it.get("montage_unit", it.get("montageUnit", 0)) or 0)

        mat_total = round(qty * mat_unit * complexity)
        hw_total = round(qty * hw_unit * complexity)
        work_total = round(qty * work_unit * complexity)
        mont_total = round(qty * mont_unit * complexity)
        subtotal = mat_total + hw_total + work_total + mont_total

        tot_mat += mat_total
        tot_hw += hw_total
        tot_work += work_total
        tot_item_mont += mont_total

        items.append(
            {
                "index": idx,
                "zone": clean_text(it.get("zone") or "Основная зона"),
                "name": clean_text(it.get("name") or f"Позиция {idx}"),
                "dimensions": clean_text(it.get("dimensions") or ""),
                "unit": clean_text(it.get("unit") or "шт."),
                "qty": qty,
                "complexity": complexity,
                "materials": clean_text(it.get("materials") or ""),
                "hardware": clean_text(it.get("hardware") or ""),
                "flag_labels": [clean_text(x) for x in (it.get("flag_labels") or it.get("flags") or [])],
                "ral_code": clean_text(it.get("ral_code") or ""),
                "material_unit": round(mat_unit),
                "hardware_unit": round(hw_unit),
                "workshop_unit": round(work_unit),
                "montage_unit": round(mont_unit),
                "material_total": mat_total,
                "hardware_total": hw_total,
                "workshop_total": work_total,
                "montage_total": mont_total,
                "subtotal": subtotal,
                "note": clean_text(it.get("note") or ""),
            }
        )

    furniture_base = tot_mat + tot_hw + tot_work + tot_item_mont

    kd = dict(raw.get("engineering_kd") or {"mode": "included", "percent": 7, "fixed_amount": 0})
    kd_mode = kd.get("mode") or "included"
    if kd_mode == "separate_percent":
        kd_total = round(furniture_base * (float(kd.get("percent") or 7) / 100.0))
    elif kd_mode == "separate_fixed":
        kd_total = round(float(kd.get("fixed_amount") or 0))
    else:
        kd_total = 0
    kd["total"] = kd_total

    log = dict(raw.get("logistics") or {})
    montage_pct = float(log.get("montage_percent", 18 if log.get("night_window") else 12) or 0)
    montage_total = 0 if log.get("include_montage") is False else round(furniture_base * (montage_pct / 100.0))
    if log.get("include_delivery") is False:
        delivery_total = 0
    elif log.get("region_crating"):
        delivery_total = round(float(log.get("region_amount") or 79000))
    else:
        delivery_total = round(float(log.get("delivery_amount") or 28000))
    log["montage_percent"] = montage_pct
    log["montage_total"] = montage_total
    log["delivery_total"] = delivery_total

    pre_discount = furniture_base + kd_total + montage_total + delivery_total
    discount_pct = max(0.0, min(40.0, float(raw.get("discount_percent") or 0)))
    discount_amount = round(pre_discount * (discount_pct / 100.0))
    net_total = max(0, pre_discount - discount_amount)

    if tax_mode == "usn":
        without_vat = float(net_total)
        with_vat = float(round(net_total * vat_factor))
        vat_amount = round(with_vat - without_vat, 2)
    else:
        with_vat = float(net_total)
        vat_amount = round(with_vat * vat_rate / (100.0 + vat_rate), 2)
        without_vat = round(with_vat / vat_factor, 2)

    zones_map: dict[str, int] = {}
    for it in items:
        zones_map[it["zone"]] = zones_map.get(it["zone"], 0) + it["subtotal"]
    zones_den = sum(zones_map.values()) or 1
    zones_summary = [
        {"zone": z, "amount": amt, "share_pct": round(amt / zones_den * 100.0, 1)}
        for z, amt in zones_map.items()
    ]

    struct_den = (tot_mat + tot_hw + tot_work + kd_total + montage_total + delivery_total + tot_item_mont) or 1
    cost_structure = [
        {"label": "Материалы", "amount": tot_mat, "share_pct": round(tot_mat / struct_den * 100.0, 1)},
        {"label": "Фурнитура и свет", "amount": tot_hw, "share_pct": round(tot_hw / struct_den * 100.0, 1)},
        {"label": "Цех и КД", "amount": tot_work + kd_total, "share_pct": round((tot_work + kd_total) / struct_den * 100.0, 1)},
        {
            "label": "Доставка и монтаж",
            "amount": montage_total + delivery_total + tot_item_mont,
            "share_pct": round((montage_total + delivery_total + tot_item_mont) / struct_den * 100.0, 1),
        },
    ]

    # Color swatches
    swatches: list[dict[str, str]] = []
    seen_codes: set[str] = set()
    for s in (raw.get("color_swatches") or []):
        if isinstance(s, str):
            code = s.strip().upper()
            name, hx = RAL_HEX.get(code, ("По вееру RAL/NCS", "#8E8477"))
            finish, zone = "Матовая эмаль 2K", "Фасады / панели"
        else:
            code = clean_text(s.get("code") or "").upper()
            def_name, def_hex = RAL_HEX.get(code, ("По вееру RAL/NCS", "#8E8477"))
            name = clean_text(s.get("name") or def_name)
            hx = clean_text(s.get("hex") or def_hex)
            finish = clean_text(s.get("finish") or "Матовая эмаль 2K")
            zone = clean_text(s.get("zone") or "Фасады / панели")
        if code and code not in seen_codes:
            seen_codes.add(code)
            swatches.append({"code": code, "name": name, "hex": hx, "finish": finish, "zone": zone})

    segment = raw.get("segment") if raw.get("segment") in SEGMENT_PHOTOS else "private"
    portfolio = raw.get("portfolio_photos") or SEGMENT_PHOTOS[segment]
    # Normalize photo paths relative to repo root
    norm_photos = []
    for p in portfolio:
        rel = str(p.get("image") or "").lstrip("/")
        if rel.startswith("projects/"):
            rel = f"public/{rel}"
        norm_photos.append(
            {
                "image": rel,
                "title": clean_text(p.get("title") or "Объект FORMALAB PRO"),
                "category": clean_text(p.get("category") or "Портфолио"),
                "caption": clean_text(p.get("caption") or ""),
            }
        )

    client = raw.get("client") or {}
    terms = raw.get("terms") or {}

    return {
        "schema_version": "1.0",
        "kp_number": clean_text(raw.get("kp_number") or "FL-2026-001"),
        "date": str(raw.get("date") or dt.date.today().isoformat())[:10],
        "valid_days": int(raw.get("valid_days") or 30),
        "segment": segment,
        "tax_mode": tax_mode,
        "vat_rate": vat_rate,
        "studio": studio,
        "client": {
            "name": clean_text(client.get("name") or "Заказчик"),
            "contact_person": clean_text(client.get("contact_person") or ""),
            "object_name": clean_text(client.get("object_name") or "Интерьерный объект"),
            "address": clean_text(client.get("address") or "г. Москва"),
            "city": clean_text(client.get("city") or "Москва"),
        },
        "hero_subtitle": clean_text(
            raw.get("hero_subtitle") or "Коммерческое предложение на заказную мебель"
        ),
        "lead": clean_text(
            raw.get("lead")
            or "Попозиционный расчёт изготовления и чистого монтажа столярных изделий по рабочим чертежам КД, с подбором шпона из одного кноля и сухой контрольной сборкой в цеху."
        ),
        "items": items,
        "zones_summary": zones_summary,
        "cost_structure": cost_structure,
        "engineering_kd": kd,
        "logistics": log,
        "totals": {
            "materials": tot_mat,
            "hardware": tot_hw,
            "workshop": tot_work,
            "item_montage": tot_item_mont,
            "furniture_base": furniture_base,
            "kd": kd_total,
            "montage": montage_total,
            "delivery": delivery_total,
            "pre_discount": pre_discount,
            "discount_percent": discount_pct,
            "discount_amount": discount_amount,
            "primary_total": round(without_vat, 2) if tax_mode == "usn" else round(with_vat),
            "alt_total": round(with_vat) if tax_mode == "usn" else round(without_vat, 2),
            "with_vat": round(with_vat),
            "without_vat": round(without_vat, 2),
            "vat_amount": vat_amount,
            "items_count": len(items),
        },
        "color_swatches": swatches,
        "audit_notes": [
            {
                "title": clean_text(n["title"]) if isinstance(n, dict) else f"Уточнение {i}",
                "text": clean_text(n["text"]) if isinstance(n, dict) else clean_text(n),
            }
            for i, n in enumerate((raw.get("audit_notes") or []), start=1)
        ],
        "included": [clean_text(x) for x in (raw.get("included") or [])],
        "excluded": [clean_text(x) for x in (raw.get("excluded") or [])],
        "terms": {
            "production_term": clean_text(terms.get("production_term") or studio["defaultTerm"]),
            "payment_schedule": clean_text(terms.get("payment_schedule") or studio["defaultPayment"]),
            "warranty": clean_text(terms.get("warranty") or studio["defaultWarranty"]),
            "workshop_note": clean_text(
                terms.get("workshop_note")
                or "Приглашаем в цех на ул. Златоустовской, 15А для отбора шпона, утверждения выкрасов и осмотра контрольной сборки."
            ),
        },
        "portfolio_photos": norm_photos[:3],
    }
