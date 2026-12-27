#!/usr/bin/env python3
"""撤离第5步: 撤单独购买页八回读检查器 (本地准备, 不碰生产).
判定: 八项全过才 withdraw_ok; 任一缺证据=pending, 不冒充已撤.
sellable=0 charging=false 恒定, 真支付拒绝.
"""
import argparse, json, os, sys, tempfile

CHECKS = [
    "separate_page_absent",      # 单独购买页路由不存在
    "membership_addr_hidden",    # 会员地址零外露
    "purchase_cockpit_only",     # 购买只在驾驶舱内
    "no_external_checkout",      # 无外链 checkout
    "no_price_hardcode",         # 价格不写死读目录
    "sellable_zero",             # sellable=0 停售
    "charging_off",              # charging=false
    "rollback_single_switch",    # 回滚单开关不双写
]

def evaluate(ev: dict) -> dict:
    results = {}
    for k in CHECKS:
        v = ev.get(k)
        results[k] = "pass" if v is True else ("fail" if v is False else "pending")
    passed = sum(1 for v in results.values() if v == "pass")
    return {"checks": results, "passed": passed, "total": len(CHECKS),
            "withdraw_ok": passed == len(CHECKS),
            "sellable": 0, "charging": False,
            "state": "withdrawn" if passed == len(CHECKS) else "pending_readbacks"}

def scan_texts(texts: dict) -> dict:
    """从本地文本证据推导部分检查 (只读)."""
    joined = "\n".join(texts.values())
    return {
        "membership_addr_hidden": "/cockpit/membership" not in joined,
        "no_external_checkout": "checkout" not in joined.lower(),
        "no_price_hardcode": all(p not in joined for p in ("$15", "$35", "$70")),
    }

def selftest() -> int:
    cases = []
    full = {k: True for k in CHECKS}
    cases.append(("full_pass", evaluate(full)["withdraw_ok"] is True))
    cases.append(("empty_pending", evaluate({})["passed"] == 0 and not evaluate({})["withdraw_ok"]))
    part = dict(full); part["separate_page_absent"] = False
    cases.append(("one_fail_blocks", not evaluate(part)["withdraw_ok"]))
    miss = dict(full); del miss["charging_off"]
    cases.append(("missing_pending", evaluate(miss)["checks"]["charging_off"] == "pending"))
    cases.append(("sellable_locked", evaluate(full)["sellable"] == 0 and evaluate(full)["charging"] is False))
    clean = scan_texts({"a": "membership same-origin preview"})
    cases.append(("scan_clean", all(clean.values())))
    dirty = scan_texts({"a": "go /cockpit/membership checkout $15"})
    cases.append(("scan_dirty", not any(dirty.values())))
    cases.append(("eight_checks", len(CHECKS) == 8))
    ok = sum(1 for _, v in cases if v)
    for name, v in cases:
        print(f"{name} {'PASS' if v else 'FAIL'}")
    print(f"{ok}/{len(cases)}")
    return 0 if ok == len(cases) else 1

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--evidence"); a = ap.parse_args()
    if a.selftest: sys.exit(selftest())
    ev = json.load(open(a.evidence)) if a.evidence else {}
    print(json.dumps(evaluate(ev), ensure_ascii=False))
