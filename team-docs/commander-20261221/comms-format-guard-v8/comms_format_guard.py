#!/usr/bin/env python3
"""协同通讯格式机器拦截样机 v5（batch1645，承 batch1633 v4 27/27）。

v5 指挥官裁定（batch1633 待裁项落地）：取号一律 max+1、不回填空档
——空档多是 team-docs 形态发过、mesh 无件的历史号（LIUDI095 教训：
当日 LIUDI 最大 108，旧「第一个空号」语义却算出 095 回填撞历史）。
同时占用枚举扩到 team-docs：回执 md 首行标题自报号
（「# LIUDI202612200095 回执…」）与文件名同占一号；正文引用号
（reply/承 CMD…）不占，免误伤。掌舵人 2026-12-20 23:53 令完善应用。

推仓前本地校验器，拦五类病：
1. 六字段缺失（id/from_member/to/title/body/ts_bj）+ switch_word/evidence/reply_to/ledger_hint
2. 开关词不在枚举 / 标题开关词与 switch_word 不符
3. 心跳与实质混号：心跳信带实质结论、实质信只有心跳内容
4. 已发不覆盖：账本已有同 id 文件一律拒（改信另发新号）
5. 编号二次核：同席同日序号被任何位数变体占用一律拒；next=max+1 不回填
6. team-docs 占用：回执 md 首行标题自报号/文件名同占（LIUDI095 教训）

用法：
  comms_format_guard.py check <letter.json> --ledger <mesh/events 目录> [--team-docs <目录>]
  comms_format_guard.py next <CMD|LIUDI> <YYYYMMDD> --ledger <目录> [--team-docs <目录>]
  comms_format_guard.py audit <YYYY-MM-DD 目录>
exit 0 过 / 1 拦。只查不写、不推仓、不碰凭证值（只扫疑似凭证形态）。
"""
import argparse
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

SIX_FIELDS = ["id", "from_member", "to", "title", "body", "ts_bj"]
SWITCH_WORDS = {"开工", "接上", "交付", "销账", "回执", "心跳", "判定", "验收", "同步", "敲门"}
LEDGER_HINTS = {"seat", "quota", "asset", "quality", "fund"}
SLOTS = {"S1", "S2", "S3", "S4", "S5", "S6", "D"}
PREFIX_FROM = {"CMD": "commander", "LIUDI": "liudi"}
EVIDENCE_REQUIRED = {"交付", "销账", "回执", "验收"}
SUBSTANTIVE_MARKS = ["销账", "验收过", "三数齐", "判定过", "闭环", "生效"]
ID_RE = re.compile(r"^(CMD|LIUDI)(\d{8})(\d{4})$")
VARIANT_RE = re.compile(r"^(CMD|LIUDI)(\d{8})(\d{1,6})$")
CRED_RE = re.compile(
    r"(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}"
    r"|Bearer\s+[A-Za-z0-9._-]{20,}|(password|passwd|api[_-]?key|secret|token)\s*[:=]\s*\S{8,})",
    re.IGNORECASE,
)
BJ = timezone(timedelta(hours=8))


HEADING_ID_RE = re.compile(r"^#\s*(CMD|LIUDI)(\d{8})(\d{1,6})\b")


def _add_occ(occ, prefix, date8, seq, name):
    occ.setdefault((prefix, date8, int(seq)), []).append(name)


def team_docs_occupied(team_docs):
    """team-docs 占用枚举：文件名变体 + 回执 md 首行标题自报号。

    只认首个非空行「# <ID> …」为自报号（LIUDI095 实物形态）；
    正文引用号不占。读不了的文件跳过不崩（占用核宁漏标题不误占）。
    """
    occ = {}
    if not team_docs or not Path(team_docs).exists():
        return occ
    for p in Path(team_docs).rglob("*"):
        if not p.is_file() or p.suffix not in (".md", ".json"):
            continue
        m = VARIANT_RE.match(p.stem)
        if m:
            _add_occ(occ, m.group(1), m.group(2), m.group(3), p.name)
        if p.suffix == ".md":
            try:
                with p.open(encoding="utf-8", errors="ignore") as f:
                    for line in f:
                        if line.strip():
                            hm = HEADING_ID_RE.match(line.strip())
                            if hm:
                                _add_occ(occ, hm.group(1), hm.group(2),
                                         hm.group(3), p.name)
                            break
            except OSError:
                continue
    return occ


def occupied(ledger, team_docs=None):
    occ = {}
    if ledger and Path(ledger).exists():
        for p in Path(ledger).rglob("*.json"):
            m = VARIANT_RE.match(p.stem)
            if m:
                _add_occ(occ, m.group(1), m.group(2), m.group(3), p.name)
    for key, names in team_docs_occupied(team_docs).items():
        occ.setdefault(key, []).extend(names)
    return occ


def max_plus_one(prefix, date8, *occ_maps):
    """指挥官裁定：取号 max+1、不回填空档（空档=历史号，LIUDI095）。"""
    seqs = [seq for occ in occ_maps for (p, d, seq) in occ
            if p == prefix and d == date8]
    return f"{prefix}{date8}{(max(seqs) + 1) if seqs else 1:04d}"


def next_number(prefix, date8, ledger, team_docs=None):
    return max_plus_one(prefix, date8, occupied(ledger, team_docs))


def validate(letter, ledger=None, check_overwrite=True, now=None, team_docs=None):
    errs = []
    if not isinstance(letter, dict):
        return ["NOT_OBJECT"]
    for f in SIX_FIELDS:
        if not str(letter.get(f, "")).strip():
            errs.append(f"MISSING_{f.upper()}")
    sw = letter.get("switch_word", "")
    if sw not in SWITCH_WORDS:
        errs.append("BAD_SWITCH_WORD")
    if "reply_to" not in letter:
        errs.append("MISSING_REPLY_TO")
    hint = letter.get("ledger_hint", "")
    if hint and hint not in LEDGER_HINTS:
        errs.append("BAD_LEDGER_HINT")
    slot = letter.get("slot", "")
    if slot and slot not in SLOTS:
        errs.append("BAD_SLOT")
    if sw in EVIDENCE_REQUIRED and not str(letter.get("evidence", "")).strip():
        errs.append("MISSING_EVIDENCE")
    lid = str(letter.get("id", ""))
    m = ID_RE.match(lid)
    if not m:
        errs.append("BAD_ID_FORMAT")
    else:
        prefix, date8, seq = m.group(1), m.group(2), int(m.group(3))
        if seq == 0:
            errs.append("SEQ_0000")
        if letter.get("from_member") != PREFIX_FROM[prefix]:
            errs.append("FROM_PREFIX_MISMATCH")
        try:
            ts = datetime.fromisoformat(str(letter.get("ts_bj", "")))
            if ts.strftime("%Y%m%d") != date8:
                errs.append("ID_DATE_TS_MISMATCH")
            if ts.utcoffset() != timedelta(hours=8):
                errs.append("TS_NOT_BJ_OFFSET")
            now = now or datetime.now(BJ)
            if ts.tzinfo is not None and ts > now + timedelta(minutes=10):
                errs.append("TS_IN_FUTURE")
        except ValueError:
            errs.append("BAD_TS_BJ")
        if ledger is not None and check_overwrite:
            hits = occupied(ledger, team_docs).get((prefix, date8, seq), [])
            if hits:
                errs.append("OVERWRITE_SENT_LETTER" if f"{lid}.json" in hits else "SEQ_VARIANT_OCCUPIED")
    title = str(letter.get("title", ""))
    body = str(letter.get("body", ""))
    head = re.match(r"^【?([一-鿿]{2})】?[：:·]", title)
    if head and head.group(1) in SWITCH_WORDS and head.group(1) != sw:
        errs.append("TITLE_SWITCH_MISMATCH")
    if sw == "心跳":
        if any(k in title + body for k in SUBSTANTIVE_MARKS):
            errs.append("HEARTBEAT_CARRIES_SUBSTANCE")
    elif sw in SWITCH_WORDS:
        if "心跳" in title and len(body) < 80:
            errs.append("SUBSTANCE_IS_ONLY_HEARTBEAT")
    if CRED_RE.search(title + "\n" + body + "\n" + str(letter.get("evidence", ""))):
        errs.append("CREDENTIAL_SUSPECT")
    return errs


def audit_day(day_dir):
    total = passed = 0
    by_code = {}
    for p in sorted(Path(day_dir).glob("*.json")):
        total += 1
        try:
            letter = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            by_code["UNPARSEABLE"] = by_code.get("UNPARSEABLE", 0) + 1
            continue
        errs = validate(letter, ledger=None, check_overwrite=False)
        if not errs:
            passed += 1
        for e in errs:
            by_code[e] = by_code.get(e, 0) + 1
    return {"total": total, "passed": passed, "blocked": total - passed, "by_code": by_code}


def main(argv=None):
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check")
    c.add_argument("file")
    c.add_argument("--ledger", required=True)
    c.add_argument("--team-docs")
    n = sub.add_parser("next")
    n.add_argument("prefix", choices=["CMD", "LIUDI"])
    n.add_argument("date8")
    n.add_argument("--ledger", required=True)
    n.add_argument("--team-docs")
    a = sub.add_parser("audit")
    a.add_argument("day_dir")
    args = ap.parse_args(argv)
    if args.cmd == "next":
        print(next_number(args.prefix, args.date8, Path(args.ledger),
                          Path(args.team_docs) if args.team_docs else None))
        return 0
    if args.cmd == "audit":
        print(json.dumps(audit_day(Path(args.day_dir)), ensure_ascii=False, indent=1))
        return 0
    letter = json.loads(Path(args.file).read_text(encoding="utf-8"))
    errs = validate(letter, ledger=Path(args.ledger),
                    team_docs=Path(args.team_docs) if args.team_docs else None)
    print(json.dumps({"id": letter.get("id"), "verdict": "pass" if not errs else "blocked", "errors": errs}, ensure_ascii=False))
    return 0 if not errs else 1


if __name__ == "__main__":
    sys.exit(main())
