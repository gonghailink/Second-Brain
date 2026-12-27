#!/usr/bin/env python3
"""越权堵死代码（漏洞自适应进化线，本地准备，未部署、未碰生产/凭证）。

定版口径：
- 四系统：大脑/总线/会员系统/驾驶舱。套餐/权限/开关只在会员系统判定，
  总线只拉线验票 fail-closed，驾驶舱只展示购买入口，大脑只记图纸不授权。
- 用户 AI 的权限 = 用户本人的权限，同一会员开关，不另开后门。
- 开关默认关；保留开关（通话/矩阵社交/军师 API 外卖）先于 admin/grant 全关。
- 管理员超集不看别人原始数据，只看元数据汇总。
- 保留域（钱/凭证/物理/不可逆删除/对外承诺/生产切换/首收）须掌舵人放行，
  admin 也不能自批。sellable=0、charging=false。
- 自报授权不算数：档位/开关只认会员系统判定回包（verdict），
  主体自称的 role/tier/grants 一律忽略，防伪造提权。
"""
import time

RESERVED_SWITCHES = {"call", "matrix_social", "strategist_api_sell"}
RETAINED_ACTIONS = {"charge", "first_charge", "credential_issue", "physical",
                    "delete_irreversible", "external_commitment",
                    "production_cutover", "price_change"}
# 只有会员系统能做的判定动作；其余系统/角色做即越权
MEMBERSHIP_ONLY = {"set_tier", "grant_switch", "revoke_switch", "set_price"}
KNOWN_ACTIONS = {"read", "write_own", "use_switch", "share", "metadata_read",
                 "verify_ticket"} | MEMBERSHIP_ONLY | RETAINED_ACTIONS
DEFAULTS = {
    # 档位序走配置不写死数值；pending_ruling 表示未裁定，拒绝不冒充
    "tier_order": ("free", "entry", "medium", "advanced"),
    "admin_metadata_only": True,
    "sellable": 0,
    "charging": False,
}

def _cfg(config):
    c = dict(DEFAULTS); c.update(config or {}); return c

def _deny(reason):
    return {"ok": False, "reason": reason, "sellable": 0, "charging": False,
            "raw_data": None}

def _tier_rank(tier, c):
    order = tuple(c["tier_order"])
    return order.index(tier) if tier in order else None

def authorize(subject, action, resource=None, verdict=None, config=None,
              now=None, james_approved=False):
    """越权判定闸：任一面不过即拒（fail-closed），全过才放行。

    subject: {id, role, actor_system, claimed_tier?, claimed_grants?}（自称忽略）
    verdict: 会员系统判定回包 {tier, switches:{名:bool}, exp}，唯一授权源
    resource: {owner_id, required_tier?, switch?, shared_with?, public?}
    """
    c = _cfg(config); now = int(time.time()) if now is None else int(now)
    resource = resource or {}
    if not isinstance(subject, dict) or not subject.get("id"):
        return _deny("bad_subject")
    if action not in KNOWN_ACTIONS:
        return _deny("unknown_action")                      # 未知动作全挡
    switch = resource.get("switch")
    # 保留开关先于一切（含 admin/grant）：预留未开，谁来都关
    if switch in RESERVED_SWITCHES or action in RESERVED_SWITCHES:
        return _deny("reserved_off")
    # 保留域须掌舵人放行，admin 不能自批
    if action in RETAINED_ACTIONS and not james_approved:
        return _deny("retained_domain_needs_james")
    # 判定动作只有会员系统能做：总线/驾驶舱/大脑/用户/admin 做即越权
    if action in MEMBERSHIP_ONLY and subject.get("actor_system") != "membership":
        return _deny("membership_only_action")
    if action == "verify_ticket" and subject.get("actor_system") not in ("bus", "membership"):
        return _deny("bus_verify_only")
    if subject.get("actor_system") == "membership" and action in MEMBERSHIP_ONLY:
        return {"ok": True, "reason": "membership_decision", "sellable": 0,
                "charging": False, "raw_data": None}
    # 跨用户越权（IDOR）：非本人、非公开、未被分享，一律拒；admin 原始数据也拒
    owner = resource.get("owner_id")
    if owner and owner != subject["id"]:
        shared = subject["id"] in (resource.get("shared_with") or [])
        if action == "metadata_read" and subject.get("role") == "admin" \
                and c["admin_metadata_only"]:
            return {"ok": True, "reason": "admin_metadata_only",
                    "sellable": 0, "charging": False, "raw_data": None}
        if not (resource.get("public") and action == "read") and not shared:
            return _deny("cross_user_denied")
        if shared and action not in ("read", "metadata_read"):
            return _deny("shared_read_only")                # 分享只读，不给写
    if action in ("verify_ticket", "metadata_read") or \
            subject.get("actor_system") == "membership":
        return {"ok": True, "reason": "allowed", "sellable": 0,
                "charging": False, "raw_data": None}
    # 以下须会员判定回包：无回包/过期/档位未知全拒，自称档位授权不算数
    if not isinstance(verdict, dict):
        return _deny("no_membership_verdict")
    exp = verdict.get("exp")
    if not isinstance(exp, (int, float)) or exp <= now:
        return _deny("verdict_expired")
    rank = _tier_rank(verdict.get("tier"), c)
    if rank is None:
        return _deny("tier_unknown_or_pending")             # 未裁定不冒充
    need = resource.get("required_tier")
    if need is not None:
        need_rank = _tier_rank(need, c)
        if need_rank is None or rank < need_rank:
            return _deny("tier_insufficient")
    if switch:
        switches = verdict.get("switches") or {}
        if switches.get(switch) is not True:                # 默认关，须判定为真
            claimed = switch in (subject.get("claimed_grants") or [])
            return _deny("forged_grant_ignored" if claimed else "switch_off")
    if action == "share" and not resource.get("owner_consent"):
        return _deny("share_needs_owner_consent")
    return {"ok": True, "reason": "allowed", "tier": verdict.get("tier"),
            "sellable": 0, "charging": False, "raw_data": None}

def selftest():
    now = 1_800_000_000
    user = {"id": "u1", "role": "user", "actor_system": "cockpit"}
    admin = {"id": "root", "role": "admin", "actor_system": "cockpit"}
    bus = {"id": "bus", "role": "system", "actor_system": "bus"}
    member_sys = {"id": "ms", "role": "system", "actor_system": "membership"}
    verdict = {"tier": "medium", "exp": now + 600,
               "switches": {"data_api": True, "call": True}}
    own = {"owner_id": "u1", "required_tier": "entry", "switch": "data_api"}
    other = {"owner_id": "u2", "required_tier": "free"}
    c = [
        authorize(user, "use_switch", own, verdict, now=now)["ok"],
        # 跨用户 IDOR 堵死；admin 看别人原始数据也堵，只给元数据
        authorize(user, "read", other, verdict, now=now)["reason"] == "cross_user_denied",
        authorize(admin, "read", other, verdict, now=now)["ok"] is False,
        authorize(admin, "metadata_read", other, now=now)["raw_data"] is None,
        # 保留开关先于 admin/grant：判定回包写 True 也关
        authorize(admin, "use_switch", {**own, "switch": "call"},
                  verdict, now=now)["reason"] == "reserved_off",
        authorize(user, "use_switch", {**own, "switch": "matrix_social"},
                  verdict, now=now)["ok"] is False,
        # 伪造提权：自称档位/授权、无会员回包、回包过期全拒
        authorize({**user, "claimed_tier": "advanced"}, "use_switch", own,
                  None, now=now)["reason"] == "no_membership_verdict",
        authorize({**user, "claimed_grants": ["data_api"]}, "use_switch", own,
                  {**verdict, "switches": {}}, now=now)["reason"] == "forged_grant_ignored",
        authorize(user, "use_switch", own,
                  {**verdict, "exp": now - 1}, now=now)["reason"] == "verdict_expired",
        authorize(user, "use_switch", {**own, "required_tier": "advanced"},
                  verdict, now=now)["reason"] == "tier_insufficient",
        authorize(user, "use_switch", own,
                  {**verdict, "tier": "pending_ruling"}, now=now)["ok"] is False,
        # 系统边界：改档/开开关只有会员系统，总线只能验票
        authorize(bus, "grant_switch", own, verdict, now=now)["reason"] == "membership_only_action",
        authorize(admin, "set_tier", own, verdict, now=now)["ok"] is False,
        authorize(member_sys, "grant_switch", own, now=now)["ok"],
        authorize(bus, "verify_ticket", {}, now=now)["ok"],
        authorize(user, "verify_ticket", {}, verdict, now=now)["ok"] is False,
        # 保留域 admin 不能自批；掌舵人放行才过
        authorize(admin, "charge", own, verdict, now=now)["reason"] == "retained_domain_needs_james",
        authorize(admin, "delete_irreversible", own, verdict, now=now)["ok"] is False,
        # 分享只读+须主人同意；未知动作全挡；档位序可配置不写死
        authorize(user, "write_own", {**other, "shared_with": ["u1"]},
                  verdict, now=now)["reason"] == "shared_read_only",
        authorize(user, "share", own, verdict, now=now)["reason"] == "share_needs_owner_consent",
        authorize(user, "teleport", own, verdict, now=now)["reason"] == "unknown_action",
        authorize(user, "use_switch", own, verdict, now=now,
                  config={"tier_order": ("free", "medium", "entry", "advanced")})["ok"] is False,
    ]
    print(f"selftest {sum(c)}/{len(c)}")
    return all(c)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
