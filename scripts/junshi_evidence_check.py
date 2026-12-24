#!/usr/bin/env python3
"""Junshi gate evidence register check.
军师盲测 v2 闸门证据册: 与 audits(审计)/meetings(评审会)/
signoffs(签收)分工, 专管每闸有没有新鲜、经他人核验的证据件
(哈希/回读/运行日志), 证据齐 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import timedelta
from pathlib import Path
from datetime import datetime
REG_RE = re.compile(r"^junshi-blind-v2-evidence-([1-9][0-9]*)$")
E_RE = re.compile(r"^junshi-evidence-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
VERIFIERS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
KINDS = {"file_hash", "run_log", "readback", "screenshot_hash"}
STATUSES = {"verified", "pending", "rejected"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "evidence",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
E_KEYS = {"evidence_id", "gate", "kind", "summary", "collector_seat",
          "collected_at", "status", "verifier_seat", "verified_at",
          "content_hash", "reject_reason",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "verified", "pending", "rejected", "stale", "uncovered"}
FRESH_DAYS = 90


def _dt(x):
    if not isinstance(x, str):
        return None
    try:
        d = datetime.fromisoformat(x.replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo else None


def _real(x, n=6):
    return isinstance(x, str) and len(x.strip()) >= n and x.strip().lower() not in PLACE


def _cred(o):
    f = []
    if isinstance(o, dict):
        for k, v in o.items():
            if any(c in str(k).lower() for c in CRED):
                f.append(str(k))
            f += _cred(v)
    elif isinstance(o, list):
        for v in o:
            f += _cred(v)
    return f


def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()


def check_registry(reg):
    errors, uncovered, stale = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "stale_evidence": stale, "counts": counts or {},
                "true_number": "0/31", "lights_lit": 0,
                "price": None, "flips_true_number": False}

    if not isinstance(reg, dict):
        errors.append("registry not object")
        return out("invalid")
    ck = _cred(reg)
    if ck:
        errors.append("credential fields rejected: " + ",".join(sorted(set(ck))))
    if set(reg) != REG_KEYS:
        errors.append(f"registry keys mismatch {sorted(set(reg) ^ REG_KEYS)}")
    if reg.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if not isinstance(reg.get("registry_id"), str) or not REG_RE.match(reg["registry_id"]):
        errors.append("registry_id pattern")
    declared_at = _dt(reg.get("declared_at"))
    if declared_at is None:
        errors.append("declared_at must be tz-aware iso")
    if reg.get("declared_by") not in VERIFIERS:
        errors.append("declared_by must be a human/sentinel seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31")
    if reg.get("price") is not None:
        errors.append("price must be null")
    if reg.get("synthetic") is not False:
        errors.append("synthetic must be false")
    if reg.get("flips_true_number") is not False:
        errors.append("flips_true_number must be false")
    if reg.get("lights_lit") != 0 or isinstance(reg.get("lights_lit"), bool):
        errors.append("lights_lit must be 0")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch")
    items = reg.get("evidence")
    if not isinstance(items, list):
        errors.append("evidence must be list")
        return out("invalid")
    if not items:
        errors.append("no_evidence_record")
        return out("pending", {"total": 0, "verified": 0, "pending": 0,
                                "rejected": 0, "stale": 0, "uncovered": len(GATES)})
    seen_ids, seen_hashes, covered = set(), set(), set()
    counts = {"total": len(items), "verified": 0, "pending": 0,
              "rejected": 0, "stale": 0, "uncovered": 0}
    prev_collected = None
    for e in items:
        if not isinstance(e, dict) or set(e) != E_KEYS:
            errors.append("evidence keys mismatch")
            continue
        eid = e["evidence_id"]
        if not isinstance(eid, str) or not E_RE.match(eid):
            errors.append(f"evidence_id pattern {eid}")
        if eid in seen_ids:
            errors.append(f"duplicate evidence_id {eid}")
        seen_ids.add(eid)
        if e["gate"] not in GATES:
            errors.append(f"{eid} gate invalid")
        if e["kind"] not in KINDS:
            errors.append(f"{eid} kind invalid")
        if not _real(e["summary"]):
            errors.append(f"{eid} summary not real text")
        if e["collector_seat"] not in SEATS:
            errors.append(f"{eid} collector invalid")
        collected = _dt(e["collected_at"])
        if collected is None:
            errors.append(f"{eid} collected_at tz-aware required")
        else:
            if prev_collected and collected < prev_collected:
                errors.append(f"{eid} collected_at order regresses")
            prev_collected = collected
            if declared_at and collected > declared_at:
                errors.append(f"{eid} collected after declared_at")
        if e["contains_answer_key"] is not False or e["contains_sealed_content"] is not False:
            errors.append(f"{eid} sealed/answer content forbidden")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{eid} status invalid")
            continue
        counts[st] += 1
        h = e["content_hash"]
        if not isinstance(h, str) or not HASH_RE.match(h):
            errors.append(f"{eid} content_hash must be 64hex")
        elif h in seen_hashes:
            errors.append(f"{eid} duplicate content_hash")
        else:
            seen_hashes.add(h)
        if st == "verified":
            if e["verifier_seat"] not in VERIFIERS:
                errors.append(f"{eid} verifier must be human/sentinel seat")
            if e["verifier_seat"] == e["collector_seat"]:
                errors.append(f"{eid} self-verification forbidden")
            verified = _dt(e["verified_at"])
            if verified is None:
                errors.append(f"{eid} verified_at tz-aware required")
            elif collected and verified < collected:
                errors.append(f"{eid} verified before collected")
            if e["reject_reason"] is not None:
                errors.append(f"{eid} verified must not carry reject_reason")
            fresh = bool(collected and declared_at and
                         declared_at - collected <= timedelta(days=FRESH_DAYS))
            if not fresh:
                stale.append(eid)
                counts["stale"] += 1
            elif e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "pending":
            if e["verifier_seat"] is not None or e["verified_at"] is not None:
                errors.append(f"{eid} pending must not carry verifier fields")
            if e["reject_reason"] is not None:
                errors.append(f"{eid} pending must not carry reject_reason")
        else:
            if not _real(e["reject_reason"]):
                errors.append(f"{eid} rejected needs real reject_reason")
            if e["verifier_seat"] not in VERIFIERS:
                errors.append(f"{eid} rejecter must be human/sentinel seat")
    uncovered.extend(sorted(GATES - covered))
    counts["uncovered"] = len(uncovered)
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k], bool) or not isinstance(dc[k], int) or dc[k] != counts[k]:
                errors.append(f"declared_counts.{k} mismatch derived {counts[k]}")
    if errors:
        return out("invalid", counts)
    if uncovered or counts["pending"] or counts["rejected"] or stale:
        return out("pending", counts)
    return out("valid", counts)


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("registry", nargs="?")
    a = p.parse_args(argv)
    if not a.registry:
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "true_number": "0/31",
                          "lights_lit": 0, "price": None,
                          "flips_true_number": False}, ensure_ascii=False))
        return 1
    try:
        reg = json.loads(Path(a.registry).read_text())
    except Exception:
        print(json.dumps({"status": "unreadable", "true_number": "0/31",
                          "price": None, "flips_true_number": False}))
        return 2
    r = check_registry(reg)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
