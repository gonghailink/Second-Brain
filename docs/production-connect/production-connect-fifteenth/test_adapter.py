from developer_production_adapter import run
def main():
    r = run(); n = 0
    def check(c, name):
        nonlocal n; assert c, name; n += 1
    check(r["reference_count"] == 5, "registry 5")
    check(r["switch_default_off_rejects"] == 5, "default off rejects all")
    check(r["vendor_enable_allowed"] is False, "vendor cannot enable")
    check(r["capability_compliance_unknown_gate_rejects"] == 5, "unknown gate rejects")
    check(all(r["forbidden_scope_rejected"].values()) and len(r["forbidden_scope_rejected"]) == 4, "forbidden scopes")
    check(r["unknown_scope_rejected"], "unknown scope")
    check(r["vendor_self_review_allowed"] is False, "no self review")
    check(r["unapproved_call_allowed"] is False, "unapproved call denied")
    check(r["approved_developers"] == 0, "no fake approvals")
    print(f"{n}/{n} PASS")
if __name__ == "__main__":
    main()
