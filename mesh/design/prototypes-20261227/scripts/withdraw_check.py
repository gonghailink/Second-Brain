#!/usr/bin/env python3
"""撤单独购买页八件回读判定闸（本地判定，不查生产、不部署）。

输入证据 JSON：{"items": {"<key>": {"status": "pass|fail", "evidence": "...", "source": "..."}}}
规则：
- 八件逐件判定：pass / fail / pending。缺证据、status 非 pass/fail、
  pass 但 evidence 为空或 source 为空 => pending（假证据不冒充过）。
- fail 必须带 evidence，否则降 pending（无证据的失败也不下结论）。
- withdrawn=true 仅当八件全 pass；任一 fail => withdrawn=false 且点名；
  有 pending => withdrawn=false、state=pending。
- 未知 key 整批拒绝 exit 2；未全过 exit 3；全过 exit 0。
"""
import json
import sys

ITEMS = [
    ("route_absent", "路由不存在（单独购买页路由回读 404/不存在）"),
    ("dns_no_membership_subdomain", "DNS 无会员子域"),
    ("no_redirect", "无重定向到单独购买页/会员地址"),
    ("client_grep_clean", "客户端 grep 干净（无会员地址/单独购买链接）"),
    ("mail_receipt_cockpit_only", "邮件/收据只指向驾驶舱"),
    ("help_share_cockpit_only", "帮助/分享只指向驾驶舱"),
    ("error_no_internal_host", "错误信息不回显内部 host"),
    ("sole_purchase_surface_cockpit", "唯一购买面为驾驶舱"),
]
KEYS = [k for k, _ in ITEMS]


def evaluate(payload):
    if not isinstance(payload, dict):
        raise ValueError("payload must be object")
    items = payload.get("items", payload)
    if not isinstance(items, dict):
        raise ValueError("items must be object")
    unknown = sorted(set(items) - set(KEYS))
    if unknown:
        raise ValueError(f"unknown items: {unknown}")
    results = {}
    for key, label in ITEMS:
        raw = items.get(key)
        if not isinstance(raw, dict):
            results[key] = {"label": label, "verdict": "pending", "reason": "missing_evidence"}
            continue
        status = str(raw.get("status", "")).strip().lower()
        evidence = str(raw.get("evidence", "")).strip()
        source = str(raw.get("source", "")).strip()
        if status not in ("pass", "fail"):
            results[key] = {"label": label, "verdict": "pending", "reason": "status_not_pass_fail"}
        elif not evidence or not source:
            results[key] = {"label": label, "verdict": "pending", "reason": "evidence_or_source_empty"}
        else:
            results[key] = {"label": label, "verdict": status, "evidence": evidence, "source": source}
    counts = {"pass": 0, "fail": 0, "pending": 0}
    for r in results.values():
        counts[r["verdict"]] += 1
    withdrawn = counts["pass"] == len(ITEMS)
    state = "withdrawn" if withdrawn else ("failed" if counts["fail"] else "pending")
    return {
        "withdrawn": withdrawn,
        "state": state,
        "counts": counts,
        "total": len(ITEMS),
        "failed": [k for k in KEYS if results[k]["verdict"] == "fail"],
        "pending": [k for k in KEYS if results[k]["verdict"] == "pending"],
        "items": results,
        "sellable": 0,
        "charging": False,
    }


def _full(status="pass"):
    return {"items": {k: {"status": status, "evidence": f"ev-{k}", "source": "synthetic"} for k in KEYS}}


def selftest():
    checks = []

    def chk(name, cond):
        checks.append((name, bool(cond)))

    r = evaluate(_full())
    chk("synthetic_all_pass_withdrawn", r["withdrawn"] is True and r["counts"]["pass"] == 8)
    p = _full(); del p["items"]["dns_no_membership_subdomain"]
    r = evaluate(p)
    chk("missing_one_pending_not_withdrawn", r["withdrawn"] is False and r["state"] == "pending"
        and r["pending"] == ["dns_no_membership_subdomain"])
    p = _full(); p["items"]["client_grep_clean"] = {"status": "pass", "evidence": "", "source": "x"}
    r = evaluate(p)
    chk("fake_evidence_empty_pending", r["items"]["client_grep_clean"]["verdict"] == "pending"
        and r["withdrawn"] is False)
    p = _full(); p["items"]["route_absent"] = {"status": "pass", "evidence": "404", "source": ""}
    r = evaluate(p)
    chk("no_source_pending", r["items"]["route_absent"]["verdict"] == "pending")
    p = _full(); p["items"]["no_redirect"] = {"status": "fail", "evidence": "302 to /buy", "source": "synthetic"}
    r = evaluate(p)
    chk("one_fail_blocks_and_named", r["withdrawn"] is False and r["state"] == "failed"
        and r["failed"] == ["no_redirect"])
    p = _full(); p["items"]["no_redirect"] = {"status": "fail", "evidence": "", "source": "x"}
    r = evaluate(p)
    chk("fail_without_evidence_pending", r["items"]["no_redirect"]["verdict"] == "pending")
    r = evaluate({"items": {}})
    chk("empty_all_pending", r["counts"]["pending"] == 8 and r["withdrawn"] is False)
    p = _full(); p["items"]["bogus"] = {"status": "pass", "evidence": "e", "source": "s"}
    try:
        evaluate(p); chk("unknown_key_rejected", False)
    except ValueError:
        chk("unknown_key_rejected", True)
    p = _full(); p["items"]["route_absent"]["status"] = "ok"
    r = evaluate(p)
    chk("bad_status_pending", r["items"]["route_absent"]["verdict"] == "pending")
    chk("sellable_zero", evaluate(_full())["sellable"] == 0)
    failed = [n for n, ok in checks if not ok]
    print(f"selftest {'ok' if not failed else 'FAIL'} pass={len(checks)-len(failed)}/{len(checks)}"
          + (f" failed={failed}" if failed else ""))
    return 0 if not failed else 1


def main(argv):
    if "--selftest" in argv:
        return selftest()
    if len(argv) > 1:
        with open(argv[1], encoding="utf-8") as f:
            payload = json.load(f)
    else:
        payload = json.load(sys.stdin)
    try:
        result = evaluate(payload)
    except (ValueError, json.JSONDecodeError) as e:
        print(json.dumps({"error": str(e)}, ensure_ascii=False))
        return 2
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["withdrawn"] else 3


if __name__ == "__main__":
    sys.exit(main(sys.argv))
