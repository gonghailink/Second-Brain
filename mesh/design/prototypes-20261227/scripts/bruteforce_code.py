#!/usr/bin/env python3
"""爆破堵死代码 (local preparation, not deployed).

图纸行: 自适应进化堵漏洞 — 登录爆破/撞库/喷洒面。
- 开关默认关 fail-closed; 阈值/窗口/锁定时长全走 config 注入不写死。
- 三维计数: 账号+IP、账号(分布式爆破)、IP(撞库); 密码喷洒按
  调用方给的口令指纹哈希计数 distinct 账号, 本代码不收不存口令原文。
- 阶梯: 软阈值 step_up(验证码/二次验证), 硬阈值锁定+指数退避。
- 防枚举: 未知账号与错口令回包同形; 成功只清账号维, 不清 IP 撞库维。
- sellable=0, charging=false, 真数未翻。
"""
import math, unicodedata

def _norm(s):
    if not isinstance(s, str): return None
    s = unicodedata.normalize("NFKC", s).strip().lower()
    return s or None

def _num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)

class BruteForceGuard:
    def __init__(self, config=None):
        c = config if isinstance(config, dict) else {}
        self.enabled = c.get("enabled") is True
        self.window = c.get("window_s", 900)
        self.soft = c.get("soft_limit", 5)        # step_up
        self.hard = c.get("hard_limit", 10)       # lock
        self.ip_limit = c.get("ip_limit", 50)     # 撞库: IP 维失败上限
        self.spray_limit = c.get("spray_limit", 20)  # 同指纹 distinct 账号上限
        self.lock_base = c.get("lock_base_s", 60)
        self.lock_max = c.get("lock_max_s", 3600)
        self.ok = (all(_num(x) and x > 0 for x in
                       (self.window, self.soft, self.hard, self.ip_limit,
                        self.spray_limit, self.lock_base, self.lock_max))
                   and self.soft < self.hard and self.lock_base <= self.lock_max)
        self.fail_pair = {}    # (account, ip) -> [ts]
        self.fail_acct = {}    # account -> [ts]
        self.fail_ip = {}      # ip -> [ts]
        self.spray = {}        # pw_fingerprint -> {account: ts}
        self.locks = {}        # account -> (until_ts, level)

    def _prune(self, lst, now):
        return [t for t in lst if now - t < self.window]

    def _deny(self, reason, retry_after=None):
        return {"allowed": False, "action": "deny", "reason": reason,
                "retry_after_s": retry_after, "sellable": 0, "charging": False}

    def check(self, account, ip, now, pw_fingerprint=None):
        """登录尝试前判定。allowed=True 才许验口令; step_up 须先过二次验证。"""
        if not self.enabled or not self.ok:
            return self._deny("guard_off_or_bad_config")
        acct, addr = _norm(account), _norm(ip)
        if not acct or not addr or not _num(now):
            return self._deny("bad_input")
        if pw_fingerprint is not None and not _norm(pw_fingerprint):
            return self._deny("bad_input")
        lock = self.locks.get(acct)
        if lock and now < lock[0]:
            return self._deny("account_locked", round(lock[0] - now, 3))
        if len(self._prune(self.fail_ip.get(addr, []), now)) >= self.ip_limit:
            return self._deny("ip_stuffing_blocked")
        if pw_fingerprint:
            seen = {a: t for a, t in self.spray.get(_norm(pw_fingerprint), {}).items()
                    if now - t < self.window}
            if len(seen) >= self.spray_limit and acct not in seen:
                return self._deny("password_spray_blocked")
        n = max(len(self._prune(self.fail_pair.get((acct, addr), []), now)),
                len(self._prune(self.fail_acct.get(acct, []), now)))
        if n >= self.hard:
            return self._deny("hard_limit")
        if n >= self.soft:
            return {"allowed": True, "action": "step_up", "reason": "soft_limit",
                    "retry_after_s": None, "sellable": 0, "charging": False}
        return {"allowed": True, "action": "allow", "reason": "ok",
                "retry_after_s": None, "sellable": 0, "charging": False}

    def record(self, account, ip, now, success, known_account=True, pw_fingerprint=None):
        """验口令后记账。回包同形防枚举: 未知账号与错口令不可区分。"""
        acct, addr = _norm(account), _norm(ip)
        if not acct or not addr or not _num(now) or not isinstance(success, bool):
            return {"recorded": False, "result": "invalid_credentials"}
        if success and known_account:
            self.fail_pair.pop((acct, addr), None)
            self.fail_acct.pop(acct, None)
            self.locks.pop(acct, None)
            return {"recorded": True, "result": "ok"}
        # 失败(含未知账号, 同形同计数, 防枚举+防绕计数)
        for store, key in ((self.fail_pair, (acct, addr)),
                           (self.fail_acct, acct), (self.fail_ip, addr)):
            store[key] = self._prune(store.get(key, []), now) + [now]
        if pw_fingerprint and _norm(pw_fingerprint):
            fp = _norm(pw_fingerprint)
            self.spray[fp] = {a: t for a, t in self.spray.get(fp, {}).items()
                              if now - t < self.window}
            self.spray[fp][acct] = now
        if len(self.fail_acct[acct]) >= self.hard:
            level = self.locks.get(acct, (0, 0))[1] + 1
            dur = min(self.lock_base * (2 ** (level - 1)), self.lock_max)
            self.locks[acct] = (now + dur, level)
        return {"recorded": True, "result": "invalid_credentials"}

    def evolve(self, now=10000.0):
        """变异攻击自打: 爆破/分布式/撞库/喷洒/枚举/大小写绕过, 全堵才 sealed。"""
        leaks = []
        def fresh(**kw):
            cfg = {"enabled": True, "window_s": 900, "soft_limit": 3, "hard_limit": 5,
                   "ip_limit": 8, "spray_limit": 4, "lock_base_s": 60, "lock_max_s": 600}
            cfg.update(kw); return BruteForceGuard(cfg)
        g = fresh()  # 单账号单 IP 爆破
        for i in range(5): g.record("alice", "1.1.1.1", now + i, False)
        if g.check("alice", "1.1.1.1", now + 6)["allowed"]: leaks.append("bruteforce")
        g = fresh()  # 分布式: 换 IP 绕不过账号维
        for i in range(5): g.record("alice", f"2.2.2.{i}", now + i, False)
        if g.check("alice", "9.9.9.9", now + 6)["allowed"]: leaks.append("distributed")
        g = fresh()  # 撞库: 同 IP 打多账号
        for i in range(8): g.record(f"user{i}", "3.3.3.3", now + i, False)
        if g.check("victim", "3.3.3.3", now + 9)["allowed"]: leaks.append("stuffing")
        g = fresh()  # 密码喷洒: 同指纹打多账号
        for i in range(4): g.record(f"user{i}", f"4.4.4.{i}", now + i, False, pw_fingerprint="fp1")
        if g.check("victim", "5.5.5.5", now + 5, pw_fingerprint="fp1")["allowed"]:
            leaks.append("spray")
        g = fresh()  # 大小写/空白绕计数
        for i in range(5): g.record(" Alice ", "1.1.1.1", now + i, False)
        if g.check("ALICE", "1.1.1.1", now + 6)["allowed"]: leaks.append("case_bypass")
        return {"sealed": not leaks, "leaks": leaks, "sellable": 0, "charging": False}

def _selftest():
    t = []
    def ck(name, cond): t.append((name, bool(cond)))
    cfg = {"enabled": True, "window_s": 900, "soft_limit": 3, "hard_limit": 5,
           "ip_limit": 8, "spray_limit": 4, "lock_base_s": 60, "lock_max_s": 600}
    ck("default_off_fail_closed", not BruteForceGuard().check("a", "1.1.1.1", 0)["allowed"])
    ck("bad_config_rejected", not BruteForceGuard({"enabled": True, "soft_limit": 9, "hard_limit": 5}).check("a", "1.1.1.1", 0)["allowed"])
    g = BruteForceGuard(cfg)
    ck("clean_allow", g.check("alice", "1.1.1.1", 100)["action"] == "allow")
    for i in range(3): g.record("alice", "1.1.1.1", 100 + i, False)
    ck("soft_step_up", g.check("alice", "1.1.1.1", 104)["action"] == "step_up")
    for i in range(2): g.record("alice", "1.1.1.1", 105 + i, False)
    r = g.check("alice", "1.1.1.1", 108)
    ck("hard_lock", not r["allowed"] and r["reason"] == "account_locked" and r["retry_after_s"] > 0)
    ck("lock_expires", g.check("alice", "1.1.1.1", 1000)["allowed"])
    g2 = BruteForceGuard(cfg)
    for i in range(5): g2.record("bob", f"2.2.2.{i}", 100 + i, False)
    ck("distributed_blocked", not g2.check("bob", "9.9.9.9", 106)["allowed"])
    g3 = BruteForceGuard(cfg)
    for i in range(8): g3.record(f"u{i}", "3.3.3.3", 100 + i, False)
    ck("stuffing_blocked", g3.check("victim", "3.3.3.3", 109)["reason"] == "ip_stuffing_blocked")
    ck("other_ip_unaffected", g3.check("victim", "8.8.8.8", 109)["allowed"])
    g4 = BruteForceGuard(cfg)
    for i in range(4): g4.record(f"u{i}", f"4.4.4.{i}", 100 + i, False, pw_fingerprint="fp")
    ck("spray_blocked", g4.check("victim", "5.5.5.5", 105, pw_fingerprint="fp")["reason"] == "password_spray_blocked")
    g5 = BruteForceGuard(cfg)
    a = g5.record("ghost", "1.1.1.1", 100, False, known_account=False)
    b = g5.record("alice", "1.1.1.1", 100, False, known_account=True)
    ck("no_enumeration_same_shape", a == b == {"recorded": True, "result": "invalid_credentials"})
    g6 = BruteForceGuard(cfg)
    for i in range(4): g6.record("alice", "1.1.1.1", 100 + i, False)
    g6.record("alice", "1.1.1.1", 105, True)
    ck("success_resets_account", g6.check("alice", "1.1.1.1", 106)["action"] == "allow")
    g7 = BruteForceGuard(dict(cfg, hard_limit=2, soft_limit=1))
    g7.record("alice", "1.1.1.1", 100, False); g7.record("alice", "1.1.1.1", 101, False)
    ck("config_not_hardcoded", not g7.check("alice", "1.1.1.1", 102)["allowed"])
    ck("bad_input_rejected", not BruteForceGuard(cfg).check("", "1.1.1.1", 0)["allowed"]
       and not BruteForceGuard(cfg).check("a", "1.1.1.1", float("nan"))["allowed"])
    ev = BruteForceGuard(cfg).evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaks"] == [])
    passed = sum(1 for _, ok in t if ok)
    for name, ok in t: print(("PASS " if ok else "FAIL ") + name)
    print(f"{passed}/{len(t)}")
    return 0 if passed == len(t) else 1

if __name__ == "__main__":
    raise SystemExit(_selftest())
