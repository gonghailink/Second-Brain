"""生产接通十六: membership-switch SOCK-15 接仓内20张接口卡+总线角色栏目集真数,只读.
骨架不动骨;不写仓、不接支付、不定价、不部署. 收费施工保留域闸实测拒绝."""
import glob, hashlib, importlib.util, json, pathlib

HERE = pathlib.Path(__file__).resolve().parent
RW = HERE.parent
REPO_CARDS = pathlib.Path.home() / "workspace/repos/second-brain/docs/skeleton"
# 会员功能 -> 真实栏目(接口卡实物); 算力双轨为开关面无独立栏目,如实标None
FEATURE_COLUMN = {
    "mother_chart": "chart", "brain_articles": "brain-article",
    "user_chart_source": "chart", "matrix_social": "matrix-social",
    "byo_key_ai": None, "platform_compute": None,
    "data_agent_resell": "data-sale",
}

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

def run():
    skel = load("membership_skel", RW / "membership-switch-skeleton/membership_switch.py")
    bus_mod = load("bus_wiring_mod16", RW / "bus-wiring/bus_wiring.py")
    cards = {}
    for c in sorted(glob.glob(str(REPO_CARDS / "*-skeleton/interface-card.json"))):
        col = pathlib.Path(c).parent.name.removesuffix("-skeleton")
        d = json.loads(pathlib.Path(c).read_text(encoding="utf-8"))
        cards[col] = {"id": d["id"], "sha256": hashlib.sha256(pathlib.Path(c).read_bytes()).hexdigest()}
    mapped = {f: col for f, col in FEATURE_COLUMN.items() if col}
    mapped_ok = {f: col in cards for f, col in mapped.items()}
    m = skel.Membership()
    basic = [f for f, t in skel.FEATURES.items() if t == skel.BASIC]
    advanced = [f for f, t in skel.FEATURES.items() if t == skel.ADVANCED]
    admin_ok = [f for f in skel.FEATURES if m.can_use("helmsman", "admin", f)[0]]
    user_basic = [f for f in basic if m.can_use("u1", "user", f)[0]]
    adv_default = {f: m.can_use("u1", "user", f)[1] for f in advanced}
    negatives = {
        "grant_no_payment": m.grant("u1", "single", {"matrix_social"})[1],
        "grant_package_no_payment": m.grant("u1", "package", set(advanced))[1],
        "non_platform_switch": m.set_switch("user", "matrix_social", True)[1],
        "unknown_feature": m.can_use("u1", "user", "no-such")[1],
        "bad_kind": m.grant("u1", "lifetime", {"matrix_social"}, payment_verified=True)[1],
    }
    # 平台开高级开关后仍须权益: 开关≠开通, 无支付核实权益恒0
    opened = [f for f in advanced if m.set_switch("platform", f, True)[0]]
    adv_after_open = {f: m.can_use("u1", "user", f)[1] for f in advanced}
    role_cols = bus_mod.ROLE_COLUMNS
    result = {
        "piece": "production-connect-sixteenth", "column": "membership-switch", "sock": "SOCK-15",
        "interface_cards": len(cards), "unique_ids": len({v["id"] for v in cards.values()}),
        "features": len(skel.FEATURES), "basic": sorted(basic), "advanced": sorted(advanced),
        "feature_column_mapped_ok": mapped_ok,
        "switch_only_no_column": sorted(f for f, c in FEATURE_COLUMN.items() if c is None),
        "price": skel.PRICE, "entitlements": len(m.entitlements),
        "admin_can_use": len(admin_ok), "user_basic_can_use": len(user_basic),
        "advanced_default_deny": adv_default, "platform_opened": len(opened),
        "advanced_after_open_deny": adv_after_open,
        "role_columns": {"user": len(role_cols["user"]), "public": len(role_cols["public"])},
        "membership_column_in_user_set": "membership-switch" in role_cols["user"],
        "negatives": negatives, "audit_entries": len(m.audit),
        "card_sha256_sample": {k: cards[k]["sha256"][:16] for k in sorted(cards)[:3]},
    }
    assert len(cards) == 20 and result["unique_ids"] == 20
    assert all(mapped_ok.values()) and len(mapped_ok) == 5
    assert skel.PRICE is None and len(m.entitlements) == 0
    assert len(admin_ok) == 7 and len(user_basic) == 2
    assert set(adv_default.values()) == {"switch_off"}
    assert set(adv_after_open.values()) == {"advanced_requires_entitlement"}
    assert negatives["grant_no_payment"] == "payment_reserved_not_connected"
    assert negatives["non_platform_switch"] == "only_platform_circle_controls_switch"
    return result

if __name__ == "__main__":
    r = run()
    (HERE / "live-result.json").write_text(
        json.dumps(r, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(r, ensure_ascii=False, indent=2))
