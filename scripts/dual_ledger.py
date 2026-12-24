#!/usr/bin/env python3
"""Token x artifact dual-ledger checker (CI line, local only).

Calibre (chair ruling 2026-12-24): first-class = in-repo code/test/
screenshot/source/prod-readback on a production path. Anything whose
paths all sit under docs/evidence/ is never first-class, whatever its
kind; a mixed commit with one production path still counts. Letters,
heartbeats, receipts, dispatch, relay, governance and local-only work
never count, however many pieces. Token delta is recorded, never judged
(missing stays null, never invented).

Input: JSON list / {"items": [...]} / JSON-lines. Each item:
  seat: commander|liudi (aliases chair/deep/vice + Chinese labels)
  kind: optional; inferred from paths when absent
  paths/path, in_repo, commit/sha, timestamp/time (ISO-8601), title,
  token_delta (number or null)
Window filter is half-open [start, end): an item exactly at end belongs
to the next window; items without a timestamp are kept only when no
window is given, otherwise counted as rejected (no guessing).
Duplicate commit+seat rows count once.

Exit: 0 PASS (both seats >=1 first-class), 1 one seat idle,
2 double idle, 3 bad input. Read-only: no network, no writes.
"""
import argparse
import json
import re
import sys
from datetime import datetime, timezone

FIRST_KINDS = {"code", "test", "screenshot", "source", "prod_readback"}
NON_FIRST_KINDS = {"letter", "heartbeat", "receipt", "dispatch",
                   "relay", "summary", "governance", "local", "oral",
                   "anchor", "evidence"}
SEATS = {"commander": "commander", "chair": "commander", "deep": "commander",
         "指挥官": "commander", "主席": "commander",
         "liudi": "liudi", "vice": "liudi", "六弟": "liudi",
         "副指挥官": "liudi"}
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential"}
TEST_RE = re.compile(r"(^|/)(test_|.*\.test\.|.*_test\.|tests?/)")
CODE_EXT = (".py", ".js", ".ts", ".tsx", ".css", ".html", ".yml",
            ".yaml", ".sh", ".mjs", ".cjs")
IMG_EXT = (".png", ".jpg", ".jpeg", ".webp", ".gif")


def _paths(item):
    raw = item.get("paths", item.get("path", []))
    if isinstance(raw, str):
        raw = [raw]
    if not isinstance(raw, list):
        return []
    return [str(p).replace("\\", "/").lstrip("./") for p in raw if p]


def infer_kind(paths):
    """Path-based kind when the row does not declare one."""
    if not paths:
        return ""
    if all(p.startswith("mesh/") for p in paths):
        return "letter"
    if all(p.startswith("docs/evidence/") for p in paths):
        return "governance"
    prod = [p for p in paths if not p.startswith("docs/evidence/")]
    if prod and all(TEST_RE.search(p) for p in prod):
        return "test"
    if any(p.lower().endswith(IMG_EXT) for p in prod):
        return "screenshot"
    if any(p.lower().endswith(CODE_EXT) for p in prod):
        return "code"
    return ""


def parse_time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    text = value.strip().replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(text)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def classify(item):
    """Return (seat, is_first, reason)."""
    if not isinstance(item, dict):
        return None, False, "not_an_object"
    if CREDENTIAL_FIELDS & set(item):
        return None, False, "credential_field_rejected"
    seat = SEATS.get(str(item.get("seat", "")).strip().lower())
    if seat is None:
        return None, False, "unknown_seat"
    paths = _paths(item)
    if paths and all(p.startswith("docs/evidence/") for p in paths):
        return seat, False, "evidence_dir_not_first"
    kind = str(item.get("kind", "")).strip().lower() or infer_kind(paths)
    if kind in NON_FIRST_KINDS:
        return seat, False, "non_first_kind:" + kind
    if kind not in FIRST_KINDS:
        return seat, False, "unknown_kind:" + (kind or "empty")
    if not (item.get("in_repo") or item.get("commit") or item.get("sha")):
        return seat, False, "local_not_in_repo:" + kind
    return seat, True, "first_class:" + kind


def check(items, start=None, end=None):
    seats = {s: {"first_class": 0, "non_first": 0, "token_delta": None}
             for s in ("commander", "liudi")}
    details, rejected, seen = [], 0, set()
    for item in items:
        if isinstance(item, dict):
            key = (str(item.get("seat", "")).lower(),
                   item.get("commit") or item.get("sha"))
            if key[1] and key in seen:
                details.append({"seat": None, "first_class": False,
                                "reason": "duplicate_commit",
                                "title": item.get("title", "")})
                rejected += 1
                continue
            if key[1]:
                seen.add(key)
            if start or end:
                when = parse_time(item.get("timestamp", item.get("time")))
                if when is None:
                    details.append({"seat": None, "first_class": False,
                                    "reason": "no_timestamp_in_window",
                                    "title": item.get("title", "")})
                    rejected += 1
                    continue
                if (start and when < start) or (end and when >= end):
                    details.append({"seat": None, "first_class": False,
                                    "reason": "outside_window",
                                    "title": item.get("title", "")})
                    rejected += 1
                    continue
        seat, first, reason = classify(item)
        title = item.get("title", "") if isinstance(item, dict) else ""
        details.append({"seat": seat, "first_class": first,
                        "reason": reason, "title": title})
        if seat is None:
            rejected += 1
            continue
        seats[seat]["first_class" if first else "non_first"] += 1
        td = item.get("token_delta")
        if isinstance(td, (int, float)) and not isinstance(td, bool):
            cur = seats[seat]["token_delta"]
            seats[seat]["token_delta"] = td if cur is None else cur + td
    idle = [s for s in seats if seats[s]["first_class"] == 0]
    verdict = ("DOUBLE_IDLE" if len(idle) == 2
               else "IDLE:" + idle[0] if idle else "PASS")
    return {"verdict": verdict, "seats": seats, "idle_seats": idle,
            "rejected": rejected, "total_items": len(items),
            "details": details, "auto_execute": False, "price": None}


def load_items(text):
    text = text.strip()
    if not text:
        return []
    try:
        data = json.loads(text)
    except ValueError:
        return [json.loads(line) for line in text.splitlines() if line.strip()]
    if isinstance(data, dict):
        for key in ("items", "commits", "deliveries"):
            if isinstance(data.get(key), list):
                return data[key]
        return [data]
    if isinstance(data, list):
        return data
    raise ValueError("input must be object, list, or JSON lines")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--file", help="input JSON/JSONL file (default stdin)")
    ap.add_argument("--window-start", help="ISO-8601, inclusive")
    ap.add_argument("--window-end", help="ISO-8601, exclusive")
    args = ap.parse_args(argv)
    start = parse_time(args.window_start) if args.window_start else None
    end = parse_time(args.window_end) if args.window_end else None
    if (args.window_start and start is None) or (args.window_end and end is None):
        print(json.dumps({"verdict": "BAD_INPUT", "error": "bad window time",
                          "auto_execute": False}))
        return 3
    try:
        text = (open(args.file, encoding="utf-8").read()
                if args.file else sys.stdin.read())
        items = load_items(text)
    except Exception as exc:
        print(json.dumps({"verdict": "BAD_INPUT", "error": str(exc),
                          "auto_execute": False}, ensure_ascii=False))
        return 3
    result = check(items, start, end)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return {"PASS": 0, "DOUBLE_IDLE": 2}.get(result["verdict"], 1)


if __name__ == "__main__":
    sys.exit(main())
