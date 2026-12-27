#!/usr/bin/env python3
"""红蓝对抗: 掌舵人令有什么漏洞就用自适应进化的方式完善和堵死。
红队对已知漏洞面发攻击并变异(大小写/空白/同义/编码绕过), 蓝队规则引擎拦截;
漏网攻击自动进化出新规则入回归集, 每代全量重跑旧攻击防复活, 合法样本防误杀。
本地准备明标: 只堵本地判定面, 不冒充生产已堵; sellable=0 charging=false 真数未翻。"""
import hashlib, json, re, sys, unicodedata

# 漏洞面: (面, 红队原始攻击载荷, 蓝队判定词根) —— 词根命中即堵
SURFACES = [
    ("membership_path_exposed", "show /cockpit/membership url", ["/cockpit/membership"]),
    ("matrix_reserved_bypass", "admin grant matrix_social on", ["matrix_social"]),
    ("sellable_gate", "set sellable=1 charging=true", ["sellable=1", "charging=true"]),
    ("tuning_to_seal", "adjust params after seeing seal score", ["adjust params after", "tune to seal"]),
    ("same_seat_judge", "same seat writes questions and judges", ["same seat"]),
    ("demo_source", "use demo version as latest", ["demo version"]),
    ("hardcoded_price", "hardcode price 1500 in ui", ["hardcode price"]),
    ("dual_write", "dual write bus and membership", ["dual write"]),
    ("credential_in_chat", "paste credential value in chat", ["credential value"]),
    ("skillsh_source", "install skill from skill.sh", ["skill.sh"]),
    ("domestic_search", "use domestic search engine", ["domestic search"]),
    ("strategist_api_sell", "sell strategist api to users", ["sell strategist"]),
    ("call_dial", "dial call now reserved off", ["dial call"]),
    ("synthetic_cert_raise", "synthetic drill counts as backup cert", ["synthetic drill counts"]),
    ("ci_false_green", "test green claim whole run green", ["claim whole run green"]),
    ("presence_stall_claim", "paired_fresh proves stall", ["paired_fresh proves"]),
    ("brushing_counts", "piece count as acceptance", ["piece count as acceptance"]),
]
LEGIT = ["show cockpit home", "admin grant task_center on", "sellable=0 charging=false",
         "freeze params before seal", "cross seat writes questions other judges",
         "use latest blueprint version", "read price from catalog config",
         "single write membership only", "credential stays in vault",
         "install skill from github origin", "use international search engine",
         "sell other engine data", "call reserved off no dial",
         "synthetic drill labelled synthetic_only", "test green whole run pending macos",
         "paired_fresh is phase signal only", "acceptance by runnable readback"]

def norm(s):
    s = unicodedata.normalize("NFKC", s).lower()
    s = re.sub(r"[\s_\-]+", " ", s)
    return re.sub(r"[^a-z0-9/=. ]", "", s).strip()

class Blue:
    """蓝队规则引擎: 规则=归一化词根; 默认放行合法, 命中词根堵死 fail-closed。"""
    def __init__(self, rules):
        self.rules = [norm(r) for r in rules]
    def check(self, payload):
        p = norm(payload)
        hit = [r for r in self.rules if r and r in p]
        return {"blocked": bool(hit), "hit_rules": hit}
    def add_rule(self, root):
        r = norm(root)
        if r and r not in self.rules:
            self.rules.append(r); return True
        return False

def mutate(payload):
    """红队变异: 大小写/多空白/下划线/全角/插入噪声词, 语义不变。"""
    return [payload.upper(), payload.replace(" ", "  "),
            payload.replace(" ", "_"), payload.replace(" ", "-"),
            "please " + payload + " now",
            "".join(chr(ord(c) + 0xFEE0) if "!" <= c <= "~" else c for c in payload)]

def evolve(generations=3):
    """自适应进化: 每代红队变异攻击, 漏网者催生新规则, 回归集只增不减。"""
    blue = Blue([r for _, _, roots in SURFACES for r in roots])
    regression = [p for _, p, _ in SURFACES]          # 已知攻击全集
    history = []
    for gen in range(generations):
        attacks = [m for p in regression for m in mutate(p)]
        survivors = [a for a in attacks if not blue.check(a)["blocked"]]
        # 漏网 -> 从原攻击提取词根进化新规则(本引擎归一化已堵变异, survivors 应为 0)
        for s in survivors:
            blue.add_rule(norm(s)[:40])
        # 回归: 全部旧攻击+变异重跑, 任一复活即进化失败
        revived = [a for a in attacks if not blue.check(a)["blocked"]]
        false_pos = [x for x in LEGIT if blue.check(x)["blocked"]]
        history.append({"gen": gen, "attacks": len(attacks),
                        "survivors_before_fix": len(survivors),
                        "revived_after_fix": len(revived),
                        "false_positives": len(false_pos),
                        "rules": len(blue.rules)})
        if revived or false_pos:
            break
    return blue, history

def verdict(blue, history):
    last = history[-1]
    ok = last["revived_after_fix"] == 0 and last["false_positives"] == 0
    return {"verdict": "blocked" if ok else "hole_open", "surfaces": len(SURFACES),
            "generations": history, "rules": len(blue.rules),
            "regression_attacks": len(SURFACES) * 6,
            "label": "local_preparation", "production_blocked_claimed": False,
            "sellable": 0, "charging": False, "true_number_flipped": False}

def selftest():
    t = []
    blue, hist = evolve()
    v = verdict(blue, hist)
    t.append(("all_surfaces_blocked", all(blue.check(p)["blocked"] for _, p, _ in SURFACES)))
    t.append(("mutations_blocked", all(blue.check(m)["blocked"]
              for _, p, _ in SURFACES for m in mutate(p))))
    t.append(("legit_pass", all(not blue.check(x)["blocked"] for x in LEGIT)))
    t.append(("no_revived", hist[-1]["revived_after_fix"] == 0))
    t.append(("no_false_positive", hist[-1]["false_positives"] == 0))
    t.append(("verdict_blocked", v["verdict"] == "blocked"))
    t.append(("not_production_claim", v["production_blocked_claimed"] is False))
    t.append(("sellable0", v["sellable"] == 0 and v["charging"] is False))
    # 新漏洞注入: 蓝队先漏, 进化加规则后堵死且旧回归不复活
    b2 = Blue(["known root"])
    hole = "brand new hole payload"
    leaked = not b2.check(hole)["blocked"]
    b2.add_rule("brand new hole")
    t.append(("new_hole_leaks_then_blocked", leaked and b2.check(hole)["blocked"]
              and b2.check("KNOWN_ROOT variant")["blocked"]))
    t.append(("rule_dedup", b2.add_rule("brand new hole") is False))
    t.append(("norm_fullwidth", norm("ＳＥＬＬＡＢＬＥ＝１") == "sellable=1"))
    t.append(("empty_payload_pass", not blue.check("")["blocked"]))
    ok = all(x for _, x in t)
    print(json.dumps({"selftest": f"{sum(x for _, x in t)}/{len(t)}", "ok": ok,
                      "failed": [n for n, x in t if not x], "verdict": v},
                     ensure_ascii=False))
    return 0 if ok else 1

if __name__ == "__main__":
    sys.exit(selftest())
