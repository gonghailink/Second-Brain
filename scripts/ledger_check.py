#!/usr/bin/env python3
"""CI 三账同窗汇总校验（图纸行:CI，只本地）。

承 THREE-LEDGER-1623-EXEC：账一 queued 巡检 / 账二 concurrency 疗效 /
账三 红步名定位，同窗一次取齐、三账分开判互不顶替。巡检绿 != 疗效
成立 != 红步已定位 != CI 全绿——本件永不判 CI 全绿；声称全绿而无整轮
绿回执（whole_run_green=true 且带 run_id）判不过。缺账判待补不拖另两
账已过项；任一账不过不回滚已推提交（本件只校验、不处置、不联网）。

输入 JSON：{"window": "2026-12-24T16:23+08:00",
  "patrol": {"verdict": "pass|fail|pending", "fetched_at": ISO},
  "concurrency": {"verdict": "疗效成立|未达预期|不过|待补", ...},
  "red_step": {"verdict": "命中|待补", "hit": "T3", ...},
  "claim_ci_green": false, "whole_run_green": false,
  "disposition_trace": false}
账三无「不过」，只有命中/未收敛（待补）；命中须带 hit=T1..T8 恰一行。
三账 fetched_at 若齐，最大时差 >1800s 判不过（不是同窗取数）。
退出 0 三账齐过 / 1 有账不过或待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

LEDGERS = ("patrol", "concurrency", "red_step")
PASS = {"patrol": {"pass", "过"},
        "concurrency": {"疗效成立", "pass", "过"},
        "red_step": {"命中", "hit"}}
FAIL = {"patrol": {"fail", "不过"},
        "concurrency": {"未达预期", "不过", "fail"},
        "red_step": set()}  # 定位账无不过
PENDING = {"patrol": {"pending", "待补"},
           "concurrency": {"待补", "pending"},
           "red_step": {"待补", "pending", "未收敛"}}
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token"}
HIT_RE = re.compile(r"^T[1-8]$")
MAX_SKEW_SECONDS = 1800


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None  # 无时区不猜


def _ledger(name, raw):
    """Return (state, errors); state in pass/fail/pending."""
    if raw is None:
        return "pending", [name + ":missing_ledger"]
    if not isinstance(raw, dict):
        return "fail", [name + ":not_an_object"]
    if CREDENTIAL_FIELDS & set(raw):
        return "fail", [name + ":credential_field_rejected"]
    verdict = str(raw.get("verdict", "")).strip()
    if verdict in PASS[name]:
        state = "pass"
    elif verdict in FAIL[name]:
        state = "fail"
    elif verdict in PENDING[name]:
        state = "pending"
    else:
        return "fail", [name + ":unknown_verdict"]
    errors = []
    if name == "red_step" and state == "pass":
        hit = raw.get("hit")
        if not (isinstance(hit, str) and HIT_RE.match(hit)):
            state, errors = "fail", ["red_step:hit_must_be_one_of_T1_T8"]
    if name == "red_step" and state == "pending" and not raw.get("blocker"):
        errors.append("red_step:pending_without_blocker")
    return state, errors


def check(bundle):
    if not isinstance(bundle, dict):
        return {"verdict": "invalid", "ledgers": {},
                "errors": ["bundle_not_object"], "ci_green": False,
                "price": None}
    if CREDENTIAL_FIELDS & set(bundle):
        return {"verdict": "invalid", "ledgers": {},
                "errors": ["credential_field_rejected"], "ci_green": False,
                "price": None}
    ledgers, errors = {}, []
    for name in LEDGERS:
        state, errs = _ledger(name, bundle.get(name))
        ledgers[name] = state
        errors.extend(errs)
    # 同窗：三账取数时刻齐备时查时差，缺时刻不猜、只登记
    times = [_time((bundle.get(n) or {}).get("fetched_at"))
             if isinstance(bundle.get(n), dict) else None for n in LEDGERS]
    if all(times):
        skew = (max(times) - min(times)).total_seconds()
        if skew > MAX_SKEW_SECONDS:
            errors.append("not_same_window:skew_%ds" % int(skew))
    else:
        errors.append("fetched_at_incomplete")
    # 三账不证 CI 全绿
    if bundle.get("claim_ci_green"):
        green = bundle.get("whole_run_green") is True and bool(
            bundle.get("whole_run_id"))
        if not green:
            errors.append("ci_green_claim_without_whole_run_receipt")
    if bundle.get("disposition_trace"):
        errors.append("disposition_without_chair_order")
    states = list(ledgers.values())
    hard = [e for e in errors if not e.endswith(
        ("missing_ledger", "pending_without_blocker",
         "fetched_at_incomplete"))]
    if "fail" in states or hard:
        verdict = "有账不过"
    elif "pending" in states or errors:
        verdict = "待补"
    else:
        verdict = "三账齐过"
    return {"verdict": verdict, "ledgers": ledgers, "errors": errors,
            "ci_green": False,  # 本件永不判全绿，整轮绿另凭回执
            "window": bundle.get("window"), "price": None}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--fixture", help="三账 bundle JSON（缺省干跑零联网）")
    args = ap.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ledgers": list(LEDGERS), "ci_green": False},
                         ensure_ascii=False))
        return 0
    try:
        bundle = json.loads(Path(args.fixture).read_text(encoding="utf-8"))
    except Exception as exc:
        print("unreadable: %s" % exc, file=sys.stderr)
        return 2
    out = check(bundle)
    print(json.dumps(out, ensure_ascii=False, sort_keys=True))
    return 0 if out["verdict"] == "三账齐过" else 1


if __name__ == "__main__":
    sys.exit(main())
