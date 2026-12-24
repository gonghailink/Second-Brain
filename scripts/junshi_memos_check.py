#!/usr/bin/env python3
"""Junshi memos history check: validate directed memo registries.

军师盲测 v2 备忘录登记册历史一道闸: 与 junshi_notes (施工批注,
无收件人) 分工, 本件专管定向备忘——谁发给谁、要不要行动、何时
到期、收件人有没有确认/完成。备忘最危险处仍是泄题: 未解封前
答题管线 (junshi-pipeline) 不许作收件人/抄送, 备忘不许夹答案
钥匙/密封内容。确认与完成只能收件人本人回执, 发件人不许自发
自确认自完成; 已登记备忘不许消失/改口, 回执一经写下不许撤销。
只校验, 永不发备忘/确认/完成/点灯/翻真数: VALID != 已送达,
真数恒 0/31, price 恒 null, 无实件 HOLD_NOT_RECORDED。

册: {set_id, registry_id: junshi-blind-v2-memos-<n>, declared_at,
  declared_by, memos, declared_counts:{total,sent,acknowledged,
  completed,retracted,overdue}, registry_hash, true_number, price}
备忘: {memo_id: junshi-memo-<n>, subject, body_hash, body_bytes,
  stage, cell|null, sender, recipient, cc:[...], sent_at,
  due_at|null, priority, action_required, unblind_at|null,
  contains_answer_key:false, contains_sealed_content:false,
  status: sent|acknowledged|completed|retracted,
  ack_at, ack_by, completed_at, completed_by,
  completion_evidence_hash, retracted_at, retracted_by,
  retract_reason, supersedes_memo_id|null}
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import blocker_check as bc
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
REG_RE = re.compile(r"^junshi-blind-v2-memos-([1-9][0-9]*)$")
MEMO_RE = re.compile(r"^junshi-memo-([1-9][0-9]*)$")
TOP_KEYS = {"set_id", "registries", "true_number", "price",
            "synthetic", "flips_true_number"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "memos", "declared_counts", "registry_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
MEMO_KEYS = {"memo_id", "subject", "body_hash", "body_bytes",
             "stage", "cell", "sender", "recipient", "cc", "sent_at",
             "due_at", "priority", "action_required", "unblind_at",
             "contains_answer_key", "contains_sealed_content",
             "status", "ack_at", "ack_by", "completed_at",
             "completed_by", "completion_evidence_hash",
             "retracted_at", "retracted_by", "retract_reason",
             "supersedes_memo_id"}
STATUSES = {"sent", "acknowledged", "completed", "retracted"}
PRIORITIES = {"normal", "urgent", "critical"}
IDENTITY = ("subject", "body_hash", "body_bytes", "stage", "cell",
            "sender", "recipient", "cc", "sent_at", "due_at",
            "priority", "action_required", "unblind_at",
            "contains_answer_key", "contains_sealed_content",
            "supersedes_memo_id")
RECEIPTS = ("ack_at", "ack_by", "completed_at", "completed_by",
            "completion_evidence_hash", "retracted_at",
            "retracted_by", "retract_reason")
FORWARD = {("sent", "sent"), ("sent", "acknowledged"),
           ("sent", "completed"), ("sent", "retracted"),
           ("acknowledged", "acknowledged"),
           ("acknowledged", "completed"),
           ("acknowledged", "retracted"),
           ("completed", "completed"), ("retracted", "retracted")}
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
                "pending": [], "overdue": [], "counts": {}}
    cred = lc._cred_keys(reg)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(reg) - REG_KEYS
    if extra:
        errors.append(f"unknown registry fields: {sorted(extra)}")
    if reg.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not REG_RE.match(str(reg.get("registry_id") or "")):
        errors.append("registry_id must be junshi-blind-v2-memos-<n>")
    declared = _dt(reg.get("declared_at"))
    if declared is None:
        errors.append("declared_at must be tz-aware timestamp")
    if reg.get("declared_by") not in bc.OWNERS:
        errors.append("declared_by must be a known seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (memos never flip)")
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
    memos = reg.get("memos")
    if not isinstance(memos, list):
        errors.append("memos must be a list")
        memos = []
    seen_ids, seen_bodies, seen_subjects = set(), set(), set()
    counts = {"total": 0, "sent": 0, "acknowledged": 0,
              "completed": 0, "retracted": 0, "overdue": 0}
    pending, overdue = [], []
    for i, m in enumerate(memos):
        tag = f"memos[{i}]"
        if not isinstance(m, dict):
            errors.append(f"{tag} not object")
            continue
        extra = set(m) - MEMO_KEYS
        if extra:
            errors.append(f"{tag} unknown fields: {sorted(extra)}")
        missing = MEMO_KEYS - set(m)
        if missing:
            errors.append(f"{tag} missing fields: {sorted(missing)}")
            continue
        mid = m.get("memo_id")
        if not MEMO_RE.match(str(mid or "")):
            errors.append(f"{tag} memo_id must be junshi-memo-<n>")
        elif mid in seen_ids:
            errors.append(f"{tag} duplicate memo_id {mid}")
        seen_ids.add(mid)
        if not _real(m.get("subject")):
            errors.append(f"{tag} subject must be real text")
        elif (m["subject"].strip(), m.get("recipient")) in seen_subjects:
            errors.append(f"{tag} duplicate subject+recipient")
        seen_subjects.add((str(m.get("subject")).strip(),
                           m.get("recipient")))
        if not lc.HASH_RE.match(str(m.get("body_hash") or "")):
            errors.append(f"{tag} body_hash must be 64-hex")
        elif m["body_hash"] in seen_bodies:
            errors.append(f"{tag} body_hash reused (same memo twice)")
        seen_bodies.add(m.get("body_hash"))
        bb = m.get("body_bytes")
        if not isinstance(bb, int) or isinstance(bb, bool) or bb <= 0:
            errors.append(f"{tag} body_bytes must be positive int")
        if m.get("stage") not in bc.STAGES:
            errors.append(f"{tag} stage must be a known stage")
        if m.get("cell") is not None and m.get("cell") not in lc.CELL_SET:
            errors.append(f"{tag} cell must be a known cell or null")
        sender, recipient = m.get("sender"), m.get("recipient")
        if sender not in bc.OWNERS:
            errors.append(f"{tag} sender must be a known seat")
        if recipient not in bc.OWNERS:
            errors.append(f"{tag} recipient must be a known seat")
        if sender is not None and sender == recipient:
            errors.append(f"{tag} sender must differ from recipient "
                          "(no self-memo receipts)")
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
        due = _dt(m.get("due_at")) if m.get("due_at") is not None else None
        if m.get("due_at") is not None and due is None:
            errors.append(f"{tag} due_at must be tz-aware or null")
        action = m.get("action_required")
        if not isinstance(action, bool):
            errors.append(f"{tag} action_required must be bool")
        elif action and (due is None or (sent is not None and due <= sent)):
            errors.append(f"{tag} action memo requires due_at after "
                          "sent_at")
        elif not action and due is not None:
            errors.append(f"{tag} info memo must not carry due_at")
        if m.get("priority") not in PRIORITIES:
            errors.append(f"{tag} priority unknown")
        if m.get("priority") == "critical":
            if not action:
                errors.append(f"{tag} critical memo must require action")
            if sender not in ("user-helmsman", "deeprhys-chair"):
                errors.append(f"{tag} critical memo only from "
                              "helmsman/chair")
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
        sup = m.get("supersedes_memo_id")
        if sup is not None and (not MEMO_RE.match(str(sup)) or sup == mid):
            errors.append(f"{tag} supersedes_memo_id invalid")
        status = m.get("status")
        if status not in STATUSES:
            errors.append(f"{tag} status unknown: {status!r}")
            continue
        counts["total"] += 1
        counts[status] += 1
        if status in ("sent", "acknowledged"):
            pending.append(mid)
            if due is not None and declared is not None and due < declared:
                counts["overdue"] += 1
                overdue.append(mid)
        ack = _dt(m.get("ack_at")) if m.get("ack_at") is not None else None
        done = _dt(m.get("completed_at")) \
            if m.get("completed_at") is not None else None
        retr = _dt(m.get("retracted_at")) \
            if m.get("retracted_at") is not None else None
        has_ack = any(m.get(k) is not None for k in ("ack_at", "ack_by"))
        has_done = any(m.get(k) is not None for k in
                       ("completed_at", "completed_by",
                        "completion_evidence_hash"))
        has_retr = any(m.get(k) is not None for k in
                       ("retracted_at", "retracted_by", "retract_reason"))
        if status == "sent" and (has_ack or has_done or has_retr):
            errors.append(f"{tag} sent memo carries later receipt")
        if status in ("acknowledged", "completed") or has_ack:
            if ack is None or (sent is not None and ack < sent):
                errors.append(f"{tag} ack_at must be >= sent_at")
            if m.get("ack_by") != recipient:
                errors.append(f"{tag} ack_by must be the recipient "
                              "(sender never self-acknowledges)")
        if status == "completed" or has_done:
            if status != "completed" and status != "retracted":
                errors.append(f"{tag} completion receipt before completed")
            if not action:
                errors.append(f"{tag} info memo cannot be completed "
                              "(acknowledge only)")
            if done is None or (ack is not None and done < ack):
                errors.append(f"{tag} completed_at must be >= ack_at")
            if m.get("completed_by") != recipient:
                errors.append(f"{tag} completed_by must be recipient")
            if not lc.HASH_RE.match(
                    str(m.get("completion_evidence_hash") or "")):
                errors.append(f"{tag} completion_evidence_hash "
                              "must be 64-hex")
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
    by_id = {m.get("memo_id"): m for m in memos if isinstance(m, dict)}
    for m in memos:
        if not isinstance(m, dict):
            continue
        sup = m.get("supersedes_memo_id")
        if sup is not None:
            target = by_id.get(sup)
            if target is None:
                errors.append(f"{m.get('memo_id')} supersedes unknown "
                              f"memo {sup}")
            elif target.get("status") in ("sent", "acknowledged"):
                errors.append(f"{m.get('memo_id')} supersedes still-open "
                              f"memo {sup} (complete/retract first)")
    if reg.get("declared_counts") != counts:
        errors.append(f"declared_counts {reg.get('declared_counts')} "
                      f"!= derived {counts} (hidden/overdue memos?)")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch (registry rewritten?)")
    return {"status": "invalid" if errors else "valid",
            "errors": errors, "pending": pending, "overdue": overdue,
            "counts": counts}


def validate(payload, as_of=None):
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if payload is None:
        return {**base, "status": "HOLD_NOT_RECORDED",
                "errors": ["no memos history (not recorded)"]}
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
    latest_pending, latest_overdue = [], []
    for i, reg in enumerate(regs):
        if not isinstance(reg, dict):
            errors.append(f"registry[{i}] not object")
            continue
        declared = _dt(reg.get("declared_at"))
        res = check_registry(reg, as_of=declared or now)
        if res["status"] == "invalid":
            errors.append(f"registry[{i}] invalid: {res['errors']}")
            continue
        latest_pending, latest_overdue = res["pending"], res["overdue"]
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
        cur = {x["memo_id"]: x for x in reg.get("memos") or []
               if isinstance(x, dict) and x.get("memo_id")}
        for mid, old in prev.items():
            new = cur.get(mid)
            if new is None:
                errors.append(f"{mid} disappeared in registry[{i}] "
                              "(memos never vanish; retract instead)")
                continue
            for f in IDENTITY:
                if new.get(f) != old.get(f):
                    errors.append(f"{mid}: {f} changed across registries "
                                  "(supersede with a new memo)")
            if (old.get("status"), new.get("status")) not in FORWARD:
                errors.append(f"{mid}: status {old.get('status')} -> "
                              f"{new.get('status')} not forward")
            for f in RECEIPTS:
                if old.get(f) is not None and new.get(f) != old.get(f):
                    errors.append(f"{mid}: {f} rewritten in registry[{i}] "
                                  "(receipts immutable)")
        prev = cur
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    last = regs[-1]
    counts = check_registry(
        last, as_of=_dt(last.get("declared_at")) or now)["counts"]
    status = "PENDING_MEMOS_HISTORY" if latest_pending \
        else "VALID_MEMOS_HISTORY"
    return {**base, "status": status, "registries": len(regs),
            "memos": counts["total"], "sent": counts["sent"],
            "acknowledged": counts["acknowledged"],
            "completed": counts["completed"],
            "retracted": counts["retracted"],
            "overdue": latest_overdue, "pending": latest_pending,
            "errors": []}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--history", default=str(ROOT / "MEMOS-HISTORY.json"))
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
    return 0 if res["status"] == "VALID_MEMOS_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
