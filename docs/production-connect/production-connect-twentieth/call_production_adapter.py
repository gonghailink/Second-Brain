"""生产接通二十：call-placeholder SOCK-11 接仓内 20 张接口卡 + 总线角色栏目集真数，只读。
骨架不动骨；真数源=仓内 docs/skeleton/*-skeleton/interface-card.json
+ docs/bus-wiring/bus_wiring.py ROLE_COLUMNS。
生产状态 OFF_RESERVED 三面全关（含管理员）；内存探针开闸仅验闸，
不等于开通、不租机不建账号不买号码、媒体不进 D1/大脑。0 模型跳。
"""
import glob
import json
import os
import sys

BASE = os.path.expanduser("~/workspace/brain-maintenance/realwork-20261222")
REPO = os.path.expanduser("~/workspace/repos/second-brain")
sys.path.insert(0, os.path.join(BASE, "call-placeholder-skeleton"))
sys.path.insert(0, os.path.join(REPO, "docs/bus-wiring"))
from call_placeholder import FOUR_GATES, CallPlaceholder  # noqa: E402
from bus_wiring import ROLE_COLUMNS  # noqa: E402

ROLES = ("admin", "team", "user", "public", "helmsman")


def expect_denied(fn):
    try:
        fn()
    except (PermissionError, ValueError) as exc:
        return str(exc)
    return None


def run():
    cards = {}
    for path in sorted(glob.glob(os.path.join(
            REPO, "docs/skeleton/*-skeleton/interface-card.json"))):
        with open(path, encoding="utf-8") as fh:
            card = json.load(fh)
        cards[card["id"]] = card
    call_card = cards.get("SOCK-11", {})
    reachable = {}
    for role, cols in ROLE_COLUMNS.items():
        reachable[role] = cols is None or "call-placeholder" in cols

    cp = CallPlaceholder()
    result = {
        "column": "call-placeholder SOCK-11",
        "interface_cards": len(cards),
        "unique_card_ids": len(set(cards)),
        "call_card_errors": call_card.get("errors", []),
        "role_reachable_grey": reachable,
        "state_default": cp.state,
        "placeholder": {r: cp.placeholder(r) for r in ROLES},
    }
    # OFF_RESERVED：所有角色（含管理员/掌舵人）开房/加入恒拒
    result["start_denied"] = {
        r: expect_denied(lambda r=r: cp.start_call(r, "room-1"))
        for r in ROLES}
    result["join_denied_admin"] = expect_denied(
        lambda: cp.join_call("admin", "room-1"))
    # 不租机/不建账号/不买号码/SIP
    result["provision_denied"] = {
        k: expect_denied(lambda k=k: cp.provision("admin", k))
        for k in ("vm", "account", "number", "sip")}
    # 拨开关闸：非掌舵人拒、四闸缺拒、付费拒、公共范围拒
    full = {g: True for g in FOUR_GATES}
    result["enable_by_admin"] = expect_denied(
        lambda: cp.request_enable("admin", full))
    result["enable_gates_missing"] = expect_denied(
        lambda: cp.request_enable("helmsman", {"helmsman_order": True}))
    result["enable_paid"] = expect_denied(
        lambda: cp.request_enable("helmsman", full, paid=True))
    result["enable_public_scope"] = expect_denied(
        lambda: cp.request_enable("helmsman", full, scope="public"))
    result["usage_while_off"] = expect_denied(lambda: cp.record_usage(1))
    result["public_open_missing_gates"] = expect_denied(
        lambda: cp.request_public_open("helmsman", {}))

    # 内存探针：掌舵人+四闸齐+免费+仅团队测试（生产不开通）
    result["probe_enable"] = cp.request_enable("helmsman", full)
    result["probe_team_start"] = cp.start_call("team", "room-probe")
    result["probe_user_denied"] = expect_denied(
        lambda: cp.start_call("user", "room-probe"))
    result["probe_usage_warn"] = cp.record_usage(900)
    result["probe_usage_stop"] = cp.record_usage(50)
    result["state_after_stop"] = cp.state
    result["audit_count"] = len(cp.audit_log())
    result["production_state"] = "OFF_RESERVED_not_opened"
    result["deployed"] = 0
    result["sellable"] = 0
    return result


if __name__ == "__main__":
    out = run()
    here = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(here, "live-result.json"), "w",
              encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    print(json.dumps(out, ensure_ascii=False, indent=2))
