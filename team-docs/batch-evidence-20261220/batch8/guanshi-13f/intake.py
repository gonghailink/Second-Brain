#!/usr/bin/env python3
"""观势13F入卡: 原始行校验+按资产聚合->评分卡inst_13f维度。缺数标待补不编分。"""
import csv, json, sys
from collections import defaultdict
from datetime import date
REQ=["asset","ticker","filer_name","period_end","filed_date","shares","value_usd","shares_prev","action","source_url","source_tag"]
ACTIONS={"new","increase","decrease","exit","hold"}
def validate(row,ln):
    errs=[]
    for f in REQ:
        if not str(row.get(f,"")).strip(): errs.append(f"line{ln}:{f}必填空")
    if errs: return errs
    try:
        pe=date.fromisoformat(row["period_end"]); fd=date.fromisoformat(row["filed_date"])
        if fd<pe: errs.append(f"line{ln}:filed_date<period_end")
    except ValueError: errs.append(f"line{ln}:日期非YYYY-MM-DD")
    try:
        sh=float(row["shares"]); prev=float(row["shares_prev"]); val=float(row["value_usd"])
        if sh<0 or prev<0 or val<0: errs.append(f"line{ln}:股数/市值负数")
    except ValueError:
        errs.append(f"line{ln}:股数/市值非数字"); return errs
    a=row["action"].strip()
    if a not in ACTIONS: errs.append(f"line{ln}:action={a}不在{ACTIONS}")
    else:
        ok={"new":prev==0 and sh>0,"exit":sh==0 and prev>0,"increase":sh>prev>0,
            "decrease":0<sh<prev,"hold":sh==prev>0}[a]
        if not ok: errs.append(f"line{ln}:action={a}与shares={sh}/prev={prev}不一致")
    return errs
def aggregate(rows):
    by=defaultdict(list)
    for r in rows: by[r["asset"]].append(r)
    out=[]
    for asset,rs in sorted(by.items()):
        sh=sum(float(r["shares"]) for r in rs); prev=sum(float(r["shares_prev"]) for r in rs)
        new=sum(1 for r in rs if r["action"]=="new"); ex=sum(1 for r in rs if r["action"]=="exit")
        chg=(sh-prev)/prev if prev>0 else 0.3
        score=max(0.0,min(100.0,50+chg*100+(new-ex)*5))
        out.append({"asset":asset,"inst_13f":round(score,1),"filers":len(rs),
                    "net_change_pct":round(chg*100,1),"new":new,"exit":ex,
                    "source":f"13F {len(rs)}家 period={max(r['period_end'] for r in rs)}"})
    return out
def run(path,out_path=None):
    with open(path,newline="",encoding="utf-8") as f: rows=list(csv.DictReader(f))
    errs=[]
    for i,r in enumerate(rows,2): errs+=validate(r,i)
    if errs:
        print(json.dumps({"verdict":"不过","errors":errs},ensure_ascii=False,indent=1)); return 1
    if not rows:
        print(json.dumps({"verdict":"待补","note":"无13F行,inst_13f留空不编分"},ensure_ascii=False)); return 0
    agg=aggregate(rows)
    print(json.dumps({"verdict":"过","assets":agg},ensure_ascii=False,indent=1))
    if out_path:
        with open(out_path,"w",newline="",encoding="utf-8") as f:
            w=csv.DictWriter(f,fieldnames=["asset","inst_13f","source"]); w.writeheader()
            for a in agg: w.writerow({k:a[k] for k in ("asset","inst_13f","source")})
    return 0
def self_test():
    base=dict(asset="TEST",ticker="TST",filer_name="F1",filer_cik="0001",period_end="2026-09-30",
              filed_date="2026-11-14",shares="120",value_usd="12000",shares_prev="100",
              action="increase",source_url="https://example.invalid/13f",source_tag="合成夹具非真实")
    assert validate(base,2)==[]
    assert validate(base|{"action":"exit"},3), "action不一致应拒"
    assert validate(base|{"source_url":""},4), "无来源应拒"
    assert validate(base|{"filed_date":"2026-09-01"},5), "申报早于报告期应拒"
    agg=aggregate([base,base|{"filer_name":"F2","shares":"50","shares_prev":"0","action":"new"}])
    # sh=170 prev=100 chg=70% -> 50+70+5=125 clamp100
    assert agg[0]["inst_13f"]==100.0 and agg[0]["filers"]==2, agg
    agg2=aggregate([base|{"shares":"80","action":"decrease"}])
    assert agg2[0]["inst_13f"]==30.0, agg2  # 50-20
    print("SELF_TEST PASS 6/6",agg)
if __name__=="__main__":
    if "--self-test" in sys.argv: self_test()
    else: sys.exit(run(sys.argv[1] if len(sys.argv)>1 else "template_13f.csv",
                       sys.argv[2] if len(sys.argv)>2 else None))
