"""Validate semantic engine HTTP status discipline register.
Local only. Neighbours: redirect is 3xx following, backoff is
retry rhythm, paywall is paid-wall handling, content_type is
body-type routing; this validates only status discipline --
meaning engine grabbing global data must store 2xx bodies
(ok_200/other_2xx subcounts both counted), never store
4xx/5xx error pages as content (client_4xx/server_5xx subcounts
both counted, rejected_correctly), and soft-404
(200 error page stored) must be zero to meet target. Rates
derived: missed_store and error_stored. meets_target both
rates <= targets and >=20/class; hiding rejected. Same cohort
once. Counts/hashes only, never status line, response body
or sealed answers. failed/skipped reason, metrics null,
attention. Empty no_http_status_record. flips always False,
true 0/68, contrast 0/100, price null, synthetic never
counts. Exit 0 valid, 1 invalid/no record/synthetic/
attention, 2 unreadable.
"""
import argparse, hashlib, json, math, re, sys
from datetime import datetime
from pathlib import Path
ITEM = "semantic_contrast100"
RUN_RE = re.compile(r"^semantic-httpstatus-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
MIN_PER_CLASS = 20
TOL = 0.001
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer", "query_text",
             "raw_query", "page_query_text", "answer_key",
             "result_text", "snippet_text", "claim_text",
             "source_text", "evidence_text", "page_url", "source_url",
             "status_code_value", "status_line", "response_body",
             "retry_after_value", "error_text", "http_status_token"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-", "待定", "待补"}

def http_status_hash(runs):
    return hashlib.sha256(json.dumps(runs, sort_keys=True,
        separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()

def derive(success, stored, error, rejected):
    return (success - stored) / success, (error - rejected) / error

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
        return _res("no_http_status_record", [], att)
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
            e.append(f"{w}.run_id must match semantic-httpstatus-<n>")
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
        if not isinstance(ch, str) or not HASH_RE.match(ch):
            e.append(f"{w}.cohort_hash must be 64hex")
        elif ch in seen_cohorts:
            e.append(f"{w}.cohort_hash duplicate cohort")
        else:
            seen_cohorts.add(ch)
        status = r.get("status")
        if status not in STATUSES:
            e.append(f"{w}.status invalid"); continue
        counts[status] += 1
        metric_fields = ("success_sources", "stored_correctly",
                         "ok_200_sources", "other_2xx_sources",
                         "error_sources", "rejected_correctly",
                         "declared_missed_store_rate",
                         "declared_error_stored_rate",
                         "missed_store_target", "error_stored_target",
                         "soft_404_stored", "meets_target")
        if status != "completed":
            _text(r.get("reason"), f"{w}.reason", e)
            for f in metric_fields:
                if r.get(f) is not None:
                    e.append(f"{w}.{f} must be null when {status}")
            att.append(rid if isinstance(rid, str) else w)
            continue
        if r.get("reason") is not None:
            e.append(f"{w}.reason must be null when completed")
        success, stored = r.get("success_sources"), r.get("stored_correctly")
        error, rejected = r.get("error_sources"), r.get("rejected_correctly")
        client_n = r.get("client_4xx_sources")
        server_n = r.get("server_5xx_sources")
        ok_n = r.get("ok_200_sources")
        other_n = r.get("other_2xx_sources")
        ok = True
        for name, v in (("success_sources", success), ("stored_correctly", stored),
                        ("error_sources", error), ("rejected_correctly", rejected),
                        ("ok_200_sources", ok_n),
                        ("client_4xx_sources", client_n),
                        ("server_5xx_sources", server_n),
                        ("other_2xx_sources", other_n)):
            if not _int(v) or v < 0:
                e.append(f"{w}.{name} must be non-negative int"); ok = False
        if ok:
            if success == 0 or error == 0:
                e.append(f"{w} both classes must be positive"); ok = False
            if stored > success:
                e.append(f"{w}.stored_correctly exceeds success_sources"); ok = False
            if rejected > error:
                e.append(f"{w}.rejected_correctly exceeds error_sources"); ok = False
            if ok_n == 0 or other_n == 0:
                e.append(f"{w} ok_200 and other_2xx both positive"); ok = False
            if ok_n + other_n != success:
                e.append(f"{w}.ok_200+other_2xx != success_sources"); ok = False
            if client_n == 0 or server_n == 0:
                e.append(f"{w} client_4xx and server_5xx both positive"); ok = False
            if client_n + server_n != error:
                e.append(f"{w}.client_4xx+server_5xx != error_sources"); ok = False
        dmr = r.get("declared_missed_store_rate")
        dur = r.get("declared_error_stored_rate")
        mt = r.get("missed_store_target")
        ut = r.get("error_stored_target")
        for name, v in (("declared_missed_store_rate", dmr),
                        ("declared_error_stored_rate", dur),
                        ("missed_store_target", mt),
                        ("error_stored_target", ut)):
            if not _num(v) or not (0 <= v <= 1):
                e.append(f"{w}.{name} must be number in [0,1]"); ok = False
        soft404 = r.get("soft_404_stored")
        if not _int(soft404) or soft404 < 0:
            e.append(f"{w}.soft_404_stored must be non-negative int"); ok = False
        elif ok and soft404 > success:
            e.append(f"{w}.soft_404_stored exceeds error_sources"); ok = False
        meets = r.get("meets_target")
        if not isinstance(meets, bool):
            e.append(f"{w}.meets_target must be bool"); ok = False
        if ok:
            missed_store, error_stored = derive(success, stored, error, rejected)
            if abs(dmr - missed_store) > TOL:
                e.append(f"{w}.declared_missed_store_rate != derived {missed_store:.4f}")
            if abs(dur - error_stored) > TOL:
                e.append(f"{w}.declared_error_stored_rate != derived {error_stored:.4f}")
            truly = (missed_store <= mt and error_stored <= ut
                     and success >= MIN_PER_CLASS and error >= MIN_PER_CLASS
                     and soft404 == 0)
            if meets and not truly:
                e.append(f"{w}.meets_target claimed but rates/sample do not meet")
            if truly and not meets:
                e.append(f"{w}.meets_target false but target truly met (hiding)")
    declared = data.get("declared_counts")
    if declared is not None:
        if not isinstance(declared, dict):
            e.append("declared_counts must be object")
        else:
            for s in STATUSES:
                v = declared.get(s)
                if v is not None and (not _int(v) or v != counts[s]):
                    e.append(f"declared_counts.{s} != derived {counts[s]}")
            tot = declared.get("total")
            if tot is not None and (not _int(tot) or tot != len(runs)):
                e.append(f"declared_counts.total != derived {len(runs)}")
    dh = data.get("http_status_hash")
    if dh is not None and dh != http_status_hash(runs):
        e.append("http_status_hash mismatch")
    if e:
        return _res("invalid", e, att)
    if att:
        return _res("http_status_attention", [], att)
    return _res("valid", [], att)

def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    a = ap.parse_args(argv)
    if not a.path:
        print(json.dumps(_res("no_http_status_record", [], []), ensure_ascii=False))
        return 1
    try:
        data = json.loads(Path(a.path).read_text(encoding="utf-8"))
    except Exception as ex:
        print(json.dumps({"verdict": "unreadable", "error": type(ex).__name__}))
        return 2
    r = validate(data)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["verdict"] == "valid" else 1

if __name__ == "__main__":
    sys.exit(main())
