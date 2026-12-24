#!/usr/bin/env python3
"""Junshi gate follow-up action register check.
军师盲测 v2 闸门跟进事项册: 与 deadlines(期限)/queues(积压)/
escalations(升级)/audits(审计发现) 分工, 专管审计/缺口/演练/事故
派生的跟进动作有没有责任席、到期日、独立核验闭环, 逾期不许藏。
跟进闭环 != 已点灯, lights_lit 恒 0, 真数恒 0/31, price null,
flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-followups-([1-9][0-9]*)$")
F_RE = re.compile(r"^junshi-followup-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
SOURCES = {"audit", "gap", "drill", "incident"}
STATUSES = {"open", "closed", "cancelled"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "followups",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
F_KEYS = {"followup_id", "gate", "source_kind", "action", "owner_seat",
          "verifier_seat", "opened_at", "due_at", "status", "closed_at",
          "evidence_hash", "cancel_reason", "cancelled_by",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "open", "closed", "cancelled", "overdue", "late_closed", "uncovered"}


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
    errors, uncovered, overdue = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "overdue_followups": overdue, "counts": counts or {},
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
        errors.append("set_id must junshi-blind-v2")
    if not isinstance(reg.get("registry_id"), str) or not REG_RE.match(reg["registry_id"]):
        errors.append("registry_id bad")
    declared = _dt(reg.get("declared_at"))
    if not declared:
        errors.append("declared_at bad")
    elif declared > datetime.now(declared.tzinfo) + timedelta(minutes=5):
        errors.append("declared_at future")
    if reg.get("declared_by") not in SEATS - {"junshi-pipeline"}:
        errors.append("declared_by bad seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must 0/31")
    if reg.get("price") is not None:
        errors.append("price must null")
    if reg.get("flips_true_number") is not False:
        errors.append("flips_true_number must false")
    if reg.get("lights_lit") != 0 or isinstance(reg.get("lights_lit"), bool):
        errors.append("lights_lit must 0")
    if reg.get("synthetic") is True:
        errors.append("synthetic never counts")
    elif reg.get("synthetic") is not False:
        errors.append("synthetic must false")
    items = reg.get("followups")
    if not isinstance(items, list) or not items:
        errors.append("no_followups_record")
        return out("invalid")
    ids, hashes, covered, prev = set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(items)
    for a in items:
        if not isinstance(a, dict):
            errors.append("followup not object")
            continue
        if set(a) != F_KEYS:
            errors.append(f"followup keys mismatch {sorted(set(a) ^ F_KEYS)}")
        m = F_RE.match(a["followup_id"]) if isinstance(a.get("followup_id"), str) else None
        if not m:
            errors.append("followup_id bad")
            continue
        n, fid = int(m.group(1)), a["followup_id"]
        if fid in ids:
            errors.append("duplicate followup_id " + fid)
        ids.add(fid)
        if n <= prev:
            errors.append("followup ids must strictly increase")
        prev = n
        gate = a.get("gate")
        if gate not in GATES:
            errors.append(fid + " gate bad")
        if a.get("source_kind") not in SOURCES:
            errors.append(fid + " source_kind bad")
        if not _real(a.get("action")):
            errors.append(fid + " action not real")
        if a.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(fid + " owner_seat bad seat")
        if a.get("verifier_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(fid + " verifier_seat bad seat")
        if a.get("owner_seat") == a.get("verifier_seat"):
            errors.append(fid + " verifier must not verify own followup")
        if a.get("contains_answer_key") is not False:
            errors.append(fid + " contains_answer_key must false")
        if a.get("contains_sealed_content") is not False:
            errors.append(fid + " contains_sealed_content must false")
        opened, due = _dt(a.get("opened_at")), _dt(a.get("due_at"))
        if not opened:
            errors.append(fid + " opened_at bad")
        elif declared and opened > declared:
            errors.append(fid + " opened_at after declared_at")
        if not due:
            errors.append(fid + " due_at bad")
        elif opened and due <= opened:
            errors.append(fid + " due_at must be after opened_at")
        st = a.get("status")
        if st not in STATUSES:
            errors.append(fid + " status bad")
            continue
        counts[st] += 1
        if st == "open":
            if a.get("closed_at") is not None or a.get("evidence_hash") is not None:
                errors.append(fid + " open must not carry closure fields")
            if a.get("cancel_reason") is not None or a.get("cancelled_by") is not None:
                errors.append(fid + " open must not carry cancel fields")
            if due and declared and due < declared:
                overdue.append(fid)
            if gate in GATES:
                covered.add(gate)
        elif st == "closed":
            if a.get("cancel_reason") is not None or a.get("cancelled_by") is not None:
                errors.append(fid + " closed must not carry cancel fields")
            closed = _dt(a.get("closed_at"))
            if not closed:
                errors.append(fid + " closed_at bad")
            else:
                if opened and closed < opened:
                    errors.append(fid + " closed_at before opened_at")
                if declared and closed > declared:
                    errors.append(fid + " closed_at after declared_at")
                if due and closed > due:
                    counts["late_closed"] += 1
            eh = a.get("evidence_hash")
            if not isinstance(eh, str) or not HASH_RE.match(eh):
                errors.append(fid + " evidence_hash must 64hex")
            elif eh in hashes:
                errors.append(fid + " duplicate evidence_hash")
            else:
                hashes.add(eh)
            if gate in GATES:
                covered.add(gate)
        else:  # cancelled: 取消不算覆盖, 须主席/掌舵人且非责任席自取消
            if a.get("closed_at") is not None or a.get("evidence_hash") is not None:
                errors.append(fid + " cancelled must not carry closure fields")
            if not _real(a.get("cancel_reason")):
                errors.append(fid + " cancelled needs real cancel_reason")
            if a.get("cancelled_by") not in ("deeprhys-chair", "user-helmsman"):
                errors.append(fid + " cancelled_by must be chair or helmsman")
            elif a.get("cancelled_by") == a.get("owner_seat"):
                errors.append(fid + " owner must not cancel own followup")
    uncovered = sorted(GATES - covered)
    counts["overdue"] = len(overdue)
    counts["uncovered"] = len(uncovered)
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k], bool) or dc[k] != counts[k]:
                errors.append(f"declared {k} {dc[k]} != derived {counts[k]}")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch")
    if errors:
        return out("invalid", counts)
    if counts["open"] or uncovered:
        return out("pending", counts)
    return out("ok", counts)


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?")
    a = p.parse_args(argv)
    if not a.path:
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "true_number": "0/31",
                          "lights_lit": 0, "price": None,
                          "flips_true_number": False}, ensure_ascii=False))
        return 1
    try:
        reg = json.loads(Path(a.path).read_text())
    except Exception as e:
        print(json.dumps({"status": "unreadable", "error": str(e)}))
        return 2
    r = check_registry(reg)
    print(json.dumps(r, ensure_ascii=False, indent=2))
    return 0 if r["status"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
