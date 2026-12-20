#!/usr/bin/env python3
"""18:00 mid-ledger rerun prep for the 7+1 thread trial (2026-12-20).

Reuses batch395 trial_rate (file-mtime calibre) and batch392 baseline
(delivery-unit calibre) as true organs; adds no new counting rule.
Trial window 17:51-18:44 CST, mid-ledger 18:00, verdict 18:44.
Quota/token: rough signal only, no linear extrapolation (user 17:42,
screenshots burn especially much). Fallback: 7 too busy -> 6+1,
never back to 5 (user 17:53).
"""
import argparse
import datetime
import json
import os
import sys

CST = datetime.timezone(datetime.timedelta(hours=8))
ROOT = os.path.expanduser("~/workspace/brain-maintenance")
for _sub in ("batch395/trial-rate-live", "batch392/dual-1800-baseline"):
    sys.path.insert(0, os.path.join(ROOT, _sub))

import baseline  # noqa: E402  batch392 unit calibre
import trial_rate  # noqa: E402  batch395 file calibre

TRIAL_START = datetime.datetime(2026, 12, 20, 17, 51, tzinfo=CST)
MID_AT = datetime.datetime(2026, 12, 20, 18, 0, tzinfo=CST)
VERDICT_AT = datetime.datetime(2026, 12, 20, 18, 44, tzinfo=CST)


def unit_windows(files, end_ts):
    """Delivery-unit windows (batch392 calibre) ending at end_ts."""
    start = TRIAL_START.timestamp()
    elapsed = max(end_ts - start, 0.0)
    return {
        "trial_7_units": baseline.window(
            files, "trial_17:51-end_7line", start, end_ts, 7),
        "baseline_5_equal_units": baseline.window(
            files, "equal_elapsed_before_17:51_5line",
            start - elapsed, start, 5),
        "baseline_5_primary53_units": baseline.window(
            files, "primary_same53m_16:58-17:51_5line",
            baseline.ts("16:58"), start, 5),
    }


def reference_lines(elapsed_minutes):
    """Linear reference only (batch392): 53m 5-line=200u, 6-line=240u,
    7-line=280u. A ruler, not a promise."""
    per_min_5 = 200 / 53.0
    return {
        "elapsed_minutes": round(elapsed_minutes, 2),
        "units_at_5line_pace": round(per_min_5 * elapsed_minutes, 1),
        "units_at_6line_linear": round(per_min_5 * 6 / 5 * elapsed_minutes, 1),
        "units_at_7line_linear": round(per_min_5 * 7 / 5 * elapsed_minutes, 1),
        "note": "linear ruler from batch392 primary baseline; "
                "5-line pace itself was climbing, discount before verdict",
    }


def snapshot(now=None):
    now = now or datetime.datetime.now(CST)
    end = min(now, MID_AT)
    end_ts = end.timestamp()
    elapsed_min = max((end_ts - TRIAL_START.timestamp()) / 60.0, 0.0)
    files395 = trial_rate.scan_batch_files()
    trial = trial_rate.window_stats(
        files395, TRIAL_START.timestamp(), end_ts, lines=7)
    base_equal = trial_rate.window_stats(
        files395, TRIAL_START.timestamp() - elapsed_min * 60,
        TRIAL_START.timestamp(), lines=5)
    base_30 = trial_rate.window_stats(
        files395, TRIAL_START.timestamp() - 1800,
        TRIAL_START.timestamp(), lines=5)
    units = unit_windows(baseline.collect(), end_ts)
    tu = units["trial_7_units"]
    bu = units["baseline_5_equal_units"]
    return {
        "sampled_at_cst": now.astimezone(CST).isoformat(timespec="seconds"),
        "window_end_cst": end.astimezone(CST).isoformat(timespec="seconds"),
        "mid_ledger_at": "18:00",
        "verdict_at": "18:44",
        "form": "7 work + 1 dedicated (D0 dialogue/inbox/dispatch)",
        "elapsed_minutes": round(elapsed_min, 2),
        "minutes_to_mid": round(
            max((MID_AT - now).total_seconds(), 0) / 60.0, 2),
        "is_final_1800": now >= MID_AT,
        "trial_7_files": trial,
        "baseline_5_equal_files": base_equal,
        "baseline_5_last30_files": base_30,
        "compare_files_vs_equal": trial_rate.compare(trial, base_equal),
        "compare_files_vs_30min": trial_rate.compare(trial, base_30),
        "units": units,
        "units_ratio_vs_equal": (
            round(tu["units_per_hour"] / bu["units_per_hour"], 3)
            if bu["units_per_hour"] else None),
        "reference": reference_lines(elapsed_min),
        "slots": trial_rate.slot_occupancy(),
        "token": None,
        "token_note": "待补，不编造",
        "quota_note": "额度燃烧无固定标准、截图特别烧（17:42）；"
                      "只作粗信号，禁线性外推",
        "fallback_ladder": "7忙不过来退6+1（掌舵人17:53："
                           "六线程绝对处理得过来），不退回5",
        "verdict": "待补：18:00中途账备数，18:44判定，未到不冒充定版",
        "rerun_at_1800": "python3 trial_rate_1800.py "
                         "--out snapshot-1800.json --md snapshot-1800.md",
        "method": "batch395文件mtime口径 + batch392交付单元口径双算；"
                  "剔.pyc/__pycache__；叠代样机件数打折看",
    }


def to_md(s):
    t = s["trial_7_files"]
    b = s["baseline_5_equal_files"]
    c = s["compare_files_vs_equal"]
    tu = s["units"]["trial_7_units"]
    bu = s["units"]["baseline_5_equal_units"]
    r = s["reference"]
    final = "18:00正式窗" if s["is_final_1800"] else "18:00前备数（窗未满9分钟）"
    lines = [
        "# 7线程试行速率 18:00复跑备数（batch402）",
        "",
        f"- 取数 {s['sampled_at_cst']}，窗末 {s['window_end_cst']}，{final}；"
        f"已跑 {s['elapsed_minutes']} 分钟，距18:00 {s['minutes_to_mid']} 分钟",
        f"- 形态 {s['form']}；18:44判定",
        f"- 试行7线（文件口径）：{t['files']}件/{t['bytes']}B，"
        f"{t['files_per_hour']}件/h，一等占比{t['first_class_ratio']}",
        f"- 基线5线等长（文件口径）：{b['files']}件/{b['bytes']}B，"
        f"{b['files_per_hour']}件/h，一等占比{b['first_class_ratio']}",
        f"- 对比7v5等长：件/h×{c['files_per_hour_ratio_7v5']}，"
        f"B/h×{c['bytes_per_hour_ratio_7v5']}，单线件/h×{c['per_line_files_ratio']}",
        f"- 试行7线（单元口径）：{tu['units']}单元，{tu['units_per_hour']}单元/h，"
        f"构成{tu['unit_categories']}",
        f"- 基线5线等长（单元口径）：{bu['units']}单元，{bu['units_per_hour']}单元/h；"
        f"单元/h比×{s['units_ratio_vs_equal']}",
        f"- 线性标尺（batch392主基线）：同长5线节奏{r['units_at_5line_pace']}单元、"
        f"6线{r['units_at_6line_linear']}、7线{r['units_at_7line_linear']}（标尺非承诺）",
        f"- 槽位表 {s['slots']['occupancy']}（{s['slots']['note']}）",
        f"- token待补；{s['quota_note']}",
        f"- 退路：{s['fallback_ladder']}",
        f"- 判定：{s['verdict']}",
        f"- 18:00复跑：`{s['rerun_at_1800']}`",
        "",
    ]
    return "\n".join(lines)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", help="write snapshot JSON here")
    ap.add_argument("--md", help="write snapshot Markdown here")
    args = ap.parse_args(argv)
    s = snapshot()
    if args.out:
        with open(args.out, "w", encoding="utf-8") as fh:
            fh.write(json.dumps(s, ensure_ascii=False, indent=2) + "\n")
    if args.md:
        with open(args.md, "w", encoding="utf-8") as fh:
            fh.write(to_md(s))
    print(to_md(s))
    return 0


if __name__ == "__main__":
    sys.exit(main())
