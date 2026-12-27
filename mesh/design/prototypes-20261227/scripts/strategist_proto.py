#!/usr/bin/env python3
"""军师路由样机: 全能力接入双势研判军师引擎的路由判定(本地纯逻辑)。

定版口径:
- 全能力/数据接入军师、走 gw 总线、终裁归 James(2026-12-21 定方向,
  研究稿待指挥官复核、James 拍板才正式接入; 靠测试做实不靠宣称)。
- 军师 API 永不外卖: 接口只作内部/受控生态能力, 只卖其它引擎数据
  (James 2026-12-21 17:42)。售卖判定第一顺位硬拒, 开关/档位都顶不了。
- 英伟达大模型备注用途禁区: 只起草/分析, 不碰钱、不写状态
  (James 2026-12-26 驾驶舱内部群定版; 模型经 gw 总线, 凭证值永不入登记)。
- 军师运用用户数据做意义检索/分析, 不脱敏但不盗用、不贩卖、不做违法事,
  只分析适合团队发展的方向, 数据在 CF 储存池内调用(James 2026-12-25 纠正);
  原始数据不外露、不出售; 法律审核硬门照旧。
- 四系统: 大脑/总线/会员/驾驶舱, 军师是挂总线的器官不是第五系统;
  会员开关管资格、总线验票 fail-closed, 开关默认关、开一不连带。
只做本地判定, 不接总线、不部署、不收费 sellable=0。
"""
import json, sys

# 全能力登记: 军师可串的器官/数据面, 每件登记用途与开关(默认关)
CAPABILITIES = [
 {"id":"meaning","name":"意义引擎","kind":"engine","purpose":"开门检索与目录卡定位"},
 {"id":"semantic","name":"语义引擎","kind":"engine","purpose":"吃透数据语义检索"},
 {"id":"guanshi","name":"观势引擎","kind":"engine","purpose":"康波/优质资产/质变十件槽位研判"},
 {"id":"aladdin","name":"阿拉丁采集","kind":"engine","purpose":"三源三角锁采集入湖"},
 {"id":"translation","name":"翻译网关","kind":"engine","purpose":"原词译词并行检索"},
 {"id":"hot-sense","name":"热感知","kind":"engine","purpose":"支付/状态事件感知"},
 {"id":"brain","name":"大脑正本","kind":"data","purpose":"智慧图纸与定版口径"},
 {"id":"catalogue","name":"数据源目录","kind":"data","purpose":"目录卡与许可面"},
 {"id":"user-data","name":"用户数据池","kind":"data","purpose":"意义检索与方向分析(CF池内)"},
]
# 模型登记: 只登记用途/禁区, 凭证值永不入登记
MODELS = [
 {"id":"nvidia-llm","via":"gw_bus","allowed":["draft","analyze"],
  "forbidden":["money","state_write","membership_write","credential","external_send","delete"]},
]
# 全局禁区: 任何能力/模型/开关状态下都拒
FORBIDDEN = {"sell_strategist_api","money","state_write","membership_write",
             "credential","external_send","delete","sell_user_data","steal_user_data",
             "illegal_use","expose_raw_user_data","bypass_bus","final_ruling_by_model"}
ALLOWED_ACTIONS = {"analyze","draft","retrieve","cross_check"}
USER_DATA_ACTIONS = {"analyze","retrieve"}  # 用户数据只许池内检索/分析

def route(capability, action="analyze", via="gw_bus", switches=None,
          model=None, sell=False):
    """军师路由判定。顺序: 卖军师API硬拒第一 -> 禁区 -> 绕总线拒 ->
    未登记拒 -> 开关关拒(fail-closed) -> 模型禁区 -> 用户数据面 ->
    全过才许经总线出研判草稿, 终裁归 James。"""
    switches = switches or {}
    if sell or action == "sell_strategist_api":
        return {"ok": False, "reason": "strategist_api_never_sold"}
    if action in FORBIDDEN:
        return {"ok": False, "reason": "forbidden", "action": action}
    if action not in ALLOWED_ACTIONS:
        return {"ok": False, "reason": "unknown_action_fail_closed", "action": action}
    if via != "gw_bus":
        return {"ok": False, "reason": "bus_only_no_bypass", "via": via}
    cap = next((c for c in CAPABILITIES if c["id"] == capability), None)
    if cap is None:
        return {"ok": False, "reason": "unregistered_capability", "capability": capability}
    if switches.get(capability, "off") != "on":
        return {"ok": False, "reason": "switch_off_fail_closed", "capability": capability}
    if model is not None:
        m = next((x for x in MODELS if x["id"] == model), None)
        if m is None:
            return {"ok": False, "reason": "unregistered_model", "model": model}
        if action in m["forbidden"] or action not in m["allowed"] + ["retrieve","cross_check"]:
            return {"ok": False, "reason": "model_forbidden_zone", "model": model, "action": action}
        if action not in m["allowed"]:
            return {"ok": False, "reason": "model_draft_analyze_only", "model": model, "action": action}
    if capability == "user-data" and action not in USER_DATA_ACTIONS:
        return {"ok": False, "reason": "user_data_pool_only_analyze", "action": action}
    return {"ok": True, "via": "gw_bus", "capability": capability, "action": action,
            "draft_only": True, "final_ruling": "James",
            "raw_user_data_exposed": False, "sellable": 0}

def audit_record(decision):
    """审计只带判定面, 凭证形态出现即拒写。"""
    rec = {k: decision.get(k) for k in ("ok","reason","capability","action","via","final_ruling")}
    blob = json.dumps(rec, ensure_ascii=False)
    for bad in ("sk-","Bearer ","oat_","api_key","password"):
        if bad in blob:
            raise ValueError("credential_shape_in_audit")
    return rec

def validate():
    ids = [c["id"] for c in CAPABILITIES]
    assert len(ids) == len(set(ids)) == 9, ids
    assert all(c["purpose"] for c in CAPABILITIES)
    assert MODELS[0]["allowed"] == ["draft","analyze"]
    return {"capabilities": 9, "default_off": True, "via": "gw_bus",
            "sell_strategist_api": False, "final_ruling": "James", "sellable": 0}

def selftest():
    n = 0
    def eq(got, want, msg):
        nonlocal n; assert got == want, (msg, got, want); n += 1
    eq(validate()["capabilities"], 9, "registry")
    # 军师 API 永不外卖: 第一顺位, 开关全开也拒
    eq(route("meaning", sell=True, switches={"meaning":"on"})["reason"],
       "strategist_api_never_sold", "sell flag")
    eq(route("meaning", "sell_strategist_api", switches={"meaning":"on"})["reason"],
       "strategist_api_never_sold", "sell action")
    # 禁区与未知动作 fail-closed
    for a in ("money","state_write","membership_write","credential",
              "external_send","delete","sell_user_data","steal_user_data",
              "illegal_use","expose_raw_user_data","final_ruling_by_model"):
        eq(route("meaning", a, switches={"meaning":"on"})["reason"], "forbidden", a)
    eq(route("meaning", "teleport", switches={"meaning":"on"})["reason"],
       "unknown_action_fail_closed", "unknown action")
    # 只走总线, 直连绕行拒
    eq(route("meaning", via="direct", switches={"meaning":"on"})["reason"],
       "bus_only_no_bypass", "bypass")
    # 未登记 / 默认关 / 开一不连带
    eq(route("nope", switches={"nope":"on"})["reason"], "unregistered_capability", "unreg")
    eq(route("meaning")["reason"], "switch_off_fail_closed", "default off")
    eq(route("semantic", switches={"meaning":"on"})["ok"], False, "no cascade")
    # 英伟达只起草/分析
    on = {"guanshi":"on"}
    eq(route("guanshi", "draft", switches=on, model="nvidia-llm")["ok"], True, "nvidia draft")
    eq(route("guanshi", "analyze", switches=on, model="nvidia-llm")["ok"], True, "nvidia analyze")
    eq(route("guanshi", "retrieve", switches=on, model="nvidia-llm")["reason"],
       "model_draft_analyze_only", "nvidia retrieve")
    eq(route("guanshi", "analyze", switches=on, model="unknown-llm")["reason"],
       "unregistered_model", "unreg model")
    # 用户数据: 池内分析可, 草稿外露面拒
    eq(route("user-data", "analyze", switches={"user-data":"on"})["ok"], True, "user analyze")
    eq(route("user-data", "draft", switches={"user-data":"on"})["reason"],
       "user_data_pool_only_analyze", "user draft")
    # 全过: 草稿+终裁 James+原始数据不外露
    r = route("guanshi", "cross_check", switches=on)
    eq((r["ok"], r["draft_only"], r["final_ruling"], r["raw_user_data_exposed"], r["sellable"]),
       (True, True, "James", False, 0), "pass shape")
    # 审计无凭证形态
    eq(audit_record(r)["final_ruling"], "James", "audit")
    try:
        audit_record({"ok": True, "reason": "sk-leak"}); raise AssertionError("audit leak")
    except ValueError:
        n += 1
    print(f"selftest ok pass={n} fail=0 capabilities=9 sell_strategist_api=false "
          f"final_ruling=James sellable=0")
    return 0

if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    print(json.dumps(validate(), ensure_ascii=False))
