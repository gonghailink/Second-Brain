#!/usr/bin/env python3
"""ERP日对账 · 五账JSONL按日核账（本地原型，未部署）
对 batch6/erp-core.py 的 JSONL 账本做日对账：
- 按指定日期(CST)过滤，逐账 count/total
- 异常检出: 重复幂等键 / 无证据 / 未知账 / 坏JSON行 / value非数 / ts不可解析
- 可选 --expect 期望汇总JSON比对，差额逐账列出
判定: 过(无异常且与期望一致) / 不过(有异常或差额) / 待补(账本不存在或当日零行)
用法: erp-reconcile.py <ledger.jsonl> [YYYY-MM-DD] [--expect expect.json]
      erp-reconcile.py --self-test
"""
import json, os, sys, tempfile
from datetime import datetime, timezone, timedelta

LEDGERS = ("seat", "quota", "asset", "precedent", "fund")
CST = timezone(timedelta(hours=8))

def parse_day(ts):
    try:
        dt = datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
    except Exception:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=CST)
    return dt.astimezone(CST).strftime("%Y-%m-%d")

def reconcile(path, day, expect=None):
    report = {"day": day, "path": path, "rows_in_day": 0, "rows_total": 0,
              "ledgers": {k: {"count": 0, "total": 0.0} for k in LEDGERS},
              "anomalies": [], "diffs": []}
    if not os.path.exists(path):
        report["verdict"] = "待补"
        report["anomalies"].append("ledger_missing")
        return report
    seen = {}
    with open(path, encoding="utf-8") as f:
        for lineno, line in enumerate(f, 1):
            if not line.strip():
                continue
            report["rows_total"] += 1
            try:
                r = json.loads(line)
            except Exception:
                report["anomalies"].append(f"bad_json:line{lineno}")
                continue
            key = r.get("idempotency_key")
            if key in seen:
                report["anomalies"].append(f"duplicate_key:{key}:line{lineno}")
            seen[key] = lineno
            d = parse_day(r.get("ts", ""))
            if d is None:
                report["anomalies"].append(f"bad_ts:line{lineno}")
                continue
            if d != day:
                continue
            report["rows_in_day"] += 1
            led = r.get("ledger")
            if led not in LEDGERS:
                report["anomalies"].append(f"unknown_ledger:{led}:line{lineno}")
                continue
            if not r.get("evidence"):
                report["anomalies"].append(f"missing_evidence:line{lineno}")
            try:
                v = float(r.get("value"))
            except Exception:
                report["anomalies"].append(f"bad_value:line{lineno}")
                continue
            report["ledgers"][led]["count"] += 1
            report["ledgers"][led]["total"] += v
    if expect:
        for led in LEDGERS:
            exp = expect.get(led, {"count": 0, "total": 0.0})
            got = report["ledgers"][led]
            if got["count"] != exp.get("count", 0) or abs(got["total"] - float(exp.get("total", 0))) > 1e-9:
                report["diffs"].append(
                    f"{led}: got count={got['count']} total={got['total']} "
                    f"expect count={exp.get('count',0)} total={exp.get('total',0)}")
    if report["rows_in_day"] == 0 and not report["anomalies"]:
        report["verdict"] = "待补"
    elif report["anomalies"] or report["diffs"]:
        report["verdict"] = "不过"
    else:
        report["verdict"] = "过"
    return report

def self_test():
    with tempfile.TemporaryDirectory() as td:
        p = os.path.join(td, "erp.jsonl")
        rows = [
            {"ledger": "seat", "subject": "liudi", "event": "batch", "value": 5, "evidence": "e1", "idempotency_key": "k1", "ts": "2026-12-20T11:00:00+08:00"},
            {"ledger": "quota", "subject": "cmd", "event": "burn", "value": 100.5, "evidence": "e2", "idempotency_key": "k2", "ts": "2026-12-20T23:59:00+08:00"},
            {"ledger": "fund", "subject": "x", "event": "y", "value": 29, "evidence": "e3", "idempotency_key": "k3", "ts": "2026-12-19T12:00:00+08:00"},
            {"ledger": "asset", "subject": "a", "event": "b", "value": 1, "evidence": "e4", "idempotency_key": "k4", "ts": "2026-12-20T16:30:00Z"},
        ]
        with open(p, "w", encoding="utf-8") as f:
            for r in rows:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
        # UTC 16:30 = CST 次日00:30, 不入12-20
        rep = reconcile(p, "2026-12-20")
        assert rep["verdict"] == "过", rep
        assert rep["rows_in_day"] == 2 and rep["ledgers"]["quota"]["total"] == 100.5, rep
        # 期望比对一致
        exp = {"seat": {"count": 1, "total": 5}, "quota": {"count": 1, "total": 100.5}}
        assert reconcile(p, "2026-12-20", exp)["verdict"] == "过"
        # 期望差额
        bad = reconcile(p, "2026-12-20", {"seat": {"count": 2, "total": 5}})
        assert bad["verdict"] == "不过" and bad["diffs"], bad
        # 异常: 重复键+无证据+坏行
        with open(p, "a", encoding="utf-8") as f:
            f.write(json.dumps(dict(rows[0], evidence="")) + "\n")
            f.write("{not json\n")
        rep2 = reconcile(p, "2026-12-20")
        assert rep2["verdict"] == "不过" and len(rep2["anomalies"]) >= 3, rep2
        # 零行日与缺账本待补
        assert reconcile(p, "2026-12-21")["verdict"] in ("待补", "不过")
        assert reconcile(os.path.join(td, "none.jsonl"), "2026-12-20")["verdict"] == "待补"
        print("SELF_TEST PASS verdicts=过/不过/待补 anomalies_detected=" + str(len(rep2["anomalies"])))
    return 0

if __name__ == "__main__":
    if "--self-test" in sys.argv:
        sys.exit(self_test())
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(2)
    day = sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith("--") else datetime.now(CST).strftime("%Y-%m-%d")
    expect = None
    if "--expect" in sys.argv:
        expect = json.load(open(sys.argv[sys.argv.index("--expect") + 1], encoding="utf-8"))
    rep = reconcile(sys.argv[1], day, expect)
    print(json.dumps(rep, ensure_ascii=False, indent=2))
    sys.exit(0 if rep["verdict"] == "过" else 1)
