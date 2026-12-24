import copy, json, tempfile, unittest
from pathlib import Path
import capability_check as cc


def good():
    cells = []
    for i, cid in enumerate(cc.CELLS):
        # 前 10 格各销一题, 其余格本题集无题映射 (不可点)
        qids = [f"Q{i + 1}"] if i < 10 else []
        cells.append({"cell_id": cid, "group": cid[0],
                      "name": f"能力格{cid}",
                      "definition": f"{cid} 格的能力定义文本",
                      "question_ids": qids, "status": "unlit"})
    reg = {"set_id": "junshi-blind-v2",
           "registry_id": "junshi-blind-v2-capability-1",
           "registered_by": "deeprhys-chair",
           "registered_at": "2026-12-24T17:00:00+08:00",
           "frozen": True, "frozen_by": "deeprhys-chair",
           "frozen_at": "2026-12-24T17:30:00+08:00",
           "cells": cells, "eligible_cells": 10, "lit_cells": 0,
           "true_number": "0/31", "supersedes": None}
    reg["cells_hash"] = cc.cells_hash(cells)
    return reg


def rehash(reg):
    reg["cells_hash"] = cc.cells_hash(reg["cells"])
    return reg


class CapabilityCheck(unittest.TestCase):
    def test_no_registry_holds(self):
        r = cc.validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_REGISTERED")
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_good_registry_valid_but_never_lights(self):
        r = cc.validate(good())
        self.assertEqual(r["status"], "VALID_REGISTRY", r["errors"])
        self.assertEqual(r["cells"], 31)
        self.assertEqual(r["eligible_cells"], 10)
        self.assertEqual(r["lit_cells"], 0)
        self.assertEqual(r["true_number"], "0/31")

    def test_universe_exact_31_groups(self):
        g = good(); g["cells"] = g["cells"][:-1]; rehash(g)
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["cells"][0]["cell_id"] = "P8"; rehash(g)
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["cells"][1]["cell_id"] = "P1"; rehash(g)
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["cells"][0]["group"] = "G"; rehash(g)
        self.assertEqual(cc.validate(g)["status"], "INVALID")

    def test_registry_never_lights(self):
        g = good(); g["cells"][0]["status"] = "lit"; rehash(g)
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["lit_cells"] = 3
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["true_number"] = "3/31"
        self.assertEqual(cc.validate(g)["status"], "INVALID")

    def test_names_definitions_real_and_distinct(self):
        g = good(); g["cells"][0]["name"] = "todo"; rehash(g)
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["cells"][1]["name"] = g["cells"][0]["name"]; rehash(g)
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["cells"][0]["definition"] = ""; rehash(g)
        self.assertEqual(cc.validate(g)["status"], "INVALID")

    def test_question_mapping_inside_cells(self):
        # 每题须落格: Q10 无格销判错
        g = good(); g["cells"][9]["question_ids"] = []
        g["eligible_cells"] = 9; rehash(g)
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["cells"][0]["question_ids"] = ["Q11"]; rehash(g)
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["cells"][0]["question_ids"] = ["Q1", "Q1"]; rehash(g)
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["eligible_cells"] = 31  # 声称全格可点, 派生 10
        self.assertEqual(cc.validate(g)["status"], "INVALID")

    def test_freeze_and_chair_only(self):
        g = good(); g["frozen"] = False
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); del g["frozen"]
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["registered_by"] = "junshi-pipeline"
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["frozen_at"] = "2026-12-24T16:00:00+08:00"
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["registered_at"] = "2026-12-24T17:00:00"  # 无时区
        self.assertEqual(cc.validate(g)["status"], "INVALID")

    def test_hash_drift_detected(self):
        g = good(); g["cells"][0]["name"] = "改过的格名"  # 不重算哈希
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["cells_hash"] = "A" * 64
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        # 顺序打乱不算漂移: 规范哈希按宇宙序
        g = good(); g["cells"] = list(reversed(g["cells"]))
        self.assertEqual(cc.validate(g)["status"], "VALID_REGISTRY")

    def test_template_synthetic_price_cred(self):
        g = good(); g["template"] = True
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["synthetic"] = True
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["price"] = 10
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["cells"][0]["api_key"] = "x"; rehash(g)
        r = cc.validate(g)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("api_key" in e for e in r["errors"]))
        self.assertFalse(any(e.endswith(": x") for e in r["errors"]))

    def test_lights_cross_check(self):
        reg = good()
        lights = {"capability_cells": ["P1", "G1"],
                  "capability_hash": reg["cells_hash"],
                  "lit_at": "2026-12-24T20:00:00+08:00"}
        self.assertEqual(cc.validate(reg, lights)["status"],
                         "VALID_REGISTRY")
        # 无题映射格 (X3) 不可凭本题集点亮
        bad = dict(lights, capability_cells=["X3"])
        self.assertEqual(cc.validate(reg, bad)["status"], "INVALID")
        bad = dict(lights, capability_hash="b" * 64)
        self.assertEqual(cc.validate(reg, bad)["status"], "INVALID")
        bad = dict(lights, lit_at="2026-12-24T17:30:00+08:00")
        self.assertEqual(cc.validate(reg, bad)["status"], "INVALID")

    def test_id_and_supersedes(self):
        g = good(); g["registry_id"] = "capability-1"
        self.assertEqual(cc.validate(g)["status"], "INVALID")
        g = good(); g["supersedes"] = g["registry_id"]
        self.assertEqual(cc.validate(g)["status"], "INVALID")

    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "CAPABILITY.json"
            self.assertEqual(cc.main(["--registry", str(p)]), 1)
            p.write_text(json.dumps(good(), ensure_ascii=False))
            self.assertEqual(cc.main(["--registry", str(p)]), 0)
            p.write_text("{bad json")
            self.assertEqual(cc.main(["--registry", str(p)]), 2)


if __name__ == "__main__":
    unittest.main()
