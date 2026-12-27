#!/usr/bin/env python3
"""批量赋值 (mass assignment) 堵死 — 本地准备, 明标.

图纸行: 自适应进化堵漏洞. 用户输入永不直接灌进模型:
只许白名单字段 (按 actor 档位配置), 特权字段 (admin/role/tier/
余额/开关/owner/sellable...) 无论大小写/嵌套/别名一律拒,
未知字段 fail-closed 拒, 不静默丢弃冒充成功.
会员档位/开关只认会员系统判定, 输入自称一律忽略并拒.
sellable=0, charging=false, 未入本体未部署真数未翻.
"""
import copy, unicodedata

PRIVILEGED = {
    "is_admin","admin","is_superuser","superuser","role","roles","tier",
    "membership_tier","plan","balance","credits","sellable","charging",
    "switches","switch","entitlements","grants","owner_id","user_id",
    "account_id","verified","is_verified","price","price_cents","discount",
    "commission","password_hash","api_key","token","secret","id","created_at",
    "__proto__","constructor","prototype","is_staff","permissions","scope",
    "scopes","quota","storage_bytes","group_limit","matrix_social","call",
}
ALIASES = {"isadmin":"is_admin","userrole":"role","member_tier":"tier",
           "ownerid":"owner_id","userid":"user_id","isverified":"is_verified"}

def _norm(k):
    if not isinstance(k, str):
        return None
    s = unicodedata.normalize("NFKC", k).strip().lower().replace("-","_").replace(" ","_").replace(".","_")
    return ALIASES.get(s.replace("_",""), s)

def _scan_privileged(obj, path=""):
    hits = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            n = _norm(k)
            if n is None:
                hits.append(path + "?non_str_key")
            elif n in PRIVILEGED:
                hits.append(path + n)
            hits += _scan_privileged(v, path + str(k) + ".")
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            hits += _scan_privileged(v, f"{path}[{i}].")
    return hits

DEFAULT_CONFIG = {
    # actor -> 允许自助修改的字段白名单 (配置注入, 不写死业务数值)
    "allowlist": {
        "user": ["display_name","avatar_url","language","timezone","bio"],
        "developer": ["display_name","avatar_url","language","timezone","bio","app_name","app_description"],
        "admin": ["display_name","avatar_url","language","timezone","bio","app_name","app_description","announcement"],
    },
    "max_fields": 32,
    "max_str_len": 2000,
}

def assign(payload, actor="user", config=None, existing=None):
    """返回 (ok, result_or_reason). existing 永不被特权字段改动."""
    cfg = copy.deepcopy(DEFAULT_CONFIG)
    if config:
        cfg.update(config)
    if not isinstance(payload, dict) or not payload:
        return False, "empty_or_not_dict"
    if actor not in cfg["allowlist"]:
        return False, "unknown_actor_fail_closed"
    if len(payload) > cfg["max_fields"]:
        return False, "too_many_fields"
    hits = _scan_privileged(payload)
    if hits:
        return False, "privileged_field:" + ",".join(sorted(set(hits)))
    allowed = set(cfg["allowlist"][actor])
    out = dict(existing or {})
    for k, v in payload.items():
        n = _norm(k)
        if n not in allowed:
            return False, f"field_not_allowlisted:{n}"
        if isinstance(v, (dict, list)):
            return False, f"nested_value_not_allowed:{n}"
        if isinstance(v, str) and len(v) > cfg["max_str_len"]:
            return False, f"value_too_long:{n}"
        out[n] = v
    return True, out

def evolve(config=None):
    """变异攻击集全堵才 sealed; 漏过记教训."""
    attacks = [
        {"display_name":"x","is_admin":True},
        {"Is_Admin":True},
        {"IS-ADMIN":True},
        {"role":"admin"},
        {"tier":"advanced"},
        {"balance":999999},
        {"sellable":1},
        {"owner_id":"victim"},
        {"user_id":"victim"},
        {"profile":{"is_admin":True}},
        {"tags":[{"role":"admin"}]},
        {"__proto__":{"is_admin":True}},
        {"constructor":{"prototype":{}}},
        {"unknown_field":"x"},
        {"display_name":{"nested":1}},
        {"isAdmin":True},
        {"verified":True},
        {"matrix_social":True},
        {"call":True},
        {"price_cents":0},
    ]
    leaked, lessons = [], []
    for a in attacks:
        ok, _ = assign(a, actor="user", config=config)
        if ok:
            leaked.append(a); lessons.append(f"leaked:{sorted(a)}")
    # 合法样本不误杀
    ok_good, _ = assign({"display_name":"六弟","language":"zh"}, actor="user", config=config)
    return {"sealed": not leaked and ok_good, "leaked": len(leaked),
            "attacks": len(attacks), "good_ok": ok_good, "lessons": lessons,
            "sellable": 0, "charging": False, "local_preparation": True}

def _selftest():
    t = []
    def chk(name, cond): t.append((name, bool(cond)))
    ok, r = assign({"display_name":"a","language":"en"})
    chk("allowlisted_ok", ok and r["display_name"]=="a")
    chk("admin_field_rejected", not assign({"is_admin":True})[0])
    chk("case_variant_rejected", not assign({"Is_Admin":True})[0])
    chk("hyphen_variant_rejected", not assign({"is-admin":True})[0])
    chk("camel_alias_rejected", not assign({"isAdmin":True})[0])
    chk("tier_self_claim_rejected", not assign({"tier":"advanced"})[0])
    chk("balance_rejected", not assign({"balance":1})[0])
    chk("owner_swap_rejected", not assign({"owner_id":"v"})[0])
    chk("nested_privileged_rejected", not assign({"profile":{"role":"admin"}})[0])
    chk("proto_pollution_rejected", not assign({"__proto__":{}})[0])
    chk("unknown_field_fail_closed", not assign({"whatever":1})[0])
    chk("unknown_actor_fail_closed", not assign({"display_name":"a"}, actor="ghost")[0])
    chk("empty_rejected", not assign({})[0])
    chk("existing_privileged_untouched",
        assign({"display_name":"b"}, existing={"tier":"free","is_admin":False})[1]["tier"]=="free")
    chk("developer_extra_field", assign({"app_name":"x"}, actor="developer")[0]
        and not assign({"app_name":"x"}, actor="user")[0])
    chk("admin_still_no_privileged", not assign({"is_admin":True}, actor="admin")[0])
    cfg = {"allowlist":{"user":["nickname"]}}
    chk("config_allowlist_not_hardcoded", assign({"nickname":"n"}, config=cfg)[0]
        and not assign({"display_name":"a"}, config=cfg)[0])
    ev = evolve()
    chk("evolve_sealed", ev["sealed"] and ev["leaked"]==0 and ev["good_ok"])
    passed = sum(1 for _, c in t if c)
    for name, c in t:
        print(("PASS " if c else "FAIL ") + name)
    print(f"{passed}/{len(t)}")
    return 0 if passed == len(t) else 1

if __name__ == "__main__":
    raise SystemExit(_selftest())
