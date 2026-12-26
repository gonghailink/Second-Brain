#!/usr/bin/env python3
"""撤离第4步: 驾驶舱选档 -> mock支付 -> 自动开通 闭环测试骨架.

定版: 四系统(大脑/总线/会员/驾驶舱); 支付=会员同一系统(Fork支付衍生);
权限与套餐开关集成在会员系统; 总线拉线过会员、付费后自动开开关;
用户只在驾驶舱购买付费、会员地址不外露、无单独支付页.
本步承第3步切流单开关(judge_source=membership)之后做闭环验收测试:
只用 mock 支付, 不接真通道, checkout 默认关, sellable=0, charging=false.
"""
import argparse
import json
import sys

SYSTEMS = ["brain", "bus", "membership", "cockpit"]
TIERS_CENTS = {"free": 0, "entry": 1500, "medium": 3500, "advanced": 7000}


class Membership:
    """会员系统(=支付系统同一系统): 档位/支付账本/权限判定/套餐开关唯一源头."""

    def __init__(self, sales_stopped=False):
        self.tier = "free"
        self.ledger = []
        self.seen_events = set()
        self.sales_stopped = sales_stopped

    def select_tier(self, tier, surface="cockpit", address_exposed=False):
        if surface != "cockpit":
            return {"ok": False, "reason": "purchase_only_in_cockpit"}
        if address_exposed:
            return {"ok": False, "reason": "membership_address_must_not_be_exposed"}
        if tier not in TIERS_CENTS:
            return {"ok": False, "reason": "unknown_tier"}
        if self.sales_stopped and TIERS_CENTS[tier] > 0:
            return {"ok": False, "reason": "sales_stopped"}
        return {"ok": True, "tier": tier, "price_cents": TIERS_CENTS[tier],
                "price_source": "catalog_config", "mock": True}

    def mock_payment_event(self, event_id, tier, verified=True, mock=True):
        if not mock:
            return {"ok": False, "reason": "real_payment_not_allowed_step4_mock_only"}
        if not verified:
            return {"ok": False, "reason": "unverified_event_tier_unchanged"}
        if event_id in self.seen_events:
            return {"ok": True, "reason": "duplicate_event_idempotent_noop",
                    "ledger_len": len(self.ledger), "tier": self.tier}
        # 先落账, 再衍生等级自动开开关
        self.seen_events.add(event_id)
        self.ledger.append({"event_id": event_id, "tier": tier, "mock": True})
        self.tier = tier
        return {"ok": True, "tier": self.tier, "ledger_len": len(self.ledger),
                "switch_opened": True, "switch_owner": "membership_system"}

    def verdict(self, need_tier):
        order = list(TIERS_CENTS)
        ok = order.index(self.tier) >= order.index(need_tier)
        return {"ok": ok, "judge": "membership_system", "tier": self.tier,
                "reason": "membership_verdict_ok" if ok else "tier_insufficient"}


def bus_can_use(verdict, judge_source="membership"):
    """总线只拉线读会员结论验票, 不自判权限."""
    if judge_source != "membership":
        return {"ok": False, "reason": "step3_cutover_not_done_judge_source_not_membership"}
    if not verdict:
        return {"ok": False, "reason": "membership_verdict_missing_fail_closed"}
    if verdict.get("judge") != "membership_system":
        return {"ok": False, "reason": "bus_must_not_judge_permission"}
    return {"ok": bool(verdict["ok"]), "reason": verdict["reason"],
            "bus_role": "wiring_only", "permission_owner": "membership_system"}


def run_loop(cfg=None):
    cfg = cfg or {}
    if cfg.get("systems", SYSTEMS) != SYSTEMS:
        return {"ok": False, "reason": "four_systems_only"}
    if cfg.get("permission_owner", "membership_system") != "membership_system":
        return {"ok": False, "reason": "permission_must_live_in_membership"}
    if cfg.get("switch_owner", "membership_system") != "membership_system":
        return {"ok": False, "reason": "switch_must_live_in_membership"}
    if cfg.get("sellable", 0) != 0:
        return {"ok": False, "reason": "sellable_must_stay_0_before_legal_gate"}
    if cfg.get("charging", False):
        return {"ok": False, "reason": "charging_requires_helmsman_ruling"}
    m = Membership(sales_stopped=cfg.get("sales_stopped", False))
    steps = []
    sel = m.select_tier(cfg.get("tier", "medium"),
                        surface=cfg.get("surface", "cockpit"),
                        address_exposed=cfg.get("address_exposed", False))
    steps.append({"step": "1_cockpit_select_tier", **sel})
    if not sel["ok"]:
        return {"ok": False, "reason": sel["reason"], "steps": steps}
    before = bus_can_use(m.verdict(sel["tier"]), cfg.get("judge_source", "membership"))
    steps.append({"step": "2_before_mock_pay_bus_reads_verdict", **before})
    if before["ok"] and sel["price_cents"] > 0:
        return {"ok": False, "reason": "opened_before_payment", "steps": steps}
    pay = m.mock_payment_event("mock-evt-1", sel["tier"],
                               verified=cfg.get("verified", True),
                               mock=cfg.get("mock", True))
    steps.append({"step": "3_mock_payment_ledger_first_auto_open", **pay})
    if not pay["ok"]:
        return {"ok": False, "reason": pay["reason"], "steps": steps}
    dup = m.mock_payment_event("mock-evt-1", sel["tier"])
    steps.append({"step": "4_duplicate_mock_event_idempotent", **dup})
    after = bus_can_use(m.verdict(sel["tier"]), cfg.get("judge_source", "membership"))
    steps.append({"step": "5_after_mock_pay_bus_reads_verdict_open", **after})
    return {"ok": bool(after["ok"]), "steps": steps, "tier": m.tier,
            "ledger_len": len(m.ledger)}


def selftest():
    cases = []
    def check(name, cond):
        cases.append((name, bool(cond)))
    r = run_loop()
    check("full_loop_ok", r["ok"] and r["tier"] == "medium" and r["ledger_len"] == 1)
    check("free_tier_loop", run_loop({"tier": "free"})["ok"])
    m = Membership(); s = m.select_tier("free")
    check("free_select_price0", s["ok"] and s["price_cents"] == 0)
    check("standalone_page_rejected", not run_loop({"surface": "standalone_page"})["ok"])
    check("address_exposed_rejected", not run_loop({"address_exposed": True})["ok"])
    check("unknown_tier_rejected", not run_loop({"tier": "vip"})["ok"])
    check("sales_stopped_rejected", not run_loop({"sales_stopped": True})["ok"])
    check("unverified_event_rejected", not run_loop({"verified": False})["ok"])
    check("real_payment_rejected_mock_only", not run_loop({"mock": False})["ok"])
    check("cutover_not_done_rejected", not run_loop({"judge_source": "current"})["ok"])
    check("permission_on_bus_rejected",
          not run_loop({"permission_owner": "bus"})["ok"])
    check("switch_on_bus_rejected", not run_loop({"switch_owner": "bus"})["ok"])
    check("fifth_system_rejected",
          not run_loop({"systems": SYSTEMS + ["payment"]})["ok"])
    check("sellable_early_rejected", not run_loop({"sellable": 1})["ok"])
    check("charging_unruled_rejected", not run_loop({"charging": True})["ok"])
    check("bus_self_judge_rejected",
          not bus_can_use({"ok": True, "judge": "bus", "reason": "x"})["ok"])
    check("no_verdict_fail_closed", not bus_can_use(None)["ok"])
    failed = [n for n, ok in cases if not ok]
    out = {"selftest": "ok" if not failed else "FAIL", "cases": len(cases),
           "passed": len(cases) - len(failed), "failed": failed,
           "loop_steps": len(r["steps"]), "tiers_cents": list(TIERS_CENTS.values()),
           "systems": SYSTEMS, "purchase_surface": "cockpit_only",
           "address_exposed": False, "mock_only": True,
           "permission_owner": "membership_system",
           "switch_owner": "membership_system", "bus_role": "wiring_only",
           "checkout_enabled": False, "sellable": 0, "charging": False}
    print(json.dumps(out, ensure_ascii=False))
    for st in r["steps"]:
        print(json.dumps(st, ensure_ascii=False))
    return 0 if not failed else 1


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()
    sys.exit(selftest() if args.selftest else 0)
