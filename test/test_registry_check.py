#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from registry_check import validate, main

REGISTRY = Path(__file__).resolve().parent.parent / "registry68.json"


def load():
    return json.loads(REGISTRY.read_text(encoding="utf-8"))


class RegistryCheckTest(unittest.TestCase):
    def test_real_registry_passes(self):
        errors, warnings = validate(load())
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])

    def test_duplicate_id_fails(self):
        d = load(); d["questions"][1]["id"] = d["questions"][0]["id"]
        self.assertTrue(any("duplicate id" in e or "sequential" in e for e in validate(d)[0]))

    def test_missing_label_fails(self):
        d = load(); d["questions"][0]["source"] = "  "
        self.assertTrue(any(".source" in e for e in validate(d)[0]))

    def test_count_mismatch_fails(self):
        d = load(); d["questions"].pop()
        self.assertTrue(any("target_questions" in e for e in validate(d)[0]))

    def test_inflated_true_number_fails(self):
        d = load(); d["meta"]["true_number"] = "68/68"
        self.assertTrue(any("no inflating" in e for e in validate(d)[0]))

    def test_bad_date_and_status_fail(self):
        d = load(); d["questions"][0]["date"] = "24/12/2026"; d["questions"][0]["status"] = "done"
        errs = validate(d)[0]
        self.assertTrue(any(".date" in e for e in errs))
        self.assertTrue(any(".status" in e for e in errs))

    def test_cli_exit_codes(self):
        self.assertEqual(main([str(REGISTRY)]), 0)
        with tempfile.TemporaryDirectory() as td:
            bad = Path(td) / "bad.json"; bad.write_text("{nope", encoding="utf-8")
            self.assertEqual(main([str(bad)]), 2)
            d = load(); d["meta"]["filled"] = 1
            wrong = Path(td) / "wrong.json"
            wrong.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
            self.assertEqual(main([str(wrong)]), 1)


if __name__ == "__main__":
    unittest.main()
