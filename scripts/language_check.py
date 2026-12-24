#!/usr/bin/env python3
"""Validate the all-language plan register for semantic contrast.

Local only. Distinct from neighbours: source/citation/evidence
checks carry a language field on their own artefacts; this tool
validates the per-case language plan itself -- the standing
all-language rule that country, user language and original
(source) language are three separate facts, never inferred from
one another. A case in Japan is not automatically Japanese, a
Chinese user reading English sources stays a Chinese answer, and
the query must run in the original terms, not only in a
translation, with the original evidence kept verbatim.

Rules: case ids are semantic-case-<n>, unique and strictly
increasing. country_code is ISO 3166 alpha-2 uppercase or the
explicit "global"/"unknown" (never a language code smuggled in).
user_language / original_language / answer_language are ISO 639
codes (2-3 lowercase letters, optional -REGION); answer_language
must equal user_language. original_language may be "unknown"
only with status language_gap and a named gap reason -- unknown
is an honest gap, never a guess. basis for each language fact is
declared / source_metadata / user_setting; basis "inferred_from_
country" or "inferred_from_user" is rejected outright (that is
the inference the rule forbids). When original != user language,
original_query_terms (real text, in the original language) are
required and translated_terms_only must be explicitly False;
when equal, translation fields must be absent/null. Evidence
excerpts, when present, keep original_excerpt verbatim and any
translated_excerpt is additional, never a replacement (original
missing while translation present is rejected). Mixed-language
sources declare mixed_languages list including the original.
Declared total / gap / translated counts and languages_hash
(canonical JSON of the entry list) must match derived values.
Absent/empty register is honest no_language_record, not proof
languages were handled. flips_true_number always False, true
number still 0/68, contrast 0/100, price null. Synthetic never
counts. Exit 0 valid, 1 invalid/no record/synthetic, 2 unreadable.
"""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ledger_check import ITEM

CASE_ID_RE = re.compile(r"^semantic-case-([1-9][0-9]*)$")
COUNTRY_RE = re.compile(r"^[A-Z]{2}$")
LANG_RE = re.compile(r"^[a-z]{2,3}(-[A-Z]{2})?$")
BASES = ("declared", "source_metadata", "user_setting")
FORBIDDEN_BASES = ("inferred_from_country", "inferred_from_user",
                   "guessed", "assumed")
STATUSES = ("planned", "language_gap")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def languages_hash(entries):
    raw = json.dumps(entries, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden field")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _real_text(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be non-empty text")
        return None
    if value.strip().lower() in PLACEHOLDERS:
        errors.append(f"{field} is a placeholder, not real text")
        return None
    return value.strip()


def _lang(value, field, errors, allow_unknown=False):
    if allow_unknown and value == "unknown":
        return value
    if not isinstance(value, str) or not LANG_RE.match(value):
        errors.append(f"{field} must be an ISO 639 code"
                      + (" or unknown" if allow_unknown else ""))
        return None
    return value


def _basis(value, field, errors):
    if value in FORBIDDEN_BASES:
        errors.append(f"{field}={value} forbidden: country, user "
                      "and original language are never inferred "
                      "from one another")
        return None
    if value not in BASES:
        errors.append(f"{field} must be one of {BASES}")
        return None
    return value


def check_languages(record):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    empty = {"verdict": "no_language_record", "entries": 0,
             "language_gaps": 0, "translated": 0, "errors": [],
             **base,
             "note": "无语言计划登记≠语言已处理；真数仍 0/68。"}
    if record is None:
        return dict(empty)
    if not isinstance(record, dict):
        return {"verdict": "invalid", "entries": 0,
                "language_gaps": 0, "translated": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "entries": 0,
                "language_gaps": 0, "translated": 0,
                "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("language plans never flip the true number")
    entries = record.get("entries")
    if entries is None or entries == []:
        if errors:
            return {"verdict": "invalid", "entries": 0,
                    "language_gaps": 0, "translated": 0,
                    "errors": errors, **base}
        return dict(empty)
    if not isinstance(entries, list):
        return {"verdict": "invalid", "entries": 0,
                "language_gaps": 0, "translated": 0,
                "errors": errors + ["entries must be a list"],
                **base}

    seen_ids = set()
    prev_num = 0
    gaps = translated = 0
    for i, entry in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(entry, dict):
            errors.append(f"{where} must be an object")
            continue
        cid = entry.get("case_id")
        m = CASE_ID_RE.match(cid) if isinstance(cid, str) else None
        if not m:
            errors.append(f"{where}.case_id must be "
                          "semantic-case-<n>")
            continue
        num = int(m.group(1))
        if cid in seen_ids:
            errors.append(f"{where}.case_id duplicates {cid}")
        seen_ids.add(cid)
        if num <= prev_num:
            errors.append(f"{where}.case_id not strictly "
                          "increasing (register is append-ordered)")
        prev_num = max(prev_num, num)

        country = entry.get("country_code")
        if country not in ("global", "unknown") and not (
                isinstance(country, str)
                and COUNTRY_RE.match(country)):
            errors.append(f"{where}.country_code must be ISO "
                          "3166 alpha-2 uppercase, global or "
                          "unknown (a language code is not a "
                          "country)")
        user_lang = _lang(entry.get("user_language"),
                          f"{where}.user_language", errors)
        orig_lang = _lang(entry.get("original_language"),
                          f"{where}.original_language", errors,
                          allow_unknown=True)
        answer_lang = _lang(entry.get("answer_language"),
                            f"{where}.answer_language", errors)
        if user_lang and answer_lang and answer_lang != user_lang:
            errors.append(f"{where}.answer_language must equal "
                          "user_language (answer in the user's "
                          "language)")
        _basis(entry.get("user_language_basis"),
               f"{where}.user_language_basis", errors)
        _basis(entry.get("original_language_basis"),
               f"{where}.original_language_basis", errors)

        status = entry.get("status", "planned")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{STATUSES}")
            continue
        if orig_lang == "unknown":
            gaps += 1
            if status != "language_gap":
                errors.append(f"{where} original_language unknown "
                              "must be status language_gap, not "
                              "planned over a guess")
            _real_text(entry.get("gap_reason"),
                       f"{where}.gap_reason", errors)
        elif status == "language_gap":
            errors.append(f"{where} language_gap but original_"
                          "language is known; plan it instead")
        elif entry.get("gap_reason") is not None:
            errors.append(f"{where} planned entry carries "
                          "gap_reason")

        needs_translation = bool(
            user_lang and orig_lang and orig_lang != "unknown"
            and orig_lang.split("-")[0] != user_lang.split("-")[0])
        if needs_translation:
            translated += 1
            _real_text(entry.get("original_query_terms"),
                       f"{where}.original_query_terms", errors)
            if entry.get("translated_terms_only") is not False:
                errors.append(f"{where}.translated_terms_only "
                              "must be explicitly false: query in "
                              "the original terms, translation is "
                              "an aid not a replacement")
        else:
            for field in ("original_query_terms",
                          "translated_terms_only"):
                if entry.get(field) is not None:
                    errors.append(f"{where}.{field} present but "
                                  "no translation is needed "
                                  "(same language or gap)")

        mixed = entry.get("mixed_languages")
        if mixed is not None:
            if not isinstance(mixed, list) or len(mixed) < 2:
                errors.append(f"{where}.mixed_languages must list "
                              "at least two languages")
            else:
                for lang in mixed:
                    _lang(lang, f"{where}.mixed_languages", errors)
                if len(mixed) != len(set(mixed)):
                    errors.append(f"{where}.mixed_languages "
                                  "repeats a language")
                if orig_lang not in (None, "unknown") and \
                        orig_lang not in mixed:
                    errors.append(f"{where}.mixed_languages must "
                                  "include the original language")

        if entry.get("translated_excerpt") is not None:
            _real_text(entry.get("translated_excerpt"),
                       f"{where}.translated_excerpt", errors)
            if entry.get("original_excerpt") is None:
                errors.append(f"{where} translated_excerpt without "
                              "original_excerpt: translation never "
                              "replaces the original evidence")
        if entry.get("original_excerpt") is not None:
            _real_text(entry.get("original_excerpt"),
                       f"{where}.original_excerpt", errors)

    for field, derived in (("declared_total", len(entries)),
                           ("declared_language_gaps", gaps),
                           ("declared_translated", translated)):
        claimed = record.get(field)
        if claimed is not None and (
                isinstance(claimed, bool) or claimed != derived):
            errors.append(f"{field} differs from the derived "
                          "count (hiding a gap breaks the count)")
    declared_hash = record.get("languages_hash")
    if declared_hash is not None and \
            declared_hash != languages_hash(entries):
        errors.append("languages_hash does not recompute from "
                      "the entry list (silent edit)")
    verdict = "invalid" if errors else "languages_valid"
    return {"verdict": verdict, "entries": len(entries),
            "language_gaps": gaps, "translated": translated,
            "errors": errors, **base,
            "note": "语言计划对版≠已采集≠已翻数；真数仍 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义全语言计划登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="languages JSON")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_language_record",
                          "note": "no language record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)},
                         ensure_ascii=False))
        return 2
    result = check_languages(record)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "languages_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
