#!/usr/bin/env python3
"""Validate a semantic contrast commander-acceptance record. Local only.

Distinct from neighbours: pass_check validates the pass-judgement
table (whose commander_acceptance must still be pending),
unblind_check validates unblinding, score_check the blind scoring
record. This tool only validates the separate later act: the
commander's acceptance (or rejection) of a pass table. Acceptance
is not ledger closure and never flips the true number by itself:
flips_true_number/closed/ledger_closed claimed true here is
invalid, true_number stays 0/68 (contrast 0/100) until a separate
closure act. Only deeprhys-chair may accept; an accepted decision
needs pass_verdict=pass with all four items pass, the commander's
own spot-check rows, a real rationale, and acceptance strictly
after the judgement instant (judging and accepting are not one
merged act). Rejection is valid for any verdict but needs a
reason. Pending is honest not_accepted, never an acceptance.
Synthetic records never count. Exit 0 = acceptance record valid,
1 = invalid/not_accepted/synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from pass_check import ITEMS, check_pass

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
ID_RE = re.compile(r"^semantic-contrast100-accept-[1-9][0-9]*$")
ACCEPTOR = "deeprhys-chair"
SCOPE = "semantic_contrast100_only"
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-", "待定",
                "待补"}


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


def _ts(value, field, errors, required=True):
    if value is None and not required:
        return None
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


def check_accept(record, pass_record=None, pass_table_sha256=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "not_accepted", "decision": None,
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
    # Acceptance never closes the ledger or flips the number itself.
    for field in ("flips_true_number", "closed", "ledger_closed"):
        if record.get(field) is True:
            errors.append(f"{field} cannot be true in an acceptance "
                          "record (closure is a separate later act)")
    if record.get("true_number") not in (None, "0/68"):
        errors.append("true_number must stay 0/68 in an acceptance "
                      "record")
    if record.get("contrast") not in (None, "0/100"):
        errors.append("contrast must stay 0/100 in an acceptance "
                      "record")
    decision = record.get("decision")
    if decision == "pending":
        if record.get("accepted_at") is not None:
            errors.append("pending acceptance must not carry "
                          "accepted_at")
        if errors:
            return {"verdict": "invalid", "decision": decision,
                    "errors": errors, **base}
        return {"verdict": "not_accepted", "decision": decision,
                "errors": [], **base,
                "note": "验收待定≠已验收；真数仍 0/68。"}
    if decision not in ("accepted", "rejected"):
        errors.append("decision must be accepted/rejected/pending")
    acceptor = record.get("acceptor")
    if acceptor != ACCEPTOR:
        errors.append(f"acceptor must be {ACCEPTOR} personally "
                      "(no delegated acceptance)")
    for seat in ("collector", "seal_holder", "scorer"):
        other = record.get(seat)
        if other is not None and other == acceptor:
            errors.append(f"acceptor must differ from {seat}")
    acceptance_id = record.get("acceptance_id")
    if not isinstance(acceptance_id, str) \
            or not ID_RE.match(acceptance_id):
        errors.append("acceptance_id must be "
                      "semantic-contrast100-accept-<n>")
    if record.get("supersedes") is not None \
            and record.get("supersedes") == acceptance_id:
        errors.append("supersedes must not point at itself")
    if record.get("scope") != SCOPE:
        errors.append(f"scope must be {SCOPE} (acceptance covers "
                      "this contrast only, no other true numbers)")
    _text(record.get("rationale"), "rationale", errors)
    hashes = {}
    for field in ("pass_table_hash", "blind_result_hash",
                  "unblind_hash", "gold_hash"):
        hashes[field] = _hash(record.get(field), field, errors)
    present = [h for h in hashes.values() if h]
    if len(present) != len(set(present)):
        errors.append("pass/blind/unblind/gold hashes must differ")
    if pass_table_sha256 is not None \
            and hashes.get("pass_table_hash") != pass_table_sha256:
        errors.append("pass_table_hash differs from the pass table "
                      "file bytes (drift: stop, do not accept)")
    pass_verdict = record.get("pass_verdict")
    if pass_verdict not in ("pass", "fail", "pending"):
        errors.append("pass_verdict must be pass/fail/pending")
    items = record.get("pass_items")
    if not isinstance(items, dict) or set(items) != set(ITEMS):
        errors.append("pass_items must carry exactly the four "
                      "pass items")
        items = {}
    for name in ITEMS:
        if name in items and items[name] not in ("pass", "fail",
                                                 "pending"):
            errors.append(f"pass_items.{name} must be "
                          "pass/fail/pending")
    if decision == "accepted":
        if pass_verdict != "pass":
            errors.append("cannot accept a pass table whose verdict "
                          "is not pass")
        for name in ITEMS:
            if items.get(name) != "pass":
                errors.append(f"cannot accept while pass item "
                              f"{name} is not pass")
        spot = record.get("spot_checks")
        if not isinstance(spot, list) or not spot:
            errors.append("accepted needs the commander's own "
                          "spot_checks (at least one row)")
            spot = []
        seen = set()
        for i, row in enumerate(spot):
            where = f"spot_checks[{i}]"
            if not isinstance(row, dict):
                errors.append(f"{where} must be an object")
                continue
            item = row.get("item")
            if item not in ITEMS:
                errors.append(f"{where}.item must be a pass item")
            elif item in seen:
                errors.append(f"{where}.item duplicates an earlier "
                              "spot check")
            else:
                seen.add(item)
            if row.get("result") != "pass":
                errors.append(f"{where}.result must be pass to "
                              "accept (a failed spot check blocks "
                              "acceptance)")
            if row.get("checked_by") != ACCEPTOR:
                errors.append(f"{where}.checked_by must be "
                              f"{ACCEPTOR} personally")
            _text(row.get("note"), f"{where}.note", errors)
    judged = _ts(record.get("judged_at"), "judged_at", errors)
    unblinded = _ts(record.get("unblinded_at"), "unblinded_at",
                    errors)
    accepted = _ts(record.get("accepted_at"), "accepted_at", errors)
    if judged and unblinded and judged < unblinded:
        errors.append("judged_at must not precede unblinded_at")
    if accepted and judged:
        if accepted < judged:
            errors.append("accepted_at must not precede judged_at "
                          "(no accepting before judgement)")
        elif accepted == judged:
            errors.append("accepted_at equals judged_at (judging "
                          "and accepting are separate acts, not "
                          "one merged instant)")
    if pass_record is not None:
        if not isinstance(pass_record, dict):
            errors.append("pass record must be an object")
        else:
            checked = check_pass(pass_record)
            if checked["verdict"] != "pass_table_valid":
                errors.append("referenced pass table is not valid: "
                              + "; ".join(checked["errors"][:3]))
            if checked.get("pass_verdict") != pass_verdict:
                errors.append("pass_verdict differs from the pass "
                              "table recomputation")
            for field in ("blind_result_hash", "unblind_hash",
                          "gold_hash"):
                if pass_record.get(field) != record.get(field):
                    errors.append(f"{field} differs from pass table")
            for field in ("judged_at", "unblinded_at"):
                if pass_record.get(field) != record.get(field):
                    errors.append(f"{field} differs from pass table")
            table_items = pass_record.get("items") or {}
            for name in ITEMS:
                row = table_items.get(name) or {}
                if items.get(name) != row.get("verdict"):
                    errors.append(f"pass_items.{name} differs from "
                                  "pass table")
    verdict = "invalid" if errors else "acceptance_valid"
    return {"verdict": verdict, "decision": decision,
            "acceptor": acceptor if acceptor == ACCEPTOR else None,
            "errors": errors, **base,
            "note": "验收登记有效≠销账≠翻真数；销账是后续独立动作，"
                    "真数仍 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义指挥官验收登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="acceptance JSON")
    ap.add_argument("--pass-table", dest="pass_table",
                    help="pass table JSON to cross-check (its file "
                         "sha256 must match pass_table_hash)")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "not_accepted",
                          "decision": None,
                          "note": "no acceptance record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        pass_record = None
        pass_sha = None
        if args.pass_table:
            raw = Path(args.pass_table).read_bytes()
            pass_sha = hashlib.sha256(raw).hexdigest()
            pass_record = json.loads(raw.decode("utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_accept(record, pass_record=pass_record,
                          pass_table_sha256=pass_sha)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "acceptance_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
