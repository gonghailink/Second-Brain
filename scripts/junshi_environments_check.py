#!/usr/bin/env python3
"""Junshi gate run-environment register check.
军师盲测 v2 运行环境册: 与 thresholds(门槛)/evidence(证据)/
sampling(抽样)分工, 专管每闸运行环境登记: 运行时版本、
沙箱隔离、断网、只读文件系统、种子策略, 防环境漂移
冒充同条件复跑。环境齐 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-environments-([1-9][0-9]*)$")
E_RE = re.compile(r"^junshi-env-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
VER_RE = re.compile(r"^[0-9]+(\.[0-9]+){1,3}([-.+][0-9A-Za-z.-]+)?$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
RUNTIMES = {"python", "node", "deno", "bun", "go", "rust"}
OSES = {"linux", "macos", "windows"}
SEED_POLICIES = {"fixed", "recorded_random"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "environments",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
E_KEYS = {"env_id", "gate", "runtime", "runtime_version", "os", "sandbox",
          "network_off", "fs_readonly", "seed_policy", "status",
          "recorded_by", "verified_by", "recorded_at", "env_hash",
          "retired_reason", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered", "non_isolated"}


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
    errors, uncovered, non_isolated = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "non_isolated_envs": non_isolated, "counts": counts or {},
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
    items = reg.get("environments")
    if not isinstance(items, list):
        errors.append("environments must be list")
        return out("invalid")
    if not items:
        errors.append("no_environment_record")
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "non_isolated": 0})
    seen_ids, seen_hashes, covered = set(), set(), set()
    counts = {"total": len(items), "active": 0, "retired": 0,
              "proposed": 0, "uncovered": 0, "non_isolated": 0}
    active_gates = set()
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != E_KEYS:
            errors.append("environment keys mismatch")
            continue
        eid = e["env_id"]
        if not isinstance(eid, str) or not E_RE.match(eid):
            errors.append(f"env_id pattern {eid}")
        if eid in seen_ids:
            errors.append(f"duplicate env_id {eid}")
        seen_ids.add(eid)
        if e["gate"] not in GATES:
            errors.append(f"{eid} gate invalid")
        if e["runtime"] not in RUNTIMES:
            errors.append(f"{eid} runtime invalid")
        if not isinstance(e["runtime_version"], str) or not VER_RE.match(e["runtime_version"]):
            errors.append(f"{eid} runtime_version must be pinned version")
        if e["os"] not in OSES:
            errors.append(f"{eid} os invalid")
        for flag in ("sandbox", "network_off", "fs_readonly"):
            if not isinstance(e[flag], bool):
                errors.append(f"{eid} {flag} must be bool")
        if e["seed_policy"] not in SEED_POLICIES:
            errors.append(f"{eid} seed_policy invalid")
        if not isinstance(e["env_hash"], str) or not HASH_RE.match(e["env_hash"]):
            errors.append(f"{eid} env_hash must be 64hex")
        elif e["env_hash"] in seen_hashes:
            errors.append(f"{eid} duplicate env_hash")
        seen_hashes.add(e["env_hash"])
        if e["recorded_by"] not in SEATS:
            errors.append(f"{eid} recorder must be a human/sentinel seat")
        rec_at = _dt(e["recorded_at"])
        if rec_at is None:
            errors.append(f"{eid} recorded_at must be tz-aware iso")
        else:
            if prev_at and rec_at < prev_at:
                errors.append(f"{eid} recorded_at out of order")
            prev_at = rec_at
            if declared_at and rec_at > declared_at:
                errors.append(f"{eid} recorded after declared_at")
        if e["contains_answer_key"] is not False or e["contains_sealed_content"] is not False:
            errors.append(f"{eid} sealed/answer content forbidden")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{eid} status invalid")
            continue
        counts[st] += 1
        isolated = e["sandbox"] is True and e["network_off"] is True and e["fs_readonly"] is True
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{eid} active needs human/sentinel verifier")
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{eid} self-verified forbidden")
            if e["retired_reason"] is not None:
                errors.append(f"{eid} active must not carry retired_reason")
            if not isolated:
                non_isolated.append(eid)
                counts["non_isolated"] += 1
                errors.append(f"{eid} active env not isolated (sandbox+network_off+fs_readonly)")
            if e["gate"] in active_gates:
                errors.append(f"{eid} duplicate active env for gate {e['gate']}")
            active_gates.add(e["gate"])
            if e["gate"] in GATES and isolated:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{eid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{eid} proposed must not carry retired_reason")
        else:  # retired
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
