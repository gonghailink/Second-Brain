"""Official wave2 first batch: OECD CLI + WHO GHO + USGS quakes + UNHCR.
Classification: Aladdin collection source (registry batch244). Semantic engine = verification side-road only.
Conflict gate: every row carries registry_id + conflict_label + calibre; mixing calibres raises.
OECD x Eurostat separate (OECD member deep accounts/CLI, Eurostat EU high-freq; no double-collect same indicator).
WHO x national health stats separate, never merge. No keys needed for these entrances.
"""
import csv, gzip, hashlib, io, json, time, urllib.parse, urllib.request
from pathlib import Path

BASE = Path(__file__).parent
SHELF = BASE / "shelf"
REGISTRY = BASE.parent.parent / "batch244" / "source-alignment" / "source-registry.json"
UA = {"User-Agent": "NexusPrime/1.0"}
REG_IDS = {"oecd", "who-gho", "usgs", "unhcr"}

def fetch(url, accept="application/json", timeout=120):
    req = urllib.request.Request(url, headers={**UA, "Accept": accept})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()

def write_shelf(name, rows):
    p = SHELF / name
    with gzip.open(p, "wt", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    return {"file": name, "rows": len(rows), "gz_bytes": p.stat().st_size,
            "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}

def conflict_audit(rows):
    """Gate vs 八维/engines: registry id known, label present, one calibre per aggregation."""
    reg = {s["registry_id"] for s in json.loads(REGISTRY.read_text(encoding="utf-8"))["sources"]}
    for r in rows:
        assert r["registry_id"] in REG_IDS and r["registry_id"] in reg, r
        assert r.get("conflict_label") and r.get("calibre"), r
        assert r.get("do_not_merge_with"), r
    return True

def assert_same_calibre(rows):
    cal = {r["calibre"] for r in rows}
    if len(cal) > 1:
        raise ValueError(f"calibre mix forbidden: {cal}")
    return True

def collect_oecd():
    areas = ["USA", "DEU", "JPN", "GBR", "FRA", "KOR", "CHN", "OECD"]
    rows, meta = [], {}
    for area in areas:
        url = (f"https://sdmx.oecd.org/public/rest/data/OECD.SDD.STES,DSD_STES@DF_CLI,4.1/"
               f"{area}.M.......?startPeriod=2023")
        try:
            status, blob = fetch(url, accept="text/csv")
        except Exception as e:
            meta[area] = {"error": str(e)}; continue
        meta[area] = {"http": status, "raw_bytes": len(blob)}
        for r in csv.DictReader(io.StringIO(blob.decode("utf-8", "replace"))):
            if r["MEASURE"] in {"LI", "BCICP", "CCICP"} and r["ADJUSTMENT"] == "AA" and r["TRANSFORMATION"] == "IX" and r["TIME_PERIOD"] >= "2023-01" and r["OBS_VALUE"]:
                rows.append({"registry_id": "oecd", "source": "oecd-cli",
                    "calibre": "oecd-cli-index",
                    "conflict_label": "oecd-cli; eurostat-eu-highfreq separate, do not double-collect/merge",
                    "do_not_merge_with": ["eurostat-trade"],
                    "area": r["REF_AREA"], "measure": r["MEASURE"], "unit": r["UNIT_MEASURE"],
                    "adjustment": r["ADJUSTMENT"], "transformation": r["TRANSFORMATION"],
                    "period": r["TIME_PERIOD"], "value": float(r["OBS_VALUE"])})
    return rows, meta

def collect_who():
    indicators = {"WHOSIS_000001": "life_expectancy_years", "MDG_0000000001": "infant_mortality_per_1000"}
    rows, meta = [], {}
    for code, name in indicators.items():
        skip, total = 0, 0
        while True:
            q = urllib.parse.urlencode({"$top": 1000, "$skip": skip,
                "$filter": "TimeDim ge 2015 and Dim1 eq 'SEX_BTSX'"})
            status, blob = fetch(f"https://ghoapi.azureedge.net/api/{code}?{q}")
            vals = json.loads(blob)["value"]; total += len(blob)
            for v in vals:
                if v.get("SpatialDimType") == "COUNTRY" and v.get("NumericValue") is not None:
                    rows.append({"registry_id": "who-gho", "source": "who-gho",
                        "calibre": "who-gho-estimate",
                        "conflict_label": "who-estimate; national-health-stats separate, do not merge; semantic cn-health = policy text",
                        "do_not_merge_with": ["national-health-stats"],
                        "indicator": code, "indicator_name": name, "country": v["SpatialDim"],
                        "region": v.get("ParentLocationCode"), "year": v["TimeDim"],
                        "value": v["NumericValue"], "low": v.get("Low"), "high": v.get("High")})
            if len(vals) < 1000:
                break
            skip += 1000
        meta[code] = {"http": status, "raw_bytes": total}
    return rows, meta

def collect_usgs():
    url = ("https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson"
           "&starttime=2026-09-20&endtime=2026-12-20&minmagnitude=4.5&orderby=time")
    status, blob = fetch(url)
    feats = json.loads(blob)["features"]
    rows = []
    for f in feats:
        p, c = f["properties"], f["geometry"]["coordinates"]
        rows.append({"registry_id": "usgs", "source": "usgs-quake", "calibre": "usgs-fdsn-event",
            "conflict_label": "usgs-event; national-seismic-networks separate, dedupe by event id only",
            "do_not_merge_with": ["national-seismic"],
            "event_id": f["id"], "time_ms": p["time"], "mag": p["mag"], "mag_type": p.get("magType"),
            "place": p.get("place"), "lon": c[0], "lat": c[1], "depth_km": c[2],
            "tsunami": p.get("tsunami"), "felt": p.get("felt"), "url": p.get("url")})
    return rows, {"http": status, "raw_bytes": len(blob), "features": len(feats)}

def collect_unhcr():
    rows, meta = [], {}
    # global totals per year + by asylum country latest years
    for label, params in [("global", {"yearFrom": 2015, "yearTo": 2025}),
                          ("coa", {"yearFrom": 2022, "yearTo": 2025, "coa_all": "true"})]:
        page, total_raw = 1, 0
        while True:
            q = urllib.parse.urlencode({**params, "limit": 1000, "page": page})
            status, blob = fetch(f"https://api.unhcr.org/population/v1/population/?{q}")
            d = json.loads(blob); total_raw += len(blob)
            for it in d["items"]:
                def num(x):
                    try: return int(x)
                    except (TypeError, ValueError): return None
                rows.append({"registry_id": "unhcr", "source": "unhcr-population",
                    "calibre": "unhcr-registered-count",
                    "conflict_label": "unhcr-registered; national-migration-stats separate, do not merge",
                    "do_not_merge_with": ["national-migration-stats"],
                    "scope": label, "year": it["year"], "coa": it.get("coa_iso"),
                    "coa_name": it.get("coa_name"), "refugees": num(it.get("refugees")),
                    "asylum_seekers": num(it.get("asylum_seekers")), "idps": num(it.get("idps")),
                    "stateless": num(it.get("stateless")), "ooc": num(it.get("ooc"))})
            if page >= d.get("maxPages", 1):
                break
            page += 1
        meta[label] = {"http": status, "raw_bytes": total_raw, "pages": page}
    return rows, meta

def main():
    t0 = time.time(); manifest = {"batch": "batch246/official-wave2", "collected": "2026-12-20", "shards": {}}
    for name, fn, fname in [("oecd-cli", collect_oecd, "oecd-cli-2023plus.jsonl.gz"),
                            ("who-gho", collect_who, "who-gho-2015plus.jsonl.gz"),
                            ("usgs-quake", collect_usgs, "usgs-quake-m45-90d.jsonl.gz"),
                            ("unhcr", collect_unhcr, "unhcr-population.jsonl.gz")]:
        rows, meta = fn(); conflict_audit(rows)
        manifest["shards"][name] = {**write_shelf(fname, rows), **meta}
        print(name, len(rows), meta)
    manifest["elapsed_s"] = round(time.time() - t0, 2)
    (SHELF / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print("elapsed", manifest["elapsed_s"])

if __name__ == "__main__":
    main()
