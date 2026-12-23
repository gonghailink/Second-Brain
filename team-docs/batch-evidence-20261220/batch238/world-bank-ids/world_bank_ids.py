"""World Bank International Debt Statistics (IDS) collector prototype.
Aladdin collection source: structured official hard data -> shelf/lake -> catalogue card -> guanshi.
Not semantic engine (text retrieval only), not user multi-source socket.
Official API: https://api.worldbank.org/v2/sources/6/... (source 6 = IDS, 4 concepts:
Country/Series/Time/Counterpart-Area). No key required. CC BY 4.0 (cite World Bank IDS).
Undeployed, not on production bus. D1 budget must be calculated before any D1 write.
"""
import json, urllib.request, urllib.parse

API = "https://api.worldbank.org/v2"
SOURCE_ID = 6
# Core series for global debt face (creditor matrix + burden)
SERIES = {
 "DT.DOD.DECT.CD": "External debt stocks, total (DOD, current US$)",
 "DT.DOD.BLAT.CD": "PPG, bilateral (DOD, current US$)",
 "DT.DOD.MLAT.CD": "PPG, multilateral (DOD, current US$)",
 "DT.DOD.PRVT.CD": "PPG, private creditors (DOD, current US$)",
 "DT.DOD.OFFT.CD": "PPG, official creditors (DOD, current US$)",
 "DT.TDS.DECT.CD": "Debt service on external debt, total (TDS, current US$)",
 "DT.DOD.DECT.GN.ZS": "External debt stocks (% of GNI)",
 "DT.TDS.DECT.GN.ZS": "Total debt service (% of GNI)",
}
# Counterpart-area codes verified live 2026-12-20 via /sources/6/counterpart-area (304 entries)
COUNTERPARTS = {"730": "China", "302": "United States", "WLD": "World",
                "901": "World Bank-IBRD", "905": "World Bank-IDA", "087": "Russian Federation"}

def build_url(country, series, counterpart, year="all", per_page=200):
    return (f"{API}/sources/{SOURCE_ID}/country/{country}/series/{series}"
            f"/counterpart-area/{counterpart}/time/{year}?format=json&per_page={per_page}")

def fetch(country, series, counterpart, year="all", opener=None):
    req = urllib.request.Request(build_url(country, series, counterpart, year),
                                 headers={"User-Agent": "NexusPrime/1.0"})
    open_fn = opener or (lambda r: urllib.request.urlopen(r, timeout=60))
    with open_fn(req) as resp:
        return json.load(resp)

def normalize(payload, fetched_at=""):
    """IDS 4-concept payload -> shelf rows. Null values kept as None, never zero-filled.
    Future projection years (>last actual) stay labelled by year; caller filters."""
    rows = []
    src = payload.get("source", {})
    for item in src.get("data", []):
        v = {c["concept"]: c for c in item.get("variable", [])}
        if not {"Country", "Series", "Time", "Counterpart-Area"} <= set(v):
            continue
        rows.append({
            "debtor_iso3": v["Country"]["id"], "debtor": v["Country"]["value"],
            "creditor_code": v["Counterpart-Area"]["id"],
            "creditor": v["Counterpart-Area"]["value"].strip(),
            "series": v["Series"]["id"], "series_name": v["Series"]["value"],
            "year": int(v["Time"]["value"]), "value_usd": item.get("value"),
            "source": "World Bank IDS (source=6)", "source_updated": payload.get("lastupdated"),
            "fetched_at": fetched_at, "licence": "CC BY 4.0",
        })
    return rows

def creditor_matrix(rows, year, series="DT.DOD.DECT.CD"):
    """Who-owes-whom matrix for one year/series: {debtor: {creditor: value}} + ranking."""
    matrix = {}
    for r in rows:
        if r["year"] == year and r["series"] == series and r["value_usd"] is not None:
            matrix.setdefault(r["debtor_iso3"], {})[r["creditor"]] = r["value_usd"]
    ranking = sorted(
        ((d, c, val) for d, cs in matrix.items() for c, val in cs.items()),
        key=lambda x: -x[2])
    return {"year": year, "series": series, "matrix": matrix,
            "ranking": [{"debtor": d, "creditor": c, "value_usd": val,
                         "value_bn_usd": round(val / 1e9, 3)} for d, c, val in ranking]}

def shelf_record(rows):
    """Aladdin shelf/lake format: one JSONL-ready record per row, catalogue-card pointer."""
    return [{"shelf": "aladdin/world-bank-ids", "catalogue": "world-bank-ids",
             "key": f"{r['debtor_iso3']}|{r['creditor_code']}|{r['series']}|{r['year']}",
             **r} for r in rows]

def d1_budget_estimate(debtors=134, creditors=304, series=8, years=56):
    """Upper-bound row count if full matrix landed in D1; shelf-first recommended."""
    rows = debtors * creditors * series * years
    return {"rows_upper_bound": rows,
            "note": "Full matrix must stay on GitHub shelf/lake; D1 only catalogue + hot aggregates. "
                    "Budget approval required before any D1 write (survival line)."}
