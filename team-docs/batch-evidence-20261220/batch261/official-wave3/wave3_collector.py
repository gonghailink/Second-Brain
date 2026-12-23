"""Official wave3: WTO/EIA key-check + IEA/IATA paid-reference + ECMWF/WIPO/ITU legal-door probe.
Classification: Aladdin collection source (registry batch244). Semantic = verification side-road.
Paid/key sources are registered only: no key creation, no paid scraping, no fabricated rows.
ECMWF CDS catalogue (public, no key) is shelved as dataset catalogue, labelled model/reanalysis not observation.
Conflict gate: registry_id + calibre + conflict_label + do_not_merge_with on every row.
"""
import gzip, hashlib, json, time, urllib.error, urllib.request
from pathlib import Path

BASE = Path(__file__).parent
SHELF = BASE / "shelf"
REGISTRY = BASE.parent.parent / "batch244" / "source-alignment" / "source-registry.json"
UA = {"User-Agent": "NexusPrime/1.0"}
REG_IDS = {"wto", "eia", "iea", "iata", "ecmwf", "wipo", "itu"}

# registry_id, probe url, access class, calibre, conflict_label, do_not_merge_with, next step
SOURCES = [
 ("wto", "https://api.wto.org/timeseries/v1/indicators", "free-key-required",
  "wto-tariff-rules", "wto tariff/rules only; comtrade flows separate, do not double-collect/merge",
  ["un-comtrade"], "register free WTO API key via credential discipline (value to vault), then tariff face only"),
 ("eia", "https://api.eia.gov/v2/", "free-key-required",
  "eia-energy-us", "eia vs iea/opec cross-check separate; brent price vs market feeds separate",
  ["iea", "opec"], "register free EIA API key via credential discipline (value to vault)"),
 ("iea", "https://www.iea.org/data-and-statistics/data-tools/energy-statistics-data-browser", "paid-reference",
  "iea-energy-paid", "iea paid face reference only, do not collect; free reports via semantic verification; eia/opec separate",
  ["eia", "opec"], "paid licence is reserved-domain; free report titles via semantic side-road only"),
 ("iata", "https://www.iata.org/en/iata-repository/publications/economic-reports/", "paid-reference",
  "iata-aviation-paid", "iata paid reference only; caac/adsb separate, do not merge",
  ["caac", "adsb"], "paid licence reserved; free press releases via semantic verification only"),
 ("ecmwf", "https://cds.climate.copernicus.eu/api/catalogue/v1/collections?limit=200", "free-key-for-data-catalogue-open",
  "ecmwf-era5-model", "ecmwf model/reanalysis hard-B, not observation; noaa-climate observation separate, never merge",
  ["noaa-climate"], "register free CDS key via credential discipline for ERA5 data pulls"),
 ("wipo", "https://www3.wipo.int/ipstats/key-search/search-result?type=KEY&key=221", "open-page-no-bulk-api",
  "wipo-ip-stats", "wipo vs national patent offices separate; wdi patent indicators same-family cross-check, do not merge",
  ["world-bank-wdi"], "find bulk download door or free account; page reachable 200, no public bulk API found"),
 ("itu", "https://datahub.itu.int/", "open-but-blocked",
  "itu-ict-stats", "itu vs wdi ict indicators same-source cross-check, do not double-collect/merge",
  ["world-bank-wdi"], "direct door 403; retry official API door or use WDI mirror labelled as mirror"),
]

def probe(url, timeout=30):
    req = urllib.request.Request(url, headers=UA)
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            blob = r.read()
            return {"http": r.status, "content_type": r.headers.get_content_type(),
                    "bytes": len(blob), "seconds": round(time.time() - t0, 2)}, blob
    except urllib.error.HTTPError as e:
        return {"http": e.code, "error": str(e), "seconds": round(time.time() - t0, 2)}, b""
    except Exception as e:
        return {"http": None, "error": f"{type(e).__name__}: {e}", "seconds": round(time.time() - t0, 2)}, b""

def write_shelf(name, rows):
    p = SHELF / name
    with gzip.open(p, "wt", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    return {"file": name, "rows": len(rows), "gz_bytes": p.stat().st_size,
            "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}

def conflict_audit(rows):
    reg = {s["registry_id"] for s in json.loads(REGISTRY.read_text(encoding="utf-8"))["sources"]}
    for r in rows:
        assert r["registry_id"] in REG_IDS and r["registry_id"] in reg, r
        assert r.get("conflict_label") and r.get("calibre") and r.get("do_not_merge_with"), r
    return True

def assert_same_calibre(rows):
    cal = {r["calibre"] for r in rows}
    if len(cal) > 1:
        raise ValueError(f"calibre mix forbidden: {cal}")
    return True

def collect():
    probe_rows, catalogue_rows, meta = [], [], {}
    for rid, url, access, calibre, label, dnm, nxt in SOURCES:
        m, blob = probe(url)
        meta[rid] = m
        probe_rows.append({"registry_id": rid, "source": rid, "calibre": calibre,
            "conflict_label": label, "do_not_merge_with": dnm,
            "probe_url": url, "access_class": access, "probe": m,
            "collectable_now": rid == "ecmwf" and m.get("http") == 200,
            "next_step": nxt, "probed_at": "2026-12-20"})
        if rid == "ecmwf" and m.get("http") == 200 and blob:
            for c in json.loads(blob).get("collections", []):
                catalogue_rows.append({"registry_id": "ecmwf", "source": "cds-catalogue",
                    "calibre": calibre, "conflict_label": label, "do_not_merge_with": dnm,
                    "collection_id": c.get("id"), "title": c.get("title"),
                    "description": (c.get("description") or "")[:300]})
    return probe_rows, catalogue_rows, meta

def main():
    SHELF.mkdir(exist_ok=True)
    probes, catalogue, meta = collect()
    conflict_audit(probes); conflict_audit(catalogue)
    shards = [write_shelf("wave3-probe-registry.jsonl.gz", probes),
              write_shelf("ecmwf-cds-catalogue.jsonl.gz", catalogue)]
    manifest = {"wave": 3, "date": "2026-12-20", "meta": meta, "shards": shards,
                "note": "paid/key sources registered only, zero fabricated data rows"}
    (SHELF / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=1))

if __name__ == "__main__":
    main()
