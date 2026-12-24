#!/usr/bin/env python3
"""Junshi input check: validate INPUTS.json, the per-question input pack.

军师盲测 v2 输入一道闸: source_check 管来源登记, retrieval_check 管
答题前检索事件, dispatch_check 管发题登记; 本件专管 INPUTS.json 本身
——真正喂给军师管线的每题输入包: 每题须有题面 + 至少一件数据/摘录,
四层 scope 齐, 输入冻结后才声明, 评分表/金标/答案类密封件混入即判错
防泄题, 管线不得自备自喂输入. 只存哈希+字节, 明文永不入登记.
只校验, 永不组包/发题/答题/评分/点灯/翻真数:
VALID_INPUTS != 已发题 != 已答对, 真数恒 0/31, price 恒 null.
入仓注意改名 scripts/junshi_input_check.py 防撞名; import 同目录
backup_check/ledger_check, 可选 --sources 互证 source_check.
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
KINDS = {"question_prompt", "data_snapshot", "source_excerpt",
         "system_instruction", "context_note"}
SEALED_KINDS = {"rubric", "gold_answer", "answer_key", "seal",
                "scores", "expected_answer"}
DATA_KINDS = {"data_snapshot", "source_excerpt"}
SCOPES = {"personal", "company", "listed", "national"}
LANG_RE = re.compile(r"^[a-z]{2,3}(-[A-Za-z]{2,4})?$")
ID_RE = re.compile(r"^junshi-blind-v2-inputs-[1-9][0-9]*$")
IN_ID_RE = re.compile(r"^I[1-9][0-9]*$")
Q_RE = re.compile(r"^Q([1-9]|10)$")
SRC_RE = re.compile(r"^S[1-9][0-9]*$")
LEAK_RE = re.compile(r"(rubric|gold|answer_key|expected|sealed|scores)", re.I)
TOP_KEYS = {"set_id", "inputs_id", "declared_at", "declared_by",
            "declared_questions", "entries", "declared_entries",
            "declared_total_bytes", "root_hash", "manifest_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
ENTRY_KEYS = {"input_id", "question_id", "scope", "kind", "item_hash",
              "item_bytes", "language", "source_ref", "prepared_by",
              "prepared_at", "verified_by", "verified_at", "frozen_at",
              "expires_at"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def scan_leak(obj, path=""):
    hits = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if LEAK_RE.search(str(k)):
                hits.append(f"{path}.{k}" if path else str(k))
            hits += scan_leak(v, f"{path}.{k}" if path else str(k))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            hits += scan_leak(v, f"{path}[{i}]")
    return hits


def root_hash(entries):
    lines = []
    for e in entries if isinstance(entries, list) else []:
        if isinstance(e, dict):
            lines.append("{}:{}:{}:{}".format(
                e.get("input_id"), e.get("question_id"),
                e.get("kind"), e.get("item_hash")))
    return hashlib.sha256("\n".join(sorted(lines)).encode()).hexdigest()


def check_inputs(data, as_of=None, max_age_days=7, sources=None):
    errs, pending = [], []
    if not isinstance(data, dict):
        return {"status": "invalid", "errors": ["not_object"],
                "pending": [], "true_number": "0/31", "price": None,
                "flips_true_number": False}
    cred = scan_cred(data)
    if cred:
        errs.append("credential_or_content_fields:" + ",".join(sorted(cred)))
    leak = scan_leak(data)
    if leak:
        errs.append("sealed_leak_fields:" + ",".join(sorted(leak)))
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
    if not ID_RE.match(str(data.get("inputs_id", ""))):
        errs.append("inputs_id_bad")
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
            pending.append("stale_input_pack")
    questions = data.get("declared_questions")
    if not isinstance(questions, list) or not questions \
            or len(set(questions)) != len(questions) \
            or not all(Q_RE.match(str(q)) for q in questions) \
            or questions != sorted(questions, key=lambda q: int(str(q)[1:])):
        errs.append("declared_questions_bad")
        questions = [q for q in questions if Q_RE.match(str(q))] \
            if isinstance(questions, list) else []
    qset = set(questions)
    entries = data.get("entries")
    if not isinstance(entries, list):
        entries = []
        errs.append("entries_not_list")
    if not entries and not errs:
        pending.append("no_inputs_recorded")
    source_ids = None
    if sources is not None:
        import source_check as sc
        sr = sc.check_sources(sources, as_of=now)
        if sr["status"] == "invalid":
            errs.append("sources_registry_invalid")
        source_ids = {e.get("source_id") for e in
                      sources.get("entries", []) if isinstance(e, dict)}
    seen_ids, seen_hash = set(), set()
    total_bytes = 0
    per_q = {q: {"kinds": set(), "scopes": set()} for q in qset}
    scopes_seen = set()
    for e in entries:
        if not isinstance(e, dict):
            errs.append("entry_not_object")
            continue
        ex = set(e) - ENTRY_KEYS
        if ex:
            errs.append("entry_unknown:" + ",".join(sorted(ex)))
        iid = str(e.get("input_id", ""))
        if not IN_ID_RE.match(iid):
            errs.append(f"input_id_bad:{iid or '?'}")
        if iid in seen_ids:
            errs.append(f"input_id_duplicate:{iid}")
        seen_ids.add(iid)
        qid = str(e.get("question_id", ""))
        if qid not in qset:
            errs.append(f"question_undeclared:{iid}:{qid or '?'}")
        kind = e.get("kind")
        if kind in SEALED_KINDS:
            errs.append(f"sealed_input_leak:{iid}:{kind}")
            continue
        if kind not in KINDS:
            errs.append(f"kind_unknown:{iid}")
            continue
        scope = e.get("scope")
        if scope not in SCOPES:
            errs.append(f"scope_unknown:{iid}")
        else:
            scopes_seen.add(scope)
            if qid in per_q:
                per_q[qid]["scopes"].add(scope)
        if qid in per_q:
            per_q[qid]["kinds"].add(kind)
        h = str(e.get("item_hash", ""))
        if not HASH_RE.match(h):
            errs.append(f"item_hash_bad:{iid}")
        if h in seen_hash:
            errs.append(f"item_hash_duplicate:{iid}")
        seen_hash.add(h)
        ib = e.get("item_bytes")
        if not isinstance(ib, int) or isinstance(ib, bool) \
                or not 0 < ib <= 50 * 1024 * 1024:
            errs.append(f"item_bytes_bad:{iid}")
        else:
            total_bytes += ib
        if not LANG_RE.match(str(e.get("language", ""))):
            errs.append(f"language_bad:{iid}")
        ref = e.get("source_ref")
        if kind in DATA_KINDS:
            if not SRC_RE.match(str(ref or "")):
                errs.append(f"source_ref_missing:{iid}")
            elif source_ids is not None and ref not in source_ids:
                errs.append(f"source_ref_unregistered:{iid}:{ref}")
        elif ref is not None:
            errs.append(f"source_ref_not_allowed:{iid}")
        prep, ver = e.get("prepared_by"), e.get("verified_by")
        if prep not in SEATS:
            errs.append(f"preparer_unknown:{iid}")
        if prep == "junshi-pipeline":
            errs.append(f"pipeline_self_fed_input:{iid}")
        if kind == "system_instruction" and prep != "deeprhys-chair":
            errs.append(f"instruction_not_chair:{iid}")
        if ver not in SEATS:
            errs.append(f"verifier_unknown:{iid}")
        if ver == prep:
            errs.append(f"self_verified_input:{iid}")
        p_at = parse_ts(e.get("prepared_at"))
        v_at = parse_ts(e.get("verified_at"))
        f_at = parse_ts(e.get("frozen_at"))
        exp = parse_ts(e.get("expires_at")) if e.get("expires_at") else None
        for name, val in (("prepared_at", p_at), ("verified_at", v_at),
                          ("frozen_at", f_at)):
            if val is None:
                errs.append(f"{name}_bad:{iid}")
        if e.get("expires_at") and exp is None:
            errs.append(f"expires_at_bad:{iid}")
        if kind in DATA_KINDS and not e.get("expires_at"):
            errs.append(f"data_expiry_missing:{iid}")
        if kind not in DATA_KINDS and e.get("expires_at"):
            errs.append(f"expiry_not_allowed:{iid}")
        if p_at and v_at and v_at < p_at:
            errs.append(f"verified_before_prepared:{iid}")
        if v_at and f_at and f_at < v_at:
            errs.append(f"frozen_before_verified:{iid}")
        if f_at and declared and f_at > declared:
            errs.append(f"frozen_after_declared:{iid}")
        if p_at and p_at > now + timedelta(minutes=5):
            errs.append(f"prepared_in_future:{iid}")
        if exp and f_at and exp <= f_at:
            errs.append(f"expires_not_after_frozen:{iid}")
        if exp and exp <= now:
            pending.append(f"input_expired:{iid}")
    for q in sorted(qset, key=lambda x: int(x[1:])):
        kinds = per_q[q]["kinds"]
        if "question_prompt" not in kinds:
            pending.append(f"incomplete_input:{q}:no_prompt")
        if not kinds & DATA_KINDS:
            pending.append(f"incomplete_input:{q}:no_data")
        if len(per_q[q]["scopes"]) > 1:
            errs.append(f"question_scope_mixed:{q}")
    if entries:
        for s in sorted(SCOPES - scopes_seen):
            pending.append(f"scope_missing:{s}")
    if data.get("declared_entries") != len(entries):
        errs.append("declared_entries_mismatch")
    if data.get("declared_total_bytes") != total_bytes:
        errs.append("declared_total_bytes_mismatch")
    if data.get("root_hash") != root_hash(entries):
        errs.append("root_hash_mismatch")
    if data.get("manifest_hash") != canon_hash(data, "manifest_hash"):
        errs.append("manifest_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending else "valid_inputs")
    return {"status": status, "errors": errs, "pending": pending,
            "entries": len(entries), "questions": len(qset),
            "total_bytes": total_bytes, "scopes": sorted(scopes_seen),
            "true_number": "0/31", "price": None,
            "flips_true_number": False}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "INPUTS.json"))
    p.add_argument("--sources", default=None)
    p.add_argument("--max-age-days", type=int, default=7)
    a = p.parse_args(argv)
    try:
        data = json.loads(Path(a.path).read_text(encoding="utf-8"))
        sources = json.loads(Path(a.sources).read_text(encoding="utf-8")) \
            if a.sources else None
    except FileNotFoundError:
        print("HOLD_NOT_RECORDED inputs=0 true=0/31")
        return 1
    except Exception as e:
        print(f"unreadable {type(e).__name__}")
        return 2
    r = check_inputs(data, max_age_days=a.max_age_days, sources=sources)
    print(json.dumps(r, ensure_ascii=False, sort_keys=True))
    return 0 if r["status"] == "valid_inputs" else 1


if __name__ == "__main__":
    raise SystemExit(main())
