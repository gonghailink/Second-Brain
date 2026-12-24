#!/usr/bin/env python3
"""Validate a semantic contrast route decision before collection. Local only.

Discipline (EXA-ROUTE-DECISION.md, commander decision 2026-12-24
15:29): route A = Exa official API via the gw read-only organ,
search-method whitelist only; route B = official MCP via gw
whitelist (fallback only, tool surface verified first-hand);
route C = substitute contrast, allowed only after the contrast
definition and pass line are re-registered and the downgrade is
acknowledged; route D = manual web search, excluded.  Routes A/B
carry six hard gates before any collection: helmsman-approved key
in the vault (credential reserved domain, value never in this
record), gw whitelist registration, first-hand quota check with
no automatic paid upgrade, query-only egress (never gold /
anchors / rubric / seal key), raw-response archive with hash and
collection time, and document-id alignment frozen before
collection.  Scores are compared by hits only, never raw values;
threshold stays frozen at 0.40.  Borrowed keys, trial-page manual
fill-in and direct connections are forbidden.  This tool never
collects, never networks, never reads a key and never flips the
true number (0/68, contrast 0/100): route_ready_to_collect only
means the decision record's gates are all recorded -- collection
itself still needs its own approval, and readiness is not
collection, sealing, scoring or a pass.
Exit 0 = route_ready_to_collect, 1 = hold/invalid/not_decided,
2 = unreadable input.
"""
import argparse
import datetime
import json
import sys
from pathlib import Path

FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "key", "key_value", "seal_key"}
ROUTES = {"A", "B", "C", "D"}
KEY_ROUTES = {"A", "B"}
FROZEN_THRESHOLD = 0.40
EXPECTED_QUESTIONS = 100
TOP_K = 5
MAX_RETRIES = 2


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden "
                              "(no key content/credentials)")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _ts(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be an ISO timestamp string")
        return None
    try:
        dt = datetime.datetime.fromisoformat(
            value.strip().replace("Z", "+00:00"))
    except ValueError:
        errors.append(f"{field} is not ISO datetime")
        return None
    if dt.tzinfo is None:
        errors.append(f"{field} must carry a timezone")
        return None
    return dt


def _gate(record, field, holds, why):
    if record.get(field) is not True:
        holds.append(f"{field} != true ({why})")
        return False
    return True


def check_route(record):
    errors, holds = [], []
    if not isinstance(record, dict):
        return {"verdict": "invalid",
                "errors": ["record must be an object"], "holds": [],
                "flips_true_number": False}
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    route = record.get("route")
    if route not in ROUTES:
        errors.append(f"route {route!r} must be one of A/B/C/D")
    elif route == "D":
        errors.append("route D (manual web search) is excluded")
    decided_by = record.get("route_decided_by")
    if not isinstance(decided_by, str) or not decided_by.strip():
        holds.append("route_decided_by missing (route not yet decided)")
    if record.get("decided_at") is None:
        holds.append("decided_at missing (route not yet decided)")
    else:
        _ts(record.get("decided_at"), "decided_at", errors)
    # Frozen collection shape: drift here silently changes the
    # pass-line meaning, so it is an error, not a hold.
    threshold = record.get("threshold", FROZEN_THRESHOLD)
    if isinstance(threshold, bool) \
            or not isinstance(threshold, (int, float)) \
            or float(threshold) != FROZEN_THRESHOLD:
        errors.append(f"threshold must stay frozen at {FROZEN_THRESHOLD}")
    for field, want in (("expected_questions", EXPECTED_QUESTIONS),
                        ("top_k", TOP_K), ("max_retries", MAX_RETRIES)):
        value = record.get(field, want)
        if isinstance(value, bool) or value != want:
            errors.append(f"{field} must be {want}, got {value!r}")
    if record.get("score_comparison", "hits_only") != "hits_only":
        errors.append("score_comparison must be hits_only "
                      "(raw scores are not comparable across routes)")
    for field, why in (
            ("borrowed_key", "borrowed keys are forbidden"),
            ("manual_trial_fill",
             "trial-page manual fill-in must not impersonate API "
             "collection"),
            ("direct_connection",
             "contrast must go through the gw bus, no direct "
             "connection"),
            ("gold_egress", "gold answers must never leave to the "
                            "contrast side"),
            ("paid_upgrade_authorized",
             "no automatic paid upgrade; quota shortfall stops and "
             "reports real numbers")):
        if record.get(field) is True:
            errors.append(f"{field}=true forbidden ({why})")
    if route in KEY_ROUTES:
        _gate(record, "key_approved_by_helmsman", holds,
              "new key is a credential reserved domain")
        _gate(record, "key_in_vault", holds,
              "key value lives in the vault only")
        _gate(record, "gw_whitelist_registered", holds,
              "contrast organ must be registered on the gw bus")
        if route == "A":
            methods = record.get("gw_methods")
            if methods != ["search"]:
                holds.append("gw_methods must be exactly ['search'] "
                             "(one-method whitelist)")
        else:
            _gate(record, "gw_tools_verified", holds,
                  "route B tool surface must be verified first-hand "
                  "before registration")
            tools = record.get("gw_tool_allowlist")
            if not isinstance(tools, list) or not tools or any(
                    not isinstance(t, str) or not t.strip()
                    for t in tools):
                holds.append("gw_tool_allowlist must be a non-empty "
                             "list of tool names (read-only, search "
                             "class only)")
        _gate(record, "quota_checked_first_hand", holds,
              "free-tier quota/rate/terms must be checked first-hand "
              "at registration, never assumed")
        _gate(record, "quota_sufficient", holds,
              "100 questions must fit the checked quota")
        _gate(record, "query_only_egress_ack", holds,
              "only query text leaves; no gold/anchors/rubric/"
              "seal key")
        _gate(record, "raw_response_archive", holds,
              "raw responses archived with hash + collection time; "
              "scoring reads the archived batch only")
        if _gate(record, "id_alignment_frozen", holds,
                 "document-id alignment frozen before collection, "
                 "or top1 cannot be judged"):
            if record.get("id_alignment_registered_at") is None:
                holds.append("id_alignment_registered_at missing "
                             "(frozen alignment must be registered)")
            else:
                _ts(record.get("id_alignment_registered_at"),
                    "id_alignment_registered_at", errors)
    if route == "C":
        _gate(record, "definition_change_registered", holds,
              "substitute contrast changes the pass-line meaning")
        _gate(record, "passline_reregistered", holds,
              "new pass line written down, old one kept on record")
        _gate(record, "downgrade_acknowledged", holds,
              "route C evidence is downgraded and must be labelled "
              "substitute contrast, never Exa")
        if record.get("independent_contrast") is True:
            errors.append("route C must not claim "
                          "independent_contrast=true (rerank/BM25 "
                          "shares the tested pipeline)")
    _gate(record, "three_way_aligned", holds,
          "collection approval G7, route decision and freeze "
          "checklist must agree")
    _gate(record, "collection_approved", holds,
          "route decision does not itself approve collection "
          "timing")
    if record.get("synthetic") is True:
        verdict = "synthetic_not_counted"
    elif errors:
        verdict = "invalid"
    elif holds:
        verdict = "hold_route_gates"
    else:
        verdict = "route_ready_to_collect"
    return {"verdict": verdict, "route": route, "errors": errors,
            "holds": holds, "flips_true_number": False,
            "note": "route_ready≠已采集≠已密封≠过线；真数 0/68、"
                    "对照 0/100 不翻。"}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("record", nargs="?",
                   help="route decision record JSON")
    args = p.parse_args(argv)
    if not args.record:
        print(json.dumps(
            {"verdict": "not_decided",
             "note": "no route record; route A decided 2026-12-24 "
                     "but key/quota/alignment gates unrecorded; "
                     "contrast=0/100 true=0/68"},
            ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc)},
                         ensure_ascii=False))
        return 2
    result = check_route(record)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "route_ready_to_collect" else 1


if __name__ == "__main__":
    sys.exit(main())
