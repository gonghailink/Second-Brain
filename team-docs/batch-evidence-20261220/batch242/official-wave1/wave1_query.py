"""Query prototype over wave1 shelf. Examples:
  python3 wave1_query.py --mirror China USA 2023
  python3 wave1_query.py --chokepoint "Suez Canal"
  python3 wave1_query.py --port Shanghai
"""
import gzip
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CODES = {"China": 156, "USA": 842, "Germany": 276, "Japan": 392,
         "Korea": 410, "Vietnam": 704, "World": 0}


def load(name):
    path = os.path.join(HERE, "shelf", name)
    with gzip.open(path, "rt", encoding="utf-8") as fh:
        return [json.loads(line) for line in fh]


def main(argv):
    if argv[:1] == ["--mirror"]:
        from wave1_collector import mirror_gap
        rows = load("comtrade-total-2022-2024.jsonl.gz")
        a, b, year = argv[1], argv[2], int(argv[3])
        print(json.dumps(mirror_gap(rows, CODES[a], CODES[b], year),
                         ensure_ascii=False, indent=1))
    elif argv[:1] == ["--chokepoint"]:
        rows = [r for r in load("portwatch-chokepoints-30d.jsonl.gz")
                if argv[1].lower() in r["portname"].lower()]
        rows.sort(key=lambda r: r["date"])
        for r in rows[-7:]:
            print(r["date"], r["portname"], "ships", r["n_total"],
                  "capacity", r["capacity"])
        if rows:
            avg = sum(r["n_total"] for r in rows) / len(rows)
            print(f"30d avg ships/day {avg:.1f} over {len(rows)} days")
    elif argv[:1] == ["--port"]:
        rows = [r for r in load("portwatch-ports-top20-30d.jsonl.gz")
                if argv[1].lower() in r["portname"].lower()]
        rows.sort(key=lambda r: r["date"])
        for r in rows[-7:]:
            print(r["date"], r["portname"], r["country"],
                  "portcalls", r["portcalls"], "import", r["import"],
                  "export", r["export"])
        if not rows:
            print("not in top20 shelf sample")
    else:
        print(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
