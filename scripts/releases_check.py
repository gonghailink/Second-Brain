#!/usr/bin/env python3
"""Validate the semantic release registry. Local only.

Distinct from neighbours: pack_check/bundle_check validate one
evidence pack/bundle handed over once, snapshot_check one quoted
true-number snapshot, history_check the observation chain. This
tool validates the release registry itself for
semantic_contrast100: every versioned release of the semantic
corpus/engine configuration ever cut, in order, so a version
once published is never quietly re-cut, re-labelled or dropped,
and "current release" is derived, never merely claimed.

Rules: release ids semantic-release-<n> unique; versions are
strict semver (no leading zeros, no v prefix) and strictly
increasing in registry order -- a later entry may not carry an
older or equal version (no back-dating a re-cut). Status is
draft/published/yanked. A draft carries no published_at and no
artifact_hash (not yet cut, never quoted as released). A
published release needs published_at (timezone-carrying, not
after as_of), a 64-hex artifact_hash unique across releases
(one artifact may not pose as two versions), real release
notes, and released_by != verified_by (no self-verifying your
own release); published_at strictly increases with version.
A yanked release was once published (same fields required)
plus yanked_at after published_at and a real yank_reason --
yanking hides nothing, the entry stays. Derived current =
highest published (not yanked) version, or None; a claimed
current_version must equal the derived one verbatim, and
claiming a current release while every release is draft/yanked
is invalid. Declared counts must match derived counts;
releases_hash must recompute from canonical JSON (no silent
edits). Absent/empty registry is honest no_releases_record,
which is not evidence nothing was released. This tool never
cuts, publishes or yanks a release and never flips the
number: flips_true_number is always False, true number still
0/68, contrast 0/100, price=null. Synthetic never counts.
Exit 0 = registry valid, 1 = invalid/no_releases_record/
synthetic, 2 = unreadable input.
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

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
RELEASE_ID_RE = re.compile(r"^semantic-release-[1-9][0-9]*$")
SEMVER_RE = re.compile(
    r"^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$")
STATUSES = ("draft", "published", "yanked")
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


def releases_hash(releases):
    canonical = json.dumps(releases, ensure_ascii=False,
                           sort_keys=True,
                           separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def check_releases(record, as_of=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}

    def empty(verdict, note=None):
        out = {"verdict": verdict, "releases": 0, "published": 0,
               "current_version": None, "errors": errors, **base}
        if note:
            out["note"] = note
        return out

    if record is None:
        return empty("no_releases_record",
                     "无发布登记≠没发布过；真数仍 0/68。")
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
        errors.append("release registry must not claim "
                      "flips_true_number")
    releases = record.get("releases")
    if releases is None or releases == []:
        if errors:
            return empty("invalid")
        return empty("no_releases_record",
                     "发布登记为空≠没发布过；真数仍 0/68。")
    if not isinstance(releases, list) \
            or not all(isinstance(r, dict) for r in releases):
        errors.append("releases must be a list of objects")
        return empty("invalid")
    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of, "as_of", errors)
    seen_ids, seen_hashes = set(), set()
    prev_version, prev_published = None, None
    for idx, rel in enumerate(releases):
        where = f"releases[{idx}]"
        rid = rel.get("release_id")
        if not isinstance(rid, str) \
                or not RELEASE_ID_RE.match(rid):
            errors.append(f"{where}.release_id must be "
                          "semantic-release-<n>")
        elif rid in seen_ids:
            errors.append(f"{where}.release_id duplicates an "
                          "earlier release")
        else:
            seen_ids.add(rid)
        version = _semver(rel.get("version"))
        if version is None:
            errors.append(f"{where}.version must be strict "
                          "semver X.Y.Z (no v prefix, no "
                          "leading zeros)")
        else:
            if prev_version is not None \
                    and version <= prev_version:
                errors.append(
                    f"{where}.version {rel.get('version')} is "
                    "not strictly greater than the previous "
                    "release (no re-cutting or back-dating a "
                    "version)")
            prev_version = version
        status = rel.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          + "/".join(STATUSES))
        if not _real(rel.get("notes")):
            errors.append(f"{where}.notes must be a real "
                          "non-placeholder string")
        for field in ("released_by", "verified_by"):
            if rel.get(field) not in OWNERS:
                errors.append(f"{where}.{field} must be one of "
                              + "/".join(OWNERS))
        if rel.get("released_by") is not None \
                and rel.get("released_by") == rel.get("verified_by"):
            errors.append(f"{where}.verified_by equals "
                          "released_by (no self-verifying your "
                          "own release)")
        if rel.get("synthetic") is True:
            errors.append(f"{where} is synthetic; never counts")
        if status == "draft":
            carried = [f for f in ("published_at",
                                   "artifact_hash",
                                   "yanked_at", "yank_reason")
                       if rel.get(f) is not None]
            if carried:
                errors.append(f"{where} is draft but carries "
                              + ",".join(carried)
                              + " (a draft is not released)")
            continue
        if status not in ("published", "yanked"):
            continue
        published = _ts(rel.get("published_at"),
                        f"{where}.published_at", errors)
        if published and as_of_dt and published > as_of_dt:
            errors.append(f"{where}.published_at is after "
                          "as_of (future release)")
        if published and prev_published \
                and published <= prev_published:
            errors.append(f"{where}.published_at must be "
                          "strictly after the previous "
                          "published release")
        if published:
            prev_published = published
        artifact = rel.get("artifact_hash")
        if not isinstance(artifact, str) \
                or not HASH_RE.match(artifact):
            errors.append(f"{where}.artifact_hash must be "
                          "64-char lowercase sha256 hex")
        elif artifact in seen_hashes:
            errors.append(f"{where}.artifact_hash duplicates "
                          "an earlier release (one artifact "
                          "may not pose as two versions)")
        else:
            seen_hashes.add(artifact)
        if status == "published":
            carried = [f for f in ("yanked_at", "yank_reason")
                       if rel.get(f) is not None]
            if carried:
                errors.append(f"{where} is published but "
                              "carries " + ",".join(carried))
        else:
            yanked = _ts(rel.get("yanked_at"),
                         f"{where}.yanked_at", errors)
            if published and yanked and yanked <= published:
                errors.append(f"{where}.yanked_at must be "
                              "strictly after published_at")
            if yanked and as_of_dt and yanked > as_of_dt:
                errors.append(f"{where}.yanked_at is after "
                              "as_of")
            if not _real(rel.get("yank_reason")):
                errors.append(f"{where}.yank_reason must be a "
                              "real non-placeholder string "
                              "(yanking hides nothing)")
    published_rels = [r for r in releases
                      if r.get("status") == "published"]
    yanked_rels = [r for r in releases
                   if r.get("status") == "yanked"]
    draft_rels = [r for r in releases
                  if r.get("status") == "draft"]
    current = None
    for rel in published_rels:
        v = _semver(rel.get("version"))
        if v and (current is None or v > current[0]):
            current = (v, rel.get("version"))
    current_version = current[1] if current else None
    claimed = record.get("current_version")
    if claimed is not None and claimed != current_version:
        errors.append(
            f"current_version claims {claimed!r} but derived "
            f"current is {current_version!r} (current is "
            "derived from published, never merely claimed; "
            "draft/yanked is never current)")
    for field, derived in (
            ("declared_total", len(releases)),
            ("declared_published", len(published_rels)),
            ("declared_yanked", len(yanked_rels)),
            ("declared_draft", len(draft_rels))):
        if record.get(field) is not None \
                and record.get(field) != derived:
            errors.append(f"{field} differs from the derived "
                          "count (declared counts must match "
                          "the registry verbatim; hiding a "
                          "release breaks the count)")
    declared_hash = record.get("releases_hash")
    if declared_hash is not None \
            and declared_hash != releases_hash(releases):
        errors.append("releases_hash does not recompute from "
                      "the release list (silent edit)")
    verdict = "invalid" if errors else "releases_valid"
    return {"verdict": verdict, "releases": len(releases),
            "published": len(published_rels),
            "yanked": len(yanked_rels),
            "draft": len(draft_rels),
            "current_version": current_version,
            "errors": errors, **base,
            "note": "发布登记校验有效≠已发布上线≠已翻数；"
                    "真数仍报 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义发布登记册校验（只本地）")
    ap.add_argument("record", nargs="?", help="releases JSON")
    ap.add_argument("--as-of", dest="as_of",
                    help="ISO timestamp for future checks")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_releases_record",
                          "note": "no releases record; "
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
    result = check_releases(record, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "releases_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
