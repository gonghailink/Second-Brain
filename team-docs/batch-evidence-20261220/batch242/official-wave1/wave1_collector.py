"""Official data wave 1: UN Comtrade (preview) + IMF PortWatch.

Classification: Aladdin collection source. Structured hard data -> shelf ->
catalogue card -> Guanshi. Semantic engine only cross-checks text; user
multi-source socket is an exit, not this entry.

Conflict rules (batch241 map):
- Comtrade global mirror vs China Customs first-hand: same flow, two numbers,
  labelled separately, never merged (mirror gap is evidence, not error to hide).
- WTO totals not collected here (tariff/rules only, wave 2, key required).
- PortWatch vessel flow vs SCFI freight price vs IMO registry: three faces,
  labelled separately, none substitutes another.
- PortWatch China ports vs MOT throughput: cross-check pair, not merged.

Keys: Comtrade full API / WTO / EIA need free keys. Registered only in README;
no registration, no key values in files/logs (credential discipline).
"""
import gzip
import hashlib
import json
import os
import time
import urllib.parse
import urllib.request

UA = {"User-Agent": "NexusPrime/1.0"}
COMTRADE_PREVIEW = "https://comtradeapi.un.org/public/v1/preview/C/A/HS"
PORTWATCH = "https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services"

# reporter/partner sample: China, USA, Germany, Japan, Korea, Vietnam + World(0)
COUNTRIES = {156: "China", 842: "USA", 276: "Germany", 392: "Japan",
             410: "Korea", 704: "Vietnam", 0: "World"}


def fetch_json(url, retries=3, timeout=90):
    last = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                raw = r.read()
            return json.loads(raw), len(raw)
        except Exception as e:  # retry transient failures, then raise
            last = e
            if attempt + 1 < retries:
                time.sleep(1.5 * (attempt + 1))
    raise last


def comtrade_url(year, codes=None):
    codes = codes or [c for c in COUNTRIES if c != 0]
    q = urllib.parse.urlencode({
        "reporterCode": ",".join(str(c) for c in codes),
        "period": year,  # preview: maximum 1 period per call (verified 400)
        "partnerCode": ",".join(str(c) for c in codes + [0]),
        "cmdCode": "TOTAL", "flowCode": "X,M"})
    return COMTRADE_PREVIEW + "?" + q


def normalize_comtrade(rows):
    out = []
    for r in rows:
        if r["reporterCode"] == r["partnerCode"]:
            continue
        out.append({
            "source": "un-comtrade-preview", "year": r["refYear"],
            "reporter_code": r["reporterCode"],
            "reporter": COUNTRIES.get(r["reporterCode"], str(r["reporterCode"])),
            "partner_code": r["partnerCode"],
            "partner": COUNTRIES.get(r["partnerCode"], str(r["partnerCode"])),
            "flow": r["flowCode"], "cmd": r["cmdCode"],
            "primary_value_usd": r.get("primaryValue"),
            "fob_usd": r.get("fobvalue"), "cif_usd": r.get("cifvalue"),
            "valuation": "FOB" if r["flowCode"] == "X" else "CIF(primary)",
            "conflict_label": "comtrade-mirror; customs-cn separate, do not merge",
        })
    return out


def mirror_gap(rows, a_code, b_code, year):
    """A exports to B (A-reported FOB) vs B imports from A (B-reported CIF/FOB).
    Returns both numbers + gap%; never merges into one 'true' value."""
    def find(rep, par, flow):
        for r in rows:
            if (r["reporter_code"], r["partner_code"], r["flow"], r["year"]) == (rep, par, flow, year):
                return r
        return None
    exp = find(a_code, b_code, "X")
    imp = find(b_code, a_code, "M")
    if not exp or not imp:
        return None
    ev, iv = exp["primary_value_usd"], imp["primary_value_usd"]
    return {"year": year, "exporter": exp["reporter"], "importer": imp["reporter"],
            "export_reported_usd": ev, "import_reported_usd": iv,
            "import_fob_usd": imp.get("fob_usd"),
            "gap_pct_vs_export": round((iv - ev) / ev * 100, 2) if ev else None,
            "note": "mirror pair, CIF/FOB + timing + re-export; label separately"}


def portwatch_url(service, where, out_fields="*", order="date DESC", count=10000):
    q = urllib.parse.urlencode({
        "where": where, "outFields": out_fields, "orderByFields": order,
        "resultRecordCount": count, "returnGeometry": "false", "f": "json"})
    return f"{PORTWATCH}/{service}/FeatureServer/0/query?" + q


def normalize_portwatch(features, kind):
    out = []
    for f in features:
        a = dict(f["attributes"])
        a.pop("ObjectId", None)
        a["source"] = "imf-portwatch"
        a["kind"] = kind
        a["conflict_label"] = ("portwatch-flow; scfi-price/imo-registry separate"
                               if kind == "chokepoint" else
                               "portwatch-portcalls; mot-cn throughput separate")
        out.append(a)
    return out


def write_shelf(path, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with gzip.open(path, "wt", encoding="utf-8") as fh:
        for r in rows:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    raw = open(path, "rb").read()
    return {"file": os.path.basename(path), "rows": len(rows),
            "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}


def live_pull(shelf_dir):
    stats = {}
    # Comtrade: 2022-2024, one preview call per year
    rows, raw_bytes, calls = [], 0, 0
    for year in (2022, 2023, 2024):
        d, n = fetch_json(comtrade_url(year))
        calls += 1
        raw_bytes += n
        rows += normalize_comtrade(d.get("data", []))
        time.sleep(0.5)
    stats["comtrade"] = write_shelf(os.path.join(shelf_dir, "comtrade-total-2022-2024.jsonl.gz"), rows)
    stats["comtrade"].update(calls=calls, raw_bytes=raw_bytes)
    stats["mirror_chn_usa"] = [mirror_gap(rows, 156, 842, y) for y in (2022, 2023, 2024)]

    # PortWatch chokepoints: last 30 days available (discover max date first)
    d, _ = fetch_json(portwatch_url("Daily_Chokepoints_Data", "1=1", "date", "date DESC", 1))
    max_date = d["features"][0]["attributes"]["date"]
    # 30-day window ending at max_date
    import datetime
    end = datetime.date.fromisoformat(max_date)
    start = end - datetime.timedelta(days=29)
    d, n = fetch_json(portwatch_url(
        "Daily_Chokepoints_Data", f"date>='{start}' AND date<='{end}'",
        "*", "date DESC,portname", 10000))
    choke = normalize_portwatch(d.get("features", []), "chokepoint")
    stats["chokepoints"] = write_shelf(os.path.join(shelf_dir, "portwatch-chokepoints-30d.jsonl.gz"), choke)
    stats["chokepoints"].update(raw_bytes=n, window=f"{start}..{end}",
                                places=len({r['portid'] for r in choke}))

    # PortWatch ports: top-20 by portcalls on latest date, then their 30d history
    d, _ = fetch_json(portwatch_url("Daily_Ports_Data", "1=1", "date", "date DESC", 1))
    pmax = d["features"][0]["attributes"]["date"]
    d, _ = fetch_json(portwatch_url(
        "Daily_Ports_Data", f"date='{pmax}'", "portid,portname,country,ISO3,portcalls",
        "portcalls DESC", 20))
    top = [f["attributes"] for f in d.get("features", [])]
    ids = ",".join("'%s'" % t["portid"] for t in top)
    pend = datetime.date.fromisoformat(pmax)
    pstart = pend - datetime.timedelta(days=29)
    d, n = fetch_json(portwatch_url(
        "Daily_Ports_Data",
        f"portid IN ({ids}) AND date>='{pstart}' AND date<='{pend}'",
        "*", "date DESC,portname", 1000))
    ports = normalize_portwatch(d.get("features", []), "port")
    # ports service maxRecordCount=1000; page if needed
    offset = len(ports)
    while d.get("exceededTransferLimit"):
        url = portwatch_url("Daily_Ports_Data",
                            f"portid IN ({ids}) AND date>='{pstart}' AND date<='{pend}'",
                            "*", "date DESC,portname", 1000) + f"&resultOffset={offset}"
        d, n2 = fetch_json(url)
        n += n2
        batch = normalize_portwatch(d.get("features", []), "port")
        ports += batch
        offset += len(batch)
        if not batch:
            break
    stats["ports"] = write_shelf(os.path.join(shelf_dir, "portwatch-ports-top20-30d.jsonl.gz"), ports)
    stats["ports"].update(raw_bytes=n, window=f"{pstart}..{pend}", top20=top)
    return stats


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    t0 = time.time()
    stats = live_pull(os.path.join(here, "shelf"))
    stats["elapsed_s"] = round(time.time() - t0, 2)
    with open(os.path.join(here, "shelf", "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(stats, fh, ensure_ascii=False, indent=1)
    print(json.dumps(stats, ensure_ascii=False, indent=1))
