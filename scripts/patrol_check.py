#!/usr/bin/env python3
"""CI queued 巡检回执校验（图纸行:CI，只本地）。

承 QUEUED-FIRST-CHECK A-D：输入主席同窗回读 JSON，只校验不对平冒充、
不联网、不处置。缺字段判待补；数对不平/形态漂移判不过；截断未列判待补。
回执形态见 RECEIPT_FIELDS。退出 0 过 / 1 不过或待补 / 2 读不了。
"""
import argparse, json, sys
from pathlib import Path
RECEIPT_FIELDS=("trigger","patrol_conclusion","retry_conclusion","duration_seconds","summary_title","summary_columns","patrol_total","independent_total","patrol_longest","independent_longest","patrol_warn","independent_warn","patrol_alert","independent_alert","annotations","table_rows","ok_annotations","disposition_trace")
def _int(v): return isinstance(v,int) and not isinstance(v,bool)
def check(r):
    if not isinstance(r,dict): return {"verdict":"invalid","items":{},"errors":["receipt_not_object"]}
    items={}; errors=[]
    def put(k,v):
        items[k]=v
        if v=="fail": errors.append(k)
    missing=[k for k in RECEIPT_FIELDS if k not in r]
    put("A1_trigger","pending" if "trigger" in missing else ("pass" if r["trigger"]=="schedule" else "fail"))
    put("A2_patrol","pending" if "patrol_conclusion" in missing else ("pass" if r["patrol_conclusion"]=="success" else "fail"))
    put("A3_retry","pending" if "retry_conclusion" in missing else ("pass" if r["retry_conclusion"] in ("success","skipped","failure","cancelled") else "fail"))
    d=r.get("duration_seconds")
    put("A4_duration","pending" if d is None else ("pass" if _int(d) and 0<=d<=300 else "fail"))
    put("A5_summary","pending" if "summary_title" in missing else ("pass" if r["summary_title"]=="## CI queued patrol (alarm only)" else "fail"))
    put("A6_columns","pending" if "summary_columns" in missing else ("pass" if r["summary_columns"]==["run","branch","sha","queued minutes","level"] else "fail"))
    pt,it=r.get("patrol_total"),r.get("independent_total")
    if not _int(pt) or not _int(it): put("B1_total","pending")
    else: put("B1_total","pass" if abs(pt-it)<=2 else "fail")
    for key,a,b in [("B2_longest","patrol_longest","independent_longest"),("B3_warn","patrol_warn","independent_warn"),("B4_alert","patrol_alert","independent_alert")]:
        x,y=r.get(a),r.get(b)
        if not _int(x) or not _int(y): put(key,"pending")
        elif _int(pt) and pt>100 and key!="B2_longest": put(key,"pending")  # truncated unlisted
        else: put(key,"pass" if x==y else "fail")
    ann,w,al=r.get("annotations"),r.get("patrol_warn"),r.get("patrol_alert")
    put("B5_annotations","pending" if not all(_int(x) for x in (ann,w,al)) else ("pass" if ann==w+al else "fail"))
    rows=r.get("table_rows")
    put("B6_rows","pending" if not _int(rows) or not _int(pt) else ("pass" if rows==min(pt,100) else "fail"))
    oa=r.get("ok_annotations")
    put("C1_ok_no_annotation","pending" if oa is None else ("pass" if oa==0 else "fail"))
    dt=r.get("disposition_trace")
    put("C5_no_disposition","pending" if dt is None else ("pass" if dt is False else "fail"))
    if pt==0:
        # empty queue valid sample; warn/alert forms pending, not fail
        for k in ("B3_warn","B4_alert"):
            if items[k]=="pass": items[k]="pending"
    vals=list(items.values())
    verdict="fail" if "fail" in vals else ("pending" if "pending" in vals else "pass")
    return {"verdict":verdict,"items":items,"missing":missing,"errors":errors,"price":None}
def main(argv=None):
    p=argparse.ArgumentParser(); p.add_argument("--fixture"); a=p.parse_args(argv)
    if not a.fixture:
        print(json.dumps({"mode":"dry-run-no-network","fields":list(RECEIPT_FIELDS)},ensure_ascii=False)); return 0
    try: r=json.loads(Path(a.fixture).read_text())
    except Exception as e: print(f"unreadable: {e}",file=sys.stderr); return 2
    out=check(r); print(json.dumps(out,ensure_ascii=False,sort_keys=True))
    return 0 if out["verdict"]=="pass" else 1
if __name__=="__main__": raise SystemExit(main())
