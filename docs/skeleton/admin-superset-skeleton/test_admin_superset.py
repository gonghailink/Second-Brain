from admin_superset import AdminSuperset, FEATURE_REGISTRY
def main():
    s=AdminSuperset()
    for n,adv in [("chart_basic",False),("chart_user_added",True),("matrix_social",True),("brain_articles",False)]:
        s.register_feature(n,public=True,advanced=adv)
    s.register_feature("internal_only",public=False)
    assert s.can_use("public","chart_basic")["ok"]
    assert not s.can_use("public","chart_user_added")["ok"]          # 高级无权益拦
    assert s.can_use("public","chart_user_added",entitled=True)["ok"]
    assert s.can_use("admin","chart_user_added")["ok"]               # 管理员无会员门
    assert s.can_use("admin","matrix_social")["ok"]
    assert not s.can_use("public","internal_only")["ok"]
    chk=s.superset_check(); assert chk["ok"] and chk["missing"]==[] and chk["public_total"]==31, chk  # 注册表29+chart_user_added+brain_articles
    assert not s.admin_action("public","close_feature","x")["ok"]
    assert s.admin_action("admin","audit","matrix_social")["ok"]
    assert not s.admin_action("admin","delete_user_data","x")["ok"]  # 未登记动作拒
    assert len(s.audit_log())==1
    # --- superset_check 真查: 外部目录对账, 旧版恒空 missing 的假查已除 ---
    cat=["chart_basic","chart_user_added","matrix_social","brain_articles"]
    chk=s.superset_check(cat); assert chk["ok"] and chk["verified"] and chk["missing"]==[] and chk["public_total"]==4, chk
    # 公共面新增功能未登记 -> 功能倒挂必须查出
    chk=s.superset_check(cat+["new_public_feature"])
    assert not chk["ok"] and chk["missing"]==["new_public_feature"] and chk["unregistered"]==["new_public_feature"], chk
    # 目录含登记为非公共的功能 -> 查出
    chk=s.superset_check(cat+["internal_only"])
    assert not chk["ok"] and chk["not_public"]==["internal_only"], chk
    # 管理员界面实际不可达(面板没亮) -> 查出, 高级功能无权益也须可达
    chk=s.superset_check(cat,admin_reachable=["chart_basic","brain_articles"])
    assert not chk["ok"] and chk["unreachable"]==["chart_user_added","matrix_social"], chk
    chk=s.superset_check(cat,admin_reachable=cat); assert chk["ok"], chk
    # dict 目录形态 + 登记表多出公共功能只报漂移不判倒挂
    chk=s.superset_check({"chart_basic":{"advanced":False}})
    assert chk["ok"] and chk["public_total"]==1 and "matrix_social" in chk["drift_extra"], chk
    # 无外部目录: 自查不冒充已证
    chk=s.superset_check(); assert chk["ok"] and chk["verified"] is False, chk
    # 坏目录拒
    chk=s.superset_check([123]); assert not chk["ok"] and chk["reason"]=="invalid_catalog", chk
    # --- 功能注册表单一真相(缺口3): 默认载注册表, 三处同读 ---
    r=AdminSuperset()
    assert [e["name"] for e in FEATURE_REGISTRY]==['chart_basic', 'brain_navigate', 'document_creation', 'design_creation', 'image_creation', 'dev_assistant', 'matrix_social', 'data_sale', 'byo_key_ai', 'platform_compute', 'advanced_charts', 'storage_expanded', 'virtual_shop', 'virtual_ads', 'iot_connect', 'data_interface', 'task_center', 'document_creation_advanced', 'marketing_copy', 'business_assistant', 'design_creation_advanced', 'image_creation_advanced', 'ai_customer_service', 'content_review', 'dev_assistant_advanced', 'health_center', 'learning_center', 'finance_center', 'theme_skins']
    assert sum(1 for e in FEATURE_REGISTRY if not e["advanced"])==6 and sum(1 for e in FEATURE_REGISTRY if e["advanced"])==23
    assert r.can_use("public","chart_basic")["ok"] and r.can_use("public","brain_navigate")["ok"]
    assert not r.can_use("public","advanced_charts")["ok"] and r.can_use("admin","advanced_charts")["ok"]
    chk=r.superset_check([e["name"] for e in FEATURE_REGISTRY])
    assert chk["ok"] and chk["verified"] and chk["public_total"]==29 and chk["drift_extra"]==[], chk
    print("23/23 pass")
if __name__=="__main__": main()
