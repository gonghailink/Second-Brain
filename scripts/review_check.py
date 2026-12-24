#!/usr/bin/env python3
"""Validate a semantic contrast periodic review register. Local only.

Distinct from neighbours: verdict_check validates one run's verdict
declaration, appeal_check a challenge to that verdict, current_check
a quoted current state, blocker_check the blocker register. This
tool validates a periodic review itself -- the scheduled re-examination
of the whole semantic_contrast100 item across six pinned areas
(registry, corpus, collection, scoring, privacy, reproducibility),
each row pass / fail / pending with hash-only evidence. The review
outcome is derived from the rows, never taken on trust: any fail
means fail, else any pending means pending, else pass -- so a review
with an open area cannot be declared passed by editing one field.
A fail or pending row must carry a finding hash, an action owner
and a due date; a pass row must carry evidence and no finding.
The reviewer must differ from who prepared the review material
(self-review is not review). Every review sets the next review
date (<=30 days when not passed, <=90 when passed); a review past
its next date is honestly review_stale, never silently current.
No review lights a cell, flips the true number or makes anything
sellable; those claims are rejected as overclaim, and a public
pass claim is allowed only on a derived pass. Evidence, findings
and the subject are hashes only, never plaintext, gold text or
credentials. Absent register is honest no_review.
flips_true_number is always False, true number still 0/68,
contrast 0/100. Synthetic never counts.
Exit 0 = review valid and current, 1 = invalid/stale/no_review/
synthetic, 2 = unreadable.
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
AREAS = ("registry", "corpus", "collection", "scoring",
         "privacy", "reproducibility")
RESULTS = {"pass", "fail", "pending"}
NEXT_STEPS = {"pass": "continue_to_next_gate",
              "fail": "fix_failed_areas",
              "pending": "complete_pending_areas"}
FORBIDDEN_KEYS = ("password", "secret", "token", "api_key",
                  "credential", "plaintext", "gold_text",
                  "private_key", "email")
FIELDS = {"review_id", "item", "subject_sha256", "prepared_by",
          "reviewer", "reviewed_at", "next_review_at", "rows",
          "declared_outcome", "declared_counts", "next_step",
          "claim_public_pass", "claim_lit",
          "claim_true_number_flipped", "claim_sellable",
          "price", "synthetic", "register_hash"}
ROW_FIELDS = {"area", "result", "evidence_sha256",
              "finding_sha256", "action_owner", "due_at"}


def register_digest(record):
    body = {k: v for k, v in record.items()
            if k != "register_hash"}
    raw = json.dumps(body, sort_keys=True,
                     separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(raw.encode()).hexdigest()


def _ts(value, name, errors):
    if not isinstance(value, str):
        errors.append(f"{name} must be an ISO timestamp string")
        return None
    try:
        parsed = datetime.datetime.fromisoformat(
            value.replace("Z", "+00:00"))
    except ValueError:
        errors.append(f"{name} is not a valid ISO timestamp")
        return None
    if parsed.tzinfo is None:
        errors.append(f"{name} must carry a timezone")
        return None
    return parsed


def _forbidden(obj, path, errors):
    if isinstance(obj, dict):
        for key, value in obj.items():
            lowered = str(key).lower()
            if any(bad in lowered for bad in FORBIDDEN_KEYS):
                errors.append(
                    f"{path}.{key} is a forbidden field "
                    "(hashes only, never plaintext/credentials)")
            _forbidden(value, f"{path}.{key}", errors)
    elif isinstance(obj, list):
        for index, value in enumerate(obj):
            _forbidden(value, f"{path}[{index}]", errors)


def check_review(record, as_of=None):
    base = {"item": ITEM, "true_number": "0/68",
            "contrast": "0/100", "flips_true_number": False,
            "errors": [], "gaps": []}
    if record is None:
        base.update(verdict="no_review",
                    gaps=["no_review: no periodic review "
                          "register on file"])
        return base
    errors = base["errors"]
    if not isinstance(record, dict):
        errors.append("register must be a JSON object")
        base["verdict"] = "review_invalid"
        return base
    _forbidden(record, "review", errors)
    extra = set(record) - FIELDS
    if extra:
        errors.append(f"unknown fields: {sorted(extra)}")
    missing = FIELDS - set(record)
    if missing:
        errors.append(f"missing fields: {sorted(missing)}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    review_id = record.get("review_id")
    if not isinstance(review_id, str) or \
            not SLUG_RE.match(review_id):
        errors.append("review_id must be a slug")
    subject = record.get("subject_sha256")
    if not isinstance(subject, str) or not HASH_RE.match(subject):
        errors.append("subject_sha256 must be a sha256 hex digest")
    prepared = record.get("prepared_by")
    reviewer = record.get("reviewer")
    if prepared not in SEATS:
        errors.append("prepared_by must be a known seat")
    if reviewer not in SEATS:
        errors.append("reviewer must be a known seat")
    if prepared is not None and prepared == reviewer:
        errors.append("reviewer must differ from prepared_by "
                      "(self-review is not review)")
    reviewed_at = _ts(record.get("reviewed_at"),
                      "reviewed_at", errors)
    next_at = _ts(record.get("next_review_at"),
                  "next_review_at", errors)
    if record.get("synthetic") is not False:
        errors.append("synthetic reviews never count")
    if record.get("price") is not None:
        errors.append("price must stay null")
    for claim in ("claim_lit", "claim_true_number_flipped",
                  "claim_sellable"):
        if record.get(claim) is not False:
            errors.append(f"{claim} is overclaim: a review "
                          "never lights, flips or sells")

    rows = record.get("rows")
    counts = {"pass": 0, "fail": 0, "pending": 0}
    if not isinstance(rows, list) or not rows:
        errors.append("rows must be a non-empty list")
        rows = []
    seen_areas = []
    evidence_hashes = []
    for index, row in enumerate(rows):
        where = f"rows[{index}]"
        if not isinstance(row, dict):
            errors.append(f"{where} must be an object")
            continue
        if set(row) != ROW_FIELDS:
            errors.append(f"{where} fields must be exactly "
                          f"{sorted(ROW_FIELDS)}")
            continue
        area, result = row["area"], row["result"]
        if area not in AREAS:
            errors.append(f"{where}.area {area!r} is not a "
                          "pinned review area")
        elif area in seen_areas:
            errors.append(f"{where}.area {area} reviewed twice")
        seen_areas.append(area)
        if result not in RESULTS:
            errors.append(f"{where}.result must be "
                          "pass/fail/pending")
            continue
        counts[result] += 1
        evidence = row["evidence_sha256"]
        finding = row["finding_sha256"]
        if result == "pass":
            if not isinstance(evidence, str) or \
                    not HASH_RE.match(evidence):
                errors.append(f"{where} pass needs evidence "
                              "sha256")
            else:
                evidence_hashes.append(evidence)
            if finding is not None:
                errors.append(f"{where} pass carries no finding")
            if row["action_owner"] is not None or \
                    row["due_at"] is not None:
                errors.append(f"{where} pass carries no open "
                              "action")
        else:
            if not isinstance(finding, str) or \
                    not HASH_RE.match(finding):
                errors.append(f"{where} {result} needs finding "
                              "sha256")
            if row["action_owner"] not in SEATS:
                errors.append(f"{where} {result} needs an "
                              "action owner seat")
            due = _ts(row["due_at"], f"{where}.due_at", errors)
            if due is not None and reviewed_at is not None and \
                    due <= reviewed_at:
                errors.append(f"{where}.due_at must be after "
                              "the review")
            if evidence is not None and (
                    not isinstance(evidence, str) or
                    not HASH_RE.match(evidence)):
                errors.append(f"{where}.evidence_sha256 must "
                              "be a sha256 or null")
            elif isinstance(evidence, str):
                evidence_hashes.append(evidence)
    absent = [a for a in AREAS if a not in seen_areas]
    if absent:
        errors.append(f"review areas missing: {absent} "
                      "(a partial review is not a review)")
    if len(evidence_hashes) != len(set(evidence_hashes)):
        errors.append("one evidence hash reused across areas")
    if subject in evidence_hashes:
        errors.append("subject hash masquerading as evidence")

    if counts["fail"]:
        outcome = "fail"
    elif counts["pending"]:
        outcome = "pending"
    elif rows:
        outcome = "pass"
    else:
        outcome = "pending"
    if record.get("declared_outcome") != outcome:
        errors.append(f"declared_outcome "
                      f"{record.get('declared_outcome')!r} != "
                      f"derived {outcome!r}")
    if record.get("declared_counts") != counts:
        errors.append(f"declared_counts "
                      f"{record.get('declared_counts')!r} != "
                      f"derived {counts!r}")
    if record.get("next_step") != NEXT_STEPS[outcome]:
        errors.append(f"next_step must be "
                      f"{NEXT_STEPS[outcome]} for {outcome}")
    if record.get("claim_public_pass") is True and \
            outcome != "pass":
        errors.append("public pass claim on a non-pass review "
                      "is overclaim")
    if record.get("claim_public_pass") not in (True, False):
        errors.append("claim_public_pass must be boolean")
    if reviewed_at is not None and next_at is not None:
        if next_at <= reviewed_at:
            errors.append("next_review_at must be after "
                          "reviewed_at")
        else:
            limit = 90 if outcome == "pass" else 30
            if next_at - reviewed_at > \
                    datetime.timedelta(days=limit):
                errors.append(f"next review more than {limit} "
                              f"days out for a {outcome} review")
    if record.get("register_hash") != register_digest(record):
        errors.append("register_hash does not recompute "
                      "(register edited after the fact)")

    base["outcome"] = outcome
    base["counts"] = counts
    if errors:
        base["verdict"] = "review_invalid"
        return base
    if as_of is not None:
        moment = _ts(as_of, "as_of", errors)
        if errors:
            base["verdict"] = "review_invalid"
            return base
        if moment < reviewed_at:
            errors.append("as_of before reviewed_at "
                          "(review from the future)")
            base["verdict"] = "review_invalid"
            return base
        if moment > next_at:
            base["verdict"] = "review_stale"
            base["gaps"] = ["review_stale: next review date "
                            "passed, outcome no longer current"]
            return base
    base["verdict"] = "review_valid"
    if outcome != "pass":
        base["gaps"] = [f"review_{outcome}: "
                        f"{counts['fail']} fail / "
                        f"{counts['pending']} pending areas "
                        "still open"]
    return base


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("path", nargs="?")
    parser.add_argument("--as-of")
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps(check_review(None, args.as_of),
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.path).read_text())
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}))
        return 2
    out = check_review(record, args.as_of)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["verdict"] == "review_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
