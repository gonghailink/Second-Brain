#!/usr/bin/env python3
"""Junshi gate artifact encryption register check.
军师盲测 v2 加密册: 与 access(谁能进)/redactions(脱敏)/backups(备份)
分工, 专管每闸实物的加密登记: 用什么算法、密钥多少位、谁保管、
轮换到没到期、明文有没有落盘、传输 TLS 版本够不够,
防弱算法/ECB/明文存储冒充已加密。加密齐 != 已点灯,
lights_lit 恒 0, 真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-encryption-([1-9][0-9]*)$")
E_RE = re.compile(r"^junshi-enc-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STRONG = {"AES-256-GCM": 256, "ChaCha20-Poly1305": 256, "XChaCha20-Poly1305": 256}
WEAK = {"AES-128-GCM": 128, "AES-256-CBC": 256}
FORBIDDEN = {"DES", "3DES", "RC4", "AES-256-ECB", "MD5", "none"}
KDFS = {"argon2id", "scrypt", "hkdf-sha256", "managed-key"}
SCOPES = {"at_rest", "in_transit", "both"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd", "key_material")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "entries",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
E_KEYS = {"entry_id", "gate", "artifact_ref", "scope", "algorithm", "key_bits",
          "kdf", "key_custodian", "nonce_hash", "rotated_at", "rotation_due_at",
          "plaintext_stored", "tls_version", "status", "recorded_by",
          "verified_by", "recorded_at", "retired_reason",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered", "incomplete", "weak"}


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
    errors, uncovered, incomplete, weak = [], [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "incomplete_ids": incomplete, "weak_ids": weak,
                "counts": counts or {}, "true_number": "0/31", "lights_lit": 0,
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
    if reg.get("declared_by") not in SEATS:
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
    items = reg.get("entries")
    if not isinstance(items, list):
        errors.append("entries must be list")
        return out("invalid")
    if not items:
        errors.append("no_encryption_record")
        uncovered.extend(sorted(GATES))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "incomplete": 0, "weak": 0})
    seen_ids, seen_nonce, covered, active_gates = set(), set(), set(), set()
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "incomplete": 0, "weak": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != E_KEYS:
            errors.append("entry keys mismatch")
            continue
        eid = e["entry_id"]
        if not isinstance(eid, str) or not E_RE.match(eid):
            errors.append(f"{eid} entry_id pattern")
        if eid in seen_ids:
            errors.append(f"{eid} duplicate entry_id")
        seen_ids.add(eid)
        if e["gate"] not in GATES:
            errors.append(f"{eid} unknown gate")
        if not _real(e["artifact_ref"]):
            errors.append(f"{eid} artifact_ref must be real text")
        complete = True
        if e["scope"] not in SCOPES:
            errors.append(f"{eid} unknown scope")
            complete = False
        algo = e["algorithm"]
        is_weak = algo in WEAK
        if algo in FORBIDDEN:
            errors.append(f"{eid} forbidden algorithm {algo}")
            complete = False
        elif algo not in STRONG and not is_weak:
            errors.append(f"{eid} unknown algorithm {algo}")
            complete = False
        else:
            want = STRONG.get(algo, WEAK.get(algo))
            if isinstance(e["key_bits"], bool) or e["key_bits"] != want:
                errors.append(f"{eid} key_bits must be {want} for {algo}")
                complete = False
            if is_weak:
                errors.append(f"{eid} weak algorithm {algo} never covers a gate")
                complete = False
        if e["kdf"] not in KDFS:
            errors.append(f"{eid} unknown or weak kdf")
            complete = False
        if e["key_custodian"] not in SEATS:
            errors.append(f"{eid} key_custodian must be a human/sentinel seat")
            complete = False
        nh = e["nonce_hash"]
        if not isinstance(nh, str) or not HASH_RE.match(nh):
            errors.append(f"{eid} nonce_hash must be 64hex")
            complete = False
        elif nh in seen_nonce:
            errors.append(f"{eid} nonce reuse across entries")
            complete = False
        seen_nonce.add(nh)
        rot, due = _dt(e["rotated_at"]), _dt(e["rotation_due_at"])
        if rot is None or due is None:
            errors.append(f"{eid} rotation times must be tz-aware iso")
            complete = False
        else:
            if declared_at is not None and rot > declared_at:
                errors.append(f"{eid} rotated_at after declared_at")
                complete = False
            if declared_at is not None and due <= declared_at:
                errors.append(f"{eid} key rotation overdue at declaration")
                complete = False
            if due - rot > timedelta(days=366):
                errors.append(f"{eid} rotation interval over 366 days")
                complete = False
            if due <= rot:
                errors.append(f"{eid} rotation_due_at must be after rotated_at")
                complete = False
        if e["plaintext_stored"] is not False:
            errors.append(f"{eid} plaintext_stored must be false")
            complete = False
        tls = e["tls_version"]
        if e["scope"] in ("in_transit", "both"):
            if tls not in ("1.2", "1.3"):
                errors.append(f"{eid} transit scope needs tls 1.2 or 1.3")
                complete = False
        elif e["scope"] == "at_rest" and tls is not None:
            errors.append(f"{eid} at_rest scope must not claim tls_version")
            complete = False
        if e["recorded_by"] not in SEATS:
            errors.append(f"{eid} recorded_by must be a human/sentinel seat")
        at = _dt(e["recorded_at"])
        if at is None:
            errors.append(f"{eid} recorded_at must be tz-aware iso")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{eid} recorded_at goes backwards")
            prev_at = at
            if declared_at is not None and at > declared_at:
                errors.append(f"{eid} recorded_at after declared_at")
        if e["contains_answer_key"] is not False:
            errors.append(f"{eid} contains_answer_key must be false")
        if e["contains_sealed_content"] is not False:
            errors.append(f"{eid} contains_sealed_content must be false")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{eid} unknown status")
            continue
        counts[st] += 1
        if is_weak and st == "active":
            weak.append(eid)
            counts["weak"] += 1
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{eid} active needs human/sentinel verifier")
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{eid} self-verified forbidden")
            if e["retired_reason"] is not None:
                errors.append(f"{eid} active must not carry retired_reason")
            if e["gate"] in active_gates:
                errors.append(f"{eid} duplicate active entry for gate {e['gate']}")
            active_gates.add(e["gate"])
            if not complete:
                incomplete.append(eid)
                counts["incomplete"] += 1
            elif e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{eid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{eid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{eid} retired needs real retired_reason")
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
        hard = [x for x in errors if not x.startswith("declared_counts")]
        if not hard and uncovered:
            return out("pending", counts)
        return out("invalid", counts)
    if uncovered or counts["proposed"]:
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
