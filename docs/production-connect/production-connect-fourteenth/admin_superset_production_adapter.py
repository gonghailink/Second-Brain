"""生产接通十四: admin-superset SOCK-16 接仓内20张接口卡+总线角色栏目集真数,只读.
骨架不动骨;不写仓、不接账号、不部署."""
import glob, hashlib, importlib.util, json, pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
RW = HERE.parent
REPO_CARDS = pathlib.Path.home() / "workspace/repos/second-brain/docs/skeleton"

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

def run():
    skel = load("admin_superset_skel", RW / "admin-superset-skeleton/admin_superset.py")
    bus_mod = load("bus_wiring_mod", RW / "bus-wiring/bus_wiring.py")
    role_cols = bus_mod.ROLE_COLUMNS
    user_cols, public_cols = role_cols["user"], role_cols["public"]
    cards = sorted(glob.glob(str(REPO_CARDS / "*-skeleton/interface-card.json")))
    features, ids = {}, []
    for c in cards:
        d = json.loads(pathlib.Path(c).read_text(encoding="utf-8"))
        col = pathlib.Path(c).parent.name.removesuffix("-skeleton")
        ids.append(d["id"])
        features[col] = {"id": d["id"], "title": d["title"],
                         "sha256": hashlib.sha256(pathlib.Path(c).read_bytes()).hexdigest()}
    a = skel.AdminSuperset()
    for col in sorted(features):
        a.register_feature(col, public=col in user_cols,
                           advanced=col in user_cols and col not in public_cols)
    check = a.superset_check()
    admin_ok = [c for c in sorted(features) if a.can_use("admin", c)["ok"]]
    user_entitled = [c for c in sorted(features) if a.can_use("user", c, entitled=True)["ok"]]
    user_basic = [c for c in sorted(features) if a.can_use("user", c)["ok"]]
    advanced_denied = [c for c in sorted(user_cols - public_cols)
                       if a.can_use("user", c)["reason"] == "needs_entitlement"]
    bus = bus_mod.Bus()
    routes = {r: sum(len(v) for v in bus.list_routes({"role": r}).values())
              for r in ("admin", "team", "user", "public", "nobody")}
    route_cols = {r: len(bus.list_routes({"role": r})) for r in ("admin", "user", "public")}
    actions = [a.admin_action("admin", x, "all-columns")["ok"]
               for x in ("audit", "close_feature", "set_quota", "review")]
    negatives = {
        "unknown_feature": a.can_use("admin", "no-such-column")["reason"],
        "not_public_user": a.can_use("user", "admin-superset", entitled=True)["reason"],
        "non_admin_action": a.admin_action("user", "audit", "x")["reason"],
        "unknown_action": a.admin_action("admin", "delete_everything", "x")["reason"],
    }
    result = {
        "piece": "production-connect-fourteenth", "column": "admin-superset", "sock": "SOCK-16",
        "interface_cards": len(cards), "unique_ids": len(set(ids)),
        "columns": sorted(features),
        "role_columns": {"admin": "all", "user": len(user_cols), "public": len(public_cols)},
        "public_subset_of_user": public_cols <= user_cols,
        "superset_check": check,
        "admin_can_use": len(admin_ok), "user_entitled_can_use": len(user_entitled),
        "user_basic_can_use": len(user_basic), "advanced_denied_unentitled": len(advanced_denied),
        "bus_route_cols": route_cols, "bus_routes": routes,
        "admin_actions_ok": sum(actions), "audit_entries": len(a.audit_log()),
        "negatives": negatives,
        "card_sha256_sample": {k: features[k]["sha256"][:16] for k in sorted(features)[:3]},
    }
    assert len(cards) == 20 and len(set(ids)) == 20
    assert check == {"ok": True, "public_total": 9, "missing": []}, check
    assert len(admin_ok) == 20 and len(user_entitled) == 9 and len(user_basic) == 3
    assert len(advanced_denied) == 6 and routes["admin"] == 69 and routes["nobody"] == 0
    assert sum(actions) == 4 and len(a.audit_log()) == 4
    return result

if __name__ == "__main__":
    r = run()
    (HERE / "live-result.json").write_text(
        json.dumps(r, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(r, ensure_ascii=False, indent=2))
