import argparse, gzip, json
from pathlib import Path
SHELF = Path(__file__).parent / "shelf"
def load(name):
    with gzip.open(SHELF / name, "rt", encoding="utf-8") as f:
        return [json.loads(l) for l in f]
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source"); ap.add_argument("--catalogue", action="store_true")
    a = ap.parse_args()
    if a.catalogue:
        rows = load("ecmwf-cds-catalogue.jsonl.gz")
        print(f"ecmwf CDS collections: {len(rows)}")
        for r in rows[:10]: print(r["collection_id"], "|", r["title"], "|", r["conflict_label"])
        return
    for r in load("wave3-probe-registry.jsonl.gz"):
        if a.source and r["registry_id"] != a.source: continue
        print(r["registry_id"], r["access_class"], "http=", r["probe"].get("http"),
              "collectable_now=", r["collectable_now"], "|", r["conflict_label"], "| next:", r["next_step"])
if __name__ == "__main__": main()
