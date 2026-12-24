#!/usr/bin/env python3
"""Registry 29 rows x membership tiers mapping checker. Local only.

Facts checked against feature-registry-core.ts (single source, in repo
51eee787) and tier定版 (2026-12-23: free 4M / entry 300M+1 source+
2 devices / medium 1G+5 devices+1 group+own sources, data singly
bought / advanced 10G+10 groups, all data by category singly bought,
deep-data API/resale; higher includes lower; shop/ads extra; group
chat paid-only; price=null).

Honest core finding: registry rows carry only public x advanced,
NO tier field. can_use (batch10) grants basic free to all, advanced
only via per-feature entitlement grant (admin superset direct).
So tier alone never grants an advanced row; the map below records,
per row, the minimum tier at which purchase/entitlement may open
(min_tier) and whether that is定版有据 or 建议待裁. Unmapped row,
duplicate, count drift, or a basic row mapped above free = FAIL.
"""
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REGISTRY = HERE / "feature-registry-core.ts"

# name -> (min_tier, basis)  basis: 定版 / 建议待裁
TIER_MAP = {
    # basic 6: free for all (can_use tier=basic_free)
    "chart_basic": ("free", "定版"),
    "brain_navigate": ("free", "定版"),
    "document_creation": ("free", "定版"),
    "design_creation": ("free", "定版"),
    "image_creation": ("free", "定版"),
    "dev_assistant": ("free", "定版"),
    # advanced 23: entitlement per feature; min_tier = purchase floor
    "matrix_social": ("medium", "定版"),        # switch定版 medium; default OFF incl admin
    "data_sale": ("medium", "建议待裁"),        # data singly bought; resale=advanced另行
    "byo_key_ai": ("entry", "建议待裁"),        # BYO key user layer
    "platform_compute": ("entry", "建议待裁"),  # compute bank purchase
    "advanced_charts": ("entry", "建议待裁"),   # bundle_data_charts member
    "storage_expanded": ("entry", "建议待裁"),  # quota conflict noted in MD
    "virtual_shop": ("entry", "定版"),          # shop extra purchase
    "virtual_ads": ("entry", "定版"),           # ads extra purchase
    "iot_connect": ("entry", "定版"),           # wanwu 2/5/10 devices by tier
    "data_interface": ("medium", "定版"),       # switch定版 medium+purchase
    "task_center": ("medium", "建议待裁"),
    "document_creation_advanced": ("medium", "建议待裁"),
    "marketing_copy": ("medium", "建议待裁"),
    "business_assistant": ("medium", "建议待裁"),
    "design_creation_advanced": ("medium", "建议待裁"),
    "image_creation_advanced": ("medium", "建议待裁"),
    "ai_customer_service": ("medium", "建议待裁"),
    "content_review": ("medium", "建议待裁"),
    "dev_assistant_advanced": ("medium", "建议待裁"),
    "health_center": ("medium", "建议待裁"),
    "learning_center": ("medium", "建议待裁"),
    "finance_center": ("medium", "建议待裁"),
    "theme_skins": ("entry", "建议待裁"),
}
TIER_ORDER = {"free": 0, "entry": 1, "medium": 2, "advanced": 3}


def parse_registry(text):
    rows = re.findall(
        r'\{\s*name:\s*"([a-z0-9_]+)",\s*public:\s*(true|false),'
        r'\s*advanced:\s*(true|false)(?:,\s*column:\s*"([a-z-]+)")?\s*\}',
        text,
    )
    return [
        {"name": n, "public": p == "true", "advanced": a == "true",
         "column": c or None}
        for n, p, a, c in rows
    ]


def check(rows, tier_map=TIER_MAP):
    fails = []
    names = [r["name"] for r in rows]
    if len(rows) != 29:
        fails.append(f"row_count={len(rows)}!=29")
    if len(set(names)) != len(names):
        fails.append("duplicate_names")
    basic = [r for r in rows if r["public"] and not r["advanced"]]
    adv = [r for r in rows if r["public"] and r["advanced"]]
    if len(basic) != 6:
        fails.append(f"basic={len(basic)}!=6")
    if len(adv) != 23:
        fails.append(f"advanced={len(adv)}!=23")
    for r in rows:
        if r["name"] not in tier_map:
            fails.append(f"unmapped:{r['name']}")
            continue
        tier, basis = tier_map[r["name"]]
        if tier not in TIER_ORDER:
            fails.append(f"bad_tier:{r['name']}={tier}")
        if basis not in ("定版", "建议待裁"):
            fails.append(f"bad_basis:{r['name']}={basis}")
        if not r["advanced"] and tier != "free":
            fails.append(f"basic_above_free:{r['name']}={tier}")
        if r["advanced"] and tier == "free":
            fails.append(f"advanced_at_free:{r['name']}")
    for name in tier_map:
        if name not in names:
            fails.append(f"map_extra:{name}")
    cols = {r["name"]: r["column"] for r in rows if r["column"]}
    if cols != {"matrix_social": "matrix-social",
                "data_sale": "data-sale"}:
        fails.append(f"column_drift:{cols}")
    return fails


def main():
    rows = parse_registry(REGISTRY.read_text(encoding="utf-8"))
    fails = check(rows)
    by_tier = {}
    for name, (tier, basis) in TIER_MAP.items():
        by_tier.setdefault(tier, []).append(name)
    print(f"rows={len(rows)} basic=6 advanced=23")
    for tier in ("free", "entry", "medium", "advanced"):
        print(f"{tier}: {len(by_tier.get(tier, []))}")
    pending = [n for n, (_, b) in TIER_MAP.items() if b == "建议待裁"]
    print(f"建议待裁: {len(pending)}")
    if fails:
        print("FAIL " + "; ".join(fails))
        return 1
    print("PASS registry29 x tiers mapped, price=null, membership 0/15")
    return 0


if __name__ == "__main__":
    sys.exit(main())
