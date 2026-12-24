#!/usr/bin/env python3
"""Validate a semantic contrast appeal register. Local only.

Distinct from neighbours: verdict_check validates the verdict
declaration itself, result_check the per-case results, judge/
score the scoring, pass/accept/close the gates after a verdict;
this tool validates an appeal against a verdict -- the one
register that says a declared verdict is being challenged, on
what grounds, by whom, and how the challenge ended. An appeal
never rewrites history by itself: filing one does not change
the verdict, and even an overturned appeal does not declare a
pass -- it only sends the run back to re-derive the verdict
from the counts. No appeal lights a cell, flips the true
number or makes anything sellable; those claims are rejected
as overclaim. A pending verdict is not appealable (complete
the missing cases first). The appeal window is pinned in this
file; a late appeal is rejected, so the window cannot be
stretched after the fact. The reviewer must be independent:
neither the appellant nor the seat that declared the verdict
may review the appeal. Grounds and evidence are hashes only,
never plaintext, gold text or credentials. A second-round
appeal is allowed only on new evidence. An optional verdict
cross-check ties the appeal to the actual verdict register.
A pending appeal left undecided too long is an honest
appeal_stale, never silently current. Absent register is
honest no_appeal. flips_true_number is always False, true
number still 0/68, contrast 0/100. Synthetic never counts.
Exit 0 = appeal valid, 1 = invalid/stale/no_appeal/synthetic,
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
APPEAL_ID = "semantic-appeal-1"
APPEALABLE = {"pass", "fail", "void"}
GROUNDS = {"scoring_error", "evidence_missed",
           "denominator_error", "threshold_misapplied",
           "procedure_breach", "new_evidence",
           "conflict_of_interest"}
STATUSES = {"pending", "upheld", "overturned",
            "partially_upheld", "remanded", "withdrawn"}
DECIDED = {"upheld", "overturned", "partially_upheld",
           "remanded"}
NEXT_STEPS = {"pending": "await_review",
              "upheld": "verdict_stands",
              "overturned": "rederive_verdict",
              "partially_upheld": "rescore_affected_cases",
              "remanded": "rerun_judgement",
              "withdrawn": "closed_withdrawn"}
# pinned: days after the verdict declaration to file an appeal
APPEAL_WINDOW_DAYS = 14
MAX_ROUND = 2
STALE_PENDING_DAYS = 30
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "content", "contents", "plaintext",
             "raw_text", "gold_answer", "expected_answer",
             "mapping", "route_mapping", "private_key", "cookie",
             "transcript", "prompt_text", "claimed_accuracy"}
TOP_FIELDS = {"appeal_id", "item", "run_ref", "verdict_sha256",
              "appealed_verdict", "original_declared_by",
              "verdict_declared_at", "appellant", "filed_at",
              "appeal_round", "grounds", "grounds_sha256",
              "evidence_sha256s", "evidence_new_since_verdict",
              "reviewer", "reviewed_at", "status",
              "decision_sha256", "withdrawn_reason_sha256",
              "declared_window_days", "next_step",
              "claim_verdict_changed", "claim_pass_declared",
              "claim_lit", "claim_true_number_flipped",
              "claim_sellable", "register_hash", "price",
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


def _hash(value):
    return isinstance(value, str) and bool(HASH_RE.match(value))


def check_appeal(record, verdict=None, as_of=None):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "status": None, "errors": [],
            "gaps": []}
    if record is None:
        return {**base, "verdict": "no_appeal",
                "gaps": ["no appeal register on record"]}
    if not isinstance(record, dict):
        return {**base, "verdict": "appeal_invalid",
                "errors": ["appeal register must be an object"]}
    errors = []
    _forbidden(record, "appeal", errors)
    extra = set(record) - TOP_FIELDS
    if extra:
        errors.append(f"unknown fields: {sorted(extra)}")
    missing_fields = TOP_FIELDS - set(record) - {"synthetic"}
    if missing_fields:
        errors.append(f"missing fields: {sorted(missing_fields)}")
    if record.get("synthetic") is True:
        return {**base, "verdict": "synthetic_not_counted",
                "errors": errors,
                "gaps": ["synthetic appeal never counts"]}
    if record.get("appeal_id") != APPEAL_ID:
        errors.append(f"appeal_id must be {APPEAL_ID}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if not isinstance(record.get("run_ref"), str) or \
            not SLUG_RE.match(record["run_ref"]):
        errors.append("run_ref must be a slug")
    if record.get("price") is not None:
        errors.append("price must be null (nothing is priced "
                      "or sellable here)")
    if not _hash(record.get("verdict_sha256")):
        errors.append("verdict_sha256 must be a sha256 hex digest")
    appealed = record.get("appealed_verdict")
    if appealed == "pending":
        errors.append("a pending verdict is not appealable "
                      "(complete the missing cases first)")
    elif appealed not in APPEALABLE:
        errors.append(f"appealed_verdict must be one of "
                      f"{sorted(APPEALABLE)}")
    appellant = record.get("appellant")
    original = record.get("original_declared_by")
    reviewer = record.get("reviewer")
    for field, seat in (("appellant", appellant),
                        ("original_declared_by", original)):
        if seat not in SEATS:
            errors.append(f"{field} must be a known seat")
    status = record.get("status")
    if status not in STATUSES:
        errors.append(f"status must be one of {sorted(STATUSES)}")
    base["status"] = status if status in STATUSES else None
    if reviewer is not None and reviewer not in SEATS:
        errors.append("reviewer must be a known seat or null")
    if status in DECIDED and reviewer is None:
        errors.append("a decided appeal must name its reviewer")
    if reviewer is not None and reviewer == appellant:
        errors.append("appellant must not review own appeal")
    if reviewer is not None and reviewer == original:
        errors.append("the seat that declared the verdict must "
                      "not review the appeal against it")

    declared_at = _ts(record.get("verdict_declared_at"),
                      "verdict_declared_at", errors)
    filed_at = _ts(record.get("filed_at"), "filed_at", errors)
    reviewed_at = None
    if record.get("reviewed_at") is not None:
        reviewed_at = _ts(record.get("reviewed_at"),
                          "reviewed_at", errors)
    if status in DECIDED and reviewed_at is None and \
            record.get("reviewed_at") is None:
        errors.append("a decided appeal must carry reviewed_at")
    if status == "pending" and reviewed_at is not None:
        errors.append("a pending appeal has no reviewed_at yet")
    if declared_at and filed_at:
        if filed_at < declared_at:
            errors.append("filed_at before the verdict was "
                          "declared")
        elif (filed_at - declared_at).days > APPEAL_WINDOW_DAYS:
            errors.append(f"appeal filed after the pinned "
                          f"{APPEAL_WINDOW_DAYS}-day window "
                          "(the window is not stretched after "
                          "the fact)")
    if record.get("declared_window_days") != APPEAL_WINDOW_DAYS:
        errors.append(f"declared_window_days must be the pinned "
                      f"{APPEAL_WINDOW_DAYS}")
    if filed_at and reviewed_at and reviewed_at < filed_at:
        errors.append("reviewed_at before filed_at")
    now = None
    if as_of is not None:
        now = _ts(as_of, "as_of", errors)
    elif reviewed_at is not None:
        now = reviewed_at
    elif filed_at is not None:
        now = filed_at
    if now is not None:
        for field, dt in (("verdict_declared_at", declared_at),
                          ("filed_at", filed_at),
                          ("reviewed_at", reviewed_at)):
            if dt is not None and dt > now:
                errors.append(f"{field} is in the future")

    round_no = record.get("appeal_round")
    if not isinstance(round_no, int) or \
            isinstance(round_no, bool) or \
            not 1 <= round_no <= MAX_ROUND:
        errors.append(f"appeal_round must be an int "
                      f"1..{MAX_ROUND}")
        round_no = 1
    grounds = record.get("grounds")
    if grounds not in GROUNDS:
        errors.append(f"grounds must be one of {sorted(GROUNDS)}")
    if round_no == 2 and grounds != "new_evidence":
        errors.append("a second-round appeal is allowed only "
                      "on new_evidence")
    new_evidence = record.get("evidence_new_since_verdict")
    if not isinstance(new_evidence, bool):
        errors.append("evidence_new_since_verdict must be a "
                      "boolean")
    elif grounds == "new_evidence" and new_evidence is not True:
        errors.append("new_evidence grounds require evidence "
                      "new since the verdict")
    if not _hash(record.get("grounds_sha256")):
        errors.append("grounds_sha256 must be a sha256 hex "
                      "digest (hash only, no plaintext)")
    evidence = record.get("evidence_sha256s")
    if not isinstance(evidence, list) or not evidence:
        errors.append("evidence_sha256s must be a non-empty list")
        evidence = []
    for value in evidence:
        if not _hash(value):
            errors.append("every evidence entry must be a "
                          "sha256 hex digest")
    if len(set(evidence)) != len(evidence):
        errors.append("evidence hashes must be distinct")
    if record.get("grounds_sha256") in evidence:
        errors.append("grounds hash must not double as evidence")

    decision = record.get("decision_sha256")
    if status in DECIDED:
        if not _hash(decision):
            errors.append("a decided appeal must carry "
                          "decision_sha256 (hash only)")
    elif decision is not None:
        errors.append("an undecided appeal carries no decision")
    withdrawn = record.get("withdrawn_reason_sha256")
    if status == "withdrawn":
        if not _hash(withdrawn):
            errors.append("a withdrawn appeal must carry "
                          "withdrawn_reason_sha256")
    elif withdrawn is not None:
        errors.append("only a withdrawn appeal carries a "
                      "withdrawn reason")
    if status in STATUSES and \
            record.get("next_step") != NEXT_STEPS[status]:
        errors.append(f"next_step must be "
                      f"{NEXT_STEPS[status]!r} for a "
                      f"{status} appeal")
    # an appeal changes nothing by itself; even overturned only
    # sends the run back to re-derive, never declares a pass
    for field in ("claim_verdict_changed", "claim_pass_declared",
                  "claim_lit", "claim_true_number_flipped",
                  "claim_sellable"):
        if record.get(field) is not False:
            errors.append(f"{field} must be false (an appeal "
                          "changes no verdict, declares no pass, "
                          "lights nothing, flips nothing, sells "
                          "nothing)")
    if record.get("register_hash") != register_digest(record):
        errors.append("register_hash does not recompute "
                      "(register changed after hashing)")

    if verdict is not None:
        if not isinstance(verdict, dict):
            errors.append("verdict cross-check needs a verdict "
                          "register object")
        else:
            if verdict.get("register_hash") != \
                    record.get("verdict_sha256"):
                errors.append("verdict_sha256 does not match "
                              "the verdict register hash")
            if verdict.get("verdict") != appealed:
                errors.append("appealed_verdict drift from the "
                              "verdict register")
            if verdict.get("declared_by") != original:
                errors.append("original_declared_by drift from "
                              "the verdict register")
            if verdict.get("declared_at") != \
                    record.get("verdict_declared_at"):
                errors.append("verdict_declared_at drift from "
                              "the verdict register")
            if verdict.get("run_ref") != record.get("run_ref"):
                errors.append("run_ref drift from the verdict "
                              "register")

    gaps = []
    stale = False
    if status == "pending":
        gaps.append("appeal_pending: verdict stands until the "
                    "appeal is decided")
        if now is not None and filed_at is not None and \
                (now - filed_at).days > STALE_PENDING_DAYS:
            stale = True
            gaps.append(f"appeal pending over "
                        f"{STALE_PENDING_DAYS} days; not a "
                        "current appeal state")
    base["errors"] = errors
    base["gaps"] = gaps
    if errors:
        return {**base, "verdict": "appeal_invalid"}
    if stale:
        return {**base, "verdict": "appeal_stale"}
    return {**base, "verdict": "appeal_valid"}


def _load(path):
    if path is None:
        return None
    p = Path(path)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("path", nargs="?", help="appeal register JSON")
    ap.add_argument("--verdict", help="verdict register JSON")
    ap.add_argument("--as-of", help="ISO timestamp")
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        verdict = _load(args.verdict) if args.verdict else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_appeal(record, verdict=verdict,
                          as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "appeal_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
