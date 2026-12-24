#!/usr/bin/env python3
"""Junshi questions register check.

军师盲测 v2 题册一道闸: 与 letters(信件)/seal_roles(密封角色)/
capability(能力格)分工, 本件专管题目登记册——出题席、能力格、
题面哈希、答案钥匙哈希(只存哈希不存钥匙)、密封/派发状态。
防泄题: 题册不许夹答案钥匙原文, 未派发不许已泄给答题管线,
出题只能六弟席, 密封只能哨兵, 派发只能主席。
只校验, 永不出题/密封/派发/评分/点灯: VALID != 已出题,
真数恒 0/31, price 恒 null, flips 恒 false, 无实件 HOLD。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path

REG_RE = re.compile(r"^junshi-blind-v2-questions-([1-9][0-9]*)$")
Q_RE = re.compile(r"^junshi-question-([1-9][0-9]*)$")
CELL_RE = re.compile(r"^[PGLNX][1-9][0-9]?$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = {"draft", "sealed", "dispatched", "retired"}
DIFFICULTIES = {"easy", "medium", "hard"}
CRED = ("token", "secret", "password", "api_key", "credential",
        "private_key", "passwd")
PLACEHOLDERS = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "questions", "declared_counts", "registry_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
Q_KEYS = {"question_id", "cell", "variant", "topic", "difficulty",
          "question_hash", "question_bytes", "answer_key_hash",
          "author", "authored_at", "status", "sealed_at", "sealed_by",
          "dispatched_at", "dispatched_by", "recipient",
          "contains_answer_key", "leaked_to_pipeline",
          "retired_at", "retired_reason"}
COUNT_KEYS = {"total", "draft", "sealed", "dispatched", "retired"}
FUTURE = timedelta(minutes=5)


def _dt(x):
    if not isinstance(x, str):
        return None
    try:
        d = datetime.fromisoformat(x.replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo else None


def _real(x, minlen=6):
    return (isinstance(x, str) and len(x.strip()) >= minlen
            and x.strip().lower() not in PLACEHOLDERS)


def _cred_keys(obj, path=""):
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if any(c in str(k).lower() for c in CRED):
                found.append(str(k))
            found += _cred_keys(v, path)
    elif isinstance(obj, list):
        for v in obj:
            found += _cred_keys(v, path)
    return found


def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    canon = json.dumps(body, sort_keys=True, ensure_ascii=False,
                       separators=(",", ":")).encode()
    return hashlib.sha256(canon).hexdigest()


def check_registry(reg, as_of=None):
    errors, pending = [], []
    if not isinstance(reg, dict):
        return {"status": "invalid", "errors": ["registry not object"],
                "pending": [], "counts": {}, "flips_true_number": False,
                "price": None, "true_number": "0/31"}
    cred = _cred_keys(reg)
    if cred:
        errors.append(f"credential fields present: {sorted(set(cred))}")
    extra = set(reg) - REG_KEYS
    if extra:
        errors.append(f"unknown registry fields: {sorted(extra)}")
    if reg.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not REG_RE.match(str(reg.get("registry_id") or "")):
        errors.append("registry_id must be junshi-blind-v2-questions-<n>")
    declared = _dt(reg.get("declared_at"))
    if declared is None:
        errors.append("declared_at must be tz-aware timestamp")
    if reg.get("declared_by") not in {"liudi-seat", "deeprhys-chair",
                                      "sentinel"}:
        errors.append("declared_by must be a known seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (questions never flip)")
    if reg.get("price") is not None:
        errors.append("price must be null")
    if reg.get("synthetic"):
        errors.append("synthetic registry never counts")
    if reg.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    now = _dt(as_of) if as_of else declared
    if declared and now and declared > now + FUTURE:
        errors.append("declared_at in future")
    qs = reg.get("questions")
    if not isinstance(qs, list) or not qs:
        errors.append("questions must be non-empty list")
        qs = qs if isinstance(qs, list) else []
    counts = {"total": len(qs)}
    for s in STATUSES:
        counts[s] = sum(1 for q in qs if isinstance(q, dict)
                        and q.get("status") == s)
    seen_id, seen_qh, seen_ak, seen_cell = set(), set(), set(), set()
    for q in qs:
        if not isinstance(q, dict):
            errors.append("question not object")
            continue
        qid = q.get("question_id")
        tag = qid if isinstance(qid, str) else "?"
        extra = set(q) - Q_KEYS
        if extra:
            errors.append(f"{tag}: unknown fields {sorted(extra)}")
        if not Q_RE.match(str(qid or "")):
            errors.append(f"{tag}: question_id must be junshi-question-<n>")
        if qid in seen_id:
            errors.append(f"{tag}: duplicate question_id")
        seen_id.add(qid)
        if not CELL_RE.match(str(q.get("cell") or "")):
            errors.append(f"{tag}: cell must match [PGLNX]<n>")
        variant = q.get("variant")
        if not isinstance(variant, int) or isinstance(variant, bool) \
                or variant < 1:
            errors.append(f"{tag}: variant must be positive int")
        cellkey = (q.get("cell"), variant)
        if cellkey in seen_cell:
            errors.append(f"{tag}: duplicate cell+variant {cellkey}")
        seen_cell.add(cellkey)
        if not _real(q.get("topic")):
            errors.append(f"{tag}: topic must be real text")
        if q.get("difficulty") not in DIFFICULTIES:
            errors.append(f"{tag}: difficulty invalid")
        qh = q.get("question_hash")
        if not HASH_RE.match(str(qh or "")):
            errors.append(f"{tag}: question_hash must be sha256 hex")
        if qh in seen_qh:
            errors.append(f"{tag}: duplicate question_hash (same题凑数)")
        seen_qh.add(qh)
        qb = q.get("question_bytes")
        if not isinstance(qb, int) or isinstance(qb, bool) or qb <= 0:
            errors.append(f"{tag}: question_bytes must be positive int")
        ak = q.get("answer_key_hash")
        if ak is not None:
            if not HASH_RE.match(str(ak)):
                errors.append(f"{tag}: answer_key_hash must be sha256 hex")
            if ak == qh:
                errors.append(f"{tag}: answer_key_hash equals question_hash")
            if ak in seen_ak:
                errors.append(f"{tag}: duplicate answer_key_hash")
            seen_ak.add(ak)
        if q.get("author") != "liudi-seat":
            errors.append(f"{tag}: author must be liudi-seat (六弟出题)")
        authored = _dt(q.get("authored_at"))
        if authored is None:
            errors.append(f"{tag}: authored_at must be tz-aware")
        elif declared and authored > declared + FUTURE:
            errors.append(f"{tag}: authored_at after declared_at")
        if q.get("contains_answer_key") is not False:
            errors.append(f"{tag}: contains_answer_key must be false "
                          "(只存哈希不存钥匙)")
        if q.get("leaked_to_pipeline") is not False:
            errors.append(f"{tag}: leaked_to_pipeline must be false")
        status = q.get("status")
        if status not in STATUSES:
            errors.append(f"{tag}: status invalid")
            continue
        sealed = _dt(q.get("sealed_at"))
        dispatched = _dt(q.get("dispatched_at"))
        retired = _dt(q.get("retired_at"))
        if status == "draft":
            pending.append(qid)
            if q.get("sealed_at") or q.get("dispatched_at"):
                errors.append(f"{tag}: draft must not carry seal/dispatch")
        if status in {"sealed", "dispatched"}:
            if ak is None:
                errors.append(f"{tag}: sealed question needs "
                              "answer_key_hash")
            if sealed is None:
                errors.append(f"{tag}: sealed_at required")
            elif authored and sealed < authored:
                errors.append(f"{tag}: sealed_at before authored_at")
            if q.get("sealed_by") != "sentinel":
                errors.append(f"{tag}: sealed_by must be sentinel")
        if status == "sealed" and q.get("dispatched_at"):
            errors.append(f"{tag}: sealed must not carry dispatched_at")
        if status == "dispatched":
            if dispatched is None:
                errors.append(f"{tag}: dispatched_at required")
            elif sealed and dispatched < sealed:
                errors.append(f"{tag}: dispatched_at before sealed_at")
            if q.get("dispatched_by") != "deeprhys-chair":
                errors.append(f"{tag}: dispatched_by must be chair")
            if q.get("recipient") != "junshi-pipeline":
                errors.append(f"{tag}: recipient must be junshi-pipeline")
        if status != "dispatched" and q.get("recipient") is not None:
            errors.append(f"{tag}: recipient only when dispatched")
        if status == "retired":
            if retired is None:
                errors.append(f"{tag}: retired_at required")
            if not _real(q.get("retired_reason")):
                errors.append(f"{tag}: retired_reason must be real text")
        elif q.get("retired_at") or q.get("retired_reason"):
            errors.append(f"{tag}: retired fields only when retired")
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys must be total/draft/sealed/"
                      "dispatched/retired")
    else:
        for k in COUNT_KEYS:
            v = dc[k]
            if not isinstance(v, int) or isinstance(v, bool):
                errors.append(f"declared_counts.{k} must be int")
            elif v != counts[k]:
                errors.append(f"declared_counts.{k}={v} != derived "
                              f"{counts[k]}")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch (改口防篡改)")
    status = "invalid" if errors else ("pending" if pending else "valid")
    return {"status": status, "errors": errors, "pending": pending,
            "counts": counts, "flips_true_number": False,
            "price": None, "true_number": "0/31"}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", help="registry JSON path")
    ap.add_argument("--as-of")
    a = ap.parse_args(argv)
    if not a.input:
        print(json.dumps({"status": "HOLD_NOT_RECORDED",
                          "note": "no real questions register; dry-run",
                          "flips_true_number": False, "price": None,
                          "true_number": "0/31"}, ensure_ascii=False))
        return 1
    try:
        reg = json.loads(Path(a.input).read_text())
    except Exception as e:
        print(json.dumps({"status": "unreadable", "error": str(e)}))
        return 2
    r = check_registry(reg, as_of=a.as_of)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
