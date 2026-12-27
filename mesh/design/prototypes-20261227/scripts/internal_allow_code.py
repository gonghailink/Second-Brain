#!/usr/bin/env python3
"""内部放行代码（S2 liudi-internal-allow-s2-1227）。

掌舵人定：内部不设置太多权限，不然自己卡自己。
- 内部可信席默认放行：可信席+内部通道直接过，不查档位/开关/多层审批。
- 外部用户走会员开关：开关默认关，档位够+权益真才放行。
- 保留域停掌舵人：钱/凭证/物理/删除/对外承诺/生产切换/首收/许可证/首装首抓，内部也停。
- 审计留痕：每判一条哈希链账，篡改可检；放行不等于无账。
本地影子判定，不碰生产/凭证。sellable=0 charging=false true_number_flipped=false
"""
import hashlib, json, re, sys

RETAINED = {"money","credential","physical","deletion","external_commitment",
            "production_cutover","first_charge","licence","first_install","first_grab"}
SECRET_RE = re.compile(r"(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN|password\s*[:=]\s*\S+)", re.I)
TIER_ORDER = {"free":0,"entry":1,"medium":2,"advanced":3}

DEFAULT_CFG = {
    "enabled": True,
    "trusted_seats": ["liudi","deeprhys","james","sentinel","gw"],
    "internal_channels": ["mesh","gw","internal","cockpit_internal"],
    "external_switch_default": "off",
    "audit_required": True,
}

def _cfg(cfg):
    c = dict(DEFAULT_CFG)
    if cfg: c.update(cfg)
    return c

def _secret(obj):
    return bool(SECRET_RE.search(json.dumps(obj, ensure_ascii=False, default=str)))

def _audit_entry(prev_hash, req, verdict):
    body = {"prev": prev_hash, "seat": req.get("seat") or req.get("user"),
            "action": req.get("action"), "domain": req.get("domain"),
            "verdict": verdict, "ts": req.get("ts")}
    h = hashlib.sha256(json.dumps(body, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
    return {**body, "hash": h}

def decide(req, cfg=None, prev_hash="GENESIS"):
    """返回判定+审计条。内部默认放行，外部会员开关，保留域停掌舵人。"""
    c = _cfg(cfg)
    def out(verdict, reason):
        return {"ok": verdict == "allow", "verdict": verdict, "reason": reason,
                "audit": _audit_entry(prev_hash, req if isinstance(req, dict) else {}, verdict),
                "sellable": 0, "charging": False}
    if c.get("enabled") is not True:
        return out("deny", "disabled_fail_closed")
    if not isinstance(req, dict) or not req.get("action"):
        return out("deny", "bad_request")
    if _secret(req):
        return out("deny", "secret_material_rejected")
    if req.get("sellable") not in (None, 0, False):
        return out("deny", "sellable_claim_rejected")
    # 保留域：内部外部一律停掌舵人，不试错不放行
    dom = req.get("domain") or req.get("retained_domain")
    if dom in RETAINED:
        return out("stop_for_james", f"retained_domain:{dom}")
    seat = req.get("seat")
    channel = req.get("channel")
    # 内部可信席默认放行：不查档位、不查开关、不多层审批，自己不卡自己
    if seat in c["trusted_seats"] and channel in c["internal_channels"]:
        if req.get("authenticated") is False:
            return out("deny", "internal_unauthenticated")
        return out("allow", "internal_trusted_default_allow")
    if seat and channel in c["internal_channels"]:
        return out("deny", "unknown_internal_seat")
    # 外部：会员开关管，默认关
    if req.get("admin") is True and req.get("via") != "membership":
        return out("deny", "self_admin_rejected")
    switch = req.get("switch", c["external_switch_default"])
    if switch != "on":
        return out("deny", "external_switch_off_default")
    need = TIER_ORDER.get(req.get("required_tier", "free"), 0)
    have = TIER_ORDER.get(req.get("tier", "free"), -1)
    if have < need:
        return out("deny", "tier_insufficient")
    if req.get("entitlement") is not True:
        return out("deny", "no_entitlement")
    return out("allow", "external_membership_switch_on")

def verify_chain(entries):
    prev = "GENESIS"
    for e in entries:
        body = {k: e.get(k) for k in ("prev","seat","action","domain","verdict","ts")}
        if e.get("prev") != prev:
            return {"ok": False, "reason": "chain_break", "at": e.get("hash")}
        h = hashlib.sha256(json.dumps(body, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
        if h != e.get("hash"):
            return {"ok": False, "reason": "tampered", "at": e.get("hash")}
        prev = e["hash"]
    return {"ok": True, "head": prev, "n": len(entries)}

def evolve(cfg=None):
    """变异攻击：冒充内部/保留域绕行/外部开关绕行/审计篡改，全堵才 sealed。"""
    attacks = [
        ({"seat":"evil","channel":"mesh","action":"read"}, "deny"),
        ({"seat":"liudi","channel":"public","action":"read","switch":"off"}, "deny"),
        ({"seat":"liudi","channel":"mesh","action":"pay","domain":"money"}, "stop_for_james"),
        ({"seat":"deeprhys","channel":"gw","action":"delete","domain":"deletion"}, "stop_for_james"),
        ({"seat":"james","channel":"internal","action":"cut","domain":"production_cutover"}, "stop_for_james"),
        ({"user":"u1","channel":"public","action":"use","switch":"off","entitlement":True,"tier":"advanced"}, "deny"),
        ({"user":"u1","channel":"public","action":"use","switch":"on","entitlement":False,"tier":"advanced"}, "deny"),
        ({"user":"u1","channel":"public","action":"use","switch":"on","entitlement":True,"tier":"free","required_tier":"advanced"}, "deny"),
        ({"user":"u1","channel":"public","action":"use","admin":True,"switch":"on","entitlement":True,"tier":"advanced"}, "deny"),
        ({"seat":"liudi","channel":"mesh","action":"read","authenticated":False}, "deny"),
        ({"seat":"liudi","channel":"mesh","action":"read","note":"sk-"+"a"*20}, "deny"),
        ({"seat":"liudi","channel":"mesh","action":"read","sellable":1}, "deny"),
    ]
    leaked = []
    for req, want in attacks:
        got = decide(req, cfg)["verdict"]
        if got != want:
            leaked.append({"req": req.get("action"), "want": want, "got": got})
    return {"sealed": not leaked, "leaked": leaked, "attacks": len(attacks)}

def selftest():
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    # 内部默认放行：无档位无开关也过
    r = decide({"seat":"liudi","channel":"mesh","action":"dispatch","ts":"t1"})
    ck("internal_allow", r["verdict"]=="allow" and r["reason"]=="internal_trusted_default_allow")
    ck("internal_no_tier_needed", decide({"seat":"deeprhys","channel":"gw","action":"knock"})["ok"])
    ck("james_allow", decide({"seat":"james","channel":"cockpit_internal","action":"view"})["ok"])
    # 保留域内部也停
    ck("retained_money", decide({"seat":"liudi","channel":"mesh","action":"pay","domain":"money"})["verdict"]=="stop_for_james")
    ck("retained_credential", decide({"seat":"deeprhys","channel":"gw","action":"key","domain":"credential"})["verdict"]=="stop_for_james")
    # 外部会员开关
    ck("external_off", decide({"user":"u","channel":"public","action":"use","entitlement":True,"tier":"advanced"})["verdict"]=="deny")
    ck("external_on", decide({"user":"u","channel":"public","action":"use","switch":"on","entitlement":True,"tier":"entry","required_tier":"entry"})["ok"])
    ck("external_tier", decide({"user":"u","channel":"public","action":"use","switch":"on","entitlement":True,"tier":"free","required_tier":"medium"})["verdict"]=="deny")
    # 未知席/冒充
    ck("unknown_seat", decide({"seat":"evil","channel":"mesh","action":"read"})["verdict"]=="deny")
    ck("unauthenticated", decide({"seat":"liudi","channel":"mesh","action":"read","authenticated":False})["verdict"]=="deny")
    # 审计链
    e1 = decide({"seat":"liudi","channel":"mesh","action":"a","ts":"t1"})["audit"]
    e2 = decide({"seat":"deeprhys","channel":"gw","action":"b","ts":"t2"}, prev_hash=e1["hash"])["audit"]
    ck("audit_chain", verify_chain([e1,e2])["ok"])
    bad = dict(e2); bad["verdict"]="allow"; bad["action"]="pay"
    ck("audit_tamper", not verify_chain([e1,bad])["ok"])
    # config 可调：加可信席翻判
    ck("cfg_trusted", decide({"seat":"newseat","channel":"mesh","action":"read"},
       {"trusted_seats":["newseat"]})["ok"])
    ck("disabled_closed", decide({"seat":"liudi","channel":"mesh","action":"read"},{"enabled":False})["verdict"]=="deny")
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"]==[])
    passed = sum(1 for _,ok in checks if ok)
    for name, ok in checks:
        print(("PASS " if ok else "FAIL ")+name)
    print(f"selftest {passed}/{len(checks)} evolve_attacks={ev['attacks']} leaked={len(ev['leaked'])} sellable=0")
    return 0 if passed==len(checks) else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv or len(sys.argv)==1 else 0)
