#!/usr/bin/env python3
"""Junshi gate artifact license register check.
军师盲测 v2 许可证册: 与 provenance(来源链)/redactions(脱敏)/waivers(豁免)
分工, 专管每闸实物的许可登记: 是什么许可、属哪一类、义务有哪些、
商用/再分发许不许, 防未知或专有许可冒充可用、义务没认就上闸。
许可齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-licenses-([1-9][0-9]*)$")
L_RE = re.compile(r"^junshi-lic-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
SPDX_BY_CLASS = {
    "permissive": {"MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC"},
    "copyleft": {"GPL-2.0-only", "GPL-3.0-only", "LGPL-2.1-only",
                 "LGPL-3.0-only", "AGPL-3.0-only", "MPL-2.0"},
    "proprietary": {"LicenseRef-Proprietary"},
    "public_domain": {"CC0-1.0", "Unlicense"},
    "unknown": {"LicenseRef-Unknown"},
}
OBLIGATIONS = {"attribution", "notice", "source_disclosure",
               "same_license", "patent_grant", "trademark_restriction"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "licenses",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
L_KEYS = {"license_id", "gate", "artifact_ref", "spdx_id", "license_class",
          "obligations", "obligations_acknowledged", "commercial_use",
          "redistribution", "license_text_hash", "expires_at", "status",
          "recorded_by", "verified_by", "recorded_at", "retired_reason",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered",
              "incomplete", "copyleft"}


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
    errors, uncovered, incomplete, copyleft = [], [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "incomplete_ids": incomplete, "copyleft_ids": copyleft,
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
    items = reg.get("licenses")
    if not isinstance(items, list):
        errors.append("licenses must be list")
        return out("invalid")
    if not items:
        errors.append("no_license_record")
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "incomplete": 0, "copyleft": 0})
    seen_ids, covered, active_gates = set(), set(), set()
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "incomplete": 0, "copyleft": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != L_KEYS:
            errors.append("license keys mismatch")
            continue
        lid = e["license_id"]
        if not isinstance(lid, str) or not L_RE.match(lid):
            errors.append(f"{lid} license_id pattern")
        if lid in seen_ids:
            errors.append(f"{lid} duplicate license_id")
        seen_ids.add(lid)
        if e["gate"] not in GATES:
            errors.append(f"{lid} unknown gate")
        if not _real(e["artifact_ref"]):
            errors.append(f"{lid} artifact_ref must be real text")
        cls, spdx = e["license_class"], e["spdx_id"]
        complete = True
        if cls not in SPDX_BY_CLASS:
            errors.append(f"{lid} unknown license_class")
            complete = False
        elif spdx not in SPDX_BY_CLASS[cls]:
            errors.append(f"{lid} spdx_id {spdx} does not belong to class {cls}")
            complete = False
        obs = e["obligations"]
        if not isinstance(obs, list) or len(obs) != len(set(obs)) \
                or not set(obs) <= OBLIGATIONS:
            errors.append(f"{lid} obligations must be unique known list")
            complete = False
            obs = []
        required = set()
        if cls == "permissive":
            required = {"attribution", "notice"}
            if spdx == "Apache-2.0":
                required.add("patent_grant")
        elif cls == "copyleft":
            required = {"notice", "source_disclosure", "same_license"}
        if required - set(obs):
            errors.append(f"{lid} missing obligations {sorted(required - set(obs))}")
            complete = False
        if cls == "unknown":
            errors.append(f"{lid} unknown license never covers a gate")
            complete = False
        if cls in ("copyleft", "proprietary") \
                and e["obligations_acknowledged"] is not True:
            errors.append(f"{lid} {cls} obligations must be acknowledged")
            complete = False
        if not isinstance(e["obligations_acknowledged"], bool):
            errors.append(f"{lid} obligations_acknowledged must be bool")
            complete = False
        for flag in ("commercial_use", "redistribution"):
            if not isinstance(e[flag], bool):
                errors.append(f"{lid} {flag} must be bool")
                complete = False
        if cls == "proprietary" and (e["commercial_use"] or e["redistribution"]):
            errors.append(f"{lid} proprietary must not claim commercial/redistribution")
            complete = False
        if cls == "public_domain" and not (e["commercial_use"] and e["redistribution"]):
            errors.append(f"{lid} public_domain must allow commercial/redistribution")
            complete = False
        th = e["license_text_hash"]
        if not isinstance(th, str) or not HASH_RE.match(th):
            errors.append(f"{lid} license_text_hash must be 64hex")
            complete = False
        exp = e["expires_at"]
        if exp is not None:
            exp_at = _dt(exp)
            if exp_at is None:
                errors.append(f"{lid} expires_at must be tz-aware iso or null")
                complete = False
            elif declared_at is not None and exp_at <= declared_at:
                errors.append(f"{lid} license already expired at declaration")
                complete = False
        if e["recorded_by"] not in SEATS:
            errors.append(f"{lid} recorded_by must be a human/sentinel seat")
        at = _dt(e["recorded_at"])
        if at is None:
            errors.append(f"{lid} recorded_at must be tz-aware iso")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{lid} recorded_at goes backwards")
            prev_at = at
            if declared_at is not None and at > declared_at:
                errors.append(f"{lid} recorded_at after declared_at")
        if e["contains_answer_key"] is not False:
            errors.append(f"{lid} contains_answer_key must be false")
        if e["contains_sealed_content"] is not False:
            errors.append(f"{lid} contains_sealed_content must be false")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{lid} unknown status")
            continue
        counts[st] += 1
        if cls == "copyleft" and st == "active":
            copyleft.append(lid)
            counts["copyleft"] += 1
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{lid} active needs human/sentinel verifier")
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{lid} self-verified forbidden")
            if e["retired_reason"] is not None:
                errors.append(f"{lid} active must not carry retired_reason")
            if e["gate"] in active_gates:
                errors.append(f"{lid} duplicate active license for gate {e['gate']}")
            active_gates.add(e["gate"])
            if not complete:
                incomplete.append(lid)
                counts["incomplete"] += 1
            elif e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{lid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{lid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{lid} retired needs real retired_reason")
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
