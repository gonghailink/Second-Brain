#!/usr/bin/env python3
"""Validate the semantic contrast method register. Local only.

Distinct from neighbours: route_check validates the collection
route decision, source_check the publishers, evidence_check the
captured pieces, judge_check/score_check who judges and how
scores add up; this tool validates the methods themselves --
the registered procedure for each stage (collection, identity
alignment, retrieval, rerank, extraction, claim verification,
adjudication), declared before any run uses it. Each method
names its stage, approach (deterministic rule / statistical /
model-assisted / human review / hybrid), input and output
kinds, pinned version and parameter hash, limitations and
failure modes (hashes/slugs only, never prompt or gold text),
owner and independent reviewer, and lifecycle status.
Reproducibility is enforced per approach: deterministic and
statistical methods must be replayable with no model reference;
model-assisted and hybrid methods must pin a model version
hash and declare temperature and seed policy (a floating model
is not a method); human review must pin a rubric hash and
adjudication must end with a human final decider, never a
model alone. A method may not claim an accuracy -- accuracy
is measured by blind runs, not declared here. Expected stages
with no active method, and active methods whose review has
gone stale, are an honest method_gaps verdict (a missing
expected signal is evidence, not a pass). Deprecated methods
must point at a live successor ending active, without cycles.
Declared totals are derived and must match verbatim. An
optional used-by cross-check requires every method a run
actually used to exist and still be active. Absent register
is honest no_methods. This tool never runs a method, judges
it effective or flips the number: flips_true_number is always
False, true number still 0/68, contrast 0/100. Synthetic
never counts. Exit 0 = methods valid, 1 = invalid/gaps/
no_methods/synthetic, 2 = unreadable.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ledger_check import ITEM
from transfer_check import SEATS

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9._-]*$")
SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+$")
REGISTER_ID = "semantic-method-register-1"
STAGES = {"collection", "identity_align", "retrieval", "rerank",
          "extraction", "claim_verify", "adjudication"}
APPROACHES = {"deterministic_rule", "statistical",
              "model_assisted", "human_review", "hybrid"}
INPUT_KINDS = {"source_locator", "document", "candidate_set",
               "ranked_list", "claim_set", "evidence_pack",
               "score_sheet", "verdict_set"}
OUTPUT_KINDS = {"document", "identity_map", "candidate_set",
                "ranked_list", "claim_set", "verdict_set",
                "decision"}
# stage -> (allowed inputs, allowed outputs)
STAGE_IO = {
    "collection": ({"source_locator"}, {"document"}),
    "identity_align": ({"document", "candidate_set"},
                       {"identity_map"}),
    "retrieval": ({"document", "candidate_set"},
                  {"candidate_set"}),
    "rerank": ({"candidate_set", "ranked_list"},
               {"ranked_list"}),
    "extraction": ({"document", "ranked_list"}, {"claim_set"}),
    "claim_verify": ({"claim_set", "evidence_pack"},
                     {"verdict_set"}),
    "adjudication": ({"verdict_set", "score_sheet",
                      "evidence_pack"}, {"decision"}),
}
STATUSES = {"active", "suspended", "deprecated"}
SEED_POLICIES = {"fixed_seed", "seedless_declared",
                 "not_applicable"}
FINAL_DECIDERS = {"human", "rule", "model"}
STALE_DAYS = 180
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "content", "contents", "plaintext",
             "raw_text", "gold_answer", "prompt", "prompt_text",
             "mapping", "route_mapping", "private_key", "cookie",
             "claimed_accuracy", "accuracy_claim"}
TOP_FIELDS = {"method_register_id", "item", "compiled_by",
              "compiled_at", "verified_by", "verified_at",
              "declared_total_methods", "declared_active_methods",
              "declared_stages_covered", "expected_stages",
              "register_hash", "price", "synthetic", "methods"}
METHOD_FIELDS = {"method_id", "stage", "approach", "input_kind",
                 "output_kind", "version", "parameters_sha256",
                 "model_version_sha256", "temperature",
                 "seed_policy", "rubric_sha256", "final_decider",
                 "replayable", "limitations_sha256",
                 "failure_modes", "owner", "reviewed_by",
                 "registered_at", "last_reviewed_at", "status",
                 "superseded_by"}


def register_digest(record):
    body = {k: v for k, v in record.items()
            if k != "register_hash"}
    raw = json.dumps(body, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(
                    f"{where}.{k} forbidden (hash only, no "
                    "content/credentials/gold/accuracy claims)")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _ts(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be an ISO timestamp string")
        return None
    try:
        dt = datetime.datetime.fromisoformat(
            value.strip().replace("Z", "+00:00"))
    except ValueError:
        errors.append(f"{field} is not ISO datetime")
        return None
    if dt.tzinfo is None:
        errors.append(f"{field} must carry a timezone")
        return None
    return dt


def _hash_or_none(value, field, errors, required):
    if value is None:
        if required:
            errors.append(f"{field} is required for this approach")
        return
    if not isinstance(value, str) or not HASH_RE.match(value):
        errors.append(f"{field} must be 64-char lowercase "
                      "sha256 hex or null")


def check_methods(record, used_method_ids=None, as_of=None,
                  stale_days=STALE_DAYS):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_methods", "errors": [], **base,
                "note": "无方法登记实物；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid_methods",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base,
                "note": "合成方法永不计真；真数仍 0/68。"}
    if not isinstance(stale_days, int) \
            or isinstance(stale_days, bool) or stale_days < 1:
        return {"verdict": "invalid_methods",
                "errors": ["stale_days must be a positive int"],
                **base}
    errors = []
    _forbidden(record, "methods", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields: {sorted(unknown)}")
    missing_top = TOP_FIELDS - {"synthetic"} - set(record)
    if missing_top:
        errors.append(f"missing top fields: {sorted(missing_top)}")
    if record.get("method_register_id") != REGISTER_ID:
        errors.append(f"method_register_id must be {REGISTER_ID}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    compiled_by = record.get("compiled_by")
    verified_by = record.get("verified_by")
    for field, seat in (("compiled_by", compiled_by),
                        ("verified_by", verified_by)):
        if seat not in SEATS:
            errors.append(f"{field} must be a known seat")
    if compiled_by is not None and compiled_by == verified_by:
        errors.append("compiler must not verify their own register")
    compiled_at = _ts(record.get("compiled_at"), "compiled_at",
                      errors)
    verified_at = _ts(record.get("verified_at"), "verified_at",
                      errors)
    if compiled_at and verified_at and verified_at < compiled_at:
        errors.append("verified_at must not precede compiled_at")
    asof_dt = compiled_at
    if as_of is not None:
        asof_dt = _ts(as_of, "as_of", errors) or compiled_at
    if as_of is not None and compiled_at and asof_dt \
            and compiled_at > asof_dt:
        errors.append("compiled_at is after as_of (future register)")

    expected = record.get("expected_stages")
    if not isinstance(expected, list) or not expected \
            or not all(isinstance(x, str) for x in expected):
        errors.append("expected_stages must be a non-empty list")
        expected = []
    else:
        if len(set(expected)) != len(expected):
            errors.append("expected_stages repeats a stage")
        bad = sorted(set(expected) - STAGES)
        if bad:
            errors.append(f"expected_stages unknown: {bad}")

    methods = record.get("methods")
    if not isinstance(methods, list) or not methods:
        errors.append("methods must be a non-empty list")
        methods = []
    by_id = {}
    signatures = {}
    active = []
    stale = []
    for i, m in enumerate(methods):
        where = f"methods[{i}]"
        if not isinstance(m, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(m) - METHOD_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = METHOD_FIELDS - set(m)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        mid = m.get("method_id")
        if not isinstance(mid, str) or not SLUG_RE.match(mid):
            errors.append(f"{where}.method_id must be a slug")
            mid = None
        elif mid in by_id:
            errors.append(f"duplicate method_id {mid}")
        if mid:
            by_id[mid] = m
        stage = m.get("stage")
        if stage not in STAGES:
            errors.append(f"{where}.stage unknown: {stage}")
        approach = m.get("approach")
        if approach not in APPROACHES:
            errors.append(f"{where}.approach unknown: {approach}")
        ikind, okind = m.get("input_kind"), m.get("output_kind")
        if ikind not in INPUT_KINDS:
            errors.append(f"{where}.input_kind unknown: {ikind}")
        if okind not in OUTPUT_KINDS:
            errors.append(f"{where}.output_kind unknown: {okind}")
        if stage in STAGE_IO:
            ins, outs = STAGE_IO[stage]
            if ikind in INPUT_KINDS and ikind not in ins:
                errors.append(f"{where} input {ikind} does not "
                              f"fit stage {stage}")
            if okind in OUTPUT_KINDS and okind not in outs:
                errors.append(f"{where} output {okind} does not "
                              f"fit stage {stage}")
        version = m.get("version")
        if not isinstance(version, str) \
                or not SEMVER_RE.match(version):
            errors.append(f"{where}.version must be semver x.y.z")
        params = m.get("parameters_sha256")
        if not isinstance(params, str) or not HASH_RE.match(params):
            errors.append(f"{where}.parameters_sha256 must be "
                          "64-char lowercase sha256 hex")
        elif stage in STAGES and approach in APPROACHES:
            sig = (stage, approach, params)
            if sig in signatures:
                errors.append(
                    f"{where} same stage/approach/parameters as "
                    f"{signatures[sig]} (one method registered "
                    "twice is not two methods)")
            signatures.setdefault(sig, mid)
        model_hash = m.get("model_version_sha256")
        temperature = m.get("temperature")
        seed_policy = m.get("seed_policy")
        if seed_policy not in SEED_POLICIES:
            errors.append(f"{where}.seed_policy unknown")
        replayable = m.get("replayable")
        if not isinstance(replayable, bool):
            errors.append(f"{where}.replayable must be boolean")
        if approach in ("deterministic_rule", "statistical"):
            _hash_or_none(model_hash,
                          f"{where}.model_version_sha256",
                          errors, required=False)
            if model_hash is not None:
                errors.append(f"{where} {approach} must not "
                              "carry a model reference")
            if temperature is not None:
                errors.append(f"{where} {approach} temperature "
                              "must be null")
            if seed_policy != "not_applicable":
                errors.append(f"{where} {approach} seed_policy "
                              "must be not_applicable")
            if replayable is not True:
                errors.append(f"{where} {approach} must be "
                              "replayable")
        elif approach in ("model_assisted", "hybrid"):
            _hash_or_none(model_hash,
                          f"{where}.model_version_sha256",
                          errors, required=True)
            if not isinstance(temperature, (int, float)) \
                    or isinstance(temperature, bool) \
                    or not 0 <= temperature <= 2:
                errors.append(f"{where}.temperature must be a "
                              "number in [0, 2] (declared, "
                              "never floating)")
            if seed_policy not in ("fixed_seed",
                                   "seedless_declared"):
                errors.append(f"{where} model method must "
                              "declare fixed_seed or "
                              "seedless_declared")
            if seed_policy == "seedless_declared" \
                    and replayable is True:
                errors.append(f"{where} seedless model method "
                              "cannot claim replayable")
        elif approach == "human_review":
            if model_hash is not None or temperature is not None:
                errors.append(f"{where} human_review must not "
                              "carry model/temperature")
            if seed_policy != "not_applicable":
                errors.append(f"{where} human_review seed_policy "
                              "must be not_applicable")
        rubric = m.get("rubric_sha256")
        _hash_or_none(rubric, f"{where}.rubric_sha256", errors,
                      required=(approach == "human_review"
                                or stage == "adjudication"))
        if approach not in ("human_review", "hybrid") \
                and stage != "adjudication" and rubric is not None:
            errors.append(f"{where} rubric only for human/hybrid "
                          "or adjudication methods")
        decider = m.get("final_decider")
        if decider not in FINAL_DECIDERS:
            errors.append(f"{where}.final_decider unknown")
        if stage == "adjudication" and decider != "human":
            errors.append(f"{where} adjudication must end with "
                          "a human final decider, never a model "
                          "or rule alone")
        if approach == "human_review" and decider != "human":
            errors.append(f"{where} human_review final_decider "
                          "must be human")
        if approach == "model_assisted" and decider == "human":
            errors.append(f"{where} model_assisted with human "
                          "decider is hybrid, register it as such")
        limitations = m.get("limitations_sha256")
        if not isinstance(limitations, str) \
                or not HASH_RE.match(limitations):
            errors.append(f"{where}.limitations_sha256 must be "
                          "64-char lowercase sha256 hex "
                          "(declared limits, not fine print)")
        modes = m.get("failure_modes")
        if not isinstance(modes, list) or not modes \
                or not all(isinstance(x, str)
                           and SLUG_RE.match(x) for x in modes):
            errors.append(f"{where}.failure_modes must be a "
                          "non-empty list of slugs")
        elif len(set(modes)) != len(modes):
            errors.append(f"{where}.failure_modes repeats a mode")
        owner, reviewer = m.get("owner"), m.get("reviewed_by")
        for field, seat in (("owner", owner),
                            ("reviewed_by", reviewer)):
            if seat not in SEATS:
                errors.append(f"{where}.{field} must be a "
                              "known seat")
        if owner is not None and owner == reviewer:
            errors.append(f"{where} owner must not review their "
                          "own method")
        registered = _ts(m.get("registered_at"),
                         f"{where}.registered_at", errors)
        reviewed = _ts(m.get("last_reviewed_at"),
                       f"{where}.last_reviewed_at", errors)
        if registered and reviewed and reviewed < registered:
            errors.append(f"{where} last_reviewed_at precedes "
                          "registered_at")
        if reviewed and compiled_at and reviewed > compiled_at:
            errors.append(f"{where} last_reviewed_at after "
                          "compiled_at")
        status = m.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status unknown: {status}")
        sup = m.get("superseded_by")
        if status == "deprecated":
            if not isinstance(sup, str) or not sup:
                errors.append(f"{where} deprecated method must "
                              "name superseded_by")
            elif sup == mid:
                errors.append(f"{where} supersedes itself")
        elif status in STATUSES and sup is not None:
            errors.append(f"{where} {status} method must have "
                          "superseded_by null")
        if status == "active":
            active.append(m)
            if reviewed and asof_dt \
                    and (asof_dt - reviewed).days > stale_days:
                stale.append(mid)

    ids = [m.get("method_id") for m in methods
           if isinstance(m, dict)]
    if ids != sorted(ids, key=lambda x: x or ""):
        errors.append("methods must be sorted by method_id")
    for m in methods:
        if not isinstance(m, dict) \
                or m.get("status") != "deprecated":
            continue
        seen, cur = set(), m
        while isinstance(cur, dict) \
                and cur.get("status") == "deprecated":
            nxt = cur.get("superseded_by")
            if nxt in seen:
                errors.append(f"supersession cycle at {nxt}")
                break
            seen.add(nxt)
            if nxt not in by_id:
                errors.append(f"superseded_by {nxt} not "
                              "registered")
                break
            cur = by_id[nxt]
        else:
            if isinstance(cur, dict) \
                    and cur.get("status") != "active":
                errors.append(
                    f"deprecated chain from "
                    f"{m.get('method_id')} does not end at an "
                    "active method")
            elif isinstance(cur, dict) \
                    and cur.get("stage") != m.get("stage"):
                errors.append(
                    f"successor of {m.get('method_id')} is a "
                    "different stage (a rerank method cannot "
                    "succeed an extraction method)")

    active_stages = {m.get("stage") for m in active}
    missing_stages = sorted(set(expected) - active_stages)
    derived = {
        "total_methods": len(methods),
        "active_methods": len(active),
        "stages_covered": len(active_stages & STAGES),
        "missing_expected_stages": missing_stages,
        "stale_active_methods": sorted(x for x in stale if x),
    }
    for field, key in (
            ("declared_total_methods", "total_methods"),
            ("declared_active_methods", "active_methods"),
            ("declared_stages_covered", "stages_covered")):
        if record.get(field) != derived[key]:
            errors.append(f"{field} {record.get(field)!r} != "
                          f"derived {derived[key]}")
    rh = record.get("register_hash")
    if not isinstance(rh, str) or not HASH_RE.match(rh):
        errors.append("register_hash must be 64-char lowercase "
                      "sha256 hex")
    elif rh != register_digest(record):
        errors.append("register_hash does not recompute "
                      "(register edited after compilation)")

    if used_method_ids is not None:
        if not isinstance(used_method_ids, list) \
                or not used_method_ids or not all(
                    isinstance(x, str) for x in used_method_ids):
            errors.append("used cross-check must be a non-empty "
                          "list of method ids")
        else:
            if len(set(used_method_ids)) != len(used_method_ids):
                errors.append("used cross-check repeats a "
                              "method id")
            for mid in used_method_ids:
                meth = by_id.get(mid)
                if meth is None:
                    errors.append(f"run used unregistered "
                                  f"method {mid}")
                elif meth.get("status") != "active":
                    errors.append(f"run used "
                                  f"{meth.get('status')} "
                                  f"method {mid}")

    if errors:
        return {"verdict": "invalid_methods", "errors": errors,
                **derived, **base}
    if missing_stages or stale:
        return {"verdict": "method_gaps", "errors": [],
                **derived, **base,
                "note": "预期阶段无活跃方法或复核已过期，"
                        "缺信号本身即证据，不冒充齐全；"
                        "真数仍 0/68。"}
    return {"verdict": "methods_valid", "errors": [], **derived,
            **base,
            "note": "方法对版≠方法有效≠已运行≠已验收≠已翻数；"
                    "真数仍 0/68。"}


def _load(path):
    if path is None:
        return None
    p = Path(path)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("path", nargs="?", help="method register JSON")
    ap.add_argument("--used", help="JSON list of used method ids")
    ap.add_argument("--as-of", help="ISO timestamp")
    ap.add_argument("--stale-days", type=int, default=STALE_DAYS)
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        used = _load(args.used) if args.used else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_methods(record, used_method_ids=used,
                           as_of=args.as_of,
                           stale_days=args.stale_days)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "methods_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
