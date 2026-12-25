#!/usr/bin/env python3
"""Local CPU AI engine for FORMALAB PRO VPS worker.

Runs on-demand (0 MB idle RAM) using:
- llama.cpp (Qwen3.5-2B-IQ4_XS + mmproj-F16) for Vision photo descriptions & KP/TZ extraction
- whisper.cpp (ggml-small-q5_1) + ffmpeg for Russian voice note transcription
- PyMuPDF / openpyxl / python-docx for PDF, XLSX, DOCX file extraction
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path
from typing import Any

AI_ROOT = Path(os.environ.get("FORMALAB_AI_DIR", "/opt/formalab-ai"))
LLAMA_DIR = AI_ROOT / "llama"
LLAMA_MTMD_BIN = Path(os.environ.get("LLAMA_MTMD_BIN", str(LLAMA_DIR / "llama-mtmd-cli")))
LLAMA_COMPLETION_BIN = Path(os.environ.get("LLAMA_COMPLETION_BIN", str(LLAMA_DIR / "llama-completion")))
LLAMA_MODEL_PATH = Path(os.environ.get("LLAMA_MODEL_PATH", str(AI_ROOT / "models" / "Qwen3.5-2B-IQ4_XS.gguf")))
LLAMA_MMPROJ_PATH = Path(os.environ.get("LLAMA_MMPROJ_PATH", str(AI_ROOT / "models" / "Qwen3.5-2B-mmproj-F16.gguf")))
WHISPER_BIN = Path(os.environ.get("WHISPER_BIN", str(AI_ROOT / "whisper" / "whisper-cli")))
WHISPER_MODEL_PATH = Path(os.environ.get("WHISPER_MODEL_PATH", str(AI_ROOT / "models" / "ggml-small-q5_1.bin")))
LLAMA_THREADS = int(os.environ.get("LLAMA_THREADS", "2"))

VALID_CATEGORIES = (
    "Private Interior",
    "HoReCa",
    "Hospitality",
    "Retail",
    "Details / Materials",
)
VALID_SEGMENTS = ("private", "horeca", "retail", "office")
VALID_FLAGS = ("miter45", "steel_frame", "led", "ventilation", "radius", "dry_assembly", "moisture_proof")

# Load local anti-ai-slop sanitizer if available in kp-engine
_SANITIZE_FN = None
_SLOP_DIR = Path(__file__).resolve().parent.parent / "kp-engine" / "anti_ai_slop"
if _SLOP_DIR.is_dir():
    sys.path.insert(0, str(_SLOP_DIR))
    try:
        from sanitize import sanitize_text as _sanitize_text  # type: ignore

        _SANITIZE_FN = _sanitize_text
    except Exception:
        _SANITIZE_FN = None


def ai_capabilities() -> dict[str, Any]:
    has_llm = LLAMA_COMPLETION_BIN.is_file() and LLAMA_MODEL_PATH.is_file()
    has_vision = has_llm and LLAMA_MTMD_BIN.is_file() and LLAMA_MMPROJ_PATH.is_file()
    has_whisper = WHISPER_BIN.is_file() and WHISPER_MODEL_PATH.is_file() and bool(shutil.which("ffmpeg"))
    return {
        "local_llm": has_llm,
        "local_vision": has_vision,
        "local_whisper": has_whisper,
        "local_model": LLAMA_MODEL_PATH.stem if LLAMA_MODEL_PATH.is_file() else None,
        "whisper_model": WHISPER_MODEL_PATH.stem if WHISPER_MODEL_PATH.is_file() else None,
    }


def _clean_prose(text: Any, max_len: int = 0) -> str:
    s = str(text or "").strip()
    if not s:
        return ""
    if _SANITIZE_FN is not None:
        try:
            s = _SANITIZE_FN(s)
        except Exception:
            pass
    # Replace em-dash / en-dash with safe punctuation and collapse whitespace
    s = s.replace("\u2014", ", ").replace("\u2013", "-")
    s = re.sub(r"\s{2,}", " ", s).strip()
    s = re.sub(r",\s*,+", ",", s)
    if max_len and len(s) > max_len:
        cut = s[: max_len - 1]
        sp = cut.rfind(" ")
        s = (cut[:sp] if sp > max_len // 2 else cut).rstrip(" ,;:")
    return s


def _trim_material_tags(materials: Any) -> str:
    parts = [_clean_prose(p) for p in str(materials or "").split(",")]
    parts = [p.rstrip(".") for p in parts if p]
    if not parts:
        return "Натуральный шпон, МДФ в матовой эмали, скрытая фурнитура."
    out: list[str] = []
    for idx, p in enumerate(parts):
        if idx < 2 and len(p) > 30:
            p = _clean_prose(p, 30)
        out.append(p)
    return ", ".join(out) + "."


def _extract_json_object(raw: str) -> dict[str, Any] | None:
    text = re.sub(r"<think>[\s\S]*?</think>", "", str(raw or ""), flags=re.IGNORECASE).strip()
    text = text.replace("[end of text]", "").strip()
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", text, flags=re.IGNORECASE)
    candidate = fenced.group(1).strip() if fenced else text
    start = candidate.find("{")
    end = candidate.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    snippet = candidate[start : end + 1]
    try:
        parsed = json.loads(snippet)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        # Attempt gentle cleanup of trailing commas
        fixed = re.sub(r",\s*([}\]])", r"\1", snippet)
        try:
            parsed = json.loads(fixed)
            return parsed if isinstance(parsed, dict) else None
        except Exception:
            return None


def download_telegram_file(bot_token: str, file_id: str, dest_dir: Path, fallback_name: str = "file.bin") -> Path:
    if not bot_token:
        raise RuntimeError("TELEGRAM_BOT_TOKEN not configured")
    req = urllib.request.Request(
        f"https://api.telegram.org/bot{bot_token}/getFile?file_id={urllib.request.quote(file_id)}",
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=20) as r:
        meta = json.loads(r.read().decode("utf-8"))
    if not meta.get("ok") or not meta.get("result", {}).get("file_path"):
        raise RuntimeError(f"Telegram getFile failed: {meta}")
    file_path = meta["result"]["file_path"]
    ext = Path(file_path).suffix or Path(fallback_name).suffix or ".bin"
    out_path = dest_dir / f"tg_input{ext}"
    dl_url = f"https://api.telegram.org/file/bot{bot_token}/{file_path}"
    with urllib.request.urlopen(dl_url, timeout=30) as resp:
        out_path.write_bytes(resp.read())
    return out_path


def _prepare_vision_jpeg(src_path: Path, dest_path: Path, max_side: int = 512) -> Path:
    from PIL import Image

    with Image.open(src_path) as im:
        rgb = im.convert("RGB")
        rgb.thumbnail((max_side, max_side))
        rgb.save(dest_path, "JPEG", quality=85)
    return dest_path


def extract_document_payload(file_path: Path, filename: str, mime_type: str, tmp_dir: Path) -> tuple[str, Path | None]:
    """Extract readable text from PDF/XLSX/DOCX/TXT, or return a 512px JPEG for Vision."""
    ext = (Path(filename or file_path.name).suffix or "").lower()
    mime = (mime_type or "").lower()

    if ext in (".jpg", ".jpeg", ".png", ".webp", ".bmp") or mime.startswith("image/"):
        jpg = _prepare_vision_jpeg(file_path, tmp_dir / "doc_vision.jpg", max_side=512)
        return "", jpg

    if ext == ".pdf" or "pdf" in mime:
        import pymupdf

        doc = pymupdf.open(str(file_path))
        chunks: list[str] = []
        for idx, page in enumerate(doc):
            if idx >= 10:
                break
            t = (page.get_text("text") or "").strip()
            if t:
                chunks.append(f"--- Стр. {idx + 1} ---\n{t}")
        full_text = "\n".join(chunks).strip()
        if len(full_text) >= 80:
            doc.close()
            return full_text[:5000], None
        # Scanned PDF or architectural drawing -> render first page for Vision
        if len(doc) > 0:
            pix = doc[0].get_pixmap(dpi=130)
            raw_png = tmp_dir / "pdf_p1.png"
            pix.save(str(raw_png))
            doc.close()
            jpg = _prepare_vision_jpeg(raw_png, tmp_dir / "pdf_p1.jpg", max_side=512)
            return full_text, jpg
        doc.close()
        return "", None

    if ext in (".xlsx", ".xlsm") or "spreadsheet" in mime:
        import openpyxl

        wb = openpyxl.load_workbook(str(file_path), data_only=True, read_only=True)
        lines: list[str] = []
        for sheet_name in wb.sheetnames[:4]:
            ws = wb[sheet_name]
            lines.append(f"=== Лист: {sheet_name} ===")
            row_count = 0
            for row in ws.iter_rows(values_only=True):
                vals = [str(v).strip() for v in row if v is not None and str(v).strip()]
                if not vals:
                    continue
                lines.append(" | ".join(vals))
                row_count += 1
                if row_count >= 80:
                    break
        wb.close()
        return "\n".join(lines)[:5000], None

    if ext == ".docx" or "wordprocessingml" in mime:
        import docx

        d = docx.Document(str(file_path))
        lines = [p.text.strip() for p in d.paragraphs if p.text and p.text.strip()]
        for tbl in d.tables[:4]:
            for row in tbl.rows[:60]:
                cells = [c.text.strip().replace("\n", " ") for c in row.cells if c.text.strip()]
                if cells:
                    lines.append(" | ".join(cells))
        return "\n".join(lines)[:5000], None

    # Plain text / CSV / JSON fallback
    raw_bytes = file_path.read_bytes()
    for enc in ("utf-8", "cp1251", "latin-1"):
        try:
            return raw_bytes.decode(enc)[:5000], None
        except UnicodeDecodeError:
            continue
    return "", None


def run_local_llm(
    system_prompt: str,
    user_prompt: str,
    image_path: Path | None = None,
    max_tokens: int = 320,
    temperature: float = 0.2,
    timeout: int = 160,
) -> str:
    env = os.environ.copy()
    env["LD_LIBRARY_PATH"] = f"{LLAMA_DIR}:{env.get('LD_LIBRARY_PATH', '')}".rstrip(":")

    if image_path is not None and LLAMA_MTMD_BIN.is_file() and LLAMA_MMPROJ_PATH.is_file():
        cmd = [
            str(LLAMA_MTMD_BIN),
            "-m",
            str(LLAMA_MODEL_PATH),
            "--mmproj",
            str(LLAMA_MMPROJ_PATH),
            "--image",
            str(image_path),
            "--image-max-tokens",
            "256",
            "-t",
            str(LLAMA_THREADS),
            "-c",
            "2048",
            "-n",
            str(max_tokens),
            "--temp",
            str(temperature),
            "-sys",
            system_prompt,
            "-p",
            f"{user_prompt}\n/no_think",
        ]
    else:
        chatml = (
            f"<|im_start|>system\n{system_prompt}<|im_end|>\n"
            f"<|im_start|>user\n{user_prompt}<|im_end|>\n"
            f"<|im_start|>assistant\n<think>\n</think>\n"
        )
        cmd = [
            str(LLAMA_COMPLETION_BIN),
            "-m",
            str(LLAMA_MODEL_PATH),
            "-t",
            str(LLAMA_THREADS),
            "-c",
            "3072",
            "-n",
            str(max_tokens),
            "--temp",
            str(temperature),
            "--no-conversation",
            "--no-display-prompt",
            "-p",
            chatml,
        ]

    res = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=timeout)
    if res.returncode != 0:
        raise RuntimeError(f"llama.cpp failed ({res.returncode}): {(res.stderr or res.stdout)[-400:]}")
    return res.stdout


def extract_ral_codes(text: str) -> list[str]:
    found: list[str] = []
    seen: set[str] = set()
    for m in re.findall(r"RAL\s?\d{4}", text or "", flags=re.IGNORECASE):
        code = re.sub(r"^RAL\s*(\d{4})$", r"RAL \1", m.upper().strip())
        if code not in seen:
            seen.add(code)
            found.append(code)
    for m in re.findall(r"NCS\s?S?\s?\d{4}-[A-Z0-9]{1,5}", text or "", flags=re.IGNORECASE):
        code = re.sub(r"\s+", " ", m.upper().strip())
        if code not in seen:
            seen.add(code)
            found.append(code)
    return found


def generate_gallery_copy_local(
    payload: dict[str, Any],
    bot_token: str,
    allow_local_paths: bool = False,
) -> dict[str, Any]:
    notes = str(payload.get("notes") or "").strip()
    draft_title = str(payload.get("title") or "").strip()
    draft_cat = str(payload.get("category") or "").strip()
    draft_mat = str(payload.get("materials") or "").strip()
    cover_file_id = str(payload.get("cover_file_id") or "").strip()
    local_image = str(payload.get("local_image_path") or "").strip() if allow_local_paths else ""

    with tempfile.TemporaryDirectory(prefix="flp-ai-gal-") as td:
        tmp = Path(td)
        vision_jpg: Path | None = None
        if local_image and Path(local_image).is_file():
            vision_jpg = _prepare_vision_jpeg(Path(local_image), tmp / "cover.jpg", max_side=512)
        elif cover_file_id and bot_token:
            raw_img = download_telegram_file(bot_token, cover_file_id, tmp, "cover.jpg")
            vision_jpg = _prepare_vision_jpeg(raw_img, tmp / "cover.jpg", max_side=512)

        system_prompt = (
            "Ты главный инженер-редактор столярной мастерской FORMALAB PRO (Москва, ул. Златоустовская, 15А). "
            "Пиши строго по делу, по-русски, как столяр и конструктор. "
            "Запрещены длинные тире, вода и штампы (уникальный, шедевр, безупречный). "
            "Категория только одна из: Private Interior, HoReCa, Hospitality, Retail, Details / Materials. "
            "Первые два материала через запятую — короткие, до 28 символов. "
            "Верни ТОЛЬКО JSON без markdown и пояснений."
        )
        hints = [
            f"Черновое название: {draft_title}" if draft_title else "",
            f"Категория: {draft_cat}" if draft_cat else "",
            f"Материалы: {draft_mat}" if draft_mat else "",
            f"Заметка владельца: {notes}" if notes else "",
        ]
        hint_block = "\n".join(h for h in hints if h) or "Опиши изделие по фотографии."
        user_prompt = (
            f"{hint_block}\n\n"
            'Верни строгий JSON: {"title":"","category":"","materials":"","description":"","task":"","scope":"","result":"","alt":""}'
        )

        raw = run_local_llm(system_prompt, user_prompt, image_path=vision_jpg, max_tokens=360, temperature=0.2)
        parsed = _extract_json_object(raw) or {}

    category = parsed.get("category") if parsed.get("category") in VALID_CATEGORIES else (
        draft_cat if draft_cat in VALID_CATEGORIES else "Private Interior"
    )
    title = _clean_prose(parsed.get("title") or draft_title or "Индивидуальная мебель на заказ", 60)
    materials = _trim_material_tags(parsed.get("materials") or draft_mat or "Натуральный шпон, МДФ в матовой эмали")
    description = _clean_prose(
        parsed.get("description")
        or f"{title}: индивидуальная столярная застройка по рабочим чертежам с ЧПУ-допуском 0.5 мм и контрольной сборкой в цеху.",
        320,
    )
    raw_task = _clean_prose(parsed.get("task") or "", 220)
    task = raw_task if len(raw_task) >= 32 else _clean_prose(
        f'Изготовить "{title}" по рабочим чертежам с точным соблюдением зазоров 1-1.5 мм и чистой стыковкой отделки.',
        220,
    )
    raw_scope = _clean_prose(parsed.get("scope") or "", 240)
    scope = raw_scope if len(raw_scope) >= 36 else _clean_prose(
        "Рабочие чертежи КД, живые выкрасы, ЧПУ-раскрой, столярная сборка, отделка, сухая контрольная сборка и чистый монтаж.",
        240,
    )
    raw_result = _clean_prose(parsed.get("result") or "", 220)
    result = raw_result if len(raw_result) >= 32 else _clean_prose(
        "Изделие смонтировано в проектную плоскость без видимого крепежа и передано заказчику с паспортом ухода.",
        220,
    )
    alt = _clean_prose(parsed.get("alt") or f"{title}, {materials.rstrip('.')}", 160)

    return {
        "title": title,
        "category": category,
        "materials": materials,
        "description": description,
        "task": task,
        "scope": scope,
        "result": result,
        "alt": alt,
        "vision_used": vision_jpg is not None,
        "source": "local_ai",
        "model": LLAMA_MODEL_PATH.stem,
    }


def parse_tz_local(
    payload: dict[str, Any],
    bot_token: str,
    allow_local_paths: bool = False,
) -> dict[str, Any]:
    inline_text = str(payload.get("text") or "").strip()
    file_id = str(payload.get("file_id") or "").strip()
    local_file = str(payload.get("local_file_path") or "").strip() if allow_local_paths else ""
    filename = str(payload.get("filename") or "").strip()
    mime_type = str(payload.get("mime_type") or "").strip()

    with tempfile.TemporaryDirectory(prefix="flp-ai-tz-") as td:
        tmp = Path(td)
        extracted_text = ""
        vision_jpg: Path | None = None

        src_file: Path | None = None
        if local_file and Path(local_file).is_file():
            src_file = Path(local_file)
        elif file_id and bot_token:
            src_file = download_telegram_file(bot_token, file_id, tmp, filename or "tz.bin")

        if src_file is not None:
            extracted_text, vision_jpg = extract_document_payload(src_file, filename or src_file.name, mime_type, tmp)

        combined_text = "\n\n".join(x for x in (inline_text, extracted_text) if x).strip()
        ral_hits = extract_ral_codes(combined_text)

        system_prompt = (
            "Ты конструктор-сметчик столярной мастерской FORMALAB PRO. "
            "Извлеки из входящего ТЗ позиции заказной мебели, габариты, материалы, коды RAL/NCS и замечания. "
            "segment только: private, horeca, retail, office. "
            "flags только из: miter45, steel_frame, led, ventilation, radius, dry_assembly, moisture_proof. "
            "Верни ТОЛЬКО строгий JSON без пояснений."
        )
        user_prompt = (
            f"Файл: {filename or 'сообщение'}\n"
            f"{('Текст ТЗ:\n' + combined_text[:4500]) if combined_text else 'Разбери позиции мебели и размеры на изображении.'}\n\n"
            'Верни JSON: {"clientName":"","objectName":"","address":"","segment":"private","ralCodes":[],'
            '"auditNotes":[""],"items":[{"name":"","zone":"","dimensions":"","unit":"шт.","qty":1,"materials":"","flags":[]}]}'
        )

        raw = run_local_llm(system_prompt, user_prompt, image_path=vision_jpg, max_tokens=560, temperature=0.1)
        parsed = _extract_json_object(raw) or {}

    seg = parsed.get("segment") if parsed.get("segment") in VALID_SEGMENTS else (
        "horeca" if re.search(r"кофе|ресторан|бар|отел|кафе|horeca", combined_text, re.I)
        else "retail" if re.search(r"бутик|тц|магазин|витрин|retail", combined_text, re.I)
        else "office" if re.search(r"офис|клиник|ресепшн", combined_text, re.I)
        else "private"
    )

    raw_items = parsed.get("items") if isinstance(parsed.get("items"), list) else []
    clean_items: list[dict[str, Any]] = []
    for it in raw_items[:20]:
        if not isinstance(it, dict):
            continue
        name = _clean_prose(it.get("name") or "", 80)
        if not name:
            continue
        try:
            qty = float(it.get("qty") or 1)
            if qty <= 0:
                qty = 1
            qty = int(qty) if qty.is_integer() else round(qty, 2)
        except Exception:
            qty = 1
        flags = [f for f in (it.get("flags") or []) if f in VALID_FLAGS]
        clean_items.append(
            {
                "name": name,
                "zone": _clean_prose(it.get("zone") or "Основная зона", 48),
                "dimensions": _clean_prose(it.get("dimensions") or "", 48),
                "unit": _clean_prose(it.get("unit") or "шт.", 12),
                "qty": qty,
                "materials": _clean_prose(it.get("materials") or "", 140),
                "flags": flags,
            }
        )

    all_ral = list(dict.fromkeys([*(parsed.get("ralCodes") or []), *ral_hits]))
    audit_notes = [_clean_prose(n, 180) for n in (parsed.get("auditNotes") or []) if _clean_prose(n)]
    if not audit_notes:
        audit_notes = ["Разбор выполнен локальной моделью FORMALAB на VPS. Проверьте размеры и ставки перед сборкой."]

    return {
        "ok": True,
        "source": "local_ai",
        "model": LLAMA_MODEL_PATH.stem,
        "vision_used": vision_jpg is not None,
        "clientName": _clean_prose(parsed.get("clientName") or "", 80),
        "objectName": _clean_prose(parsed.get("objectName") or filename or "Объект по ТЗ", 90),
        "address": _clean_prose(parsed.get("address") or "", 120),
        "segment": seg,
        "ralCodes": all_ral[:12],
        "auditNotes": audit_notes[:6],
        "items": clean_items,
    }


def transcribe_voice_local(
    payload: dict[str, Any],
    bot_token: str,
    allow_local_paths: bool = False,
) -> dict[str, Any]:
    file_id = str(payload.get("file_id") or "").strip()
    local_audio = str(payload.get("local_audio_path") or "").strip() if allow_local_paths else ""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg or not WHISPER_BIN.is_file() or not WHISPER_MODEL_PATH.is_file():
        raise RuntimeError("Local Whisper stack not installed on VPS")

    with tempfile.TemporaryDirectory(prefix="flp-ai-stt-") as td:
        tmp = Path(td)
        if local_audio and Path(local_audio).is_file():
            src_audio = Path(local_audio)
        elif file_id and bot_token:
            src_audio = download_telegram_file(bot_token, file_id, tmp, "voice.ogg")
        else:
            raise RuntimeError("Missing file_id or local_audio_path")

        wav_path = tmp / "voice_16k.wav"
        res_ff = subprocess.run(
            [ffmpeg, "-y", "-i", str(src_audio), "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", str(wav_path)],
            capture_output=True,
            text=True,
            timeout=30,
        )
        if res_ff.returncode != 0 or not wav_path.is_file():
            raise RuntimeError(f"ffmpeg decode failed: {res_ff.stderr[-300:]}")

        res_wh = subprocess.run(
            [
                str(WHISPER_BIN),
                "-m",
                str(WHISPER_MODEL_PATH),
                "-l",
                "ru",
                "-t",
                str(LLAMA_THREADS),
                "--no-timestamps",
                "--no-speech-thold",
                "0.6",
                "-f",
                str(wav_path),
            ],
            capture_output=True,
            text=True,
            timeout=120,
        )
        if res_wh.returncode != 0:
            raise RuntimeError(f"whisper-cli failed: {res_wh.stderr[-300:]}")

        text = " ".join(line.strip() for line in res_wh.stdout.splitlines() if line.strip())
        # Filter common Whisper silence hallucination boilerplate in Russian
        if re.fullmatch(r"(?:Редактор субтитров|Субтитры сделал|Продолжение следует|Спасибо за просмотр)[\s\S]{0,120}", text, re.I):
            text = ""
        text = _clean_prose(text)

    return {
        "ok": True,
        "text": text,
        "source": "local_whisper",
        "model": WHISPER_MODEL_PATH.stem,
    }


def chat_local(payload: dict[str, Any]) -> dict[str, Any]:
    message = str(payload.get("text") or "").strip()
    if not message:
        raise RuntimeError("Empty chat message")
    system_prompt = str(payload.get("system_prompt") or "").strip() or (
        "Ты инженер-ассистент столярной мастерской FORMALAB PRO (Москва, ул. Златоустовская, 15А). "
        "Помогаешь владельцу составлять описания мебели для портфолио, прикидывать состав КП, "
        "формулировать ответы заказчикам и проверять материалы/узлы (шпон, массив, МДФ в эмали RAL/NCS, "
        "кварц, металл, запил 45, Blum/Hettich). "
        "Отвечай по-русски, кратко, конкретно, без воды, штампов и длинных тире."
    )
    max_tokens = int(payload.get("max_tokens") or 420)
    temperature = float(payload.get("temperature") if payload.get("temperature") is not None else 0.35)
    raw = run_local_llm(system_prompt, message[:4500], image_path=None, max_tokens=max_tokens, temperature=temperature)
    cleaned = re.sub(r"<think>[\s\S]*?</think>", "", str(raw or ""), flags=re.IGNORECASE)
    cleaned = cleaned.replace("[end of text]", "").strip()
    cleaned = _clean_prose(cleaned, 3500)
    return {
        "ok": True,
        "text": cleaned or "Не удалось сформировать ответ. Уточните запрос.",
        "original": message[:1000],
        "source": "local_ai",
        "model": LLAMA_MODEL_PATH.stem,
    }
