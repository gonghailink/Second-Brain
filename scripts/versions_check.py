#!/usr/bin/env python3
"""Validate the semantic component-version pin manifest. Local only.

Distinct from neighbours: releases_check validates the release
registry over time, method_check one method's pinned version,
snapshot_check one quoted snapshot. This tool validates one
run's version manifest for semantic_contrast100: the exact
component versions a semantic run used, so the run is
reproducible and no component silently floats.

Rules: required components corpus / embedding_model /
rerank_model / prompt_template / schema / engine_code, each
exactly once (optional tokenizer / judge_rubric at most once,
unknown components rejected). Every version is strict semver
pinned exactly -- floating labels (latest/main/head) and range
operators (^ ~ >= <= * x) are rejected, never resolved here.
Each pin carries a unique 64-hex artifact_hash, pinned_at
(timezone-carrying, not after as_of), pinned_by in OWNERS and
verified_by != pinned_by. Status must be active in a run
manifest (deprecated pins are not run). Compatibility: schema
major must equal engine_code major, and corpus declares
schema_major equal to the schema pin's major. Against a
previous manifest no component may silently downgrade: a lower
version needs a real rollback_reason on that pin. Declared
count must match; versions_hash must recompute from canonical
JSON. Absent/empty manifest is honest no_versions_record,
which is not evidence versions were pinned. Never flips the
number: flips_true_number always False, true 0/68, contrast
0/100, price=null. Synthetic never counts. Exit 0 = manifest
valid, 1 = invalid/no_versions_record/synthetic, 2 unreadable.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from blocker_check import OWNERS
from ledger_check import ITEM

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEMVER_RE = re.compile(
    r"^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$")
REQUIRED = ("corpus", "embedding_model", "rerank_model",
            "prompt_template", "schema", "engine_code")
OPTIONAL = ("tokenizer", "judge_rubric")
FLOATING = {"latest", "main", "master", "head", "stable",
            "current", "default", "*", "x"}
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (hash only, "
                              "no key content/credentials)")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _ts(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be an ISO timestamp string")
        return None
    try:
        dt = datetime.datetime.fromisoformat(value.strip())
    except ValueError:
        errors.append(f"{field} is not ISO datetime")
        return None
    if dt.tzinfo is None:
        errors.append(f"{field} must carry a timezone")
        return None
    return dt


def _real(value):
    return isinstance(value, str) and bool(value.strip()) \
        and value.strip().lower() not in PLACEHOLDERS


def _semver(value):
    if not isinstance(value, str):
        return None
    m = SEMVER_RE.match(value.strip())
    if not m:
        return None
    return tuple(int(g) for g in m.groups())


def versions_hash(pins):
    canonical = json.dumps(pins, ensure_ascii=False,
                           sort_keys=True,
                           separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _pin_map(record):
    pins = record.get("pins") if isinstance(record, dict) else None
    if not isinstance(pins, list):
        return {}
    out = {}
    for pin in pins:
        if isinstance(pin, dict) \
                and isinstance(pin.get("component"), str):
            out[pin["component"]] = pin
    return out


def check_versions(record, as_of=None, previous=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}

    def empty(verdict, note=None):
        out = {"verdict": verdict, "pins": 0, "components": [],
               "errors": errors, **base}
        if note:
            out["note"] = note
        return out

    if record is None:
        return empty("no_versions_record",
                     "无版本清单≠版本已钉死；真数仍 0/68。")
    if not isinstance(record, dict):
        errors.append("record must be an object")
        return empty("invalid")
    if record.get("synthetic") is True:
        return empty("synthetic_not_counted")
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("version manifest must not claim "
                      "flips_true_number")
    pins = record.get("pins")
    if pins is None or pins == []:
        if errors:
            return empty("invalid")
        return empty("no_versions_record",
                     "版本清单为空≠版本已钉死；真数仍 0/68。")
    if not isinstance(pins, list) \
            or not all(isinstance(p, dict) for p in pins):
        errors.append("pins must be a list of objects")
        return empty("invalid")
    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of, "as_of", errors)
    seen, seen_hashes, parsed = set(), set(), {}
    for idx, pin in enumerate(pins):
        where = f"pins[{idx}]"
        comp = pin.get("component")
        if comp not in REQUIRED + OPTIONAL:
            errors.append(f"{where}.component {comp!r} is not a "
                          "known component (required "
                          + "/".join(REQUIRED) + ", optional "
                          + "/".join(OPTIONAL) + ")")
            continue
        if comp in seen:
            errors.append(f"{where}.component {comp} pinned "
                          "twice (one exact version per "
                          "component)")
        seen.add(comp)
        raw = pin.get("version")
        if isinstance(raw, str) and (
                raw.strip().lower() in FLOATING
                or any(c in raw for c in "^~<>=*xX| ")):
            errors.append(f"{where}.version {raw!r} floats "
                          "(latest/range/wildcard never pins a "
                          "run; exact semver only)")
            version = None
        else:
            version = _semver(raw)
            if version is None:
                errors.append(f"{where}.version must be strict "
                              "semver X.Y.Z pinned exactly")
        if version:
            parsed[comp] = version
        if pin.get("status", "active") != "active":
            errors.append(f"{where}.status must be active in a "
                          "run manifest (deprecated pins are "
                          "not run)")
        artifact = pin.get("artifact_hash")
        if not isinstance(artifact, str) \
                or not HASH_RE.match(artifact):
            errors.append(f"{where}.artifact_hash must be "
                          "64-char lowercase sha256 hex")
        elif artifact in seen_hashes:
            errors.append(f"{where}.artifact_hash duplicates "
                          "another component (one artifact may "
                          "not pose as two components)")
        else:
            seen_hashes.add(artifact)
        pinned = _ts(pin.get("pinned_at"),
                     f"{where}.pinned_at", errors)
        if pinned and as_of_dt and pinned > as_of_dt:
            errors.append(f"{where}.pinned_at is after as_of")
        for field in ("pinned_by", "verified_by"):
            if pin.get(field) not in OWNERS:
                errors.append(f"{where}.{field} must be one of "
                              + "/".join(OWNERS))
        if pin.get("pinned_by") is not None \
                and pin.get("pinned_by") == pin.get("verified_by"):
            errors.append(f"{where}.verified_by equals "
                          "pinned_by (no self-verifying your "
                          "own pin)")
        if pin.get("synthetic") is True:
            errors.append(f"{where} is synthetic; never counts")
    missing = [c for c in REQUIRED if c not in seen]
    if missing:
        errors.append("required components missing: "
                      + ",".join(missing)
                      + " (an unpinned component floats)")
    schema_v, engine_v = parsed.get("schema"), parsed.get(
        "engine_code")
    if schema_v and engine_v and schema_v[0] != engine_v[0]:
        errors.append("schema major differs from engine_code "
                      "major (incompatible pins may not run "
                      "together)")
    corpus = _pin_map(record).get("corpus", {})
    if schema_v and corpus.get("schema_major") != schema_v[0]:
        errors.append("corpus.schema_major must equal the "
                      "schema pin major (corpus built for "
                      "another schema may not run)")
    if previous is not None:
        prev = _pin_map(previous)
        for comp, pin in _pin_map(record).items():
            old = _semver(prev.get(comp, {}).get("version"))
            new = parsed.get(comp)
            if old and new and new < old \
                    and not _real(pin.get("rollback_reason")):
                errors.append(
                    f"{comp} downgrades {prev[comp]['version']}"
                    f" -> {pin.get('version')} without a real "
                    "rollback_reason (no silent downgrade)")
    if record.get("declared_total") is not None \
            and record.get("declared_total") != len(pins):
        errors.append("declared_total differs from the pin "
                      "count (hiding a pin breaks the count)")
    declared_hash = record.get("versions_hash")
    if declared_hash is not None \
            and declared_hash != versions_hash(pins):
        errors.append("versions_hash does not recompute from "
                      "the pin list (silent edit)")
    verdict = "invalid" if errors else "versions_valid"
    return {"verdict": verdict, "pins": len(pins),
            "components": sorted(seen), "errors": errors,
            **base,
            "note": "版本清单校验有效≠已运行≠已翻数；"
                    "真数仍报 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义组件版本钉死清单校验（只本地）")
    ap.add_argument("record", nargs="?", help="versions JSON")
    ap.add_argument("--as-of", dest="as_of",
                    help="ISO timestamp for future checks")
    ap.add_argument("--previous", dest="previous",
                    help="previous manifest JSON (downgrade "
                         "needs rollback_reason)")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_versions_record",
                          "note": "no versions record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        previous = None
        if args.previous:
            previous = json.loads(Path(args.previous).read_text(
                encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_versions(record, as_of=args.as_of,
                            previous=previous)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "versions_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
