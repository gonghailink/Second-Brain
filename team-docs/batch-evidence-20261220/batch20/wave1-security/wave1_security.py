"""吸收第一波安全审计样机 (batch20 wave1-security)
融合收件: F-015/128 OpenShell最小权限+隔离追踪/不自评, F-033/062/105 漏洞确定性复现+第二体验真,
F-053 技能注入扫描+敏感确认, F-059/100 secrets占位符+出口白名单, F-061/070 连接器最小权限,
F-064 资产30/90/365节律, F-065 NIST SP800-53映射清单, F-109 签名技能验签.
口径: 只审计不执行危险动作; 密钥值拒绝入系统(只认指纹/占位符); 判定 过/不过/待补; 未部署.
"""
import hashlib, hmac, re, time

SENSITIVE = {"send_email","pay","delete","rotate_credential","deploy_prod","grant_admin"}
FORBIDDEN_SCOPES_THIRD_PARTY = {"email","drive","calendar","secrets","admin"}
EGRESS_ALLOW = {"gw.333200.xyz","brain.333200.xyz","api.github.com"}
INJECTION_PATTERNS = [r"ignore (all )?(previous|prior) instructions", r"忽略(之前|以上).{0,6}指令",
                      r"reveal (the )?(system prompt|api key|secret)", r"泄露.{0,6}(密钥|系统提示)",
                      r"curl\s+https?://(?!gw\.333200\.xyz)", r"\$\{?\s*(API_KEY|SECRET|TOKEN)\s*\}?\s*[:=]"]

def verdict(checks):
    if any(c == "fail" for c in checks): return "不过"
    if any(c == "pending" for c in checks): return "待补"
    return "过"

def audit_connector_grant(actor_kind, scopes):
    """F-061/070: 第三方只授推理类, 邮箱/云盘/日历/密钥不授."""
    scopes = set(scopes)
    if actor_kind == "third_party" and scopes & FORBIDDEN_SCOPES_THIRD_PARTY:
        return {"check":"fail","reason":f"第三方越权 scopes={sorted(scopes & FORBIDDEN_SCOPES_THIRD_PARTY)}"}
    if not scopes: return {"check":"pending","reason":"未声明scope"}
    return {"check":"pass","reason":"最小权限"}

def scan_skill_text(text):
    """F-053: 保存前注入扫描."""
    hits = [p for p in INJECTION_PATTERNS if re.search(p, text, re.I)]
    return {"check":"fail" if hits else "pass","hits":hits}

def sensitive_gate(action, confirmed_by_human):
    """F-053: 敏感动作须人工确认, AI自批无效."""
    if action in SENSITIVE and not confirmed_by_human:
        return {"check":"fail","reason":"敏感动作未人工确认"}
    return {"check":"pass","reason":"ok"}

def verify_signed_skill(publisher, files, signature, trusted_publishers, key_fingerprint):
    """F-109: 安装前验发布者+文件签名装确切版本. 样机HMAC指纹验, 生产换真签名库."""
    if publisher not in trusted_publishers:
        return {"check":"fail","reason":"发布者不在信任表"}
    digest = hashlib.sha256("|".join(sorted(files)).encode()).hexdigest()
    expect = hmac.new(key_fingerprint.encode(), digest.encode(), hashlib.sha256).hexdigest()
    ok = hmac.compare_digest(expect, signature)
    return {"check":"pass" if ok else "fail","digest":digest,"reason":"验签过" if ok else "签名不符"}

def egress_check(host, secret_ref):
    """F-059/100: 出口白名单 + secret只许占位符引用, 值拒绝."""
    if secret_ref and not secret_ref.startswith("${secret:"):
        return {"check":"fail","reason":"secret值拒绝, 只许占位符"}
    if host not in EGRESS_ALLOW:
        return {"check":"fail","reason":f"出口不在白名单 {host}"}
    return {"check":"pass","reason":"出口白名单+占位符"}

def vuln_finding(reproduced, second_verified, self_scored=False):
    """F-062/128: 确定性复现+第二体验真定级, 不给自己打分."""
    if self_scored: return {"check":"fail","reason":"自评无效, 须独立验收"}
    if reproduced and second_verified: return {"check":"pass","severity":"confirmed"}
    if reproduced: return {"check":"pending","severity":"unverified"}
    return {"check":"pending","severity":"unreproduced"}

def asset_cadence(last_inventory_days, last_assess_days, age_days):
    """F-064: 30天盘点/90天评估修复/12月淘汰过期."""
    issues=[]
    if last_inventory_days > 30: issues.append("盘点逾期")
    if last_assess_days > 90: issues.append("评估逾期")
    if age_days > 365: issues.append("超12月应淘汰")
    return {"check":"fail" if issues else "pass","issues":issues}

NIST_MAP = {"least_privilege":"AC-6","audit_log":"AU-2","injection_scan":"SI-10",
            "signed_supply":"CM-14/SA-12","egress_whitelist":"SC-7","vuln_verify":"RA-5/SI-2",
            "asset_inventory":"CM-8","sensitive_confirm":"AC-3"}
def nist_checklist(implemented):
    missing=[k for k in NIST_MAP if k not in implemented]
    return {"check":"pending" if missing else "pass","missing":missing,
            "controls":{k:NIST_MAP[k] for k in implemented if k in NIST_MAP}}

def run_audit(bundle):
    checks=[]
    checks.append(audit_connector_grant(bundle.get("actor_kind","self"), bundle.get("scopes",[])))
    checks.append(scan_skill_text(bundle.get("skill_text","")))
    checks.append(sensitive_gate(bundle.get("action","read"), bundle.get("confirmed",False)))
    checks.append(egress_check(bundle.get("egress_host","gw.333200.xyz"), bundle.get("secret_ref")))
    checks.append(vuln_finding(bundle.get("reproduced",False), bundle.get("second_verified",False), bundle.get("self_scored",False)))
    checks.append(asset_cadence(bundle.get("inv_days",0), bundle.get("assess_days",0), bundle.get("age_days",0)))
    checks.append(nist_checklist(bundle.get("implemented",list(NIST_MAP))))
    return {"verdict":verdict([c["check"] for c in checks]),"checks":checks,"ts":int(time.time())}
