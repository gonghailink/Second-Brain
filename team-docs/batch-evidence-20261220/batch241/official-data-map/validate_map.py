#!/usr/bin/env python3
import csv, json, pathlib, sys
base = pathlib.Path(__file__).parent
d = json.loads((base/"official-data-map.json").read_text())
e = d["entries"]; errs = []
if d["count"] != len(e): errs.append("count mismatch")
ids = [x["id"] for x in e]
if len(ids) != len(set(ids)): errs.append("duplicate id")
req = ["domain","institution","dataset","value_use","hard_level","entry","key_required","frequency","coverage","licence","wave","existing_status","conflict_check","probe"]
for x in e:
    for k in req:
        if x.get(k) in (None, ""): errs.append(f"{x['id']} missing {k}")
    if x["wave"] not in (1,2,3): errs.append(f"{x['id']} bad wave")
    if x["hard_level"] not in "ABCD": errs.append(f"{x['id']} bad hard_level")
domains = {"宏观债务","贸易海关","能源","航运航空","农业粮食","金融市场","人口就业","健康","气候气象","工业科技","地矿","制裁法规"}
if {x["domain"] for x in e} != domains: errs.append("domain set mismatch")
probe200 = [x for x in e if x["probe"].startswith("200")]
if len(probe200) < 15: errs.append(f"probe200 {len(probe200)} <15")
rows = list(csv.DictReader(open(base/"official-data-map.csv")))
if len(rows) != len(e): errs.append("csv rows mismatch")
if [r["id"] for r in rows] != ids: errs.append("csv id order mismatch")
# 已采必须带冲突检查,全新第一波必须有入口
for x in e:
    if x["existing_status"].startswith("已采") and len(x["conflict_check"]) < 8: errs.append(f"{x['id']} conflict too thin")
waves={w:sum(1 for x in e if x["wave"]==w) for w in (1,2,3)}
print(f"entries={len(e)} probe200={len(probe200)} waves={waves}")
if errs:
    print("FAIL", errs); sys.exit(1)
print("OK")
