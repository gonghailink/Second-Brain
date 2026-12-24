#!/usr/bin/env python3
"""Junshi gate artifact data-schema register check.
军师盲测 v2 数据模式册: 与 versions(发布版本)/licenses(许可)/provenance(来源链)
分工, 专管每闸实物的数据模式登记: 有哪些字段、什么类型、哪些必填、
这次变更破不破坏兼容, 防字段偷偷增删改型、必填悄悄变可选、
破坏性变更冒充兼容就上闸。
模式齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-schemas-([1-9][0-9]*)$")
S_RE = re.compile(r"^junshi-sch-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
VER_RE = re.compile(r"^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$")
FIELD_RE = re.compile(r"^[a-z][a-z0-9_]{1,63}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
TYPES = {"string", "integer", "number", "boolean", "object", "array", "null"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
FORBIDDEN_FIELD = ("answer_key", "sealed_content", "token", "secret", "password",
                   "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "schemas",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
S_KEYS = {"schema_id", "gate", "artifact_ref", "schema_name", "schema_version",
          "fields", "additional_fields_allowed", "breaking_change",
          "backward_compatible", "migration_note", "schema_hash", "status",
          "recorded_by", "verified_by", "recorded_at", "retired_reason",
          "contains_answer_key", "contains_sealed_content"}
FIELD_KEYS = {"name", "type", "required"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered",
              "incomplete", "breaking"}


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
    errors, uncovered, incomplete, breaking = [], [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "incomplete_ids": incomplete, "breaking_ids": breaking,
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
    items = reg.get("schemas")
    if not isinstance(items, list):
        errors.append("schemas must be list")
        return out("invalid")
    if not items:
        errors.append("no_schema_record")
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "incomplete": 0, "breaking": 0})
    seen_ids, seen_hashes, seen_names = set(), set(), set()
    covered, active_gates = set(), set()
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "incomplete": 0, "breaking": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != S_KEYS:
            errors.append("schema keys mismatch")
            continue
        sid = e["schema_id"]
        if not isinstance(sid, str) or not S_RE.match(sid):
            errors.append(f"{sid} schema_id pattern")
        if sid in seen_ids:
            errors.append(f"{sid} duplicate schema_id")
        seen_ids.add(sid)
        if e["gate"] not in GATES:
            errors.append(f"{sid} unknown gate")
        if not _real(e["artifact_ref"]):
            errors.append(f"{sid} artifact_ref must be real text")
        complete = True
        name = e["schema_name"]
        if not _real(name):
            errors.append(f"{sid} schema_name must be real text")
            complete = False
        elif name in seen_names:
            errors.append(f"{sid} duplicate schema_name {name}")
            complete = False
        else:
            seen_names.add(name)
        ver = e["schema_version"]
        major = None
        if not isinstance(ver, str) or not VER_RE.match(ver):
            errors.append(f"{sid} schema_version must be semver x.y.z")
            complete = False
        else:
            major = int(ver.split(".")[0])
        fields = e["fields"]
        if not isinstance(fields, list) or not fields:
            errors.append(f"{sid} fields must be non-empty list")
            complete = False
            fields = []
        fnames, n_required = [], 0
        for fd in fields:
            if not isinstance(fd, dict) or set(fd) != FIELD_KEYS:
                errors.append(f"{sid} field keys mismatch")
                complete = False
                continue
            fn = fd["name"]
            if not isinstance(fn, str) or not FIELD_RE.match(fn):
                errors.append(f"{sid} field name pattern {fn}")
                complete = False
            elif any(bad in fn for bad in FORBIDDEN_FIELD):
                errors.append(f"{sid} forbidden field name {fn}")
                complete = False
            fnames.append(fn)
            if fd["type"] not in TYPES:
                errors.append(f"{sid} field {fn} unknown type")
                complete = False
            if not isinstance(fd["required"], bool):
                errors.append(f"{sid} field {fn} required must be bool")
                complete = False
            elif fd["required"]:
                n_required += 1
        if len(fnames) != len(set(fnames)):
            errors.append(f"{sid} duplicate field names")
            complete = False
        if fields and n_required == 0:
            errors.append(f"{sid} schema needs at least one required field")
            complete = False
        for flag in ("additional_fields_allowed", "breaking_change",
                     "backward_compatible"):
            if not isinstance(e[flag], bool):
                errors.append(f"{sid} {flag} must be bool")
                complete = False
        if e["breaking_change"] is True and e["backward_compatible"] is True:
            errors.append(f"{sid} breaking change must not claim backward compatible")
            complete = False
        if e["breaking_change"] is True and major == 0:
            errors.append(f"{sid} breaking change needs major version >= 1")
            complete = False
        if e["breaking_change"] is True:
            if not _real(e["migration_note"]):
                errors.append(f"{sid} breaking change needs real migration_note")
                complete = False
        elif e["migration_note"] is not None:
            errors.append(f"{sid} non-breaking must not carry migration_note")
            complete = False
        sh = e["schema_hash"]
        if not isinstance(sh, str) or not HASH_RE.match(sh):
            errors.append(f"{sid} schema_hash must be 64hex")
            complete = False
        elif sh in seen_hashes:
            errors.append(f"{sid} duplicate schema_hash")
            complete = False
        else:
            seen_hashes.add(sh)
        if e["recorded_by"] not in SEATS:
            errors.append(f"{sid} recorded_by must be a human/sentinel seat")
        at = _dt(e["recorded_at"])
        if at is None:
            errors.append(f"{sid} recorded_at must be tz-aware iso")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{sid} recorded_at goes backwards")
            prev_at = at
            if declared_at is not None and at > declared_at:
                errors.append(f"{sid} recorded_at after declared_at")
        if e["contains_answer_key"] is not False:
            errors.append(f"{sid} contains_answer_key must be false")
        if e["contains_sealed_content"] is not False:
            errors.append(f"{sid} contains_sealed_content must be false")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{sid} unknown status")
            continue
        counts[st] += 1
        if e["breaking_change"] is True and st == "active":
            breaking.append(sid)
            counts["breaking"] += 1
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{sid} active needs human/sentinel verifier")
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{sid} self-verified forbidden")
            if e["retired_reason"] is not None:
                errors.append(f"{sid} active must not carry retired_reason")
            if e["gate"] in active_gates:
                errors.append(f"{sid} duplicate active schema for gate {e['gate']}")
            active_gates.add(e["gate"])
            if not complete:
                incomplete.append(sid)
                counts["incomplete"] += 1
            elif e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{sid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{sid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{sid} retired needs real retired_reason")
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
