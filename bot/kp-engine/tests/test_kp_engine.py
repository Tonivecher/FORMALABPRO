"""Unit & end-to-end tests for FORMALAB PRO KP document engine."""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parents[1]
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from build_kp import build_package  # noqa: E402
from openpyxl import load_workbook  # noqa: E402


class TestKpEngine(unittest.TestCase):
    def test_sample_kp_end_to_end(self) -> None:
        sample = ENGINE_DIR / "sample_kp.json"
        with tempfile.TemporaryDirectory(prefix="flp-kp-test-") as tmp:
            res = build_package(
                sample,
                Path(tmp),
                strict_validate=True,
                render_previews=False,
            )
            report = res["report"]
            self.assertTrue(report["ok"], f"Validation errors: {report['errors']}")
            self.assertGreaterEqual(report["formula_count"], 20)
            for label in ("TXT", "DOCX", "PDF"):
                self.assertGreaterEqual(report["slopcheck"][label]["score"], 90)
                self.assertTrue(report["slopcheck"][label]["passed"])

            xlsx = [Path(p) for p in report["files"] if p.endswith(".xlsx")][0]
            wb = load_workbook(xlsx, data_only=False)
            self.assertEqual(len(wb.sheetnames), 4)
            wb.close()

            data = json.loads((Path(tmp) / "kp_data.json").read_text(encoding="utf-8"))
            self.assertEqual(len(data["color_swatches"]), 3)
            self.assertGreater(data["totals"]["with_vat"], data["totals"]["without_vat"])


if __name__ == "__main__":
    unittest.main()
