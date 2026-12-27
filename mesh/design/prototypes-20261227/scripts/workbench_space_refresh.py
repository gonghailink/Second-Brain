#!/usr/bin/env python3
"""Two-seat workbench refresh package (local only, 2026-12-27, S3).

Reads repo mesh/workbench/{presence,tasks}-{liudi,deeprhys}.json plus local
heartbeat / presence-renew state, judges presence age, lease (600s),
stale (>180s), maps task-board statuses onto five states
(todo/doing/review/done/blocked), and emits a refresh package JSON.
No deploy, no network, no D1. production_ready is always False.
Missing/unparseable sources fail closed: ok=False, verdicts None,
never claim fresh/alive/paired from absent evidence.
Fresh caliber stays pending commander ruling (renew150 vs fresh330);
both verdicts reported, no self-ruling.
"""
import argparse
import json
import os
import sys
import tempfile
from datetime import datetime, timezone, timedelta

BJ = timezone(timedelta(hours=8))
STALE_AFTER = 180
LEASE = 600
HOME = os.path.expanduser("~")
WIKI = os.path.join(HOME, "workspace/custom-skills/obsidian-wiki-brain/wiki")
REPO_WB = os.path.join(HOME, "workspace/sb434/mesh/workbench")
DEFAULT_OUT = os.path.join(WIKI, "workbench-space-refresh-20261227.json")
FIVE = ["todo", "doing", "review", "done", "blocked"]
STATUS_MAP = {
    "queued": "todo", "pending": "todo", "pending-main-seat": "todo",
    "todo": "todo",
    "running": "doing", "doing": "doing", "in-progress": "doing",
    "done-pending-verify": "review", "review": "review",
    "done": "done",
    "blocked": "blocked",
}


def parse_at(s):
    return datetime.fromisoformat(s).timestamp()


def judge_age(age):
    """Return (stale, within_lease, fresh_renew150, fresh_fresh330)."""
    if age is None:
        return None, None, None, None
    return age > STALE_AFTER, age <= LEASE, age <= 180, age <= 330


def seat_package(wb_dir, seat, now):
    pres_path = os.path.join(wb_dir, f"presence-{seat}.json")
    tasks_path = os.path.join(wb_dir, f"tasks-{seat}.json")
    out = {"seat": seat, "ok": True, "missing": []}
    try:
        pres = json.load(open(pres_path, encoding="utf-8"))
        age = round(now - parse_at(pres["at"]), 1)
        stale, lease, f150, f330 = judge_age(age)
        out["presence"] = {
            "status": pres.get("status"), "currentWork": pres.get("currentWork"),
            "artifactPath": pres.get("artifactPath"), "at": pres["at"],
            "age_s": age, "stale": stale, "within_lease": lease,
            "fresh_renew150": f150, "fresh_fresh330": f330,
            "bytes": os.path.getsize(pres_path),
        }
    except Exception:
        out["ok"] = False
        out["missing"].append("presence")
        out["presence"] = None
    try:
        board = json.load(open(tasks_path, encoding="utf-8"))
        age = round(now - parse_at(board["at"]), 1)
        counts = {k: 0 for k in FIVE}
        unknown = []
        rows = []
        for t in board.get("tasks", []):
            mapped = STATUS_MAP.get(t.get("status"))
            if mapped is None:
                unknown.append(t.get("status"))
                mapped = "blocked"  # fail-closed: unknown never counts as done
            counts[mapped] += 1
            rows.append({"id": t.get("id"), "status": t.get("status"),
                         "state5": mapped, "title": t.get("title")})
        out["tasks"] = {
            "at": board["at"], "age_s": age, "stale": age > STALE_AFTER,
            "total": len(rows), "counts5": counts,
            "unknown_statuses": unknown, "rows": rows,
            "bytes": os.path.getsize(tasks_path),
        }
    except Exception:
        out["ok"] = False
        out["missing"].append("tasks")
        out["tasks"] = None
    return out


def build(wb_dir=REPO_WB, now=None,
          heartbeat=os.path.join(HOME, "hooks/state/heartbeat.json"),
          renew=os.path.join(HOME, "hooks/state/presence-renew-state.json")):
    now = now if now is not None else datetime.now(BJ).timestamp()
    seats = [seat_package(wb_dir, s, now) for s in ("liudi", "deeprhys")]
    local = {}
    try:
        hb = json.load(open(heartbeat, encoding="utf-8"))
        age = round(now - float(hb["ts"]), 1)
        local["heartbeat"] = {"bj": hb.get("bj"), "age_s": age,
                              "stale": age > STALE_AFTER}
    except Exception:
        local["heartbeat"] = None
    try:
        rn = json.load(open(renew, encoding="utf-8"))
        age = round(now - float(rn["last_ok_epoch"]), 1)
        local["presence_renew"] = {
            "last_ok_bj": rn.get("last_ok_bj"), "age_s": age,
            "within_lease": age <= LEASE, "fail_streak": rn.get("fail_streak"),
            "note": rn.get("note")}
    except Exception:
        local["presence_renew"] = None
    pres = [s["presence"] for s in seats]
    if all(pres):
        paired150 = all(p["fresh_renew150"] for p in pres)
        paired330 = all(p["fresh_fresh330"] for p in pres)
        paired_lease = all(p["within_lease"] for p in pres)
    else:
        paired150 = paired330 = paired_lease = None
    totals = {k: sum(s["tasks"]["counts5"][k] for s in seats if s["tasks"])
              for k in FIVE}
    return {
        "schema": "workbench.space.refresh.v1",
        "generated_at": datetime.fromtimestamp(now, BJ).isoformat(),
        "timezone": "Asia/Shanghai",
        "ok": all(s["ok"] for s in seats),
        "production_ready": False,
        "deployed": False,
        "stale_after_seconds": STALE_AFTER,
        "lease_seconds": LEASE,
        "fresh_ruling": "pending_commander_ruling",
        "seats": seats,
        "local_liudi": local,
        "paired_fresh_renew150": paired150,
        "paired_fresh_fresh330": paired330,
        "paired_within_lease": paired_lease,
        "task_totals5": totals,
        "sellable": 0,
    }


def selftest():
    checks = []

    def ck(name, cond):
        checks.append((name, bool(cond)))

    with tempfile.TemporaryDirectory() as d:
        now = parse_at("2026-12-27T09:00:00+08:00")
        json.dump({"seat": "liudi", "status": "working", "currentWork": "x",
                   "artifactPath": "a", "at": "2026-12-27T08:59:00+08:00"},
                  open(os.path.join(d, "presence-liudi.json"), "w"))
        json.dump({"seat": "deeprhys", "status": "working", "currentWork": "y",
                   "artifactPath": "b", "at": "2026-12-27T08:55:30+08:00"},
                  open(os.path.join(d, "presence-deeprhys.json"), "w"))
        json.dump({"seat": "liudi", "at": "2026-12-27T08:59:00+08:00",
                   "tasks": [{"id": "1", "status": "running", "title": "t"},
                             {"id": "2", "status": "weird", "title": "u"}]},
                  open(os.path.join(d, "tasks-liudi.json"), "w"))
        json.dump({"seat": "deeprhys", "at": "2026-12-26T07:00:00+08:00",
                   "tasks": [{"id": "L1", "status": "done-pending-verify", "title": "t"},
                             {"id": "Q1", "status": "queued", "title": "t"},
                             {"id": "B1", "status": "blocked", "title": "t"},
                             {"id": "L2", "status": "done", "title": "t"}]},
                  open(os.path.join(d, "tasks-deeprhys.json"), "w"))
        hb = os.path.join(d, "hb.json")
        rn = os.path.join(d, "rn.json")
        json.dump({"ts": now - 10, "bj": "x"}, open(hb, "w"))
        json.dump({"last_ok_epoch": now - 20, "last_ok_bj": "x",
                   "fail_streak": 0, "note": "n"}, open(rn, "w"))
        p = build(d, now=now, heartbeat=hb, renew=rn)
        ck("ok", p["ok"])
        ck("production_ready_false", p["production_ready"] is False)
        ck("deployed_false", p["deployed"] is False)
        ck("liudi_fresh_both", p["seats"][0]["presence"]["fresh_renew150"]
           and p["seats"][0]["presence"]["fresh_fresh330"])
        ck("deeprhys_age270_split",
           p["seats"][1]["presence"]["fresh_renew150"] is False
           and p["seats"][1]["presence"]["fresh_fresh330"] is True)
        ck("deeprhys_stale_lease_ok", p["seats"][1]["presence"]["stale"]
           and p["seats"][1]["presence"]["within_lease"])
        ck("paired150_false", p["paired_fresh_renew150"] is False)
        ck("paired330_true", p["paired_fresh_fresh330"] is True)
        ck("counts5", p["task_totals5"] == {"todo": 1, "doing": 1,
                                            "review": 1, "done": 1, "blocked": 2})
        ck("unknown_fail_closed_blocked",
           p["seats"][0]["tasks"]["unknown_statuses"] == ["weird"])
        ck("tasks_stale_flag", p["seats"][1]["tasks"]["stale"] is True
           and p["seats"][0]["tasks"]["stale"] is False)
        ck("heartbeat_fresh", p["local_liudi"]["heartbeat"]["stale"] is False)
        ck("renew_lease", p["local_liudi"]["presence_renew"]["within_lease"])
        ck("fresh_pending_no_self_rule",
           p["fresh_ruling"] == "pending_commander_ruling")
        os.remove(os.path.join(d, "presence-deeprhys.json"))
        p2 = build(d, now=now, heartbeat=hb, renew=rn)
        ck("missing_fail_closed", p2["ok"] is False
           and p2["paired_fresh_renew150"] is None
           and p2["seats"][1]["missing"] == ["presence"])
        ck("sellable0", p["sellable"] == 0)
    bad = [n for n, ok in checks if not ok]
    for n, ok in checks:
        print(("PASS " if ok else "FAIL ") + n)
    print(f"selftest {len(checks)-len(bad)}/{len(checks)}")
    return 0 if not bad else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--wb-dir", default=REPO_WB)
    ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    if a.selftest:
        return selftest()
    pkg = build(a.wb_dir)
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(pkg, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(json.dumps({"ok": pkg["ok"], "out": a.out,
                      "bytes": os.path.getsize(a.out),
                      "generated_at": pkg["generated_at"],
                      "paired_fresh_renew150": pkg["paired_fresh_renew150"],
                      "paired_fresh_fresh330": pkg["paired_fresh_fresh330"],
                      "paired_within_lease": pkg["paired_within_lease"],
                      "task_totals5": pkg["task_totals5"],
                      "production_ready": False}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
