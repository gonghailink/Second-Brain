#!/usr/bin/env python3
"""许可签代码（本地准备，未入本体/未部署）。
图纸行: 许可候选13——A过8/B有条件2/C share-alike2/D整源不过1。
口径: 落字≠可售；仍欠字段缺口、三锁0/17、掌舵人首装首抓放行；sellable=0。
fail-closed: 未签/有条件未逐件核/share-alike直售/D类/付费未裁 -> 不签不售不点火。
"""
import argparse, hashlib, json, sys

CANDIDATES = {
    # A 过 8
    "Census":"A","GeoNames":"A","OpenAlex":"A","ROR":"A",
    "SEC":"A","USGS":"A","Wikidata":"A","World Bank":"A",
    # B 有条件 2（逐件/公共字段）
    "NASA":"B","ORCID":"B",
    # C share-alike 2（只许开放衍生面）
    "Open Food Facts":"C","UNESCO UIS":"C",
    # D 整源不过 1（逐数据集）
    "Mauritius":"D",
}
DIRECT_OK = {"public_domain","cc0","cc-by","us_gov","us_gov_public_data"}
SHARE_ALIKE = {"cc-by-sa","odbl","odc-odbl"}

def evaluate(name, *, licence=None, signed=False, per_item_checked=False,
             open_derivative_only=False, paid=False, james_paid_approved=False,
             field_gaps=0, locks_ok=False, james_first_grab=False):
    grade = CANDIDATES.get(name)
    reasons = []
    if grade is None: reasons.append("not_candidate13")
    if grade == "D": reasons.append("grade_d_whole_source_fail")
    if grade == "B" and not per_item_checked: reasons.append("conditional_per_item_unchecked")
    if grade == "C" and not open_derivative_only: reasons.append("share_alike_direct_sale_forbidden")
    lic = (licence or "").strip().lower()
    if lic in SHARE_ALIKE and not open_derivative_only:
        reasons.append("share_alike_licence_direct_sale_forbidden")
    if lic and lic not in DIRECT_OK and lic not in SHARE_ALIKE:
        reasons.append("licence_not_direct_ok")
    if paid and not james_paid_approved: reasons.append("paid_pending_james")
    signable = not reasons
    signed_ok = signable and bool(signed)
    # 落字≠可售: 字段缺口/三锁/首抓任一未齐仍 sellable=0
    sellable = signed_ok and field_gaps == 0 and locks_ok and james_first_grab \
        and not (grade == "C" or lic in SHARE_ALIKE)
    return {"name": name, "grade": grade, "signable": signable,
            "signed_ok": signed_ok, "reasons": reasons,
            "sellable": sellable, "ignition_allowed": sellable,
            "charging": False, "locks": "0/17"}

def summary():
    from collections import Counter
    c = Counter(CANDIDATES.values())
    return {"total": len(CANDIDATES), "A": c["A"], "B": c["B"],
            "C": c["C"], "D": c["D"], "sellable": 0}

def record_hash(rec):
    return hashlib.sha256(json.dumps(rec, sort_keys=True, ensure_ascii=False).encode()).hexdigest()

def selftest():
    checks = []
    s = summary()
    checks.append(s == {"total":13,"A":8,"B":2,"C":2,"D":1,"sellable":0})
    checks.append(evaluate("Census", licence="public_domain", signed=True)["signed_ok"] is True)
    checks.append(evaluate("Census", licence="public_domain", signed=True)["sellable"] is False)  # 落字≠可售
    checks.append(evaluate("Census", licence="cc0", signed=True, field_gaps=0,
                           locks_ok=True, james_first_grab=True)["sellable"] is True)
    checks.append(evaluate("NASA", licence="public_domain", signed=True)["signable"] is False)
    checks.append(evaluate("NASA", licence="public_domain", signed=True,
                           per_item_checked=True)["signed_ok"] is True)
    checks.append(evaluate("Open Food Facts", licence="odbl", signed=True)["signable"] is False)
    c = evaluate("Open Food Facts", licence="odbl", signed=True, open_derivative_only=True,
                 locks_ok=True, james_first_grab=True)
    checks.append(c["signed_ok"] is True and c["sellable"] is False)  # C只开放衍生不直售
    checks.append(evaluate("Mauritius", licence="cc-by", signed=True)["signable"] is False)
    checks.append(evaluate("Unknown", licence="cc0", signed=True)["signable"] is False)
    checks.append(evaluate("SEC", licence="cc-by", signed=True, paid=True)["signable"] is False)
    checks.append(evaluate("SEC", licence="cc-by", signed=True, paid=True,
                           james_paid_approved=True)["signed_ok"] is True)
    checks.append(evaluate("ROR", licence="conditional_unverified", signed=True)["signable"] is False)
    checks.append(evaluate("ROR", licence="cc0", signed=False)["signed_ok"] is False)
    checks.append(len(record_hash({"a":1})) == 64)
    checks.append(evaluate("USGS", licence="us_gov", signed=True)["charging"] is False)
    ok = sum(checks)
    print(f"selftest {ok}/{len(checks)} candidates=13 A8/B2/C2/D1 sellable=0 locks=0/17")
    return 0 if ok == len(checks) else 1

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    sys.exit(selftest() if a.selftest else 0)
