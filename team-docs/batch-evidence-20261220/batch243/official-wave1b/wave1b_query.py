import argparse, gzip, json
from collections import Counter
from pathlib import Path
SHELF = Path(__file__).parent / "shelf"
def load(name):
    with gzip.open(SHELF / name, "rt", encoding="utf-8") as f:
        return [json.loads(l) for l in f]
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--grain", nargs=3, metavar=("COMMODITY", "COUNTRY", "YEAR"))
    ap.add_argument("--ofac-program", metavar="PROGRAM")
    ap.add_argument("--ofac-search", metavar="NAME")
    ap.add_argument("--ffpi-latest", action="store_true")
    a = ap.parse_args()
    if a.grain:
        c, country, year = a.grain
        for r in load("usda-psd-grains-2020plus.jsonl.gz"):
            if r["commodity"].lower() == c.lower() and r["country"].lower() == country.lower() and r["market_year"] == int(year):
                print(r["attribute"], r["value"], r["unit"], "|", r["conflict_label"])
    if a.ofac_program:
        rows = [r for r in load("ofac-sdn.jsonl.gz") if a.ofac_program.upper() in r["program"].upper()]
        print(a.ofac_program, len(rows), Counter(r["type"] for r in rows))
    if a.ofac_search:
        for r in load("ofac-sdn.jsonl.gz"):
            if a.ofac_search.upper() in r["name"].upper():
                print(r["ent_num"], r["name"], r["type"], r["program"])
    if a.ffpi_latest:
        rows = load("fao-ffpi.jsonl.gz")
        print(rows[-1] if rows else "no ffpi rows")
if __name__ == "__main__":
    main()
