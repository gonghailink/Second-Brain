#!/usr/bin/env python3
"""CSRF堵死代码:漏洞自适应进化堵死(掌舵人2026-12-27令)。
CSRF攻击面:借用户已登录浏览器跨站伪造状态变更请求(转账/改档/开开关)。
堵法多闸:开关默认关fail-closed / 同步令牌绑定会话常数时间比对 /
Origin与Referer同源校验 / Sec-Fetch-Site跨站拒 / SameSite=Lax或Strict /
API自定义头 / 双提交Cookie / 安全方法不得改状态 / 令牌过期与轮换。
进化面:变异候选(无令牌/他人令牌/跨站Origin/改Referer/GET改状态/
无自定义头/过期令牌/伪造Fetch头)逐一试打,全堵才封死,教训入账遗传;
任一漏过=未堵死,不冒充。数值走config不写死。
本地准备明标:未入本体、未部署,sellable=0 charging=false,真数未翻。"""
import hashlib, hmac, secrets

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}

def _origin_of(url):
    if not url or "://" not in url:
        return None
    scheme, rest = url.split("://", 1)
    host = rest.split("/")[0].split("?")[0].split("#")[0]
    return f"{scheme.lower()}://{host.lower()}" if host else None

class CsrfGuard:
    def __init__(self, config=None):
        self.config = config or {}
        self.tokens = {}    # session -> (token_hash, issued_at)
        self.lessons = []   # 进化教训账 append-only

    def issue(self, session, now=0):
        """发令牌:只存哈希不存明文,轮换即旧令牌失效。"""
        if not session:
            return None
        token = secrets.token_urlsafe(32)
        self.tokens[session] = (hashlib.sha256(token.encode()).hexdigest(), now)
        return token

    def check(self, req, now=0):
        if not self.config.get("csrf_guard_enabled"):
            return {"ok": False, "reason": "switch_off", "sellable": 0}
        method = str(req.get("method") or "").upper()
        if method in SAFE_METHODS:
            if req.get("state_changing"):
                return {"ok": False, "reason": "safe_method_state_change"}
            return {"ok": True, "reason": "safe_method"}
        if not method:
            return {"ok": False, "reason": "missing_method"}
        site = self.config.get("site_origin")
        if not site:
            return {"ok": False, "reason": "no_site_origin_config"}
        # Sec-Fetch-Site:跨站直接拒(浏览器自带,伪造不了真浏览器请求)
        fetch_site = str(req.get("sec_fetch_site") or "").lower()
        if fetch_site in ("cross-site",):
            return {"ok": False, "reason": "cross_site_fetch"}
        # Origin优先,缺失退Referer,两者皆缺且非同源Fetch则拒
        origin = _origin_of(req.get("origin")) or _origin_of(req.get("referer"))
        if origin is None:
            if fetch_site not in ("same-origin", "same-site"):
                return {"ok": False, "reason": "missing_origin"}
        elif origin != site.lower():
            return {"ok": False, "reason": "origin_mismatch"}
        # SameSite闸:会话Cookie须Lax/Strict,None或缺失拒
        samesite = str(req.get("cookie_samesite") or "").lower()
        if samesite not in ("lax", "strict"):
            return {"ok": False, "reason": "samesite_weak"}
        # API面自定义头闸(简单请求伪造不了自定义头,触发预检)
        if req.get("is_api") and not req.get("custom_header"):
            return {"ok": False, "reason": "missing_custom_header"}
        # 同步令牌闸:绑定会话、常数时间比对、过期拒
        session, token = req.get("session"), req.get("csrf_token")
        if not session or not token:
            return {"ok": False, "reason": "missing_token"}
        record = self.tokens.get(session)
        if record is None:
            return {"ok": False, "reason": "unknown_session"}
        token_hash, issued_at = record
        ttl = self.config.get("token_ttl_seconds", 3600)
        if now - issued_at > ttl:
            return {"ok": False, "reason": "token_expired"}
        given = hashlib.sha256(str(token).encode()).hexdigest()
        if not hmac.compare_digest(given, token_hash):
            return {"ok": False, "reason": "token_mismatch"}
        # 双提交闸:Cookie令牌须与提交令牌一致(配置开启时)
        if self.config.get("double_submit"):
            cookie_token = req.get("cookie_csrf_token")
            if not cookie_token or not hmac.compare_digest(
                    str(cookie_token), str(token)):
                return {"ok": False, "reason": "double_submit_mismatch"}
        return {"ok": True, "reason": "passed"}

    def evolve(self, valid_req, now=0):
        """变异CSRF进化试打:有效请求先过,再逐变异重打,全堵才封死。"""
        first = self.check(dict(valid_req), now=now)
        if not first["ok"]:
            return {"sealed": False, "reason": "base_rejected", "variants": []}
        def mut(name, **kw):
            r = dict(valid_req); r.update(kw); return (name, r)
        cands = [
            mut("no_token", csrf_token=None),
            mut("foreign_token", csrf_token="attacker-token"),
            mut("other_session", session="victim-other-session"),
            mut("cross_origin", origin="https://evil.example"),
            mut("cross_referer", origin=None, referer="https://evil.example/x"),
            mut("no_origin", origin=None, referer=None, sec_fetch_site=None),
            mut("cross_site_fetch", sec_fetch_site="cross-site"),
            mut("get_state_change", method="GET", state_changing=True),
            mut("samesite_none", cookie_samesite="None"),
            mut("api_no_header", is_api=True, custom_header=None),
        ]
        variants, leaked = [], []
        for name, r in cands:
            res = self.check(r, now=now)
            variants.append({"variant": name, "blocked": not res["ok"],
                             "reason": res["reason"]})
            if res["ok"]:
                leaked.append(name)
        if leaked:
            self.lessons.append({"leaked": leaked, "at": now})
        return {"sealed": not leaked, "variants": variants,
                "leaked": leaked, "lessons": len(self.lessons)}

def _selftest():
    cfg = {"csrf_guard_enabled": True,
           "site_origin": "https://cockpit.example",
           "token_ttl_seconds": 3600, "double_submit": True}
    g = CsrfGuard(cfg)
    tok = g.issue("sess-1", now=1000)
    base = {"method": "POST", "session": "sess-1", "csrf_token": tok,
            "cookie_csrf_token": tok, "origin": "https://cockpit.example",
            "sec_fetch_site": "same-origin", "cookie_samesite": "Lax",
            "is_api": True, "custom_header": "XMLHttpRequest"}
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    ck("valid_passes", g.check(dict(base), now=1100)["ok"])
    ck("switch_off_fail_closed",
       not CsrfGuard({}).check(dict(base), now=1100)["ok"])
    ck("safe_get_passes",
       g.check({"method": "GET"}, now=1100)["ok"])
    ck("get_state_change_blocked",
       not g.check({"method": "GET", "state_changing": True}, now=1100)["ok"])
    r = dict(base); r["csrf_token"] = None
    ck("missing_token_blocked", not g.check(r, now=1100)["ok"])
    r = dict(base); r["csrf_token"] = "forged"
    ck("forged_token_blocked", not g.check(r, now=1100)["ok"])
    r = dict(base); r["origin"] = "https://evil.example"
    ck("cross_origin_blocked", not g.check(r, now=1100)["ok"])
    r = dict(base); r["sec_fetch_site"] = "cross-site"
    ck("cross_site_fetch_blocked", not g.check(r, now=1100)["ok"])
    r = dict(base); r["cookie_samesite"] = "None"
    ck("samesite_none_blocked", not g.check(r, now=1100)["ok"])
    r = dict(base); r["custom_header"] = None
    ck("api_no_header_blocked", not g.check(r, now=1100)["ok"])
    r = dict(base); r["cookie_csrf_token"] = "different"
    ck("double_submit_blocked", not g.check(r, now=1100)["ok"])
    ck("expired_token_blocked", not g.check(dict(base), now=1000 + 3601)["ok"])
    # 轮换:新令牌发下旧令牌立即失效
    tok2 = g.issue("sess-1", now=1200)
    ck("rotation_kills_old", not g.check(dict(base), now=1250)["ok"])
    r = dict(base); r["csrf_token"] = tok2; r["cookie_csrf_token"] = tok2
    ck("rotated_token_passes", g.check(r, now=1250)["ok"])
    # 配置不写死:改TTL逻辑不变
    g2 = CsrfGuard({**cfg, "token_ttl_seconds": 10})
    t2 = g2.issue("s", now=0)
    r2 = {**base, "session": "s", "csrf_token": t2, "cookie_csrf_token": t2}
    ck("ttl_configurable", g2.check(r2, now=5)["ok"]
       and not g2.check(r2, now=11)["ok"])
    # 进化试打:十变异全堵才封死,无漏不记假教训
    ev = g.evolve(r, now=1300)
    ck("evolve_sealed", ev["sealed"] and len(ev["variants"]) == 10
       and ev["lessons"] == 0)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"csrf_code selftest {passed}/{len(checks)} "
          f"sellable=0 charging=false local_preparation=true")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    raise SystemExit(_selftest())
