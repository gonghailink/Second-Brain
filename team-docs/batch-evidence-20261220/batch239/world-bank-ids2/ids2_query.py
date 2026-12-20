"""Query prototype over IDS shelf shards: by debtor / creditor / year.
Usage: python3 ids2_query.py --creditor China --year 2024 --top 10
       python3 ids2_query.py --debtor PAK --year 2024 --top 10
       python3 ids2_query.py --debtor PAK --creditor China   (history via WLD shard only for totals;
       creditor history needs matrix shards per year - see README gap)
"""
import argparse, glob, json, os
from ids2_collector import query_shelf

here = os.path.dirname(os.path.abspath(__file__))
p = argparse.ArgumentParser()
p.add_argument("--debtor"); p.add_argument("--creditor")
p.add_argument("--year", type=int); p.add_argument("--series", default="DT.DOD.DECT.CD")
p.add_argument("--top", type=int, default=20)
p.add_argument("--include-aggregates", action="store_true")
a = p.parse_args()
paths = sorted(glob.glob(os.path.join(here, "shelf", "*.jsonl.gz")))
rows = query_shelf(paths, debtor=a.debtor, creditor=a.creditor, year=a.year,
                   series=a.series, top=a.top, include_aggregates=a.include_aggregates)
for r in rows:
    val = f"{r['value']:,.2f} %" if r['series'].endswith('.ZS') else f"{r['value']/1e9:,.3f} bn USD"
    print(f"{r['year']} {r['debtor']:4s} {r['debtor_name'][:28]:28s} <- "
          f"{r['creditor'][:28]:28s} {r['series']} {val}")
print(f"-- {len(rows)} rows (shelf shards: {[os.path.basename(x) for x in paths]})")
