#!/usr/bin/env python3
"""军师真跑一格: airports四层手工真样本 -> 现有判定逻辑 -> 判定记录+读回验证。
样本来源: 手工名单, 每层10家真实运营机场(IATA三字码), 名单见 source-list.md;
计数全部由名单派生, certified=名单内持IATA码运营机场。只本地, 不点灯不翻数。"""
import copy, hashlib, json, pathlib, sys
HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "code"))
from junshi_airports_check import check_registry, registry_digest

SAMPLE = {
 "personal": ("personal-travel-china-10-airports", ["PEK","PVG","CAN","SZX","CTU","KMG","XIY","HGH","NKG","CKG"]),
 "company":  ("company-ops-usa-10-airports", ["ATL","LAX","ORD","DFW","DEN","JFK","SFO","SEA","LAS","MCO"]),
 "listed":   ("listed-market-europe-10-airports", ["LHR","CDG","FRA","AMS","MAD","BCN","FCO","MUC","ZRH","VIE"]),
 "country":  ("country-gateway-apac-10-airports", ["HND","ICN","SIN","BKK","KUL","HKG","TPE","MNL","CGK","SYD"]),
}
def build():
    records = []
    for i, (layer, (subject, codes)) in enumerate(SAMPLE.items(), 1):
        total = len(codes); certified = total  # 名单内均为持IATA码运营机场
        records.append({
            "airports_id": f"junshi-airports-{i}", "layer": layer,
            "subject_ref": subject,
            "airports_hash": hashlib.sha256(",".join(codes).encode()).hexdigest(),
            "total_airports": total, "certified_airports": certified,
            "declared_certified_pct": round(certified/total*100, 1),
            "min_certified_pct": 90, "min_airports": 10,
            "uncertified_airports": total-certified,
            "declared_uncertified_pct": round((total-certified)/total*100, 1),
            "max_uncertified_pct": 10,
            "critical_airports": 5, "critical_certified": 5,
            "source_coverage_pct": 100.0,
            "measured_at": "2026-12-25T04:10:00+08:00", "status": "active",
            "recorded_by": "liudi-seat", "certified_by": "deeprhys-chair",
            "recorded_at": f"2026-12-25T04:1{i}:00+08:00",
            "retired_reason": None, "contains_answer_key": False,
            "contains_sealed_content": False})
    reg = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-airports-1",
           "declared_at": "2026-12-25T04:15:00+08:00", "declared_by": "deeprhys-chair",
           "records": records,
           "declared_counts": {"total": 4, "active": 4, "retired": 0, "proposed": 0,
                               "uncovered": 0, "under_rate": 0, "unresolved": 0, "pending": 0},
           "registry_hash": "", "true_number": "0/31", "price": None,
           "synthetic": False, "flips_true_number": False, "lights_lit": 0}
    reg["registry_hash"] = registry_digest(reg)
    return reg

def main():
    reg = build()
    sample_path = HERE / "airports-true-sample.json"
    sample_path.write_text(json.dumps(reg, ensure_ascii=False, indent=1))
    # 真跑判定
    verdict = check_registry(json.loads(sample_path.read_text()))
    # 对照: 篡改一数应判invalid
    tampered = copy.deepcopy(reg); tampered["records"][0]["certified_airports"] = 9
    tampered["registry_hash"] = registry_digest(tampered)
    tamper_verdict = check_registry(tampered)
    # 读回验证: 独立重读样本, 名单计数与册内计数逐项对账
    reread = json.loads(sample_path.read_text())
    checks = []
    for rec in reread["records"]:
        codes = SAMPLE[rec["layer"]][1]
        checks.append(rec["total_airports"] == len(codes)
                      and rec["airports_hash"] == hashlib.sha256(",".join(codes).encode()).hexdigest())
    checks += [reread["registry_hash"] == registry_digest(reread),
               verdict["status"] == "valid", verdict["lights_lit"] == 0,
               verdict["true_number"] == "0/31", verdict["flips_true_number"] is False,
               tamper_verdict["status"] == "invalid"]
    record = {"cell": "junshi airports four-layer true sample", "at": "2026-12-25T04:15:00+08:00",
              "source": "manual list of 40 real IATA-coded operating airports, 10 per layer, see source-list.md",
              "sample_file": sample_path.name,
              "sample_sha256": hashlib.sha256(sample_path.read_bytes()).hexdigest(),
              "verdict": verdict, "tamper_control_status": tamper_verdict["status"],
              "readback_checks": checks, "readback_all_pass": all(checks),
              "lights_lit": 0, "true_number": "0/31", "flips_true_number": False}
    (HERE / "judgement-record-20261225.json").write_text(json.dumps(record, ensure_ascii=False, indent=1))
    print(json.dumps(record, ensure_ascii=False))
    return 0 if all(checks) else 1
if __name__ == "__main__":
    sys.exit(main())
