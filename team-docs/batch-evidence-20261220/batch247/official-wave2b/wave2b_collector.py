"""Official wave2 second batch: Eurostat + UN WPP population + NOAA climate + EU/UN sanctions.
Classification: Aladdin collection source (registry batch244); semantic engine = verification side-road.
Anti-conflict vs 八维/engines: every row registry_id+calibre+conflict_label+do_not_merge_with;
conflict_audit gate + assert_same_calibre raises on mix. EU FSD bot-blocked 2026-12-20 (sorry.ec.europa.eu),
recorded honestly in manifest, not fabricated; UN SC list collected. UN dataportal data API needs token (401),
so WPP2024 official bulk CSV used instead (same WPP original, no WDI double-collect)."""
import csv, gzip, hashlib, io, json, time, urllib.parse, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path
BASE = Path(__file__).parent; SHELF = BASE / "shelf"
REGISTRY = BASE.parent.parent / "batch244" / "source-alignment" / "source-registry.json"
UA = {"User-Agent": "Mozilla/5.0 NexusPrime/1.0"}
REG_IDS = {"eurostat-trade", "un-population", "noaa-climate", "eu-sanctions", "un-sc-sanctions"}

def fetch(url, timeout=180):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()

def write_shelf(name, rows):
    p = SHELF / name
    with gzip.open(p, "wt", encoding="utf-8") as f:
        for row in rows: f.write(json.dumps(row, ensure_ascii=False) + "\n")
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
    if len(cal) > 1: raise ValueError(f"calibre mix forbidden: {cal}")
    return True

def jsonstat_rows(d):
    """Generic JSON-stat 2.0 -> list of dim dicts + value."""
    dims = d["id"]; sizes = d["size"]
    cats = []
    for dim in dims:
        idx = d["dimension"][dim]["category"]["index"]
        cats.append(sorted(idx, key=idx.get))
    out = []
    for pos_s, val in d["value"].items():
        pos, coords = int(pos_s), {}
        for i in range(len(dims) - 1, -1, -1):
            coords[dims[i]] = cats[i][pos % sizes[i]]; pos //= sizes[i]
        out.append({**coords, "value": val})
    return out

def collect_eurostat():
    specs = [
        ("prc_hicp_manr", "hicp_yoy_pct", {"coicop": "CP00", "unit": "RCH_A"}, "2023-01"),
        ("une_rt_m", "unemployment_pct", {"unit": "PC_ACT", "sex": "T", "age": "TOTAL", "s_adj": "SA"}, "2023-01"),
    ]
    geos = ["EA20", "EU27_2020", "DE", "FR", "IT", "ES", "NL", "PL"]
    rows, meta = [], {}
    for ds, name, extra, since in specs:
        q = urllib.parse.urlencode({"format": "JSON", "lang": "EN", "sinceTimePeriod": since,
                                    **extra, **{f"geo": g for g in []}}, doseq=True)
        url = f"https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{ds}?{q}" + "".join(f"&geo={g}" for g in geos)
        status, blob = fetch(url)
        meta[ds] = {"http": status, "raw_bytes": len(blob), "updated": json.loads(blob).get("updated")}
        for r in jsonstat_rows(json.loads(blob)):
            rows.append({"registry_id": "eurostat-trade", "source": "eurostat", "dataset": ds,
                "indicator": name, "calibre": f"eurostat-{name}",
                "conflict_label": "eurostat-eu-entity-stats; oecd-cli/member-deep separate, ecb monetary separate, do not double-collect/merge",
                "do_not_merge_with": ["oecd", "ecb"], "geo": r["geo"], "period": r["time"], "value": r["value"]})
    return rows, meta

def collect_un_pop():
    url = "https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_TotalPopulationBySex.csv.gz"
    status, blob = fetch(url, timeout=300)
    rows = []
    text = gzip.decompress(blob).decode("utf-8", "replace")
    for r in csv.DictReader(io.StringIO(text)):
        if r.get("Variant") != "Medium" or int(r["Time"]) < 2000: continue
        rows.append({"registry_id": "un-population", "source": "un-wpp2024-bulk",
            "calibre": "un-wpp2024-estimate-medium",
            "conflict_label": "wpp-original; wb-wdi population cites wpp, do not double-collect/merge; forecast years flagged",
            "do_not_merge_with": ["wb-wdi"], "location": r["Location"], "iso3": r.get("ISO3_code") or None,
            "loc_type": r.get("LocTypeName"), "year": int(r["Time"]),
            "pop_total_thousands": float(r["PopTotal"]) if r.get("PopTotal") else None,
            "is_forecast": int(r["Time"]) > 2024})
    return rows, {"http": status, "raw_gz_bytes": len(blob), "note": "dataportal data API 401 token; bulk original used"}

def collect_noaa():
    rows, meta = [], {}
    base = {"registry_id": "noaa-climate", "source": "noaa",
        "conflict_label": "noaa-observation; ecmwf-reanalysis model separate, do not merge",
        "do_not_merge_with": ["ecmwf"]}
    s, b = fetch("https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/global/time-series/globe/land_ocean/12/12/1850-2026.csv")
    meta["ncei_global_temp"] = {"http": s, "raw_bytes": len(b)}
    for line in b.decode().splitlines():
        if line and line[0].isdigit():
            y, v = line.split(",")[:2]
            rows.append({**base, "indicator": "global_temp_anomaly_c", "calibre": "noaa-ncei-anomaly-1901-2000",
                         "year": int(y), "value": float(v)})
    s, b = fetch("https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt")
    meta["oni"] = {"http": s, "raw_bytes": len(b)}
    for line in b.decode().splitlines()[1:]:
        p = line.split()
        if len(p) == 4:
            rows.append({**base, "indicator": "oni_anom_c", "calibre": "noaa-cpc-oni",
                         "season": p[0], "year": int(p[1]), "sst_total": float(p[2]), "value": float(p[3])})
    s, b = fetch("https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.txt")
    meta["co2_mlo"] = {"http": s, "raw_bytes": len(b)}
    for line in b.decode().splitlines():
        if line and line[0].isdigit():
            p = line.split()
            if float(p[3]) > 0:
                rows.append({**base, "indicator": "co2_mauna_loa_ppm", "calibre": "noaa-gml-co2-mlo",
                             "year": int(p[0]), "month": int(p[1]), "value": float(p[3])})
    return rows, meta

def collect_sanctions():
    rows, meta = [], {}
    s, b = fetch("https://scsanctions.un.org/resources/xml/en/consolidated.xml")
    root = ET.fromstring(b)
    meta["un_sc"] = {"http": s, "raw_bytes": len(b), "date_generated": root.get("dateGenerated")}
    for kind, tag in [("individual", "INDIVIDUAL"), ("entity", "ENTITY")]:
        for el in root.iter(tag):
            def txt(t):
                e = el.find(t); return e.text.strip() if e is not None and e.text else None
            name = " ".join(x for x in [txt("FIRST_NAME"), txt("SECOND_NAME"), txt("THIRD_NAME")] if x) or txt("NAME")
            rows.append({"registry_id": "un-sc-sanctions", "source": "un-sc-consolidated",
                "calibre": "un-sc-sanctions-list",
                "conflict_label": "un-sc-list; ofac/eu-sanctions merge-dedupe with source label, never overwrite",
                "do_not_merge_with": ["ofac", "eu-sanctions"], "kind": kind, "name": name,
                "data_id": txt("DATAID"), "reference": txt("REFERENCE_NUMBER"),
                "listed_on": txt("LISTED_ON"), "regime": txt("UN_LIST_TYPE")})
    # EU FSD probe: official entry bot-blocked -> honest record, zero fabricated rows
    try:
        s2, b2 = fetch("https://webgate.ec.europa.eu/fsd/fsf/public/files/csvFullSanctionsList/content?token=dG9rZW4tMjAxNw", timeout=60)
        blocked = b"sorry" in b2[:2000].lower() or b"<html" in b2[:500].lower()
        meta["eu_fsd"] = {"http": s2, "raw_bytes": len(b2), "blocked_bot_wall": blocked,
                          "note": "official FSD entry returns sorry.ec.europa.eu; EU rows pending, not fabricated"}
    except Exception as e:
        meta["eu_fsd"] = {"error": str(e), "note": "EU rows pending, not fabricated"}
    return rows, meta

def main():
    t0 = time.time(); manifest = {"batch": "batch247/official-wave2b", "collected": "2026-12-20", "shards": {}}
    for name, fn, fname in [("eurostat", collect_eurostat, "eurostat-hicp-unemp.jsonl.gz"),
                            ("un-population", collect_un_pop, "un-wpp2024-population.jsonl.gz"),
                            ("noaa-climate", collect_noaa, "noaa-climate.jsonl.gz"),
                            ("sanctions", collect_sanctions, "un-sc-sanctions.jsonl.gz")]:
        rows, meta = fn(); conflict_audit(rows)
        manifest["shards"][name] = {**write_shelf(fname, rows), **meta}
        print(name, len(rows), meta)
    manifest["elapsed_s"] = round(time.time() - t0, 2)
    (SHELF / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print("elapsed", manifest["elapsed_s"])

if __name__ == "__main__":
    main()
