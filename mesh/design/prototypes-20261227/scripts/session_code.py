#!/usr/bin/env python3
"""会话堵死代码:漏洞自适应进化堵死(掌舵人2026-12-27令)。
会话攻击面:固定(fixation,攻击者预置id骗登录后沿用)/劫持(盗id换设备用)/
过期不失效/登出后复用/提权不换id/并发无限开/cookie缺旗被脚本读或跨站带。
堵法:开关默认关fail-closed / id只由服务端生成(客户端供id永不采纳) /
只存id哈希不存原文 / 绑定用户+设备指纹(不符拒) / 空闲+绝对双超时 /
登录与提权必轮换旧id即废 / 登出与改密全撤销 / 并发上限走config /
cookie必HttpOnly+Secure+SameSite。数值走config不写死。
进化面:变异候选(固定/换指纹/换用户/空闲过期/绝对过期/撤销复用/
轮换旧id复用/缺旗cookie)逐一试打,全堵才封死,教训入账遗传。
本地准备明标:未入本体、未部署,sellable=0 charging=false,真数未翻。"""
import hashlib, hmac, secrets

def _hash(sid):
    return hashlib.sha256(str(sid).encode()).hexdigest()

class SessionGuard:
    def __init__(self, config=None):
        self.config = config or {}
        self.sessions = {}   # sid_hash -> record(不存原文id)
        self.lessons = []    # 进化教训账 append-only

    def _on(self):
        return bool(self.config.get("session_guard_enabled"))

    def create(self, user, fingerprint, now=0, supplied_id=None):
        if not self._on():
            return {"ok": False, "reason": "switch_off", "sellable": 0}
        if not user or not fingerprint:
            return {"ok": False, "reason": "missing_fields"}
        limit = self.config.get("max_concurrent", 3)
        mine = [h for h, r in self.sessions.items()
                if r["user"] == user and not r["revoked"]]
        if len(mine) >= limit:
            return {"ok": False, "reason": "concurrent_limit"}
        sid = secrets.token_urlsafe(32)  # 只服务端生成,supplied_id永不采纳
        self.sessions[_hash(sid)] = {
            "user": user, "fingerprint": fingerprint,
            "created": now, "last_seen": now, "revoked": False}
        return {"ok": True, "session_id": sid,
                "fixation_blocked": supplied_id is not None and supplied_id != sid}

    def validate(self, sid, user, fingerprint, now=0, touch=True):
        if not self._on():
            return {"ok": False, "reason": "switch_off"}
        if not sid or not user or not fingerprint:
            return {"ok": False, "reason": "missing_fields"}
        rec = self.sessions.get(_hash(sid))
        if rec is None:
            return {"ok": False, "reason": "unknown_session"}
        if rec["revoked"]:
            return {"ok": False, "reason": "revoked"}
        if not hmac.compare_digest(str(rec["user"]), str(user)):
            return {"ok": False, "reason": "user_mismatch"}
        if not hmac.compare_digest(str(rec["fingerprint"]), str(fingerprint)):
            return {"ok": False, "reason": "fingerprint_mismatch"}
        idle = self.config.get("idle_seconds", 1800)
        absolute = self.config.get("absolute_seconds", 86400)
        if now - rec["last_seen"] > idle:
            rec["revoked"] = True
            return {"ok": False, "reason": "idle_expired"}
        if now - rec["created"] > absolute:
            rec["revoked"] = True
            return {"ok": False, "reason": "absolute_expired"}
        if touch:
            rec["last_seen"] = now
        return {"ok": True}

    def rotate(self, sid, user, fingerprint, now=0):
        """登录/提权必轮换:旧id即废,新id服务端生成。"""
        v = self.validate(sid, user, fingerprint, now=now, touch=False)
        if not v["ok"]:
            return v
        self.sessions[_hash(sid)]["revoked"] = True
        # 轮换不占并发额度:旧的已撤销,直接建新
        new = secrets.token_urlsafe(32)
        self.sessions[_hash(new)] = {
            "user": user, "fingerprint": fingerprint,
            "created": now, "last_seen": now, "revoked": False}
        return {"ok": True, "session_id": new, "old_revoked": True}

    def revoke(self, sid):
        rec = self.sessions.get(_hash(sid)) if sid else None
        if rec is None:
            return {"ok": False, "reason": "unknown_session"}
        rec["revoked"] = True
        return {"ok": True}

    def revoke_all(self, user):
        n = 0
        for rec in self.sessions.values():
            if rec["user"] == user and not rec["revoked"]:
                rec["revoked"] = True; n += 1
        return {"ok": True, "revoked": n}

    def cookie_ok(self, header):
        h = str(header or "").lower()
        return all(f in h for f in ("httponly", "secure", "samesite="))

    def evolve(self, now=1000):
        """变异会话进化试打:建真会话,再逐变异攻击,全堵才封死。"""
        base = self.create("u1", "dev-a", now=now, supplied_id="attacker-fixed")
        if not base["ok"]:
            return {"sealed": False, "reason": "base_rejected", "variants": []}
        sid = base["session_id"]
        idle = self.config.get("idle_seconds", 1800)
        absolute = self.config.get("absolute_seconds", 86400)
        rot = self.rotate(sid, "u1", "dev-a", now=now + 1)
        new_sid = rot.get("session_id")
        cands = [
            ("fixation_supplied_id",
             self.validate("attacker-fixed", "u1", "dev-a", now=now + 2)),
            ("hijack_fingerprint",
             self.validate(new_sid, "u1", "dev-b", now=now + 2)),
            ("hijack_user",
             self.validate(new_sid, "u2", "dev-a", now=now + 2)),
            ("rotated_old_reuse",
             self.validate(sid, "u1", "dev-a", now=now + 2)),
            ("idle_expired",
             self.validate(new_sid, "u1", "dev-a", now=now + 1 + idle + 1)),
        ]
        # 绝对过期:新会话空闲内续命也越不过绝对上限
        s2 = self.create("u9", "dev-a", now=now)
        cands.append(("absolute_expired",
                      self.validate(s2.get("session_id"), "u9", "dev-a",
                                    now=now + absolute + 1)))
        # 撤销复用
        s3 = self.create("u8", "dev-a", now=now)
        self.revoke(s3.get("session_id"))
        cands.append(("revoked_reuse",
                      self.validate(s3.get("session_id"), "u8", "dev-a",
                                    now=now + 1)))
        cands.append(("cookie_missing_flags",
                      {"ok": self.cookie_ok("sid=x; Path=/")}))
        variants = []
        for name, res in cands:
            blocked = not res.get("ok")
            variants.append({"variant": name, "blocked": blocked,
                             "reason": res.get("reason")})
            if not blocked:
                self.lessons.append({"leak": name})
        sealed = all(v["blocked"] for v in variants)
        return {"sealed": sealed, "variants": variants,
                "lessons": list(self.lessons)}

def selftest():
    g = SessionGuard({"session_guard_enabled": True})
    t = []
    c = g.create("u1", "dev-a", now=1000, supplied_id="attacker-fixed")
    sid = c["session_id"]
    t.append(c["ok"] and sid != "attacker-fixed" and c["fixation_blocked"])
    t.append(not g.validate("attacker-fixed", "u1", "dev-a", now=1001)["ok"])
    t.append(g.validate(sid, "u1", "dev-a", now=1001)["ok"])            # 真会话过
    t.append(g.validate(sid, "u1", "dev-b", now=1002)["reason"]
             == "fingerprint_mismatch")                                  # 劫持换设备拒
    t.append(g.validate(sid, "u2", "dev-a", now=1002)["reason"]
             == "user_mismatch")                                         # 换用户拒
    t.append(all(_hash(sid) != sid and sid not in str(r)
                 for r in g.sessions.values()))                          # 只存哈希
    rot = g.rotate(sid, "u1", "dev-a", now=1010)
    t.append(rot["ok"] and rot["session_id"] != sid)
    t.append(not g.validate(sid, "u1", "dev-a", now=1011)["ok"])        # 旧id废
    t.append(g.validate(rot["session_id"], "u1", "dev-a", now=1011)["ok"])
    t.append(g.validate(rot["session_id"], "u1", "dev-a",
                        now=1011 + 1801)["reason"] == "idle_expired")    # 空闲过期
    g2 = SessionGuard({"session_guard_enabled": True,
                       "idle_seconds": 10 ** 9, "absolute_seconds": 100})
    c2 = g2.create("u1", "dev-a", now=0)
    t.append(g2.validate(c2["session_id"], "u1", "dev-a",
                         now=101)["reason"] == "absolute_expired")       # 绝对过期
    g3 = SessionGuard({"session_guard_enabled": True, "max_concurrent": 2})
    g3.create("u1", "d1", now=0); g3.create("u1", "d2", now=0)
    t.append(g3.create("u1", "d3", now=0)["reason"] == "concurrent_limit")
    c3 = g3.create("u2", "d1", now=0)
    g3.revoke_all("u2")
    t.append(not g3.validate(c3["session_id"], "u2", "d1", now=1)["ok"])  # 改密全撤销
    t.append(not SessionGuard({}).create("u1", "dev-a", now=0)["ok"])    # 开关关
    t.append(g.cookie_ok("sid=x; HttpOnly; Secure; SameSite=Lax; Path=/")
             and not g.cookie_ok("sid=x; Path=/"))                       # cookie旗
    g4 = SessionGuard({"session_guard_enabled": True})
    ev = g4.evolve(now=5000)
    t.append(ev["sealed"] and len(ev["variants"]) == 8
             and all(v["blocked"] for v in ev["variants"]))              # 进化八变异全堵
    t.append(ev["lessons"] == [])                                        # 无漏不记假教训
    print(f"selftest {sum(t)}/{len(t)} sellable=0 charging=false")
    return all(t)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
