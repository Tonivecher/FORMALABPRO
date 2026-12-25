"""Security unit tests for FORMALAB PRO Python worker and KP Telegram notifier."""
from __future__ import annotations

import io
import json
import sys
import unittest
from pathlib import Path
from unittest import mock

WORKER_DIR = Path(__file__).resolve().parent
KP_DIR = WORKER_DIR.parent / "kp-engine"
for p in (WORKER_DIR, KP_DIR):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

import build_kp  # noqa: E402
import local_ai  # noqa: E402
import web_search  # noqa: E402


class TestWorkerSecurity(unittest.TestCase):
    def test_validate_public_url_blocks_internal_and_non_http(self) -> None:
        blocked = [
            "http://127.0.0.1:8787/health",
            "http://[::1]/",
            "http://169.254.169.254/latest/meta-data/",
            "http://10.0.0.1/",
            "http://192.168.1.1/",
            "file:///etc/passwd",
            "http://localhost:8080/admin",
            "http://service.internal/",
        ]
        for url in blocked:
            with self.subTest(url=url):
                with self.assertRaises(ValueError):
                    web_search.validate_public_url(url)

    def test_validate_public_url_allows_public_ip(self) -> None:
        with mock.patch("web_search.socket.getaddrinfo") as gai:
            gai.return_value = [(2, 1, 6, "", ("93.184.216.34", 443))]
            self.assertEqual(
                web_search.validate_public_url("https://example.com/catalog"),
                "https://example.com/catalog",
            )

    def test_local_ai_ignores_local_file_path_when_disabled(self) -> None:
        with mock.patch("local_ai.run_local_llm", return_value='{"items":[]}') as llm:
            with mock.patch("local_ai.extract_document_payload") as extract:
                local_ai.parse_tz_local(
                    {"local_file_path": "/etc/passwd", "text": "Шкаф 2000x2800"},
                    bot_token="",
                    allow_local_paths=False,
                )
                extract.assert_not_called()
                llm.assert_called_once()

    def test_send_package_telegram_escapes_html(self) -> None:
        sent_bodies: list[dict] = []

        class FakeResp(io.BytesIO):
            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        def fake_urlopen(req, timeout=30):
            if req.data:
                sent_bodies.append(json.loads(req.data.decode("utf-8")))
            return FakeResp(b'{"ok":true}')

        data = {
            "kp_number": "FL<1>&2",
            "vat_rate": 22,
            "client": {"object_name": "Кафе <Бриз> & Co"},
            "totals": {"with_vat": 100000, "without_vat": 82000},
            "terms": {"production_term": "45 дней & монтаж"},
        }
        with mock.patch("build_kp.urllib.request.urlopen", side_effect=fake_urlopen):
            build_kp.send_package_telegram("dummy", "123", data, [])
        self.assertEqual(len(sent_bodies), 1)
        msg_text = sent_bodies[0]["text"]
        self.assertIn("&lt;Бриз&gt;", msg_text)
        self.assertIn("&amp; Co", msg_text)
        self.assertIn("FL&lt;1&gt;&amp;2", msg_text)


if __name__ == "__main__":
    unittest.main()
