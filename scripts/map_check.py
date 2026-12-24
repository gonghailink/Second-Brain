#!/usr/bin/env python3
"""Validate the mean average precision (MAP) register.

Local only. Distinct from neighbours: mrr_check validates how
high the first relevant result ranks, ndcg_check graded gain,
precision_check the relevant share of top k, recall_check how
many relevant documents came back; this tool validates MAP --
average precision per query (precision at each relevant rank,
averaged), meaned over queries that have relevant documents.
MAP is derived, never declared into existence:
average_precision_sum / queries_with_relevant must match the
declared MAP, and the sum is sandwiched (each query's average
precision lies in [0, 1], so the sum lies in
[0, queries_with_relevant]; nothing retrieved relevant forces
the sum to 0). The register carries counts and hashes only,
never query text or sealed answers.

Rules: run ids are semantic-map-<n>, unique and strictly
increasing; case_ref is real text and unique; measured_at is
non-decreasing in register order and must carry a timezone.
Status completed: k and queries_total are positive ints,
queries_with_relevant is an int in [0, queries_total],
relevant_total is an int >= queries_with_relevant (each such
query has at least one relevant document) and 0 when
queries_with_relevant is 0, retrieved_relevant is an int in
[0, min(relevant_total, queries_total * k)],
average_precision_sum is a finite number in
[0, queries_with_relevant] and 0 when retrieved_relevant is 0,
declared_map equals sum / queries_with_relevant (0 when there
are none, tol 0.001), target_map is in (0, 1], query_set_hash
is 64-hex and unique per k. meets_target true requires
derived MAP >= target and queries_with_relevant >= 20;
meets_target false requires derived MAP < target or
queries_with_relevant < 20 (no hiding a pass, no claiming one
on a tiny sample). Status failed/skipped: a real-text reason
is required and the metric fields must be null; such runs are
named and the verdict is map_attention, never valid. Declared
total/completed/failed/skipped counts and map_hash (canonical
JSON of the run list) must match derived values.
Absent/empty register is honest no_map_record, not proof
ranking is good.
flips_true_number always False, true number still 0/68,
contrast 0/100, price null. Synthetic never counts.
Exit 0 valid, 1 invalid/no record/synthetic/attention,
2 unreadable.
"""
import argparse
import hashlib
import json
import math
import re
import sys
from datetime import datetime
from pathlib import Path

ITEM = "semantic_contrast100"
RUN_ID_RE = re.compile(r"^semantic-map-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
MIN_QUERIES_FOR_TARGET = 20
TOL = 0.001
METRIC_FIELDS = ("k", "queries_total", "queries_with_relevant",
                 "relevant_total", "retrieved_relevant",
                 "average_precision_sum", "declared_map",
                 "target_map", "meets_target", "query_set_hash")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer",
             "query_text", "raw_query", "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def map_hash(runs):
    raw = json.dumps(runs, sort_keys=True,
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


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _is_num(v):
    return (isinstance(v, (int, float))
            and not isinstance(v, bool) and math.isfinite(v))


def _real_text(v):
    return (isinstance(v, str) and len(v.strip()) >= 3
            and v.strip().lower() not in PLACEHOLDERS)


def _parse_time(v):
    if not isinstance(v, str):
        return None
    try:
        dt = datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def validate(data):
    errors = []
    attention = []
    if not isinstance(data, dict):
        return ["register must be an object"], attention, "invalid"
    _forbidden(data, "register", errors)
    if data.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if data.get("price") is not None:
        errors.append("price must be null")
    if data.get("flips_true_number") is not False:
        errors.append("flips_true_number must be false")
    if data.get("synthetic") is True:
        errors.append("synthetic register never counts")
    runs = data.get("runs")
    if runs is None or runs == []:
        if not errors:
            return [], attention, "no_map_record"
        return errors, attention, "invalid"
    if not isinstance(runs, list):
        return errors + ["runs must be a list"], attention, "invalid"
    seen_ids = set()
    seen_refs = set()
    seen_hash_k = set()
    last_num = 0
    last_time = None
    counts = {"completed": 0, "failed": 0, "skipped": 0}
    for i, run in enumerate(runs):
        where = f"runs[{i}]"
        if not isinstance(run, dict):
            errors.append(f"{where} must be an object")
            continue
        rid = run.get("run_id")
        m = RUN_ID_RE.match(rid) if isinstance(rid, str) else None
        if not m:
            errors.append(f"{where}.run_id must be semantic-map-<n>")
        else:
            num = int(m.group(1))
            if rid in seen_ids:
                errors.append(f"{where}.run_id duplicate")
            if num <= last_num:
                errors.append(f"{where}.run_id not increasing")
            seen_ids.add(rid)
            last_num = max(last_num, num)
        ref = run.get("case_ref")
        if not _real_text(ref):
            errors.append(f"{where}.case_ref must be real text")
        elif ref in seen_refs:
            errors.append(f"{where}.case_ref duplicate")
        else:
            seen_refs.add(ref)
        when = _parse_time(run.get("measured_at"))
        if when is None:
            errors.append(f"{where}.measured_at needs timezone")
        else:
            if last_time is not None and when < last_time:
                errors.append(f"{where}.measured_at goes backwards")
            last_time = when
        status = run.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status invalid")
            continue
        counts[status] += 1
        if status in ("failed", "skipped"):
            attention.append(rid if isinstance(rid, str) else where)
            if not _real_text(run.get("reason")):
                errors.append(f"{where}.reason must be real text")
            for f in METRIC_FIELDS:
                if run.get(f) is not None:
                    errors.append(f"{where}.{f} must be null")
            continue
        if run.get("reason") is not None:
            errors.append(f"{where}.reason must be null")
        k = run.get("k")
        qt = run.get("queries_total")
        qwr = run.get("queries_with_relevant")
        rel = run.get("relevant_total")
        ret = run.get("retrieved_relevant")
        ap_sum = run.get("average_precision_sum")
        declared = run.get("declared_map")
        target = run.get("target_map")
        meets = run.get("meets_target")
        qhash = run.get("query_set_hash")
        ints_ok = True
        for name, val, lo in (("k", k, 1), ("queries_total", qt, 1),
                              ("queries_with_relevant", qwr, 0),
                              ("relevant_total", rel, 0),
                              ("retrieved_relevant", ret, 0)):
            if not _is_int(val) or val < lo:
                errors.append(f"{where}.{name} must be int >= {lo}")
                ints_ok = False
        if ints_ok:
            if qwr > qt:
                errors.append(f"{where}.queries_with_relevant > total")
            if qwr == 0 and rel != 0:
                errors.append(f"{where}.relevant_total must be 0")
            if qwr > 0 and rel < qwr:
                errors.append(f"{where}.relevant_total < queries")
            if ret > min(rel, qt * k):
                errors.append(f"{where}.retrieved_relevant too high")
        if not _is_num(ap_sum) or ap_sum < 0:
            errors.append(f"{where}.average_precision_sum invalid")
            ap_sum = None
        elif _is_int(qwr) and ap_sum > qwr + TOL:
            errors.append(f"{where}.average_precision_sum too high")
        if ap_sum is not None and ret == 0 and ap_sum > TOL:
            errors.append(f"{where}.sum must be 0, none retrieved")
        derived = None
        if ap_sum is not None and _is_int(qwr):
            derived = ap_sum / qwr if qwr else 0.0
        if not _is_num(declared) or not 0 <= declared <= 1:
            errors.append(f"{where}.declared_map must be in [0,1]")
        elif derived is not None and abs(declared - derived) > TOL:
            errors.append(f"{where}.declared_map != derived MAP")
        if not _is_num(target) or not 0 < target <= 1:
            errors.append(f"{where}.target_map must be in (0,1]")
            target = None
        if not isinstance(meets, bool):
            errors.append(f"{where}.meets_target must be bool")
        elif derived is not None and target is not None \
                and _is_int(qwr):
            enough = qwr >= MIN_QUERIES_FOR_TARGET
            if meets and not (derived >= target - TOL and enough):
                errors.append(f"{where}.meets_target unproven")
            if not meets and derived >= target - TOL and enough:
                errors.append(f"{where}.meets_target hides a pass")
        if not isinstance(qhash, str) or not HASH_RE.match(qhash):
            errors.append(f"{where}.query_set_hash must be 64-hex")
        elif _is_int(k):
            key = (qhash, k)
            if key in seen_hash_k:
                errors.append(f"{where}.query_set_hash+k duplicate")
            seen_hash_k.add(key)
    for name, want in (("declared_total", len(runs)),
                       ("declared_completed", counts["completed"]),
                       ("declared_failed", counts["failed"]),
                       ("declared_skipped", counts["skipped"])):
        val = data.get(name)
        if not _is_int(val) or val != want:
            errors.append(f"{name} must equal {want}")
    if data.get("map_hash") != map_hash(runs):
        errors.append("map_hash mismatch")
    if errors:
        return errors, attention, "invalid"
    if attention:
        return [], attention, "map_attention"
    return [], attention, "valid"


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("register", nargs="?")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"verdict": "no_map_record",
                          "true_number": "0/68",
                          "contrast": "0/100", "price": None,
                          "flips_true_number": False}))
        return 1
    try:
        data = json.loads(Path(args.register).read_text("utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}))
        return 2
    errors, attention, verdict = validate(data)
    print(json.dumps({"verdict": verdict, "errors": errors,
                      "attention_ids": attention,
                      "true_number": "0/68", "contrast": "0/100",
                      "price": None, "flips_true_number": False},
                     ensure_ascii=False))
    return 0 if verdict == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
