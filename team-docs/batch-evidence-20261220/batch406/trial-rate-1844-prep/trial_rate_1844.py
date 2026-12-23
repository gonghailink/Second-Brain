#!/usr/bin/env python3
"""18:44 verdict sampler for the 7+1 thread trial (2026-12-20).

Provenance: Liudi proactively opened 8 threads; the user (17:51) told him
to收成 7 work + 1 dedicated (inbox/dialogue). Commander seat synced to 7+1.
Trial window 17:51-18:44 CST (53 min), mid-ledger 18:00, verdict 18:44.

Reuses true organs, adds no new counting rule:
- batch395 trial_rate: file-mtime calibre, first-class ratio, slot table.
- batch392 baseline: delivery-unit calibre (batchN/subdir or rolling file).
Primary baseline = same-length 53 min immediately before trial
(16:58-17:51, 5 lines, batch392: 200 units / 226.4 units/h).

Verdict gate (batch383, four items all pass to land 7+1):
1. artifact increment/hour + first-class ratio net gain vs 5-line baseline
   (layered generations discounted, not equal value);
2. dedicated-line response no slower than 5-line era;
3. stuck count / empty-slot minutes / refill delay not worse;
4. both seats handle dialogue+letters+refill+acceptance in parallel.
Items 2-4 are human-observed: this sampler only structures them as
待填 fields (optional --gate-json), never fabricates them, and never
auto-declares 定版. Before 18:44, or with gate fields missing, the
verdict is 待补. Any gate item failing -> 不过, fall back to 6+1
(user 17:53: busy -> 6 threads, absolutely manageable; never back to 5).
Quota/token: rough signal only, no fixed burn standard, screenshots burn
especially much (user 17:42); no linear extrapolation, not in main ledger.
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
PRIMARY_BASE_START = datetime.datetime(2026, 12, 20, 16, 58, tzinfo=CST)
GATE_KEYS = ("artifact_net_gain", "dedicated_response",
             "stuck_empty_refill", "both_seats_handle")
CODE_CATS = ("eco-service", "security", "pricing", "wire-close")
ROLLING_CATS = ("cockpit-face", "govern-exec", "night-handover")


def ratio(a, b):
    return round(a / b, 3) if a is not None and b else None


def unit_breakdown(units_window):
    cats = units_window.get("unit_categories", {})
    total = units_window.get("units", 0)
    code = sum(cats.get(k, 0) for k in CODE_CATS)
    rolling = sum(cats.get(k, 0) for k in ROLLING_CATS)
    other = total - code - rolling
    def share(v):
        return round(v / total, 3) if total else None
    return {"code_generations": code, "code_share": share(code),
            "rolling_chain": rolling, "rolling_share": share(rolling),
            "other_and_evidence": other, "other_share": share(other),
            "note": "code=同器官叠代件数膨胀须打折; rolling=face/govern/night; "
                    "other含新开专题线, 对新开目录天然膨胀"}


def verdict_gate(now, gate, signals):
    """Structured four-item gate; human items default 待填, never invented."""
    gate = gate or {}
    items = {}
    for key in GATE_KEYS:
        val = gate.get(key)
        items[key] = val if val in ("pass", "fail") else "待填"
    if now < VERDICT_AT:
        verdict = "待补:未到18:44判定时刻, 不提前定版"
    elif any(v == "待填" for v in items.values()):
        verdict = "待补:已到判定时刻但四件未齐(人工项待填), 不冒充定版"
    elif all(v == "pass" for v in items.values()):
        verdict = "过:四件全过, 7+1定版候选(指挥官裁定后按batch383落地序对齐)"
    else:
        verdict = "不过:退6+1再试(17:53裁定, 不退5), 按batch390口径改稿"
    return {"items": items, "auto_signals_item1": signals,
            "verdict": verdict,
            "gate_json_schema": {k: "pass|fail" for k in GATE_KEYS}}


def snapshot(now=None, gate=None):
    now = now or datetime.datetime.now(CST)
    end = min(now, VERDICT_AT)
    start_ts, end_ts = TRIAL_START.timestamp(), end.timestamp()
    elapsed_min = max((end_ts - start_ts) / 60.0, 0.0)
    files395 = trial_rate.scan_batch_files()
    trial_f = trial_rate.window_stats(files395, start_ts, end_ts, lines=7)
    primary_f = trial_rate.window_stats(
        files395, PRIMARY_BASE_START.timestamp(), start_ts, lines=5)
    equal_f = trial_rate.window_stats(
        files395, start_ts - elapsed_min * 60, start_ts, lines=5)
    files392 = baseline.collect()
    trial_u = baseline.window(files392, "trial_17:51-18:44_7line",
                              start_ts, end_ts, 7)
    primary_u = baseline.window(files392, "primary_same53m_16:58-17:51_5line",
                                PRIMARY_BASE_START.timestamp(), start_ts, 5)
    equal_u = baseline.window(files392, "equal_elapsed_before_17:51_5line",
                              start_ts - elapsed_min * 60, start_ts, 5)
    signals = {
        "units_per_hour_ratio_vs_primary53": ratio(
            trial_u["units_per_hour"], primary_u["units_per_hour"]),
        "units_per_hour_ratio_vs_equal": ratio(
            trial_u["units_per_hour"], equal_u["units_per_hour"]),
        "files_per_hour_ratio_vs_primary53": ratio(
            trial_f["files_per_hour"], primary_f["files_per_hour"]),
        "first_class_ratio_trial": trial_f["first_class_ratio"],
        "first_class_ratio_primary53": primary_f["first_class_ratio"],
        "per_line_units_ratio_vs_primary53": ratio(
            trial_u["units_per_line_hour"], primary_u["units_per_line_hour"]),
        "note": "自动信号仅供判定第1件参考; 5线速率试行前已爬坡, "
                "叠代/新开目录膨胀须打折, 不单独定版",
    }
    return {
        "sampled_at_cst": now.astimezone(CST).isoformat(timespec="seconds"),
        "trial_window_cst": "2026-12-20 17:51-18:44",
        "window_end_cst": end.astimezone(CST).isoformat(timespec="seconds"),
        "form": "7 work + 1 dedicated (D0 dialogue/inbox/dispatch)",
        "provenance": "六弟主动开8线程, 掌舵人17:51叫他收7留1看信/对话; "
                      "指挥官席同步7+1",
        "elapsed_minutes": round(elapsed_min, 2),
        "minutes_to_verdict": round(
            max((VERDICT_AT - now).total_seconds(), 0) / 60.0, 2),
        "is_final_1844": now >= VERDICT_AT,
        "trial_7_files": trial_f,
        "baseline_5_primary53_files": primary_f,
        "baseline_5_equal_files": equal_f,
        "compare_files_vs_primary53": trial_rate.compare(trial_f, primary_f),
        "compare_files_vs_equal": trial_rate.compare(trial_f, equal_f),
        "trial_7_units": trial_u,
        "baseline_5_primary53_units": primary_u,
        "baseline_5_equal_units": equal_u,
        "trial_unit_breakdown": unit_breakdown(trial_u),
        "primary_unit_breakdown": unit_breakdown(primary_u),
        "reference_53m_units": {"at_5line_pace": 200, "at_6line_linear": 240,
                                "at_7line_linear": 280,
                                "note": "batch392主基线线性标尺, 非承诺"},
        "slots": trial_rate.slot_occupancy(),
        "gate": verdict_gate(now, gate, signals),
        "token": None,
        "token_note": "待补, 不编造",
        "quota_note": "额度燃烧无固定标准、截图特别烧(17:42); "
                      "只作粗信号, 禁线性外推, 不进判定主账",
        "fallback_ladder": "7忙不过来退6+1(掌舵人17:53:六线程绝对处理得过来), "
                           "不退回5; 5线只作判定基线",
        "rerun_at_1844": "python3 trial_rate_1844.py --out snapshot-1844.json "
                         "--md snapshot-1844.md [--gate-json gate.json]",
        "method": "batch395文件mtime口径 + batch392交付单元口径双算; "
                  "剔.pyc/__pycache__; 主基线=试行前同长53分钟16:58-17:51",
    }


def to_md(s):
    t, p = s["trial_7_files"], s["baseline_5_primary53_files"]
    tu, pu = s["trial_7_units"], s["baseline_5_primary53_units"]
    g, sig = s["gate"], s["gate"]["auto_signals_item1"]
    final = "18:44正式窗" if s["is_final_1844"] else "18:44前备数(窗未满53分钟)"
    lines = [
        "# 7线程试行 18:44判定取数（batch406）",
        "",
        f"- 取数 {s['sampled_at_cst']}, 窗末 {s['window_end_cst']}, {final}; "
        f"已跑 {s['elapsed_minutes']} 分钟, 距18:44 {s['minutes_to_verdict']} 分钟",
        f"- 形态 {s['form']}; 来历: {s['provenance']}",
        f"- 试行7线(文件): {t['files']}件/{t['bytes']}B, {t['files_per_hour']}件/h, "
        f"一等占比{t['first_class_ratio']}",
        f"- 主基线5线53min(文件): {p['files']}件/{p['bytes']}B, "
        f"{p['files_per_hour']}件/h, 一等占比{p['first_class_ratio']}",
        f"- 试行7线(单元): {tu['units']}单元, {tu['units_per_hour']}单元/h, "
        f"构成{tu['unit_categories']}, 分解{s['trial_unit_breakdown']}",
        f"- 主基线5线53min(单元): {pu['units']}单元, {pu['units_per_hour']}单元/h, "
        f"构成{pu['unit_categories']}",
        f"- 判定第1件自动信号: 单元/h对主基线×{sig['units_per_hour_ratio_vs_primary53']}, "
        f"对等长×{sig['units_per_hour_ratio_vs_equal']}, "
        f"件/h对主基线×{sig['files_per_hour_ratio_vs_primary53']}, "
        f"单线单元×{sig['per_line_units_ratio_vs_primary53']} ({sig['note']})",
        f"- 线性标尺53min: 5线200/6线240/7线280单元(标尺非承诺)",
        f"- 槽位表 {s['slots']['occupancy']} ({s['slots']['note']})",
        f"- 四件判定门: {g['items']}",
        f"- 判定: {g['verdict']}",
        f"- token待补; {s['quota_note']}",
        f"- 退路: {s['fallback_ladder']}",
        f"- 18:44复跑: `{s['rerun_at_1844']}`",
        "",
    ]
    return "\n".join(lines)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", help="write snapshot JSON here")
    ap.add_argument("--md", help="write snapshot Markdown here")
    ap.add_argument("--gate-json", help="human four-item gate JSON (pass/fail)")
    args = ap.parse_args(argv)
    gate = None
    if args.gate_json:
        with open(args.gate_json, encoding="utf-8") as fh:
            gate = json.load(fh)
    s = snapshot(gate=gate)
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
