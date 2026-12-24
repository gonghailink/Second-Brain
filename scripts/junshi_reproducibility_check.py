#!/usr/bin/env python3
"""Junshi gate artifact reproducibility register check.
军师盲测 v2 可复现性册: 与 environments(运行环境)/backups(备份)/
sampling(抽样) 分工, 专管每闸实物能不能原样重跑出来: 确定性声明、
种子策略、输入/输出/重跑输出哈希对版、环境锁、非确定来源清零,
防同一输入跑出不同结果还冒充可复现、口头说可复现没重跑证据。
可复现齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-reproducibility-([1-9][0-9]*)$")
R_RE = re.compile(r"^junshi-repro-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
SEED_POLICIES = {"fixed", "derived_from_input", "not_applicable"}
NONDET = {"clock", "randomness", "network", "filesystem_order",
          "parallelism", "floating_point", "locale"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
R_KEYS = {"record_id", "gate", "artifact_ref", "deterministic",
          "seed_policy", "seed_hash", "input_hash", "output_hash",
          "rerun_output_hash", "environment_lock_hash", "rerun_count",
          "nondeterminism_sources", "status", "recorded_by", "verified_by",
          "recorded_at", "retired_reason", "contains_answer_key",
          "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered",
              "incomplete", "nondeterministic"}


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
    errors, uncovered, incomplete, nondet = [], [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "incomplete_ids": incomplete, "nondeterministic_ids": nondet,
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
    items = reg.get("records")
    if not isinstance(items, list):
        errors.append("records must be list")
        return out("invalid")
    if not items:
        errors.append("no_reproducibility_record")
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "incomplete": 0, "nondeterministic": 0})
    seen_ids, covered, active_gates = set(), set(), set()
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "incomplete": 0, "nondeterministic": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != R_KEYS:
            errors.append("record keys mismatch")
            continue
        rid = e["record_id"]
        if not isinstance(rid, str) or not R_RE.match(rid):
            errors.append(f"{rid} record_id pattern")
        if rid in seen_ids:
            errors.append(f"{rid} duplicate record_id")
        seen_ids.add(rid)
        if e["gate"] not in GATES:
            errors.append(f"{rid} unknown gate")
        if not _real(e["artifact_ref"]):
            errors.append(f"{rid} artifact_ref must be real text")
        complete = True
        det = e["deterministic"]
        if not isinstance(det, bool):
            errors.append(f"{rid} deterministic must be bool")
            complete = False
            det = False
        srcs = e["nondeterminism_sources"]
        if not isinstance(srcs, list) or len(srcs) != len(set(srcs)) \
                or not set(srcs) <= NONDET:
            errors.append(f"{rid} nondeterminism_sources must be unique known list")
            complete = False
            srcs = []
        if det and srcs:
            errors.append(f"{rid} deterministic claim with nondeterminism sources {sorted(srcs)}")
            complete = False
        if not det:
            errors.append(f"{rid} nondeterministic never covers a gate")
            complete = False
        pol = e["seed_policy"]
        if pol not in SEED_POLICIES:
            errors.append(f"{rid} unknown seed_policy")
            complete = False
        elif pol in ("fixed", "derived_from_input"):
            if not isinstance(e["seed_hash"], str) or not HASH_RE.match(e["seed_hash"]):
                errors.append(f"{rid} seed_policy {pol} needs 64hex seed_hash")
                complete = False
        else:
            if e["seed_hash"] is not None:
                errors.append(f"{rid} not_applicable seed must not carry seed_hash")
                complete = False
            if not det:
                errors.append(f"{rid} not_applicable seed needs deterministic")
                complete = False
        for hf in ("input_hash", "output_hash", "rerun_output_hash",
                   "environment_lock_hash"):
            if not isinstance(e[hf], str) or not HASH_RE.match(e[hf]):
                errors.append(f"{rid} {hf} must be 64hex")
                complete = False
        if isinstance(e["output_hash"], str) and isinstance(e["rerun_output_hash"], str) \
                and HASH_RE.match(e["output_hash"]) \
                and HASH_RE.match(e["rerun_output_hash"]) \
                and e["output_hash"] != e["rerun_output_hash"]:
            errors.append(f"{rid} rerun output hash differs from output hash")
            complete = False
        rc = e["rerun_count"]
        if isinstance(rc, bool) or not isinstance(rc, int) or rc < 0:
            errors.append(f"{rid} rerun_count must be non-negative int")
            complete = False
        elif rc < 2:
            errors.append(f"{rid} rerun_count {rc} below 2, no rerun evidence")
            complete = False
        if e["recorded_by"] not in SEATS:
            errors.append(f"{rid} recorded_by must be a human/sentinel seat")
        at = _dt(e["recorded_at"])
        if at is None:
            errors.append(f"{rid} recorded_at must be tz-aware iso")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{rid} recorded_at goes backwards")
            prev_at = at
            if declared_at is not None and at > declared_at:
                errors.append(f"{rid} recorded_at after declared_at")
        if e["contains_answer_key"] is not False:
            errors.append(f"{rid} contains_answer_key must be false")
        if e["contains_sealed_content"] is not False:
            errors.append(f"{rid} contains_sealed_content must be false")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{rid} unknown status")
            continue
        counts[st] += 1
        if st == "active" and not det:
            nondet.append(rid)
            counts["nondeterministic"] += 1
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{rid} active needs human/sentinel verifier")
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{rid} self-verified forbidden")
            if e["retired_reason"] is not None:
                errors.append(f"{rid} active must not carry retired_reason")
            if e["gate"] in active_gates:
                errors.append(f"{rid} duplicate active record for gate {e['gate']}")
            active_gates.add(e["gate"])
            if not complete:
                incomplete.append(rid)
                counts["incomplete"] += 1
            elif e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{rid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{rid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{rid} retired needs real retired_reason")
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
