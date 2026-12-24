#!/usr/bin/env python3
"""Validate a semantic contrast ledger-closure record. Local only.

Distinct from neighbours: pass_check validates the pass-judgement
table, accept_check the commander's later acceptance; both forbid
claiming closure. This tool only validates the separate final act
(CANDIDATE-PLAN step 6): closing the semantic 0/68 ledger item
after a pass table was accepted. It never closes anything itself:
flips_true_number in the output is always False, and a valid
record still needs the chair's own ledger entry to take effect.
Closure needs decision=closed with closed/ledger_closed claimed,
acceptance_decision=accepted, pass_verdict=pass with all four
items pass, closer deeprhys-chair personally (no self-closure by
collector/seal_holder/scorer/judge seats), five distinct evidence
hashes, a real rationale, and timing unblinded <= judged <
accepted < closed (accepting and closing are not one merged
instant). The declared transition is pinned: true item 0/68 ->
closed, contrast 0/100 -> 100/100; no other true-number claim is
invented here. Pending is honest not_closed. Synthetic records
never count. Exit 0 = closure record valid, 1 = invalid/
not_closed/synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from accept_check import check_accept
from pass_check import ITEMS

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
ID_RE = re.compile(r"^semantic-contrast100-close-[1-9][0-9]*$")
CLOSER = "deeprhys-chair"
SCOPE = "semantic_contrast100_only"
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


def _text(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be a non-empty string")
        return None
    if value.strip().lower() in PLACEHOLDERS:
        errors.append(f"{field} is a placeholder, not a rationale")
        return None
    return value.strip()


def _hash(value, field, errors):
    if not isinstance(value, str) or not HASH_RE.match(value):
        errors.append(f"{field} must be 64-char lowercase sha256 hex")
        return None
    return value


def check_close(record, acceptance_record=None,
                acceptance_sha256=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "not_closed", "decision": None,
                "errors": [], **base}
    if not isinstance(record, dict):
        return {"verdict": "invalid", "decision": None,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "decision": None,
                "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    decision = record.get("decision")
    if decision == "pending":
        if record.get("closed_at") is not None:
            errors.append("pending closure must not carry closed_at")
        for field in ("closed", "ledger_closed",
                      "flips_true_number"):
            if record.get(field) is True:
                errors.append(f"pending closure must not claim "
                              f"{field}")
        if errors:
            return {"verdict": "invalid", "decision": decision,
                    "errors": errors, **base}
        return {"verdict": "not_closed", "decision": decision,
                "errors": [], **base,
                "note": "销账待定≠已销账；真数仍 0/68。"}
    if decision != "closed":
        errors.append("decision must be closed/pending")
    for field in ("closed", "ledger_closed"):
        if record.get(field) is not True:
            errors.append(f"{field} must be true in a closure "
                          "record (a half-claimed closure is "
                          "not a closure)")
    closer = record.get("closer")
    if closer != CLOSER:
        errors.append(f"closer must be {CLOSER} personally "
                      "(no delegated or self closure)")
    for seat in ("collector", "seal_holder", "scorer", "judge"):
        other = record.get(seat)
        if other is not None and other == closer:
            errors.append(f"closer must differ from {seat}")
    closure_id = record.get("closure_id")
    if not isinstance(closure_id, str) \
            or not ID_RE.match(closure_id):
        errors.append("closure_id must be "
                      "semantic-contrast100-close-<n>")
    if record.get("supersedes") is not None \
            and record.get("supersedes") == closure_id:
        errors.append("supersedes must not point at itself")
    others = record.get("other_closure_ids")
    if others is not None:
        if not isinstance(others, list) \
                or not all(isinstance(o, str) for o in others):
            errors.append("other_closure_ids must be a list of "
                          "closure id strings")
        elif closure_id in others:
            errors.append("another current closure already exists "
                          "(close once; supersede explicitly)")
        elif len(others) != len(set(others)):
            errors.append("other_closure_ids has duplicates")
    if record.get("scope") != SCOPE:
        errors.append(f"scope must be {SCOPE} (closure covers "
                      "this contrast only, no other true numbers)")
    _text(record.get("rationale"), "rationale", errors)
    # Pinned declared transition; no invented true numerator.
    if record.get("true_number_before") != "0/68":
        errors.append("true_number_before must be 0/68")
    if record.get("true_number_after") != "closed":
        errors.append("true_number_after must be 'closed' (the "
                      "ledger item closes; no new numerator is "
                      "claimed here)")
    if record.get("contrast_before") != "0/100":
        errors.append("contrast_before must be 0/100")
    if record.get("contrast_after") != "100/100":
        errors.append("contrast_after must be 100/100")
    if record.get("acceptance_decision") != "accepted":
        errors.append("cannot close without an accepted "
                      "acceptance (rejected/pending never closes)")
    if record.get("pass_verdict") != "pass":
        errors.append("cannot close a pass table whose verdict "
                      "is not pass")
    items = record.get("pass_items")
    if not isinstance(items, dict) or set(items) != set(ITEMS):
        errors.append("pass_items must carry exactly the four "
                      "pass items")
        items = {}
    for name in ITEMS:
        if name in items and items[name] != "pass":
            errors.append(f"cannot close while pass item {name} "
                          "is not pass")
    hashes = {}
    for field in ("acceptance_hash", "pass_table_hash",
                  "blind_result_hash", "unblind_hash", "gold_hash"):
        hashes[field] = _hash(record.get(field), field, errors)
    present = [h for h in hashes.values() if h]
    if len(present) != len(set(present)):
        errors.append("acceptance/pass/blind/unblind/gold hashes "
                      "must differ")
    if acceptance_sha256 is not None \
            and hashes.get("acceptance_hash") != acceptance_sha256:
        errors.append("acceptance_hash differs from the "
                      "acceptance file bytes (drift: stop, "
                      "do not close)")
    unblinded = _ts(record.get("unblinded_at"), "unblinded_at",
                    errors)
    judged = _ts(record.get("judged_at"), "judged_at", errors)
    accepted = _ts(record.get("accepted_at"), "accepted_at",
                   errors)
    closed = _ts(record.get("closed_at"), "closed_at", errors)
    if unblinded and judged and judged < unblinded:
        errors.append("judged_at must not precede unblinded_at")
    if accepted and judged and accepted <= judged:
        errors.append("accepted_at must be strictly after "
                      "judged_at")
    if closed and accepted:
        if closed < accepted:
            errors.append("closed_at must not precede "
                          "accepted_at (no closing before "
                          "acceptance)")
        elif closed == accepted:
            errors.append("closed_at equals accepted_at "
                          "(accepting and closing are separate "
                          "acts, not one merged instant)")
    if acceptance_record is not None:
        if not isinstance(acceptance_record, dict):
            errors.append("acceptance record must be an object")
        else:
            checked = check_accept(acceptance_record)
            if checked["verdict"] != "acceptance_valid" \
                    or checked.get("decision") != "accepted":
                errors.append("referenced acceptance is not a "
                              "valid accepted record: "
                              + "; ".join(checked["errors"][:3]))
            for field in ("pass_table_hash", "blind_result_hash",
                          "unblind_hash", "gold_hash",
                          "unblinded_at", "judged_at",
                          "accepted_at"):
                if acceptance_record.get(field) != record.get(field):
                    errors.append(f"{field} differs from "
                                  "acceptance record")
            if acceptance_record.get("pass_verdict") \
                    != record.get("pass_verdict"):
                errors.append("pass_verdict differs from "
                              "acceptance record")
            acc_items = acceptance_record.get("pass_items") or {}
            for name in ITEMS:
                if items.get(name) != acc_items.get(name):
                    errors.append(f"pass_items.{name} differs "
                                  "from acceptance record")
    verdict = "invalid" if errors else "closure_valid"
    return {"verdict": verdict, "decision": decision,
            "closer": closer if closer == CLOSER else None,
            "errors": errors, **base,
            "note": "销账登记有效≠本件已入账翻数；入账须主席"
                    "亲手落账本，本件不自销账。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义销账登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="closure JSON")
    ap.add_argument("--acceptance", dest="acceptance",
                    help="acceptance JSON to cross-check (its "
                         "file sha256 must match acceptance_hash)")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "not_closed",
                          "decision": None,
                          "note": "no closure record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        acceptance_record = None
        acceptance_sha = None
        if args.acceptance:
            raw = Path(args.acceptance).read_bytes()
            acceptance_sha = hashlib.sha256(raw).hexdigest()
            acceptance_record = json.loads(raw.decode("utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_close(record,
                         acceptance_record=acceptance_record,
                         acceptance_sha256=acceptance_sha)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "closure_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
