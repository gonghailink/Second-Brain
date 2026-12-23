#!/usr/bin/env python3
"""验证：express八族首族目录卡实填包。"""
import json, sys
from copy import deepcopy
from pathlib import Path
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from express8_first_family_card_2026_12_23 import build, page, FILL_CELLS
from catalog_card_draft_acceptance_2026_12_23 import validate_card, CELLS

fails = []
def chk(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    if not cond: fails.append(name)

st = build()
n = st["counts"]
chk("first-family-eurlex", st["family"] == "欧盟官方EUR-Lex" and n["family_order"] == 1)
chk("pass-7-to-12", n["pass_before"] == 7 and n["pass_after"] == 12)
chk("filled-5-named", sorted(st["filled_cells"]) == sorted(FILL_CELLS))
chk("all-cells-ok", all(st["cells_after"][c] == "ok" for c in CELLS))
chk("missing-before-5", [c for c in CELLS if st["cells_before"][c] != "ok"] == FILL_CELLS)
chk("proposal-status-kept", all(v["status"] == "proposal-awaiting-commander-ruling"
                                for v in st["filled_cells"].values()))
chk("locators-present", all(v["official_locators"] for v in st["filled_cells"].values()))
chk("registration-rejected-no-ruling",
    st["registration"]["decision"] == "reject-awaiting-commander-ruling"
    and st["registered"] is False)
chk("draft-status", st["card_status"] == "draft-only-not-registered"
    and st["card"]["card_status"] == "draft-only-not-registered")
chk("surfaces-4", n["surfaces"] == 4)
chk("exception-flags-9", n["exception_flags"] == 9)
chk("checklist-pending", n["checklist_pending"] == 17)
chk("true-numbers", n["half"] == 47 and n["clear"] == 0
    and str(n["card_ready"]).startswith("0") and st["winner"] is None
    and st["threshold"] == 0.40)
chk("boundaries-false", not any(st[k] for k in
    ("paid", "capture_allowed", "in_lake", "supplied", "executed",
     "accepted", "closed", "sent", "key_applied")) and st["price"] is None
    and st["ruling"] is None)
chk("breaches-empty", st["breaches"] == [])
chk("operator", st["operator"] == "liudi-s2")
chk("page-honest", "未登记" in page(st) and "12/12" in page(st))

# 篡改整拒：改任一实填格须被验收闸抓
tamper = [
    ("attribution-placeholder", "attribution_string", "待填"),
    ("attribution-no-source", "attribution_string", "CC BY 4.0 许可，如有改动已指明"),
    ("route-unknown", "route", "scrape-anything"),
    ("frequency-unknown", "frequency", "hourly"),
    ("version-latest", "version_pin", "latest"),
    ("lock-legs-two", "lock_legs", st["card"]["lock_legs"][:2]),
    ("card-status-registered", "card_status", "registered"),
    ("ruling-seat-unknown", "ruling_seat", "nobody"),
]
for name, cell, val in tamper:
    bad = deepcopy(st["card"]); bad[cell] = val
    chk("tamper-" + name, validate_card(bad)[cell] != "ok")

print(f"\n{25 - len(fails)} pass / {len(fails)} fail")
sys.exit(1 if fails else 0)
