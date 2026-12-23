"""观势炼金问答面二 (batch270): 七指标路由 + 厂商面路由 + 新鲜度/判定色输出.

承 batch255 guanshi_ask 三路由 -> 扩七指标 (batch260 目录为单一真相, import 不重写);
承 batch260 view(tier) 分层切分 -> 问答面按 tier 输出, 免费面不泄漏会员字段.
厂商面 (三方用户=炼金第一买家): 合规筛查/批量/自定义阈值 webhook/SLA 路由,
三圈审核开 -- 未过审厂商只得审核待办不给深账数据; 管理员=公共用户超集同路.
每答必带判定色+新鲜度+口径冲突标签; 指标是证据, 不冒充八维判定; 无路由诚实拒答.
"""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "batch260" / "data-alchemy3"))
from alchemy3 import catalog, view  # noqa: E402

ROUTES = {
    "debt_concentration": ["债权人集中", "债务集中", "hhi", "欠谁", "债权人"],
    "trade_mirror_gap": ["镜像", "贸易差", "中美贸易", "进出口差", "mirror"],
    "food_stock_cover": ["库存覆盖", "粮食库存", "够吃", "小麦库存", "food cover"],
    "sanctions_exposure": ["制裁暴露", "ofac", "sdn", "制裁名单", "sanction"],
    "chokepoint_x_grain": ["航道", "苏伊士", "马六甲", "chokepoint", "断粮"],
    "debt_x_sanctions": ["债务和制裁", "债务×制裁", "外债和制裁", "俄罗斯债务"],
    "population_x_employment": ["人口", "就业", "失业", "劳动压力", "population"],
}
# 厂商面意图路由 (三方用户): 意图 -> 服务面
VENDOR_ROUTES = {
    "compliance_screening": ["合规筛查", "名单筛查", "kyc", "筛查"],
    "bulk_api": ["批量", "api", "接口", "bulk"],
    "custom_threshold_webhook": ["告警", "webhook", "阈值提醒", "推送"],
    "sla": ["sla", "可用率", "服务等级"],
}
TIERS = ("free_basic", "member_deep", "vendor_api", "admin")

def _route(question):
    q = question.lower()
    hits = [iid for iid, kws in ROUTES.items() if any(k in q for k in kws)]
    # 债务×制裁命中时不再单列制裁暴露, 防同问双答重复
    if "debt_x_sanctions" in hits and "sanctions_exposure" in hits:
        hits.remove("sanctions_exposure")
    return hits

def _vendor_intent(question):
    q = question.lower()
    return [svc for svc, kws in VENDOR_ROUTES.items() if any(k in q for k in kws)]

def guanshi_ask2(question, tier="free_basic", vendor_approved=False):
    if tier not in TIERS:
        return {"route": None, "answer": f"未知 tier {tier}: 拒答不猜权限。", "verdict": "待补"}
    effective = "vendor_api" if tier == "admin" else tier  # 管理员超集同路
    hits = _route(question)
    vendor_svcs = _vendor_intent(question) if tier in ("vendor_api", "admin") else []
    if not hits and not vendor_svcs:
        return {"route": None, "tier": tier,
                "answer": "无路由: 不编造源, 请换问法或登记新源过冲突审计后接入。",
                "verdict": "待补"}
    # 厂商未过三圈审核: 只回审核待办, 不给深账/批量数据
    if tier == "vendor_api" and not vendor_approved:
        return {"route": hits, "tier": tier, "vendor_services": vendor_svcs,
                "answer": "厂商面三圈审核未过: 先过平台圈审核 (合规/用途/数据主权条款), 过审后开批量/SLA/筛查/webhook; 本次不给深账数据。",
                "verdict": "待补·审核门"}
    cat = {e["id"]: e for e in catalog()["indicators"]}
    view_map = {e["id"]: e for e in view(effective)["indicators"]}
    answers = []
    for iid in hits:
        e, v = cat[iid], view_map[iid]
        item = {
            "indicator_id": iid, "name": e["name"],
            "headline": f"{e['anchor']['entity']} = {e['anchor']['value']} {e['anchor']['unit']}",
            "verdict_color": v["verdict_color"], "verdict_label": v["verdict_label"],
            "freshness_status": v["freshness_status"],
            "freshness_note": e["freshness"]["lag_note"],
            "conflict_label": e["conflict_label"],
            "eight_dim_note": e["eight_dim_note"],
        }
        if effective in ("member_deep", "vendor_api"):
            item.update({"formula": e["formula"], "components": e["components"],
                         "calibration_method": e["calibration"]["method"],
                         "threshold_cuts": e["verdict"].get("cuts")})
        answers.append(item)
    out = {"route": hits, "tier": tier, "answers": answers,
           "verdict": "待八维仲裁, 判定色=分位位置证据不冒充判定"}
    if vendor_svcs:
        out["vendor_services"] = vendor_svcs
        out["vendor_note"] = "厂商面: 批量/SLA/合规筛查/自定义阈值webhook, 三圈审核开, 钥匙存用户层不进总线"
    return out

if __name__ == "__main__":
    samples = [
        guanshi_ask2("巴基斯坦债务债权人集中吗"),
        guanshi_ask2("中美贸易镜像差多大", tier="member_deep"),
        guanshi_ask2("苏伊士航道断了粮食怎样"),
        guanshi_ask2("俄罗斯债务和制裁", tier="vendor_api", vendor_approved=True),
        guanshi_ask2("我们要批量API合规筛查", tier="vendor_api", vendor_approved=False),
        guanshi_ask2("中国人口就业压力"),
        guanshi_ask2("明天彩票号码"),
    ]
    print(json.dumps(samples, ensure_ascii=False, indent=1))
