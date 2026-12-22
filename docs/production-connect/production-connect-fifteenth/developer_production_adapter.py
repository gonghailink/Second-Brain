"""生产接通十五：developer-ecosystem SOCK-18 接参考登记表真数，只读。
参考项目是借智来源不是申请人：能力/合规未知如实标 False，不假批；
生态开关生产默认关，内存里开闸只为验闸，不等于生产开通。"""
import json, sys
from pathlib import Path
BASE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE / "developer-ecosystem-skeleton"))
from developer_ecosystem import DeveloperEcosystem, FORBIDDEN_SCOPES

def run():
    reg = json.loads((BASE / "reference-registry" / "registry.json").read_text())
    items = reg["items"]
    assert reg["count"] == len(items) == 5
    e = DeveloperEcosystem()
    # 生产默认关：5 项目申请全拒 switch off
    off_rejects = sum(0 if e.apply(it["name"], False, False, ["catalogue_card"]) else 1 for it in items)
    # 厂商圈不能开闸/自审
    vendor_enable = e.enable("vendor")
    assert e.enable("platform")  # 内存验闸，非生产开通
    # 开闸后：能力/合规未知 -> gate 拒，不假批
    gate_rejects = sum(0 if e.apply(it["name"], False, False, ["catalogue_card"]) else 1 for it in items)
    # 禁区 scope 逐件拒
    forbidden = {s: (not e.apply("probe", True, True, [s])) for s in sorted(FORBIDDEN_SCOPES)}
    unknown_scope = not e.apply("probe", True, True, ["root_shell"])
    vendor_review = e.review("vendor", items[0]["name"], True)
    call_unapproved = e.call_interface(items[0]["name"], "catalogue_card")
    result = {
        "column": "developer-ecosystem SOCK-18",
        "reference_projects": [it["name"] for it in items],
        "reference_count": len(items),
        "switch_default_off_rejects": off_rejects,
        "vendor_enable_allowed": vendor_enable,
        "capability_compliance_unknown_gate_rejects": gate_rejects,
        "forbidden_scope_rejected": forbidden,
        "unknown_scope_rejected": unknown_scope,
        "vendor_self_review_allowed": vendor_review,
        "unapproved_call_allowed": call_unapproved,
        "approved_developers": sum(1 for r in e.developers.values() if r["status"] == "approved"),
        "audit_entries": len(e.audit),
        "production_switch": "OFF (in-memory enable only for gate verification)",
        "deployed": 0, "production_ui": "0/20", "sellable": 0,
    }
    (Path(__file__).parent / "live-result.json").write_text(json.dumps(result, ensure_ascii=False, indent=2))
    return result

if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=2))
