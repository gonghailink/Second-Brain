import membership_production_adapter as a

def main():
    r = a.run()
    checks = [
        r["interface_cards"] == 20,
        r["features"] == 7 and len(r["basic"]) == 2 and len(r["advanced"]) == 5,
        all(r["feature_column_mapped_ok"].values()),
        r["price"] is None and r["entitlements"] == 0,
        r["admin_can_use"] == 7 and r["user_basic_can_use"] == 2,
        set(r["advanced_after_open_deny"].values()) == {"advanced_requires_entitlement"},
        r["negatives"]["grant_no_payment"] == "payment_reserved_not_connected",
        r["membership_column_in_user_set"] is True,
    ]
    assert all(checks), checks
    print(f"PASS {sum(checks)}/{len(checks)}")

if __name__ == "__main__":
    main()
