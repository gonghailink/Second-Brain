#!/usr/bin/env python3
"""Read catalogue cards' licence_evidence and feed licence13_sign.evaluate.

A-group sign-off basis: CMD20261228036 (A7 signed, effective once evidence
lands on cards; openalex three evidence items missing, stays hold).
B/C/D are not passed as signed. Signing != sellable != ignition:
sellable=0, charging=false, ignited=0, registered=0 stay hard gates.
Evidence values must be non-empty strings containing the required keywords
below (case-insensitive); anything else is named in rejected_evidence and
not fed to the judge (fail-closed, no key-name-only green). A field with no
registered keyword gate is rejected too: all([]) is True, so defaulting to
an empty keyword list would accept any non-empty string (fail-open, found
2026-12-28 on openalex, whose three fields had no gate registered).
CMD036 signed A7 only, not the whole A group: openalex stays unsigned here
until the commander signs it separately, even if its evidence lands.
"""
import argparse, glob, json, os, re, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from licence13_sign import ROWS, evaluate

# source_id -> field -> required keyword substrings (all must appear)
REQUIRED_KEYWORDS = {
    "us-census-popest-bulk": {
        "attribution_recorded": ["Census Bureau", "endorsement"],
        "access_face_separated": ["access face", "separate"],
    },
    "geonames-countryinfo-dump": {
        "attribution_recorded": ["GeoNames", "CC BY 4.0"],
        "dump_route_declared": ["route=dump", "premium"],
    },
    "openalex-api": {
        "card_note_updated": ["CC0", "metadata only"],
        "fetch_evidence": ["entries_fetched", "licence"],
        "fulltext_split_declared": ["per-work", "NC", "bronze", "no pooling"],
    },
    "ror-api-v2": {
        "attribution_recorded": ["GeoNames", "CC BY 4.0"],
    },
    "sec-edgar-api": {
        "fair_access_declared": ["10 requests/second"],
        "ua_declared": ["User-Agent", "seal"],
    },
    "usgs-earthquake-api": {
        "attribution_recorded": ["USGS"],
        "per_dataset_metadata_checked": ["per-dataset", "third-party"],
    },
    "wikidata-api": {
        "structured_scope_declared": ["structured", "CC BY-SA", "media"],
    },
    "worldbank-api": {
        "attribution_recorded": ["World Bank", "CC BY 4.0", "endorsement"],
        "per_indicator_note_checked": ["per item", "ODbL"],
    },
}

# Extra value patterns beyond keywords: a fetch record must carry a real
# positive count (entries_fetched=<n>), not just the words.
FIELD_PATTERNS = {
    ("openalex-api", "fetch_evidence"): r"entries_fetched\s*=\s*[1-9][0-9]*",
}

# CMD036 signed A7; openalex (A group) was explicitly held for its three
# evidence items and needs its own commander sign-off. Passing the whole
# group as signed would flip it to licence_face_signed the moment evidence
# lands, bypassing that sign-off, so it is excluded by name here.
UNSIGNED_SOURCES = {"openalex-api"}

CANDIDATES = {r[1] for r in ROWS}


def load_cards(card_dir):
    """Index candidate cards by source_id.

    Reality check (2026-12-28): candidate data-gov-mu-mauritius-open-data
    has 3 cards (49 multi-card sources in the catalogue by design), so
    multi-card candidates merge evidence across cards instead of erroring;
    merged sources are named in the output, never silently first-carded.
    """
    index = {}
    for path in sorted(glob.glob(os.path.join(card_dir, "*catalogue-card.json"))):
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        cards = data["cards"] if isinstance(data, dict) and "cards" in data else [data]
        for card in cards:
            sid = card.get("source_id")
            # Only the 13 candidates are indexed: the full catalogue has
            # 49 multi-card sources by design, duplicates outside the
            # candidate set are not this gate's business. A duplicate
            # candidate card is a named error (no silent first-card).
            if sid not in CANDIDATES:
                continue
            index.setdefault(sid, []).append(card)
    return index


def collect_evidence(index):
    evidence, rejected = {}, {}
    for sid in sorted(CANDIDATES):
        cards = index.get(sid)
        if not cards:
            continue
        landed = {}
        for card in cards:
            for field, value in (card.get("licence_evidence") or {}).items():
                landed.setdefault(field, []).append(value)
        accepted = []
        for field, values in landed.items():
            keywords = REQUIRED_KEYWORDS.get(sid, {}).get(field)
            pattern = FIELD_PATTERNS.get((sid, field))
            # No registered gate -> reject (fail-closed). Never default to
            # an empty keyword list: all([]) is True (fail-open).
            ok = bool(keywords) and any(
                isinstance(v, str) and v.strip()
                and all(k.lower() in v.lower() for k in keywords)
                and (pattern is None or re.search(pattern, v))
                for v in values)
            if ok:
                accepted.append(field)
            else:
                rejected.setdefault(sid, []).append(field)
        if accepted:
            evidence[sid] = accepted
    return evidence, rejected


def run(card_dir):
    index = load_cards(card_dir)
    evidence, rejected = collect_evidence(index)
    result = evaluate(signed_groups={"A"}, evidence=evidence,
                      unsigned_sources=UNSIGNED_SOURCES)
    result["rejected_evidence"] = rejected
    result["unsigned_sources"] = sorted(UNSIGNED_SOURCES)
    result["multi_card_sources"] = {sid: len(c) for sid, c in sorted(index.items()) if len(c) > 1}
    return result


def selftest():
    with tempfile.TemporaryDirectory() as d:
        def write(name, card):
            with open(os.path.join(d, name), "w", encoding="utf-8") as f:
                json.dump(card, f)
        write("a-catalogue-card.json", {"source_id": "geonames-countryinfo-dump",
              "licence_evidence": {
                  "attribution_recorded": "GeoNames, CC BY 4.0",
                  "dump_route_declared": ""}})  # empty -> rejected
        write("b-catalogue-card.json", {"source_id": "ror-api-v2",
              "licence_evidence": {"attribution_recorded": "ROR CC0 only"}})  # missing keywords
        r = run(d)
        assert r["sources"]["geonames-countryinfo-dump"]["missing_evidence"] == ["dump_route_declared"], r
        assert r["rejected_evidence"]["geonames-countryinfo-dump"] == ["dump_route_declared"]
        assert r["rejected_evidence"]["ror-api-v2"] == ["attribution_recorded"]
        assert r["sellable"] == 0 and r["charging"] is False
        write("c-catalogue-card.json", {"source_id": "ror-api-v2",
              "licence_evidence": {"attribution_recorded":
                  "ROR CC0; GeoNames CC BY 4.0 location attribution"}})
        r = run(d)  # multi-card candidate merges evidence, named in output
        assert r["multi_card_sources"] == {"ror-api-v2": 2}, r
        assert r["sources"]["ror-api-v2"]["state"] == "licence_face_signed", r
        # fail-open regression: arbitrary non-empty openalex strings rejected
        write("d-catalogue-card.json", {"source_id": "openalex-api",
              "licence_evidence": {"card_note_updated": "x",
                                   "fetch_evidence": "y",
                                   "fulltext_split_declared": "z"}})
        r = run(d)
        assert sorted(r["rejected_evidence"]["openalex-api"]) == [
            "card_note_updated", "fetch_evidence", "fulltext_split_declared"], r
        assert r["sources"]["openalex-api"]["state"] == "hold_evidence_missing", r
        # keyword-complete but no numeric fetch count -> still rejected
        write("d-catalogue-card.json", {"source_id": "openalex-api",
              "licence_evidence": {
                  "card_note_updated": "CC0 metadata only",
                  "fetch_evidence": "entries_fetched licence CC0",
                  "fulltext_split_declared": "per-work NC bronze no pooling"}})
        r = run(d)
        assert r["rejected_evidence"]["openalex-api"] == ["fetch_evidence"], r
        # full evidence lands -> accepted, but NOT signed (CMD036 signed A7
        # only; openalex awaits its own commander sign-off)
        write("d-catalogue-card.json", {"source_id": "openalex-api",
              "licence_evidence": {
                  "card_note_updated": "CC0 metadata only",
                  "fetch_evidence": "entries_fetched=12 licence=CC0",
                  "fulltext_split_declared": "per-work NC bronze no pooling"}})
        r = run(d)
        assert "openalex-api" not in r["rejected_evidence"], r
        assert r["sources"]["openalex-api"]["missing_evidence"] == [], r
        assert r["sources"]["openalex-api"]["state"] == "awaiting_commander_sign", r
        assert r["unsigned_sources"] == ["openalex-api"], r
        # unregistered field / ungated source evidence rejected, never fed
        write("e-catalogue-card.json", {"source_id": "geonames-countryinfo-dump",
              "licence_evidence": {"made_up_field": "anything"}})
        write("f-catalogue-card.json", {"source_id": "nasa-images-api",
              "licence_evidence": {"per_item_restriction_checked": "checked"}})
        r = run(d)
        assert "made_up_field" in r["rejected_evidence"]["geonames-countryinfo-dump"], r
        assert r["rejected_evidence"]["nasa-images-api"] == [
            "per_item_restriction_checked"], r
        assert r["sellable"] == 0 and r["charging"] is False
    print("selftest ok pass=13 fail=0 sellable=0")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--selftest", action="store_true")
    p.add_argument("--card-dir", default=None)
    a = p.parse_args()
    if a.selftest:
        selftest()
        return
    card_dir = a.card_dir
    if card_dir is None:
        root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
        card_dir = os.path.join(root, "executor", "semantic")
    print(json.dumps(run(card_dir), ensure_ascii=False, sort_keys=True))
    return 0


if __name__ == "__main__":
    main()
