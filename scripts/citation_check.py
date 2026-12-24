#!/usr/bin/env python3
"""Validate the semantic contrast citation register. Local only.

Distinct from neighbours: align_check aligns source identity,
candidate_check registers candidate sources, pack/bundle check
evidence containers; this tool validates the citations a
contrast report actually leans on -- every citation binds one
claim to one source at one locator with the quoted span hashed
(never the quote text itself), stance is declared
supports/refutes/context, supported and refuted claim counts
are derived distinct-claim counts and must match the declared
totals verbatim, a claim carried by both supporting and
refuting citations is an unresolved conflict (honest
citations_conflicted, never rounded up to settled), locators
are https without credentials or tracking parameters, the
original language is preserved beside the cited language,
retrieval precedes compilation and publication precedes
retrieval, the compiler never verifies their own register,
and an optional claims cross-check requires every listed
claim to carry at least one supporting citation and forbids
citations to unlisted claims. Absent register is honest
no_citations, which is not evidence anything was cited. This
tool never fetches, quotes, judges truth or flips the number:
flips_true_number is always False, true number still 0/68,
contrast 0/100. Synthetic never counts. Exit 0 = citations
valid, 1 = invalid/conflicted/no_citations/synthetic,
2 = unreadable.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlparse, parse_qsl

sys.path.insert(0, str(Path(__file__).parent))
from ledger_check import ITEM
from transfer_check import SEATS

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
CITATION_ID_RE = re.compile(r"^C\d{3,}$")
CLAIM_ID_RE = re.compile(r"^CLAIM-[A-Z0-9][A-Z0-9-]*$")
SOURCE_ID_RE = re.compile(r"^[a-z0-9][a-z0-9._-]*$")
LANG_RE = re.compile(r"^[a-z]{2,3}(-[A-Z]{2})?$")
REGISTER_ID = "semantic-citation-register-1"
SOURCE_KINDS = {"official", "primary", "registry", "corpus"}
STANCES = {"supports", "refutes", "context"}
TRACKING_PARAMS = {"utm_source", "utm_medium", "utm_campaign",
                   "utm_term", "utm_content", "fbclid", "gclid",
                   "mc_cid", "mc_eid", "ref_src"}
MAX_QUOTE_BYTES = 8192
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "quote_text", "quote", "contents",
             "plaintext", "gold_answer", "mapping",
             "route_mapping", "private_key"}
TOP_FIELDS = {"citation_register_id", "item", "compiled_by",
              "compiled_at", "verified_by", "verified_at",
              "declared_total_citations",
              "declared_supported_claims",
              "declared_refuted_claims", "register_hash",
              "price", "synthetic", "citations"}
CITATION_FIELDS = {"citation_id", "claim_id", "source_id",
                   "source_kind", "locator", "retrieved_at",
                   "published_at", "quote_sha256", "quote_bytes",
                   "stance", "language", "original_language"}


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
                              "no quote text/credentials/gold text)")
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
        errors.append(f"{field} must be 64-char lowercase sha256 hex")
        return None
    return value


def _locator(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be an https locator string")
        return
    parsed = urlparse(value.strip())
    if parsed.scheme != "https" or not parsed.netloc:
        errors.append(f"{field} must be an https URL with a host")
        return
    if parsed.username or parsed.password:
        errors.append(f"{field} must not carry credentials")
    params = {k for k, _ in parse_qsl(parsed.query)}
    bad = params & TRACKING_PARAMS
    if bad:
        errors.append(f"{field} carries tracking params "
                      f"{sorted(bad)} (cite the clean locator)")


def check_citations(record, claims=None, as_of=None):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_citations", "errors": [], **base,
                "note": "无引用登记实物；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid_citations",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base, "note": "合成引用永不计真；真数仍 0/68。"}
    errors = []
    _forbidden(record, "citations", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields: {sorted(unknown)}")
    missing_top = TOP_FIELDS - {"synthetic"} - set(record)
    if missing_top:
        errors.append(f"missing top fields: {sorted(missing_top)}")
    if record.get("citation_register_id") != REGISTER_ID:
        errors.append(f"citation_register_id must be {REGISTER_ID}")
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
    compiled_at = _ts(record.get("compiled_at"), "compiled_at", errors)
    verified_at = _ts(record.get("verified_at"), "verified_at", errors)
    if compiled_at and verified_at and verified_at < compiled_at:
        errors.append("verified_at must not precede compiled_at")
    asof_dt = None
    if as_of is not None:
        asof_dt = _ts(as_of, "as_of", errors)
    if asof_dt and compiled_at and compiled_at > asof_dt:
        errors.append("compiled_at is after as_of (future register)")

    citations = record.get("citations")
    if not isinstance(citations, list) or not citations:
        errors.append("citations must be a non-empty list")
        citations = []
    ids, triples, quote_owner = [], set(), {}
    supported, refuted = set(), set()
    for i, c in enumerate(citations):
        where = f"citations[{i}]"
        if not isinstance(c, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(c) - CITATION_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = CITATION_FIELDS - set(c)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        cid = c.get("citation_id")
        if not isinstance(cid, str) or not CITATION_ID_RE.match(cid):
            errors.append(f"{where}.citation_id must look like C001")
        else:
            if cid in ids:
                errors.append(f"{where}.citation_id {cid} repeats")
            ids.append(cid)
        claim = c.get("claim_id")
        if not isinstance(claim, str) or not CLAIM_ID_RE.match(claim):
            errors.append(f"{where}.claim_id must look like CLAIM-1")
            claim = None
        source = c.get("source_id")
        if not isinstance(source, str) \
                or not SOURCE_ID_RE.match(source):
            errors.append(f"{where}.source_id must be a slug")
            source = None
        if c.get("source_kind") not in SOURCE_KINDS:
            errors.append(f"{where}.source_kind must be one of "
                          f"{sorted(SOURCE_KINDS)}")
        _locator(c.get("locator"), f"{where}.locator", errors)
        retrieved = _ts(c.get("retrieved_at"),
                        f"{where}.retrieved_at", errors)
        published = None
        if c.get("published_at") is not None:
            published = _ts(c.get("published_at"),
                            f"{where}.published_at", errors)
        if published and retrieved and published > retrieved:
            errors.append(f"{where}.published_at is after "
                          "retrieved_at (cited before it existed)")
        if retrieved and compiled_at and retrieved > compiled_at:
            errors.append(f"{where}.retrieved_at is after "
                          "compiled_at (compiled before retrieval)")
        digest = _hash(c.get("quote_sha256"),
                       f"{where}.quote_sha256", errors)
        size = c.get("quote_bytes")
        if not isinstance(size, int) or isinstance(size, bool) \
                or size <= 0:
            errors.append(f"{where}.quote_bytes must be a "
                          "positive int (bytes, not chars)")
        elif size > MAX_QUOTE_BYTES:
            errors.append(f"{where}.quote_bytes exceeds "
                          f"{MAX_QUOTE_BYTES} (cite a span, "
                          "not the whole document)")
        stance = c.get("stance")
        if stance not in STANCES:
            errors.append(f"{where}.stance must be one of "
                          f"{sorted(STANCES)}")
        elif claim is not None:
            if stance == "supports":
                supported.add(claim)
            elif stance == "refutes":
                refuted.add(claim)
        for field in ("language", "original_language"):
            value = c.get(field)
            if not isinstance(value, str) or not LANG_RE.match(value):
                errors.append(f"{where}.{field} must be a "
                              "language code like en or zh-CN")
        if claim and source and digest:
            triple = (claim, source, digest)
            if triple in triples:
                errors.append(f"{where} duplicates an earlier "
                              "claim/source/quote citation")
            triples.add(triple)
            owner = quote_owner.setdefault(digest, source)
            if owner != source:
                errors.append(f"{where}.quote_sha256 already "
                              f"cited from {owner} (one quoted "
                              "span, two sources)")
    if ids != sorted(ids):
        errors.append("citations must be sorted by citation_id "
                      "(deterministic register order)")

    if record.get("declared_total_citations") != len(citations):
        errors.append(f"declared_total_citations "
                      f"{record.get('declared_total_citations')!r} "
                      f"!= derived {len(citations)}")
    if record.get("declared_supported_claims") != len(supported):
        errors.append(f"declared_supported_claims "
                      f"{record.get('declared_supported_claims')!r} "
                      f"!= derived {len(supported)}")
    if record.get("declared_refuted_claims") != len(refuted):
        errors.append(f"declared_refuted_claims "
                      f"{record.get('declared_refuted_claims')!r} "
                      f"!= derived {len(refuted)}")
    rh = _hash(record.get("register_hash"), "register_hash", errors)
    if rh is not None and rh != register_digest(record):
        errors.append("register_hash does not recompute "
                      "(register edited after compilation)")

    if claims is not None:
        if not isinstance(claims, list) or not claims \
                or not all(isinstance(x, str) for x in claims):
            errors.append("claims cross-check must be a non-empty "
                          "list of claim ids")
        else:
            if len(set(claims)) != len(claims):
                errors.append("claims cross-check repeats a claim id")
            for claim in claims:
                if claim not in supported:
                    errors.append(f"claim {claim} has no supporting "
                                  "citation (unsupported claim)")
            cited = {c.get("claim_id") for c in citations
                     if isinstance(c, dict)}
            for claim in sorted(x for x in cited if x):
                if claim not in claims:
                    errors.append(f"citation to unlisted claim "
                                  f"{claim}")

    conflicted = sorted(supported & refuted)
    derived = {"total_citations": len(citations),
               "supported_claims": len(supported),
               "refuted_claims": len(refuted),
               "conflicted_claims": conflicted}
    if errors:
        return {"verdict": "invalid_citations", "errors": errors,
                **derived, **base}
    if conflicted:
        return {"verdict": "citations_conflicted", "errors": [],
                **derived, **base,
                "note": "同一主张既有支持又有反驳引用，未仲裁不冒充"
                        "已定；真数仍 0/68。"}
    return {"verdict": "citations_valid", "errors": [],
            **derived, **base,
            "note": "引用对版≠主张为真≠已验收≠已翻数；真数仍 0/68。"}


def _load(path):
    if path is None:
        return None
    p = Path(path)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("path", nargs="?", help="citation register JSON")
    ap.add_argument("--claims", help="JSON list of claim ids")
    ap.add_argument("--as-of", help="ISO timestamp")
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        claims = _load(args.claims) if args.claims else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_citations(record, claims=claims, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "citations_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
