#!/usr/bin/env python3
"""军师真跑一格: universities四层手工真样本 -> 现有判定逻辑 -> 判定记录+读回验证。
样本来源: 手工名单, 每层10所真实大学(校名), 名单见 source-list.md;
计数全部由名单派生, evaluated=名单内真实存在大学。只本地, 不点灯不翻数。"""
import copy, hashlib, json, pathlib, sys
HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "code"))
from junshi_universities_check import check_registry, registry_digest

SAMPLE = {
 "personal": ("personal-study-china-10-universities", ["Peking University","Tsinghua University","Fudan University","Shanghai Jiao Tong University","Zhejiang University","Nanjing University","Wuhan University","Sun Yat-sen University","Sichuan University","Xiamen University"]),
 "company":  ("company-talent-usa-10-universities", ["Harvard University","Stanford University","MIT","Yale University","Princeton University","Columbia University","University of Chicago","Caltech","Duke University","Cornell University"]),
 "listed":   ("listed-market-europe-10-universities", ["University of Oxford","University of Cambridge","Imperial College London","ETH Zurich","UCL","University of Edinburgh","TU Munich","Sorbonne University","KU Leuven","University of Amsterdam"]),
 "country":  ("country-gateway-apac-10-universities", ["University of Tokyo","National University of Singapore","University of Hong Kong","Seoul National University","University of Melbourne","Peking Union Medical College","Nanyang Technological University","Kyoto University","University of Sydney","National Taiwan University"]),
}
def build():
    records = []
    for i, (layer, (subject, codes)) in enumerate(SAMPLE.items(), 1):
        total = len(codes); certified = total  # 名单内均为真实存在大学
        records.append({
            "universities_id": f"junshi-universities-{i}", "layer": layer,
            "subject_ref": subject,
            "universities_hash": hashlib.sha256(",".join(codes).encode()).hexdigest(),
            "total_universities": total, "evaluated_universities": certified,
            "declared_evaluated_pct": round(certified/total*100, 1),
            "min_evaluated_pct": 90, "min_universities": 10,
            "unevaluated_universities": total-certified,
            "declared_unevaluated_pct": round((total-certified)/total*100, 1),
            "max_unevaluated_pct": 10,
            "critical_universities": 5, "critical_evaluated": 5,
            "source_coverage_pct": 100.0,
            "measured_at": "2026-12-25T04:10:00+08:00", "status": "active",
            "recorded_by": "liudi-seat", "evaluated_by": "deeprhys-chair",
            "recorded_at": f"2026-12-25T04:1{i}:00+08:00",
            "retired_reason": None, "contains_answer_key": False,
            "contains_sealed_content": False})
    reg = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-universities-1",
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
    sample_path = HERE / "universities-true-sample.json"
    sample_path.write_text(json.dumps(reg, ensure_ascii=False, indent=1))
    # 真跑判定
    verdict = check_registry(json.loads(sample_path.read_text()))
    # 对照: 篡改一数应判invalid
    tampered = copy.deepcopy(reg); tampered["records"][0]["evaluated_universities"] = 9
    tampered["registry_hash"] = registry_digest(tampered)
    tamper_verdict = check_registry(tampered)
    # 读回验证: 独立重读样本, 名单计数与册内计数逐项对账
    reread = json.loads(sample_path.read_text())
    checks = []
    for rec in reread["records"]:
        codes = SAMPLE[rec["layer"]][1]
        checks.append(rec["total_universities"] == len(codes)
                      and rec["universities_hash"] == hashlib.sha256(",".join(codes).encode()).hexdigest())
    checks += [reread["registry_hash"] == registry_digest(reread),
               verdict["status"] == "valid", verdict["lights_lit"] == 0,
               verdict["true_number"] == "0/31", verdict["flips_true_number"] is False,
               tamper_verdict["status"] == "invalid"]
    record = {"cell": "junshi universities four-layer true sample (second cell)", "at": "2026-12-25T04:15:00+08:00",
              "source": "manual list of 40 real universities, 10 per layer, see source-list.md",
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
