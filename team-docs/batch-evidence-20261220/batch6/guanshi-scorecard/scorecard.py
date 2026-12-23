#!/usr/bin/env python3
"""观势资产评分卡骨架: 康波槽位+财报/13F/产能/估值/风险加权, 缺数标待补不编分。"""
import csv, json, sys
DIMS = {  # 维度: 权重 (和=1)
    "kangbo_slot": 0.20,   # 康波周期坐标/槽位契合
    "financials": 0.25,    # 财报质量
    "inst_13f": 0.15,      # 13F机构持仓动向
    "capacity": 0.15,      # 产能/供给
    "valuation": 0.15,     # 估值水位(低估高分)
    "risk": 0.10,          # 风险(低风险高分)
}
def score(row):
    got, miss, total_w = {}, [], 0.0
    for d, w in DIMS.items():
        v = row.get(d, "")
        if v in ("", None):
            miss.append(d); continue
        v = float(v)
        assert 0 <= v <= 100, f"{d}={v} out of 0-100"
        got[d] = v; total_w += w
    if not got:
        return {"asset": row.get("asset",""), "score": None, "verdict": "待补", "missing": miss}
    s = sum(got[d]*DIMS[d] for d in got) / total_w  # 按已有维度归一
    verdict = "过" if (s >= 60 and not miss) else ("待补" if miss else "不过")
    return {"asset": row.get("asset",""), "score": round(s,1), "coverage": round(total_w,2),
            "verdict": verdict, "missing": miss,
            "revisit_due": row.get("revisit_due",""), "source": row.get("source","")}
def main(path):
    with open(path, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    out = [score(r) for r in rows]
    print(json.dumps(out, ensure_ascii=False, indent=1))
    return out
if __name__ == "__main__":
    if "--self-test" in sys.argv:
        r1 = score({"asset":"TEST-A","kangbo_slot":80,"financials":70,"inst_13f":60,"capacity":70,"valuation":90,"risk":80})
        assert r1["verdict"]=="过" and 70 < r1["score"] < 80, r1
        r2 = score({"asset":"TEST-B","financials":50})
        assert r2["verdict"]=="待补" and len(r2["missing"])==5, r2
        r3 = score({"asset":"TEST-C"})
        assert r3["score"] is None and r3["verdict"]=="待补", r3
        r4 = score({d:30 for d in DIMS} | {"asset":"TEST-D"})
        assert r4["verdict"]=="不过", r4
        print("SELF_TEST PASS 4/4", r1)
    else:
        main(sys.argv[1] if len(sys.argv)>1 else "template.csv")
