"""Official wave2 tail: BIS debt securities + DSR expansion, ILO employment, SEC EDGAR sample.
Classification: Aladdin collection source (registry batch244). Semantic = verification side-road.
Conflict constitution: Bawei arbitrates above engines; engine rows never pose as Bawei verdicts.
Calibres never merge: BIS securities outstanding != WB IDS loans != BIS DSR ratio;
ILO modelled estimates != national LFS survey; SEC XBRL structured (Aladdin) != filing text (semantic).
"""
import csv, gzip, hashlib, io, json, time, urllib.request
from pathlib import Path

BASE = Path(__file__).parent
SHELF = BASE / "shelf"
REGISTRY = BASE.parent.parent / "batch244" / "source-alignment" / "source-registry.json"
UA = {"User-Agent": "NexusPrime/1.0 research admin@333200.xyz"}
REG_IDS = {"bis-tc", "bis-ids-sec", "ilo", "sec-edgar"}

def fetch(url, accept="text/csv", timeout=180):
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

def collect_bis_dsr():
    rows, meta = [], {}
    for borrowers in ["P", "H", "N"]:
        url = (f"https://stats.bis.org/api/v2/data/dataflow/BIS/WS_DSR/1.0/Q..{borrowers}"
               "?startPeriod=2015&format=csv")
        status, blob = fetch(url)
        meta[borrowers] = {"http": status, "raw_bytes": len(blob)}
        for r in csv.DictReader(io.StringIO(blob.decode("utf-8", "replace"))):
            if r["OBS_VALUE"]:
                rows.append({"registry_id": "bis-tc", "source": "bis-dsr",
                    "calibre": "bis-dsr-ratio-pct-income",
                    "conflict_label": "bis-dsr debt-service/income ratio; WS_TC credit/GDP and WB-IDS/IMF-WEO separate, do not merge",
                    "do_not_merge_with": ["bis-tc-credit-gdp", "wb-ids", "imf-weo"],
                    "country": r["BORROWERS_CTY"], "borrowers": r["DSR_BORROWERS"],
                    "title": r["TITLE_TS"], "period": r["TIME_PERIOD"],
                    "value_pct": float(r["OBS_VALUE"]), "unit_measure": r["UNIT_MEASURE"]})
    return rows, meta

def collect_bis_debt_sec():
    # WS_DEBT_SEC2_PUB (registry entry name WS_DEBT_SEC2 corrected: _PUB is the public dataflow)
    key = "Q.3P.3P............."
    url = (f"https://stats.bis.org/api/v2/data/dataflow/BIS/WS_DEBT_SEC2_PUB/1.0/{key}"
           "?startPeriod=2015&format=csv")
    status, blob = fetch(url)
    rows, raw = [], 0
    for r in csv.DictReader(io.StringIO(blob.decode("utf-8", "replace"))):
        raw += 1
        # clean totals only: international market, all issue types/currencies/maturities/rates
        if not (r["MARKET"] == "C" and r["ISSUE_TYPE"] == "A" and r["ISSUE_CUR"] == "TO1"
                and r["ISSUE_OR_MAT"] == "A" and r["ISSUE_RE_MAT"] == "A"
                and r["ISSUE_RATE"] == "A" and r["ISSUE_RISK"] == "A" and r["ISSUE_COL"] == "A"
                and r["OBS_VALUE"]):
            continue
        rows.append({"registry_id": "bis-ids-sec", "source": "bis-debt-sec2-pub",
            "calibre": "bis-intl-debt-securities-usd-mn",
            "conflict_label": "bis securities outstanding/issuance; WB-IDS loan matrix complementary, do not merge",
            "do_not_merge_with": ["wb-ids", "imf-weo"],
            "issuer_res": r["ISSUER_RES"], "issuer_nat": r["ISSUER_NAT"],
            "sector_imm": r["ISSUER_BUS_IMM"], "sector_ult": r["ISSUER_BUS_ULT"],
            "market": r["MARKET"], "issue_cur_group": r["ISSUE_CUR_GROUP"], "measure": r["MEASURE"], "period": r["TIME_PERIOD"],
            "value_usd_mn": float(r["OBS_VALUE"]), "unit_mult": r["UNIT_MULT"]})
    return rows, {"http": status, "raw_bytes": len(blob), "raw_rows": raw}

def collect_ilo():
    rows, meta = [], {}
    flows = {"DF_UNE_2EAP_SEX_AGE_RT": "unemployment_rate_pct",
             "DF_EMP_2WAP_SEX_AGE_RT": "employment_population_ratio_pct"}
    for flow, name in flows.items():
        url = f"https://sdmx.ilo.org/rest/data/ILO,{flow},1.0/all?startPeriod=2015&endPeriod=2025"
        try:
            status, blob = fetch(url)
        except Exception as e:
            meta[flow] = {"error": str(e)}; continue
        meta[flow] = {"http": status, "raw_bytes": len(blob)}
        for r in csv.DictReader(io.StringIO(blob.decode("utf-8", "replace"))):
            if r.get("SEX") == "SEX_T" and r.get("AGE") == "AGE_YTHADULT_YGE15" and r.get("OBS_VALUE"):
                rows.append({"registry_id": "ilo", "source": "ilo-sdmx-modelled",
                    "calibre": "ilo-modelled-estimate-pct",
                    "conflict_label": "ilo modelled estimate; national LFS survey separate, do not merge; future years are projections (excluded >2025)",
                    "do_not_merge_with": ["national-lfs", "bls-bea"],
                    "indicator": name, "country": r["REF_AREA"], "year": int(r["TIME_PERIOD"]),
                    "value_pct": float(r["OBS_VALUE"]), "obs_status": r.get("OBS_STATUS"),
                    "source_note": r.get("SOURCE")})
    return rows, meta

def collect_sec():
    companies = {"AAPL": 320193, "MSFT": 789019, "NVDA": 1045810, "AMZN": 1018724, "JPM": 19617}
    concepts = ["Assets", "Liabilities", "StockholdersEquity", "NetIncomeLoss",
                "CashAndCashEquivalentsAtCarryingValue",
                "RevenueFromContractWithCustomerExcludingAssessedTax"]
    rows, meta = [], {}
    for ticker, cik in companies.items():
        for concept in concepts:
            url = f"https://data.sec.gov/api/xbrl/companyconcept/CIK{cik:010d}/us-gaap/{concept}.json"
            try:
                status, blob = fetch(url, accept="application/json")
            except Exception as e:
                meta[f"{ticker}:{concept}"] = {"error": str(e)}; continue
            d = json.loads(blob)
            seen = set()
            for unit, vals in d.get("units", {}).items():
                for v in vals:
                    if v.get("form") != "10-K" or v.get("fp") != "FY":
                        continue
                    if v["end"] < "2015-01-01":
                        continue
                    k = (v["end"], v.get("accn"))
                    if k in seen:
                        continue
                    seen.add(k)
                    rows.append({"registry_id": "sec-edgar", "source": "sec-edgar-xbrl",
                        "calibre": "sec-xbrl-us-gaap-usd",
                        "conflict_label": "sec XBRL structured (Aladdin); filing full text = semantic engine, same source two faces, do not double-collect",
                        "do_not_merge_with": ["semantic-legal"],
                        "ticker": ticker, "cik": cik, "entity": d.get("entityName"),
                        "concept": concept, "unit": unit, "end": v["end"],
                        "fy": v.get("fy"), "form": v["form"], "filed": v.get("filed"),
                        "accn": v.get("accn"), "value_usd": v["val"]})
            meta[f"{ticker}:{concept}"] = {"http": status, "raw_bytes": len(blob)}
            time.sleep(0.15)  # SEC fair access
    return rows, meta

def main():
    SHELF.mkdir(exist_ok=True)
    t0 = time.time(); manifest = {"collected": "2026-12-20", "shelves": [], "meta": {}}
    for name, fn, fname in [("bis_dsr", collect_bis_dsr, "bis-dsr.jsonl.gz"),
                            ("bis_debt_sec", collect_bis_debt_sec, "bis-debt-sec.jsonl.gz"),
                            ("ilo", collect_ilo, "ilo-employment.jsonl.gz"),
                            ("sec", collect_sec, "sec-edgar-sample.jsonl.gz")]:
        rows, meta = fn()
        conflict_audit(rows)
        manifest["shelves"].append(write_shelf(fname, rows))
        manifest["meta"][name] = meta
        print(name, len(rows))
    manifest["elapsed_s"] = round(time.time() - t0, 2)
    (SHELF / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(manifest["shelves"], ensure_ascii=False), manifest["elapsed_s"], "s")

if __name__ == "__main__":
    main()
