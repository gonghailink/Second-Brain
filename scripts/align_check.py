#!/usr/bin/env python3
"""Document-identity alignment gate (semantic line, local only).

Validates alignment judgements under EXA-ID-ALIGN-FREEZE v2
(NOT_READY_NOT_FROZEN as of 2026-12-24: gold identity table and
chair signature still open, so an unfrozen record can only HOLD).
Calibre: URL normalisation before equality (scheme/host lower,
www and default port stripped, fragment stripped, tracking params
stripped by the approved prefix/exact lists, unknown and ambiguous
params preserved -- when in doubt keep); hit levels L1 canonical
URL/doc-id equal, L2 same named doc on an official-domain
whitelist, L3 registered official translation, L4 non-official
mirror (near-miss, not a hit), L5 commentary (not a hit),
L0 unrelated/unjudgeable (not a hit; unjudgeable = pending, never
a default hit). L2-aux counts for top5 recall only, never top1.
Version mismatch stays an L2 hit except on time/number questions,
where a version-date mismatch is not a hit. Judge != collector.
Scores never compared. flips_true_number always False: alignment
alone never flips 0/68. No network, no file writes.
Exit 0 aligned, 1 hold/incomplete/invalid, 2 unreadable input.
"""
import argparse
import json
import sys
from urllib.parse import parse_qsl, urlencode, urlsplit

VERSION = "v2"
STRIP_PREFIXES = ("utm_", "pk_", "piwik_", "matomo_", "hsa_",
                  "mc_", "oly_", "trk_", "spm_")
STRIP_EXACT = {
    "gclid", "fbclid", "msclkid", "mkt_tok", "_ga", "click_id",
    "phpsessid", "jsessionid", "sessionid", "sid", "yclid",
    "dclid", "gbraid", "wbraid", "ttclid", "twclid", "igshid",
    "mc_cid", "mc_eid", "_hsenc", "_hsmi", "vero_id", "oly_enc_id",
}
# Ambiguous params are preserved and never guessed away (freeze s2.3).
PRESERVE_AMBIGUOUS = {"ref", "source", "from", "channel", "type",
                      "id", "page", "p", "q", "tab", "view", "format"}
LEVELS = {"L0", "L1", "L2", "L3", "L4", "L5"}
HIT_LEVELS = {"L1", "L2", "L3"}
MARKERS = {"same_doc_other_page", "official_translation",
           "version_mismatch", "L2-aux", "near-miss"}
CREDENTIAL_FIELDS = {"api_key", "token", "secret", "password",
                     "authorization", "credential", "private_key"}


def normalize_url(url):
    """Canonical form for equality only; the raw URL stays archived."""
    if not isinstance(url, str) or not url.strip():
        return None
    try:
        parts = urlsplit(url.strip())
    except ValueError:
        return None
    if parts.scheme.lower() not in ("http", "https") or not parts.hostname:
        return None
    host = parts.hostname.lower()
    if host.startswith("www."):
        host = host[4:]
    port = parts.port
    if port in (80, 443):
        port = None
    netloc = host if port is None else f"{host}:{port}"
    path = parts.path or "/"
    if len(path) > 1 and path.endswith("/"):
        path = path.rstrip("/") or "/"
    kept = []
    for name, value in parse_qsl(parts.query, keep_blank_values=True):
        low = name.lower()
        if low in PRESERVE_AMBIGUOUS:
            kept.append((name, value))
        elif low in STRIP_EXACT or low.startswith(STRIP_PREFIXES):
            continue
        else:
            kept.append((name, value))  # unknown: keep, never guess-strip
    kept.sort()
    query = urlencode(kept)
    # http/https same host+path = same document (official redirect form).
    return f"https://{netloc}{path}" + (f"?{query}" if query else "")


def _domain(url):
    n = normalize_url(url)
    return urlsplit(n).hostname if n else None


def classify(url, gold, result_doc_id=None, result_doc_name=None,
             kind=None):
    """Derive (level, markers) from registered gold identity.

    kind is the judge-recorded source kind for non-official rows:
    'mirror' -> L4, 'commentary' -> L5; anything else unproven -> L0.
    """
    if not isinstance(gold, dict):
        return None, []
    n = normalize_url(url)
    if n is None:
        return "L0", []
    if gold.get("doc_id") and result_doc_id \
            and str(gold["doc_id"]) == str(result_doc_id):
        return "L1", []
    if gold.get("canonical_url") \
            and n == normalize_url(gold["canonical_url"]):
        return "L1", []
    for t in gold.get("translation_urls") or []:
        if n == normalize_url(t):
            return "L3", ["official_translation"]
    for a in gold.get("aux_urls") or []:
        if n == normalize_url(a):
            return "L2", ["L2-aux"]
    domains = {str(d).lower().removeprefix("www.")
               for d in gold.get("official_domains") or []}
    if _domain(url) in domains and result_doc_name \
            and gold.get("doc_name") \
            and str(result_doc_name) == str(gold["doc_name"]):
        return "L2", ["same_doc_other_page"]
    if kind == "mirror":
        return "L4", ["near-miss"]
    if kind == "commentary":
        return "L5", []
    return "L0", []


def _scan_credentials(obj, path, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k.lower() in CREDENTIAL_FIELDS:
                errors.append(f"credential_field:{path}.{k}")
            else:
                _scan_credentials(v, f"{path}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _scan_credentials(v, f"{path}[{i}]", errors)


def check_alignment(record):
    if record is None:
        return {"verdict": "not_judged", "questions": 0,
                "top1_hits": None, "top5_recall": None,
                "flips_true_number": False, "errors": []}
    errors = []
    if not isinstance(record, dict):
        return {"verdict": "invalid", "errors": ["record_not_object"],
                "flips_true_number": False}
    _scan_credentials(record, "$", errors)
    if record.get("price") is not None:
        errors.append("price_not_null")
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": errors,
                "flips_true_number": False}
    if record.get("version") != VERSION:
        errors.append(f"version_not_{VERSION}:{record.get('version')!r}")
    judge, collector = record.get("judge"), record.get("collector")
    if not judge or not collector:
        errors.append("judge_or_collector_missing")
    elif judge == collector:
        errors.append("judge_equals_collector")
    rows = record.get("rows")
    if not isinstance(rows, list):
        errors.append("rows_not_list")
        rows = []
    seen, pending = set(), []
    levels = {lv: 0 for lv in sorted(LEVELS)}
    markers_count = {m: 0 for m in sorted(MARKERS)}
    per_q = {}
    for row in rows:
        if not isinstance(row, dict) or not row.get("qid"):
            errors.append("row_bad")
            continue
        qid, rank = row["qid"], row.get("rank")
        if not isinstance(rank, int) or isinstance(rank, bool) \
                or not 1 <= rank <= 5:
            errors.append(f"rank_bad:{qid}")
            continue
        if (qid, rank) in seen:
            errors.append(f"duplicate_row:{qid}#{rank}")
        seen.add((qid, rank))
        if row.get("judged_by") != judge:
            errors.append(f"judged_by_not_judge:{qid}#{rank}")
        if not row.get("judged_at"):
            errors.append(f"judged_at_missing:{qid}#{rank}")
        level = row.get("level")
        markers = row.get("markers") or []
        if not isinstance(markers, list) \
                or any(m not in MARKERS for m in markers):
            errors.append(f"markers_bad:{qid}#{rank}")
            markers = [m for m in markers if m in MARKERS] \
                if isinstance(markers, list) else []
        for m in markers:
            markers_count[m] += 1
        if level is None or row.get("status") == "pending":
            pending.append(f"{qid}#{rank}")
            per_q.setdefault(qid, {})[rank] = (None, markers)
            continue
        if level not in LEVELS:
            errors.append(f"level_bad:{qid}#{rank}:{level!r}")
            continue
        levels[level] += 1
        url = row.get("url")
        n = normalize_url(url) if url else None
        if url and n is None:
            errors.append(f"url_unparseable:{qid}#{rank}")
        if row.get("normalized_url") is not None \
                and row["normalized_url"] != n:
            errors.append(f"normalized_url_mismatch:{qid}#{rank}")
        gold = row.get("gold")
        if gold is None:
            pending.append(f"{qid}#{rank}:no_gold_identity")
        else:
            derived, derived_markers = classify(
                url, gold, row.get("result_doc_id"),
                row.get("result_doc_name"), row.get("kind"))
            # Version gate: time/number questions, mismatch != hit.
            vm = bool(row.get("version_date") and gold.get("version_date")
                      and str(row["version_date"])
                      != str(gold["version_date"]))
            if vm and "version_mismatch" not in markers:
                errors.append(f"version_mismatch_unmarked:{qid}#{rank}")
            if vm and gold.get("time_sensitive") and level in HIT_LEVELS:
                errors.append(f"version_gate_hit:{qid}#{rank}")
            if derived is not None and level != derived \
                    and not (vm and gold.get("time_sensitive")
                             and level == "L0"):
                errors.append(
                    f"level_mismatch:{qid}#{rank}:{level}!={derived}")
            for dm in derived_markers:
                if dm not in markers and level == derived:
                    errors.append(f"marker_missing:{qid}#{rank}:{dm}")
        if level == "L4" and "near-miss" not in markers:
            errors.append(f"near_miss_unmarked:{qid}#{rank}")
        if "L2-aux" in markers and level != "L2":
            errors.append(f"aux_not_l2:{qid}#{rank}")
        per_q.setdefault(qid, {})[rank] = (level, markers)
    top1_hits = top5_recall = 0
    for qid, ranks in per_q.items():
        lv, mk = ranks.get(1, (None, []))
        if lv in HIT_LEVELS and "L2-aux" not in mk:
            top1_hits += 1
        if any(l in HIT_LEVELS for l, _ in ranks.values()):
            top5_recall += 1
    if errors:
        verdict = "invalid"
    elif record.get("frozen") is not True:
        verdict = "hold_not_frozen"
    elif pending or not per_q:
        verdict = "incomplete"
    else:
        verdict = "aligned"
    return {"verdict": verdict, "version": VERSION,
            "questions": len(per_q), "rows": len(seen),
            "levels": levels, "markers": markers_count,
            "top1_hits": top1_hits, "top5_recall": top5_recall,
            "pending": sorted(pending),
            "flips_true_number": False, "errors": errors}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("record", nargs="?",
                   help="alignment record JSON; omit = dry run")
    a = p.parse_args(argv)
    if not a.record:
        print("not_judged align=0 true=0/68 contrast=0/100 "
              "flips_true_number=false")
        return 1
    try:
        with open(a.record, encoding="utf-8") as f:
            record = json.load(f)
    except (OSError, ValueError) as e:
        print(f"unreadable: {e}", file=sys.stderr)
        return 2
    r = check_alignment(record)
    print(json.dumps(r, ensure_ascii=False, sort_keys=True))
    return 0 if r["verdict"] == "aligned" else 1


if __name__ == "__main__":
    raise SystemExit(main())
