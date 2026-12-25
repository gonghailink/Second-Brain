#!/usr/bin/env python3
"""hot 自动刷新规矩 v1 (2026-12-25 S5, James令: Skill施工完应用起来)

规矩:
- 交付即记账: deliver = append log(实物指针+hash) -> 重生 hot -> verify 哈希链,
  三步一把 flock 锁内完成, 任一步失败非零退出, 不许只交付不记账/只记账不刷 hot。
- hot 过期判定 (check): 任一命中即 stale (exit 2), 全过才 fresh (exit 0):
  1) hot 缺失或生成时点行不可解析;
  2) hot 记的 log行数 != log.jsonl 实际行数 (有交付没刷 hot);
  3) hot 生成时点 < log 尾行 ts (hot 比最后交付旧);
  4) hot 年龄 > --max-age 秒 (默认 900, 醒来/交活前超龄先刷)。
  hot 与账冲突以账为准: refresh 只重生 hot, 永不改 log/正本。
- refresh: check stale 才重生 (progress_sync.py hot), fresh 不动 (不刷件数);
  --force 强刷。重生后复检, 仍 stale 非零退出点名。
- 三层不破: hot derived 只放指针可删可重建; 本脚本不推仓, 推仓仍主席裁后
  progress_sync push-plan 闸。

用法:
  hot_auto.py check   [--max-age 900] [--now ISO] [--hot P] [--log P]
  hot_auto.py refresh [--max-age 900] [--force]
  hot_auto.py deliver --slot S5 --actor liudi --event 交付 --artifact P --note "..."
"""
import argparse, fcntl, json, os, re, subprocess, sys
from datetime import datetime, timezone, timedelta

WIKI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOT = os.path.join(WIKI, "hot.md")
LOG = os.path.join(WIKI, "log.jsonl")
SYNC = os.path.join(WIKI, "scripts", "progress_sync.py")
LOCK = os.path.join(WIKI, ".hot-auto.lock")
CST = timezone(timedelta(hours=8))
GEN_RE = re.compile(r"生成:\s*([0-9T:+\-]+);\s*log行数:\s*(\d+)")


def parse_ts(s):
    return datetime.fromisoformat(s)


def read_log_rows(path):
    if not os.path.exists(path):
        return []
    return [json.loads(l) for l in open(path, encoding="utf-8") if l.strip()]


def check(hot_path, log_path, max_age, now):
    reasons = []
    rows = read_log_rows(log_path)
    gen, hot_rows = None, None
    if not os.path.isfile(hot_path):
        reasons.append("hot缺失")
    else:
        m = GEN_RE.search(open(hot_path, encoding="utf-8").read())
        if not m:
            reasons.append("hot生成时点行不可解析")
        else:
            gen, hot_rows = parse_ts(m.group(1)), int(m.group(2))
    age = None
    if gen is not None:
        age = (now - gen).total_seconds()
        if hot_rows != len(rows):
            reasons.append(f"log行数不符 hot记{hot_rows} 实际{len(rows)}")
        if rows and gen < parse_ts(rows[-1]["ts"]):
            reasons.append(f"hot生成{gen.isoformat()} 早于log尾行{rows[-1]['ts']}")
        if age > max_age:
            reasons.append(f"hot年龄{int(age)}s 超上限{max_age}s")
        if age < -300:
            reasons.append(f"hot生成时点在未来{int(-age)}s(时钟异常)")
    return {"fresh": not reasons, "stale_reasons": reasons,
            "hot_generated": gen.isoformat() if gen else None,
            "hot_age_seconds": int(age) if age is not None else None,
            "hot_log_rows": hot_rows, "log_rows": len(rows),
            "log_tail_seq": rows[-1]["seq"] if rows else None,
            "max_age_seconds": max_age}


def run_sync(*args):
    r = subprocess.run([sys.executable, SYNC, *args],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(f"progress_sync {' '.join(args)} 失败({r.returncode}): "
                         f"{(r.stdout + r.stderr).strip()[:400]}")
    return json.loads(r.stdout.strip().splitlines()[-1])


def locked(fn):
    with open(LOCK, "w") as lf:
        fcntl.flock(lf, fcntl.LOCK_EX)
        return fn()


def cmd_check(a):
    now = parse_ts(a.now) if a.now else datetime.now(CST)
    out = check(a.hot, a.log, a.max_age, now)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["fresh"] else 2


def cmd_refresh(a):
    def go():
        now = datetime.now(CST)
        before = check(HOT, LOG, a.max_age, now)
        if before["fresh"] and not a.force:
            print(json.dumps({"refreshed": False, "reason": "hot fresh 不刷",
                              "check": before}, ensure_ascii=False))
            return 0
        hot = run_sync("hot")
        after = check(HOT, LOG, a.max_age, datetime.now(CST))
        print(json.dumps({"refreshed": True, "before": before, "hot": hot,
                          "after": after}, ensure_ascii=False))
        return 0 if after["fresh"] else 2
    return locked(go)


def cmd_deliver(a):
    def go():
        appended = run_sync("append", "--slot", a.slot, "--actor", a.actor,
                            "--event", a.event, "--artifact", a.artifact,
                            "--status", a.status, "--note", a.note)
        hot = run_sync("hot")
        verify = run_sync("verify")
        after = check(HOT, LOG, a.max_age, datetime.now(CST))
        print(json.dumps({"appended": appended, "hot": hot,
                          "verify": verify, "check": after},
                         ensure_ascii=False))
        return 0 if verify.get("chain_ok") and after["fresh"] else 2
    return locked(go)


def main():
    p = argparse.ArgumentParser(); sub = p.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check")
    c.add_argument("--max-age", type=int, default=900)
    c.add_argument("--now"); c.add_argument("--hot", default=HOT)
    c.add_argument("--log", default=LOG)
    r = sub.add_parser("refresh")
    r.add_argument("--max-age", type=int, default=900)
    r.add_argument("--force", action="store_true")
    d = sub.add_parser("deliver")
    d.add_argument("--slot", required=True); d.add_argument("--actor", required=True)
    d.add_argument("--event", default="交付"); d.add_argument("--artifact", required=True)
    d.add_argument("--status", default="done"); d.add_argument("--note", default="")
    d.add_argument("--max-age", type=int, default=900)
    a = p.parse_args()
    sys.exit({"check": cmd_check, "refresh": cmd_refresh,
              "deliver": cmd_deliver}[a.cmd](a))


if __name__ == "__main__":
    main()
