#!/usr/bin/env python3
"""Junshi letters history check: validate formal letter registries.

军师盲测 v2 正式信件登记册历史一道闸: 与 junshi_memos (定向备忘,
确认/完成回执) / junshi_notes (施工批注, 无收件人) 分工, 本件专管
席位间正式信件——开工/交付/销账/提问/回答/裁定/心跳的编号、串线
与回执。信件最危险处仍是泄题与冒名: 未解封前答题管线
(junshi-pipeline) 不许作收件人/抄送, 信件不许夹答案钥匙/密封
内容, 发件席位须在册。家规入闸: 心跳与实质分号 (各自 seq 连续,
缺号=漏信), 已发信不覆盖 (身份字段跨册不改口, 撤回留痕),
提问必有回答 (未答问题明报 pending, 不许只问不答断链)。
只校验, 永不发信/回信/销账/点灯/翻真数: VALID != 已送达,
真数恒 0/31, price 恒 null, 无实件 HOLD_NOT_RECORDED。

册: {set_id, registry_id: junshi-blind-v2-letters-<n>, declared_at,
  declared_by, letters, declared_counts:{total,substance,heartbeat,
  sent,acknowledged,closed,retracted,unanswered,overdue},
  registry_hash, true_number, price}
信: {letter_id: junshi-letter-<n>, thread_id: junshi-thread-<n>,
  letter_class: substance|heartbeat,
  kind: order|report|receipt|question|answer|ruling|heartbeat,
  seq, subject, body_hash, body_bytes, stage, cell|null, sender,
  recipient, cc:[...], sent_at, reply_to_letter_id|null,
  reply_due_at|null, unblind_at|null,
  contains_answer_key:false, contains_sealed_content:false,
  status: sent|acknowledged|closed|retracted,
  ack_at, ack_by, closed_at, closed_by, close_evidence_hash,
  retracted_at, retracted_by, retract_reason}
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import blocker_check as bc
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
REG_RE = re.compile(r"^junshi-blind-v2-letters-([1-9][0-9]*)$")
LETTER_RE = re.compile(r"^junshi-letter-([1-9][0-9]*)$")
THREAD_RE = re.compile(r"^junshi-thread-([1-9][0-9]*)$")
TOP_KEYS = {"set_id", "registries", "true_number", "price",
            "synthetic", "flips_true_number"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "letters", "declared_counts", "registry_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
LETTER_KEYS = {"letter_id", "thread_id", "letter_class", "kind", "seq",
               "subject", "body_hash", "body_bytes", "stage", "cell",
               "sender", "recipient", "cc", "sent_at",
               "reply_to_letter_id", "reply_due_at", "unblind_at",
               "contains_answer_key", "contains_sealed_content",
               "status", "ack_at", "ack_by", "closed_at", "closed_by",
               "close_evidence_hash", "retracted_at", "retracted_by",
               "retract_reason"}
STATUSES = {"sent", "acknowledged", "closed", "retracted"}
CLASSES = {"substance", "heartbeat"}
KINDS = {"order", "report", "receipt", "question", "answer",
         "ruling", "heartbeat"}
CHAIR_KINDS = {"order", "ruling"}
REPLY_KINDS = {"receipt", "answer"}
IDENTITY = ("thread_id", "letter_class", "kind", "seq", "subject",
            "body_hash", "body_bytes", "stage", "cell", "sender",
            "recipient", "cc", "sent_at", "reply_to_letter_id",
            "reply_due_at", "unblind_at", "contains_answer_key",
            "contains_sealed_content")
RECEIPTS = ("ack_at", "ack_by", "closed_at", "closed_by",
            "close_evidence_hash", "retracted_at", "retracted_by",
            "retract_reason")
FORWARD = {("sent", "sent"), ("sent", "acknowledged"),
           ("sent", "closed"), ("sent", "retracted"),
           ("acknowledged", "acknowledged"),
           ("acknowledged", "closed"),
           ("acknowledged", "retracted"),
           ("closed", "closed"), ("retracted", "retracted")}
FUTURE = timedelta(minutes=5)


def _dt(x):
    return bc._dt(x)


def _real(x):
    return bc._real(x)


def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(lc._canon(body)).hexdigest()


def check_registry(reg, as_of=None):
    errors = []
    if not isinstance(reg, dict):
        return {"status": "invalid", "errors": ["registry not object"],
                "pending": [], "unanswered": [], "overdue": [],
                "counts": {}}
    cred = lc._cred_keys(reg)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(reg) - REG_KEYS
    if extra:
        errors.append(f"unknown registry fields: {sorted(extra)}")
    if reg.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not REG_RE.match(str(reg.get("registry_id") or "")):
        errors.append("registry_id must be junshi-blind-v2-letters-<n>")
    declared = _dt(reg.get("declared_at"))
    if declared is None:
        errors.append("declared_at must be tz-aware timestamp")
    if reg.get("declared_by") not in bc.OWNERS:
        errors.append("declared_by must be a known seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (letters never flip)")
    if reg.get("price") is not None:
        errors.append("price must be null")
    if reg.get("synthetic"):
        errors.append("synthetic registry never counts")
    if reg.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    now = as_of or datetime.now(timezone.utc)
    if isinstance(now, str):
        now = _dt(now) or datetime.now(timezone.utc)
    if declared is not None and declared > now + FUTURE:
        errors.append("declared_at in the future")
    letters = reg.get("letters")
    if not isinstance(letters, list):
        errors.append("letters must be a list")
        letters = []
    seen_ids, seen_bodies, seen_subjects = set(), set(), set()
    seqs = {}
    counts = {"total": 0, "substance": 0, "heartbeat": 0, "sent": 0,
              "acknowledged": 0, "closed": 0, "retracted": 0,
              "unanswered": 0, "overdue": 0}
    pending, overdue = [], []
    by_id = {}
    for i, m in enumerate(letters):
        tag = f"letters[{i}]"
        if not isinstance(m, dict):
            errors.append(f"{tag} not object")
            continue
        extra = set(m) - LETTER_KEYS
        if extra:
            errors.append(f"{tag} unknown fields: {sorted(extra)}")
        missing = LETTER_KEYS - set(m)
        if missing:
            errors.append(f"{tag} missing fields: {sorted(missing)}")
            continue
        lid = m.get("letter_id")
        if not LETTER_RE.match(str(lid or "")):
            errors.append(f"{tag} letter_id must be junshi-letter-<n>")
        elif lid in seen_ids:
            errors.append(f"{tag} duplicate letter_id {lid}")
        seen_ids.add(lid)
        by_id[lid] = m
        if not THREAD_RE.match(str(m.get("thread_id") or "")):
            errors.append(f"{tag} thread_id must be junshi-thread-<n>")
        lclass, kind = m.get("letter_class"), m.get("kind")
        if lclass not in CLASSES:
            errors.append(f"{tag} letter_class unknown")
        if kind not in KINDS:
            errors.append(f"{tag} kind unknown")
        if (lclass == "heartbeat") != (kind == "heartbeat"):
            errors.append(f"{tag} heartbeat class/kind must pair "
                          "(heartbeat and substance numbered apart)")
        sender, recipient = m.get("sender"), m.get("recipient")
        seq = m.get("seq")
        if not isinstance(seq, int) or isinstance(seq, bool) or seq <= 0:
            errors.append(f"{tag} seq must be positive int")
        elif lclass in CLASSES and sender in bc.OWNERS:
            seqs.setdefault((sender, lclass), []).append(seq)
        if not _real(m.get("subject")):
            errors.append(f"{tag} subject must be real text")
        elif (m["subject"].strip(), recipient) in seen_subjects:
            errors.append(f"{tag} duplicate subject+recipient")
        seen_subjects.add((str(m.get("subject")).strip(), recipient))
        if not lc.HASH_RE.match(str(m.get("body_hash") or "")):
            errors.append(f"{tag} body_hash must be 64-hex")
        elif m["body_hash"] in seen_bodies:
            errors.append(f"{tag} body_hash reused (same letter twice)")
        seen_bodies.add(m.get("body_hash"))
        bb = m.get("body_bytes")
        if not isinstance(bb, int) or isinstance(bb, bool) or bb <= 0:
            errors.append(f"{tag} body_bytes must be positive int")
        if m.get("stage") not in bc.STAGES:
            errors.append(f"{tag} stage must be a known stage")
        if m.get("cell") is not None and m.get("cell") not in lc.CELL_SET:
            errors.append(f"{tag} cell must be a known cell or null")
        if sender not in bc.OWNERS:
            errors.append(f"{tag} sender must be a known seat "
                          "(no impersonated letters)")
        if recipient not in bc.OWNERS:
            errors.append(f"{tag} recipient must be a known seat")
        if sender is not None and sender == recipient:
            errors.append(f"{tag} sender must differ from recipient")
        if kind in CHAIR_KINDS and sender not in (
                "user-helmsman", "deeprhys-chair"):
            errors.append(f"{tag} {kind} only from helmsman/chair")
        cc = m.get("cc")
        if not isinstance(cc, list) or len(cc) != len(set(cc)) \
                or any(c not in bc.OWNERS for c in cc) \
                or sender in cc or recipient in cc:
            errors.append(f"{tag} cc must be distinct known seats "
                          "excluding sender/recipient")
            cc = cc if isinstance(cc, list) else []
        sent = _dt(m.get("sent_at"))
        if sent is None:
            errors.append(f"{tag} sent_at must be tz-aware timestamp")
        elif declared is not None and sent > declared:
            errors.append(f"{tag} sent_at after declared_at")
        due = _dt(m.get("reply_due_at")) \
            if m.get("reply_due_at") is not None else None
        if m.get("reply_due_at") is not None and due is None:
            errors.append(f"{tag} reply_due_at must be tz-aware or null")
        if kind in ("question", "order"):
            if due is None or (sent is not None and due <= sent):
                errors.append(f"{tag} {kind} requires reply_due_at "
                              "after sent_at")
        elif due is not None:
            errors.append(f"{tag} {kind} must not carry reply_due_at")
        if m.get("contains_answer_key") is not False:
            errors.append(f"{tag} contains_answer_key must be false")
        if m.get("contains_sealed_content") is not False:
            errors.append(f"{tag} contains_sealed_content must be false")
        unblind = _dt(m.get("unblind_at")) \
            if m.get("unblind_at") is not None else None
        if m.get("unblind_at") is not None and unblind is None:
            errors.append(f"{tag} unblind_at must be tz-aware or null")
        audience = {recipient} | set(cc)
        if "junshi-pipeline" in audience and (
                unblind is None or (sent is not None and unblind > sent)):
            errors.append(f"{tag} pipeline addressed before unblind "
                          "(blind leak)")
        reply_to = m.get("reply_to_letter_id")
        if kind in REPLY_KINDS and reply_to is None:
            errors.append(f"{tag} {kind} must reply_to a letter")
        if reply_to is not None and (
                not LETTER_RE.match(str(reply_to)) or reply_to == lid):
            errors.append(f"{tag} reply_to_letter_id invalid")
        status = m.get("status")
        if status not in STATUSES:
            errors.append(f"{tag} status unknown: {status!r}")
            continue
        counts["total"] += 1
        if lclass in CLASSES:
            counts[lclass] += 1
        counts[status] += 1
        if status in ("sent", "acknowledged"):
            pending.append(lid)
            if due is not None and declared is not None and due < declared:
                counts["overdue"] += 1
                overdue.append(lid)
        ack = _dt(m.get("ack_at")) if m.get("ack_at") is not None else None
        closed = _dt(m.get("closed_at")) \
            if m.get("closed_at") is not None else None
        retr = _dt(m.get("retracted_at")) \
            if m.get("retracted_at") is not None else None
        has_ack = any(m.get(k) is not None for k in ("ack_at", "ack_by"))
        has_closed = any(m.get(k) is not None for k in
                         ("closed_at", "closed_by",
                          "close_evidence_hash"))
        has_retr = any(m.get(k) is not None for k in
                       ("retracted_at", "retracted_by", "retract_reason"))
        if status == "sent" and (has_ack or has_closed or has_retr):
            errors.append(f"{tag} sent letter carries later receipt")
        if status in ("acknowledged", "closed") or has_ack:
            if ack is None or (sent is not None and ack < sent):
                errors.append(f"{tag} ack_at must be >= sent_at")
            if m.get("ack_by") != recipient:
                errors.append(f"{tag} ack_by must be the recipient "
                              "(sender never self-acknowledges)")
        if status == "closed" or has_closed:
            if status != "closed" and status != "retracted":
                errors.append(f"{tag} close receipt before closed")
            if lclass == "heartbeat":
                errors.append(f"{tag} heartbeat cannot be closed "
                              "(acknowledge only)")
            if closed is None or (ack is not None and closed < ack):
                errors.append(f"{tag} closed_at must be >= ack_at")
            if m.get("closed_by") != recipient:
                errors.append(f"{tag} closed_by must be recipient")
            if not lc.HASH_RE.match(
                    str(m.get("close_evidence_hash") or "")):
                errors.append(f"{tag} close_evidence_hash must be 64-hex")
        if status == "retracted" or has_retr:
            if status != "retracted":
                errors.append(f"{tag} retract receipt before retracted")
            if retr is None or (sent is not None and retr < sent):
                errors.append(f"{tag} retracted_at must be >= sent_at")
            if m.get("retracted_by") not in (sender, "deeprhys-chair",
                                             "user-helmsman"):
                errors.append(f"{tag} retracted_by must be sender/"
                              "chair/helmsman")
            if not _real(m.get("retract_reason")):
                errors.append(f"{tag} retract_reason must be real text")
    for (sender, lclass), nums in sorted(seqs.items()):
        if sorted(nums) != list(range(1, len(nums) + 1)):
            errors.append(f"{sender}/{lclass} seq {sorted(nums)} not "
                          "contiguous from 1 (missing or overwritten "
                          "letter)")
    answered = set()
    for m in letters:
        if not isinstance(m, dict):
            continue
        reply_to = m.get("reply_to_letter_id")
        if reply_to is None:
            continue
        target = by_id.get(reply_to)
        lid = m.get("letter_id")
        if target is None:
            errors.append(f"{lid} replies to unknown letter {reply_to}")
            continue
        if m.get("thread_id") != target.get("thread_id"):
            errors.append(f"{lid} reply leaves thread of {reply_to}")
        if m.get("sender") != target.get("recipient"):
            errors.append(f"{lid} reply sender must be original "
                          "recipient")
        if m.get("recipient") != target.get("sender"):
            errors.append(f"{lid} reply recipient must be original "
                          "sender")
        tsent, msent = _dt(target.get("sent_at")), _dt(m.get("sent_at"))
        if tsent is not None and msent is not None and msent < tsent:
            errors.append(f"{lid} reply sent before {reply_to}")
        if m.get("kind") == "answer":
            if target.get("kind") != "question":
                errors.append(f"{lid} answer must reply to a question")
            elif m.get("status") != "retracted":
                answered.add(reply_to)
    unanswered = [m["letter_id"] for m in letters
                  if isinstance(m, dict) and m.get("kind") == "question"
                  and m.get("status") != "retracted"
                  and m.get("letter_id") not in answered]
    counts["unanswered"] = len(unanswered)
    if reg.get("declared_counts") != counts:
        errors.append(f"declared_counts {reg.get('declared_counts')} "
                      f"!= derived {counts} (hidden/unanswered "
                      "letters?)")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch (registry rewritten?)")
    return {"status": "invalid" if errors else "valid",
            "errors": errors, "pending": pending,
            "unanswered": unanswered, "overdue": overdue,
            "counts": counts}


def validate(payload, as_of=None):
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if payload is None:
        return {**base, "status": "HOLD_NOT_RECORDED",
                "errors": ["no letters history (not recorded)"]}
    if not isinstance(payload, dict):
        return {**base, "status": "INVALID",
                "errors": ["payload not object"]}
    errors = []
    cred = lc._cred_keys(payload)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(payload) - TOP_KEYS
    if extra:
        errors.append(f"unknown top fields: {sorted(extra)}")
    if payload.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if payload.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (history never flips)")
    if payload.get("price") is not None:
        errors.append("price must be null")
    if payload.get("synthetic"):
        errors.append("synthetic history never counts")
    if payload.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    regs = payload.get("registries")
    if not isinstance(regs, list) or not regs:
        errors.append("registries must be a non-empty list")
        regs = []
    now = as_of or datetime.now(timezone.utc)
    if isinstance(now, str):
        now = _dt(now) or datetime.now(timezone.utc)
    prev_num, prev_declared, prev = None, None, {}
    latest_pending, latest_unanswered, latest_overdue = [], [], []
    for i, reg in enumerate(regs):
        if not isinstance(reg, dict):
            errors.append(f"registry[{i}] not object")
            continue
        declared = _dt(reg.get("declared_at"))
        res = check_registry(reg, as_of=declared or now)
        if res["status"] == "invalid":
            errors.append(f"registry[{i}] invalid: {res['errors']}")
            continue
        latest_pending = res["pending"]
        latest_unanswered = res["unanswered"]
        latest_overdue = res["overdue"]
        m = REG_RE.match(str(reg.get("registry_id") or ""))
        num = int(m.group(1)) if m else None
        if prev_num is not None and num is not None and num <= prev_num:
            errors.append(f"registry[{i}] number not increasing")
        prev_num = num if num is not None else prev_num
        if declared is not None and declared > now + FUTURE:
            errors.append(f"registry[{i}] declared_at in the future")
        if prev_declared is not None and declared is not None \
                and declared <= prev_declared:
            errors.append(f"registry[{i}] declared_at not increasing")
        prev_declared = declared or prev_declared
        cur = {x["letter_id"]: x for x in reg.get("letters") or []
               if isinstance(x, dict) and x.get("letter_id")}
        for lid, old in prev.items():
            new = cur.get(lid)
            if new is None:
                errors.append(f"{lid} disappeared in registry[{i}] "
                              "(letters never vanish; retract instead)")
                continue
            for f in IDENTITY:
                if new.get(f) != old.get(f):
                    errors.append(f"{lid}: {f} changed across registries "
                                  "(sent letters never overwritten)")
            if (old.get("status"), new.get("status")) not in FORWARD:
                errors.append(f"{lid}: status {old.get('status')} -> "
                              f"{new.get('status')} not forward")
            for f in RECEIPTS:
                if old.get(f) is not None and new.get(f) != old.get(f):
                    errors.append(f"{lid}: {f} rewritten in registry[{i}] "
                                  "(receipts immutable)")
        prev = cur
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    last = regs[-1]
    counts = check_registry(
        last, as_of=_dt(last.get("declared_at")) or now)["counts"]
    status = "PENDING_LETTERS_HISTORY" if (
        latest_pending or latest_unanswered) else "VALID_LETTERS_HISTORY"
    return {**base, "status": status, "registries": len(regs),
            "letters": counts["total"],
            "substance": counts["substance"],
            "heartbeat": counts["heartbeat"], "sent": counts["sent"],
            "acknowledged": counts["acknowledged"],
            "closed": counts["closed"],
            "retracted": counts["retracted"],
            "unanswered": latest_unanswered, "overdue": latest_overdue,
            "pending": latest_pending, "errors": []}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--history", default=str(ROOT / "LETTERS-HISTORY.json"))
    ap.add_argument("--as-of")
    a = ap.parse_args(argv)
    try:
        payload = (json.loads(Path(a.history).read_text(encoding="utf-8"))
                   if Path(a.history).exists() else None)
        res = validate(payload, as_of=a.as_of)
    except (OSError, ValueError) as e:
        print(json.dumps({"status": "UNREADABLE", "error": str(e),
                          "true_number": "0/31", "price": None}))
        return 2
    print(json.dumps(res, ensure_ascii=False, sort_keys=True))
    return 0 if res["status"] == "VALID_LETTERS_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
