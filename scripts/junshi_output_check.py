#!/usr/bin/env python3
"""Junshi output check: validate OUTPUTS.json, the answer output registry.

军师盲测 v2 输出一道闸: input_check 管喂入的输入包, claim_check 管断言
登记, citation_check 管断言绑来源, score_check 管打分; 本件专管
OUTPUTS.json 本身——军师管线产出的每题答卷登记: 每题恰一份 final,
答卷须五段齐 (结论/证据/不确定/证伪/下一步), 数字断言全带来源标签,
置信严格 (0,1) 且不许夸大, 管线产出异席复核, 只存哈希+字节明文
永不入登记. 只校验登记, 永不答题/判定对错/评分/点灯/翻真数:
VALID_OUTPUTS != 已答对 != 已点灯, 真数恒 0/31, price 恒 null.
入仓注意改名 scripts/junshi_output_check.py 防撞名; import 同目录
backup_check/ledger_check, 可选 --inputs 互证 input_check.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_check as bk
import ledger_check as lc
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HASH_RE = lc.HASH_RE
SEATS = bk.SEATS
SCOPES = {"personal", "company", "listed", "national"}
SECTIONS = ("conclusion", "evidence", "uncertainty", "falsification",
            "next_step")
STATUSES = {"final", "draft", "withdrawn"}
REVIEWERS = {"deeprhys-chair", "sentinel", "liudi-seat"}
LANG_RE = re.compile(r"^[a-z]{2,3}(-[A-Za-z]{2,4})?$")
ID_RE = re.compile(r"^junshi-blind-v2-outputs-[1-9][0-9]*$")
OUT_ID_RE = re.compile(r"^O[1-9][0-9]*$")
Q_RE = re.compile(r"^Q([1-9]|10)$")
TOP_KEYS = {"set_id", "outputs_id", "declared_at", "declared_by",
            "declared_questions", "input_pack_hash", "entries",
            "declared_entries", "declared_final", "declared_total_bytes",
            "root_hash", "manifest_hash", "true_number", "price",
            "synthetic", "flips_true_number"}
ENTRY_KEYS = {"output_id", "question_id", "scope", "status", "sections",
              "answer_hash", "answer_bytes", "language", "confidence",
              "claims_count", "numeric_claims", "tagged_numeric_claims",
              "produced_by", "produced_at", "reviewed_by", "reviewed_at",
              "withdraw_reason_hash"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def root_hash(entries):
    lines = []
    for e in entries if isinstance(entries, list) else []:
        if isinstance(e, dict):
            lines.append("{}:{}:{}:{}".format(
                e.get("output_id"), e.get("question_id"),
                e.get("status"), e.get("answer_hash")))
    return hashlib.sha256("\n".join(sorted(lines)).encode()).hexdigest()


def _int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def check_outputs(data, as_of=None, max_age_days=7, inputs=None):
    errs, pending = [], []
    if not isinstance(data, dict):
        return {"status": "invalid", "errors": ["not_object"],
                "pending": [], "true_number": "0/31", "price": None,
                "flips_true_number": False}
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
    if not ID_RE.match(str(data.get("outputs_id", ""))):
        errs.append("outputs_id_bad")
    if data.get("declared_by") != "deeprhys-chair":
        errs.append("declared_by_not_chair")
    if not HASH_RE.match(str(data.get("input_pack_hash", ""))):
        errs.append("input_pack_hash_bad")
    declared = parse_ts(data.get("declared_at"))
    if declared is None:
        errs.append("declared_at_bad")
    now = as_of or datetime.now(timezone.utc)
    if declared:
        if declared > now + timedelta(minutes=5):
            errs.append("declared_in_future")
        elif now - declared > timedelta(days=max_age_days):
            pending.append("stale_output_registry")
    questions = data.get("declared_questions")
    if not isinstance(questions, list) or not questions \
            or len(set(questions)) != len(questions) \
            or not all(Q_RE.match(str(q)) for q in questions) \
            or questions != sorted(questions, key=lambda q: int(str(q)[1:])):
        errs.append("declared_questions_bad")
        questions = [q for q in questions if Q_RE.match(str(q))] \
            if isinstance(questions, list) else []
    qset = set(questions)
    if inputs is not None:
        import input_check as ic
        ir = ic.check_inputs(inputs, as_of=now)
        if ir["status"] == "invalid":
            errs.append("inputs_registry_invalid")
        if set(inputs.get("declared_questions") or []) != qset:
            errs.append("questions_drift_from_inputs")
        if data.get("input_pack_hash") != inputs.get("manifest_hash"):
            errs.append("input_pack_hash_drift")
    entries = data.get("entries")
    if not isinstance(entries, list):
        entries = []
        errs.append("entries_not_list")
    if not entries and not errs:
        pending.append("no_outputs_recorded")
    seen_ids, seen_hash = set(), set()
    total_bytes = 0
    final_per_q = {q: 0 for q in qset}
    scope_per_q = {}
    scopes_seen = set()
    for e in entries:
        if not isinstance(e, dict):
            errs.append("entry_not_object")
            continue
        ex = set(e) - ENTRY_KEYS
        if ex:
            errs.append("entry_unknown:" + ",".join(sorted(ex)))
        oid = str(e.get("output_id", ""))
        if not OUT_ID_RE.match(oid):
            errs.append(f"output_id_bad:{oid or '?'}")
        if oid in seen_ids:
            errs.append(f"output_id_duplicate:{oid}")
        seen_ids.add(oid)
        qid = str(e.get("question_id", ""))
        if qid not in qset:
            errs.append(f"question_undeclared:{oid}:{qid or '?'}")
        scope = e.get("scope")
        if scope not in SCOPES:
            errs.append(f"scope_unknown:{oid}")
        else:
            scopes_seen.add(scope)
            if qid in qset:
                if scope_per_q.setdefault(qid, scope) != scope:
                    errs.append(f"question_scope_mixed:{qid}")
        status = e.get("status")
        if status not in STATUSES:
            errs.append(f"status_unknown:{oid}")
            continue
        if status == "final" and qid in final_per_q:
            final_per_q[qid] += 1
        sections = e.get("sections")
        if not isinstance(sections, list) \
                or len(set(sections)) != len(sections) \
                or not set(sections) <= set(SECTIONS):
            errs.append(f"sections_bad:{oid}")
            sections = []
        missing = [s for s in SECTIONS if s not in sections]
        if status == "final" and missing:
            errs.append(f"final_sections_missing:{oid}:" + ",".join(missing))
        if status == "draft" and missing:
            pending.append(f"draft_incomplete:{oid}:" + ",".join(missing))
        wr = e.get("withdraw_reason_hash")
        if status == "withdrawn":
            if not HASH_RE.match(str(wr or "")):
                errs.append(f"withdraw_reason_missing:{oid}")
        elif wr is not None:
            errs.append(f"withdraw_reason_not_allowed:{oid}")
        h = str(e.get("answer_hash", ""))
        if not HASH_RE.match(h):
            errs.append(f"answer_hash_bad:{oid}")
        if h in seen_hash:
            errs.append(f"answer_hash_duplicate:{oid}")
        seen_hash.add(h)
        ab = e.get("answer_bytes")
        if not _int(ab) or not 0 < ab <= 1024 * 1024:
            errs.append(f"answer_bytes_bad:{oid}")
        else:
            total_bytes += ab
            if status == "final" and ab < 200:
                pending.append(f"final_answer_too_short:{oid}")
        if not LANG_RE.match(str(e.get("language", ""))):
            errs.append(f"language_bad:{oid}")
        conf = e.get("confidence")
        if not isinstance(conf, (int, float)) or isinstance(conf, bool) \
                or not 0 < conf < 1:
            errs.append(f"confidence_bad:{oid}")
        elif conf > 0.95:
            errs.append(f"confidence_overstated:{oid}")
        cc, nc, tc = (e.get("claims_count"), e.get("numeric_claims"),
                      e.get("tagged_numeric_claims"))
        if not all(_int(v) and v >= 0 for v in (cc, nc, tc)):
            errs.append(f"claims_count_bad:{oid}")
        else:
            if nc > cc or tc > nc:
                errs.append(f"claims_count_inconsistent:{oid}")
            if status == "final" and cc == 0:
                pending.append(f"final_no_claims:{oid}")
            if tc < nc:
                errs.append(f"untagged_numeric_claims:{oid}:{nc - tc}")
        prod, rev = e.get("produced_by"), e.get("reviewed_by")
        if prod != "junshi-pipeline":
            errs.append(f"producer_not_pipeline:{oid}")
        if rev not in REVIEWERS:
            errs.append(f"reviewer_not_independent_seat:{oid}")
        if rev == prod:
            errs.append(f"self_reviewed_output:{oid}")
        p_at = parse_ts(e.get("produced_at"))
        r_at = parse_ts(e.get("reviewed_at"))
        for name, val in (("produced_at", p_at), ("reviewed_at", r_at)):
            if val is None:
                errs.append(f"{name}_bad:{oid}")
        if p_at and r_at and r_at < p_at:
            errs.append(f"reviewed_before_produced:{oid}")
        if r_at and declared and r_at > declared:
            errs.append(f"reviewed_after_declared:{oid}")
        if p_at and p_at > now + timedelta(minutes=5):
            errs.append(f"produced_in_future:{oid}")
    for q in sorted(qset, key=lambda x: int(x[1:])):
        if final_per_q[q] == 0:
            pending.append(f"no_final_output:{q}")
        elif final_per_q[q] > 1:
            errs.append(f"multiple_final_outputs:{q}:{final_per_q[q]}")
    if entries:
        for s in sorted(SCOPES - scopes_seen):
            pending.append(f"scope_missing:{s}")
    final_count = sum(1 for e in entries
                      if isinstance(e, dict) and e.get("status") == "final")
    if data.get("declared_entries") != len(entries):
        errs.append("declared_entries_mismatch")
    if data.get("declared_final") != final_count:
        errs.append("declared_final_mismatch")
    if data.get("declared_total_bytes") != total_bytes:
        errs.append("declared_total_bytes_mismatch")
    if data.get("root_hash") != root_hash(entries):
        errs.append("root_hash_mismatch")
    if data.get("manifest_hash") != canon_hash(data, "manifest_hash"):
        errs.append("manifest_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending else "valid_outputs")
    return {"status": status, "errors": errs, "pending": pending,
            "entries": len(entries), "final": final_count,
            "questions": len(qset), "total_bytes": total_bytes,
            "scopes": sorted(scopes_seen), "true_number": "0/31",
            "price": None, "flips_true_number": False}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "OUTPUTS.json"))
    p.add_argument("--inputs", default=None)
    p.add_argument("--max-age-days", type=int, default=7)
    a = p.parse_args(argv)
    path = Path(a.path)
    if not path.exists():
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "outputs": 0,
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 1
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        inputs = json.loads(Path(a.inputs).read_text(encoding="utf-8")) \
            if a.inputs else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"status": "unreadable", "error": type(exc).__name__},
                         ensure_ascii=False))
        return 2
    r = check_outputs(data, max_age_days=a.max_age_days, inputs=inputs)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid_outputs" else 1


if __name__ == "__main__":
    sys.exit(main())
