#!/usr/bin/env python3
"""Validate a semantic contrast audit-trail register. Local only.

Distinct from neighbours: review_check validates a periodic review,
appeal_check a challenge, history_check a quoted history, ledger_check
the item ledger. This tool validates the audit trail itself -- the
append-only, hash-chained record of who did what to the
semantic_contrast100 item in a period. Every event carries only a
subject hash, never plaintext, gold text or credentials; each event
hash chains to its predecessor (genesis is 64 zeros), sequence
numbers are contiguous from 1, timestamps never go backwards, and
the declared head hash, per-action counts and chain-intact claim are
recomputed, never taken on trust -- deleting or editing one event
breaks the chain and is named. The auditor must not be an actor in
the period (self-audit is not audit). Expected actions missing from
the trail are honest audit_gaps (missing signal is evidence), never
silently complete. No audit lights a cell, flips the true number or
makes anything sellable. Absent register is honest no_audit.
flips_true_number is always False, true number still 0/68,
contrast 0/100. Synthetic never counts.
Exit 0 = audit valid and complete, 1 = invalid/gaps/stale/no_audit/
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
GENESIS = "0" * 64
ACTIONS = ("collect", "seal", "score", "judge", "appeal",
           "review", "publish", "retract")
FORBIDDEN_KEYS = ("password", "secret", "token", "api_key",
                  "credential", "plaintext", "gold_text",
                  "private_key", "email")
FIELDS = {"audit_id", "item", "period_start", "period_end",
          "auditor", "audited_at", "expected_actions", "events",
          "declared_counts", "declared_head_hash",
          "claim_chain_intact", "next_step", "claim_lit",
          "claim_true_number_flipped", "claim_sellable",
          "price", "synthetic", "register_hash"}
EVENT_FIELDS = {"seq", "at", "actor", "action", "subject_sha256",
                "prev_event_hash", "event_hash"}


def _digest(body):
    raw = json.dumps(body, sort_keys=True,
                     separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(raw.encode()).hexdigest()


def register_digest(record):
    return _digest({k: v for k, v in record.items()
                    if k != "register_hash"})


def event_digest(event):
    return _digest({k: v for k, v in event.items()
                    if k != "event_hash"})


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


def check_audit(record, as_of=None):
    base = {"item": ITEM, "true_number": "0/68",
            "contrast": "0/100", "flips_true_number": False,
            "errors": [], "gaps": []}
    if record is None:
        base.update(verdict="no_audit",
                    gaps=["no_audit: no audit-trail register "
                          "on file"])
        return base
    errors = base["errors"]
    gaps = base["gaps"]
    if not isinstance(record, dict):
        errors.append("register must be a JSON object")
        base["verdict"] = "audit_invalid"
        return base
    _forbidden(record, "audit", errors)
    extra = set(record) - FIELDS
    if extra:
        errors.append(f"unknown fields: {sorted(extra)}")
    missing = FIELDS - set(record)
    if missing:
        errors.append(f"missing fields: {sorted(missing)}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    audit_id = record.get("audit_id")
    if not isinstance(audit_id, str) or not SLUG_RE.match(audit_id):
        errors.append("audit_id must be a slug")
    auditor = record.get("auditor")
    if auditor not in SEATS:
        errors.append("auditor must be a known seat")
    start = _ts(record.get("period_start"), "period_start", errors)
    end = _ts(record.get("period_end"), "period_end", errors)
    audited = _ts(record.get("audited_at"), "audited_at", errors)
    if start is not None and end is not None and end <= start:
        errors.append("period_end must be after period_start")
    if audited is not None and end is not None and audited < end:
        errors.append("audited_at must not precede period_end "
                      "(audit of an unfinished period)")
    if record.get("synthetic") is not False:
        errors.append("synthetic audits never count")
    if record.get("price") is not None:
        errors.append("price must stay null")
    for claim in ("claim_lit", "claim_true_number_flipped",
                  "claim_sellable"):
        if record.get(claim) is not False:
            errors.append(f"{claim} is overclaim: an audit "
                          "never lights, flips or sells")

    expected = record.get("expected_actions")
    if not isinstance(expected, list) or not expected:
        errors.append("expected_actions must be a non-empty list")
        expected = []
    if len(expected) != len(set(expected)):
        errors.append("expected_actions must not repeat")
    for action in expected:
        if action not in ACTIONS:
            errors.append(f"expected action {action!r} is not "
                          "a pinned audit action")

    events = record.get("events")
    if not isinstance(events, list) or not events:
        errors.append("events must be a non-empty list")
        events = []
    counts = {action: 0 for action in ACTIONS}
    actors = set()
    subjects = []
    prev_hash = GENESIS
    prev_at = None
    chain_ok = True
    for index, event in enumerate(events):
        where = f"events[{index}]"
        if not isinstance(event, dict):
            errors.append(f"{where} must be an object")
            chain_ok = False
            continue
        if set(event) != EVENT_FIELDS:
            errors.append(f"{where} fields must be exactly "
                          f"{sorted(EVENT_FIELDS)}")
            chain_ok = False
            continue
        if event["seq"] != index + 1:
            errors.append(f"{where}.seq {event['seq']!r} != "
                          f"{index + 1} (sequence gap or reorder)")
            chain_ok = False
        at = _ts(event["at"], f"{where}.at", errors)
        if at is not None:
            if start is not None and at < start:
                errors.append(f"{where}.at precedes the period")
            if end is not None and at > end:
                errors.append(f"{where}.at is after the period")
            if prev_at is not None and at < prev_at:
                errors.append(f"{where}.at goes backwards "
                              "(trail is append-only)")
                chain_ok = False
            prev_at = at
        if event["actor"] not in SEATS:
            errors.append(f"{where}.actor must be a known seat")
        else:
            actors.add(event["actor"])
        if event["action"] not in ACTIONS:
            errors.append(f"{where}.action {event['action']!r} "
                          "is not a pinned audit action")
        else:
            counts[event["action"]] += 1
        subject = event["subject_sha256"]
        if not isinstance(subject, str) or not HASH_RE.match(subject):
            errors.append(f"{where}.subject_sha256 must be a "
                          "sha256 hex digest")
        else:
            subjects.append(subject)
        if event["prev_event_hash"] != prev_hash:
            errors.append(f"{where}.prev_event_hash breaks the "
                          "chain (event deleted or edited)")
            chain_ok = False
        if event["event_hash"] != event_digest(event):
            errors.append(f"{where}.event_hash does not "
                          "recompute (event edited after hashing)")
            chain_ok = False
        prev_hash = event["event_hash"]
    if len(subjects) != len(set(subjects)):
        errors.append("one subject hash reused across events "
                      "(one artefact, one audit event)")
    if auditor in actors:
        errors.append("auditor acted in the period "
                      "(self-audit is not audit)")
    head = events[-1]["event_hash"] if events and \
        isinstance(events[-1], dict) else GENESIS
    if record.get("declared_head_hash") != head:
        errors.append("declared_head_hash != derived chain head")
        chain_ok = False
    if record.get("declared_counts") != counts:
        errors.append(f"declared_counts "
                      f"{record.get('declared_counts')!r} != "
                      f"derived {counts!r}")
    if record.get("claim_chain_intact") is not chain_ok:
        errors.append(f"claim_chain_intact "
                      f"{record.get('claim_chain_intact')!r} != "
                      f"derived {chain_ok!r}")
    absent = [a for a in expected if counts.get(a, 0) == 0]
    for action in absent:
        gaps.append(f"audit_gap: expected action {action} has "
                    "no event in the trail")
    want_step = "collect_missing_events" if absent \
        else "continue_to_next_gate"
    if record.get("next_step") != want_step:
        errors.append(f"next_step must be {want_step}")
    if record.get("register_hash") != register_digest(record):
        errors.append("register_hash does not recompute "
                      "(register edited after hashing)")
    stale = False
    if as_of is not None and audited is not None:
        moment = _ts(as_of, "as_of", errors) \
            if isinstance(as_of, str) else as_of
        if moment is not None and moment - audited > \
                datetime.timedelta(days=30):
            stale = True
            gaps.append("audit_stale: audit is over 30 days old, "
                        "not current assurance")
    base["counts"] = counts
    base["chain_intact"] = chain_ok
    base["head_hash"] = head
    if errors:
        base["verdict"] = "audit_invalid"
    elif stale:
        base["verdict"] = "audit_stale"
    elif gaps:
        base["verdict"] = "audit_gaps"
    else:
        base["verdict"] = "audit_valid"
    return base


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Validate a semantic audit-trail register "
                    "(local only, no network).")
    parser.add_argument("register", nargs="?",
                        help="audit register JSON; omit for "
                             "honest no_audit")
    parser.add_argument("--as-of", default=None,
                        help="ISO timestamp for staleness")
    args = parser.parse_args(argv)
    if not args.register:
        out = check_audit(None)
        print(json.dumps(out, ensure_ascii=False, sort_keys=True))
        return 1
    try:
        record = json.loads(Path(args.register).read_text())
    except (OSError, ValueError) as exc:
        print(f"unreadable: {exc}", file=sys.stderr)
        return 2
    out = check_audit(record, as_of=args.as_of)
    print(json.dumps(out, ensure_ascii=False, sort_keys=True))
    return 0 if out["verdict"] == "audit_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
