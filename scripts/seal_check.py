#!/usr/bin/env python3
"""Validate a semantic A/B seal package manifest. Local only, no network.

Seal discipline (CANDIDATE-PLAN 2026-12-24 blind-scoring step 1 +
JUDGE-SELECTION-PREP role separation): both candidate routes are
de-identified as A/B, the seal key is stored separately and only its
hash is recorded (never its content or the A/B mapping), and the
evidence is the seal package file list + hashes + sealed_at/executor.
The seal holder must differ from collector and judge; the judge must
not be the sealing executor. BM25 never enters the A/B seal, and a
single side is never unblinded: exactly one A file and one B file,
same row count, distinct hashes.

Manifest shape:
  {sealed_at, sealed_by, seal_holder, collector, judge,
   seal_key_hash (64-char lowercase sha256 hex, hash only),
   files: [{name, route: "A"|"B", sha256, bytes, rows}],
   status?: "sealed", synthetic?: bool, price?: null}
With --base-dir, listed files are re-hashed on disk (streaming sha256,
content never interpreted) and bytes/sha256 must match the manifest;
paths must stay inside the base dir. This tool never creates a seal,
never reads a seal key, never unblinds, never scores, and never flips
the true number (0/68). Synthetic manifests never count as sealed.
Exit 0 = sealed_valid, 1 = invalid/not_sealed/synthetic, 2 = unreadable.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
ROUTES = ("A", "B")
FORBIDDEN_KEYS = {
    "seal_key", "seal_key_content", "mapping", "route_mapping",
    "a_is", "b_is", "ours_route", "contrast_route", "identity",
    "engine", "provider", "model", "vendor",
    "api_key", "apikey", "token", "secret", "password", "authorization",
}
LEAK_WORDS = ("ours", "contrast", "exa", "bm25", "nemotron")
REQUIRED = ("sealed_at", "sealed_by", "seal_holder", "collector",
            "judge", "seal_key_hash", "files")


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN_KEYS:
                errors.append(f"{where}.{k} forbidden in seal manifest "
                              "(hash only, no key/mapping/identity)")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _person(manifest, field, errors):
    v = manifest.get(field)
    if not isinstance(v, str) or not v.strip():
        errors.append(f"{field} must be a non-empty string")
        return None
    return v.strip()


def _verify_on_disk(files, base_dir, errors):
    base = Path(base_dir).resolve()
    for f in files:
        name = f.get("name") if isinstance(f, dict) else None
        if not isinstance(name, str) or not name.strip():
            continue
        target = (base / name).resolve()
        if base not in target.parents and target != base:
            errors.append(f"file {name!r} escapes base dir")
            continue
        if not target.is_file():
            errors.append(f"file {name!r} missing under base dir")
            continue
        h = hashlib.sha256()
        size = 0
        with target.open("rb") as fh:
            for chunk in iter(lambda: fh.read(65536), b""):
                h.update(chunk)
                size += len(chunk)
        if size != f.get("bytes"):
            errors.append(f"file {name!r} bytes {size} != manifest {f.get('bytes')!r}")
        if h.hexdigest() != f.get("sha256"):
            errors.append(f"file {name!r} sha256 mismatch vs manifest")


def validate(manifest, expected_rows=None, base_dir=None):
    errors = []
    if not isinstance(manifest, dict):
        return {"verdict": "invalid", "errors": ["manifest must be an object"],
                "routes": [], "rows": None}
    _forbidden(manifest, "manifest", errors)
    if manifest.get("price") is not None:
        errors.append("price must be null")
    if manifest.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": errors,
                "routes": [], "rows": None,
                "note": "synthetic seal never counts; true number unchanged"}
    status = manifest.get("status", "sealed")
    if status != "sealed":
        return {"verdict": "not_sealed",
                "errors": errors + [f"status {status!r} != 'sealed'"],
                "routes": [], "rows": None,
                "note": "not sealed != blind-ready; true number unchanged"}
    for field in ("opened_at", "unblinded_at"):
        if manifest.get(field) is not None:
            errors.append(f"{field} set before scoring done: premature unblind")
    for field in REQUIRED:
        if field not in manifest:
            errors.append(f"missing required field {field}")
    ts = manifest.get("sealed_at")
    try:
        parsed = datetime.datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            errors.append("sealed_at must carry a timezone")
    except (ValueError, TypeError):
        errors.append(f"sealed_at {ts!r} is not ISO datetime")
    sealed_by = _person(manifest, "sealed_by", errors)
    holder = _person(manifest, "seal_holder", errors)
    collector = _person(manifest, "collector", errors)
    judge = _person(manifest, "judge", errors)
    if holder and collector and holder == collector:
        errors.append("seal_holder must differ from collector")
    if holder and judge and holder == judge:
        errors.append("seal_holder must differ from judge")
    if sealed_by and judge and sealed_by == judge:
        errors.append("sealed_by must differ from judge (judge stays blind)")
    if collector and judge and collector == judge:
        errors.append("collector must differ from judge")
    key_hash = manifest.get("seal_key_hash")
    if not isinstance(key_hash, str) or not HASH_RE.match(key_hash):
        errors.append("seal_key_hash must be 64-char lowercase sha256 hex (hash only)")
    files = manifest.get("files")
    routes, rows_seen, names, hashes = [], [], [], []
    if not isinstance(files, list) or not files:
        errors.append("files must be a non-empty list (one A + one B)")
        files = []
    for i, f in enumerate(files):
        where = f"files[{i}]"
        if not isinstance(f, dict):
            errors.append(f"{where} must be an object")
            continue
        name = f.get("name")
        if not isinstance(name, str) or not name.strip():
            errors.append(f"{where}.name must be a non-empty string")
        else:
            names.append(name)
            low = name.lower()
            leaked = [w for w in LEAK_WORDS if w in low]
            if leaked:
                errors.append(f"{where}.name {name!r} leaks route identity {leaked}")
        route = f.get("route")
        if route not in ROUTES:
            errors.append(f"{where}.route {route!r} must be A or B "
                          "(no ours/contrast/BM25 in the seal)")
        else:
            routes.append(route)
        h = f.get("sha256")
        if not isinstance(h, str) or not HASH_RE.match(h):
            errors.append(f"{where}.sha256 must be 64-char lowercase sha256 hex")
        else:
            hashes.append(h)
        size = f.get("bytes")
        if not isinstance(size, int) or isinstance(size, bool) or size <= 0:
            errors.append(f"{where}.bytes must be a positive int")
        rows = f.get("rows")
        if not isinstance(rows, int) or isinstance(rows, bool) or rows <= 0:
            errors.append(f"{where}.rows must be a positive int")
        else:
            rows_seen.append(rows)
    if sorted(routes) != ["A", "B"]:
        errors.append(f"seal must hold exactly one A and one B file, got {sorted(routes)}")
    if len(set(names)) != len(names):
        errors.append("duplicate file names in seal package")
    if len(set(hashes)) != len(hashes):
        errors.append("A and B files share a sha256: same content both sides")
    if isinstance(key_hash, str) and key_hash in hashes:
        errors.append("seal_key_hash must differ from candidate file hashes")
    rows = None
    if len(rows_seen) == 2:
        if rows_seen[0] != rows_seen[1]:
            errors.append(f"A/B row counts differ {rows_seen}: seal both sides same questions")
        else:
            rows = rows_seen[0]
            if expected_rows is not None and rows != expected_rows:
                errors.append(f"rows {rows} != expected {expected_rows}")
    if base_dir is not None and files:
        _verify_on_disk(files, base_dir, errors)
    verdict = "invalid" if errors else "sealed_valid"
    return {"verdict": verdict, "errors": errors, "routes": sorted(routes),
            "rows": rows, "files": len(files),
            "note": "sealed_valid != scored != unblinded != pass; true number unchanged"}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("manifest")
    ap.add_argument("--expected-rows", type=int,
                    help="expected questions per side (e.g. 100, or 68 for expansion)")
    ap.add_argument("--base-dir",
                    help="re-hash listed files under this dir and compare")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)
    try:
        manifest = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(f"UNREADABLE {exc}", file=sys.stderr)
        return 2
    report = validate(manifest, expected_rows=args.expected_rows,
                      base_dir=args.base_dir)
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"{report['verdict'].upper()} routes={report['routes']} "
              f"rows={report['rows']} errors={len(report['errors'])}")
        for e in report["errors"]:
            print(f"  ERROR {e}")
    return 0 if report["verdict"] == "sealed_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
