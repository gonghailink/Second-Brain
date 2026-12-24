#!/usr/bin/env python3
"""Validate the semantic contrast-100 case pack register. Local only.

Distinct from neighbours: registry_check validates registry68,
candidate_check validates collected candidate rows, contrast_check
validates the contrast side, mismatch_check tracks mismatch
cases after they surface. This tool validates the case pack
itself -- the frozen definition of the 100 contrast cases
before any collection: every case has a unique id and qid, a
category, an original language, an expectation (answer or
refusal), a unique query hash, a legitimate source door, an
author and an independent reviewer. An answer case must carry
a gold hash; a refusal case (gold=NONE) must carry none, so a
refusal can never quietly grow a gold answer. The pack is
frozen by the chair personally, pack_hash recomputes over the
canonical JSON so editing a case after freezing breaks the
hash, and declared total/answer/refusal/category/language
counts match the derived counts verbatim. Fewer than 100
otherwise-valid cases is honest case_pack_incomplete, never
rounded up to a full pack; more than 100 is invalid. Optional
registry cross-check: every case qid must exist in registry68.
Absent pack is honest no_case_pack, which is not evidence the
cases exist. This tool never collects, never scores and never
flips the number: flips_true_number is always False, true
number still 0/68, contrast 0/100. Synthetic never counts.
Exit 0 = case pack valid (exactly 100), 1 = invalid/
incomplete/no_case_pack/synthetic, 2 = unreadable.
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
CASE_ID_RE = re.compile(r"^semantic-case-([1-9][0-9]*)$")
QID_RE = re.compile(r"^Q[0-9]{2,3}$")
LANG_RE = re.compile(r"^[a-z]{2}$")
PACK_ID = "semantic-case-pack-1"
TOTAL = 100
CATEGORIES = {"factual", "identity", "temporal", "numeric",
              "comparative", "procedural"}
EXPECTATIONS = {"answer", "refusal"}
DIFFICULTIES = {"easy", "medium", "hard"}
DOORS = {"official_api", "official_mcp", "rss", "sitemap",
         "open_data", "archive", "authorized_browser"}
CHAIR = "deeprhys-chair"
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "contents", "plaintext", "gold_answer"}
TOP_FIELDS = {"pack_id", "item", "frozen_by", "frozen_at",
              "declared_total", "declared_answer",
              "declared_refusal", "declared_by_category",
              "declared_by_language", "pack_hash", "price",
              "synthetic", "cases"}
CASE_FIELDS = {"case_id", "qid", "category", "language_original",
               "expectation", "query_hash", "gold_hash",
               "source_door", "difficulty", "authored_by",
               "reviewed_by"}


def pack_digest(record):
    body = {k: v for k, v in record.items() if k != "pack_hash"}
    raw = json.dumps(body, sort_keys=True, separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (hash only, "
                              "no key content/credentials/gold text)")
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


def _count_map(value, field, errors):
    if not isinstance(value, dict) or not value:
        errors.append(f"{field} must be a non-empty object")
        return None
    for k, v in value.items():
        if not isinstance(v, int) or isinstance(v, bool) or v <= 0:
            errors.append(f"{field}.{k} must be a positive int")
            return None
    return value


def check_case(record, registry=None, as_of=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_case_pack", "errors": [], **base,
                "note": "无题例包登记≠题例已备；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted",
                "errors": [], **base}
    _forbidden(record, "record", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields {sorted(unknown)}")
    if record.get("pack_id") != PACK_ID:
        errors.append(f"pack_id must be {PACK_ID}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if record.get("frozen_by") != CHAIR:
        errors.append("frozen_by must be deeprhys-chair personally")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number"):
        errors.append("pack must not claim flips_true_number")
    frozen_at = _ts(record.get("frozen_at"), "frozen_at", errors)
    if as_of is not None:
        ao = _ts(as_of, "as_of", errors) \
            if isinstance(as_of, str) else as_of
        if ao is not None and frozen_at is not None \
                and frozen_at > ao:
            errors.append("frozen_at is after as_of (future pack)")
    cases = record.get("cases")
    if not isinstance(cases, list):
        errors.append("cases must be a list")
        cases = []
    if len(cases) > TOTAL:
        errors.append(f"cases {len(cases)} exceeds {TOTAL}")

    ids, qids, query_hashes = [], set(), set()
    by_category, by_language = {}, {}
    n_answer = n_refusal = 0
    for i, case in enumerate(cases):
        where = f"cases[{i}]"
        if not isinstance(case, dict):
            errors.append(f"{where} must be an object")
            continue
        extra = set(case) - CASE_FIELDS
        if extra:
            errors.append(f"{where} unknown fields {sorted(extra)}")
        m = CASE_ID_RE.match(str(case.get("case_id", "")))
        if not m:
            errors.append(f"{where}.case_id must be semantic-case-<n>")
        else:
            ids.append(int(m.group(1)))
        qid = case.get("qid")
        if not isinstance(qid, str) or not QID_RE.match(qid):
            errors.append(f"{where}.qid must be Q<nn>")
        elif qid in qids:
            errors.append(f"{where}.qid {qid} duplicated")
        else:
            qids.add(qid)
        cat = case.get("category")
        if cat not in CATEGORIES:
            errors.append(f"{where}.category not in {sorted(CATEGORIES)}")
        else:
            by_category[cat] = by_category.get(cat, 0) + 1
        lang = case.get("language_original")
        if not isinstance(lang, str) or not LANG_RE.match(lang):
            errors.append(f"{where}.language_original must be "
                          "2-letter code (original language, "
                          "never inferred from user/country)")
        else:
            by_language[lang] = by_language.get(lang, 0) + 1
        exp = case.get("expectation")
        if exp not in EXPECTATIONS:
            errors.append(f"{where}.expectation must be "
                          "answer or refusal")
        elif exp == "answer":
            n_answer += 1
            _hash(case.get("gold_hash"), f"{where}.gold_hash", errors)
        else:
            n_refusal += 1
            if case.get("gold_hash") is not None:
                errors.append(f"{where} refusal case (gold=NONE) "
                              "must carry no gold_hash")
        qh = _hash(case.get("query_hash"),
                   f"{where}.query_hash", errors)
        if qh is not None:
            if qh in query_hashes:
                errors.append(f"{where}.query_hash duplicated "
                              "(same query twice is not two cases)")
            query_hashes.add(qh)
        if case.get("source_door") not in DOORS:
            errors.append(f"{where}.source_door must be a "
                          f"legitimate door {sorted(DOORS)}")
        if case.get("difficulty") not in DIFFICULTIES:
            errors.append(f"{where}.difficulty not in "
                          f"{sorted(DIFFICULTIES)}")
        author, reviewer = case.get("authored_by"), \
            case.get("reviewed_by")
        if author not in SEATS:
            errors.append(f"{where}.authored_by must be a known seat")
        if reviewer not in SEATS:
            errors.append(f"{where}.reviewed_by must be a known seat")
        if author is not None and author == reviewer:
            errors.append(f"{where} reviewer must differ from "
                          "author (self-review is not review)")

    if ids != list(range(1, len(ids) + 1)):
        errors.append("case ids must be contiguous from 1 "
                      f"(got {sorted(ids)[:5]}...)")
    for field, derived in (("declared_total", len(cases)),
                           ("declared_answer", n_answer),
                           ("declared_refusal", n_refusal)):
        if record.get(field) != derived:
            errors.append(f"{field} {record.get(field)!r} != "
                          f"derived {derived}")
    for field, derived in (("declared_by_category", by_category),
                           ("declared_by_language", by_language)):
        declared = _count_map(record.get(field), field, errors) \
            if cases else record.get(field)
        if cases and declared is not None and declared != derived:
            errors.append(f"{field} {declared} != derived {derived}")
    if cases and n_refusal == 0:
        errors.append("pack must include refusal cases "
                      "(gold=NONE side is part of the contrast)")
    if cases and n_answer == 0:
        errors.append("pack must include answer cases")
    ph = _hash(record.get("pack_hash"), "pack_hash", errors)
    if ph is not None and ph != pack_digest(record):
        errors.append("pack_hash does not recompute "
                      "(pack edited after freezing)")

    if registry is not None:
        questions = registry.get("questions") \
            if isinstance(registry, dict) else None
        if not isinstance(questions, list):
            errors.append("registry.questions must be a list")
        else:
            known = {q.get("id") for q in questions
                     if isinstance(q, dict)}
            stray = sorted(qids - known)
            if stray:
                errors.append(f"case qids not in registry68: {stray}")

    derived = {"total": len(cases), "answer": n_answer,
               "refusal": n_refusal, "by_category": by_category,
               "by_language": by_language}
    if errors:
        return {"verdict": "invalid", "errors": errors,
                **derived, **base}
    if len(cases) < TOTAL:
        return {"verdict": "case_pack_incomplete", "errors": [],
                "missing": TOTAL - len(cases), **derived, **base,
                "note": "题例未满100不冒充整包；真数仍 0/68。"}
    return {"verdict": "case_pack_valid", "errors": [],
            **derived, **base,
            "note": "题例包冻结有效≠已采集≠已评分；真数仍 0/68。"}


def _load(path):
    if path is None:
        return None
    p = Path(path)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("path", nargs="?", help="case pack JSON")
    ap.add_argument("--registry", help="registry68 JSON")
    ap.add_argument("--as-of", help="ISO timestamp")
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        registry = _load(args.registry) if args.registry else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_case(record, registry=registry,
                        as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "case_pack_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
