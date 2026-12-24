#!/usr/bin/env python3
"""Junshi gate notification register check.
军师盲测 v2 闸门通知册: 与 letters(信件)/alerts(警报)/
handoffs(交接)分工, 专管每闸状态变更通知的登记:
通知须真发真达、收件席确认, 禁未发冒充已通知,
禁流水线自发自收。通知齐 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-notifications-([1-9][0-9]*)$")
N_RE = re.compile(r"^junshi-notification-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
KINDS = {"gate_opened", "gate_blocked", "gate_passed", "gate_failed", "review_requested"}
STATUSES = {"sent", "acknowledged", "failed", "queued"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "notifications",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
N_KEYS = {"notification_id", "gate", "kind", "status", "sent_by", "sent_at",
          "recipients", "acknowledged_by", "acknowledged_at", "failure_reason",
          "body_hash", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "sent", "acknowledged", "failed", "queued", "uncovered"}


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


def _hash(o):
    return hashlib.sha256(json.dumps(o, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()


def check(reg):
    errs, pend = [], []
    if not isinstance(reg, dict):
        return {"ok": False, "errors": ["registry_not_object"], "pending": [],
                "true_number": "0/31", "price": None, "flips_true_number": False,
                "lights_lit": 0}
    if set(reg) - REG_KEYS:
        errs.append("unknown_registry_keys:" + ",".join(sorted(set(reg) - REG_KEYS)))
    if _cred(reg):
        errs.append("credential_fields:" + ",".join(sorted(set(_cred(reg)))))
    if not (isinstance(reg.get("set_id"), str) and REG_RE.match(reg["set_id"])):
        errs.append("bad_set_id")
    if not _real(reg.get("registry_id"), 4):
        errs.append("bad_registry_id")
    declared = _dt(reg.get("declared_at"))
    if declared is None:
        errs.append("bad_declared_at")
    if reg.get("declared_by") not in SEATS:
        errs.append("bad_declared_by")
    if reg.get("true_number") != "0/31":
        errs.append("true_number_must_be_0/31")
    if reg.get("price") is not None:
        errs.append("price_must_be_null")
    if reg.get("flips_true_number") is not False:
        errs.append("flips_must_be_false")
    if reg.get("lights_lit") != 0 or isinstance(reg.get("lights_lit"), bool):
        errs.append("lights_lit_must_be_0")
    if reg.get("synthetic") is True:
        errs.append("synthetic_never_counts")
    items = reg.get("notifications")
    if not isinstance(items, list):
        errs.append("notifications_not_list")
        items = []
    if not items:
        pend.append("no_notification_record")
    seen_ids, seen_hashes, covered = set(), set(), set()
    counts = {"total": len(items), "sent": 0, "acknowledged": 0, "failed": 0, "queued": 0}
    prev_sent = None
    for it in items:
        if not isinstance(it, dict):
            errs.append("notification_not_object")
            continue
        nid = it.get("notification_id")
        tag = nid if isinstance(nid, str) else "?"
        if set(it) - N_KEYS:
            errs.append(f"{tag}:unknown_keys")
        if not (isinstance(nid, str) and N_RE.match(nid)):
            errs.append(f"{tag}:bad_notification_id")
        elif nid in seen_ids:
            errs.append(f"{tag}:duplicate_id")
        seen_ids.add(nid)
        if it.get("gate") not in GATES:
            errs.append(f"{tag}:bad_gate")
        if it.get("kind") not in KINDS:
            errs.append(f"{tag}:bad_kind")
        status = it.get("status")
        if status not in STATUSES:
            errs.append(f"{tag}:bad_status")
        else:
            counts[status] += 1
        if it.get("sent_by") not in SEATS:
            errs.append(f"{tag}:bad_sent_by")
        if it.get("sent_by") == "junshi-pipeline":
            errs.append(f"{tag}:pipeline_must_not_notify")
        recips = it.get("recipients")
        if not isinstance(recips, list) or not recips or len(set(recips)) != len(recips) \
                or any(r not in SEATS for r in recips):
            errs.append(f"{tag}:bad_recipients")
            recips = []
        if it.get("sent_by") in recips and len(recips) == 1:
            errs.append(f"{tag}:self_only_notification")
        if "junshi-pipeline" in recips:
            errs.append(f"{tag}:pipeline_must_not_receive")
        sent = _dt(it.get("sent_at")) if it.get("sent_at") is not None else None
        ack = _dt(it.get("acknowledged_at")) if it.get("acknowledged_at") is not None else None
        if status in ("sent", "acknowledged", "failed"):
            if sent is None:
                errs.append(f"{tag}:sent_at_required")
            elif declared and sent > declared:
                errs.append(f"{tag}:sent_after_declared")
            elif prev_sent and sent < prev_sent:
                errs.append(f"{tag}:sent_at_out_of_order")
            if sent:
                prev_sent = sent
        if status == "queued":
            if it.get("sent_at") is not None or it.get("acknowledged_by") is not None \
                    or it.get("acknowledged_at") is not None:
                errs.append(f"{tag}:queued_must_not_claim_sent")
            pend.append(f"{tag}:queued_not_sent")
        if status == "acknowledged":
            if it.get("acknowledged_by") not in recips:
                errs.append(f"{tag}:acker_must_be_recipient")
            if ack is None or (sent and ack < sent):
                errs.append(f"{tag}:bad_acknowledged_at")
            if declared and ack and ack > declared:
                errs.append(f"{tag}:ack_after_declared")
            if it.get("gate") in GATES:
                covered.add(it["gate"])
        elif status == "sent":
            if it.get("acknowledged_by") is not None or it.get("acknowledged_at") is not None:
                errs.append(f"{tag}:sent_must_not_claim_ack")
            pend.append(f"{tag}:awaiting_ack")
        if status == "failed":
            if not _real(it.get("failure_reason")):
                errs.append(f"{tag}:failure_reason_required")
            pend.append(f"{tag}:delivery_failed")
        elif it.get("failure_reason") is not None:
            errs.append(f"{tag}:failure_reason_only_when_failed")
        bh = it.get("body_hash")
        if not (isinstance(bh, str) and HASH_RE.match(bh)):
            errs.append(f"{tag}:bad_body_hash")
        elif bh in seen_hashes:
            errs.append(f"{tag}:duplicate_body_hash")
        seen_hashes.add(bh)
        if it.get("contains_answer_key") is not False:
            errs.append(f"{tag}:contains_answer_key_must_be_false")
        if it.get("contains_sealed_content") is not False:
            errs.append(f"{tag}:contains_sealed_content_must_be_false")
    uncovered = sorted(GATES - covered)
    counts["uncovered"] = len(uncovered)
    if uncovered and items:
        pend.append("uncovered_gates:" + ",".join(uncovered))
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errs.append("bad_declared_counts_keys")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k], bool) or dc[k] != counts[k]:
                errs.append(f"declared_count_mismatch:{k}")
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    if reg.get("registry_hash") != _hash(body):
        errs.append("registry_hash_mismatch")
    return {"ok": not errs and not pend, "errors": errs, "pending": pend,
            "counts": counts, "uncovered_gates": uncovered,
            "true_number": "0/31", "price": None, "flips_true_number": False,
            "lights_lit": 0}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?")
    a = p.parse_args(argv)
    if not a.path:
        print(json.dumps({"ok": False, "pending": ["HOLD_NOT_RECORDED"],
                          "true_number": "0/31", "price": None,
                          "flips_true_number": False, "lights_lit": 0},
                         ensure_ascii=False))
        return 1
    try:
        reg = json.loads(Path(a.path).read_text(encoding="utf-8"))
    except Exception:
        print(json.dumps({"ok": False, "errors": ["unreadable"]}, ensure_ascii=False))
        return 2
    r = check(reg)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
