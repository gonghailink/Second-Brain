#!/usr/bin/env python3
"""Junshi evidence check: validate per-cell scoring evidence bundles.

军师盲测 v2 证据一道闸: citation_check 管答卷断言引用来源,
retrieval_check 管答题前检索, score_check 管打分, capability_check
管 31 格登记; 本件专管 EVIDENCE.json 本身——每个被声称有据的
能力格, 证据包是否够格支撑后续判定: 每格至少两类独立证据且
至少一类一手 (答卷摘录/运行日志/测试输出/截图), 打分表与量规
注记只是二手, 单独不算数; 同一证据哈希跨格/跨类复用判错
(一份证据冒充多格), 采集与核验异席且每格至少一件经主席或
哨兵核验, 明文永不入登记只存哈希+字节+存放处. 给了能力格
登记时互证: 证据的题须在该格题映射内, 无题映射格不得凭
本题集声称有据. 只校验, 永不打分/判定/点灯/翻真数:
VALID_EVIDENCE != 已通过 != 已点灯, 真数恒 0/31, price 恒 null.
入仓注意改名 scripts/junshi_evidence_check.py 防撞名; import
同目录 backup_check/capability_check/ledger_check.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_check as bk
import capability_check as cap
import ledger_check as lc
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HASH_RE = lc.HASH_RE
SEATS = bk.SEATS
STORES = bk.STORES
CELLS = cap.CELL_SET
QUESTIONS = cap.QUESTIONS
EVIDENCE_KINDS = {"answer_excerpt", "run_log", "test_output",
                  "screenshot", "score_sheet", "rubric_note"}
PRIMARY_KINDS = {"answer_excerpt", "run_log", "test_output", "screenshot"}
CAPTURERS = {"deeprhys-chair", "sentinel", "liudi-seat"}
INDEPENDENT_VERIFIERS = {"deeprhys-chair", "sentinel"}
ID_RE = re.compile(r"^junshi-blind-v2-evidence-[1-9][0-9]*$")
TOP_KEYS = {"set_id", "evidence_id", "declared_at", "declared_by",
            "entries", "declared_entries", "declared_cells",
            "declared_kinds", "root_hash", "manifest_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
ENTRY_KEYS = {"cell_id", "question_id", "kind", "evidence_hash",
              "evidence_bytes", "store", "captured_by", "captured_at",
              "verified_by", "verified_at"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def root_hash(entries):
    lines = []
    for e in entries if isinstance(entries, list) else []:
        if isinstance(e, dict):
            lines.append("{}:{}:{}:{}:{}".format(
                e.get("cell_id"), e.get("question_id"), e.get("kind"),
                e.get("evidence_hash"), e.get("evidence_bytes")))
    return hashlib.sha256("\n".join(sorted(lines)).encode()).hexdigest()


def check_evidence(data, capability=None, as_of=None, max_age_days=30):
    errs, pending = [], []
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "lit_cells": 0}
    if not isinstance(data, dict):
        return {"status": "invalid", "errors": ["not_object"],
                "pending": [], **base}
    cred = scan_cred(data)
    if cred:
        errs.append("credential_or_content_fields:" + ",".join(sorted(cred)))
    extra = set(data) - TOP_KEYS
    if extra:
        errs.append("unknown_fields:" + ",".join(sorted(extra)))
    if data.get("synthetic") is True:
        errs.append("synthetic_not_counted")
    if data.get("flips_true_number") not in (None, False):
        errs.append("flips_claimed")
    if data.get("price") is not None:
        errs.append("price_not_null")
    if data.get("true_number") != "0/31":
        errs.append("true_number_not_0_31")
    if data.get("set_id") != "junshi-blind-v2":
        errs.append("set_id_mismatch")
    if not ID_RE.match(str(data.get("evidence_id", ""))):
        errs.append("evidence_id_bad")
    if data.get("declared_by") != "deeprhys-chair":
        errs.append("declared_by_not_chair")
    declared = parse_ts(data.get("declared_at"))
    if declared is None:
        errs.append("declared_at_bad")
    now = as_of or datetime.now(timezone.utc)
    if declared:
        if declared > now + timedelta(minutes=5):
            errs.append("declared_in_future")
        elif now - declared > timedelta(days=max_age_days):
            pending.append("stale_evidence_manifest")
    entries = data.get("entries")
    if not isinstance(entries, list):
        entries = []
        errs.append("entries_not_list")
    if not entries and not errs:
        pending.append("no_evidence_recorded")
    mapping = None
    if capability is not None:
        cr = cap.validate(capability)
        if cr["status"] != "VALID_REGISTRY":
            errs.append("capability_registry_invalid")
        mapping = {}
        for c in capability.get("cells", []) if isinstance(capability, dict) else []:
            if isinstance(c, dict):
                mapping[c.get("cell_id")] = set(c.get("question_ids") or [])
    seen_hash, per_cell, kinds = {}, {}, set()
    for e in entries:
        if not isinstance(e, dict):
            errs.append("entry_not_object")
            continue
        ex = set(e) - ENTRY_KEYS
        if ex:
            errs.append("entry_unknown:" + ",".join(sorted(ex)))
        cell = str(e.get("cell_id", ""))
        if cell not in CELLS:
            errs.append(f"cell_unknown:{cell}")
            continue
        q = e.get("question_id")
        if q not in QUESTIONS:
            errs.append(f"question_unknown:{cell}:{q}")
        kind = e.get("kind")
        if kind not in EVIDENCE_KINDS:
            errs.append(f"kind_unknown:{cell}:{kind}")
        else:
            kinds.add(kind)
        eh = str(e.get("evidence_hash", ""))
        if not HASH_RE.match(eh):
            errs.append(f"evidence_hash_bad:{cell}")
        elif eh in seen_hash:
            # 同一份证据不得跨格/跨类冒充多份独立证据
            errs.append(f"evidence_hash_reused:{cell}:{seen_hash[eh]}")
        else:
            seen_hash[eh] = cell
        b = e.get("evidence_bytes")
        if not isinstance(b, int) or isinstance(b, bool) or b <= 0:
            errs.append(f"evidence_bytes_bad:{cell}")
        if e.get("store") not in STORES:
            errs.append(f"store_unknown:{cell}:{e.get('store')}")
        if e.get("captured_by") not in CAPTURERS:
            errs.append(f"capturer_unknown:{cell}")
        if e.get("verified_by") not in SEATS:
            errs.append(f"verifier_unknown:{cell}")
        if e.get("verified_by") == e.get("captured_by"):
            errs.append(f"self_verified_evidence:{cell}")
        captured = parse_ts(e.get("captured_at"))
        verified = parse_ts(e.get("verified_at"))
        if captured is None:
            errs.append(f"captured_at_bad:{cell}")
        if verified is None:
            errs.append(f"verified_at_bad:{cell}")
        if captured and verified and verified < captured:
            errs.append(f"verified_before_captured:{cell}")
        if verified and declared and verified > declared:
            errs.append(f"verified_after_declared:{cell}")
        if captured and captured > now + timedelta(minutes=5):
            errs.append(f"captured_in_future:{cell}")
        if mapping is not None and cell in mapping:
            if q not in mapping[cell]:
                errs.append(f"question_not_mapped_to_cell:{cell}:{q}")
        per_cell.setdefault(cell, []).append(e)
    for cell, es in sorted(per_cell.items()):
        ks = {e.get("kind") for e in es}
        if len(ks) < 2:
            pending.append(f"cell_single_kind_evidence:{cell}")
        if not (ks & PRIMARY_KINDS):
            pending.append(f"cell_no_primary_evidence:{cell}")
        if not any(e.get("verified_by") in INDEPENDENT_VERIFIERS
                   and e.get("verified_by") != e.get("captured_by")
                   for e in es):
            pending.append(f"cell_no_independent_verification:{cell}")
    if data.get("declared_entries") != len(entries):
        errs.append("declared_entries_mismatch")
    if data.get("declared_cells") != len(per_cell):
        errs.append("declared_cells_mismatch")
    if data.get("declared_kinds") != len(kinds):
        errs.append("declared_kinds_mismatch")
    if data.get("root_hash") != root_hash(entries):
        errs.append("root_hash_mismatch")
    if data.get("manifest_hash") != canon_hash(data, "manifest_hash"):
        errs.append("manifest_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending
                                     else "valid_evidence")
    return {"status": status, "errors": errs, "pending": pending,
            "entries": len(entries), "cells": len(per_cell),
            "kinds": len(kinds), **base}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "EVIDENCE.json"))
    p.add_argument("--capability", default=None)
    p.add_argument("--max-age-days", type=int, default=30)
    a = p.parse_args(argv)
    try:
        data = json.loads(Path(a.path).read_text(encoding="utf-8"))
        capability = (json.loads(Path(a.capability).read_text(
            encoding="utf-8")) if a.capability else None)
    except FileNotFoundError:
        print("HOLD_NOT_RECORDED evidence=0 true=0/31")
        return 1
    except Exception as e:
        print(f"unreadable {type(e).__name__}")
        return 2
    r = check_evidence(data, capability=capability,
                       max_age_days=a.max_age_days)
    print(json.dumps(r, ensure_ascii=False, sort_keys=True))
    return 0 if r["status"] == "valid_evidence" else 1


if __name__ == "__main__":
    raise SystemExit(main())
