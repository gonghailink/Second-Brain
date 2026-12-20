#!/usr/bin/env python3
"""协同通讯格式拦截 v7 · 心跳对齐口径样机（batch1752，承 batch1662 v6）。

问题（真信实证）：六弟心跳 LIUDI20261221001（2026-12-21
00:07:37+08:00，512B）按 v5/v6 拦截器会被两处拦下——
三位序号 BAD_ID_FORMAT、ledger_hint=heartbeat BAD_LEDGER_HINT。
心跳是自动活信号、不是实质信；若拦截器一刀切，心跳流水
永远过不了闸；若为心跳开后门放宽实质信，格式纪律就漏了。

v7 候选口径（样机，定版待两席装席流水后，承 batch1735
唤醒 v10 同口径）：
1. 心跳信（switch_word=心跳）走对齐通道：序号位宽 1-6 位
   容忍、给四位 canonical 号、位宽不正只记 alignment_notes
   不判错不改名；ledger_hint=heartbeat 或缺失容忍，
   canonical_hint 恒 heartbeat；其余纪律不放宽——六字段、
   from 前缀、ts 日期/时区、心跳带实质、凭证形态照拦。
2. 实质信一字不放宽：四位号、hint 枚举照 v5；实质信带
   heartbeat hint 判 SUBSTANCE_HEARTBEAT_HINT 拦（错位信号，
   防实质信伪装心跳绕证据/取号纪律）。
3. canonical 撞号守卫：占用核按 (席,日,序号整数) 算
   （承 v5 变体占用）；同 canonical 已有异名件（如三位心跳
   …21001 与四位实质 …210001 同日）判 CANONICAL_COLLISION
   拦下待指挥官亲读，绝不自动合并/覆盖/去重——心跳不得
   吞实质信，实质信也不得覆盖心跳。取号仍 max+1 不回填，
   心跳占的序号实质信自动跳过（next 含心跳变体占用）。
4. 判定三档：pass（干净）/ pass_with_alignment（过闸但带
   对齐项，登记待定版）/ blocked（拦，errors 点名）。
   对齐项不等于已定版：扩 hint 枚举 vs 心跳豁免、心跳号
   位宽定版，两席装席流水后二选一，本样机不预判。

只查不写、不推仓、不碰凭证值。生产拦截器未换版，
现行发信流水仍 v6（send_flow 99068462 / 34/34）。
"""
import json
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import comms_format_guard as base  # noqa: E402  v5/v6 原样带入，哈希对平

VARIANT_RE = base.VARIANT_RE
HEARTBEAT_HINT = "heartbeat"


def is_heartbeat(letter):
    return isinstance(letter, dict) and letter.get("switch_word") == "心跳"


def canonical_id(lid):
    m = VARIANT_RE.match(str(lid or ""))
    if not m:
        return None
    return f"{m.group(1)}{m.group(2)}{int(m.group(3)):04d}"


def validate_aligned(letter, ledger=None, team_docs=None, now=None):
    """回 {verdict, errors, alignment_notes, canonical_id, canonical_hint}。"""
    notes, errs = [], []
    if not isinstance(letter, dict):
        return {"verdict": "blocked", "errors": ["NOT_OBJECT"],
                "alignment_notes": [], "canonical_id": None,
                "canonical_hint": None}
    hb = is_heartbeat(letter)
    lid = str(letter.get("id", ""))
    m = VARIANT_RE.match(lid)
    canon = canonical_id(lid)
    hint = str(letter.get("ledger_hint", "") or "")

    if hb:
        # 对齐通道：先把 v5 的两处心跳误拦摘出来转 notes，
        # 其余错误原样保留（六字段/带实质/凭证等照拦）。
        raw = base.validate(letter, ledger=None, check_overwrite=False, now=now)
        for e in raw:
            if e == "BAD_ID_FORMAT" and m:
                notes.append(f"seq_width_{len(m.group(3))}_alignment_needed")
            elif e == "BAD_LEDGER_HINT" and hint == HEARTBEAT_HINT:
                notes.append("ledger_hint_heartbeat_alignment_needed")
            elif e == "MISSING_REPLY_TO":
                # 真心跳实物无 reply_to（自动活信号无所回）；
                # 实质信缺 reply_to 照拦，心跳转对齐项。
                notes.append("reply_to_missing_alignment_needed")
            else:
                errs.append(e)
        if not hint:
            notes.append("ledger_hint_missing_canonical_heartbeat")
        elif hint in base.LEDGER_HINTS:
            notes.append(f"ledger_hint_{hint}_on_heartbeat_alignment_needed")
        # v5 因 BAD_ID_FORMAT 跳过的 id 内核查，心跳通道补齐：
        if m:
            prefix, date8, seq = m.group(1), m.group(2), int(m.group(3))
            if seq == 0:
                errs.append("SEQ_0000")
            if letter.get("from_member") != base.PREFIX_FROM[prefix]:
                if "FROM_PREFIX_MISMATCH" not in errs:
                    errs.append("FROM_PREFIX_MISMATCH")
            try:
                ts = datetime.fromisoformat(str(letter.get("ts_bj", "")))
                if ts.strftime("%Y%m%d") != date8:
                    errs.append("ID_DATE_TS_MISMATCH")
                if ts.utcoffset() != timedelta(hours=8):
                    errs.append("TS_NOT_BJ_OFFSET")
                now_ = now or datetime.now(base.BJ)
                if ts.tzinfo is not None and ts > now_ + timedelta(minutes=10):
                    errs.append("TS_IN_FUTURE")
            except ValueError:
                if "BAD_TS_BJ" not in errs:
                    errs.append("BAD_TS_BJ")
        canonical_hint = HEARTBEAT_HINT
    else:
        errs = base.validate(letter, ledger=None, check_overwrite=False, now=now)
        if hint == HEARTBEAT_HINT:
            # v5 只报 BAD_LEDGER_HINT；v7 点名错位，防伪装心跳。
            errs = ["SUBSTANCE_HEARTBEAT_HINT" if e == "BAD_LEDGER_HINT" else e
                    for e in errs]
        canonical_hint = hint or None

    # canonical 撞号守卫（两类信同闸）：占用按序号整数算，
    # 异名同 canonical 一律拦待亲读，不合并、不覆盖。
    if ledger is not None and m:
        prefix, date8, seq = m.group(1), m.group(2), int(m.group(3))
        hits = base.occupied(ledger, team_docs).get((prefix, date8, seq), [])
        others = [h for h in hits if h != f"{lid}.json"]
        if f"{lid}.json" in hits:
            errs.append("OVERWRITE_SENT_LETTER")
        elif others:
            errs.append("CANONICAL_COLLISION")
            notes.append(f"canonical_{canon}_occupied_by_{','.join(sorted(others))}")

    verdict = ("blocked" if errs else
               "pass_with_alignment" if notes else "pass")
    return {"verdict": verdict, "errors": errs, "alignment_notes": notes,
            "canonical_id": canon, "canonical_hint": canonical_hint,
            "is_heartbeat": hb}


def audit_day_aligned(day_dir):
    """整日审计三档计数（只读）。"""
    out = {"total": 0, "pass": 0, "pass_with_alignment": 0,
           "blocked": 0, "by_code": {}, "by_note": {}}
    for p in sorted(Path(day_dir).glob("*.json")):
        out["total"] += 1
        try:
            letter = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            out["blocked"] += 1
            out["by_code"]["UNPARSEABLE"] = out["by_code"].get("UNPARSEABLE", 0) + 1
            continue
        r = validate_aligned(letter)
        out[r["verdict"]] += 1
        for e in r["errors"]:
            out["by_code"][e] = out["by_code"].get(e, 0) + 1
        for n in r["alignment_notes"]:
            key = re.sub(r"_\d+_", "_N_", n)
            out["by_note"][key] = out["by_note"].get(key, 0) + 1
    return out


def main(argv=None):
    import argparse
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check")
    c.add_argument("file")
    c.add_argument("--ledger")
    c.add_argument("--team-docs")
    a = sub.add_parser("audit")
    a.add_argument("day_dir")
    args = ap.parse_args(argv)
    if args.cmd == "audit":
        print(json.dumps(audit_day_aligned(Path(args.day_dir)),
                         ensure_ascii=False, indent=1))
        return 0
    letter = json.loads(Path(args.file).read_text(encoding="utf-8"))
    r = validate_aligned(letter,
                         ledger=Path(args.ledger) if args.ledger else None,
                         team_docs=Path(args.team_docs) if args.team_docs else None)
    print(json.dumps({"id": letter.get("id"), **r}, ensure_ascii=False))
    return 0 if r["verdict"] != "blocked" else 1


if __name__ == "__main__":
    sys.exit(main())
