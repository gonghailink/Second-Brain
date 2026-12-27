#!/usr/bin/env python3
"""漏洞审计: 掌舵人令有什么漏洞就用自适应进化的方式完善和堵死。
四面判定: 权限(默认拒/会员唯一判定源/总线只验票)、开关(默认关fail-closed/
reserved永关含admin)、地址外露(会员地址零外露/只在驾驶舱购买)、
硬编码(价格档位配额阈值走配置/绝对路径/密钥字面量只报行号不回显值)。
进化堵漏: 每洞生成修复候选+回归测, 复扫干净且回归过才算堵死, 不许口头关闭。
本地准备明标; sellable=0 charging=false 真数未翻, 未部署未改本体。"""
import hashlib, re, sys

RESERVED = {"matrix_social", "call"}          # OFF_RESERVED 永关
TIER_RANK = {"free": 0, "entry": 1, "medium": 2, "advanced": 3}
MEMBERSHIP_MARKERS = ("/cockpit/membership", "membership.internal",
                      "nexuscloud", "membership-admin")
SECRET_RE = re.compile(r"(?i)(api[_-]?key|secret|password|token)\s*[:=]\s*['\"][^'\"]{8,}['\"]")
ABS_PATH_RE = re.compile(r"(/home/[A-Za-z0-9_.-]+/|/Users/[A-Za-z0-9_.-]+/|[A-Za-z]:\\\\)")
PRICE_RE = re.compile(r"(?<![\w.])(1500|3500|7000|15\.0+|35\.0+|70\.0+)(?![\w])")
QUOTA_RE = re.compile(r"(?<![\w.])(300_?000_?000|1_?000_?000_?000|10_?000_?000_?000|4_?000_?000)(?![\w])")

def hole(face, kind, detail="", severity="high"):
    return {"face": face, "kind": kind, "detail": detail, "severity": severity,
            "status": "open",
            "fix_candidate": f"fix:{face}:{kind}",
            "regression_id": "reg-" + hashlib.sha256(
                f"{face}:{kind}:{detail}".encode()).hexdigest()[:10]}

def audit_permission(req):
    """req: subject/tier/action/min_tier/switch_on/reserved/judged_by/scope。"""
    holes = []
    if not req.get("subject"):
        holes.append(hole("permission", "anonymous_allowed_check", "no_subject"))
    if req.get("judged_by") != "membership":
        # 总线/驾驶舱自判权限 = 撤离未净的洞, 会员系统唯一判定源
        holes.append(hole("permission", "judgment_not_in_membership",
                          str(req.get("judged_by"))))
    if req.get("action") in RESERVED or req.get("reserved"):
        holes.append(hole("permission", "reserved_action_reachable",
                          str(req.get("action"))))
    if not req.get("switch_on"):
        holes.append(hole("permission", "switch_off_but_reached"))
    rank = TIER_RANK.get(req.get("tier"), -1)
    need = TIER_RANK.get(req.get("min_tier", "free"), 99)
    if rank < 0:
        holes.append(hole("permission", "unknown_tier", str(req.get("tier"))))
    elif rank < need and not req.get("admin"):
        holes.append(hole("permission", "tier_insufficient"))
    if req.get("scope") not in (None, "mcp:read", "mcp:advise"):
        holes.append(hole("permission", "write_scope_signable",
                          str(req.get("scope"))))
    allowed = not holes
    return {"allowed": allowed, "holes": holes,
            "verdict": "过" if allowed else "不过"}

def audit_switch(sw):
    """sw: name/default_on/owner/reserved/admin_can_open/sellable/charging/legal_pass。"""
    holes = []
    if sw.get("default_on"):
        holes.append(hole("switch", "default_on_not_fail_closed", sw.get("name", "")))
    if sw.get("owner") != "membership":
        holes.append(hole("switch", "switch_owner_not_membership",
                          str(sw.get("owner"))))
    if (sw.get("name") in RESERVED or sw.get("reserved")) and (
            sw.get("default_on") or sw.get("admin_can_open") or sw.get("grantable")):
        holes.append(hole("switch", "reserved_openable", sw.get("name", "")))
    if sw.get("charging") and not sw.get("legal_pass"):
        holes.append(hole("switch", "charging_before_legal_gate"))
    if sw.get("sellable") and not sw.get("first_charge_approved"):
        holes.append(hole("switch", "sellable_before_first_charge_ruling"))
    return {"holes": holes, "verdict": "过" if not holes else "不过"}

def audit_exposure(public_text, purchase_surface="cockpit"):
    """公开面文本/载荷审计: 会员地址零外露, 购买只在驾驶舱。"""
    holes = []
    text = public_text or ""
    for marker in MEMBERSHIP_MARKERS:
        if marker in text:
            holes.append(hole("exposure", "membership_address_exposed", marker))
    if re.search(r"https?://[^\s'\"]*(membership|payment|checkout)[^\s'\"]*", text):
        holes.append(hole("exposure", "separate_purchase_url_exposed"))
    if purchase_surface != "cockpit":
        holes.append(hole("exposure", "purchase_outside_cockpit",
                          str(purchase_surface)))
    return {"holes": holes, "verdict": "过" if not holes else "不过"}

def audit_hardcode(source, config_keys=()):
    """源码硬编码审计: 价格/配额字面量、绝对路径、密钥字面量(不回显值)。"""
    holes = []
    for i, line in enumerate((source or "").splitlines(), 1):
        stripped = line.strip()
        if stripped.startswith("#"):
            continue
        if SECRET_RE.search(line):
            holes.append(hole("hardcode", "secret_literal", f"line{i}"))
        if ABS_PATH_RE.search(line):
            holes.append(hole("hardcode", "absolute_path", f"line{i}", "medium"))
        if PRICE_RE.search(line) and "config" not in line and "catalog" not in line:
            holes.append(hole("hardcode", "price_literal", f"line{i}", "medium"))
        if QUOTA_RE.search(line) and "config" not in line:
            holes.append(hole("hardcode", "quota_literal", f"line{i}", "medium"))
    return {"holes": holes, "verdict": "过" if not holes else "不过"}

def audit_all(permission_req, switch, public_text, source,
              purchase_surface="cockpit"):
    faces = {"permission": audit_permission(permission_req),
             "switch": audit_switch(switch),
             "exposure": audit_exposure(public_text, purchase_surface),
             "hardcode": audit_hardcode(source)}
    holes = [h for f in faces.values() for h in f["holes"]]
    return {"faces": {k: v["verdict"] for k, v in faces.items()},
            "holes": holes, "hole_count": len(holes),
            "verdict": "过" if not holes else "不过",
            "sellable": 0, "charging": False}

def close_hole(h, rescan_clean, regression_passed):
    """进化堵死: 复扫干净+回归过才关闭, 缺一仍 open, 不许口头销洞。"""
    if rescan_clean and regression_passed:
        return {**h, "status": "closed_evolved"}
    return {**h, "status": "open",
            "blocked_by": ([] if rescan_clean else ["rescan_dirty"]) +
                          ([] if regression_passed else ["regression_failed"])}

def selftest():
    ok_req = {"subject": "u1", "tier": "entry", "action": "data.read",
              "min_tier": "entry", "switch_on": True,
              "judged_by": "membership", "scope": "mcp:read"}
    ok_sw = {"name": "data_source", "default_on": False, "owner": "membership",
             "sellable": 0, "charging": False}
    clean_src = "price = catalog['entry']\nquota = config['quota']\n"
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    ck("clean_all_pass", audit_all(ok_req, ok_sw, "welcome", clean_src)["verdict"] == "过")
    ck("bus_judges_hole", audit_permission({**ok_req, "judged_by": "bus"})["verdict"] == "不过")
    ck("reserved_reachable", audit_permission(
        {**ok_req, "action": "matrix_social", "admin": True})["verdict"] == "不过")
    ck("tier_insufficient", audit_permission({**ok_req, "tier": "free"})["verdict"] == "不过")
    ck("unknown_tier_failclosed", audit_permission({**ok_req, "tier": "vip"})["verdict"] == "不过")
    ck("write_scope_hole", audit_permission({**ok_req, "scope": "mcp:write"})["verdict"] == "不过")
    ck("default_on_hole", audit_switch({**ok_sw, "default_on": True})["verdict"] == "不过")
    ck("reserved_openable_by_admin", audit_switch(
        {**ok_sw, "name": "call", "admin_can_open": True})["verdict"] == "不过")
    ck("charging_before_legal", audit_switch(
        {**ok_sw, "charging": True, "legal_pass": False})["verdict"] == "不过")
    ck("membership_path_exposed", audit_exposure(
        "go /cockpit/membership now")["verdict"] == "不过")
    ck("purchase_outside_cockpit", audit_exposure(
        "buy here", purchase_surface="web_page")["verdict"] == "不过")
    ck("clean_public_pass", audit_exposure("Nexus Prime cockpit")["verdict"] == "过")
    ck("price_literal_hole", audit_hardcode("price_cents = 1500\n")["verdict"] == "不过")
    ck("abs_path_hole", audit_hardcode("p = '/home/someone/x'\n")["verdict"] == "不过")
    secret_src = "api_key = 'abcdefgh12345678'\n"
    sh = audit_hardcode(secret_src)
    ck("secret_literal_no_echo", sh["verdict"] == "不过" and
       "abcdefgh" not in str(sh))
    ck("config_read_pass", audit_hardcode(clean_src)["verdict"] == "过")
    h = hole("exposure", "membership_address_exposed", "/cockpit/membership")
    ck("close_needs_both", close_hole(h, True, False)["status"] == "open" and
       close_hole(h, True, True)["status"] == "closed_evolved")
    ck("sellable_charging_locked",
       audit_all(ok_req, ok_sw, "", "")["sellable"] == 0)
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(("PASS " if c else "FAIL ") + name)
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv or len(sys.argv) == 1 else 2)
