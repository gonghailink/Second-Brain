"""World Bank IDS step2: full first pull -> Aladdin shelf shards + query.
Shelf = gzipped JSONL, non-null rows only; null count kept in manifest
(missing != zero). Undeployed; D1 only catalogue/hot aggregates after budget.
"""
import gzip, hashlib, json, os, time, urllib.request, urllib.error

API = "https://api.worldbank.org/v2/sources/6"
SERIES = ["DT.DOD.DECT.CD","DT.DOD.BLAT.CD","DT.DOD.MLAT.CD","DT.DOD.PRVT.CD",
          "DT.DOD.OFFT.CD","DT.TDS.DECT.CD","DT.DOD.DECT.GN.ZS","DT.TDS.DECT.GN.ZS"]

def build_url(country, series, counterpart, year, page=1, per_page=20000):
    s = ";".join(series) if isinstance(series, (list, tuple)) else series
    return (f"{API}/country/{country}/series/{s}/counterpart-area/{counterpart}"
            f"/time/{year}?format=json&per_page={per_page}&page={page}")

def fetch_page(url, opener=None, retries=3, sleep=time.sleep, stats=None):
    """Retry transient failures with backoff; stats counts attempts/failures."""
    last = None
    for attempt in range(1, retries + 1):
        if stats is not None:
            stats["attempts"] = stats.get("attempts", 0) + 1
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "NexusPrime/1.0"})
            open_fn = opener or (lambda r: urllib.request.urlopen(r, timeout=120))
            with open_fn(req) as resp:
                raw = resp.read()
            if stats is not None:
                stats["bytes"] = stats.get("bytes", 0) + len(raw)
            return json.loads(raw)
        except Exception as e:  # transient network / 5xx / truncated JSON
            last = e
            if stats is not None:
                stats["failures"] = stats.get("failures", 0) + 1
            if attempt < retries:
                sleep(2 ** attempt)
    raise last

def normalize(payload):
    rows, nulls = [], 0
    for item in payload.get("source", {}).get("data", []):
        v = {c["concept"]: c for c in item.get("variable", [])}
        if not {"Country","Series","Time","Counterpart-Area"} <= set(v):
            continue
        if item.get("value") is None:
            nulls += 1
            continue
        rows.append({"debtor": v["Country"]["id"], "debtor_name": v["Country"]["value"],
                     "creditor_code": v["Counterpart-Area"]["id"],
                     "creditor": v["Counterpart-Area"]["value"].strip(),
                     "series": v["Series"]["id"], "year": int(v["Time"]["value"]),
                     "value": item["value"]})
    return rows, nulls

def pull_shard(name, country, counterpart, year, out_path, max_year=2025, opener=None):
    stats, rows_all, nulls, excluded_future = {}, [], 0, 0
    t0 = time.time()
    page, pages, total = 1, 1, None
    while page <= pages:
        payload = fetch_page(build_url(country, SERIES, counterpart, year, page=page),
                             opener=opener, stats=stats)
        pages, total = payload.get("pages", 1), payload.get("total")
        rows, n = normalize(payload)
        nulls += n
        kept = [r for r in rows if r["year"] <= max_year]
        excluded_future += len(rows) - len(kept)
        rows_all.extend(kept)
        page += 1
    rows_all.sort(key=lambda r: (r["series"], r["debtor"], r["creditor_code"], r["year"]))
    with gzip.open(out_path, "wt", encoding="utf-8") as f:
        for r in rows_all:
            f.write(json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n")
    raw = open(out_path, "rb").read()
    return {"shard": name, "file": os.path.basename(out_path), "api_total_rows": total,
            "pages": pages, "non_null_rows": len(rows_all), "null_rows": nulls,
            "excluded_future_rows": excluded_future, "gzip_bytes": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest(),
            "seconds": round(time.time() - t0, 2), "fetch_stats": stats,
            "source_updated": payload.get("lastupdated")}

AGGREGATES = {"EAP","ECA","IDA","IDX","LAC","LIC","LMC","LMY","MIC","MNA",
              "SAS","SSA","UMC","LDC","IBD","HIC","WLD","OED","PSS","CSS"}

def query_shelf(paths, debtor=None, creditor=None, year=None,
                series="DT.DOD.DECT.CD", top=None, include_aggregates=False):
    """Query shelf shards by debtor / creditor (name or code) / year / series."""
    out = []
    for p in paths:
        with gzip.open(p, "rt", encoding="utf-8") as f:
            for line in f:
                r = json.loads(line)
                if series and r["series"] != series: continue
                if debtor and r["debtor"] != debtor: continue
                if creditor and creditor not in (r["creditor"], r["creditor_code"]): continue
                if year and r["year"] != year: continue
                if not include_aggregates and not debtor and r["debtor"] in AGGREGATES: continue
                out.append(r)
    seen, dedup = set(), []
    for r in out:  # matrix + history shards overlap on 2024/WLD
        k = (r["debtor"], r["creditor_code"], r["series"], r["year"])
        if k not in seen:
            seen.add(k); dedup.append(r)
    out = dedup
    out.sort(key=lambda r: -r["value"])
    return out[:top] if top else out

if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    shelf = os.path.join(here, "shelf")
    os.makedirs(shelf, exist_ok=True)
    manifest = {"source": "World Bank International Debt Statistics (source=6)",
                "licence": "CC BY 4.0", "series": SERIES, "shards": []}
    manifest["shards"].append(pull_shard(
        "matrix-2024", "all", "all", "YR2024",
        os.path.join(shelf, "matrix-2024.jsonl.gz")))
    print(manifest["shards"][-1], flush=True)
    manifest["shards"].append(pull_shard(
        "history-wld", "all", "WLD", "all",
        os.path.join(shelf, "history-wld.jsonl.gz")))
    print(manifest["shards"][-1], flush=True)
    with open(os.path.join(shelf, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print("manifest written")
