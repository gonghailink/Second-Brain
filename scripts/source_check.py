#!/usr/bin/env python3
"""Validate the semantic contrast source register. Local only.

Distinct from neighbours: registry_check validates the question
registry, route_check the collection-route decision, evidence_check
the captured evidence pieces, citation_check claim-to-span binding;
this tool validates the sources themselves -- the catalogue of
publishers a case may draw on, registered before any capture.
Each source names its publisher, type, independence group,
legitimate door (official API/MCP/RSS/sitemap/archive/open data/
authorised browser, never a wall bypass), clean https locator,
original language and country (never inferred from each other),
update cadence, terms reference hash and lifecycle status.
One publisher cannot fake independence by appearing under two
independence groups; retired sources must point at a live
successor and the chain must end active without cycles; expected
source types with no active source, and active sources whose
verification has gone stale, are an honest source_gaps verdict
(a missing expected signal is evidence, not a pass). Declared
totals are derived and must match verbatim. An optional used-by
cross-check requires every source evidence actually drew on to
exist and still be active. Absent register is honest no_sources.
This tool never fetches, judges a source truthful or flips the
number: flips_true_number is always False, true number still
0/68, contrast 0/100. Synthetic never counts. Exit 0 = sources
valid, 1 = invalid/gaps/no_sources/synthetic, 2 = unreadable.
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
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9._-]*$")
LANG_RE = re.compile(r"^[a-z]{2,3}(-[A-Z]{2})?$")
COUNTRY_RE = re.compile(r"^([A-Z]{2}|global)$")
REGISTER_ID = "semantic-source-register-1"
TYPES = {"official_statistics", "official_record",
         "primary_dataset", "academic", "news_wire", "archive",
         "reference"}
DOORS = {"official_api", "mcp", "rss", "sitemap", "archive",
         "open_data", "authorized_browser"}
TYPE_DOORS = {
    "official_statistics": {"official_api", "open_data", "archive"},
    "official_record": {"official_api", "open_data", "archive"},
    "primary_dataset": {"open_data", "official_api", "archive"},
    "academic": {"open_data", "archive", "rss",
                 "authorized_browser"},
    "news_wire": {"rss", "official_api", "authorized_browser"},
    "archive": {"archive"},
    "reference": {"open_data", "archive", "rss", "sitemap",
                  "authorized_browser"},
}
CADENCES = {"realtime", "daily", "weekly", "monthly",
            "quarterly", "annual", "irregular", "static"}
STATUSES = {"active", "suspended", "retired"}
TRACKING_PARAMS = {"utm_source", "utm_medium", "utm_campaign",
                   "utm_term", "utm_content", "fbclid", "gclid",
                   "mc_cid", "mc_eid", "ref_src"}
STALE_DAYS = 180
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "content", "contents", "plaintext",
             "raw_text", "gold_answer", "mapping",
             "route_mapping", "private_key", "cookie"}
TOP_FIELDS = {"source_register_id", "item", "compiled_by",
              "compiled_at", "verified_by", "verified_at",
              "declared_total_sources", "declared_active_sources",
              "declared_independence_groups",
              "declared_publishers", "expected_source_types",
              "register_hash", "price", "synthetic", "sources"}
SOURCE_FIELDS = {"source_id", "publisher", "source_type",
                 "independence_group", "legitimate_door",
                 "locator", "original_language", "country",
                 "update_cadence", "terms_ref_sha256",
                 "first_seen_at", "last_verified_at", "status",
                 "superseded_by"}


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


def _locator(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be an https locator string")
        return None
    parsed = urlparse(value.strip())
    if parsed.scheme != "https" or not parsed.netloc:
        errors.append(f"{field} must be an https URL with a host")
        return None
    if parsed.username or parsed.password:
        errors.append(f"{field} must not carry credentials")
    bad = {k for k, _ in parse_qsl(parsed.query)} & TRACKING_PARAMS
    if bad:
        errors.append(f"{field} carries tracking params "
                      f"{sorted(bad)} (register the clean locator)")
    return value.strip()


def check_sources(record, used_source_ids=None, as_of=None,
                  stale_days=STALE_DAYS):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_sources", "errors": [], **base,
                "note": "无来源登记实物；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid_sources",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base, "note": "合成来源永不计真；真数仍 0/68。"}
    if not isinstance(stale_days, int) \
            or isinstance(stale_days, bool) or stale_days < 1:
        return {"verdict": "invalid_sources",
                "errors": ["stale_days must be a positive int"],
                **base}
    errors = []
    _forbidden(record, "sources", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields: {sorted(unknown)}")
    missing_top = TOP_FIELDS - {"synthetic"} - set(record)
    if missing_top:
        errors.append(f"missing top fields: {sorted(missing_top)}")
    if record.get("source_register_id") != REGISTER_ID:
        errors.append(f"source_register_id must be {REGISTER_ID}")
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

    expected = record.get("expected_source_types")
    if not isinstance(expected, list) or not expected \
            or not all(isinstance(x, str) for x in expected):
        errors.append("expected_source_types must be a "
                      "non-empty list")
        expected = []
    else:
        if len(set(expected)) != len(expected):
            errors.append("expected_source_types repeats a type")
        bad = sorted(set(expected) - TYPES)
        if bad:
            errors.append(f"expected_source_types unknown: {bad}")

    sources = record.get("sources")
    if not isinstance(sources, list) or not sources:
        errors.append("sources must be a non-empty list")
        sources = []
    by_id = {}
    publisher_group = {}
    locators = {}
    active = []
    stale = []
    for i, s in enumerate(sources):
        where = f"sources[{i}]"
        if not isinstance(s, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(s) - SOURCE_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = SOURCE_FIELDS - set(s)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        sid = s.get("source_id")
        if not isinstance(sid, str) or not SLUG_RE.match(sid):
            errors.append(f"{where}.source_id must be a slug")
            sid = None
        elif sid in by_id:
            errors.append(f"duplicate source_id {sid}")
        if sid:
            by_id[sid] = s
        publisher = s.get("publisher")
        if not isinstance(publisher, str) \
                or not SLUG_RE.match(publisher):
            errors.append(f"{where}.publisher must be a slug")
            publisher = None
        group = s.get("independence_group")
        if not isinstance(group, str) or not SLUG_RE.match(group):
            errors.append(f"{where}.independence_group must be "
                          "a slug")
            group = None
        if publisher and group:
            prior = publisher_group.setdefault(publisher, group)
            if prior != group:
                errors.append(
                    f"publisher {publisher} spans independence "
                    f"groups {prior} and {group} "
                    "(fake independence)")
        stype = s.get("source_type")
        if stype not in TYPES:
            errors.append(f"{where}.source_type unknown: {stype}")
        door = s.get("legitimate_door")
        if door not in DOORS:
            errors.append(f"{where}.legitimate_door unknown or "
                          f"illegitimate: {door}")
        elif stype in TYPES and door not in TYPE_DOORS[stype]:
            errors.append(f"{where} door {door} not legitimate "
                          f"for type {stype}")
        loc = _locator(s.get("locator"), f"{where}.locator",
                       errors)
        if loc:
            if loc in locators:
                errors.append(f"duplicate locator {loc} "
                              f"({locators[loc]} and {sid})")
            locators.setdefault(loc, sid)
        lang = s.get("original_language")
        if not isinstance(lang, str) or not LANG_RE.match(lang):
            errors.append(f"{where}.original_language must be "
                          "a language tag")
        country = s.get("country")
        if not isinstance(country, str) \
                or not COUNTRY_RE.match(country):
            errors.append(f"{where}.country must be ISO-2 or "
                          "global (never inferred from language)")
        if s.get("update_cadence") not in CADENCES:
            errors.append(f"{where}.update_cadence unknown")
        terms = s.get("terms_ref_sha256")
        if not isinstance(terms, str) or not HASH_RE.match(terms):
            errors.append(f"{where}.terms_ref_sha256 must be "
                          "64-char lowercase sha256 hex")
        first = _ts(s.get("first_seen_at"),
                    f"{where}.first_seen_at", errors)
        last = _ts(s.get("last_verified_at"),
                   f"{where}.last_verified_at", errors)
        if first and last and last < first:
            errors.append(f"{where} last_verified_at precedes "
                          "first_seen_at")
        if last and compiled_at and last > compiled_at:
            errors.append(f"{where} last_verified_at after "
                          "compiled_at")
        status = s.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status unknown: {status}")
        sup = s.get("superseded_by")
        if status == "retired":
            if not isinstance(sup, str) or not sup:
                errors.append(f"{where} retired source must name "
                              "superseded_by")
            elif sup == sid:
                errors.append(f"{where} supersedes itself")
        elif status in STATUSES and sup is not None:
            errors.append(f"{where} {status} source must have "
                          "superseded_by null")
        if status == "active":
            active.append(s)
            if last and asof_dt and (asof_dt - last).days \
                    > stale_days:
                stale.append(sid)

    ids = [s.get("source_id") for s in sources
           if isinstance(s, dict)]
    if ids != sorted(ids, key=lambda x: x or ""):
        errors.append("sources must be sorted by source_id")
    for s in sources:
        if not isinstance(s, dict) or s.get("status") != "retired":
            continue
        seen, cur = set(), s
        while isinstance(cur, dict) \
                and cur.get("status") == "retired":
            nxt = cur.get("superseded_by")
            if nxt in seen:
                errors.append(f"supersession cycle at {nxt}")
                break
            seen.add(nxt)
            if nxt not in by_id:
                errors.append(f"superseded_by {nxt} not "
                              "registered")
                break
            cur = by_id[nxt]
        else:
            if isinstance(cur, dict) \
                    and cur.get("status") != "active":
                errors.append(
                    f"retired chain from {s.get('source_id')} "
                    "does not end at an active source")

    active_types = {s.get("source_type") for s in active}
    missing_types = sorted(set(expected) - active_types)
    derived = {
        "total_sources": len(sources),
        "active_sources": len(active),
        "independence_groups": len(
            {s.get("independence_group") for s in active}),
        "publishers": len({s.get("publisher") for s in active}),
        "missing_expected_types": missing_types,
        "stale_active_sources": sorted(x for x in stale if x),
    }
    for field, key in (
            ("declared_total_sources", "total_sources"),
            ("declared_active_sources", "active_sources"),
            ("declared_independence_groups",
             "independence_groups"),
            ("declared_publishers", "publishers")):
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

    if used_source_ids is not None:
        if not isinstance(used_source_ids, list) \
                or not used_source_ids or not all(
                    isinstance(x, str) for x in used_source_ids):
            errors.append("used cross-check must be a non-empty "
                          "list of source ids")
        else:
            if len(set(used_source_ids)) != len(used_source_ids):
                errors.append("used cross-check repeats a "
                              "source id")
            for sid in used_source_ids:
                src = by_id.get(sid)
                if src is None:
                    errors.append(f"evidence drew on unregistered "
                                  f"source {sid}")
                elif src.get("status") != "active":
                    errors.append(f"evidence drew on "
                                  f"{src.get('status')} source "
                                  f"{sid}")

    if errors:
        return {"verdict": "invalid_sources", "errors": errors,
                **derived, **base}
    if missing_types or stale:
        return {"verdict": "source_gaps", "errors": [],
                **derived, **base,
                "note": "预期来源类型无活跃来源或核验已过期，"
                        "缺信号本身即证据，不冒充齐全；"
                        "真数仍 0/68。"}
    return {"verdict": "sources_valid", "errors": [], **derived,
            **base,
            "note": "来源对版≠来源为真≠已采集≠已验收≠已翻数；"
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
    ap.add_argument("path", nargs="?", help="source register JSON")
    ap.add_argument("--used", help="JSON list of used source ids")
    ap.add_argument("--as-of", help="ISO timestamp")
    ap.add_argument("--stale-days", type=int, default=STALE_DAYS)
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        used = _load(args.used) if args.used else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_sources(record, used_source_ids=used,
                           as_of=args.as_of,
                           stale_days=args.stale_days)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "sources_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
