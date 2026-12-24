#!/usr/bin/env python3
"""Validate the semantic contrast claim register. Local only.

Distinct from neighbours: citation_check binds a claim to a
source, current_check validates one quoted current-state
claim, judge/score checks grade answers; this tool validates
the claims themselves before any citation or judgement leans
on them -- every claim carries its statement hashed (never
the statement text), a declared type (factual/quantitative/
comparative/causal/forecast) with the fields that type
demands and no smuggled extras for the other types (a
quantitative claim names unit, denominator and baseline, a
comparative claim names comparator and baseline, a causal
claim hashes its mechanism, a forecast carries a horizon
and a non-certain confidence), scope and original language
are explicit, status is active/withdrawn/superseded with
supersession chains that must end at a live claim and never
cycle, declared totals are derived counts (total, active,
active-quantitative) matched verbatim, duplicate statements
are rejected, the author never verifies their own register,
an optional cited-claims cross-check requires every active
claim to be cited and forbids citing withdrawn, superseded
or unlisted claims, and an active claim past its valid_until
is honest claims_stale, never silently still asserted.
Absent register is honest no_claims, which is not evidence
anything was claimed. This tool never states, cites, judges
truth or flips the number: flips_true_number is always
False, true number still 0/68, contrast 0/100. Synthetic
never counts. Exit 0 = claims valid, 1 = invalid/stale/
no_claims/synthetic, 2 = unreadable.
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
CLAIM_ID_RE = re.compile(r"^CLAIM-[A-Z0-9][A-Z0-9-]*$")
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9._-]*$")
LANG_RE = re.compile(r"^[a-z]{2,3}(-[A-Z]{2})?$")
REGISTER_ID = "semantic-claim-register-1"
CLAIM_TYPES = {"factual", "quantitative", "comparative",
               "causal", "forecast"}
STATUSES = {"active", "withdrawn", "superseded"}
SCOPE_KINDS = {"global", "country", "industry", "company",
               "person", "corpus"}
WITHDRAW_REASONS = {"refuted", "error", "scope_changed",
                    "duplicate"}
MAX_STATEMENT_BYTES = 4096
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "statement_text", "statement",
             "contents", "plaintext", "gold_answer", "mapping",
             "route_mapping", "private_key"}
TOP_FIELDS = {"claim_register_id", "item", "authored_by",
              "authored_at", "verified_by", "verified_at",
              "declared_total_claims", "declared_active_claims",
              "declared_quantitative_claims", "register_hash",
              "price", "synthetic", "claims"}
CLAIM_FIELDS = {"claim_id", "statement_sha256",
                "statement_bytes", "claim_type", "status",
                "status_reason_code", "superseded_by",
                "scope_kind", "scope_ref", "language",
                "original_language", "as_of", "valid_until",
                "confidence", "unit", "denominator",
                "baseline_ref", "comparator_ref",
                "mechanism_sha256"}
# Extra fields each type may (and must, where listed) carry;
# every other extra must stay null so a type cannot smuggle
# the apparatus of another type past the gate.
TYPE_EXTRAS = {
    "factual": set(),
    "quantitative": {"unit", "denominator", "baseline_ref"},
    "comparative": {"baseline_ref", "comparator_ref"},
    "causal": {"mechanism_sha256"},
    "forecast": set(),
}
ALL_EXTRAS = {"unit", "denominator", "baseline_ref",
              "comparator_ref", "mechanism_sha256"}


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
                              "no statement text/credentials/"
                              "gold text)")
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


def _hash(value, field, errors):
    if not isinstance(value, str) or not HASH_RE.match(value):
        errors.append(f"{field} must be 64-char lowercase "
                      "sha256 hex")
        return None
    return value


def _slug(value, field, errors):
    if not isinstance(value, str) or not SLUG_RE.match(value):
        errors.append(f"{field} must be a slug")
        return None
    return value


def check_claims(record, cited_claims=None, as_of=None):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_claims", "errors": [], **base,
                "note": "无主张登记实物；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid_claims",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base, "note": "合成主张永不计真；真数仍 0/68。"}
    errors = []
    _forbidden(record, "claims", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields: {sorted(unknown)}")
    missing_top = TOP_FIELDS - {"synthetic"} - set(record)
    if missing_top:
        errors.append(f"missing top fields: {sorted(missing_top)}")
    if record.get("claim_register_id") != REGISTER_ID:
        errors.append(f"claim_register_id must be {REGISTER_ID}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    authored_by = record.get("authored_by")
    verified_by = record.get("verified_by")
    for field, seat in (("authored_by", authored_by),
                        ("verified_by", verified_by)):
        if seat not in SEATS:
            errors.append(f"{field} must be a known seat")
    if authored_by is not None and authored_by == verified_by:
        errors.append("author must not verify their own register")
    authored_at = _ts(record.get("authored_at"),
                      "authored_at", errors)
    verified_at = _ts(record.get("verified_at"),
                      "verified_at", errors)
    if authored_at and verified_at and verified_at < authored_at:
        errors.append("verified_at must not precede authored_at")
    asof_dt = None
    if as_of is not None:
        asof_dt = _ts(as_of, "as_of", errors)
    if asof_dt and authored_at and authored_at > asof_dt:
        errors.append("authored_at is after as_of "
                      "(future register)")

    claims = record.get("claims")
    if not isinstance(claims, list) or not claims:
        errors.append("claims must be a non-empty list")
        claims = []
    ids, statement_owner, by_id = [], {}, {}
    active, active_quantitative, stale = set(), 0, []
    for i, c in enumerate(claims):
        where = f"claims[{i}]"
        if not isinstance(c, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(c) - CLAIM_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = CLAIM_FIELDS - set(c)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        cid = c.get("claim_id")
        if not isinstance(cid, str) or not CLAIM_ID_RE.match(cid):
            errors.append(f"{where}.claim_id must look like "
                          "CLAIM-1")
            cid = None
        else:
            if cid in ids:
                errors.append(f"{where}.claim_id {cid} repeats")
            ids.append(cid)
            by_id[cid] = c
        digest = _hash(c.get("statement_sha256"),
                       f"{where}.statement_sha256", errors)
        if digest and cid:
            owner = statement_owner.setdefault(digest, cid)
            if owner != cid:
                errors.append(f"{where}.statement_sha256 already "
                              f"claimed by {owner} (duplicate "
                              "statement, two claim ids)")
        size = c.get("statement_bytes")
        if not isinstance(size, int) or isinstance(size, bool) \
                or size <= 0:
            errors.append(f"{where}.statement_bytes must be a "
                          "positive int (bytes, not chars)")
        elif size > MAX_STATEMENT_BYTES:
            errors.append(f"{where}.statement_bytes exceeds "
                          f"{MAX_STATEMENT_BYTES} (one claim, "
                          "not a document)")
        ctype = c.get("claim_type")
        if ctype not in CLAIM_TYPES:
            errors.append(f"{where}.claim_type must be one of "
                          f"{sorted(CLAIM_TYPES)}")
            ctype = None
        status = c.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{sorted(STATUSES)}")
            status = None
        reason = c.get("status_reason_code")
        superseded_by = c.get("superseded_by")
        if status == "active":
            if reason is not None or superseded_by is not None:
                errors.append(f"{where} active claim must carry "
                              "no status_reason_code/superseded_by")
            if cid:
                active.add(cid)
                if ctype == "quantitative":
                    active_quantitative += 1
        elif status == "withdrawn":
            if reason not in WITHDRAW_REASONS:
                errors.append(f"{where}.status_reason_code must "
                              f"be one of {sorted(WITHDRAW_REASONS)}")
            if superseded_by is not None:
                errors.append(f"{where} withdrawn claim must not "
                              "name superseded_by")
        elif status == "superseded":
            if reason != "superseded":
                errors.append(f"{where}.status_reason_code must "
                              "be superseded")
            if not isinstance(superseded_by, str) \
                    or not CLAIM_ID_RE.match(superseded_by):
                errors.append(f"{where}.superseded_by must name "
                              "the replacing claim")
            elif superseded_by == cid:
                errors.append(f"{where} supersedes itself")
        if c.get("scope_kind") not in SCOPE_KINDS:
            errors.append(f"{where}.scope_kind must be one of "
                          f"{sorted(SCOPE_KINDS)}")
        _slug(c.get("scope_ref"), f"{where}.scope_ref", errors)
        if c.get("scope_kind") == "global" \
                and c.get("scope_ref") != "global":
            errors.append(f"{where} global scope_ref must be "
                          "global")
        for field in ("language", "original_language"):
            value = c.get(field)
            if not isinstance(value, str) \
                    or not LANG_RE.match(value):
                errors.append(f"{where}.{field} must be a "
                              "language code like en or zh-CN")
        claim_as_of = _ts(c.get("as_of"), f"{where}.as_of", errors)
        if claim_as_of and authored_at \
                and claim_as_of > authored_at:
            errors.append(f"{where}.as_of is after authored_at "
                          "(claim dated after its register)")
        valid_until = None
        if c.get("valid_until") is not None:
            valid_until = _ts(c.get("valid_until"),
                              f"{where}.valid_until", errors)
        if valid_until and claim_as_of \
                and valid_until <= claim_as_of:
            errors.append(f"{where}.valid_until must be after "
                          "its as_of")
        if ctype == "forecast" and valid_until is None \
                and c.get("valid_until") is None:
            errors.append(f"{where} forecast must carry "
                          "valid_until (its horizon)")
        if status == "active" and valid_until and asof_dt \
                and valid_until < asof_dt and cid:
            stale.append(cid)
        confidence = c.get("confidence")
        if not isinstance(confidence, (int, float)) \
                or isinstance(confidence, bool) \
                or not 0 <= confidence <= 1:
            errors.append(f"{where}.confidence must be a "
                          "number in [0, 1]")
        elif ctype == "forecast" \
                and not 0 < confidence < 1:
            errors.append(f"{where} forecast confidence must "
                          "be strictly between 0 and 1 "
                          "(no certain forecasts)")
        if ctype is not None:
            allowed = TYPE_EXTRAS[ctype]
            for extra in sorted(ALL_EXTRAS):
                value = c.get(extra)
                if extra in allowed and value is None:
                    errors.append(f"{where}.{extra} is required "
                                  f"for a {ctype} claim")
                if extra not in allowed and value is not None:
                    errors.append(f"{where}.{extra} must be null "
                                  f"for a {ctype} claim "
                                  "(no smuggled apparatus)")
            if ctype == "quantitative":
                if c.get("unit") is not None:
                    _slug(c.get("unit"), f"{where}.unit", errors)
                denom = c.get("denominator")
                if denom is not None and (
                        not isinstance(denom, int)
                        or isinstance(denom, bool) or denom <= 0):
                    errors.append(f"{where}.denominator must be "
                                  "a positive int (a number "
                                  "without a denominator is "
                                  "not a quantitative claim)")
                if c.get("baseline_ref") is not None:
                    _slug(c.get("baseline_ref"),
                          f"{where}.baseline_ref", errors)
            if ctype == "comparative":
                for extra in ("baseline_ref", "comparator_ref"):
                    if c.get(extra) is not None:
                        _slug(c.get(extra), f"{where}.{extra}",
                              errors)
                if c.get("baseline_ref") is not None and \
                        c.get("baseline_ref") == \
                        c.get("comparator_ref"):
                    errors.append(f"{where} comparator equals "
                                  "baseline (comparing a thing "
                                  "to itself)")
            if ctype == "causal" \
                    and c.get("mechanism_sha256") is not None:
                _hash(c.get("mechanism_sha256"),
                      f"{where}.mechanism_sha256", errors)
    if ids != sorted(ids):
        errors.append("claims must be sorted by claim_id "
                      "(deterministic register order)")
    # Supersession chains must land on a live claim, never cycle.
    for cid, c in by_id.items():
        if c.get("status") != "superseded":
            continue
        seen, cur = {cid}, c.get("superseded_by")
        while isinstance(cur, str) and cur in by_id:
            if cur in seen:
                errors.append(f"supersession cycle at {cur}")
                break
            seen.add(cur)
            nxt = by_id[cur]
            if nxt.get("status") == "active":
                break
            if nxt.get("status") == "withdrawn":
                errors.append(f"{cid} superseded into withdrawn "
                              f"{cur} (chain must end live)")
                break
            cur = nxt.get("superseded_by")
        else:
            if isinstance(cur, str) and cur not in by_id:
                errors.append(f"{cid} superseded_by {cur} is "
                              "not in the register")

    if record.get("declared_total_claims") != len(claims):
        errors.append(f"declared_total_claims "
                      f"{record.get('declared_total_claims')!r} "
                      f"!= derived {len(claims)}")
    if record.get("declared_active_claims") != len(active):
        errors.append(f"declared_active_claims "
                      f"{record.get('declared_active_claims')!r} "
                      f"!= derived {len(active)}")
    if record.get("declared_quantitative_claims") \
            != active_quantitative:
        errors.append(f"declared_quantitative_claims "
                      f"{record.get('declared_quantitative_claims')!r} "
                      f"!= derived active-quantitative "
                      f"{active_quantitative}")
    rh = _hash(record.get("register_hash"), "register_hash",
               errors)
    if rh is not None and rh != register_digest(record):
        errors.append("register_hash does not recompute "
                      "(register edited after authoring)")

    if cited_claims is not None:
        if not isinstance(cited_claims, list) \
                or not all(isinstance(x, str)
                           for x in cited_claims):
            errors.append("cited-claims cross-check must be a "
                          "list of claim ids")
        else:
            if len(set(cited_claims)) != len(cited_claims):
                errors.append("cited-claims cross-check repeats "
                              "a claim id")
            for cid in sorted(active):
                if cid not in cited_claims:
                    errors.append(f"active claim {cid} is not "
                                  "cited (asserted without "
                                  "citation)")
            for cid in cited_claims:
                if cid not in by_id:
                    errors.append(f"cited claim {cid} is not in "
                                  "the register")
                elif by_id[cid].get("status") != "active":
                    errors.append(f"cited claim {cid} is "
                                  f"{by_id[cid].get('status')}, "
                                  "not active")

    derived = {"total_claims": len(claims),
               "active_claims": len(active),
               "quantitative_claims": active_quantitative,
               "stale_claims": sorted(stale)}
    if errors:
        return {"verdict": "invalid_claims", "errors": errors,
                **derived, **base}
    if stale:
        return {"verdict": "claims_stale", "errors": [],
                **derived, **base,
                "note": "活跃主张已过 valid_until，未撤未替不冒充"
                        "仍成立；真数仍 0/68。"}
    return {"verdict": "claims_valid", "errors": [],
            **derived, **base,
            "note": "主张对版≠主张为真≠已引用≠已验收≠已翻数；"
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
    ap.add_argument("path", nargs="?", help="claim register JSON")
    ap.add_argument("--cited-claims",
                    help="JSON list of cited claim ids")
    ap.add_argument("--as-of", help="ISO timestamp")
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        cited = _load(args.cited_claims) \
            if args.cited_claims else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_claims(record, cited_claims=cited,
                          as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "claims_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
