#!/usr/bin/env python3
"""FORMALAB PRO standalone VPS worker (Zero-GitHub + Local AI backend for @formalabbot).

Endpoints:
  GET  /health               - public health check (site, Chrome, LibreOffice, WebP, local LLM/Whisper)
  GET  /api/gallery          - returns live src/data/gallery.json
  POST /api/gallery/publish  - converts Telegram photos to WebP, updates gallery.json +
                               imageDimensions.ts, rebuilds Vite site, publishes to /var/www,
                               and notifies owner in Telegram
  POST /api/kp/generate      - builds PDF + XLSX (LibreOffice cached) + DOCX + TXT from
                               kp_data.json, validates cross-doc consistency & anti-ai-slop,
                               and sends all 4 files directly to Telegram chat
  POST /api/ai/gallery-copy  - runs local Qwen3.5-2B Vision on photo + notes, notifies chat with Apply button
  POST /api/ai/parse-tz      - extracts PDF/XLSX/DOCX/photo/text TZ via local Qwen3.5-2B, notifies chat
  POST /api/ai/transcribe    - transcribes Telegram voice via local whisper.cpp (Russian)
  GET  /api/ai/job/<job_id>  - fetches saved JSON result of an async AI job for tgcloud / Mini App
"""
from __future__ import annotations

import hmac
import html
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from local_ai import (
    ai_capabilities,
    chat_local,
    generate_gallery_copy_local,
    parse_tz_local,
    transcribe_voice_local,
)
from web_search import browser_capabilities, classify_web_query, search_web_live

HOST = os.environ.get("WORKER_HOST", "127.0.0.1")
PORT = int(os.environ.get("WORKER_PORT", "8787"))
WORKER_SECRET = os.environ.get("WORKER_SECRET", "").strip()
BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
SITE_REPO_DIR = Path(os.environ.get("SITE_REPO_DIR", "/opt/formalab-site"))
WEB_ROOT_DIR = Path(os.environ.get("WEB_ROOT_DIR", "/var/www/formalabpro.tech"))
DATA_DIR = Path(os.environ.get("WORKER_DATA_DIR", "/var/lib/formalab-worker"))
SITE_URL = os.environ.get("SITE_URL", "https://formalabpro.tech").rstrip("/")

# Single shared lock for memory-heavy workloads (Chrome/LibreOffice/Vite/llama.cpp/whisper.cpp)
# so 2 GB RAM VPS never runs two heavy engines concurrently.
HEAVY_LOCK = threading.Lock()
JOB_QUEUE_SEM = threading.BoundedSemaphore(6)
_CLEANUP_LOCK = threading.Lock()
_LAST_CLEANUP_TS = 0.0
ARTIFACT_TTL_SEC = int(os.environ.get("WORKER_ARTIFACT_TTL_SEC", str(48 * 3600)))


def cleanup_old_artifacts(max_age_sec: int = ARTIFACT_TTL_SEC) -> None:
    """Remove expired AI job records and generated KP packages to protect disk and client privacy."""
    cutoff = time.time() - max(60, int(max_age_sec))
    ai_dir = DATA_DIR / "ai"
    if ai_dir.is_dir():
        for entry in ai_dir.glob("*.json"):
            try:
                if entry.stat().st_mtime < cutoff:
                    entry.unlink()
            except OSError:
                pass
    kp_dir = DATA_DIR / "kp"
    if kp_dir.is_dir():
        for entry in kp_dir.iterdir():
            try:
                if entry.is_dir() and entry.stat().st_mtime < cutoff:
                    shutil.rmtree(entry, ignore_errors=True)
            except OSError:
                pass


def maybe_cleanup_old_artifacts() -> None:
    global _LAST_CLEANUP_TS
    now = time.time()
    if now - _LAST_CLEANUP_TS < 3600:
        return
    if not _CLEANUP_LOCK.acquire(blocking=False):
        return
    try:
        if time.time() - _LAST_CLEANUP_TS >= 3600:
            _LAST_CLEANUP_TS = time.time()
            cleanup_old_artifacts()
    finally:
        _CLEANUP_LOCK.release()


def _enqueue_job(target, args: tuple[Any, ...]) -> bool:
    maybe_cleanup_old_artifacts()
    if not JOB_QUEUE_SEM.acquire(blocking=False):
        return False

    def _runner() -> None:
        try:
            target(*args)
        finally:
            JOB_QUEUE_SEM.release()

    threading.Thread(target=_runner, daemon=True).start()
    return True


def send_telegram_message(
    chat_id: int | str | None,
    text: str,
    reply_markup: dict[str, Any] | None = None,
) -> None:
    if not BOT_TOKEN or not chat_id:
        return
    payload: dict[str, Any] = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    if reply_markup:
        payload["reply_markup"] = reply_markup
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20):
            pass
    except Exception as exc:
        sys.stderr.write(f"[telegram notify error] {exc}\n")


def find_bin(candidates: list[str]) -> str | None:
    for c in candidates:
        if "/" in c:
            if Path(c).is_file():
                return c
        else:
            found = shutil.which(c)
            if found:
                return found
    return None


def _save_ai_job(job_id: str, data: dict[str, Any]) -> None:
    ai_dir = DATA_DIR / "ai"
    ai_dir.mkdir(parents=True, exist_ok=True)
    (ai_dir / f"{job_id}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def _load_ai_job(job_id: str) -> dict[str, Any] | None:
    if not re.fullmatch(r"[a-zA-Z0-9_-]{4,64}", job_id):
        return None
    p = DATA_DIR / "ai" / f"{job_id}.json"
    if not p.is_file():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def run_gallery_job(job_id: str, payload: dict[str, Any]) -> None:
    chat_id = payload.get("notify_chat_id")
    t0 = time.time()
    with HEAVY_LOCK:
        try:
            with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as tf:
                json.dump(payload, tf, ensure_ascii=False)
                tmp_payload = tf.name
            try:
                env = os.environ.copy()
                if BOT_TOKEN:
                    env["TELEGRAM_BOT_TOKEN"] = BOT_TOKEN

                res_upd = subprocess.run(
                    ["node", str(SITE_REPO_DIR / "scripts" / "gallery-update.mjs"), "--payload", tmp_payload],
                    cwd=str(SITE_REPO_DIR),
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=180,
                )
                if res_upd.returncode != 0:
                    raise RuntimeError(f"gallery-update failed: {(res_upd.stderr or res_upd.stdout)[:400]}")

                res_build = subprocess.run(
                    ["npm", "run", "build"],
                    cwd=str(SITE_REPO_DIR),
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=240,
                )
                if res_build.returncode != 0:
                    raise RuntimeError(f"npm run build failed: {(res_build.stderr or res_build.stdout)[:400]}")

                WEB_ROOT_DIR.mkdir(parents=True, exist_ok=True)
                res_sync = subprocess.run(
                    ["rsync", "-a", "--delete", f"{SITE_REPO_DIR / 'dist'}/", f"{WEB_ROOT_DIR}/"],
                    capture_output=True,
                    text=True,
                    timeout=60,
                )
                if res_sync.returncode != 0:
                    raise RuntimeError(f"rsync failed: {res_sync.stderr[:300]}")
            finally:
                try:
                    os.unlink(tmp_payload)
                except OSError:
                    pass

            elapsed = time.time() - t0
            summary_note = ""
            try:
                upd_json = json.loads(res_upd.stdout)
                if upd_json.get("summary"):
                    summary_note = "\n" + "\n".join(f"• {html.escape(str(s))}" for s in upd_json["summary"][:6])
            except Exception:
                pass

            send_telegram_message(
                chat_id,
                f"<b>Галерея formalabpro.tech обновлена</b> ({elapsed:.1f} сек){summary_note}\n\n"
                f"Проверить на сайте: {SITE_URL}/#gallery",
            )
        except Exception as exc:
            sys.stderr.write(f"[gallery job {job_id} error] {exc}\n")
            send_telegram_message(
                chat_id,
                f"<b>Ошибка публикации галереи</b> (job <code>{job_id}</code>):\n"
                f"<code>{html.escape(str(exc)[:500])}</code>",
            )


def run_kp_job(job_id: str, payload: dict[str, Any]) -> None:
    chat_id = payload.get("notify_chat_id")
    kp_data = payload.get("kp_data") or payload
    t0 = time.time()
    with HEAVY_LOCK:
        try:
            job_dir = DATA_DIR / "kp" / job_id
            job_dir.mkdir(parents=True, exist_ok=True)
            in_json = job_dir / "input.json"
            out_dir = job_dir / "out"
            in_json.write_text(json.dumps(kp_data, ensure_ascii=False, indent=2), encoding="utf-8")

            env = os.environ.copy()
            if BOT_TOKEN:
                env["TELEGRAM_BOT_TOKEN"] = BOT_TOKEN

            cmd = [
                sys.executable,
                str(SITE_REPO_DIR / "bot" / "kp-engine" / "build_kp.py"),
                "--input",
                str(in_json),
                "--out-dir",
                str(out_dir),
                "--strict-validate",
            ]
            if BOT_TOKEN and chat_id:
                cmd.extend(["--send-telegram", "--chat-id", str(chat_id)])

            res = subprocess.run(
                cmd,
                cwd=str(SITE_REPO_DIR),
                env=env,
                capture_output=True,
                text=True,
                timeout=180,
            )
            if res.returncode != 0:
                raise RuntimeError(f"build_kp failed: {(res.stderr or res.stdout)[:500]}")

            elapsed = time.time() - t0
            sys.stdout.write(f"[kp job {job_id}] completed in {elapsed:.1f}s\n")
            sys.stdout.flush()
        except Exception as exc:
            sys.stderr.write(f"[kp job {job_id} error] {exc}\n")
            send_telegram_message(
                chat_id,
                f"<b>Не удалось собрать пакет КП</b> (job <code>{job_id}</code>):\n"
                f"<code>{html.escape(str(exc)[:500])}</code>",
            )


def run_ai_job(job_id: str, kind: str, payload: dict[str, Any]) -> None:
    chat_id = payload.get("notify_chat_id")
    t0 = time.time()
    _save_ai_job(job_id, {"ok": True, "job_id": job_id, "kind": kind, "status": "running", "created_at": int(t0)})
    with HEAVY_LOCK:
        try:
            if kind == "gallery_copy":
                result = generate_gallery_copy_local(payload, BOT_TOKEN, allow_local_paths=False)
            elif kind == "parse_tz":
                result = parse_tz_local(payload, BOT_TOKEN, allow_local_paths=False)
            elif kind == "transcribe":
                result = transcribe_voice_local(payload, BOT_TOKEN, allow_local_paths=False)
            elif kind == "chat":
                text_q = str(payload.get("text") or "")
                search_key = str(payload.get("search_api_key") or "").strip()
                intent = classify_web_query(text_q, has_api_key=bool(search_key))
                if payload.get("force_web") and intent == "none":
                    intent = "general_web"

                if intent != "none":
                    web_res = search_web_live(text_q, search_api_key=search_key, mode=intent)
                    mode = web_res.get("mode")

                    if web_res.get("ok") and mode == "general_web":
                        sources = web_res.get("sources") or []
                        prov_name = str(web_res.get("provider") or "search_api")
                        api_ans = web_res.get("api_answer") or ""
                        if prov_name in ("ЦБ РФ", "Open-Meteo") and api_ans:
                            answer_text = api_ans
                        else:
                            snippets = "\n".join(
                                f"[{i}] {s['title']} ({s['url']}): {s['snippet']}"
                                for i, s in enumerate(sources, start=1)
                            )
                            qa_prompt = (
                                f"Вопрос пользователя: {text_q}\n\n"
                                + (f"Краткая справка поисковика: {api_ans}\n\n" if api_ans else "")
                                + f"Свежие фрагменты найденных страниц:\n{snippets}\n\n"
                                "Ответь по-русски, конкретно и по делу (4-7 предложений или короткий список). "
                                "Опирайся строго на факты и цифры из найденных источников, ничего не выдумывай, без длинных тире и воды."
                            )
                            try:
                                ans_res = chat_local(
                                    {
                                        "text": qa_prompt,
                                        "system_prompt": (
                                            "Ты точный поисковый ассистент. Отвечай строго по-русски на основе переданных "
                                            "свежих результатов веб-поиска. Будь кратким, деловым, без канцелярита и выдумок."
                                        ),
                                        "max_tokens": 460,
                                        "temperature": 0.2,
                                    }
                                )
                                answer_text = ans_res.get("text") or api_ans
                            except Exception:
                                answer_text = api_ans or "Нашёл источники ниже."
                        result = {
                            "ok": True,
                            "web_used": True,
                            "mode": "general_web",
                            "provider": prov_name,
                            "text": answer_text,
                            "sources": sources,
                            "web_note": web_res.get("note") or "",
                            "original": text_q[:1000],
                        }

                    elif web_res.get("ok") and mode == "direct_browser" and web_res.get("items"):
                        pages = web_res["items"]
                        pages_brief = "\n\n".join(
                            f"Страница: {p['name']} ({p['url']})\n"
                            + (f"Цены: {p['price_range']}\n" if p.get("price_range") else "")
                            + (f"Телефоны: {', '.join(p.get('phones') or [])}\n" if p.get("phones") else "")
                            + f"Текст: {(p.get('text_excerpt') or '')[:1800]}"
                            for p in pages
                        )
                        try:
                            sum_res = chat_local(
                                {
                                    "text": (
                                        f"Запрос пользователя: {text_q}\n\n"
                                        f"Содержимое открытой страницы:\n{pages_brief}\n\n"
                                        "Сделай короткую выжимку по делу на русском (3-6 предложений, ключевые факты/цены/контакты, без воды)."
                                    ),
                                    "system_prompt": "Ты точный ассистент, который читает веб-страницы и делает короткую выжимку по-русски.",
                                    "max_tokens": 420,
                                    "temperature": 0.2,
                                }
                            )
                            page_summary = sum_res.get("text") or ""
                        except Exception:
                            page_summary = ""
                        result = {
                            "ok": True,
                            "web_used": True,
                            "mode": "direct_browser",
                            "text": page_summary,
                            "items": pages,
                            "original": text_q[:1000],
                        }

                    elif web_res.get("ok") and web_res.get("items"):
                        facts_brief = "\n".join(
                            f"- {it['name']}: {it['price_range']}, тел: {', '.join(it['phones']) or 'на сайте'} ({it['note']})"
                            for it in web_res["items"]
                        )
                        try:
                            summary_res = chat_local(
                                {
                                    "text": (
                                        f"Запрос владельца мастерской: {text_q}\n"
                                        f"Свежие проверенные данные с сайтов поставщиков прямо сейчас:\n{facts_brief}\n\n"
                                        "Напиши короткий деловой вывод (2 предложения, без повторения списка и без выдумывания цен): "
                                        "какой реальный диапазон цен и на что обратить внимание при звонке."
                                    ),
                                    "max_tokens": 260,
                                    "temperature": 0.2,
                                }
                            )
                            ai_summary = summary_res.get("text") or ""
                        except Exception:
                            ai_summary = ""
                        result = {
                            "ok": True,
                            "web_used": True,
                            "mode": mode,
                            "provider": web_res.get("provider") or "moscow_live_catalog",
                            "summary": ai_summary,
                            "items": web_res["items"],
                            "original": text_q[:1000],
                            "text": ai_summary,
                        }
                    else:
                        llm_res = chat_local(payload)
                        note = web_res.get("error") or ""
                        result = {
                            **llm_res,
                            "web_used": False,
                            "web_note": note,
                        }
                else:
                    result = chat_local(payload)
            else:
                raise ValueError(f"Unknown AI kind: {kind}")

            elapsed = round(time.time() - t0, 1)
            record = {
                "ok": True,
                "job_id": job_id,
                "kind": kind,
                "status": "done",
                "elapsed_sec": elapsed,
                "meta": payload.get("meta") or {},
                "result": result,
            }
            _save_ai_job(job_id, record)
            sys.stdout.write(f"[ai job {job_id} ({kind})] done in {elapsed}s\n")
            sys.stdout.flush()

            if chat_id:
                if kind == "gallery_copy":
                    vision_tag = "по фото + заметке" if result.get("vision_used") else "по заметке"
                    copy_summary = f"{result['title']}. {result['description']}"[:250]
                    text = (
                        f"<b>Локальный AI подготовил карточку кейса</b> ({vision_tag}, {elapsed} сек)\n\n"
                        f"<b>Название:</b> {html.escape(result['title'])}\n"
                        f"<b>Категория:</b> {html.escape(result['category'])}\n"
                        f"<b>Материалы:</b> {html.escape(result['materials'])}\n\n"
                        f"<b>Описание:</b> {html.escape(result['description'])}\n\n"
                        f"<b>Задача:</b> {html.escape(result['task'])}\n"
                        f"<b>Объём:</b> {html.escape(result['scope'])}\n"
                        f"<b>Итог:</b> {html.escape(result['result'])}"
                    )
                    kb = {
                        "inline_keyboard": [
                            [{"text": "Применить к черновику кейса", "callback_data": f"ai:apply:{job_id}", "style": "success"}],
                            [{"text": "Скопировать описание", "copy_text": {"text": copy_summary}}],
                        ]
                    }
                    send_telegram_message(chat_id, text, kb)

                elif kind == "parse_tz":
                    items = result.get("items") or []
                    ral = ", ".join(result.get("ralCodes") or []) or "не найдены"
                    preview = "\n".join(
                        f"• {html.escape(it['name'])}" + (f" ({html.escape(it['dimensions'])})" if it.get("dimensions") else "")
                        for it in items[:8]
                    ) or "Позиции не распознаны — можно добавить вручную."
                    text = (
                        f"<b>Локальный AI разобрал ТЗ</b> ({elapsed} сек)\n\n"
                        f"<b>Объект:</b> {html.escape(result.get('objectName') or 'Без названия')}\n"
                        f"<b>Позиций:</b> {len(items)} · <b>RAL/NCS:</b> {html.escape(ral)}\n\n"
                        f"{preview}"
                    )
                    kb = {
                        "inline_keyboard": [
                            [{"text": "Создать черновик КП из разбора", "callback_data": f"ai:apply:{job_id}", "style": "success"}],
                        ]
                    }
                    send_telegram_message(chat_id, text, kb)

                elif kind == "chat":
                    if result.get("web_used") and result.get("mode") == "general_web":
                        ans_text = result.get("text") or ""
                        sources = result.get("sources") or []
                        prov = str(result.get("provider") or "Tavily").capitalize()
                        src_lines = "\n".join(
                            f"{i}. <a href=\"{html.escape(s['url'], quote=True)}\">{html.escape((s.get('title') or s['url'])[:85])}</a>"
                            for i, s in enumerate(sources[:5], start=1)
                            if s.get("url")
                        )
                        note_line = f"\n\n<i>{html.escape(result['web_note'])}</i>" if result.get("web_note") else ""
                        text = (
                            f"<b>Ответ из интернета</b>\n"
                            f"<i>{html.escape(prov)} + Qwen3.5-2B · {elapsed} сек</i>\n\n"
                            f"{html.escape(ans_text)}"
                            + (f"\n\n<b>Источники:</b>\n{src_lines}" if src_lines else "")
                            + note_line
                        )
                        kb = {
                            "inline_keyboard": [
                                [
                                    {"text": "Скопировать ответ", "copy_text": {"text": ans_text[:250]}},
                                    {"text": "Главное меню", "callback_data": "menu:home"},
                                ],
                            ]
                        }
                        send_telegram_message(chat_id, text, kb)

                    elif result.get("web_used") and result.get("mode") == "direct_browser" and result.get("items"):
                        pages = result["items"]
                        summary_txt = result.get("text") or ""
                        meta_blocks = []
                        for p in pages[:2]:
                            lines = [f"<a href=\"{html.escape(p['url'], quote=True)}\">{html.escape(p['name'])}</a>"]
                            if p.get("price_range"):
                                lines.append(f"Цены: <b>{html.escape(p['price_range'])}</b>")
                            if p.get("phones"):
                                lines.append(f"Тел.: <code>{html.escape(', '.join(p['phones']))}</code>")
                            meta_blocks.append("\n".join(lines))
                        text = (
                            f"<b>Прочитал страницу браузером</b>\n"
                            f"<i>Chrome + Qwen3.5-2B · {elapsed} сек</i>\n\n"
                            + (f"{html.escape(summary_txt)}\n\n" if summary_txt else "")
                            + "\n\n".join(meta_blocks)
                        )
                        kb = {
                            "inline_keyboard": [
                                [
                                    {"text": "Скопировать выжимку", "copy_text": {"text": (summary_txt or pages[0]['url'])[:250]}},
                                    {"text": "Главное меню", "callback_data": "menu:home"},
                                ],
                            ]
                        }
                        send_telegram_message(chat_id, text, kb)

                    elif result.get("web_used") and result.get("items"):
                        cards = []
                        for idx, it in enumerate(result["items"][:5], start=1):
                            tels = ", ".join(it.get("phones") or []) or "см. сайт"
                            cards.append(
                                f"<b>{idx}. {html.escape(it['name'])}</b>\n"
                                f"   Цена: <b>{html.escape(it['price_range'])}</b>\n"
                                f"   Тел.: <code>{html.escape(tels)}</code>\n"
                                f"   {html.escape(it.get('note') or '')}\n"
                                f"   {html.escape(it['url'])}"
                            )
                        summary_line = f"{html.escape(result.get('summary') or '')}\n\n" if result.get("summary") else ""
                        prov = str(result.get("provider") or "Tavily").capitalize()
                        src_tag = f"{prov} + живой парсинг" if result.get("mode") == "official_search_api" else "Живой мониторинг баз Москвы"
                        text = (
                            f"<b>Топ-{len(cards)} вариантов · актуально сейчас</b>\n"
                            f"<i>{html.escape(src_tag)} + Qwen3.5-2B · {elapsed} сек</i>\n\n"
                            f"{summary_line}" + "\n\n".join(cards)
                        )
                        copy_lines = "\n".join(
                            f"{i}. {it['name']} — {it['price_range']} — {', '.join(it.get('phones') or [])}"
                            for i, it in enumerate(result["items"][:5], start=1)
                        )[:250]
                        kb = {
                            "inline_keyboard": [
                                [{"text": "Скопировать контакты", "copy_text": {"text": copy_lines}}],
                                [{"text": "Главное меню", "callback_data": "menu:home"}],
                            ]
                        }
                        send_telegram_message(chat_id, text, kb)
                    else:
                        reply_text = result.get("text") or ""
                        note = f"\n\n<i>{html.escape(result['web_note'])}</i>" if result.get("web_note") else ""
                        text = f"{html.escape(reply_text)}{note}\n\n<i>Локальная Qwen3.5-2B · {elapsed} сек</i>"
                        kb = {
                            "inline_keyboard": [
                                [{"text": "Разобрать мой текст как ТЗ для КП", "callback_data": f"ai:chat_tz:{job_id}", "style": "primary"}],
                                [
                                    {"text": "Скопировать ответ", "copy_text": {"text": reply_text[:250]}},
                                    {"text": "Главное меню", "callback_data": "menu:home"},
                                ],
                            ]
                        }
                        send_telegram_message(chat_id, text, kb)

                elif kind == "transcribe":
                    transcript = result.get("text") or ""
                    if not transcript:
                        send_telegram_message(chat_id, "Голосовое сообщение оказалось пустым или неразборчивым. Попробуйте продиктовать чуть громче.")
                    else:
                        text = (
                            f"<b>Расшифровка голосового (локальный Whisper, {elapsed} сек)</b>\n\n"
                            f"{html.escape(transcript)}"
                        )
                        kb = {
                            "inline_keyboard": [
                                [{"text": "Использовать в текущем шаге", "callback_data": f"ai:apply:{job_id}", "style": "success"}],
                                [
                                    {"text": "Разобрать как ТЗ для КП", "callback_data": f"ai:voice_tz:{job_id}", "style": "primary"},
                                    {"text": "Скопировать текст", "copy_text": {"text": transcript[:250]}},
                                ],
                            ]
                        }
                        send_telegram_message(chat_id, text, kb)

        except Exception as exc:
            sys.stderr.write(f"[ai job {job_id} ({kind}) error] {exc}\n")
            _save_ai_job(job_id, {"ok": False, "job_id": job_id, "kind": kind, "status": "error", "error": str(exc)[:500]})
            if chat_id:
                send_telegram_message(
                    chat_id,
                    f"<b>Ошибка локального AI</b> (<code>{job_id}</code>):\n<code>{html.escape(str(exc)[:400])}</code>",
                )


class Handler(BaseHTTPRequestHandler):
    def setup(self) -> None:
        super().setup()
        self.connection.settimeout(30.0)

    def log_message(self, fmt: str, *args: Any) -> None:
        sys.stdout.write(f"[worker] {self.address_string()} - {fmt % args}\n")
        sys.stdout.flush()

    def _send_json(self, code: int, obj: dict[str, Any]) -> None:
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _is_authorized(self) -> bool:
        if not WORKER_SECRET:
            return False
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return False
        supplied = auth[7:].strip()
        return hmac.compare_digest(supplied, WORKER_SECRET)

    def _check_auth(self) -> bool:
        if not WORKER_SECRET:
            self._send_json(503, {"ok": False, "error": "Worker secret not configured"})
            return False
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            self._send_json(401, {"ok": False, "error": "Unauthorized"})
            return False
        supplied = auth[7:].strip()
        if not hmac.compare_digest(supplied, WORKER_SECRET):
            self._send_json(403, {"ok": False, "error": "Forbidden"})
            return False
        return True

    def _read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > 2 * 1024 * 1024:
            raise ValueError("Invalid body size")
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def do_GET(self) -> None:
        path = self.path.split("?", 1)[0]
        if path == "/health":
            if not self._is_authorized():
                self._send_json(200, {"ok": True, "service": "formalab-worker"})
                return
            gal_path = SITE_REPO_DIR / "src" / "data" / "gallery.json"
            count = 0
            if gal_path.is_file():
                try:
                    count = len(json.loads(gal_path.read_text(encoding="utf-8")))
                except Exception:
                    count = -1
            self._send_json(
                200,
                {
                    "ok": True,
                    "service": "formalab-worker",
                    "site_cases": count,
                    "chrome": bool(find_bin(["google-chrome", "chromium", "chromium-browser", "/usr/bin/chromium"])),
                    "soffice": bool(find_bin(["soffice", "libreoffice"])),
                    "cwebp": bool(find_bin(["cwebp"])),
                    **ai_capabilities(),
                    **browser_capabilities(),
                },
            )
            return

        if path == "/api/gallery":
            if not self._check_auth():
                return
            gal_path = SITE_REPO_DIR / "src" / "data" / "gallery.json"
            if not gal_path.is_file():
                self._send_json(404, {"ok": False, "error": "gallery.json not found"})
                return
            items = json.loads(gal_path.read_text(encoding="utf-8"))
            self._send_json(200, {"ok": True, "items": items})
            return

        if path.startswith("/api/ai/job/"):
            if not self._check_auth():
                return
            job_id = path[len("/api/ai/job/") :].strip("/")
            rec = _load_ai_job(job_id)
            if not rec:
                self._send_json(404, {"ok": False, "error": "AI job not found"})
                return
            self._send_json(200, rec)
            return

        self._send_json(404, {"ok": False, "error": "Not found"})

    def do_POST(self) -> None:
        path = self.path.split("?", 1)[0]
        if path == "/api/bootstrap-claim":
            boot_file = Path("/etc/formalab-worker.bootstrap")
            if not boot_file.is_file() or not WORKER_SECRET:
                self._send_json(404, {"ok": False, "error": "Bootstrap not active"})
                return
            try:
                body = self._read_json()
            except Exception:
                self._send_json(400, {"ok": False, "error": "Bad JSON"})
                return
            expected = boot_file.read_text(encoding="utf-8").strip()
            supplied = str(body.get("code") or "").strip()
            if not expected or not hmac.compare_digest(supplied, expected):
                self._send_json(403, {"ok": False, "error": "Invalid code"})
                return
            try:
                boot_file.unlink()
            except OSError:
                pass
            self._send_json(200, {"ok": True, "worker_token": WORKER_SECRET})
            return

        ai_routes = {
            "/api/ai/gallery-copy": "gallery_copy",
            "/api/ai/parse-tz": "parse_tz",
            "/api/ai/transcribe": "transcribe",
            "/api/ai/chat": "chat",
        }
        if path in ai_routes:
            if not self._check_auth():
                return
            try:
                payload = self._read_json()
            except Exception as exc:
                self._send_json(400, {"ok": False, "error": f"Bad JSON: {exc}"})
                return
            kind = ai_routes[path]
            job_id = f"ai_{kind[:3]}_{int(time.time() * 1000)}"
            if not _enqueue_job(run_ai_job, (job_id, kind, payload)):
                self._send_json(429, {"ok": False, "error": "Worker queue busy"})
                return
            self._send_json(202, {"ok": True, "job_id": job_id, "kind": kind, "queued": True})
            return

        if path not in ("/api/gallery/publish", "/api/kp/generate"):
            self._send_json(404, {"ok": False, "error": "Not found"})
            return
        if not self._check_auth():
            return
        try:
            payload = self._read_json()
        except Exception as exc:
            self._send_json(400, {"ok": False, "error": f"Bad JSON: {exc}"})
            return

        job_id = f"{'gal' if 'gallery' in path else 'kp'}_{int(time.time() * 1000)}"
        target = run_gallery_job if path == "/api/gallery/publish" else run_kp_job
        if not _enqueue_job(target, (job_id, payload)):
            self._send_json(429, {"ok": False, "error": "Worker queue busy"})
            return
        self._send_json(202, {"ok": True, "job_id": job_id, "queued": True})


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    (DATA_DIR / "ai").mkdir(parents=True, exist_ok=True)
    cleanup_old_artifacts()
    srv = ThreadingHTTPServer((HOST, PORT), Handler)

    def _stop(signum: int, _frame: Any) -> None:
        sys.stdout.write(f"[worker] Received signal {signum}, shutting down...\n")
        sys.stdout.flush()
        threading.Thread(target=srv.shutdown, daemon=True).start()

    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)
    sys.stdout.write(f"FORMALAB worker listening on http://{HOST}:{PORT}\n")
    sys.stdout.flush()
    srv.serve_forever()


if __name__ == "__main__":
    main()
