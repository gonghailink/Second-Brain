#!/usr/bin/env python3
"""Validate the semantic contrast result register. Local only.

Distinct from neighbours: output_check validates artifacts handed
back to a user, judge/score the scoring of an answer, pass/accept/
close the gates after scoring; this tool validates the per-case
result register of a run -- one row per case saying how that case
came out. Each result registers only its answer sha256 and byte
count (never plaintext, credentials or gold text), its outcome,
score in basis points, confidence, evidence/citation counts,
latency and timing. Outcome and score must agree: correct scores
high, partial in the middle, incorrect low, and refusal/error/
timeout carry no score at all -- a refusal dressed as a zero, or
an error averaged in as a wrong answer, is rejected. A correct
result must cite evidence; a refusal must name its reason; an
error must name its code. The same case twice in one run, or the
same answer hash under two result ids, is one result masquerading
as two and is rejected. Declared totals and the declared pass
rate are derived and must match verbatim -- a pass rate computed
over only the answered cases, quietly dropping refusals and
errors from the denominator, does not recompute and is rejected.
Expected cases with no result, and results stale past the
freshness window, are an honest result_gaps verdict (a missing
expected signal is evidence), never silently complete. An
optional cases cross-check requires every result to belong to a
registered case and every registered case to have a result.
Absent register is honest no_results. This tool never reads an
answer, judges it correct or flips the number:
flips_true_number is always False, true number still 0/68,
contrast 0/100. Synthetic never counts. Exit 0 = results valid,
1 = invalid/gaps/no_results/synthetic, 2 = unreadable.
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
REGISTER_ID = "semantic-result-register-1"
OUTCOMES = {"correct", "partial", "incorrect", "refusal",
            "error", "timeout"}
SCORED = {"correct", "partial", "incorrect"}
# outcome -> (min_bp, max_bp) inclusive; unscored must be null
SCORE_BANDS = {"correct": (8000, 10000),
               "partial": (2000, 7999),
               "incorrect": (0, 1999)}
REFUSAL_REASONS = {"insufficient_evidence", "out_of_scope",
                   "policy", "ambiguous_question",
                   "source_unavailable"}
ERROR_CODES = {"provider_down", "rate_limited", "bad_input",
               "internal", "quota_exhausted"}
MAX_BYTES = 50 * 1024 * 1024
MAX_LATENCY_MS = 3600 * 1000
FRESH_DAYS = 30
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "content", "contents", "plaintext",
             "raw_text", "gold_answer", "expected_answer",
             "mapping", "route_mapping", "private_key", "cookie",
             "transcript", "prompt_text", "claimed_accuracy"}
TOP_FIELDS = {"result_register_id", "item", "run_ref",
              "compiled_by", "compiled_at", "verified_by",
              "verified_at", "expected_case_refs",
              "declared_total_results", "declared_correct",
              "declared_pass_rate_bp", "register_hash", "price",
              "synthetic", "results"}
RESULT_FIELDS = {"result_id", "case_ref", "outcome", "score_bp",
                 "confidence", "answer_sha256", "answer_bytes",
                 "evidence_count", "citation_count",
                 "refusal_reason", "error_code", "latency_ms",
                 "started_at", "finished_at"}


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


def check_results(record, case_refs=None, as_of=None):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_results", "errors": [], **base,
                "note": "无结果登记实物；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid_results",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base, "note": "合成结果永不计真；真数仍 0/68。"}
    errors = []
    _forbidden(record, "results", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields: {sorted(unknown)}")
    missing_top = TOP_FIELDS - {"synthetic"} - set(record)
    if missing_top:
        errors.append(f"missing top fields: {sorted(missing_top)}")
    if record.get("result_register_id") != REGISTER_ID:
        errors.append(f"result_register_id must be {REGISTER_ID}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    run_ref = record.get("run_ref")
    if not isinstance(run_ref, str) or not SLUG_RE.match(run_ref):
        errors.append("run_ref must be a slug")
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

    expected = record.get("expected_case_refs")
    if not isinstance(expected, list) or not expected \
            or not all(isinstance(x, str) and SLUG_RE.match(x)
                       for x in expected):
        errors.append("expected_case_refs must be a non-empty "
                      "list of slugs")
        expected = []
    elif len(set(expected)) != len(expected):
        errors.append("expected_case_refs repeats a case")

    results = record.get("results")
    if not isinstance(results, list) or not results:
        errors.append("results must be a non-empty list")
        results = []
    by_id = {}
    hashes = {}
    seen_cases = {}
    counts = {o: 0 for o in OUTCOMES}
    stale = []
    for i, s in enumerate(results):
        where = f"results[{i}]"
        if not isinstance(s, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(s) - RESULT_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = RESULT_FIELDS - set(s)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        rid = s.get("result_id")
        if not isinstance(rid, str) or not SLUG_RE.match(rid):
            errors.append(f"{where}.result_id must be a slug")
            rid = None
        elif rid in by_id:
            errors.append(f"duplicate result_id {rid}")
        if rid:
            by_id[rid] = s
        case_ref = s.get("case_ref")
        if not isinstance(case_ref, str) \
                or not SLUG_RE.match(case_ref):
            errors.append(f"{where}.case_ref must be a slug")
            case_ref = None
        elif case_ref in seen_cases:
            errors.append(f"case {case_ref} has two results in "
                          f"one run ({seen_cases[case_ref]} and "
                          f"{rid}); one case, one result")
        else:
            seen_cases[case_ref] = rid
        outcome = s.get("outcome")
        if outcome not in OUTCOMES:
            errors.append(f"{where}.outcome unknown: {outcome}")
        else:
            counts[outcome] += 1
        score = s.get("score_bp")
        if outcome in SCORED:
            lo, hi = SCORE_BANDS[outcome]
            if not _int(score) or not lo <= score <= hi:
                errors.append(f"{where} {outcome} score_bp must "
                              f"be an int {lo}..{hi}, got "
                              f"{score!r} (outcome and score "
                              "must agree)")
        elif outcome in OUTCOMES and score is not None:
            errors.append(f"{where} {outcome} must carry "
                          "score_bp null (a refusal/error is "
                          "not a zero score)")
        conf = s.get("confidence")
        if outcome in SCORED:
            if not isinstance(conf, (int, float)) \
                    or isinstance(conf, bool) \
                    or not 0 < conf < 1:
                errors.append(f"{where}.confidence must be "
                              "strictly inside (0, 1); absolute "
                              "certainty is rejected")
        elif outcome in OUTCOMES and conf is not None:
            errors.append(f"{where} {outcome} must carry "
                          "confidence null")
        digest = s.get("answer_sha256")
        size = s.get("answer_bytes")
        if outcome in SCORED or outcome == "refusal":
            if not isinstance(digest, str) \
                    or not HASH_RE.match(digest):
                errors.append(f"{where}.answer_sha256 must be "
                              "64-char lowercase sha256 hex")
            elif digest in hashes:
                errors.append(f"duplicate answer_sha256 under "
                              f"{hashes[digest]} and {rid} "
                              "(one answer masquerading as two)")
            else:
                hashes[digest] = rid
            if not _int(size) or size < 1 or size > MAX_BYTES:
                errors.append(f"{where}.answer_bytes must be an "
                              f"int 1..{MAX_BYTES} (bytes, not "
                              "chars)")
        elif outcome in OUTCOMES:
            if digest is not None or size is not None:
                errors.append(f"{where} {outcome} produced no "
                              "answer; answer_sha256/answer_bytes "
                              "must be null")
        ev = s.get("evidence_count")
        cit = s.get("citation_count")
        for field, val in (("evidence_count", ev),
                           ("citation_count", cit)):
            if not _int(val) or val < 0:
                errors.append(f"{where}.{field} must be an "
                              "int >= 0")
        if outcome == "correct" and _int(cit) and cit < 1:
            errors.append(f"{where} correct result must cite "
                          "at least one source")
        if _int(ev) and _int(cit) and cit > ev:
            errors.append(f"{where} citation_count exceeds "
                          "evidence_count")
        reason = s.get("refusal_reason")
        if outcome == "refusal":
            if reason not in REFUSAL_REASONS:
                errors.append(f"{where} refusal must name a "
                              "refusal_reason")
        elif outcome in OUTCOMES and reason is not None:
            errors.append(f"{where} {outcome} must have "
                          "refusal_reason null")
        code = s.get("error_code")
        if outcome in ("error", "timeout"):
            if code not in ERROR_CODES and not (
                    outcome == "timeout" and code == "timeout"):
                errors.append(f"{where} {outcome} must name an "
                              "error_code")
        elif outcome in OUTCOMES and code is not None:
            errors.append(f"{where} {outcome} must have "
                          "error_code null")
        latency = s.get("latency_ms")
        if not _int(latency) or latency < 0 \
                or latency > MAX_LATENCY_MS:
            errors.append(f"{where}.latency_ms must be an int "
                          f"0..{MAX_LATENCY_MS}")
        started = _ts(s.get("started_at"),
                      f"{where}.started_at", errors)
        finished = _ts(s.get("finished_at"),
                       f"{where}.finished_at", errors)
        if started and finished:
            if finished < started:
                errors.append(f"{where} finished_at precedes "
                              "started_at")
            elif _int(latency):
                span_ms = (finished - started).total_seconds() \
                    * 1000
                if abs(span_ms - latency) > 1000:
                    errors.append(f"{where} latency_ms {latency} "
                                  "does not match started/"
                                  "finished span")
        if finished and compiled_at and finished > compiled_at:
            errors.append(f"{where} finished_at after compiled_at")
        if finished and asof_dt and (asof_dt - finished).days \
                > FRESH_DAYS:
            stale.append(rid)

    ids = [s.get("result_id") for s in results
           if isinstance(s, dict)]
    if ids != sorted(ids, key=lambda x: x or ""):
        errors.append("results must be sorted by result_id")
    missing_cases = sorted(set(expected) - set(seen_cases))
    extra_cases = sorted(set(seen_cases) - set(expected)) \
        if expected else []
    if extra_cases:
        errors.append(f"results for undeclared cases: "
                      f"{extra_cases}")
    total = len(results)
    # denominator is every result: refusals/errors/timeouts count
    pass_rate_bp = (counts["correct"] * 10000 // total) \
        if total else 0
    derived = {
        "total_results": total,
        "correct": counts["correct"],
        "partial": counts["partial"],
        "incorrect": counts["incorrect"],
        "refusal": counts["refusal"],
        "error": counts["error"],
        "timeout": counts["timeout"],
        "pass_rate_bp": pass_rate_bp,
        "missing_expected_cases": missing_cases,
        "stale_results": sorted(x for x in stale if x),
    }
    for field, key in (
            ("declared_total_results", "total_results"),
            ("declared_correct", "correct"),
            ("declared_pass_rate_bp", "pass_rate_bp")):
        if record.get(field) != derived[key]:
            errors.append(f"{field} {record.get(field)!r} != "
                          f"derived {derived[key]} (pass rate "
                          "denominator is every result, "
                          "refusals/errors included)")
    rh = record.get("register_hash")
    if not isinstance(rh, str) or not HASH_RE.match(rh):
        errors.append("register_hash must be 64-char lowercase "
                      "sha256 hex")
    elif rh != register_digest(record):
        errors.append("register_hash does not recompute "
                      "(register edited after compilation)")

    if case_refs is not None:
        if not isinstance(case_refs, list) or not case_refs \
                or not all(isinstance(x, str)
                           for x in case_refs):
            errors.append("cases cross-check must be a "
                          "non-empty list of case refs")
        else:
            if len(set(case_refs)) != len(case_refs):
                errors.append("cases cross-check repeats a case")
            for cref in sorted(set(seen_cases) - set(case_refs)):
                errors.append(f"result for unregistered case "
                              f"{cref}")
            for cref in sorted(set(case_refs) - set(seen_cases)):
                errors.append(f"registered case {cref} has no "
                              "result")

    if errors:
        return {"verdict": "invalid_results", "errors": errors,
                **derived, **base}
    if missing_cases or stale:
        return {"verdict": "result_gaps", "errors": [],
                **derived, **base,
                "note": "预期案例无结果或结果已过期，缺信号"
                        "本身即证据，不冒充齐全；真数仍 0/68。"}
    return {"verdict": "results_valid", "errors": [], **derived,
            **base,
            "note": "结果对版≠答对≠已验收≠已翻数；"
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
    ap.add_argument("path", nargs="?", help="result register JSON")
    ap.add_argument("--cases", help="JSON list of case refs")
    ap.add_argument("--as-of", help="ISO timestamp")
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        cases = _load(args.cases) if args.cases else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_results(record, case_refs=cases,
                           as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "results_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
