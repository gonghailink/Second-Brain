#!/usr/bin/env python3
"""Junshi handoffs register check.

军师盲测 v2 交接一道闸: 与 letters(正式信件)/milestones(里程碑)/
questions(题册)分工, 本件专管席位间实物交接登记册——谁把哪件
实物(角色册/密封件/题册/答卷/评分/判定/证据/登记册)以哈希形式
交给谁、何时交、对方是否本人确认接收/拒收/退回。
交接 accepted != 已点灯: lights_lit 恒 0, 真数恒 0/31,
price 恒 null, flips 恒 false, 无实件 HOLD。只校验, 不交接。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path

REG_RE = re.compile(r"^junshi-blind-v2-handoffs-([1-9][0-9]*)$")
H_RE = re.compile(r"^junshi-handoff-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = {"offered", "accepted", "rejected", "returned",
            "superseded"}
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel",
         "junshi-pipeline", "user-helmsman"}
KINDS = {"roles", "seal", "questions", "answers", "scores",
         "verdict", "evidence", "registry"}
# 实物只能由其责任席交出, 防冒名交接
KIND_FROM = {"seal": "sentinel", "questions": "liudi-seat",
             "answers": "junshi-pipeline",
             "verdict": "deeprhys-chair"}
# 题册/密封件永不交到答题管线手里, 防泄题
NO_PIPELINE = {"seal", "questions"}
CRED = ("token", "secret", "password", "api_key", "credential",
        "private_key", "passwd")
PLACEHOLDERS = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "handoffs", "declared_counts", "registry_hash",
            "true_number", "price", "synthetic",
            "flips_true_number", "lights_lit"}
H_KEYS = {"handoff_id", "title", "artifact_kind", "from_seat",
          "to_seat", "handed_at", "artifact_hash", "status",
          "ack_at", "ack_by", "reason", "contains_answer_key",
          "contains_sealed_content"}
COUNT_KEYS = {"total", "offered", "accepted", "rejected",
              "returned", "superseded", "overdue_unacked"}
FUTURE = timedelta(minutes=5)
ACK_WINDOW = timedelta(hours=48)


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


def _cred_keys(obj):
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if any(c in str(k).lower() for c in CRED):
                found.append(str(k))
            found += _cred_keys(v)
    elif isinstance(obj, list):
        for v in obj:
            found += _cred_keys(v)
    return found


def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    canon = json.dumps(body, sort_keys=True, ensure_ascii=False,
                       separators=(",", ":")).encode()
    return hashlib.sha256(canon).hexdigest()


def _base(errors, pending, overdue, counts):
    return {"status": "invalid" if errors else
            ("pending" if pending else "valid"),
            "errors": errors, "pending": pending,
            "overdue_unacked": overdue, "counts": counts,
            "flips_true_number": False, "price": None,
            "true_number": "0/31", "lights_lit": 0}


def check_registry(reg, as_of=None):
    errors, pending, overdue = [], [], []
    if not isinstance(reg, dict):
        return _base(["registry not object"], [], [], {})
    cred = _cred_keys(reg)
    if cred:
        errors.append(f"credential fields present: {sorted(set(cred))}")
    extra = set(reg) - REG_KEYS
    if extra:
        errors.append(f"unknown registry fields: {sorted(extra)}")
    if reg.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not REG_RE.match(str(reg.get("registry_id") or "")):
        errors.append("registry_id must be "
                      "junshi-blind-v2-handoffs-<n>")
    declared = _dt(reg.get("declared_at"))
    if declared is None:
        errors.append("declared_at must be tz-aware timestamp")
    if reg.get("declared_by") not in SEATS:
        errors.append("declared_by must be a known seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 "
                      "(handoffs never flip)")
    if reg.get("price") is not None:
        errors.append("price must be null")
    if reg.get("synthetic"):
        errors.append("synthetic registry never counts")
    if reg.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    lights = reg.get("lights_lit")
    if not isinstance(lights, int) or isinstance(lights, bool) \
            or lights != 0:
        errors.append("lights_lit must be 0 (accepted != 已点灯)")
    now = _dt(as_of) if as_of else declared
    if declared and now and declared > now + FUTURE:
        errors.append("declared_at in future")
    hs = reg.get("handoffs")
    if not isinstance(hs, list) or not hs:
        errors.append("handoffs must be non-empty list")
        hs = hs if isinstance(hs, list) else []
    counts = {"total": len(hs)}
    for s in STATUSES:
        counts[s] = sum(1 for x in hs if isinstance(x, dict)
                        and x.get("status") == s)
    seen_id, seen_title, seen_hash = set(), set(), set()
    prev_n, prev_at = 0, None
    for x in hs:
        if not isinstance(x, dict):
            errors.append("handoff not object")
            continue
        hid = x.get("handoff_id")
        tag = hid if isinstance(hid, str) else "?"
        extra = set(x) - H_KEYS
        if extra:
            errors.append(f"{tag}: unknown fields {sorted(extra)}")
        m = H_RE.match(str(hid or ""))
        if not m:
            errors.append(f"{tag}: handoff_id must be "
                          "junshi-handoff-<n>")
        else:
            n = int(m.group(1))
            if n <= prev_n:
                errors.append(f"{tag}: handoff_id not increasing")
            prev_n = n
        if hid in seen_id:
            errors.append(f"{tag}: duplicate handoff_id")
        seen_id.add(hid)
        title = x.get("title")
        if not _real(title):
            errors.append(f"{tag}: title must be real text")
        elif title.strip().lower() in seen_title:
            errors.append(f"{tag}: duplicate title (凑数)")
        else:
            seen_title.add(title.strip().lower())
        kind = x.get("artifact_kind")
        if kind not in KINDS:
            errors.append(f"{tag}: artifact_kind invalid")
        frm, to = x.get("from_seat"), x.get("to_seat")
        if frm not in SEATS:
            errors.append(f"{tag}: from_seat must be a known seat")
        if to not in SEATS:
            errors.append(f"{tag}: to_seat must be a known seat")
        if frm in SEATS and frm == to:
            errors.append(f"{tag}: cannot hand off to itself")
        if kind in KIND_FROM and frm in SEATS \
                and frm != KIND_FROM[kind]:
            errors.append(f"{tag}: {kind} only from "
                          f"{KIND_FROM[kind]}")
        if kind in NO_PIPELINE and to == "junshi-pipeline":
            errors.append(f"{tag}: {kind} never to junshi-pipeline "
                          "(防泄题)")
        if x.get("contains_answer_key") is not False:
            errors.append(f"{tag}: contains_answer_key must be false")
        if x.get("contains_sealed_content") is not False:
            errors.append(f"{tag}: contains_sealed_content "
                          "must be false")
        ah = x.get("artifact_hash")
        if not HASH_RE.match(str(ah or "")):
            errors.append(f"{tag}: artifact_hash must be sha256 "
                          "(只交哈希不交原文)")
        elif ah in seen_hash:
            errors.append(f"{tag}: duplicate artifact_hash (凑数)")
        else:
            seen_hash.add(ah)
        handed = _dt(x.get("handed_at"))
        if handed is None:
            errors.append(f"{tag}: handed_at must be tz-aware")
        else:
            if prev_at and handed < prev_at:
                errors.append(f"{tag}: handed_at out of order")
            prev_at = handed
            if declared and handed > declared + FUTURE:
                errors.append(f"{tag}: handed_at after declared_at")
        status = x.get("status")
        if status not in STATUSES:
            errors.append(f"{tag}: status invalid")
            continue
        ack_at, ack_by = _dt(x.get("ack_at")), x.get("ack_by")
        reason = x.get("reason")
        if status == "offered":
            pending.append(hid)
            if handed and declared \
                    and declared - handed > ACK_WINDOW:
                overdue.append(hid)
            if x.get("ack_at") is not None or ack_by is not None:
                errors.append(f"{tag}: offered must not carry ack "
                              "(未收不许冒充已收)")
            if reason:
                errors.append(f"{tag}: offered must not carry reason")
        else:
            if ack_at is None:
                errors.append(f"{tag}: ack_at required")
            elif handed and ack_at < handed:
                errors.append(f"{tag}: ack_at before handed_at")
            elif declared and ack_at > declared + FUTURE:
                errors.append(f"{tag}: ack_at after declared_at")
            if ack_by != to:
                errors.append(f"{tag}: ack_by must be to_seat "
                              "(不许代收)")
        if status in {"rejected", "returned", "superseded"}:
            if not _real(reason):
                errors.append(f"{tag}: {status} needs real reason")
        elif status == "accepted" and reason:
            errors.append(f"{tag}: accepted must not carry reason")
    counts["overdue_unacked"] = len(overdue)
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys mismatch")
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
    return _base(errors, pending, overdue, counts)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", help="registry JSON path")
    ap.add_argument("--as-of")
    a = ap.parse_args(argv)
    if not a.input:
        print(json.dumps({"status": "HOLD_NOT_RECORDED",
                          "note": "no real handoffs register; "
                                  "dry-run",
                          "flips_true_number": False, "price": None,
                          "true_number": "0/31", "lights_lit": 0},
                         ensure_ascii=False))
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
