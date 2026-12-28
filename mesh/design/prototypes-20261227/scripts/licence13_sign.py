#!/usr/bin/env python3
"""Candidate-13 licence sign-off preparation gate (S6, 2026-12-27).

Sign-off preparation only: this script never signs, never sells, never ignites.
Per-source evidence gate for A(pass 8) / B(conditional 2) / C(share-alike 2) /
D(whole-source stop 1). Signing the licence face != sellable != ignition:
fields, three-source locks, legal gate and James first-install/first-grab
release are separate downstream gates, all default-closed (fail-closed).
"""
import argparse, json
from collections import Counter

# group, source id, licence face, obligation / face split, evidence required before sign-off counts
ROWS = [
    ("A", "us-census-popest-bulk", "public_domain",
     "attribution_requested; api key is access face not licence face; identification/endorsement stop",
     ["attribution_recorded", "access_face_separated"]),
    ("A", "geonames-countryinfo-dump", "CC_BY_4.0",
     "attribution required; dump is main route, web service credits capped, premium unread stop",
     ["attribution_recorded", "dump_route_declared"]),
    ("A", "openalex-api", "CC0_metadata",
     "metadata CC0; full text per-work licence split (NC/ND/SA/bronze stop); one app one key, no pooling",
     ["card_note_updated", "fetch_evidence", "fulltext_split_declared"]),
    ("A", "ror-api-v2", "CC0_registry",
     "registry CC0; location fields carry GeoNames CC BY 4.0 attribution; academic institutions only",
     ["attribution_recorded"]),
    ("A", "sec-edgar-api", "public_domain_us_gov",
     "gov/EDGAR free reuse incl commercial; seal/logo/artwork stop; fair access <=10 req/s, declared UA",
     ["fair_access_declared", "ua_declared"]),
    ("A", "usgs-earthquake-api", "public_domain",
     "USGS-authored public domain, attribution requested; per-dataset metadata; third-party imagery per item",
     ["attribution_recorded", "per_dataset_metadata_checked"]),
    ("A", "wikidata-api", "CC0_structured",
     "structured data CC0 only; other-namespace text CC BY-SA not collected; media per file",
     ["structured_scope_declared"]),
    ("A", "worldbank-api", "CC_BY_4.0_self_produced",
     "self-produced CC BY 4.0, attribution per metadata, no endorsement; third-party/micro/custom per item; ODbL face separate",
     ["attribution_recorded", "per_indicator_note_checked"]),
    ("B", "nasa-images-api", "conditional_per_item",
     "NASA-led data CC0; media generally no copyright but third-party items not licensed; insignia/persons/CSDA stop",
     ["per_item_restriction_checked", "attribution_recorded"]),
    ("B", "orcid-public-api", "conditional_public_fields",
     "Public Data File CC0 commercial pass; Public/Anonymous API noncommercial stop; linked resources/trademarks excluded; public fields only",
     ["public_file_route_declared", "public_fields_only_declared"]),
    ("C", "openfoodfacts-api", "share_alike_odbl_dbcl_cc_by_sa",
     "database ODbL / contents DbCL / images CC BY-SA three layers; closed exclusive sale conflict, open derivative face only",
     ["three_layer_labels_recorded"]),
    ("C", "unesco-uis-api", "share_alike_cc_by_sa_4.0",
     "CC BY-SA 4.0, attribution incl extract date; closed exclusive sale conflict, open derivative face only",
     ["attribution_with_extract_date_recorded"]),
    ("D", "data-gov-mu-mauritius-open-data", "per_dataset_only",
     "whole source never blanket pass; per-dataset CC BY face pass, CC BY-SA open-derivative only, other faces stop",
     ["per_dataset_license_id_verified"]),
]

def evaluate(*, signed_groups=(), evidence=None, unsigned_sources=(),
             open_derivative_ruled=False,
             fields_complete=False, three_locks_complete=False,
             james_first_grab_release=False):
    """Return per-source sign-off state. Unknown source/group/evidence fails closed by naming."""
    evidence = evidence or {}
    known = {r[1] for r in ROWS}
    unknown_sources = sorted(set(evidence) - known)
    unknown_groups = sorted(set(signed_groups) - {"A", "B", "C", "D"})
    # Per-source sign-off exclusion: a group sign-off must not silently
    # cover a source the commander held back (CMD036 signed A7, openalex
    # held). Unknown names are named, fail-closed.
    unsigned = set(unsigned_sources)
    unknown_unsigned_sources = sorted(unsigned - known)
    out = {}
    for group, sid, licence, obligation, required in ROWS:
        have = set(evidence.get(sid, ()))
        missing = [e for e in required if e not in have]
        if group == "D":
            state = "hold_whole_source_per_dataset_only"  # signing D never blanket-releases
        elif group == "C" and not open_derivative_ruled:
            state = "hold_share_alike_open_derivative_unruled"
        elif missing:
            state = "hold_evidence_missing"
        elif group not in signed_groups or sid in unsigned:
            state = "awaiting_commander_sign"
        elif group == "C":
            state = "licence_face_signed_open_derivative_only"
        elif group == "B":
            state = "licence_face_signed_conditional_gate"
        else:
            state = "licence_face_signed"
        signed_face = state.startswith("licence_face_signed")
        # Downstream gates are separate: sign != sellable != ignition.
        ignition_ready = bool(signed_face and fields_complete and three_locks_complete
                              and james_first_grab_release)
        out[sid] = {
            "group": group, "licence": licence, "obligation": obligation,
            "missing_evidence": missing, "state": state,
            "sellable": 0,          # legal gate + first charge (James) not in this gate: hard 0
            "charging": False,
            "ignition_ready": ignition_ready,
            "ignited": 0,           # preparation only, never ignites
            "registered": 0,
        }
    return {"sources": out, "unknown_sources": unknown_sources,
            "unknown_groups": unknown_groups,
            "unknown_unsigned_sources": unknown_unsigned_sources,
            "sellable": 0, "charging": False, "ignited": 0, "registered": 0}

def full_evidence():
    return {sid: list(req) for _, sid, _, _, req in ROWS}

def selftest():
    counts = Counter(g for g, *_ in ROWS)
    assert len(ROWS) == 13 and len({r[1] for r in ROWS}) == 13
    assert counts == {"A": 8, "B": 2, "C": 2, "D": 1}, counts
    checks = 0
    def ok(cond):
        nonlocal checks; checks += 1; assert cond
    # unsigned + no evidence: nothing signed, nothing sellable/ignited
    r = evaluate()
    ok(all(not v["state"].startswith("licence_face_signed") for v in r["sources"].values()))
    ok(r["sellable"] == 0 and r["ignited"] == 0 and r["registered"] == 0 and r["charging"] is False)
    # A signed but evidence missing -> hold, missing named per source
    r = evaluate(signed_groups={"A"})
    ok(r["sources"]["openalex-api"]["state"] == "hold_evidence_missing")
    ok(r["sources"]["openalex-api"]["missing_evidence"] ==
       ["card_note_updated", "fetch_evidence", "fulltext_split_declared"])
    # A signed + full evidence -> licence face signed only, still not sellable/ignition-ready
    r = evaluate(signed_groups={"A"}, evidence=full_evidence())
    a = [v for v in r["sources"].values() if v["group"] == "A"]
    ok(all(v["state"] == "licence_face_signed" for v in a))
    ok(all(v["sellable"] == 0 and not v["ignition_ready"] and v["ignited"] == 0 for v in a))
    # B: signed without per-item/public-field evidence -> hold; with evidence -> conditional signed
    r = evaluate(signed_groups={"B"})
    ok(all(r["sources"][s]["state"] == "hold_evidence_missing"
           for s in ("nasa-images-api", "orcid-public-api")))
    r = evaluate(signed_groups={"B"}, evidence=full_evidence())
    ok(all(r["sources"][s]["state"] == "licence_face_signed_conditional_gate"
           for s in ("nasa-images-api", "orcid-public-api")))
    # ORCID wrong entry face: evidence without public-file route does not pass
    ev = full_evidence(); ev["orcid-public-api"] = ["public_fields_only_declared"]
    r = evaluate(signed_groups={"B"}, evidence=ev)
    ok(r["sources"]["orcid-public-api"]["missing_evidence"] == ["public_file_route_declared"])
    # C: signed + evidence but open-derivative unruled -> hold; ruled -> open-derivative only
    r = evaluate(signed_groups={"C"}, evidence=full_evidence())
    ok(all(r["sources"][s]["state"] == "hold_share_alike_open_derivative_unruled"
           for s in ("openfoodfacts-api", "unesco-uis-api")))
    r = evaluate(signed_groups={"C"}, evidence=full_evidence(), open_derivative_ruled=True)
    ok(all(r["sources"][s]["state"] == "licence_face_signed_open_derivative_only"
           for s in ("openfoodfacts-api", "unesco-uis-api")))
    # D: signed + evidence + everything downstream still whole-source hold
    r = evaluate(signed_groups={"A", "B", "C", "D"}, evidence=full_evidence(),
                 open_derivative_ruled=True, fields_complete=True,
                 three_locks_complete=True, james_first_grab_release=True)
    ok(r["sources"]["data-gov-mu-mauritius-open-data"]["state"] ==
       "hold_whole_source_per_dataset_only")
    ok(not r["sources"]["data-gov-mu-mauritius-open-data"]["ignition_ready"])
    # ignition_ready needs fields + three locks + James release, each one missing blocks
    base = dict(signed_groups={"A"}, evidence=full_evidence())
    for kw in ({}, {"fields_complete": True},
               {"fields_complete": True, "three_locks_complete": True},
               {"fields_complete": True, "james_first_grab_release": True},
               {"three_locks_complete": True, "james_first_grab_release": True}):
        r = evaluate(**base, **kw)
        ok(not r["sources"]["ror-api-v2"]["ignition_ready"])
    r = evaluate(**base, fields_complete=True, three_locks_complete=True,
                 james_first_grab_release=True)
    ok(r["sources"]["ror-api-v2"]["ignition_ready"])
    # even ignition-ready: this gate never ignites/sells/registers
    ok(r["ignited"] == 0 and r["sellable"] == 0 and r["registered"] == 0)
    # unsigned source inside a signed group stays awaiting sign, others sign
    r = evaluate(signed_groups={"A"}, evidence=full_evidence(),
                 unsigned_sources={"openalex-api"})
    ok(r["sources"]["openalex-api"]["state"] == "awaiting_commander_sign")
    ok(r["sources"]["openalex-api"]["missing_evidence"] == [])
    ok(all(v["state"] == "licence_face_signed" for k, v in r["sources"].items()
           if v["group"] == "A" and k != "openalex-api"))
    ok(r["unknown_unsigned_sources"] == [])
    r = evaluate(signed_groups={"A"}, evidence=full_evidence(),
                 unsigned_sources={"nope-api"})
    ok(r["unknown_unsigned_sources"] == ["nope-api"])
    # unknown source/group named, fail-closed (no silent pass)
    r = evaluate(signed_groups={"Z"}, evidence={"nope-api": ["x"]})
    ok(r["unknown_sources"] == ["nope-api"] and r["unknown_groups"] == ["Z"])
    ok(all(not v["state"].startswith("licence_face_signed") for v in r["sources"].values()))
    print(f"selftest ok pass={checks} fail=0 candidates=13 groups=A8/B2/C2/D1 "
          f"sellable=0 ignited=0 registered=0")
    return checks

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--selftest", action="store_true")
    a = p.parse_args()
    if a.selftest:
        selftest()
    else:
        r = evaluate()
        print(json.dumps({"candidates": 13,
                          "groups": dict(Counter(g for g, *_ in ROWS)),
                          "states": {k: v["state"] for k, v in r["sources"].items()},
                          "sellable": 0, "ignited": 0, "registered": 0},
                         ensure_ascii=False, sort_keys=True))

if __name__ == "__main__":
    main()
