#!/usr/bin/env python3
"""Validate the semantic contrast input register. Local only.

Distinct from neighbours: case_check validates the case itself,
source_check the publishers a case may draw on, evidence_check
captured evidence, claim_check registered claims; this tool
validates the inputs fed into a run -- the questions, documents,
URLs and datasets handed to the semantic engine before any
collection or judgement. Each input registers only its sha256
and byte count (never plaintext, credentials or gold text), its
kind, channel, original language and user language and country
as three separate explicit fields (never inferred from each
other), privacy class, consent basis, retention deadline and
lifecycle status. Kind/channel pairing is enforced (a voice
note cannot arrive by api, a dataset cannot arrive by chat);
personal/sensitive inputs require explicit consent and a
retention deadline; withdrawn inputs must name a reason and an
expiry already passed inputs are an honest input_gaps verdict,
not silently usable. The same content hash under two input ids
is one input masquerading as two and is rejected; expected
input kinds with no active input are gaps (a missing expected
signal is evidence). Declared totals are derived and must match
verbatim. An optional used-by cross-check requires every input
a run actually consumed to exist and still be active and
unexpired. Absent register is honest no_inputs. This tool
never reads input content, judges it truthful or flips the
number: flips_true_number is always False, true number still
0/68, contrast 0/100. Synthetic never counts. Exit 0 = inputs
valid, 1 = invalid/gaps/no_inputs/synthetic, 2 = unreadable.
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
LANG_RE = re.compile(r"^[a-z]{2,3}(-[A-Z]{2})?$")
COUNTRY_RE = re.compile(r"^([A-Z]{2}|global)$")
REGISTER_ID = "semantic-input-register-1"
KINDS = {"question", "document", "url", "dataset", "voice_note",
         "image", "structured_record"}
CHANNELS = {"chat", "api", "upload", "import", "voice",
            "scheduled_feed"}
KIND_CHANNELS = {
    "question": {"chat", "api", "voice"},
    "document": {"upload", "api", "import"},
    "url": {"chat", "api", "import"},
    "dataset": {"upload", "api", "import", "scheduled_feed"},
    "voice_note": {"voice", "upload"},
    "image": {"chat", "upload", "api"},
    "structured_record": {"api", "import", "scheduled_feed"},
}
PRIVACY = {"public", "internal", "personal", "sensitive"}
CONSENT = {"not_required", "explicit", "contract", "legal_basis"}
STATUSES = {"active", "withdrawn", "expired"}
WITHDRAW_REASONS = {"user_request", "consent_revoked",
                    "superseded", "legal_order", "duplicate"}
MAX_BYTES = 100 * 1024 * 1024
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "content", "contents", "plaintext",
             "raw_text", "gold_answer", "mapping",
             "route_mapping", "private_key", "cookie",
             "transcript", "prompt_text"}
TOP_FIELDS = {"input_register_id", "item", "compiled_by",
              "compiled_at", "verified_by", "verified_at",
              "declared_total_inputs", "declared_active_inputs",
              "declared_kinds", "declared_channels",
              "expected_input_kinds", "register_hash", "price",
              "synthetic", "inputs"}
INPUT_FIELDS = {"input_id", "case_ref", "kind", "channel",
                "content_sha256", "content_bytes",
                "original_language", "user_language", "country",
                "privacy_class", "consent_basis", "received_at",
                "retention_until", "status", "withdraw_reason"}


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


def _ts(value, field, errors, allow_none=False):
    if value is None and allow_none:
        return None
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


def check_inputs(record, used_input_ids=None, as_of=None):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_inputs", "errors": [], **base,
                "note": "无输入登记实物；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid_inputs",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base, "note": "合成输入永不计真；真数仍 0/68。"}
    errors = []
    _forbidden(record, "inputs", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields: {sorted(unknown)}")
    missing_top = TOP_FIELDS - {"synthetic"} - set(record)
    if missing_top:
        errors.append(f"missing top fields: {sorted(missing_top)}")
    if record.get("input_register_id") != REGISTER_ID:
        errors.append(f"input_register_id must be {REGISTER_ID}")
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

    expected = record.get("expected_input_kinds")
    if not isinstance(expected, list) or not expected \
            or not all(isinstance(x, str) for x in expected):
        errors.append("expected_input_kinds must be a "
                      "non-empty list")
        expected = []
    else:
        if len(set(expected)) != len(expected):
            errors.append("expected_input_kinds repeats a kind")
        bad = sorted(set(expected) - KINDS)
        if bad:
            errors.append(f"expected_input_kinds unknown: {bad}")

    inputs = record.get("inputs")
    if not isinstance(inputs, list) or not inputs:
        errors.append("inputs must be a non-empty list")
        inputs = []
    by_id = {}
    hashes = {}
    active = []
    overdue = []
    for i, s in enumerate(inputs):
        where = f"inputs[{i}]"
        if not isinstance(s, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(s) - INPUT_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = INPUT_FIELDS - set(s)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        iid = s.get("input_id")
        if not isinstance(iid, str) or not SLUG_RE.match(iid):
            errors.append(f"{where}.input_id must be a slug")
            iid = None
        elif iid in by_id:
            errors.append(f"duplicate input_id {iid}")
        if iid:
            by_id[iid] = s
        case_ref = s.get("case_ref")
        if not isinstance(case_ref, str) \
                or not SLUG_RE.match(case_ref):
            errors.append(f"{where}.case_ref must be a slug")
        kind = s.get("kind")
        if kind not in KINDS:
            errors.append(f"{where}.kind unknown: {kind}")
        channel = s.get("channel")
        if channel not in CHANNELS:
            errors.append(f"{where}.channel unknown: {channel}")
        elif kind in KINDS and channel not in KIND_CHANNELS[kind]:
            errors.append(f"{where} channel {channel} not "
                          f"legitimate for kind {kind}")
        digest = s.get("content_sha256")
        if not isinstance(digest, str) or not HASH_RE.match(digest):
            errors.append(f"{where}.content_sha256 must be "
                          "64-char lowercase sha256 hex")
        elif digest in hashes:
            errors.append(f"duplicate content_sha256 under "
                          f"{hashes[digest]} and {iid} "
                          "(one input masquerading as two)")
        else:
            hashes[digest] = iid
        size = s.get("content_bytes")
        if not isinstance(size, int) or isinstance(size, bool) \
                or size < 1 or size > MAX_BYTES:
            errors.append(f"{where}.content_bytes must be an int "
                          f"1..{MAX_BYTES} (bytes, not chars)")
        for field in ("original_language", "user_language"):
            lang = s.get(field)
            if not isinstance(lang, str) or not LANG_RE.match(lang):
                errors.append(f"{where}.{field} must be a "
                              "language tag (explicit, never "
                              "inferred)")
        country = s.get("country")
        if not isinstance(country, str) \
                or not COUNTRY_RE.match(country):
            errors.append(f"{where}.country must be ISO-2 or "
                          "global (never inferred from language)")
        privacy = s.get("privacy_class")
        if privacy not in PRIVACY:
            errors.append(f"{where}.privacy_class unknown")
        consent = s.get("consent_basis")
        if consent not in CONSENT:
            errors.append(f"{where}.consent_basis unknown")
        elif privacy in ("personal", "sensitive") \
                and consent == "not_required":
            errors.append(f"{where} {privacy} input requires a "
                          "consent basis, not not_required")
        elif privacy == "sensitive" and consent != "explicit":
            errors.append(f"{where} sensitive input requires "
                          "explicit consent")
        received = _ts(s.get("received_at"),
                       f"{where}.received_at", errors)
        retention = _ts(s.get("retention_until"),
                        f"{where}.retention_until", errors,
                        allow_none=True)
        if privacy in ("personal", "sensitive") \
                and s.get("retention_until") is None:
            errors.append(f"{where} {privacy} input must carry "
                          "retention_until")
        if received and retention and retention <= received:
            errors.append(f"{where} retention_until must be "
                          "after received_at")
        if received and compiled_at and received > compiled_at:
            errors.append(f"{where} received_at after compiled_at")
        status = s.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status unknown: {status}")
        reason = s.get("withdraw_reason")
        if status == "withdrawn":
            if reason not in WITHDRAW_REASONS:
                errors.append(f"{where} withdrawn input must name "
                              "a withdraw_reason")
        elif status in STATUSES and reason is not None:
            errors.append(f"{where} {status} input must have "
                          "withdraw_reason null")
        if status == "active":
            active.append(s)
            if retention and asof_dt and retention <= asof_dt:
                overdue.append(iid)

    ids = [s.get("input_id") for s in inputs
           if isinstance(s, dict)]
    if ids != sorted(ids, key=lambda x: x or ""):
        errors.append("inputs must be sorted by input_id")
    active_kinds = {s.get("kind") for s in active}
    missing_kinds = sorted(set(expected) - active_kinds)
    derived = {
        "total_inputs": len(inputs),
        "active_inputs": len(active),
        "kinds": len(active_kinds),
        "channels": len({s.get("channel") for s in active}),
        "missing_expected_kinds": missing_kinds,
        "overdue_active_inputs": sorted(x for x in overdue if x),
    }
    for field, key in (
            ("declared_total_inputs", "total_inputs"),
            ("declared_active_inputs", "active_inputs"),
            ("declared_kinds", "kinds"),
            ("declared_channels", "channels")):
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

    if used_input_ids is not None:
        if not isinstance(used_input_ids, list) \
                or not used_input_ids or not all(
                    isinstance(x, str) for x in used_input_ids):
            errors.append("used cross-check must be a non-empty "
                          "list of input ids")
        else:
            if len(set(used_input_ids)) != len(used_input_ids):
                errors.append("used cross-check repeats an "
                              "input id")
            for iid in used_input_ids:
                src = by_id.get(iid)
                if src is None:
                    errors.append(f"run consumed unregistered "
                                  f"input {iid}")
                elif src.get("status") != "active":
                    errors.append(f"run consumed "
                                  f"{src.get('status')} input "
                                  f"{iid}")
                elif iid in overdue:
                    errors.append(f"run consumed retention-"
                                  f"overdue input {iid}")

    if errors:
        return {"verdict": "invalid_inputs", "errors": errors,
                **derived, **base}
    if missing_kinds or overdue:
        return {"verdict": "input_gaps", "errors": [],
                **derived, **base,
                "note": "预期输入种类无活跃输入或留存已过期，"
                        "缺信号本身即证据，不冒充齐全；"
                        "真数仍 0/68。"}
    return {"verdict": "inputs_valid", "errors": [], **derived,
            **base,
            "note": "输入对版≠输入为真≠已采集≠已验收≠已翻数；"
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
    ap.add_argument("path", nargs="?", help="input register JSON")
    ap.add_argument("--used", help="JSON list of used input ids")
    ap.add_argument("--as-of", help="ISO timestamp")
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        used = _load(args.used) if args.used else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_inputs(record, used_input_ids=used,
                          as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "inputs_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
