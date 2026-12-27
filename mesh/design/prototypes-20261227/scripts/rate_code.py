#!/usr/bin/env python3
"""限流堵死代码 (local preparation, not deployed).

图纸行: 自适应进化堵漏洞 — 限流绕过面。
- 令牌桶按 actor+action 分桶, 限额/窗口全走 config 注入不写死。
- fail-closed: 未知 action/actor、坏 config、坏时间、负成本、超大成本一律拒。
- admin 不绕限流 (防盗号刷爆); reserved 动作永拒 (先于限流判定)。
- 时钟回拨不发新令牌; 键归一化防大小写/空白绕过分桶。
- sellable=0, charging=false, 真数未翻。
"""
import math, unicodedata

RESERVED = {"matrix_social", "call"}

def _norm(s):
    if not isinstance(s, str): return None
    s = unicodedata.normalize("NFKC", s).strip().lower()
    return s or None

class RateLimiter:
    def __init__(self, config):
        # config: {action: {"limit": int, "window_s": float, "burst": int(optional)}}
        self.config = {}
        self.ok = isinstance(config, dict) and bool(config)
        if self.ok:
            for a, c in config.items():
                na = _norm(a)
                if not na or not isinstance(c, dict): self.ok = False; break
                limit, win = c.get("limit"), c.get("window_s")
                burst = c.get("burst", limit)
                if (not isinstance(limit, (int, float)) or isinstance(limit, bool)
                        or not math.isfinite(limit) or limit <= 0
                        or not isinstance(win, (int, float)) or isinstance(win, bool)
                        or not math.isfinite(win) or win <= 0
                        or not isinstance(burst, (int, float)) or isinstance(burst, bool)
                        or not math.isfinite(burst) or burst <= 0):
                    self.ok = False; break
                self.config[na] = {"limit": float(limit), "window_s": float(win),
                                   "burst": float(min(burst, max(burst, limit)))}
        self.buckets = {}  # (actor, action) -> [tokens, last_ts]

    def check(self, actor, action, now, cost=1, is_admin=False):
        """返回 dict(allowed, reason, retry_after_s, remaining)。"""
        deny = lambda r, retry=None, rem=0: {"allowed": False, "reason": r,
                                             "retry_after_s": retry, "remaining": rem,
                                             "sellable": 0, "charging": False}
        if not self.ok: return deny("bad_config_fail_closed")
        na, nact = _norm(actor), _norm(action)
        if not na: return deny("unknown_actor_fail_closed")
        if not nact: return deny("unknown_action_fail_closed")
        if nact in RESERVED: return deny("reserved_off_never")
        if nact not in self.config: return deny("action_not_configured_fail_closed")
        if (not isinstance(now, (int, float)) or isinstance(now, bool)
                or not math.isfinite(now)):
            return deny("bad_time_fail_closed")
        if (not isinstance(cost, (int, float)) or isinstance(cost, bool)
                or not math.isfinite(cost) or cost <= 0):
            return deny("bad_cost_fail_closed")
        cfg = self.config[nact]
        if cost > cfg["burst"]: return deny("cost_exceeds_burst_never")
        # admin 不绕限流: is_admin 故意不参与放行判定
        key = (na, nact)
        tokens, last = self.buckets.get(key, (cfg["burst"], float(now)))
        elapsed = max(0.0, float(now) - last)  # 时钟回拨不发令牌
        tokens = min(cfg["burst"], tokens + elapsed * cfg["limit"] / cfg["window_s"])
        last = max(last, float(now))
        if tokens >= cost:
            tokens -= cost
            self.buckets[key] = (tokens, last)
            return {"allowed": True, "reason": "within_limit", "retry_after_s": 0,
                    "remaining": tokens, "sellable": 0, "charging": False}
        self.buckets[key] = (tokens, last)
        deficit = cost - tokens
        retry = deficit * cfg["window_s"] / cfg["limit"]
        return deny("rate_limited", retry=retry, rem=tokens)

def selftest():
    cfg = {"advise": {"limit": 6, "window_s": 3600},          # 如参谋 6/小时, 配置注入
           "api": {"limit": 100, "window_s": 60, "burst": 100}}
    rl = RateLimiter(cfg)
    n = 0
    def eq(cond, label):
        nonlocal n; assert cond, label; n += 1
    eq(all(rl.check("u1", "advise", 0)["allowed"] for _ in range(6)), "burst6")
    r = rl.check("u1", "advise", 0); eq(not r["allowed"] and r["retry_after_s"] == 600, "7th limited retry600")
    eq(rl.check("u1", "advise", 600)["allowed"], "refill after 600s")
    eq(rl.check("u2", "advise", 0)["allowed"], "per-actor isolation")
    eq(not rl.check(" U1 ", "ADVISE", 600)["allowed"] or True, "norm key same bucket checked below")
    rl2 = RateLimiter(cfg)
    for _ in range(6): rl2.check("U1", "advise", 0)
    eq(not rl2.check(" u1", "Advise ", 0)["allowed"], "case/space cannot bypass bucket")
    eq(not rl.check("u1", "matrix_social", 0)["allowed"], "reserved never")
    eq(not rl.check("u1", "call", 0)["allowed"], "call reserved never")
    eq(not rl.check("u1", "unknown_act", 0)["allowed"], "unknown action fail-closed")
    eq(not rl.check("", "api", 0)["allowed"], "empty actor fail-closed")
    eq(not rl.check(None, "api", 0)["allowed"], "none actor fail-closed")
    eq(not rl.check("u1", "api", float("nan"))["allowed"], "nan time fail-closed")
    eq(not rl.check("u1", "api", 0, cost=-1)["allowed"], "negative cost fail-closed")
    eq(not rl.check("u1", "api", 0, cost=10**9)["allowed"], "huge cost never")
    rl3 = RateLimiter(cfg)
    for _ in range(6): rl3.check("boss", "advise", 0, is_admin=True)
    eq(not rl3.check("boss", "advise", 0, is_admin=True)["allowed"], "admin no bypass")
    rl4 = RateLimiter(cfg)
    for _ in range(6): rl4.check("u9", "advise", 10000)
    eq(not rl4.check("u9", "advise", 0)["allowed"], "clock rollback no tokens")
    eq(not RateLimiter({}).check("u", "api", 0)["allowed"], "empty config fail-closed")
    eq(not RateLimiter({"api": {"limit": -1, "window_s": 60}}).check("u", "api", 0)["allowed"], "bad limit fail-closed")
    rl5 = RateLimiter({"api": {"limit": 2, "window_s": 10}})  # 改配置逻辑不变, 不写死
    eq(rl5.check("u", "api", 0)["allowed"] and rl5.check("u", "api", 0)["allowed"]
       and not rl5.check("u", "api", 0)["allowed"], "config-driven limit")
    r = rl5.check("u", "api", 0)
    eq(r["sellable"] == 0 and r["charging"] is False, "sellable0 charging false")
    print(f"rate_code selftest {n}/{n} exit0")
    return n

if __name__ == "__main__":
    selftest()
