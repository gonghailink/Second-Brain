"""Query sample over wave2c shelf; output always carries conflict label."""
import argparse, gzip, json
from pathlib import Path
SHELF = Path(__file__).parent / "shelf"
def load(name):
    with gzip.open(SHELF / name, "rt", encoding="utf-8") as f:
        return [json.loads(l) for l in f]
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dsr", metavar="CTY"); ap.add_argument("--debtsec", action="store_true")
    ap.add_argument("--ilo", metavar="CTY"); ap.add_argument("--sec", metavar="TICKER")
    a = ap.parse_args()
    if a.dsr:
        rows = [r for r in load("bis-dsr.jsonl.gz") if r["country"] == a.dsr and r["borrowers"] == "P"]
        r = max(rows, key=lambda x: x["period"])
        print(f"{a.dsr} BIS DSR private {r['period']} = {r['value_pct']}% of income [{r['conflict_label']}]")
    if a.debtsec:
        rows = [r for r in load("bis-debt-sec.jsonl.gz") if r["measure"] == "I"
                and r["sector_imm"] == "1" and r["sector_ult"] == "1" and r["issue_cur_group"] == "A"]
        r = max(rows, key=lambda x: x["period"])
        print(f"BIS intl debt securities outstanding {r['period']} = ${r['value_usd_mn']/1e6:.2f}tn [{r['conflict_label']}]")
    if a.ilo:
        for ind in ["unemployment_rate_pct", "employment_population_ratio_pct"]:
            rows = [r for r in load("ilo-employment.jsonl.gz") if r["country"] == a.ilo and r["indicator"] == ind]
            r = max(rows, key=lambda x: x["year"])
            print(f"{a.ilo} ILO {ind} {r['year']} = {r['value_pct']}% [{r['conflict_label']}]")
    if a.sec:
        for concept in ["Assets", "NetIncomeLoss"]:
            rows = [r for r in load("sec-edgar-sample.jsonl.gz") if r["ticker"] == a.sec and r["concept"] == concept]
            if rows:
                r = max(rows, key=lambda x: x["end"])
                print(f"{a.sec} {concept} FY{r['fy']} end {r['end']} = ${r['value_usd']/1e9:.1f}bn accn {r['accn']} [{r['conflict_label']}]")
if __name__ == "__main__":
    main()
