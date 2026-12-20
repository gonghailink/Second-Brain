"""Query prototype over wave2 shelf. Usage:
--oecd USA | --who CHN | --quake 6.0 | --unhcr DEU | --unhcr-global 2023"""
import argparse, gzip, json
from pathlib import Path
SHELF = Path(__file__).parent / "shelf"

def load(name):
    with gzip.open(SHELF / name, "rt", encoding="utf-8") as f:
        return [json.loads(x) for x in f]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--oecd"); ap.add_argument("--who")
    ap.add_argument("--quake", type=float); ap.add_argument("--unhcr")
    ap.add_argument("--unhcr-global", type=int)
    a = ap.parse_args()
    if a.oecd:
        rows = [r for r in load("oecd-cli-2023plus.jsonl.gz") if r["area"] == a.oecd and r["measure"] == "LI"]
        for r in sorted(rows, key=lambda x: x["period"])[-6:]:
            print(r["area"], r["measure"], r["period"], r["value"], "|", r["conflict_label"])
    elif a.who:
        rows = [r for r in load("who-gho-2015plus.jsonl.gz") if r["country"] == a.who]
        for ind in sorted({r["indicator_name"] for r in rows}):
            sub = sorted([r for r in rows if r["indicator_name"] == ind], key=lambda x: x["year"])
            if sub: print(a.who, ind, sub[-1]["year"], sub[-1]["value"], "|", sub[-1]["conflict_label"])
    elif a.quake is not None:
        rows = sorted([r for r in load("usgs-quake-m45-90d.jsonl.gz") if (r["mag"] or 0) >= a.quake],
                      key=lambda x: -x["mag"])
        print(f"M>={a.quake} count={len(rows)}")
        for r in rows[:5]: print(r["mag"], r["place"], r["event_id"])
    elif a.unhcr:
        rows = [r for r in load("unhcr-population.jsonl.gz") if r["scope"] == "coa" and r["coa"] == a.unhcr]
        for r in sorted(rows, key=lambda x: x["year"]):
            print(a.unhcr, r["year"], "refugees", r["refugees"], "asylum", r["asylum_seekers"], "|", r["conflict_label"])
    elif a.unhcr_global:
        for r in load("unhcr-population.jsonl.gz"):
            if r["scope"] == "global" and r["year"] == a.unhcr_global:
                print("global", r["year"], "refugees", r["refugees"], "idps", r["idps"], "stateless", r["stateless"])

if __name__ == "__main__":
    main()
