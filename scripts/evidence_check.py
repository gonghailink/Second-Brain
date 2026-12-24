#!/usr/bin/env python3
"""Validate the semantic contrast evidence register. Local only.

Distinct from neighbours: citation_check binds claims to quoted
spans, pack/bundle check evidence containers, custody_check
tracks handovers; this tool validates the evidence pieces
themselves -- each piece is one captured artifact (hash and
byte count only, never the content) taken through a legitimate
door (official API/MCP/RSS/sitemap/archive/open data/
authorised browser, never a wall bypass), kind and capture
method must be compatible, one source cannot fake independence
by appearing under two independence groups, declared totals
(total pieces / independence groups / cases covered) are
derived and must match verbatim, expected evidence kinds that
never arrived are an honest evidence_gaps verdict (a missing
expected signal is evidence, not a pass), pieces expired by
as_of are named and block validity, and an optional cases
cross-check requires every listed case to be triangulated by
at least min_groups independent groups -- short of that is
evidence_insufficient_triangulation, never rounded up.
Absent register is honest no_evidence. This tool never
fetches, reads content, judges truth or flips the number:
flips_true_number is always False, true number still 0/68,
contrast 0/100. Synthetic never counts. Exit 0 = evidence
valid, 1 = invalid/gaps/insufficient/no_evidence/synthetic,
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
EVIDENCE_ID_RE = re.compile(r"^E\d{3,}$")
CASE_ID_RE = re.compile(r"^CASE-[A-Z0-9][A-Z0-9-]*$")
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9._-]*$")
LANG_RE = re.compile(r"^[a-z]{2,3}(-[A-Z]{2})?$")
REGISTER_ID = "semantic-evidence-register-1"
KINDS = {"api_response", "corpus_snapshot", "official_record",
         "retrieval_log", "archive_capture", "measurement"}
METHODS = {"official_api", "mcp", "rss", "sitemap", "archive",
           "open_data", "authorized_browser"}
KIND_METHODS = {
    "api_response": {"official_api", "mcp"},
    "corpus_snapshot": {"rss", "sitemap", "open_data",
                        "archive", "authorized_browser"},
    "official_record": {"official_api", "open_data", "archive"},
    "retrieval_log": {"mcp", "official_api"},
    "archive_capture": {"archive"},
    "measurement": {"open_data", "official_api"},
}
TRACKING_PARAMS = {"utm_source", "utm_medium", "utm_campaign",
                   "utm_term", "utm_content", "fbclid", "gclid",
                   "mc_cid", "mc_eid", "ref_src"}
MAX_CONTENT_BYTES = 50 * 1024 * 1024
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "content", "contents", "plaintext",
             "raw_text", "gold_answer", "mapping",
             "route_mapping", "private_key", "cookie"}
TOP_FIELDS = {"evidence_register_id", "item", "compiled_by",
              "compiled_at", "verified_by", "verified_at",
              "declared_total_evidence",
              "declared_independence_groups",
              "declared_cases_covered", "expected_kinds",
              "register_hash", "price", "synthetic", "evidence"}
EVIDENCE_FIELDS = {"evidence_id", "case_id", "source_id",
                   "kind", "independence_group",
                   "capture_method", "locator", "captured_at",
                   "source_published_at", "expires_at",
                   "content_sha256", "content_bytes",
                   "language", "original_language"}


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
    bad = {k for k, _ in parse_qsl(parsed.query)} & TRACKING_PARAMS
    if bad:
        errors.append(f"{field} carries tracking params "
                      f"{sorted(bad)} (capture the clean locator)")


def check_evidence(record, cases=None, as_of=None, min_groups=3):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_evidence", "errors": [], **base,
                "note": "无证据登记实物；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid_evidence",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base, "note": "合成证据永不计真；真数仍 0/68。"}
    if not isinstance(min_groups, int) or isinstance(min_groups, bool) \
            or min_groups < 1:
        return {"verdict": "invalid_evidence",
                "errors": ["min_groups must be a positive int"],
                **base}
    errors = []
    _forbidden(record, "evidence", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields: {sorted(unknown)}")
    missing_top = TOP_FIELDS - {"synthetic"} - set(record)
    if missing_top:
        errors.append(f"missing top fields: {sorted(missing_top)}")
    if record.get("evidence_register_id") != REGISTER_ID:
        errors.append(f"evidence_register_id must be {REGISTER_ID}")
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
    asof_dt = compiled_at
    if as_of is not None:
        asof_dt = _ts(as_of, "as_of", errors) or compiled_at
    if as_of is not None and compiled_at and asof_dt \
            and compiled_at > asof_dt:
        errors.append("compiled_at is after as_of (future register)")

    expected = record.get("expected_kinds")
    if not isinstance(expected, list) or not expected \
            or not all(isinstance(x, str) for x in expected):
        errors.append("expected_kinds must be a non-empty list")
        expected = []
    else:
        if len(set(expected)) != len(expected):
            errors.append("expected_kinds repeats a kind")
        bad = sorted(set(expected) - KINDS)
        if bad:
            errors.append(f"expected_kinds unknown kinds: {bad}")

    evidence = record.get("evidence")
    if not isinstance(evidence, list) or not evidence:
        errors.append("evidence must be a non-empty list")
        evidence = []
    ids, pairs, hash_owner = [], set(), {}
    source_group, groups, cases_covered, kinds_seen = {}, set(), set(), set()
    case_groups, expired = {}, []
    for i, e in enumerate(evidence):
        where = f"evidence[{i}]"
        if not isinstance(e, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(e) - EVIDENCE_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = EVIDENCE_FIELDS - set(e)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        eid = e.get("evidence_id")
        if not isinstance(eid, str) or not EVIDENCE_ID_RE.match(eid):
            errors.append(f"{where}.evidence_id must look like E001")
            eid = None
        else:
            if eid in ids:
                errors.append(f"{where}.evidence_id {eid} repeats")
            ids.append(eid)
        case = e.get("case_id")
        if not isinstance(case, str) or not CASE_ID_RE.match(case):
            errors.append(f"{where}.case_id must look like CASE-1")
            case = None
        else:
            cases_covered.add(case)
        source = e.get("source_id")
        if not isinstance(source, str) or not SLUG_RE.match(source):
            errors.append(f"{where}.source_id must be a slug")
            source = None
        group = e.get("independence_group")
        if not isinstance(group, str) or not SLUG_RE.match(group):
            errors.append(f"{where}.independence_group must be a slug")
            group = None
        else:
            groups.add(group)
        if source and group:
            prior = source_group.setdefault(source, group)
            if prior != group:
                errors.append(
                    f"{where} source {source} already in group "
                    f"{prior} (one source cannot fake independence)")
        if case and group:
            case_groups.setdefault(case, set()).add(group)
        kind = e.get("kind")
        if kind not in KINDS:
            errors.append(f"{where}.kind must be one of {sorted(KINDS)}")
            kind = None
        else:
            kinds_seen.add(kind)
        method = e.get("capture_method")
        if method not in METHODS:
            errors.append(f"{where}.capture_method must be a "
                          f"legitimate door {sorted(METHODS)}")
        elif kind and method not in KIND_METHODS[kind]:
            errors.append(f"{where} kind {kind} cannot be captured "
                          f"via {method}")
        _locator(e.get("locator"), f"{where}.locator", errors)
        captured = _ts(e.get("captured_at"), f"{where}.captured_at",
                       errors)
        published = None
        if e.get("source_published_at") is not None:
            published = _ts(e.get("source_published_at"),
                            f"{where}.source_published_at", errors)
        if published and captured and published > captured:
            errors.append(f"{where}.source_published_at is after "
                          "captured_at (captured before it existed)")
        if captured and compiled_at and captured > compiled_at:
            errors.append(f"{where}.captured_at is after compiled_at "
                          "(compiled before capture)")
        expires = None
        if e.get("expires_at") is not None:
            expires = _ts(e.get("expires_at"), f"{where}.expires_at",
                          errors)
        if expires and captured and expires <= captured:
            errors.append(f"{where}.expires_at must follow captured_at")
        if expires and asof_dt and expires <= asof_dt and eid:
            expired.append(eid)
        digest = _hash(e.get("content_sha256"),
                       f"{where}.content_sha256", errors)
        size = e.get("content_bytes")
        if not isinstance(size, int) or isinstance(size, bool) \
                or size <= 0:
            errors.append(f"{where}.content_bytes must be a "
                          "positive int (bytes, not chars)")
        elif size > MAX_CONTENT_BYTES:
            errors.append(f"{where}.content_bytes exceeds "
                          f"{MAX_CONTENT_BYTES} (register a bounded "
                          "artifact, not an unbounded dump)")
        for field in ("language", "original_language"):
            value = e.get(field)
            if not isinstance(value, str) or not LANG_RE.match(value):
                errors.append(f"{where}.{field} must be a language "
                              "code like en or zh-CN")
        if source and digest:
            pair = (source, digest)
            if pair in pairs:
                errors.append(f"{where} duplicates an earlier "
                              "source/content evidence piece")
            pairs.add(pair)
            owner = hash_owner.setdefault(digest, source)
            if owner != source:
                errors.append(f"{where}.content_sha256 already "
                              f"captured from {owner} (one artifact, "
                              "two sources)")
    if ids != sorted(ids):
        errors.append("evidence must be sorted by evidence_id "
                      "(deterministic register order)")

    for field, derived in (
            ("declared_total_evidence", len(evidence)),
            ("declared_independence_groups", len(groups)),
            ("declared_cases_covered", len(cases_covered))):
        if record.get(field) != derived:
            errors.append(f"{field} {record.get(field)!r} "
                          f"!= derived {derived}")
    rh = _hash(record.get("register_hash"), "register_hash", errors)
    if rh is not None and rh != register_digest(record):
        errors.append("register_hash does not recompute "
                      "(register edited after compilation)")

    thin = []
    if cases is not None:
        if not isinstance(cases, list) or not cases \
                or not all(isinstance(x, str) for x in cases):
            errors.append("cases cross-check must be a non-empty "
                          "list of case ids")
        else:
            if len(set(cases)) != len(cases):
                errors.append("cases cross-check repeats a case id")
            for case in cases:
                have = len(case_groups.get(case, set()))
                if have < min_groups:
                    thin.append({"case_id": case,
                                 "independence_groups": have,
                                 "required": min_groups})
            for case in sorted(cases_covered):
                if case not in cases:
                    errors.append(f"evidence for unlisted case {case}")

    missing_kinds = sorted(set(expected) - kinds_seen)
    derived = {"total_evidence": len(evidence),
               "independence_groups": len(groups),
               "cases_covered": len(cases_covered),
               "missing_expected_kinds": missing_kinds,
               "expired_evidence": expired,
               "thin_cases": thin}
    if errors:
        return {"verdict": "invalid_evidence", "errors": errors,
                **derived, **base}
    if missing_kinds or expired:
        return {"verdict": "evidence_gaps", "errors": [],
                **derived, **base,
                "note": "预期证据缺类或已过期，缺信号本身即证据，"
                        "不冒充齐全；真数仍 0/68。"}
    if thin:
        return {"verdict": "evidence_insufficient_triangulation",
                "errors": [], **derived, **base,
                "note": "独立组不足三角，不冒充已互证；真数仍 0/68。"}
    return {"verdict": "evidence_valid", "errors": [],
            **derived, **base,
            "note": "证据对版≠内容为真≠已验收≠已翻数；真数仍 0/68。"}


def _load(path):
    if path is None:
        return None
    p = Path(path)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("path", nargs="?", help="evidence register JSON")
    ap.add_argument("--cases", help="JSON list of case ids")
    ap.add_argument("--as-of", help="ISO timestamp")
    ap.add_argument("--min-groups", type=int, default=3)
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        cases = _load(args.cases) if args.cases else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_evidence(record, cases=cases, as_of=args.as_of,
                            min_groups=args.min_groups)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "evidence_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
