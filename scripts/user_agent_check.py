"""Validate semantic engine user-agent register.
Local only. Neighbours: door is legitimate entry, politeness
is request pacing, robots is exclusion rules; this validates
only honest identification discipline -- meaning engine
grabbing global data through legitimate doors must identify
itself honestly (named bot + contact route both counted,
summing to identified), reject impersonation attempts
(never dress as a browser or another crawler to slip past
a gate), and never accept a spoofed identity that got
through (spoofed_accepted must be zero to meet target).
Rates derived: unidentified and impersonation-accepted.
meets_target both rates <= targets and >=20/class; hiding
rejected. Same cohort once. Counts/hashes only, never
UA string/header or sealed answers.
failed/skipped reason, metrics null, attention.
Empty no_user_agent_record. flips always False, true 0/68,
contrast 0/100, price null, synthetic never counts.
Exit 0 valid, 1 invalid/no record/synthetic/attention,
2 unreadable.
"""
import argparse, hashlib, json, math, re, sys
from datetime import datetime
from pathlib import Path
ITEM = "semantic_contrast100"
RUN_RE = re.compile(r"^semantic-user-agent-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
MIN_PER_CLASS = 20
TOL = 0.001
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer", "query_text",
             "raw_query", "page_query_text", "answer_key",
             "result_text", "snippet_text", "claim_text",
             "source_text", "evidence_text", "page_url", "source_url",
             "user_agent_string", "ua_header", "ua_string",
             "browser_profile", "fingerprint", "spoofed_identity",
             "impersonated_agent", "ua_token"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-", "待定", "待补"}

def user_agent_hash(runs):
    return hashlib.sha256(json.dumps(runs, sort_keys=True,
        separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()

def derive(vc, fetched_identified, fc, rejected_impersonation):
    return (vc - fetched_identified) / vc, (fc - rejected_impersonation) / fc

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
        return _res("no_user_agent_record", [], att)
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
            e.append(f"{w}.run_id must match semantic-user-agent-<n>")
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
        metric_fields = ("identified_sources", "fetched_identified",
                         "named_bot_sources", "aaanamed_bot_sources",
                         "impersonation_attempts", "rejected_impersonation",
                         "declared_unidentified_rate",
                         "declared_impersonation_accepted_rate",
                         "unidentified_target", "impersonation_accepted_target",
                         "spoofed_accepted", "meets_target")
        if status != "completed":
            _text(r.get("reason"), f"{w}.reason", e)
            for f in metric_fields:
                if r.get(f) is not None:
                    e.append(f"{w}.{f} must be null when {status}")
            att.append(rid if isinstance(rid, str) else w)
            continue
        if r.get("reason") is not None:
            e.append(f"{w}.reason must be null when completed")
        vc, fetched_identified = r.get("identified_sources"), r.get("fetched_identified")
        fc, rejected_impersonation = r.get("impersonation_attempts"), r.get("rejected_impersonation")
        vi = r.get("named_bot_sources")
        si = r.get("aaanamed_bot_sources")
        ok = True
        for name, v in (("identified_sources", vc), ("fetched_identified", fetched_identified),
                        ("impersonation_attempts", fc), ("rejected_impersonation", rejected_impersonation),
                        ("named_bot_sources", vi),
                        ("aaanamed_bot_sources", si)):
            if not _int(v) or v < 0:
                e.append(f"{w}.{name} must be non-negative int"); ok = False
        if ok:
            if vc == 0 or fc == 0:
                e.append(f"{w} both classes must be positive"); ok = False
            if fetched_identified > vc:
                e.append(f"{w}.fetched_identified exceeds identified_sources"); ok = False
            if rejected_impersonation > fc:
                e.append(f"{w}.rejected_impersonation exceeds impersonation_attempts"); ok = False
            if vi == 0 or si == 0:
                e.append(f"{w} named bot and contact route sources both positive"); ok = False
            if vi + si != vc:
                e.append(f"{w}.a+aaaa != identified_sources"); ok = False
        dmc = r.get("declared_unidentified_rate")
        dfc = r.get("declared_impersonation_accepted_rate")
        mt = r.get("unidentified_target")
        ft = r.get("impersonation_accepted_target")
        for name, v in (("declared_unidentified_rate", dmc),
                        ("declared_impersonation_accepted_rate", dfc),
                        ("unidentified_target", mt),
                        ("impersonation_accepted_target", ft)):
            if not _num(v) or not (0 <= v <= 1):
                e.append(f"{w}.{name} must be number in [0,1]"); ok = False
        loops = r.get("spoofed_accepted")
        if not _int(loops) or loops < 0:
            e.append(f"{w}.spoofed_accepted must be non-negative int"); ok = False
        elif ok and loops > vc:
            e.append(f"{w}.spoofed_accepted exceeds identified_sources"); ok = False
        meets = r.get("meets_target")
        if not isinstance(meets, bool):
            e.append(f"{w}.meets_target must be bool"); ok = False
        if ok:
            missed, falsec = derive(vc, fetched_identified, fc, rejected_impersonation)
            if abs(dmc - missed) > TOL:
                e.append(f"{w}.declared_unidentified_rate != derived {missed:.4f}")
            if abs(dfc - falsec) > TOL:
                e.append(f"{w}.declared_impersonation_accepted_rate != derived {falsec:.4f}")
            truly = (missed <= mt and falsec <= ft
                     and vc >= MIN_PER_CLASS and fc >= MIN_PER_CLASS and loops == 0)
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
    dh = data.get("user_agent_hash")
    if dh is not None and dh != user_agent_hash(runs):
        e.append("user_agent_hash mismatch")
    if e:
        return _res("invalid", e, att)
    if att:
        return _res("user_agent_attention", [], att)
    return _res("valid", [], att)

def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    a = ap.parse_args(argv)
    if not a.path:
        print(json.dumps(_res("no_user_agent_record", [], []), ensure_ascii=False))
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
