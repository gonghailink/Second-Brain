#!/usr/bin/env python3
"""Junshi material retention register check.
军师盲测 v2 材料保留册: 与 backups(备份)/archive(归档登记)/
deadlines(闸期限)分工, 专管各闸材料保留期——留多久、何时到期
复查、判定前不许删。保留对版 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-retention-([1-9][0-9]*)$")
I_RE = re.compile(r"^junshi-retention-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
HOLDERS = {"deeprhys-chair", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
MATERIAL_GATES = {
    "questions": {"questions"}, "seal": {"seal"},
    "answers": {"scoring", "judgement"}, "scores": {"scoring"},
    "evidence": GATES, "registry": {"registry"},
    "letters": GATES, "other": GATES,
}
STATUSES = {"active", "expired_review", "archived", "held"}
DISPOSITIONS = {"retain", "archive", "delete_after_judgement"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "items",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
I_KEYS = {"retention_id", "gate", "material", "title", "owner_seat",
          "created_at", "retain_days", "retain_until", "status", "disposition",
          "archived_at", "evidence_hash", "hold_by", "hold_reason",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "expired_review", "archived", "held", "uncovered"}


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
    errors, uncovered, expired = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "expired_review_ids": expired, "counts": counts or {},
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
    items = reg.get("items")
    if not isinstance(items, list) or not items:
        errors.append("no_retention_record")
        return out("invalid")
    ids, pairs, covered, hashes, prev = set(), set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(items)
    for it in items:
        if not isinstance(it, dict):
            errors.append("item not object")
            continue
        if set(it) != I_KEYS:
            errors.append(f"item keys mismatch {sorted(set(it) ^ I_KEYS)}")
        m = I_RE.match(it["retention_id"]) if isinstance(it.get("retention_id"), str) else None
        if not m:
            errors.append("retention_id bad")
            continue
        n, iid = int(m.group(1)), it["retention_id"]
        if iid in ids:
            errors.append("duplicate retention_id " + iid)
        ids.add(iid)
        if n <= prev:
            errors.append("retention ids must strictly increase")
        prev = n
        if not _real(it.get("title")):
            errors.append(iid + " title not real")
        gate, material = it.get("gate"), it.get("material")
        if gate not in GATES:
            errors.append(iid + " gate bad")
        else:
            covered.add(gate)
        if material not in MATERIAL_GATES:
            errors.append(iid + " material bad")
        elif gate in GATES and gate not in MATERIAL_GATES[material]:
            errors.append(iid + f" material {material} not for gate {gate}")
        if gate in GATES and material in MATERIAL_GATES:
            pair = (gate, material)
            if pair in pairs:
                errors.append(iid + " duplicate gate+material retention")
            pairs.add(pair)
        if it.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(iid + " owner_seat bad seat")
        if it.get("contains_answer_key") is not False:
            errors.append(iid + " contains_answer_key must false")
        if it.get("contains_sealed_content") is not False:
            errors.append(iid + " contains_sealed_content must false")
        created, until = _dt(it.get("created_at")), _dt(it.get("retain_until"))
        days = it.get("retain_days")
        if not created:
            errors.append(iid + " created_at bad")
        if not until:
            errors.append(iid + " retain_until bad")
        if isinstance(days, bool) or not isinstance(days, int) or not 1 <= days <= 3650:
            errors.append(iid + " retain_days must int 1..3650")
            days = None
        if created and until and days is not None:
            if until != created + timedelta(days=days):
                errors.append(iid + " retain_until != created_at + retain_days")
            if declared and created > declared:
                errors.append(iid + " created_at after declared_at")
        disp = it.get("disposition")
        if disp not in DISPOSITIONS:
            errors.append(iid + " disposition bad")
        elif disp == "delete_after_judgement":
            # 判定未完成(lights 0)前, 任何材料不许预定删除
            errors.append(iid + " deletion before judgement forbidden")
        st = it.get("status")
        if st not in STATUSES:
            errors.append(iid + " status bad")
            continue
        counts[st] += 1
        if st == "expired_review":
            expired.append(iid)
        nulls = ("archived_at", "evidence_hash", "hold_by", "hold_reason")
        if st in ("active", "expired_review"):
            for k in nulls:
                if it.get(k) is not None:
                    errors.append(iid + f" {st} must not carry {k}")
            if declared and until:
                if st == "active" and until <= declared:
                    errors.append(iid + " active past retain_until, must expired_review")
                if st == "expired_review" and until > declared:
                    errors.append(iid + " expired_review before retain_until")
        elif st == "archived":
            arch = _dt(it.get("archived_at"))
            if not arch:
                errors.append(iid + " archived needs archived_at")
            elif declared and (arch > declared or (created and arch < created)):
                errors.append(iid + " archived_at out of range")
            eh = it.get("evidence_hash")
            if not isinstance(eh, str) or not HASH_RE.match(eh):
                errors.append(iid + " archived needs evidence_hash")
            elif eh in hashes:
                errors.append(iid + " duplicate evidence_hash")
            else:
                hashes.add(eh)
            if it.get("hold_by") is not None or it.get("hold_reason") is not None:
                errors.append(iid + " archived must not carry hold fields")
            if disp != "archive":
                errors.append(iid + " archived disposition must archive")
        elif st == "held":
            if it.get("hold_by") not in HOLDERS:
                errors.append(iid + " held only chair/helmsman")
            if not _real(it.get("hold_reason")):
                errors.append(iid + " held needs hold_reason")
            if it.get("archived_at") is not None or it.get("evidence_hash") is not None:
                errors.append(iid + " held must not carry archive fields")
    uncovered = sorted(GATES - covered)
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
    if expired or uncovered:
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
