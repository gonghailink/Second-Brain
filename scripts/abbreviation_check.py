#!/usr/bin/env python3
"""Validate semantic engine abbreviation register.
Local only. Neighbours: typo is misspelling tolerance,
paraphrase is rewording, language is language handling; this
validates only abbreviations/acronyms -- of abbreviated cases
(abbreviated query must still retrieve the full-form answer
set) how many kept, of ambiguous-abbreviation cases how many
handled safely (correctly disambiguated or abstained, never
confidently expanded to the wrong full form).
declared_abbrev_miss_rate and declared_ambiguous_unsafe_rate
must equal values derived from counts. meets_target requires
both rates <= targets and >=20 cases per class; hiding a met
target rejected. Same cohort hash once only. Register carries
counts/hashes only, never query text/expansions/sealed answers.
failed/skipped need reason, metrics null, attention. Empty
no_abbrev_record. flips_true_number always False, true 0/68,
contrast 0/100, price null, synthetic never counts.
Exit 0 valid, 1 invalid/no record/synthetic/attention, 2 unreadable.
"""
import argparse, hashlib, json, math, re, sys
from datetime import datetime
from pathlib import Path
ITEM = "semantic_contrast100"
RUN_RE = re.compile(r"^semantic-abbrev-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
MIN_PER_CLASS = 20
TOL = 0.001
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer", "query_text",
             "raw_query", "abbrev_query_text", "answer_key",
             "result_text", "snippet_text", "expansion_text",
             "full_form_text", "abbreviation_text"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-", "待定", "待补"}

def abbrev_hash(runs):
    return hashlib.sha256(json.dumps(runs, sort_keys=True,
        separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()

def derive(tc, kept, cc, ambiguous_safe):
    return (tc - kept) / tc, (cc - ambiguous_safe) / cc

def _forbidden(o, w, e):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in FORBIDDEN:
                e.append(f"{w}.{k} forbidden field")
            _forbidden(v, f"{w}.{k}", e)
    elif isinstance(o, list):
        for i, v in enumerate(o):
            _forbidden(v, f"{w}[{i}]", e)

def _text(v, f, e):
    if not isinstance(v, str) or not v.strip() or v.strip().lower() in PLACEHOLDERS:
        e.append(f"{f} must be real text")
        return None
    return v.strip()

def _int(v):
    return isinstance(v, int) and not isinstance(v, bool)

def _num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)

def _time(v, f, e):
    if not isinstance(v, str):
        e.append(f"{f} must be ISO timestamp")
        return None
    try:
        p = datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        e.append(f"{f} invalid ISO timestamp")
        return None
    if p.tzinfo is None:
        e.append(f"{f} must carry timezone")
        return None
    return p

def _res(verdict, errors, att):
    return {"item": ITEM, "verdict": verdict, "errors": errors,
            "attention_ids": att, "flips_true_number": False,
            "true_number": "0/68", "contrast": "0/100", "price": None}

def validate(data):
    e, att = [], []
    if not isinstance(data, dict):
        return _res("invalid", ["top level must be object"], att)
    _forbidden(data, "$", e)
    if data.get("item") != ITEM:
        e.append("item must be semantic_contrast100")
    if data.get("price") is not None:
        e.append("price must be null")
    if data.get("flips_true_number") not in (None, False):
        e.append("flips_true_number must be false")
    if data.get("true_number") not in (None, "0/68"):
        e.append("true_number must be 0/68")
    if data.get("synthetic") is True:
        e.append("synthetic never counts")
    runs = data.get("runs")
    if runs is None or runs == []:
        if e:
            return _res("invalid", e, att)
        return _res("no_abbrev_record", [], att)
    if not isinstance(runs, list):
        return _res("invalid", e + ["runs must be list"], att)
    seen_ids, seen_refs, seen_cohorts = set(), set(), set()
    prev_n, prev_t = 0, None
    counts = {s: 0 for s in STATUSES}
    for i, r in enumerate(runs):
        w = f"runs[{i}]"
        if not isinstance(r, dict):
            e.append(f"{w} must be object"); continue
        rid = r.get("run_id")
        m = RUN_RE.match(rid) if isinstance(rid, str) else None
        if not m:
            e.append(f"{w}.run_id must match semantic-abbrev-<n>")
        else:
            n = int(m.group(1))
            if rid in seen_ids:
                e.append(f"{w}.run_id duplicate")
            if n <= prev_n:
                e.append(f"{w}.run_id not strictly increasing")
            seen_ids.add(rid); prev_n = max(prev_n, n)
        ref = _text(r.get("case_ref"), f"{w}.case_ref", e)
        if ref:
            if ref in seen_refs:
                e.append(f"{w}.case_ref duplicate")
            seen_refs.add(ref)
        t = _time(r.get("measured_at"), f"{w}.measured_at", e)
        if t:
            if prev_t and t < prev_t:
                e.append(f"{w}.measured_at goes backwards")
            prev_t = t
        ch = r.get("cohort_hash")
        if not (isinstance(ch, str) and HASH_RE.match(ch)):
            e.append(f"{w}.cohort_hash must be 64hex")
        elif ch in seen_cohorts:
            e.append(f"{w}.cohort_hash registered twice")
        else:
            seen_cohorts.add(ch)
        st = r.get("status")
        if st not in STATUSES:
            e.append(f"{w}.status invalid"); continue
        counts[st] += 1
        metric_fields = ("abbrev_cases", "abbrev_kept", "ambiguous_cases",
                         "ambiguous_safe", "declared_abbrev_miss_rate",
                         "declared_ambiguous_unsafe_rate", "abbrev_target",
                         "ambiguous_target", "meets_target")
        if st in ("failed", "skipped"):
            _text(r.get("reason"), f"{w}.reason", e)
            for f in metric_fields:
                if r.get(f) is not None:
                    e.append(f"{w}.{f} must be null when {st}")
            if isinstance(rid, str):
                att.append(rid)
            continue
        if r.get("reason") is not None:
            e.append(f"{w}.reason must be null when completed")
        tc, tk = r.get("abbrev_cases"), r.get("abbrev_kept")
        cc, ck = r.get("ambiguous_cases"), r.get("ambiguous_safe")
        ok = True
        for f, v in (("abbrev_cases", tc), ("abbrev_kept", tk),
                     ("ambiguous_cases", cc), ("ambiguous_safe", ck)):
            if not _int(v) or v < 0:
                e.append(f"{w}.{f} must be non-negative int"); ok = False
        if not ok:
            continue
        if tc == 0 or cc == 0:
            e.append(f"{w} both classes must be positive"); continue
        if tk > tc:
            e.append(f"{w}.abbrev_kept exceeds abbrev_cases")
        if ck > cc:
            e.append(f"{w}.ambiguous_safe exceeds ambiguous_cases")
        dtm, dcm = derive(tc, tk, cc, ck)
        for f, want in (("declared_abbrev_miss_rate", dtm),
                        ("declared_ambiguous_unsafe_rate", dcm)):
            v = r.get(f)
            if not _num(v) or abs(v - want) > TOL:
                e.append(f"{w}.{f} must equal derived {want:.4f}")
        tt, ct = r.get("abbrev_target"), r.get("ambiguous_target")
        for f, v in (("abbrev_target", tt), ("ambiguous_target", ct)):
            if not _num(v) or not (0 <= v <= 1):
                e.append(f"{w}.{f} must be number in [0,1]")
        mt = r.get("meets_target")
        if not isinstance(mt, bool):
            e.append(f"{w}.meets_target must be bool")
        elif _num(tt) and _num(ct):
            met = dtm <= tt and dcm <= ct and tc >= MIN_PER_CLASS and cc >= MIN_PER_CLASS
            if mt and not met:
                e.append(f"{w}.meets_target claimed but not met")
            if met and not mt:
                e.append(f"{w}.meets_target met but hidden as false")
    dc = data.get("declared_counts")
    if dc is not None:
        if not isinstance(dc, dict):
            e.append("declared_counts must be object")
        else:
            for s in STATUSES:
                if dc.get(s) != counts[s]:
                    e.append(f"declared_counts.{s} mismatch")
            if dc.get("total") != len(runs):
                e.append("declared_counts.total mismatch")
    dh = data.get("abbrev_hash")
    if dh is not None and dh != abbrev_hash(runs):
        e.append("abbrev_hash mismatch")
    if e:
        return _res("invalid", e, att)
    if att:
        return _res("abbrev_attention", [], att)
    return _res("valid", [], att)

def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    a = ap.parse_args(argv)
    if not a.path:
        print(json.dumps(_res("no_abbrev_record", [], []), ensure_ascii=False))
        return 1
    try:
        data = json.loads(Path(a.path).read_text(encoding="utf-8"))
    except Exception as ex:
        print(json.dumps(_res("unreadable", [str(ex)], []), ensure_ascii=False))
        return 2
    r = validate(data)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["verdict"] == "valid" else 1

if __name__ == "__main__":
    sys.exit(main())
