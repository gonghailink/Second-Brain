"""Official wave1b: USDA PSD grains + OFAC SDN + FAO entry repair probe.
Classification: Aladdin collection source. FAO x USDA separate labels, never merge.
Keys: none needed for these entrances; USDA PSD API key only registered, not signed up.
"""
import csv, gzip, hashlib, io, json, re, time, urllib.request, zipfile
from pathlib import Path
BASE = Path(__file__).parent
SHELF = BASE / "shelf"
UA = {"User-Agent": "NexusPrime/1.0"}
USDA_URL = "https://apps.fas.usda.gov/psdonline/downloads/psd_grains_pulses_csv.zip"
OFAC_URL = "https://www.treasury.gov/ofac/downloads/sdn.csv"
FAO_FENIX = "https://fenixservices.fao.org/faostat/api/v1/en/definitions/domain"
FAO_BULK = "https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_(Normalized).zip"
FAO_FFPI = "https://www.fao.org/fileadmin/templates/worldfood/Reports_and_docs/Food_price_indices_data.csv"
ATTRS = {"Production", "Ending Stocks", "Exports", "Imports", "Domestic Consumption", "Beginning Stocks"}
COMMODITIES = {"Wheat", "Corn", "Rice, Milled", "Barley", "Sorghum", "Oats", "Rye"}

def fetch(url, timeout=120):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()

def write_shelf(name, rows):
    p = SHELF / name
    with gzip.open(p, "wt", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    return {"file": name, "rows": len(rows), "gz_bytes": p.stat().st_size,
            "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}

def collect_usda():
    status, blob = fetch(USDA_URL)
    rows, total = [], 0
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        name = [n for n in z.namelist() if n.endswith(".csv")][0]
        with z.open(name) as fh:
            for r in csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8-sig")):
                total += 1
                if r["Commodity_Description"] in COMMODITIES and r["Attribute_Description"] in ATTRS and int(r["Market_Year"]) >= 2020:
                    rows.append({"source": "usda-psd", "conflict_label": "usda-forecast; fao-stat separate, do not merge",
                        "commodity": r["Commodity_Description"], "country": r["Country_Name"],
                        "country_code": r["Country_Code"], "market_year": int(r["Market_Year"]),
                        "attribute": r["Attribute_Description"], "value": float(r["Value"]) if r["Value"] else None,
                        "unit": r["Unit_Description"]})
    return rows, {"http": status, "raw_bytes": len(blob), "csv_rows_total": total}

def collect_ofac():
    status, blob = fetch(OFAC_URL)
    rows = []
    text = blob.decode("utf-8", "replace")
    for r in csv.reader(io.StringIO(text)):
        if len(r) < 4 or not r[0].strip().isdigit():
            continue
        rows.append({"source": "ofac-sdn", "conflict_label": "ofac-list; eu/un sanctions separate, dedupe with source label",
            "ent_num": int(r[0]), "name": r[1].strip(), "type": r[2].strip(), "program": r[3].strip()})
    return rows, {"http": status, "raw_bytes": len(blob)}

def probe_fao():
    out = {}
    try:
        req = urllib.request.Request(FAO_FENIX, headers=UA)
        with urllib.request.urlopen(req, timeout=25) as r:
            out["fenix_api"] = {"http": r.status}
    except Exception as e:
        out["fenix_api"] = {"error": str(e)[:120]}
    for key, url in [("bulk_zip", FAO_BULK), ("ffpi_csv", FAO_FFPI)]:
        try:
            req = urllib.request.Request(url, method="HEAD", headers=UA)
            with urllib.request.urlopen(req, timeout=25) as r:
                out[key] = {"http": r.status, "content_length": r.headers.get("Content-Length")}
        except Exception as e:
            out[key] = {"error": str(e)[:120]}
    # FFPI small csv: actually pull and shelf it (food price index, monthly)
    rows = []
    try:
        status, blob = fetch(FAO_FFPI, timeout=60)
        lines = blob.decode("utf-8", "replace").splitlines()
        out["ffpi_pull"] = {"http": status, "raw_bytes": len(blob), "head": lines[:3]}
        for line in lines:
            parts = [p.strip() for p in line.split(",")]
            if len(parts) >= 2 and re.match(r"^[A-Z][a-z]{2}-\d{2}$", parts[0]):
                try:
                    rows.append({"source": "fao-ffpi", "conflict_label": "fao-stat; usda-forecast separate, do not merge",
                                 "month": parts[0], "food_price_index": float(parts[1])})
                except ValueError:
                    pass
    except Exception as e:
        out["ffpi_pull"] = {"error": str(e)[:120]}
    return rows, out

def main():
    SHELF.mkdir(exist_ok=True)
    t0 = time.time()
    manifest = {"batch": "batch243/official-wave1b", "collected": "2026-12-20", "shards": {}}
    rows, meta = collect_usda()
    manifest["shards"]["usda-psd-grains"] = {**write_shelf("usda-psd-grains-2020plus.jsonl.gz", rows), **meta}
    rows, meta = collect_ofac()
    manifest["shards"]["ofac-sdn"] = {**write_shelf("ofac-sdn.jsonl.gz", rows), **meta}
    rows, meta = probe_fao()
    manifest["fao_probe"] = meta
    if rows:
        manifest["shards"]["fao-ffpi"] = write_shelf("fao-ffpi.jsonl.gz", rows)
    manifest["elapsed_s"] = round(time.time() - t0, 2)
    (SHELF / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=1))

if __name__ == "__main__":
    main()
