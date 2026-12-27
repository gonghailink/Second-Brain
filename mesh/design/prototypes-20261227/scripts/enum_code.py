#!/usr/bin/env python3
"""枚举堵死代码 (local preparation, not deployed).

图纸行: 自适应进化堵漏洞 — 枚举面 (账号/资源/邀请码存在性探测)。
- 统一响应: 存在/不存在/凭证错返回同形状同文案, 不给存在性 oracle。
- 资源访问: 非主人与不存在同为 not_found, 顺序 ID 探测探不出真假。
- 探测限流: actor+目标哈希分桶, 阈值走 config 注入不写死, 原始目标不落账。
- 列表/搜索: 只看自己范围, 页大小封顶, 不露他人总数, 查询太短拒绝。
- 时序: 响应时间向上取整到桶, 快慢不泄漏存在性。
- sellable=0, charging=false, 真数未翻。
"""
import hashlib, math, unicodedata

RESERVED = {"matrix_social", "call"}

def _norm(s):
    if not isinstance(s, str):
        return None
    s = unicodedata.normalize("NFKC", s).strip().lower()
    return s or None

def _hash_target(target):
    n = _norm(target)
    if n is None:
        return None
    # 邮箱变体归一: 去 +tag, 本地部分去点, 防变体绕过分桶
    if "@" in n:
        local, _, domain = n.partition("@")
        local = local.split("+", 1)[0].replace(".", "")
        n = f"{local}@{domain}"
    return hashlib.sha256(n.encode()).hexdigest()

class EnumGuard:
    def __init__(self, config):
        # config: max_probes/window_s/min_query_len/max_page/delay_bucket_ms 全注入
        self.ok = isinstance(config, dict) and bool(config)
        self.cfg = {}
        if self.ok:
            for k in ("max_probes", "window_s", "min_query_len", "max_page", "delay_bucket_ms"):
                v = config.get(k)
                if (not isinstance(v, (int, float)) or isinstance(v, bool)
                        or not math.isfinite(v) or v <= 0):
                    self.ok = False
                    break
                self.cfg[k] = float(v)
        self.probes = {}  # (actor, target_hash) -> [count, window_start]

    def _deny(self, reason):
        return {"allowed": False, "reason": reason, "sellable": 0, "charging": False}

    def uniform_auth_response(self, exists, credential_ok):
        """登录/找回/注册查重统一响应: 三种情形外形完全一致。"""
        if exists and credential_ok:
            return {"allowed": True, "reason": "ok", "message": "ok",
                    "sellable": 0, "charging": False}
        return {"allowed": False, "reason": "invalid_credentials",
                "message": "invalid credentials or account unavailable",
                "sellable": 0, "charging": False}

    def probe(self, actor, target, now, action="lookup"):
        """存在性探测限流; 超阈值拒, 且拒绝文案不泄漏目标是否存在。"""
        if not self.ok:
            return self._deny("bad_config_fail_closed")
        na, nact = _norm(actor), _norm(action)
        th = _hash_target(target)
        if not na:
            return self._deny("unknown_actor_fail_closed")
        if not nact or nact in RESERVED:
            return self._deny("action_fail_closed")
        if th is None:
            return self._deny("bad_target_fail_closed")
        if (not isinstance(now, (int, float)) or isinstance(now, bool)
                or not math.isfinite(now)):
            return self._deny("bad_time_fail_closed")
        key = (na, th)
        count, start = self.probes.get(key, (0, float(now)))
        if float(now) - start >= self.cfg["window_s"]:
            count, start = 0, float(now)
        if float(now) < start:  # 时钟回拨不重置计数
            start = start
        count += 1
        self.probes[key] = (count, start)
        if count > self.cfg["max_probes"]:
            return self._deny("too_many_requests")
        return {"allowed": True, "reason": "within_limit",
                "message": "if the account exists, instructions were sent",
                "sellable": 0, "charging": False}

    def access_resource(self, actor, owner, exists):
        """非主人与不存在同响应; 只有主人本人可达。"""
        na, no = _norm(actor), _norm(owner)
        if not na or not no or not exists or na != no:
            return {"allowed": False, "reason": "not_found", "status": 404,
                    "sellable": 0, "charging": False}
        return {"allowed": True, "reason": "owner", "status": 200,
                "sellable": 0, "charging": False}

    def list_page(self, actor, scope_owner, items, page_size):
        """列表只限自己范围; 页大小封顶; 不返回他人总数。"""
        if not self.ok:
            return self._deny("bad_config_fail_closed")
        na, ns = _norm(actor), _norm(scope_owner)
        if not na or not ns or na != ns:
            return {"allowed": False, "reason": "not_found", "status": 404,
                    "items": [], "sellable": 0, "charging": False}
        if not isinstance(items, list):
            return self._deny("bad_items_fail_closed")
        if (not isinstance(page_size, (int, float)) or isinstance(page_size, bool)
                or not math.isfinite(page_size) or page_size <= 0):
            return self._deny("bad_page_size_fail_closed")
        cap = int(min(page_size, self.cfg["max_page"]))
        return {"allowed": True, "reason": "own_scope", "items": items[:cap],
                "has_more": len(items) > cap, "sellable": 0, "charging": False}

    def search(self, actor, query, results):
        """搜索/联想: 太短拒绝防逐字枚举, 结果封顶。"""
        if not self.ok:
            return self._deny("bad_config_fail_closed")
        if not _norm(actor):
            return self._deny("unknown_actor_fail_closed")
        q = _norm(query)
        if q is None or len(q) < self.cfg["min_query_len"]:
            return self._deny("query_too_short")
        if not isinstance(results, list):
            return self._deny("bad_results_fail_closed")
        cap = int(self.cfg["max_page"])
        return {"allowed": True, "reason": "ok", "items": results[:cap],
                "sellable": 0, "charging": False}

    def timing_bucket(self, elapsed_ms):
        """响应耗时向上取整到桶, 存在/不存在快慢差被抹平。"""
        if not self.ok:
            return None
        if (not isinstance(elapsed_ms, (int, float)) or isinstance(elapsed_ms, bool)
                or not math.isfinite(elapsed_ms) or elapsed_ms < 0):
            return None
        bucket = self.cfg["delay_bucket_ms"]
        return math.ceil(max(elapsed_ms, 1) / bucket) * bucket

    def evolve(self):
        """变异试打: 存在性 oracle/顺序 ID/变体绕桶/列表总数/逐字搜索/时序。"""
        cfg = dict(self.cfg) if self.ok else {}
        attacks = []
        g = EnumGuard(cfg)
        a = g.uniform_auth_response(True, False)
        b = g.uniform_auth_response(False, False)
        attacks.append(("auth_oracle", a == b))
        attacks.append(("seq_id_oracle",
                        g.access_resource("u1", "u2", True) == g.access_resource("u1", "u2", False)))
        g2 = EnumGuard(cfg)
        limit = int(cfg.get("max_probes", 0))
        for i in range(limit):
            g2.probe("atk", "victim@example.com", 0)
        variant = g2.probe("atk", "Vic.tim+tag@Example.COM", 0)
        attacks.append(("email_variant_bypass", not variant["allowed"]))
        lst = g.list_page("u1", "u2", list(range(100)), 100)
        attacks.append(("list_total_leak", not lst["allowed"] and "total" not in lst))
        own = g.list_page("u1", "u1", list(range(100)), 100)
        attacks.append(("page_cap", len(own["items"]) <= cfg.get("max_page", 0)))
        attacks.append(("prefix_search", not g.search("u1", "a", ["x"])["allowed"]))
        attacks.append(("timing_oracle", g.timing_bucket(3) == g.timing_bucket(40)
                        if cfg.get("delay_bucket_ms", 0) >= 40 else True))
        leaked = [name for name, blocked in attacks if not blocked]
        return {"sealed": not leaked, "leaked": leaked, "attacks": len(attacks),
                "sellable": 0, "charging": False}

def selftest():
    cfg = {"max_probes": 3, "window_s": 3600, "min_query_len": 3,
           "max_page": 20, "delay_bucket_ms": 100}
    g = EnumGuard(cfg)
    n = 0
    def eq(cond, label):
        nonlocal n; assert cond, label; n += 1
    eq(g.uniform_auth_response(True, False) == g.uniform_auth_response(False, False),
       "exists vs not-exists same response")
    eq(g.uniform_auth_response(True, True)["allowed"], "good credential allowed")
    eq(g.access_resource("u1", "u2", True) == g.access_resource("u1", "u2", False),
       "other-owner vs missing same 404")
    eq(g.access_resource("u1", "u1", True)["allowed"], "owner allowed")
    eq(not g.access_resource("u1", "u1", False)["allowed"], "missing own 404")
    g2 = EnumGuard(cfg)
    eq(all(g2.probe("atk", "v@example.com", 0)["allowed"] for _ in range(3)), "probes within limit")
    r = g2.probe("atk", "v@example.com", 0)
    eq(not r["allowed"] and r["reason"] == "too_many_requests", "probe over limit generic deny")
    eq(not g2.probe("atk", "V+tag@Example.com", 0)["allowed"], "email variant same bucket")
    eq(g2.probe("atk", "other@example.com", 0)["allowed"], "different target separate bucket")
    eq(g2.probe("atk", "v@example.com", 3600)["allowed"], "window reset")
    eq(not g.probe("", "v@example.com", 0)["allowed"], "empty actor fail-closed")
    eq(not g.probe("u", None, 0)["allowed"], "bad target fail-closed")
    eq(not g.probe("u", "v@example.com", float("nan"))["allowed"], "nan time fail-closed")
    eq(not g.probe("u", "v@example.com", 0, action="call")["allowed"], "reserved fail-closed")
    lst = g.list_page("u1", "u2", [1, 2, 3], 10)
    eq(not lst["allowed"] and lst["items"] == [] and "total" not in lst, "other list no total leak")
    own = g.list_page("u1", "u1", list(range(50)), 50)
    eq(len(own["items"]) == 20 and own["has_more"], "page size capped by config")
    eq(not g.search("u1", "ab", ["x"])["allowed"], "short query rejected")
    eq(len(g.search("u1", "abc", list(range(50)))["items"]) == 20, "search results capped")
    eq(g.timing_bucket(3) == g.timing_bucket(99) == 100, "timing bucket flattens")
    eq(g.timing_bucket(-1) is None, "bad elapsed fail-closed")
    eq(not EnumGuard({}).probe("u", "v@example.com", 0)["allowed"], "empty config fail-closed")
    g3 = EnumGuard({**cfg, "max_probes": 1})  # 改配置逻辑不变, 不写死
    eq(g3.probe("a", "v@example.com", 0)["allowed"]
       and not g3.probe("a", "v@example.com", 0)["allowed"], "config-driven probe limit")
    ev = g.evolve()
    eq(ev["sealed"] and ev["leaked"] == [], "evolve attacks all blocked sealed")
    eq(ev["sellable"] == 0 and ev["charging"] is False, "sellable0 charging false")
    print(f"enum_code selftest {n}/{n} exit0 evolve_sealed={ev['sealed']} attacks={ev['attacks']}")
    return n

if __name__ == "__main__":
    selftest()
