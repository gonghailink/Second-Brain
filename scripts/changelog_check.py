#!/usr/bin/env python3
"""Validate the semantic changelog. Local only.

Distinct from neighbours: releases_check validates the release
registry (who cut/published/yanked which artifact), versions_check
pins component versions for one run, history_check the observation
chain. This tool validates the changelog itself for
semantic_contrast100: what changed in each version, written so a
reader can tell a breaking change from a fix and nobody quietly
rewrites what a shipped version contained.

Rules: sections are newest-first. At most one "unreleased"
section, it must be first, carries no date, and may not be empty
(an empty unreleased heading is decoration). Released sections
carry strict semver (no v prefix, no leading zeros), versions
strictly decrease down the list, dates are real calendar dates
not after as_of and never increase going down. Every section has
at least one entry; entry category is one of
added/changed/deprecated/removed/fixed/security, text is real
(non-placeholder), and normalised entry text may not repeat
inside one section (padding). A breaking entry is only allowed
under changed/removed, must carry a real migration note, and
must match the version bump: for major>=1 a breaking change
requires a major bump over the next older section, for 0.x it
requires a minor bump. Conversely a major bump (or 0.x minor
bump over a previous 0.x) with no breaking entry is invalid --
the bump must be explained. A security entry must carry a real
reference (advisory/incident id), never a bare claim. Each
released section names edited_by and reviewed_by from OWNERS
with reviewer != editor (no self-reviewing your own changelog).
Derived latest_version is the first released section; a claimed
latest_version must equal it verbatim and "unreleased" is never
latest. Declared section/entry/breaking counts must match
derived counts; changelog_hash must recompute from canonical
JSON (no silent edits to shipped history). Absent/empty
changelog is honest no_changelog_record, which is not evidence
nothing changed. This tool never writes a changelog and never
flips the number: flips_true_number is always False, true
number still 0/68, contrast 0/100, price=null. Synthetic never
counts. Exit 0 = changelog valid, 1 = invalid/
no_changelog_record/synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from blocker_check import OWNERS
from ledger_check import ITEM

SEMVER_RE = re.compile(
    r"^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$")
DATE_RE = re.compile(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$")
CATEGORIES = ("added", "changed", "deprecated", "removed",
              "fixed", "security")
BREAKING_CATEGORIES = ("changed", "removed")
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


def _real(value):
    return isinstance(value, str) and bool(value.strip()) \
        and value.strip().lower() not in PLACEHOLDERS


def _semver(value):
    if not isinstance(value, str):
        return None
    m = SEMVER_RE.match(value.strip())
    if not m:
        return None
    return tuple(int(g) for g in m.groups())


def _date(value):
    if not isinstance(value, str) or not DATE_RE.match(value):
        return None
    try:
        return datetime.date.fromisoformat(value)
    except ValueError:
        return None


def changelog_hash(sections):
    canonical = json.dumps(sections, ensure_ascii=False,
                           sort_keys=True,
                           separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _bump_is_breaking(newer, older):
    """True if newer over older is a breaking-class bump."""
    if newer[0] != older[0]:
        return newer[0] > older[0]
    if newer[0] == 0 and newer[1] != older[1]:
        return newer[1] > older[1]
    return False


def check_changelog(record, as_of=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}

    def empty(verdict, note=None):
        out = {"verdict": verdict, "sections": 0, "entries": 0,
               "breaking": 0, "latest_version": None,
               "errors": errors, **base}
        if note:
            out["note"] = note
        return out

    if record is None:
        return empty("no_changelog_record",
                     "无变更日志≠没变更过；真数仍 0/68。")
    if not isinstance(record, dict):
        errors.append("record must be an object")
        return empty("invalid")
    if record.get("synthetic") is True:
        return empty("synthetic_not_counted")
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("changelog must not claim "
                      "flips_true_number")
    sections = record.get("sections")
    if sections is None or sections == []:
        if errors:
            return empty("invalid")
        return empty("no_changelog_record",
                     "变更日志为空≠没变更过；真数仍 0/68。")
    if not isinstance(sections, list) \
            or not all(isinstance(s, dict) for s in sections):
        errors.append("sections must be a list of objects")
        return empty("invalid")
    as_of_date = None
    if as_of is not None:
        as_of_date = _date(as_of)
        if as_of_date is None:
            errors.append("as_of must be a YYYY-MM-DD date")

    total_entries = 0
    total_breaking = 0
    released = []  # (version_tuple, version_str, date, breaking)
    seen_versions = set()
    for idx, sec in enumerate(sections):
        where = f"sections[{idx}]"
        version_raw = sec.get("version")
        is_unreleased = version_raw == "unreleased"
        version = None if is_unreleased else _semver(version_raw)
        if is_unreleased:
            if idx != 0:
                errors.append(f"{where} unreleased section must "
                              "be first (newest-first order)")
            if sec.get("date") is not None:
                errors.append(f"{where} unreleased section "
                              "carries a date (not released yet)")
        elif version is None:
            errors.append(f"{where}.version must be strict "
                          "semver X.Y.Z or 'unreleased'")
        elif version_raw in seen_versions:
            errors.append(f"{where}.version duplicates an "
                          "earlier section")
        else:
            seen_versions.add(version_raw)
        if sec.get("synthetic") is True:
            errors.append(f"{where} is synthetic; never counts")

        entries = sec.get("entries")
        if not isinstance(entries, list) or not entries \
                or not all(isinstance(e, dict) for e in entries):
            errors.append(f"{where}.entries must be a non-empty "
                          "list of objects (an empty section is "
                          "decoration, not a changelog)")
            entries = entries if isinstance(entries, list) else []
        seen_text = set()
        sec_breaking = 0
        for j, entry in enumerate(entries):
            ewhere = f"{where}.entries[{j}]"
            total_entries += 1
            category = entry.get("category")
            if category not in CATEGORIES:
                errors.append(f"{ewhere}.category must be one "
                              "of " + "/".join(CATEGORIES))
            text = entry.get("text")
            if not _real(text):
                errors.append(f"{ewhere}.text must be a real "
                              "non-placeholder string")
            else:
                norm = " ".join(text.strip().lower().split())
                if norm in seen_text:
                    errors.append(f"{ewhere}.text repeats an "
                                  "entry in the same section "
                                  "(padding)")
                seen_text.add(norm)
            breaking = entry.get("breaking", False)
            if not isinstance(breaking, bool):
                errors.append(f"{ewhere}.breaking must be bool")
                breaking = False
            if breaking:
                sec_breaking += 1
                total_breaking += 1
                if category not in BREAKING_CATEGORIES:
                    errors.append(
                        f"{ewhere} breaking entry under "
                        f"{category!r}; breaking is only "
                        "changed/removed")
                if not _real(entry.get("migration")):
                    errors.append(f"{ewhere} breaking entry "
                                  "needs a real migration note")
            elif entry.get("migration") is not None:
                errors.append(f"{ewhere} non-breaking entry "
                              "carries a migration note")
            if category == "security" \
                    and not _real(entry.get("reference")):
                errors.append(f"{ewhere} security entry needs "
                              "a real reference (advisory/"
                              "incident id), never a bare claim")
        if is_unreleased or version is None:
            continue
        date = _date(sec.get("date"))
        if date is None:
            errors.append(f"{where}.date must be a real "
                          "YYYY-MM-DD date")
        elif as_of_date and date > as_of_date:
            errors.append(f"{where}.date is after as_of "
                          "(future changelog)")
        for field in ("edited_by", "reviewed_by"):
            if sec.get(field) not in OWNERS:
                errors.append(f"{where}.{field} must be one of "
                              + "/".join(OWNERS))
        if sec.get("edited_by") is not None \
                and sec.get("edited_by") == sec.get("reviewed_by"):
            errors.append(f"{where}.reviewed_by equals "
                          "edited_by (no self-reviewing your "
                          "own changelog)")
        released.append((version, version_raw, date, sec_breaking,
                         where))

    for i in range(len(released) - 1):
        newer, older = released[i], released[i + 1]
        if newer[0] <= older[0]:
            errors.append(
                f"{newer[4]}.version {newer[1]} is not greater "
                f"than the section below it {older[1]} "
                "(newest-first, strictly decreasing)")
            continue
        if newer[2] and older[2] and newer[2] < older[2]:
            errors.append(f"{newer[4]}.date is before the "
                          "older section below it (dates never "
                          "increase going down)")
        bump_breaking = _bump_is_breaking(newer[0], older[0])
        if bump_breaking and newer[3] == 0:
            errors.append(
                f"{newer[4]} is a breaking-class bump over "
                f"{older[1]} but has no breaking entry "
                "(the bump must be explained)")
        if not bump_breaking and newer[3] > 0:
            errors.append(
                f"{newer[4]} carries breaking entries but "
                f"{newer[1]} over {older[1]} is not a "
                "breaking-class bump (breaking change must "
                "bump major, or minor while 0.x)")

    latest_version = released[0][1] if released else None
    claimed = record.get("latest_version")
    if claimed is not None and claimed != latest_version:
        errors.append(
            f"latest_version claims {claimed!r} but derived "
            f"latest released is {latest_version!r} "
            "(unreleased is never latest)")
    for field, derived in (
            ("declared_sections", len(sections)),
            ("declared_entries", total_entries),
            ("declared_breaking", total_breaking)):
        if record.get(field) is not None \
                and record.get(field) != derived:
            errors.append(f"{field} differs from the derived "
                          "count (hiding a section/entry "
                          "breaks the count)")
    declared_hash = record.get("changelog_hash")
    if declared_hash is not None \
            and declared_hash != changelog_hash(sections):
        errors.append("changelog_hash does not recompute from "
                      "the section list (silent edit to shipped "
                      "history)")
    verdict = "invalid" if errors else "changelog_valid"
    return {"verdict": verdict, "sections": len(sections),
            "entries": total_entries, "breaking": total_breaking,
            "latest_version": latest_version,
            "errors": errors, **base,
            "note": "变更日志校验有效≠已发布≠已翻数；"
                    "真数仍报 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义变更日志校验（只本地）")
    ap.add_argument("record", nargs="?", help="changelog JSON")
    ap.add_argument("--as-of", dest="as_of",
                    help="YYYY-MM-DD for future checks")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_changelog_record",
                          "note": "no changelog record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_changelog(record, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "changelog_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
