#!/usr/bin/env python3
"""Workbench refresh prototype (local only, 2026-12-27).

Reads local state files (heartbeat / switch-ledger tail / presence renew
cache) and generates a workbench visual JSON snapshot. No D1, no network,
no deploy. production_ready is always False in the prototype.

Fresh caliber has two candidate rulings, switchable by --fresh-mode:
  renew150 : renew interval <=150s, fresh window stays <=180s
  fresh330 : fresh window widened to <=330s (renew stays 300s)
  pending  : default; report both verdicts, verdict stays
             pending_commander_ruling (do not self-rule)
Missing/unparseable source files fail closed: ok=False, fresh=None,
never claim fresh/alive from absent evidence.
"""
import argparse
import json
import os
import sys
import tempfile
import time
from datetime import datetime, timezone, timedelta

BJ = timezone(timedelta(hours=8))
STALE_AFTER = 180
LEASE = 600
HOME = os.path.expanduser("~")
DEFAULTS = {
    "heartbeat": os.path.join(HOME, "hooks/state/heartbeat.json"),
    "ledger": os.path.join(HOME, "hooks/state/switch-ledger.jsonl"),
    "presence": os.path.join(HOME, "hooks/state/presence-renew-state.json"),
}
WIKI = os.path.join(HOME, "workspace/custom-skills/obsidian-wiki-brain/wiki")
DEFAULT_OUT = os.path.join(WIKI, "workbench-visual-proto-20261227.json")


def bj_iso(epoch):
    return datetime.fromtimestamp(epoch, BJ).isoformat()


def read_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def ledger_tail(path, limit=200):
    """Return (rows, bad) from the last `limit` lines; never scan whole file."""
    with open(path, "rb") as f:
        f.seek(0, os.SEEK_END)
        size = f.tell()
        block = min(size, 262144)
        f.seek(size - block)
        text = f.read().decode("utf-8", "replace")
    lines = [ln for ln in text.splitlines() if ln.strip()][-limit:]
    rows, bad = [], 0
    for ln in lines:
        try:
            rows.append(json.loads(ln))
        except ValueError:
            bad += 1
    return rows, bad


def fresh_verdict(age_s, mode):
    """age_s None -> None (fail closed). Returns dict per mode."""
    if age_s is None:
        return {"fresh": None, "threshold_s": None, "mode": mode}
    if mode == "renew150":
        return {"fresh": age_s <= 180, "threshold_s": 180,
                "renew_interval_required_s": 150, "mode": mode}
    if mode == "fresh330":
        return {"fresh": age_s <= 330, "threshold_s": 330, "mode": mode}
    # pending: both, no self-ruling
    return {"fresh": None, "threshold_s": None, "mode": "pending",
            "verdict": "pending_commander_ruling",
            "renew150": fresh_verdict(age_s, "renew150"),
            "fresh330": fresh_verdict(age_s, "fresh330")}


def build(now, paths, mode):
    missing, errors = [], []
    hb = pres = None
    rows, bad = [], 0
    for key in ("heartbeat", "ledger", "presence"):
        if not os.path.isfile(paths[key]):
            missing.append(key)
    if "heartbeat" not in missing:
        try:
            hb = read_json(paths["heartbeat"])
        except (ValueError, OSError) as e:
            errors.append(f"heartbeat:{e}")
    if "presence" not in missing:
        try:
            pres = read_json(paths["presence"])
        except (ValueError, OSError) as e:
            errors.append(f"presence:{e}")
    if "ledger" not in missing:
        try:
            rows, bad = ledger_tail(paths["ledger"])
        except OSError as e:
            errors.append(f"ledger:{e}")

    hb_ts = hb.get("ts") if isinstance(hb, dict) else None
    pres_ts = pres.get("last_ok_epoch") if isinstance(pres, dict) else None
    hb_age = round(now - hb_ts, 1) if isinstance(hb_ts, (int, float)) else None
    pres_age = round(now - pres_ts, 1) if isinstance(pres_ts, (int, float)) else None

    slots = {}
    for r in rows:
        slot = r.get("slot")
        if slot:
            slots[slot] = {"code": r.get("code"), "event": r.get("event"),
                           "status": r.get("status"), "ts": r.get("ts"),
                           "item": r.get("item")}
    in_progress = sorted(s for s, v in slots.items() if v["status"] == "start")

    ok = not missing and not errors and hb_age is not None and pres_age is not None
    return {
        "schema": "workbench.visual.proto.v1",
        "generated_at": bj_iso(now),
        "generated_epoch": round(now, 3),
        "stale_after_seconds": STALE_AFTER,
        "lease_seconds": LEASE,
        "production_ready": False,
        "ok": ok,
        "fail_closed": not ok,
        "missing": missing,
        "errors": errors,
        "fresh_mode": mode,
        "fresh_ruling": "pending_commander_ruling" if mode == "pending" else mode,
        "heartbeat": {"bj": hb.get("bj") if isinstance(hb, dict) else None,
                      "age_s": hb_age,
                      "stale": (hb_age > STALE_AFTER) if hb_age is not None else None,
                      "fresh": fresh_verdict(hb_age, mode)},
        "presence_renew": {
            "last_ok_bj": pres.get("last_ok_bj") if isinstance(pres, dict) else None,
            "fail_streak": pres.get("fail_streak") if isinstance(pres, dict) else None,
            "age_s": pres_age,
            "within_lease": (pres_age <= LEASE) if pres_age is not None else None,
            "fresh": fresh_verdict(pres_age, mode)},
        "ledger_tail": {"rows": len(rows), "bad": bad,
                        "slots": slots, "in_progress_slots": in_progress},
        "sellable": 0,
        "note": "local prototype only; presence/heartbeat do not prove "
                "commander recovery; two-seat same-source not proven",
    }


def selftest():
    now = 1798328400.0
    checks = []

    def check(name, cond):
        checks.append((name, bool(cond)))

    with tempfile.TemporaryDirectory() as d:
        paths = {k: os.path.join(d, k + (".jsonl" if k == "ledger" else ".json"))
                 for k in DEFAULTS}
        with open(paths["heartbeat"], "w") as f:
            json.dump({"ts": now - 30, "bj": bj_iso(now - 30)}, f)
        with open(paths["presence"], "w") as f:
            json.dump({"last_ok_epoch": now - 200,
                       "last_ok_bj": bj_iso(now - 200), "fail_streak": 0}, f)
        with open(paths["ledger"], "w") as f:
            f.write(json.dumps({"slot": "S5", "code": "x", "event": "开工",
                                "status": "start", "ts": bj_iso(now - 10),
                                "item": "样机"}) + "\n")
            f.write("not-json\n")

        snap = build(now, paths, "pending")
        check("ok_true", snap["ok"] is True)
        check("production_ready_false", snap["production_ready"] is False)
        check("stale_after_180", snap["stale_after_seconds"] == 180)
        check("heartbeat_not_stale", snap["heartbeat"]["stale"] is False)
        check("pending_no_self_rule",
              snap["heartbeat"]["fresh"]["fresh"] is None
              and snap["fresh_ruling"] == "pending_commander_ruling")
        # age 200: renew150 not fresh, fresh330 fresh -> modes truly differ
        check("renew150_age200_not_fresh",
              snap["presence_renew"]["fresh"]["renew150"]["fresh"] is False)
        check("fresh330_age200_fresh",
              snap["presence_renew"]["fresh"]["fresh330"]["fresh"] is True)
        check("mode_switch_renew150",
              build(now, paths, "renew150")["presence_renew"]["fresh"]["fresh"] is False)
        check("mode_switch_fresh330",
              build(now, paths, "fresh330")["presence_renew"]["fresh"]["fresh"] is True)
        check("ledger_bad_counted", snap["ledger_tail"]["bad"] == 1)
        check("in_progress_slot", snap["ledger_tail"]["in_progress_slots"] == ["S5"])

        # stale判定: heartbeat 181s old -> stale
        with open(paths["heartbeat"], "w") as f:
            json.dump({"ts": now - 181, "bj": bj_iso(now - 181)}, f)
        check("stale_over_180", build(now, paths, "pending")["heartbeat"]["stale"] is True)
        with open(paths["heartbeat"], "w") as f:
            json.dump({"ts": now - 180, "bj": bj_iso(now - 180)}, f)
        check("not_stale_at_180", build(now, paths, "pending")["heartbeat"]["stale"] is False)

        # missing file -> fail closed, fresh None, never claim alive
        os.remove(paths["presence"])
        snap2 = build(now, paths, "fresh330")
        check("missing_fail_closed", snap2["ok"] is False and snap2["fail_closed"] is True)
        check("missing_listed", snap2["missing"] == ["presence"])
        check("missing_fresh_none", snap2["presence_renew"]["fresh"]["fresh"] is None)
        check("missing_within_lease_none", snap2["presence_renew"]["within_lease"] is None)

    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"selftest {passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--fresh-mode", choices=["pending", "renew150", "fresh330"],
                    default="pending")
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--heartbeat", default=DEFAULTS["heartbeat"])
    ap.add_argument("--ledger", default=DEFAULTS["ledger"])
    ap.add_argument("--presence", default=DEFAULTS["presence"])
    ap.add_argument("--now", type=float, default=None, help="epoch override (tests)")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args(argv)
    if args.selftest:
        return selftest()
    paths = {"heartbeat": args.heartbeat, "ledger": args.ledger,
             "presence": args.presence}
    snap = build(args.now if args.now is not None else time.time(),
                 paths, args.fresh_mode)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(snap, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(json.dumps({"ok": snap["ok"], "out": args.out,
                      "generated_at": snap["generated_at"],
                      "heartbeat_age_s": snap["heartbeat"]["age_s"],
                      "presence_age_s": snap["presence_renew"]["age_s"],
                      "in_progress_slots": snap["ledger_tail"]["in_progress_slots"],
                      "fresh_mode": snap["fresh_mode"],
                      "production_ready": snap["production_ready"]},
                     ensure_ascii=False))
    return 0 if snap["ok"] else 2


if __name__ == "__main__":
    sys.exit(main())
