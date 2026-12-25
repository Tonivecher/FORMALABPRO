#!/usr/bin/env python3
"""Unified CLI entrypoint for building FORMALAB PRO KP packages (PDF + XLSX + DOCX + TXT)."""
from __future__ import annotations

import argparse
import html
import json
import mimetypes
import os
import sys
import urllib.request
from pathlib import Path
from typing import Any

from docx_builder import build_docx
from pdf_builder import build_pdf
from schema import normalize_kp_data, slug_filename
from txt_builder import build_txt
from validator import render_pdf_previews, validate_package
from xlsx_builder import build_xlsx


def _multipart_post(url: str, fields: dict[str, str], file_field: str, file_path: Path) -> dict[str, Any]:
    boundary = "----FormalabProBoundary7MA4YWxkTrZu0gW"
    parts: list[bytes] = []
    for k, v in fields.items():
        parts.append(f"--{boundary}\r\n".encode())
        parts.append(f'Content-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode("utf-8"))
    mime = mimetypes.guess_type(file_path.name)[0] or "application/octet-stream"
    parts.append(f"--{boundary}\r\n".encode())
    parts.append(
        f'Content-Disposition: form-data; name="{file_field}"; filename="{file_path.name}"\r\n'
        f"Content-Type: {mime}\r\n\r\n".encode("utf-8")
    )
    parts.append(file_path.read_bytes())
    parts.append(f"\r\n--{boundary}--\r\n".encode())
    body = b"".join(parts)
    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def send_package_telegram(token: str, chat_id: str, data: dict[str, Any], files: list[Path]) -> None:
    base = f"https://api.telegram.org/bot{token}"
    summary = (
        f"КП {data['kp_number']} ({data['client']['object_name']}): "
        f"{round(data['totals']['with_vat']):,} ₽ с НДС {data['vat_rate']}%, "
        f"{round(data['totals']['without_vat']):,} ₽ без НДС (УСН). "
        f"Срок: {data['terms']['production_term']}."
    ).replace(",", " ")
    safe_copy = summary[:253] + "..." if len(summary) > 256 else summary

    msg_body = json.dumps(
        {
            "chat_id": chat_id,
            "text": f"<b>Пакет КП {html.escape(str(data['kp_number']))} готов</b>\n\n{html.escape(summary)}",
            "parse_mode": "HTML",
            "reply_markup": {
                "inline_keyboard": [
                    [{"text": "Скопировать резюме", "copy_text": {"text": safe_copy}}]
                ]
            },
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        f"{base}/sendMessage",
        data=msg_body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30):
        pass

    for fp in files:
        _multipart_post(
            f"{base}/sendDocument",
            {"chat_id": str(chat_id), "caption": fp.name},
            "document",
            fp,
        )


def build_package(
    input_path: Path,
    out_dir: Path,
    strict_validate: bool = False,
    render_previews: bool = False,
) -> dict[str, Any]:
    raw = json.loads(input_path.read_text(encoding="utf-8"))
    data = normalize_kp_data(raw)

    out_dir.mkdir(parents=True, exist_ok=True)
    obj_slug = slug_filename(data["client"]["object_name"], "Объект")

    kp_json_path = out_dir / "kp_data.json"
    kp_json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    pdf_path = out_dir / f"01_КП_{obj_slug}_FORMALAB_PRO.pdf"
    xlsx_path = out_dir / f"02_Смета_{obj_slug}_FORMALAB_PRO.xlsx"
    docx_path = out_dir / "03_Сопроводительное_письмо_FORMALAB_PRO.docx"
    txt_path = out_dir / "04_Текст_письма_для_отправки.txt"

    build_pdf(data, pdf_path)
    xlsx_info = build_xlsx(data, xlsx_path)
    build_docx(data, docx_path)
    build_txt(data, txt_path)

    report = validate_package(data, pdf_path, xlsx_path, docx_path, txt_path)
    report["formula_cache_recalculated"] = xlsx_info["formula_cache_recalculated"]
    report["files"] = [str(pdf_path), str(xlsx_path), str(docx_path), str(txt_path), str(kp_json_path)]

    if render_previews:
        report["previews"] = render_pdf_previews(pdf_path, out_dir / "previews", dpi=140)

    if strict_validate and not report["ok"]:
        raise RuntimeError(f"KP validation failed: {report['errors']}")

    return {"data": data, "report": report, "files": [pdf_path, xlsx_path, docx_path, txt_path]}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, help="Path to input kp_data.json")
    parser.add_argument("--out-dir", required=True, help="Output directory")
    parser.add_argument("--strict-validate", action="store_true")
    parser.add_argument("--render-previews", action="store_true")
    parser.add_argument("--send-telegram", action="store_true")
    parser.add_argument("--chat-id", default="")
    args = parser.parse_args()

    res = build_package(
        Path(args.input),
        Path(args.out_dir),
        strict_validate=args.strict_validate,
        render_previews=args.render_previews,
    )

    if args.send_telegram:
        token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
        if not token or not args.chat_id:
            raise RuntimeError("TELEGRAM_BOT_TOKEN and --chat-id are required for --send-telegram")
        send_package_telegram(token, args.chat_id, res["data"], res["files"])

    print(json.dumps(res["report"], ensure_ascii=False, indent=2))
    return 0 if res["report"]["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
