from membership_switch import Membership, FEATURES, PRICE
def main():
    m=Membership(); passed=0
    def chk(cond,name):
        nonlocal passed; assert cond,name; passed+=1
    chk(PRICE is None,"price_none")
    chk(m.can_use("u1","member","mother_chart")[0],"basic_free")
    chk(not m.can_use("u1","member","matrix_social")[0],"advanced_default_off")
    chk(m.can_use("boss","admin","matrix_social")[0],"admin_superset")
    chk(not m.set_switch("member","matrix_social",True)[0],"member_cannot_switch")
    chk(m.set_switch("platform","matrix_social",True)[0],"platform_switch_on")
    chk(not m.can_use("u1","member","matrix_social")[0],"on_but_no_entitlement")
    chk(not m.grant("u1","single",["matrix_social"])[0],"no_payment_no_grant")
    ok,e=m.grant("u1","single",["matrix_social"],payment_verified=True); chk(ok and e.price is None,"single_grant")
    chk(m.can_use("u1","member","matrix_social")[0],"single_usable")
    chk(not m.grant("u2","single",["matrix_social","byo_key_ai"],payment_verified=True)[0],"single_one_only")
    m.set_switch("platform","byo_key_ai",True); m.set_switch("platform","platform_compute",True)
    ok,_=m.grant("u2","package",["byo_key_ai","platform_compute"],payment_verified=True,expires_at=100)
    chk(ok and m.can_use("u2","member","byo_key_ai",now=50)[0],"package_usable")
    chk(not m.can_use("u2","member","byo_key_ai",now=150)[0],"package_expired")
    chk(m.revoke("u1")==1 and not m.can_use("u1","member","matrix_social")[0],"revoke_closes")
    chk(len(m.audit)>=5,"audit_trace")
    print(f"{passed}/{passed} pass features={len(FEATURES)}")
if __name__=="__main__": main()
