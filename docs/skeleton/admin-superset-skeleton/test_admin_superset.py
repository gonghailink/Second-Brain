from admin_superset import AdminSuperset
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
    chk=s.superset_check(); assert chk["ok"] and chk["missing"]==[] and chk["public_total"]==4, chk
    assert not s.admin_action("public","close_feature","x")["ok"]
    assert s.admin_action("admin","audit","matrix_social")["ok"]
    assert not s.admin_action("admin","delete_user_data","x")["ok"]  # 未登记动作拒
    assert len(s.audit_log())==1
    print("11/11 pass")
if __name__=="__main__": main()
