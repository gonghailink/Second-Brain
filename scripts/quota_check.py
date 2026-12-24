#!/usr/bin/env python3
"""Validate the quota register for semantic contrast collection.

Local only. Distinct from neighbours: route_check validates
collection routes, source_check source identity, ledger_check
the item ledger. This tool validates quota allocations --
Exa API, gw read-only, rerank and similar capped resources --
so usage against a cap is a named, dated, owned record, never
silently over the limit, double-counted, or used to claim the
collection already ran.

Rules: quota ids are semantic-quota-<n>, unique and strictly
increasing with allocated_at; resource is one of exa_api /
gw_readonly / nvidia_rerank / nvidia_embed / other_named (the
last needs a real resource_name, others must not carry one);
owner is a known seat; limit is a positive int (bool is not
an int) and used a non-negative int never above limit;
remaining, when declared, equals limit - used. Window is
hourly / daily / monthly / total; windowed quotas carry a
reset_at after allocated_at, total quotas carry none.
Status active requires used < limit; exhausted requires
used == limit (claiming exhausted early, or active at the
cap, is an error); expired requires expires_at at or before
as_of when as_of is given and no usage after expiry is
recorded via last_used_at; suspended requires a real
suspend_reason, others must not carry one. last_used_at,
when present, is at or after allocated_at and requires
used > 0; used == 0 must not carry last_used_at.
contains_credential must be explicitly False and credential
fields anywhere are rejected by name only, never echoed.
Declared total/active/exhausted/expired/suspended counts,
declared total_used and quotas_hash (canonical JSON) must
match derived values. Timestamps carry a timezone and, with
as_of given, allocated_at is never in the future.
Absent/empty register is honest no_quota_record, not proof
no quota exists. This tool never calls any API and never
flips the number: flips_true_number is always False, true
number still 0/68, contrast 0/100, price null. Synthetic
never counts. Exit 0 = register valid, 1 = invalid /
no_quota_record / synthetic, 2 = unreadable input.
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

QUOTA_ID_RE = re.compile(r"^semantic-quota-([1-9][0-9]*)$")
RESOURCES = ("exa_api", "gw_readonly", "nvidia_rerank",
             "nvidia_embed", "other_named")
WINDOWS = ("hourly", "daily", "monthly", "total")
STATUSES = ("active", "exhausted", "expired", "suspended")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer",
             "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def quotas_hash(quotas):
    raw = json.dumps(quotas, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (quota "
                              "records never carry credentials)")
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


def _int(value, field, errors, minimum):
    if isinstance(value, bool) or not isinstance(value, int):
        errors.append(f"{field} must be an int (bool is not "
                      "an int)")
        return None
    if value < minimum:
        errors.append(f"{field} must be >= {minimum}")
        return None
    return value


def check_quotas(record, as_of=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    empty = {"verdict": "no_quota_record", "quotas": 0,
             "active": 0, "errors": [], **base,
             "note": "无配额登记≠没有配额；真数仍 0/68。"}
    if record is None:
        return dict(empty)
    if not isinstance(record, dict):
        return {"verdict": "invalid", "quotas": 0, "active": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "quotas": 0,
                "active": 0, "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("quotas never flip the true number")
    quotas = record.get("quotas")
    if quotas is None or quotas == []:
        if errors:
            return {"verdict": "invalid", "quotas": 0,
                    "active": 0, "errors": errors, **base}
        return dict(empty)
    if not isinstance(quotas, list):
        return {"verdict": "invalid", "quotas": 0, "active": 0,
                "errors": errors + ["quotas must be a list"],
                **base}

    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of if "T" in str(as_of)
                       else f"{as_of}T23:59:59+08:00",
                       "as_of", errors)

    seen_ids, seen_pairs = set(), set()
    prev_num, prev_alloc = 0, None
    counts = {s: 0 for s in STATUSES}
    total_used = 0
    for i, quota in enumerate(quotas):
        where = f"quotas[{i}]"
        if not isinstance(quota, dict):
            errors.append(f"{where} must be an object")
            continue
        qid = quota.get("quota_id")
        m = QUOTA_ID_RE.match(qid) if isinstance(qid, str) else None
        if not m:
            errors.append(f"{where}.quota_id must be "
                          "semantic-quota-<n>")
            continue
        num = int(m.group(1))
        if qid in seen_ids:
            errors.append(f"{where}.quota_id duplicates {qid}")
        seen_ids.add(qid)
        if num <= prev_num:
            errors.append(f"{where}.quota_id not strictly "
                          "increasing (register is append-ordered)")
        prev_num = max(prev_num, num)

        resource = quota.get("resource")
        if resource not in RESOURCES:
            errors.append(f"{where}.resource must be one of "
                          f"{RESOURCES}")
        if resource == "other_named":
            name = _real_text(quota.get("resource_name"),
                              f"{where}.resource_name", errors)
        else:
            name = resource
            if quota.get("resource_name") is not None:
                errors.append(f"{where}.resource_name only for "
                              "other_named")
        window = quota.get("window")
        if window not in WINDOWS:
            errors.append(f"{where}.window must be one of "
                          f"{WINDOWS}")
        pair = (name, window)
        if name is not None and window in WINDOWS:
            if pair in seen_pairs:
                errors.append(f"{where} duplicates resource+window "
                              f"{pair} (one cap, one record)")
            seen_pairs.add(pair)
        if quota.get("owner") not in OWNERS:
            errors.append(f"{where}.owner must be a known seat")
        if quota.get("contains_credential") is not False:
            errors.append(f"{where}.contains_credential must be "
                          "explicitly false")

        limit = _int(quota.get("limit"), f"{where}.limit",
                     errors, 1)
        used = _int(quota.get("used"), f"{where}.used",
                    errors, 0)
        if limit is not None and used is not None:
            total_used += used
            if used > limit:
                errors.append(f"{where}.used {used} exceeds "
                              f"limit {limit} (over-quota usage "
                              "must be named, not hidden)")
            remaining = quota.get("remaining")
            if remaining is not None:
                rem = _int(remaining, f"{where}.remaining",
                           errors, 0)
                if rem is not None and rem != limit - used:
                    errors.append(f"{where}.remaining must equal "
                                  "limit - used")

        alloc = _ts(quota.get("allocated_at"),
                    f"{where}.allocated_at", errors)
        if alloc is not None:
            if prev_alloc is not None and alloc <= prev_alloc:
                errors.append(f"{where}.allocated_at not strictly "
                              "increasing with quota order")
            prev_alloc = alloc
            if as_of_dt is not None and alloc > as_of_dt:
                errors.append(f"{where}.allocated_at is in the "
                              "future vs as_of")
        if window in ("hourly", "daily", "monthly"):
            reset = _ts(quota.get("reset_at"),
                        f"{where}.reset_at", errors)
            if reset is not None and alloc is not None \
                    and reset <= alloc:
                errors.append(f"{where}.reset_at must be after "
                              "allocated_at")
        elif window == "total" and quota.get("reset_at") is not None:
            errors.append(f"{where} total quota carries reset_at")

        last_used = None
        if quota.get("last_used_at") is not None:
            last_used = _ts(quota.get("last_used_at"),
                            f"{where}.last_used_at", errors)
            if used == 0:
                errors.append(f"{where} used is 0 but carries "
                              "last_used_at")
            if last_used is not None and alloc is not None \
                    and last_used < alloc:
                errors.append(f"{where}.last_used_at before "
                              "allocated_at")
        elif used is not None and used > 0:
            errors.append(f"{where} used > 0 needs last_used_at")

        status = quota.get("status", "active")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{STATUSES}")
            continue
        counts[status] += 1
        if limit is not None and used is not None:
            if status == "active" and used >= limit:
                errors.append(f"{where} active at the cap must "
                              "be exhausted")
            if status == "exhausted" and used != limit:
                errors.append(f"{where} exhausted requires "
                              "used == limit")
        if status == "expired":
            expires = _ts(quota.get("expires_at"),
                          f"{where}.expires_at", errors)
            if expires is not None:
                if as_of_dt is not None and expires > as_of_dt:
                    errors.append(f"{where} expired but expires_at "
                                  "is after as_of")
                if last_used is not None and last_used > expires:
                    errors.append(f"{where} usage recorded after "
                                  "expiry")
        elif quota.get("expires_at") is not None:
            errors.append(f"{where} {status} quota carries "
                          "expires_at")
        if status == "suspended":
            _real_text(quota.get("suspend_reason"),
                       f"{where}.suspend_reason", errors)
        elif quota.get("suspend_reason") is not None:
            errors.append(f"{where} {status} quota carries "
                          "suspend_reason")

    declared = {"declared_total": len(quotas),
                "declared_active": counts["active"],
                "declared_exhausted": counts["exhausted"],
                "declared_expired": counts["expired"],
                "declared_suspended": counts["suspended"],
                "declared_total_used": total_used}
    for field, derived in declared.items():
        if field in record and record[field] != derived:
            errors.append(f"{field} {record[field]!r} != "
                          f"derived {derived}")
    if "quotas_hash" in record \
            and record["quotas_hash"] != quotas_hash(quotas):
        errors.append("quotas_hash mismatch (register changed "
                      "without rehashing)")

    if errors:
        return {"verdict": "invalid", "quotas": len(quotas),
                "active": counts["active"], "errors": errors,
                **base}
    return {"verdict": "quotas_valid", "quotas": len(quotas),
            "active": counts["active"],
            "exhausted": counts["exhausted"],
            "total_used": total_used, "errors": [], **base}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", nargs="?",
                        help="quota register JSON path")
    parser.add_argument("--as-of", default=None)
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps(check_quotas(None), ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.path).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc),
                          "flips_true_number": False,
                          "price": None}, ensure_ascii=False))
        return 2
    result = check_quotas(record, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "quotas_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
