import importlib.util, pathlib
HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("adapter14", HERE / "admin_superset_production_adapter.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
r = m.run()
checks = [
    r["interface_cards"] == 20, r["unique_ids"] == 20,
    r["superset_check"]["missing"] == [], r["admin_can_use"] == 20,
    r["user_entitled_can_use"] == 9, r["user_basic_can_use"] == 3,
    r["advanced_denied_unentitled"] == 6, r["bus_routes"]["admin"] == 69,
    r["bus_routes"]["nobody"] == 0, r["admin_actions_ok"] == 4,
    r["negatives"]["non_admin_action"] == "admin_only",
    r["public_subset_of_user"] is True,
]
assert all(checks), checks
print(f"PASS {sum(checks)}/{len(checks)}")
