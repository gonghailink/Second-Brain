"""Query prototype: --eurostat EA20 | --pop CHN | --temp 2024 | --oni | --co2 | --sanctions <kw>"""
import argparse, gzip, json
from pathlib import Path
SHELF = Path(__file__).parent / "shelf"
def load(fn):
    with gzip.open(SHELF / fn, "rt", encoding="utf-8") as f: return [json.loads(x) for x in f]
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--eurostat"); ap.add_argument("--pop"); ap.add_argument("--temp", type=int)
    ap.add_argument("--oni", action="store_true"); ap.add_argument("--co2", action="store_true")
    ap.add_argument("--sanctions")
    a = ap.parse_args()
    if a.eurostat:
        for r in load("eurostat-hicp-unemp.jsonl.gz"):
            if r["geo"] == a.eurostat: print(r["indicator"], r["period"], r["value"], "|", r["conflict_label"])
    if a.pop:
        for r in load("un-wpp2024-population.jsonl.gz"):
            if r["iso3"] == a.pop and r["year"] in (2000, 2010, 2020, 2024, 2030, 2050):
                print(r["location"], r["year"], r["pop_total_thousands"], "千人", "预测" if r["is_forecast"] else "", "|", r["conflict_label"])
    if a.temp:
        for r in load("noaa-climate.jsonl.gz"):
            if r["indicator"] == "global_temp_anomaly_c" and r["year"] == a.temp:
                print("全球温距平", a.temp, r["value"], "°C (1901-2000基期) |", r["conflict_label"])
    if a.oni:
        rows = [r for r in load("noaa-climate.jsonl.gz") if r["indicator"] == "oni_anom_c"]
        for r in rows[-6:]: print("ONI", r["season"], r["year"], r["value"])
    if a.co2:
        rows = [r for r in load("noaa-climate.jsonl.gz") if r["indicator"] == "co2_mauna_loa_ppm"]
        for r in rows[-3:]: print("CO2 Mauna Loa", r["year"], r["month"], r["value"], "ppm")
    if a.sanctions:
        hits = [r for r in load("un-sc-sanctions.jsonl.gz") if a.sanctions.lower() in (r["name"] or "").lower()]
        print(f"UN安理会名单命中 {len(hits)} (EU名单待补:官方入口机器人墙)")
        for r in hits[:10]: print(r["kind"], r["name"], r["reference"], r["listed_on"], "|", r["conflict_label"])
if __name__ == "__main__":
    main()
