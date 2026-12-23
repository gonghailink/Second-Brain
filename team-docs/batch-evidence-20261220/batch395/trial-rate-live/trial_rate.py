#!/usr/bin/env python3
"""7-thread trial live rate sampler (2026-12-20 17:51-18:44 CST).

Artifact-first ledger: filesystem mtime proxy over batchNNN dirs.
Token/quota are NOT extrapolated (user ruling 17:42: burn has no fixed
standard, screenshots burn especially much). Fallback ladder per user
17:53: if 7 is too busy, fall back to 6 work threads, never back to 5.
"""
import argparse
import datetime
import json
import os
import sys

CST = datetime.timezone(datetime.timedelta(hours=8))
TRIAL_START = datetime.datetime(2026, 12, 20, 17, 51, tzinfo=CST)
VERDICT_AT = datetime.datetime(2026, 12, 20, 18, 44, tzinfo=CST)
FIRST_CLASS_EXT = {".py", ".html", ".json", ".sh", ".patch"}
ROOT = os.path.expanduser("~/workspace/brain-maintenance")
SLOT_TABLE = os.path.join(ROOT, "batch381/slot-table-reserve/slot-table.json")


def scan_batch_files(root=ROOT):
    """Return [(mtime_epoch, size, path)] for batchNNN dirs, no pycache."""
    out = []
    for dp, dn, fn in os.walk(root):
        rel = os.path.relpath(dp, root)
        top = rel.split(os.sep)[0]
        if rel == ".":
            dn[:] = [d for d in dn if d.startswith("batch") and d[5:].isdigit()]
            continue
        dn[:] = [d for d in dn if d != "__pycache__"]
        for f in fn:
            if f.endswith(".pyc"):
                continue
            p = os.path.join(dp, f)
            try:
                st = os.stat(p)
            except OSError:
                continue
            out.append((st.st_mtime, st.st_size, p))
    return out


def window_stats(files, lo, hi, lines):
    """Stats for [lo, hi) epoch window; lines = work-thread count."""
    sel = [x for x in files if lo <= x[0] < hi]
    minutes = max((hi - lo) / 60.0, 0.0)
    hours = minutes / 60.0
    nbytes = sum(x[1] for x in sel)
    first = [x for x in sel if os.path.splitext(x[2])[1] in FIRST_CLASS_EXT]
    dirs = {os.path.dirname(x[2]) for x in sel}
    ext = {}
    for _, _, p in sel:
        e = os.path.splitext(p)[1] or "(none)"
        ext[e] = ext.get(e, 0) + 1
    def rate(v):
        return round(v / hours, 1) if hours > 0 else None
    return {
        "minutes": round(minutes, 2),
        "lines": lines,
        "files": len(sel),
        "bytes": nbytes,
        "dirs_touched_proxy": len(dirs),
        "first_class_files": len(first),
        "first_class_ratio": round(len(first) / len(sel), 3) if sel else None,
        "ext": dict(sorted(ext.items(), key=lambda kv: -kv[1])),
        "files_per_hour": rate(len(sel)),
        "bytes_per_hour": rate(nbytes),
        "dirs_per_hour": rate(len(dirs)),
        "files_per_hour_per_line": rate(len(sel) / lines) if lines else None,
        "bytes_per_hour_per_line": rate(nbytes / lines) if lines else None,
    }


def compare(trial, baseline):
    def ratio(key):
        a, b = trial.get(key), baseline.get(key)
        if a is None or not b:
            return None
        return round(a / b, 3)
    return {
        "files_per_hour_ratio_7v5": ratio("files_per_hour"),
        "bytes_per_hour_ratio_7v5": ratio("bytes_per_hour"),
        "dirs_per_hour_ratio_7v5": ratio("dirs_per_hour"),
        "per_line_files_ratio": ratio("files_per_hour_per_line"),
        "note": "mtime proxy; layered prototype generations inflate counts, "
                "discount before verdict; small early sample is volatile",
    }


def slot_occupancy(path=SLOT_TABLE):
    try:
        with open(path, encoding="utf-8") as fh:
            table = json.load(fh)
    except (OSError, ValueError):
        return {"occupancy": "待补", "note": "slot table unreadable"}
    slots = table.get("slots", [])
    running = [s["slot"] for s in slots if s.get("state") == "running"]
    empty = [s["slot"] for s in slots if s.get("state") != "running"]
    return {
        "occupancy": f"{len(running)}/{len(slots)}",
        "running": running,
        "empty": empty,
        "table_updated_at": table.get("updated_at"),
        "note": "table may lag live dispatch; empty here is not proof of idle",
    }


def snapshot(now=None, files=None):
    now = now or datetime.datetime.now(CST)
    files = scan_batch_files() if files is None else files
    start, end = TRIAL_START.timestamp(), VERDICT_AT.timestamp()
    now_ts = min(now.timestamp(), end)
    elapsed = max(now_ts - start, 0.0)
    trial = window_stats(files, start, now_ts, lines=7)
    # Fair live baseline: same elapsed length immediately before trial (5 lines)
    base_equal = window_stats(files, start - elapsed, start, lines=5)
    base_30 = window_stats(files, start - 1800, start, lines=5)
    base_53 = window_stats(files, start - 53 * 60, start, lines=5)
    return {
        "sampled_at_cst": now.astimezone(CST).isoformat(timespec="seconds"),
        "trial_window_cst": "2026-12-20 17:51-18:44",
        "form": "7 work + 1 dedicated (D0 dialogue/inbox/dispatch)",
        "elapsed_minutes": round(elapsed / 60.0, 2),
        "remaining_minutes": round(max(end - now_ts, 0) / 60.0, 2),
        "midpoint_report": "18:00",
        "verdict_at": "18:44",
        "trial_7": trial,
        "baseline_5_equal_elapsed": base_equal,
        "baseline_5_last30min": base_30,
        "baseline_5_last53min": base_53,
        "compare_vs_equal": compare(trial, base_equal),
        "compare_vs_30min": compare(trial, base_30),
        "slots": slot_occupancy(),
        "token": None,
        "token_note": "待补，不编造",
        "quota_note": "额度燃烧无固定标准、截图特别烧（17:42）；只作粗信号，禁线性外推",
        "fallback_ladder": "7忙不过来退6+1（掌舵人17:53：六线程绝对处理得过来），不退回5",
        "verdict": "待补：18:44判定，未到不冒充定版",
        "method": "batchNNN文件mtime代理（剔.pyc/__pycache__）；dirs_touched为交付代理非交付数；叠代样机件数打折看",
    }


def to_md(s):
    t, b, c = s["trial_7"], s["baseline_5_last30min"], s["compare_vs_30min"]
    lines = [
        "# 7线程试行窗速率实时取数",
        "",
        f"- 取数：{s['sampled_at_cst']}（试行窗 {s['trial_window_cst']}，已跑 {s['elapsed_minutes']} 分钟，剩 {s['remaining_minutes']} 分钟）",
        f"- 形态：{s['form']}；18:00中途账，18:44判定",
        f"- 试行7线：{t['files']}件/{t['bytes']}B，{t['files_per_hour']}件/h，{t['bytes_per_hour']}B/h，目录代理{t['dirs_touched_proxy']}，一等占比{t['first_class_ratio']}",
        f"- 基线5线（试行前30分钟）：{b['files']}件/{b['bytes']}B，{b['files_per_hour']}件/h，{b['bytes_per_hour']}B/h，一等占比{b['first_class_ratio']}",
        f"- 对比（7v5）：件/h×{c['files_per_hour_ratio_7v5']}，B/h×{c['bytes_per_hour_ratio_7v5']}，单线件/h×{c['per_line_files_ratio']}",
        f"- 槽位表：{s['slots']['occupancy']}（{s['slots']['note']}）",
        f"- token：待补；{s['quota_note']}",
        f"- 退路：{s['fallback_ladder']}",
        f"- 判定：{s['verdict']}",
        f"- 方法：{s['method']}",
        "",
    ]
    return "\n".join(lines)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", help="write snapshot JSON here")
    ap.add_argument("--md", help="write snapshot Markdown here")
    args = ap.parse_args(argv)
    s = snapshot()
    text = json.dumps(s, ensure_ascii=False, indent=2)
    if args.out:
        with open(args.out, "w", encoding="utf-8") as fh:
            fh.write(text + "\n")
    if args.md:
        with open(args.md, "w", encoding="utf-8") as fh:
            fh.write(to_md(s))
    print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
