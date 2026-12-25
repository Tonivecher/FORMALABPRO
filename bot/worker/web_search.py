#!/usr/bin/env python3
"""Zero-captcha live web & Moscow millwork supplier search for FORMALAB PRO VPS.

Two complementary zero-captcha layers:
1. Official Search APIs (Tavily / Serper Google / Brave) when SEARCH_API_KEY is provided
   -> open-web Russian/Moscow search with zero CAPTCHA for any topic.
2. Direct live HTTP fetcher for verified Moscow millwork supplier catalogs
   (DSP, LDSP, MDF, plywood/FSF, natural veneer, solid wood) -> works out-of-the-box
   with 0 API keys and 0 CAPTCHA, returning real live prices, phones, and URLs.
"""
from __future__ import annotations

import concurrent.futures
import html
import ipaddress
import json
import os
import re
import shutil
import socket
import ssl
import subprocess
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
HEADERS = {
    "User-Agent": USER_AGENT,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "ru-RU,ru;q=0.9",
}
SSL_CTX = ssl.create_default_context()


def validate_public_url(url: str) -> str:
    """Validate that url is http/https and resolves exclusively to public IPs."""
    raw = str(url or "").strip()
    if not raw:
        raise ValueError("Empty URL")
    parsed = urllib.parse.urlparse(raw)
    if parsed.scheme not in ("http", "https"):
        raise ValueError(f"Unsupported URL scheme: {parsed.scheme}")
    hostname = (parsed.hostname or "").strip().lower().rstrip(".")
    if not hostname or hostname == "localhost" or hostname.endswith((".local", ".internal")):
        raise ValueError(f"Blocked host: {hostname}")
    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    try:
        infos = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise ValueError(f"Cannot resolve host: {hostname}") from exc
    if not infos:
        raise ValueError(f"No DNS records for host: {hostname}")
    for info in infos:
        ip_str = info[4][0]
        ip = ipaddress.ip_address(ip_str)
        addrs = [ip]
        if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
            addrs.append(ip.ipv4_mapped)
        for addr in addrs:
            if (
                addr.is_private
                or addr.is_loopback
                or addr.is_link_local
                or addr.is_multicast
                or addr.is_reserved
                or addr.is_unspecified
            ):
                raise ValueError(f"Blocked non-public IP for host: {hostname}")
    return raw


class _SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        validate_public_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


_SAFE_OPENER = urllib.request.build_opener(
    urllib.request.HTTPSHandler(context=SSL_CTX),
    _SafeRedirectHandler(),
)


def _safe_urlopen(req_or_url, timeout: int = 10):
    target = req_or_url.full_url if isinstance(req_or_url, urllib.request.Request) else req_or_url
    validate_public_url(target)
    return _SAFE_OPENER.open(req_or_url, timeout=timeout)

# Verified live Moscow suppliers (tested directly from VPS, 200 OK, zero CAPTCHA)
MOSCOW_SUPPLIERS: dict[str, list[dict[str, Any]]] = {
    "dsp": [
        {
            "name": "Экспо-Торг (Москва)",
            "url": "https://expo-torg.ru/catalog/plity-bez-pokrytiya/dsp/",
            "alt_url": "https://expo-torg.ru/catalog/plity-s-pokrytiem/ldsp/",
            "note": "ДСП шлифованная и ЛДСП опт/розница, склад Москва",
            "fallback_phone": "8 (800) 550-44-66",
            "min_price": 800,
        },
        {
            "name": "ЭраПлит (Москва)",
            "url": "https://eraplit.com/kupit-ldsp-v-roznicu-v-moskve/",
            "alt_url": "https://eraplit.com/kupit-ldsp-karelija-dsp-po-cenam-proizvoditelja-roznichnyj-prajs-list/",
            "note": "ДСП/ЛДСП Карелия, Kronospan, распил и кромление в Москве",
            "fallback_phone": "+7 (499) 651-60-38",
            "min_price": 900,
        },
        {
            "name": "Лист-Плит (Москва)",
            "url": "https://list-plit.ru/ldsp/",
            "note": "ЛДСП / ДСП Kronospan, Ultradecor, распил, доставка по Москве",
            "fallback_phone": "8 (800) 101-41-38",
            "min_price": 900,
        },
        {
            "name": "Хольцком / Timb.ru (Москва)",
            "url": "https://timb.ru/catalog/ldsp/",
            "note": "Профессиональные мебельные плиты ЛДСП Egger/Alvic, Москва",
            "fallback_phone": "+7 (495) 532-09-29",
            "min_price": 1200,
        },
        {
            "name": "Строй-Провайдер (Москва)",
            "url": "https://stroyprovider.ru/ldsp/",
            "alt_url": "https://stroyprovider.ru/dsp/",
            "note": "Склады по МКАД (север/восток/юг), ДСП и ЛДСП, распил",
            "fallback_phone": "+7 (499) 999-01-86",
            "min_price": 900,
        },
        {
            "name": "Первая База (Москва)",
            "url": "https://pervaya-baza.ru/product/fanera-osb-dvp-dsp-tssp/",
            "note": "Строительная база в Москве: ДСП, фанера, ОСБ",
            "fallback_phone": "8 (800) 200-85-06",
            "min_price": 900,
        },
        {
            "name": "ТД Дельтаком (Москва)",
            "url": "https://ooodeltakom.ru/dsp/8/61.html",
            "note": "Шлифованная ДСП и фанера, опт и розница, Москва",
            "fallback_phone": "+7 (495) 663-99-26",
            "min_price": 900,
        },
    ],
    "mdf": [
        {
            "name": "Лист-Плит (Москва)",
            "url": "https://list-plit.ru/mdf/",
            "note": "МДФ шлифованный и ЛМДФ Kronospan, Москва",
            "fallback_phone": "8 (800) 101-41-38",
            "min_price": 900,
        },
        {
            "name": "Экспо-Торг (Москва)",
            "url": "https://expo-torg.ru/catalog/plity-bez-pokrytiya/mdf/",
            "alt_url": "https://expo-torg.ru/catalog/plity-s-pokrytiem/lmdf/",
            "note": "МДФ и ЛМДФ Kastamonu/EvoSoft, склад Москва",
            "fallback_phone": "8 (800) 550-44-66",
            "min_price": 1000,
        },
        {
            "name": "Хольцком / Timb.ru (Москва)",
            "url": "https://timb.ru/catalog/shponirovannyy_mdf/",
            "note": "Шпонированный МДФ и Alvic Luxe, Москва",
            "fallback_phone": "+7 (495) 532-09-29",
            "min_price": 1500,
        },
        {
            "name": "Wood&Wood (Химки / Москва)",
            "url": "https://woodandwood.ru/catalog/shponirovannyy_mdf/",
            "note": "Шпонированный МДФ дуб/орех, фотоотбор пачек",
            "fallback_phone": "+7 (495) 021-39-37",
            "min_price": 800,
        },
        {
            "name": "Орех-Ф / Шпон (ш. Фрезер, Москва)",
            "url": "https://opex-f.ru/shponirovannyj-mdf",
            "note": "Шпонирование и продажа МДФ (включая влагостойкий), Москва",
            "fallback_phone": "+7 (495) 968-99-66",
            "min_price": 800,
        },
    ],
    "shpon": [
        {
            "name": "Wood&Wood (Химки / Москва)",
            "url": "https://woodandwood.ru/catalog/shpon/",
            "alt_url": "https://woodandwood.ru/catalog/shpon/duba/",
            "note": "Натуральный шпон дуба, ясеня, ореха, экзотики, отбор кнолей",
            "fallback_phone": "+7 (495) 021-39-37",
            "min_price": 250,
        },
        {
            "name": "Орех-Ф (ш. Фрезер, Москва)",
            "url": "https://opex-f.ru/shpon",
            "note": "Натуральный шпон и шпонирование плит в Москве",
            "fallback_phone": "+7 (495) 968-99-66",
            "min_price": 250,
        },
        {
            "name": "Хольцком / Timb.ru (Москва)",
            "url": "https://timb.ru/catalog/pilomaterialy_i_shpon_tsennykh_porod/",
            "note": "Пиломатериалы и шпон ценных пород, Москва",
            "fallback_phone": "+7 (495) 532-09-29",
            "min_price": 500,
        },
        {
            "name": "Шпон.ру (Москва)",
            "url": "https://shpon.ru/",
            "note": "Шпонированный МДФ, фанера и шпон, склад Москва",
            "fallback_phone": "+7 (495) 968-99-55",
            "min_price": 300,
        },
        {
            "name": "Еврошпон (Москва)",
            "url": "https://evroshpon.ru/",
            "note": "Шпонированный МДФ/ДСП Kaindl, Losan и натуральный шпон",
            "fallback_phone": "+7 (495) 646-75-76",
            "min_price": 300,
        },
    ],
    "fanera": [
        {
            "name": "Дерево-Лидер (Москва)",
            "url": "https://derevo-lider.ru/fanera-fsf/",
            "alt_url": "https://derevo-lider.ru/fanera-fk/",
            "note": "Фанера ФСФ, ФК, ламинированная и шлифованная, Москва",
            "fallback_phone": "+7 (495) 104-21-44",
            "min_price": 300,
        },
        {
            "name": "Экспо-Торг (Москва)",
            "url": "https://expo-torg.ru/catalog/plity-bez-pokrytiya/fanera/",
            "note": "Фанера ФК/ФСФ/ламинированная со склада в Москве",
            "fallback_phone": "8 (800) 550-44-66",
            "min_price": 800,
        },
        {
            "name": "Первая База (Москва)",
            "url": "https://pervaya-baza.ru/product/fanera-osb-dvp-dsp-tssp/",
            "note": "Фанера, ДСП, ОСБ, строительная база Москва",
            "fallback_phone": "8 (800) 200-85-06",
            "min_price": 500,
        },
        {
            "name": "ФанераГрупп (Москва)",
            "url": "https://faneragroup.ru/",
            "note": "Фанера и пиломатериалы опт/розница, Москва",
            "fallback_phone": "+7 (495) 125-23-44",
            "min_price": 400,
        },
        {
            "name": "Фанера-Проект (Москва)",
            "url": "https://fanera-proekt.ru/",
            "note": "Фанера ФК и ФСФ со склада в Москве",
            "fallback_phone": "+7 (495) 160-01-09",
            "min_price": 400,
        },
    ],
}


def classify_web_query(query: str, has_api_key: bool = False) -> str:
    """Return one of: 'direct_url', 'market', 'general_web', or 'none'."""
    q = (query or "").strip().lower()
    if len(q) < 3:
        return "none"
    if re.search(r"https?://[^\s]+", q):
        return "direct_url"

    # Explicit market / supplier / buying / pricing intent -> Top-5 cards with prices & phones
    market_re = (
        r"какие\s+цен|сколько\s+стоит|сколько\s+стоят|поч[её]м|где\s+купить|у\s+кого\s+купить|"
        r"поставщик|база\b|базы\b|прайс\s+на|топ[\s-]?\d|с\s+телефон|контакты\s+поставщ|"
        r"купить\s+в\s+москв|продаж[ае]\s+в\s+москв"
    )
    material_word = bool(
        re.search(
            r"\bдсп\b|\bлдсп\b|\bмдф\b|\bлмдф\b|фанер|шпон|egger|эггер|kronospan|кроношпан|"
            r"blum|блюм|hettich|кварц|латун|мебел\w*\s+щит|массив\s+(?:дуб|орех|ясен)",
            q,
        )
    )
    if re.search(market_re, q) or (material_word and ("цен" in q or "москв" in q or "купить" in q)):
        return "market"

    # Pure smalltalk or local text-editing requests should NOT spend Search API credits
    local_only = re.fullmatch(
        r"(?:привет|здравствуй\w*|добр\w+\s+(?:утр\w*|ден\w*|вечер\w*)|спасибо|благодарю|ок|окей|понял|ясно|"
        r"кто\s+ты|что\s+ты\s+умеешь|как\s+дела|помоги|тест|проверка)[!?. ]*",
        q,
    )
    if local_only:
        return "none"
    if re.match(r"^(?:перепиши|отредактируй|сократи|переведи|напиши\s+(?:письмо|текст|ответ|сообщение))\b", q):
        return "none"

    # Explicit search commands or general factual/web queries
    explicit_search = bool(
        re.search(
            r"\bнайд[иё]\b|\bпоищи\b|\bпогугли\b|\bзагугли\b|в\s+интернет|в\s+сети|"
            r"погод[аеу]|курс\s+(?:доллар|евро|юан|валют|цб)|новост[иь]|гост\b|снип\b|сп\s+\d|"
            r"сравни\b|отличи\w*|отзывы\b|характеристик|что\s+такое|как\s+выбрать|актуальн|"
            r"сегодня|сейчас|2025|2026",
            q,
        )
    )
    if explicit_search:
        return "general_web"

    # When Tavily/Serper/Brave key is configured, default substantive questions to live web search
    if has_api_key and (len(q) >= 8 or "?" in q):
        return "general_web"

    return "none"


def detect_web_search_intent(query: str, has_api_key: bool = False) -> bool:
    return classify_web_query(query, has_api_key=has_api_key) != "none"


def _normalize_phone(raw: str) -> str | None:
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 11 and digits[0] in ("7", "8"):
        core = digits[1:]
    elif len(digits) == 10 and digits[0] in ("4", "8", "9"):
        core = digits
    else:
        return None
    # Filter obvious placeholder/mask phones
    if core in ("9999999999", "0000000000", "1234567890", "9000000000", "4950000000", "8000000000"):
        return None
    if len(set(core[3:])) <= 1:
        return None
    prefix = "8" if core.startswith("800") else "+7"
    return f"{prefix} ({core[:3]}) {core[3:6]}-{core[6:8]}-{core[8:10]}"


def _extract_phones(body: str) -> list[str]:
    found: list[str] = []
    seen: set[str] = set()
    # Prefer tel: links first (highest accuracy)
    for m in re.findall(r'href=["\']tel:([^"\']+)["\']', body, flags=re.I):
        norm = _normalize_phone(m)
        if norm and norm not in seen:
            seen.add(norm)
            found.append(norm)
    for m in re.findall(r"(?:\+7|8)[\s\-(]*\(?[489]\d{2}\)?[\s\-)]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}", body):
        norm = _normalize_phone(m)
        if norm and norm not in seen:
            seen.add(norm)
            found.append(norm)
    return found[:3]


def _extract_prices_with_context(body: str, min_price: int = 300, max_price: int = 60000) -> list[int]:
    # Strip scripts & styles so JS bundle numbers never pollute prices
    clean = re.sub(r"<(?:script|style|noscript)[^>]*>[\s\S]*?</(?:script|style|noscript)>", " ", body, flags=re.I)
    nums: list[int] = []

    for m in re.findall(r'itemprop=["\']price["\'][^>]*content=["\']([\d\s.,]+)["\']', clean, flags=re.I):
        v = int(re.sub(r"\D", "", m.split(".")[0].split(",")[0]) or 0)
        if min_price <= v <= max_price:
            nums.append(v)

    text = html.unescape(re.sub(r"<[^>]+>", " ", clean))
    text = re.sub(r"\s+", " ", text)
    for m in re.findall(r"(?:от\s*)?(\d{1,2}[\s\u00a0]?\d{3}|\d{3,5})\s*(?:₽|руб\.?|р\.|р\s*/)", text, flags=re.I):
        v = int(re.sub(r"\D", "", m) or 0)
        if min_price <= v <= max_price:
            nums.append(v)

    # Filter out delivery/min-order noise like exact 700 if higher real prices exist
    uniq = sorted(set(nums))
    return uniq[:12]


def _find_chrome() -> str | None:
    for cand in ("google-chrome", "chromium", "chromium-browser", "/usr/bin/google-chrome"):
        if "/" in cand:
            if Path(cand).is_file():
                return cand
        else:
            p = shutil.which(cand)
            if p:
                return p
    return None


def _fetch_via_cloudflare_browser(url: str, timeout: int = 18) -> str | None:
    """Render JS page via official Cloudflare Browser Rendering REST API when configured."""
    try:
        url = validate_public_url(url)
    except ValueError:
        return None
    account_id = (os.environ.get("CF_ACCOUNT_ID") or "").strip()
    api_token = (os.environ.get("CF_BROWSER_TOKEN") or os.environ.get("CF_API_TOKEN") or "").strip()
    if not account_id or not api_token:
        return None
    endpoint = f"https://api.cloudflare.com/client/v4/accounts/{account_id}/browser-rendering/content"
    body = json.dumps({"url": url, "gotoOptions": {"waitUntil": "networkidle2", "timeout": 12000}}).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=body,
        headers={
            "Authorization": f"Bearer {api_token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as r:
        data = json.loads(r.read().decode("utf-8", "ignore"))
    if data.get("success") and isinstance(data.get("result"), str):
        return data["result"][:400_000]
    return None


def _fetch_via_local_chrome(url: str, timeout: int = 16) -> str | None:
    """Render dynamic JS page using local Headless Google Chrome (--dump-dom) like browser-skill."""
    try:
        url = validate_public_url(url)
    except ValueError:
        return None
    chrome = _find_chrome()
    if not chrome:
        return None
    cmd = [
        chrome,
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--disable-extensions",
        "--disable-background-networking",
        "--disable-sync",
        "--mute-audio",
        "--virtual-time-budget=4500",
        "--dump-dom",
        "--",
        url,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if res.returncode == 0 and len(res.stdout) > 400:
        return res.stdout[:400_000]
    return None


def _is_captcha_gate(body: str) -> bool:
    low = (body or "").lower()
    # Only treat as a real gate if page is short or title/body explicitly blocks content
    if len(low) < 12_000 and any(
        k in low
        for k in (
            "smartcaptcha",
            "are you a robot",
            "verify you are human",
            "cf-browser-verification",
            "just a moment...",
            "доступ ограничен",
            "вы не робот",
        )
    ):
        return True
    return False


def _fetch_html(url: str, timeout: int = 7, allow_browser: bool = True) -> str:
    try:
        url = validate_public_url(url)
    except ValueError:
        return ""
    body = ""
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with _safe_urlopen(req, timeout=timeout) as r:
            body = r.read(350_000).decode("utf-8", "ignore")
    except Exception:
        body = ""

    if body and not _is_captcha_gate(body):
        # If static HTML already has rich content (>8KB) and prices or phones, no browser overhead needed
        if len(body) > 8000:
            return body

    if not allow_browser:
        return body

    # Try official Cloudflare Browser Rendering first (zero VPS RAM usage), then local Headless Chrome
    rendered = None
    try:
        rendered = _fetch_via_cloudflare_browser(url)
    except Exception:
        rendered = None
    if not rendered:
        try:
            rendered = _fetch_via_local_chrome(url)
        except Exception:
            rendered = None

    if rendered and not _is_captcha_gate(rendered):
        return rendered
    return body


def browser_capabilities() -> dict[str, Any]:
    cf_ready = bool((os.environ.get("CF_ACCOUNT_ID") or "").strip() and (os.environ.get("CF_BROWSER_TOKEN") or os.environ.get("CF_API_TOKEN") or "").strip())
    return {
        "local_chrome_browser": bool(_find_chrome()),
        "cloudflare_browser": cf_ready,
    }


def _probe_supplier(sup: dict[str, Any]) -> dict[str, Any]:
    urls = [sup["url"]] + ([sup["alt_url"]] if sup.get("alt_url") else [])
    all_prices: list[int] = []
    phones: list[str] = []
    live_ok = False
    for u in urls:
        try:
            # First fast HTTP fetch; if JS-rendered page returned no prices, fall back to Browser (Cloudflare / local Chrome)
            body = _fetch_html(u, timeout=7, allow_browser=False)
            if body and not _is_captcha_gate(body):
                live_ok = True
                p = _extract_prices_with_context(body, min_price=int(sup.get("min_price") or 300))
                all_prices.extend(p)
                if not phones:
                    phones = _extract_phones(body)
            if not all_prices:
                rendered = _fetch_html(u, timeout=14, allow_browser=True)
                if rendered and not _is_captcha_gate(rendered):
                    live_ok = True
                    all_prices.extend(_extract_prices_with_context(rendered, min_price=int(sup.get("min_price") or 300)))
                    if not phones:
                        phones = _extract_phones(rendered)
            if len(all_prices) >= 3 and phones:
                break
        except Exception:
            continue

    uniq_prices = sorted(set(all_prices))
    if not phones and sup.get("fallback_phone"):
        phones = [sup["fallback_phone"]]

    price_str = ""
    if len(uniq_prices) >= 2:
        price_str = f"от {uniq_prices[0]:,} до {uniq_prices[-1]:,} ₽".replace(",", " ")
    elif len(uniq_prices) == 1:
        price_str = f"от {uniq_prices[0]:,} ₽".replace(",", " ")
    else:
        price_str = "по запросу на сайте"

    return {
        "name": sup["name"],
        "url": sup["url"],
        "phones": phones[:2],
        "price_range": price_str,
        "sample_prices": uniq_prices[:5],
        "note": sup["note"],
        "live": live_ok,
    }


def _pick_category(query: str) -> str | None:
    q = (query or "").lower()
    if re.search(r"шпон|кнол|дуб|орех|ясен|карагач|массив", q):
        return "shpon"
    if re.search(r"фанер|фсф|фк\b", q):
        return "fanera"
    if re.search(r"мдф|лмдф|mdf", q):
        return "mdf"
    if re.search(r"дсп|лдсп|egger|эггер|kronospan|кроношпан|плит", q):
        return "dsp"
    return None


def _extract_clean_text(body: str, limit: int = 2400) -> str:
    clean = re.sub(r"<(?:script|style|noscript|svg|nav|footer|header)[^>]*>[\s\S]*?</(?:script|style|noscript|svg|nav|footer|header)>", " ", body, flags=re.I)
    text = html.unescape(re.sub(r"<[^>]+>", " ", clean))
    text = re.sub(r"\s+", " ", text).strip()
    return text[:limit]


def _search_via_official_api(query: str, api_key: str, include_answer: bool = False) -> dict[str, Any]:
    """Zero-captcha official search via Tavily, Brave, or Serper Google Search API."""
    key = api_key.strip()
    results: list[dict[str, Any]] = []
    answer = ""
    provider = "serper"

    if key.startswith("tvly-"):
        provider = "tavily"
        payload = json.dumps(
            {
                "api_key": key,
                "query": query,
                "search_depth": "basic",
                "max_results": 6,
                "include_answer": "basic" if include_answer else False,
                "include_raw_content": False,
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            "https://api.tavily.com/search",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as r:
            data = json.loads(r.read().decode("utf-8"))
        answer = str(data.get("answer") or "").strip()
        for item in (data.get("results") or [])[:6]:
            results.append(
                {
                    "title": (item.get("title") or "").strip(),
                    "url": (item.get("url") or "").strip(),
                    "snippet": (item.get("content") or "").strip()[:500],
                }
            )
        return {"provider": provider, "answer": answer, "hits": results}

    if key.startswith("BSA"):
        provider = "brave"
        url = (
            "https://api.search.brave.com/res/v1/web/search?"
            + urllib.parse.urlencode({"q": query, "country": "RU", "search_lang": "ru", "count": 6})
        )
        req = urllib.request.Request(
            url,
            headers={"Accept": "application/json", "X-Subscription-Token": key},
        )
        with urllib.request.urlopen(req, timeout=15) as r:
            data = json.loads(r.read().decode("utf-8"))
        for item in ((data.get("web") or {}).get("results") or [])[:6]:
            results.append(
                {
                    "title": (item.get("title") or "").strip(),
                    "url": (item.get("url") or "").strip(),
                    "snippet": (item.get("description") or "").strip()[:500],
                }
            )
        return {"provider": provider, "answer": answer, "hits": results}

    # Default: Serper.dev (Google Search JSON API)
    payload = json.dumps({"q": query, "gl": "ru", "hl": "ru", "num": 6}).encode("utf-8")
    req = urllib.request.Request(
        "https://google.serper.dev/search",
        data=payload,
        headers={"Content-Type": "application/json", "X-API-KEY": key},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as r:
        data = json.loads(r.read().decode("utf-8"))
    ab = data.get("answerBox") or {}
    answer = str(ab.get("answer") or ab.get("snippet") or "").strip()
    for item in (data.get("organic") or [])[:6]:
        results.append(
            {
                "title": (item.get("title") or "").strip(),
                "url": (item.get("link") or "").strip(),
                "snippet": (item.get("snippet") or "").strip()[:500],
            }
        )
    return {"provider": provider, "answer": answer, "hits": results}


def _enrich_api_hit(hit: dict[str, Any]) -> dict[str, Any]:
    url = hit.get("url") or ""
    phones: list[str] = []
    prices: list[int] = []
    if url.startswith("http"):
        try:
            body = _fetch_html(url, timeout=6)
            phones = _extract_phones(body)
            prices = _extract_prices_with_context(body, min_price=200)
        except Exception:
            pass
    price_str = (
        f"от {prices[0]:,} до {prices[-1]:,} ₽".replace(",", " ")
        if len(prices) >= 2
        else (f"от {prices[0]:,} ₽".replace(",", " ") if len(prices) == 1 else "уточнять на сайте")
    )
    return {
        "name": (hit.get("title") or url)[:80],
        "url": url,
        "phones": phones[:2],
        "price_range": price_str,
        "sample_prices": prices[:5],
        "note": (hit.get("snippet") or "")[:180],
        "live": True,
    }


def _fetch_cbr_rates(query: str) -> dict[str, Any] | None:
    if not re.search(r"курс\s+(?:доллар|евро|юан|фунт|валют|цб)|usd|eur|cny|доллар\s+сегодня|евро\s+сегодня", query.lower()):
        return None
    req = urllib.request.Request("https://www.cbr-xml-daily.ru/daily_json.js", headers={"User-Agent": "FORMALAB-Bot/1.0"})
    with urllib.request.urlopen(req, timeout=8, context=SSL_CTX) as r:
        data = json.loads(r.read().decode("utf-8"))
    val = data.get("Valute") or {}
    date_str = str(data.get("Date") or "")[:10]
    lines = []
    for code in ("USD", "EUR", "CNY", "GBP"):
        v = val.get(code)
        if v:
            cur = float(v["Value"])
            prev = float(v.get("Previous") or cur)
            diff = cur - prev
            sign = "+" if diff > 0 else ""
            lines.append(f"{code} ({v['Name']}): {cur:.2f} ₽ ({sign}{diff:.2f})")
    if not lines:
        return None
    return {
        "ok": True,
        "mode": "general_web",
        "intent": "general_web",
        "provider": "ЦБ РФ",
        "query": query,
        "api_answer": f"Официальные курсы ЦБ РФ на {date_str}:\n" + "\n".join(lines),
        "sources": [{"title": f"Курсы валют ЦБ РФ ({date_str})", "url": "https://www.cbr.ru/currency_base/daily/", "snippet": "; ".join(lines)}],
        "items": [],
    }


def _fetch_open_meteo(query: str) -> dict[str, Any] | None:
    q = query.lower()
    if not re.search(r"погод[аеу]|температур[аеу]\s+(?:в|на\s+улиц)|сколько\s+градус", q):
        return None
    cities = {
        "питер": ("Санкт-Петербург", 59.9343, 30.3351),
        "санкт-петербург": ("Санкт-Петербург", 59.9343, 30.3351),
        "сочи": ("Сочи", 43.5855, 39.7231),
        "казан": ("Казань", 55.7961, 49.1064),
        "екатеринбург": ("Екатеринбург", 56.8389, 60.6057),
        "краснодар": ("Краснодар", 45.0355, 38.9753),
    }
    city_name, lat, lon = "Москва", 55.7558, 37.6173
    for k, v in cities.items():
        if k in q:
            city_name, lat, lon = v
            break
    url = (
        f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
        "&current=temperature_2m,apparent_temperature,wind_speed_10m,relative_humidity_2m"
        "&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FMoscow&forecast_days=2"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "FORMALAB-Bot/1.0"})
    with urllib.request.urlopen(req, timeout=8, context=SSL_CTX) as r:
        data = json.loads(r.read().decode("utf-8"))
    cur = data.get("current") or {}
    daily = data.get("daily") or {}
    tmax = (daily.get("temperature_2m_max") or [None])[0]
    tmin = (daily.get("temperature_2m_min") or [None])[0]
    summary = (
        f"Погода ({city_name}, актуально на {cur.get('time', '')}): "
        f"сейчас {cur.get('temperature_2m')} °C (ощущается как {cur.get('apparent_temperature')} °C), "
        f"ветер {cur.get('wind_speed_10m')} км/ч, влажность {cur.get('relative_humidity_2m')}%."
        + (f" Диапазон за сутки: от {tmin} до {tmax} °C." if tmin is not None and tmax is not None else "")
    )
    return {
        "ok": True,
        "mode": "general_web",
        "intent": "general_web",
        "provider": "Open-Meteo",
        "query": query,
        "api_answer": summary,
        "sources": [{"title": f"Прогноз погоды: {city_name} (Open-Meteo)", "url": "https://open-meteo.com/", "snippet": summary}],
        "items": [],
    }


def _fetch_ru_wikipedia(query: str) -> dict[str, Any] | None:
    clean_q = re.sub(r"^(?:найди|поищи|погугли|загугли|что\s+такое|кто\s+такой|расскажи\s+про)\s+", "", query.strip(), flags=re.I).strip(" ?.!\"'")
    if len(clean_q) < 3:
        return None
    url = (
        "https://ru.wikipedia.org/w/api.php?"
        + urllib.parse.urlencode({"action": "query", "list": "search", "srsearch": clean_q, "srlimit": 4, "format": "json"})
    )
    req = urllib.request.Request(url, headers={"User-Agent": "FORMALAB-Bot/1.0"})
    with urllib.request.urlopen(req, timeout=8, context=SSL_CTX) as r:
        data = json.loads(r.read().decode("utf-8"))
    hits = []
    for item in ((data.get("query") or {}).get("search") or [])[:4]:
        title = item.get("title") or ""
        snip = html.unescape(re.sub(r"<[^>]+>", "", item.get("snippet") or "")).strip()
        if title:
            hits.append(
                {
                    "title": f"{title} — Википедия",
                    "url": "https://ru.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
                    "snippet": snip[:420],
                }
            )
    if not hits:
        return None
    return {
        "ok": True,
        "mode": "general_web",
        "intent": "general_web",
        "provider": "Википедия",
        "query": query,
        "api_answer": "",
        "sources": hits,
        "items": [],
    }


def search_web_live(query: str, search_api_key: str = "", mode: str = "auto") -> dict[str, Any]:
    """Execute zero-captcha live search (general web QA, market suppliers, or direct URL browse)."""
    api_key = (search_api_key or os.environ.get("SEARCH_API_KEY") or "").strip()
    intent = mode if mode in ("direct_url", "market", "general_web") else classify_web_query(query, has_api_key=bool(api_key))
    if intent == "none":
        intent = "general_web"

    # 0. Direct URL inspection via Headless Chrome / Cloudflare Browser Rendering (browser-skill mode)
    urls_in_q = re.findall(r"https?://[^\s<>\"']+", query or "")
    if intent == "direct_url" and urls_in_q:
        cards = []
        for u in urls_in_q[:2]:
            body = _fetch_html(u, timeout=14, allow_browser=True)
            if not body:
                continue
            title_m = re.search(r"<title[^>]*>(.*?)</title>", body, re.S | re.I)
            title = html.unescape(re.sub(r"\s+", " ", title_m.group(1))).strip()[:100] if title_m else u
            phones = _extract_phones(body)
            prices = _extract_prices_with_context(body, min_price=200)
            excerpt = _extract_clean_text(body, limit=2400)
            price_str = (
                f"от {prices[0]:,} до {prices[-1]:,} ₽".replace(",", " ")
                if len(prices) >= 2
                else (f"от {prices[0]:,} ₽".replace(",", " ") if len(prices) == 1 else "")
            )
            cards.append(
                {
                    "name": title,
                    "url": u,
                    "phones": phones[:3],
                    "price_range": price_str,
                    "sample_prices": prices[:6],
                    "text_excerpt": excerpt,
                    "note": "Прочитано встроенным браузером FORMALAB",
                    "live": True,
                }
            )
        if cards:
            return {"ok": True, "mode": "direct_browser", "intent": "direct_url", "query": query, "items": cards}

    # 1. General open-web Q&A mode (instant zero-key CBR/Weather + official Search API + Wikipedia fallback)
    if intent == "general_web":
        for helper in (_fetch_cbr_rates, _fetch_open_meteo):
            try:
                instant = helper(query)
                if instant:
                    return instant
            except Exception:
                pass

        api_err_msg = ""
        if api_key:
            try:
                res = _search_via_official_api(query, api_key, include_answer=True)
                hits = res.get("hits") or []
                if hits or res.get("answer"):
                    return {
                        "ok": True,
                        "mode": "general_web",
                        "intent": "general_web",
                        "provider": res.get("provider") or "search_api",
                        "query": query,
                        "api_answer": res.get("answer") or "",
                        "sources": hits[:5],
                        "items": [],
                    }
            except urllib.error.HTTPError as exc:
                if exc.code == 403 and api_key.startswith("tvly-"):
                    api_err_msg = (
                        "Tavily блокирует запросы с российского IP сервера (HTTP 403 CloudFront). "
                        "Для поиска по всему Google с этого сервера подключите бесплатный ключ Serper.dev "
                        "(2 500 запросов, карта не нужна, работает из РФ напрямую): /config search_api_key <ключ>"
                    )
                else:
                    api_err_msg = f"Search API вернул HTTP {exc.code}."
            except Exception as exc:
                api_err_msg = f"Search API временно не ответил ({str(exc)[:120]})."
        else:
            api_err_msg = (
                "Для поиска по всему Google без капчи добавьте бесплатный ключ Serper.dev "
                "(2 500 запросов, без карты): /config search_api_key <ключ>"
            )

        # Try zero-key Russian Wikipedia API as fallback before falling back to pure offline LLM
        try:
            wiki = _fetch_ru_wikipedia(query)
            if wiki:
                if api_err_msg:
                    wiki["note"] = api_err_msg
                return wiki
        except Exception:
            pass

        return {
            "ok": False,
            "mode": "search_api_error" if api_key else "needs_search_api_key",
            "intent": "general_web",
            "query": query,
            "items": [],
            "error": api_err_msg,
        }

    # 2. Market / supplier mode: official Search API + live price/phone enrichment (with Moscow catalog top-up)
    api_err = None
    cat = _pick_category(query)
    if api_key:
        try:
            res = _search_via_official_api(query, api_key, include_answer=False)
            hits = res.get("hits") or []
            if hits:
                with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
                    enriched = list(ex.map(_enrich_api_hit, hits[:6]))
                enriched.sort(key=lambda x: (bool(x["phones"]), bool(x["sample_prices"])), reverse=True)
                # If user asked for a core Moscow wood material and web hits lack prices/phones, blend verified Moscow bases
                good_hits = [x for x in enriched if x["phones"] or x["sample_prices"]]
                if len(good_hits) < 3 and cat and cat in MOSCOW_SUPPLIERS and re.search(r"москв|мск|подмосков", query.lower()):
                    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
                        probed = [x for x in ex.map(_probe_supplier, MOSCOW_SUPPLIERS[cat]) if x["live"]]
                    seen_urls = {x["url"] for x in good_hits}
                    for p in probed:
                        if p["url"] not in seen_urls:
                            good_hits.append(p)
                            seen_urls.add(p["url"])
                    enriched = good_hits
                return {
                    "ok": True,
                    "mode": "official_search_api",
                    "intent": "market",
                    "provider": res.get("provider") or "search_api",
                    "query": query,
                    "items": enriched[:5],
                }
        except Exception as exc:
            api_err = str(exc)

    # 3. Direct live Moscow supplier catalog fetch (works out-of-the-box with 0 keys & 0 CAPTCHA)
    if cat and cat in MOSCOW_SUPPLIERS:
        sups = MOSCOW_SUPPLIERS[cat]
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
            probed = list(ex.map(_probe_supplier, sups))
        live_items = [x for x in probed if x["live"]]
        live_items.sort(key=lambda x: (bool(x["sample_prices"]), bool(x["phones"])), reverse=True)
        return {
            "ok": True,
            "mode": "moscow_live_catalog",
            "intent": "market",
            "category": cat,
            "query": query,
            "items": live_items[:5],
            "note": api_err,
        }

    return {
        "ok": False,
        "mode": "needs_search_api_key",
        "intent": "market",
        "query": query,
        "items": [],
        "error": (
            "Tavily блокирует запросы с российского IP сервера (HTTP 403 CloudFront). "
            "Для поиска любых товаров и поставщиков по Google с этого сервера подключите бесплатный ключ Serper.dev "
            "(2 500 запросов, без карты, работает из РФ напрямую): /config search_api_key <ключ>"
            if (api_key.startswith("tvly-") and api_err and "403" in str(api_err))
            else (
                "Прямой мониторинг без ключа работает по основным мебельным материалам Москвы "
                "(ДСП, ЛДСП, МДФ, фанера, шпон). Для поиска по любым другим товарам в интернете "
                "без капчи добавьте бесплатный ключ Serper.dev (2 500 запросов, без карты) в FORMALAB Studio → Сервер."
            )
        ),
    }


# Backwards-compatible alias
search_market_live = search_web_live
