#!/usr/bin/env python3
"""Validate the semantic contrast verdict declaration. Local only.

Distinct from neighbours: result_check validates the per-case
result register, judge/score the scoring of an answer, pass/
accept/close the gates after a verdict; this tool validates the
verdict declaration itself -- the one statement that says how a
whole contrast run came out. The verdict is derived from the
counts, never taken on trust: cases still missing means pending
(待补), a correct rate at or above the pinned threshold over ALL
cases (refusals, errors and timeouts stay in the denominator)
means pass (过), anything else means fail (不过), and a voided
run is void. A declared verdict that disagrees with the derived
one is rejected, so a pending or failed run cannot be declared
passed by editing one field. The pass threshold is pinned in
this file; a declaration carrying a different threshold is
rejected, so the bar cannot be lowered after the fact. Wording
never outruns the verdict: a public claim is allowed only on a
pass, and no verdict here lights a cell, flips the true number
or makes anything sellable -- those claims are rejected as
overclaim. The next step must match the verdict. The results,
scores and judgement hashes must be three distinct hashes, not
one artifact masquerading as three. An optional results
cross-check ties the declared total/correct and the results
hash to the actual result register. A stale declaration is an
honest verdict_stale, never silently current. Absent register
is honest no_verdict. flips_true_number is always False, true
number still 0/68, contrast 0/100. Synthetic never counts.
Exit 0 = verdict valid, 1 = invalid/stale/no_verdict/synthetic,
2 = unreadable.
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
VERDICT_ID = "semantic-verdict-1"
VERDICTS = {"pass", "fail", "pending", "void"}
COUNT_KEYS = {"correct", "partial", "incorrect", "refusal",
              "error", "timeout"}
# pinned bar: correct over ALL cases, refusals/errors included
PASS_THRESHOLD_BP = 7000
MAX_CASES = 100
FRESH_DAYS = 30
NEXT_STEPS = {"pass": "accept_review", "fail": "rerun_cases",
              "pending": "complete_missing", "void": "void_review"}
CLAIM_LEVELS = {"none", "internal", "public"}
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "content", "contents", "plaintext",
             "raw_text", "gold_answer", "expected_answer",
             "mapping", "route_mapping", "private_key", "cookie",
             "transcript", "prompt_text", "claimed_accuracy"}
TOP_FIELDS = {"verdict_id", "item", "run_ref", "declared_by",
              "declared_at", "verified_by", "verified_at",
              "expected_total_cases", "counts", "declared_total",
              "declared_correct", "declared_missing",
              "declared_pass_rate_bp",
              "declared_pass_threshold_bp", "verdict",
              "public_claim_level", "claim_blind_passed",
              "claim_lit", "claim_true_number_flipped",
              "claim_sellable", "next_step", "reason_sha256",
              "voided", "void_reason_sha256", "confidence",
              "results_sha256", "scores_sha256",
              "judgement_sha256", "register_hash", "price",
              "synthetic"}


def register_digest(record):
    body = {k: v for k, v in record.items() if k != "register_hash"}
    raw = json.dumps(body, sort_keys=True, separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (hash only, "
                              "no content/credentials/gold text)")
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


def _int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def derive_verdict(counts, expected_total, voided):
    """The verdict the counts actually support."""
    total = sum(counts.values())
    if voided:
        return "void", total, expected_total - total
    missing = expected_total - total
    if missing > 0 or total == 0:
        return "pending", total, missing
    rate_bp = counts["correct"] * 10000 // total
    return ("pass" if rate_bp >= PASS_THRESHOLD_BP else "fail",
            total, missing)


def check_verdict(record, results=None, as_of=None):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "derived_verdict": None,
            "pass_rate_bp": None, "errors": [], "gaps": []}
    if record is None:
        return {**base, "verdict": "no_verdict",
                "gaps": ["no verdict declaration on record"]}
    if not isinstance(record, dict):
        return {**base, "verdict": "verdict_invalid",
                "errors": ["verdict declaration must be an object"]}
    errors = []
    _forbidden(record, "verdict", errors)
    extra = set(record) - TOP_FIELDS
    if extra:
        errors.append(f"unknown fields: {sorted(extra)}")
    missing_fields = TOP_FIELDS - set(record) - {"synthetic"}
    if missing_fields:
        errors.append(f"missing fields: {sorted(missing_fields)}")
    if record.get("synthetic") is True:
        return {**base, "verdict": "synthetic_not_counted",
                "errors": errors,
                "gaps": ["synthetic verdict never counts"]}
    if record.get("verdict_id") != VERDICT_ID:
        errors.append(f"verdict_id must be {VERDICT_ID}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if not isinstance(record.get("run_ref"), str) or \
            not SLUG_RE.match(record["run_ref"]):
        errors.append("run_ref must be a slug")
    if record.get("price") is not None:
        errors.append("price must be null (nothing is priced "
                      "or sellable here)")
    declared_by = record.get("declared_by")
    verified_by = record.get("verified_by")
    for field, seat in (("declared_by", declared_by),
                        ("verified_by", verified_by)):
        if seat not in SEATS:
            errors.append(f"{field} must be a known seat")
    if declared_by is not None and declared_by == verified_by:
        errors.append("declarer must not verify own verdict")
    declared_at = _ts(record.get("declared_at"), "declared_at",
                      errors)
    verified_at = _ts(record.get("verified_at"), "verified_at",
                      errors)
    if declared_at and verified_at and verified_at < declared_at:
        errors.append("verified_at before declared_at")
    now = None
    if as_of is not None:
        now = _ts(as_of, "as_of", errors)
    elif verified_at is not None:
        now = verified_at
    if now is not None:
        for field, dt in (("declared_at", declared_at),
                          ("verified_at", verified_at)):
            if dt is not None and dt > now:
                errors.append(f"{field} is in the future")

    expected = record.get("expected_total_cases")
    if not _int(expected) or not 1 <= expected <= MAX_CASES:
        errors.append(f"expected_total_cases must be an int "
                      f"1..{MAX_CASES}")
        expected = 0
    counts = record.get("counts")
    if not isinstance(counts, dict) or set(counts) != COUNT_KEYS:
        errors.append(f"counts must have exactly {sorted(COUNT_KEYS)}")
        counts = {k: 0 for k in COUNT_KEYS}
    for key in sorted(COUNT_KEYS):
        if not _int(counts.get(key)) or counts[key] < 0:
            errors.append(f"counts.{key} must be a non-negative int")
            counts[key] = 0
    voided = record.get("voided")
    if not isinstance(voided, bool):
        errors.append("voided must be a boolean")
        voided = False
    derived, total, missing = derive_verdict(counts, expected,
                                             voided)
    base["derived_verdict"] = derived
    rate_bp = counts["correct"] * 10000 // total if total else 0
    base["pass_rate_bp"] = rate_bp
    if total > expected:
        errors.append("counts total exceeds expected_total_cases")
    for field, want in (("declared_total", total),
                        ("declared_correct", counts["correct"]),
                        ("declared_missing", missing),
                        ("declared_pass_rate_bp", rate_bp)):
        if record.get(field) != want:
            errors.append(f"{field} {record.get(field)!r} != "
                          f"derived {want} (pass rate denominator "
                          "is ALL cases, refusals/errors included)")
    if record.get("declared_pass_threshold_bp") != \
            PASS_THRESHOLD_BP:
        errors.append(f"declared_pass_threshold_bp must be the "
                      f"pinned {PASS_THRESHOLD_BP} (the bar is "
                      "not lowered after the fact)")
    verdict = record.get("verdict")
    if verdict not in VERDICTS:
        errors.append(f"verdict must be one of {sorted(VERDICTS)}")
    elif verdict != derived:
        errors.append(f"declared verdict {verdict!r} != derived "
                      f"{derived!r} from the counts")
    level = record.get("public_claim_level")
    if level not in CLAIM_LEVELS:
        errors.append(f"public_claim_level must be one of "
                      f"{sorted(CLAIM_LEVELS)}")
    elif level == "public" and derived != "pass":
        errors.append("public claim allowed only on a pass "
                      "(wording never outruns the verdict)")
    if record.get("claim_blind_passed") is not (derived == "pass"):
        errors.append("claim_blind_passed must match derived pass")
    for field in ("claim_lit", "claim_true_number_flipped",
                  "claim_sellable"):
        if record.get(field) is not False:
            errors.append(f"{field} must be false (a verdict "
                          "lights nothing, flips nothing, sells "
                          "nothing)")
    if record.get("next_step") != NEXT_STEPS.get(derived):
        errors.append(f"next_step must be "
                      f"{NEXT_STEPS.get(derived)!r} for a "
                      f"{derived} verdict")
    reason = record.get("reason_sha256")
    if derived == "pass":
        if reason is not None:
            errors.append("a pass carries no failure reason")
    elif not isinstance(reason, str) or not HASH_RE.match(reason):
        errors.append(f"a {derived} verdict must carry a "
                      "reason_sha256 (hash only, no plaintext)")
    void_reason = record.get("void_reason_sha256")
    if voided:
        if not isinstance(void_reason, str) or \
                not HASH_RE.match(void_reason):
            errors.append("voided run must carry "
                          "void_reason_sha256")
    elif void_reason is not None:
        errors.append("non-void run must not carry a void reason")
    confidence = record.get("confidence")
    if not isinstance(confidence, (int, float)) or \
            isinstance(confidence, bool) or \
            not 0 < confidence < 1:
        errors.append("confidence must be strictly in (0,1); "
                      "absolute certainty is rejected")
    elif derived == "pass" and confidence > 0.95:
        errors.append("pass confidence above 0.95 is exaggerated")
    hashes = {}
    for field in ("results_sha256", "scores_sha256",
                  "judgement_sha256"):
        value = record.get(field)
        if not isinstance(value, str) or not HASH_RE.match(value):
            errors.append(f"{field} must be a sha256 hex digest")
        else:
            hashes[field] = value
    if len(set(hashes.values())) != len(hashes):
        errors.append("results/scores/judgement hashes must be "
                      "distinct (one artifact is not three)")
    if record.get("register_hash") != register_digest(record):
        errors.append("register_hash does not recompute "
                      "(declaration changed after hashing)")

    if results is not None:
        rows = results.get("results") if isinstance(results,
                                                     dict) else None
        if not isinstance(rows, list):
            errors.append("results cross-check needs a result "
                          "register with a results list")
        else:
            r_total = len(rows)
            r_correct = sum(1 for r in rows
                            if isinstance(r, dict) and
                            r.get("outcome") == "correct")
            if r_total != total or r_correct != counts["correct"]:
                errors.append(f"counts drift from result register: "
                              f"declared total/correct "
                              f"{total}/{counts['correct']} vs "
                              f"register {r_total}/{r_correct}")
            reg_hash = results.get("register_hash")
            if reg_hash is not None and \
                    reg_hash != record.get("results_sha256"):
                errors.append("results_sha256 does not match the "
                              "result register hash")

    gaps = []
    if derived == "pending" and missing > 0:
        gaps.append(f"verdict_pending: {missing} expected case(s) "
                    "have no result yet")
    stale = False
    if now is not None and declared_at is not None and \
            (now - declared_at).days > FRESH_DAYS:
        stale = True
        gaps.append(f"verdict declared over {FRESH_DAYS} days ago; "
                    "not a current verdict")
    base["errors"] = errors
    base["gaps"] = gaps
    if errors:
        return {**base, "verdict": "verdict_invalid"}
    if stale:
        return {**base, "verdict": "verdict_stale"}
    return {**base, "verdict": "verdict_valid"}


def _load(path):
    if path is None:
        return None
    p = Path(path)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("path", nargs="?", help="verdict declaration JSON")
    ap.add_argument("--results", help="result register JSON")
    ap.add_argument("--as-of", help="ISO timestamp")
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        results = _load(args.results) if args.results else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_verdict(record, results=results,
                           as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "verdict_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
