"""权益样机测试 (batch25)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from entitlement import DAY, Entitlement

T0 = 1_767_000_000.0


def test_free_basic_open():
    e = Entitlement()
    r = e.entitlement("u1", "mother_basic", T0)
    assert r == {"allowed": True, "via": "free", "expires_at": None}


def test_no_entitlement_denied():
    e = Entitlement()
    r = e.entitlement("u1", "matrix_social", T0)
    assert r["allowed"] is False and r["via"] == "none"


def test_single_purchase():
    e = Entitlement()
    e.grant("o1", "u1", "single:matrix_social", T0)
    r = e.entitlement("u1", "matrix_social", T0 + DAY)
    assert r["allowed"] and r["via"] == "single"
    assert r["expires_at"] == T0 + 30 * DAY
    # 单买不串其他功能
    assert e.entitlement("u1", "kb_node", T0)["allowed"] is False


def test_member_covers_all_member_features():
    e = Entitlement()
    e.grant("o1", "u1", "member", T0)
    for s in ("own_key_model", "matrix_social", "kb_node", "endpoint_device"):
        r = e.entitlement("u1", s, T0 + DAY)
        assert r["allowed"] and r["via"] == "member", s


def test_package_partial():
    e = Entitlement()
    e.grant("o1", "u1", "package:data", T0)
    assert e.entitlement("u1", "kb_node", T0)["via"] == "package"
    assert e.entitlement("u1", "matrix_social", T0)["allowed"] is False


def test_dual_mode_user_choice_union():
    # 双模式自选: 单买 + 套餐并存取并集, 到期取最晚
    e = Entitlement()
    e.grant("o1", "u1", "single:kb_node", T0)
    e.grant("o2", "u1", "package:data", T0 + 10 * DAY)
    r = e.entitlement("u1", "kb_node", T0 + 11 * DAY)
    assert r["allowed"] and r["expires_at"] == T0 + 40 * DAY


def test_order_replay_idempotent():
    e = Entitlement()
    g1 = e.grant("o1", "u1", "member", T0)
    g2 = e.grant("o1", "u1", "member", T0 + DAY)  # 回调重放
    assert g1 is g2 and len(e.grants) == 1
    assert e.entitlement("u1", "kb_node", T0)["expires_at"] == T0 + 30 * DAY


def test_expiry_and_renewal_stacking():
    e = Entitlement()
    e.grant("o1", "u1", "member", T0)
    assert e.entitlement("u1", "kb_node", T0 + 31 * DAY)["allowed"] is False
    e.grant("o2", "u1", "member", T0 + 10 * DAY)  # 未过期续费顺延
    r = e.entitlement("u1", "kb_node", T0 + 45 * DAY)
    assert r["allowed"] and r["expires_at"] == T0 + 60 * DAY


def test_admin_superset_no_membership_gate():
    e = Entitlement(admins={"boss"})
    for s in ("mother_basic", "matrix_social", "public_mcp"):
        r = e.entitlement("boss", s, T0)
        assert r["allowed"] and r["via"] == "admin", s
    assert len(e.my_entitlements("boss", T0)) == 12


def test_refund_revokes_human_only():
    e = Entitlement()
    e.grant("o1", "u1", "member", T0)
    try:
        e.refund("o1", approver="ai")
        raise AssertionError("ai refund must be rejected")
    except PermissionError:
        pass
    e.refund("o1", approver="human")
    assert e.entitlement("u1", "kb_node", T0)["allowed"] is False


def test_unknown_sku_and_switch_rejected():
    e = Entitlement()
    for fn in (lambda: e.grant("o1", "u1", "single:nope", T0),
               lambda: e.entitlement("u1", "nope", T0)):
        try:
            fn()
            raise AssertionError("unknown must be rejected")
        except KeyError:
            pass


def test_user_isolation_and_audit():
    e = Entitlement()
    e.grant("o1", "u1", "member", T0)
    assert e.entitlement("u2", "kb_node", T0)["allowed"] is False
    assert [a["event"] for a in e.audit] == ["grant"]
    mine = {x["switch"] for x in e.my_entitlements("u1", T0)}
    assert "kb_node" in mine and "mother_basic" in mine
    assert "public_mcp" not in mine


if __name__ == "__main__":
    fns = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    for fn in fns:
        fn()
        print("ok", fn.__name__)
    print(f"{len(fns)}/{len(fns)} passed")
