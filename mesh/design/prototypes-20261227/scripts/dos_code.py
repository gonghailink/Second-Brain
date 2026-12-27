#!/usr/bin/env python3
"""拒绝服务堵死代码 (local preparation, not deployed).

图纸行: 自适应进化堵漏洞 — 资源耗尽面 (与限流分工: 限流管频次, 本件管单请求资源)。
- 单请求硬顶: body/header/url 字节、header 个数、JSON 深度/键数/数组长, 全走 config。
- 并发闸: 全局 + 单 actor 在途上限, 队列有界, 超限拒不排队堆积。
- 慢速攻击: 头/体到达期限 + 最低吞吐, 拖着不发完判超时拒。
- 解压炸弹: 展开总量 + 压缩比双顶。
- 放大面: fanout 子请求数、响应/请求比、分页 limit 封顶。
- fail-closed: 坏 config/坏输入/未知 actor 一律拒; admin 不绕; reserved 永拒。
- sellable=0, charging=false, 真数未翻。
"""
import math, unicodedata

RESERVED = {"matrix_social", "call"}
_KEYS = ("max_body_bytes", "max_header_bytes", "max_headers", "max_url_bytes",
         "max_depth", "max_keys", "max_array", "max_concurrent_global",
         "max_concurrent_actor", "header_deadline_s", "body_deadline_s",
         "min_bytes_per_s", "max_expanded_bytes", "max_ratio",
         "max_fanout", "max_amplification", "max_page_limit")

def _norm(s):
    if not isinstance(s, str):
        return None
    s = unicodedata.normalize("NFKC", s).strip().lower()
    return s or None

def _num(x):
    return (isinstance(x, (int, float)) and not isinstance(x, bool)
            and math.isfinite(x))

class DosGuard:
    def __init__(self, config):
        self.ok = isinstance(config, dict)
        self.cfg = {}
        if self.ok:
            for k in _KEYS:
                v = config.get(k)
                if not _num(v) or v <= 0:
                    self.ok = False
                    break
                self.cfg[k] = float(v)
        self.inflight_global = 0
        self.inflight_actor = {}

    def _deny(self, reason):
        return {"allowed": False, "reason": reason,
                "sellable": 0, "charging": False}

    def _allow(self, reason="within_caps"):
        return {"allowed": True, "reason": reason,
                "sellable": 0, "charging": False}

    def check_request(self, actor, action, body_bytes, header_bytes,
                      header_count, url_bytes, is_admin=False):
        # admin 故意不参与放行: 盗号 admin 同样受资源顶约束
        if not self.ok:
            return self._deny("bad_config_fail_closed")
        if not _norm(actor):
            return self._deny("unknown_actor_fail_closed")
        na = _norm(action)
        if not na:
            return self._deny("unknown_action_fail_closed")
        if na in RESERVED:
            return self._deny("reserved_off_never")
        for v in (body_bytes, header_bytes, header_count, url_bytes):
            if not _num(v) or v < 0:
                return self._deny("bad_size_fail_closed")
        c = self.cfg
        if body_bytes > c["max_body_bytes"]:
            return self._deny("body_too_large")
        if header_bytes > c["max_header_bytes"]:
            return self._deny("headers_too_large")
        if header_count > c["max_headers"]:
            return self._deny("too_many_headers")
        if url_bytes > c["max_url_bytes"]:
            return self._deny("url_too_large")
        return self._allow()

    def acquire(self, actor):
        """并发闸: 超限直接拒, 不进无界队列。成功须配 release。"""
        if not self.ok:
            return self._deny("bad_config_fail_closed")
        a = _norm(actor)
        if not a:
            return self._deny("unknown_actor_fail_closed")
        if self.inflight_global >= self.cfg["max_concurrent_global"]:
            return self._deny("global_concurrency_full")
        if self.inflight_actor.get(a, 0) >= self.cfg["max_concurrent_actor"]:
            return self._deny("actor_concurrency_full")
        self.inflight_global += 1
        self.inflight_actor[a] = self.inflight_actor.get(a, 0) + 1
        return self._allow("slot_acquired")

    def release(self, actor):
        a = _norm(actor)
        if not a or self.inflight_actor.get(a, 0) <= 0:
            return self._deny("release_without_acquire")
        self.inflight_actor[a] -= 1
        self.inflight_global = max(0, self.inflight_global - 1)
        return self._allow("slot_released")

    def check_slow(self, phase, elapsed_s, bytes_received):
        """慢速滴漏: 超期限未收完, 或吞吐低于地板, 判拒断开。"""
        if not self.ok:
            return self._deny("bad_config_fail_closed")
        if phase not in ("header", "body"):
            return self._deny("unknown_phase_fail_closed")
        if not _num(elapsed_s) or elapsed_s < 0 or not _num(bytes_received) \
                or bytes_received < 0:
            return self._deny("bad_timing_fail_closed")
        deadline = self.cfg["header_deadline_s" if phase == "header"
                            else "body_deadline_s"]
        if elapsed_s > deadline:
            return self._deny("slowloris_deadline_exceeded")
        # 给一个短宽限窗再判吞吐, 防正常小请求误杀: 窗口走期限的十分之一
        if elapsed_s > deadline / 10 and \
                bytes_received / elapsed_s < self.cfg["min_bytes_per_s"]:
            return self._deny("slow_drip_below_floor")
        return self._allow()

    def check_decompress(self, compressed_bytes, expanded_bytes):
        if not self.ok:
            return self._deny("bad_config_fail_closed")
        if not _num(compressed_bytes) or compressed_bytes <= 0 \
                or not _num(expanded_bytes) or expanded_bytes < 0:
            return self._deny("bad_size_fail_closed")
        if expanded_bytes > self.cfg["max_expanded_bytes"]:
            return self._deny("expanded_too_large")
        if expanded_bytes / compressed_bytes > self.cfg["max_ratio"]:
            return self._deny("decompression_ratio_bomb")
        return self._allow()

    def check_structure(self, obj):
        """迭代遍历判深度/键数/数组长, 深嵌套不靠递归栈。"""
        if not self.ok:
            return self._deny("bad_config_fail_closed")
        c = self.cfg
        stack = [(obj, 1)]
        keys = 0
        while stack:
            cur, depth = stack.pop()
            if depth > c["max_depth"]:
                return self._deny("nesting_too_deep")
            if isinstance(cur, dict):
                keys += len(cur)
                if keys > c["max_keys"]:
                    return self._deny("too_many_keys")
                stack.extend((v, depth + 1) for v in cur.values())
            elif isinstance(cur, (list, tuple)):
                if len(cur) > c["max_array"]:
                    return self._deny("array_too_long")
                stack.extend((v, depth + 1) for v in cur)
            elif isinstance(cur, str):
                if len(cur.encode("utf-8", "ignore")) > c["max_body_bytes"]:
                    return self._deny("string_too_long")
        return self._allow()

    def check_fanout(self, sub_requests, request_bytes, response_bytes):
        if not self.ok:
            return self._deny("bad_config_fail_closed")
        for v in (sub_requests, request_bytes, response_bytes):
            if not _num(v) or v < 0:
                return self._deny("bad_size_fail_closed")
        if sub_requests > self.cfg["max_fanout"]:
            return self._deny("fanout_too_wide")
        if request_bytes > 0 and \
                response_bytes / request_bytes > self.cfg["max_amplification"]:
            return self._deny("amplification_too_high")
        return self._allow()

    def page_limit(self, requested):
        """分页封顶: 请求再大也只给 config 上限, 坏输入给最小页。"""
        if not self.ok or not _num(requested) or requested <= 0:
            return 1
        return int(min(requested, self.cfg["max_page_limit"]))

    def evolve(self):
        """变异试打: 各资源面超顶攻击全堵才 sealed, 漏过记教训。"""
        attacks = [
            ("huge_body", lambda g: g.check_request("u", "api", 10**12, 10, 1, 10)),
            ("header_flood", lambda g: g.check_request("u", "api", 10, 10, 10**6, 10)),
            ("long_url", lambda g: g.check_request("u", "api", 10, 10, 1, 10**9)),
            ("slowloris", lambda g: g.check_slow("header", 10**6, 1)),
            ("slow_drip", lambda g: g.check_slow("body", g.cfg["body_deadline_s"], 1)),
            ("zip_bomb", lambda g: g.check_decompress(100, 10**12)),
            ("ratio_bomb", lambda g: g.check_decompress(1, g.cfg["max_expanded_bytes"])),
            ("deep_nest", lambda g: g.check_structure(
                _nest(int(g.cfg["max_depth"]) + 5))),
            ("key_flood", lambda g: g.check_structure(
                {str(i): 1 for i in range(int(g.cfg["max_keys"]) + 1)})),
            ("fanout", lambda g: g.check_fanout(10**6, 100, 100)),
            ("amplify", lambda g: g.check_fanout(1, 1, 10**12)),
            ("reserved", lambda g: g.check_request("u", "call", 1, 1, 1, 1)),
        ]
        leaked, lessons = [], []
        for name, fn in attacks:
            if fn(self)["allowed"]:
                leaked.append(name)
                lessons.append({"pattern": name, "action": "tighten_cap_or_gate"})
        return {"sealed": not leaked, "leaked": leaked, "lessons": lessons,
                "sellable": 0, "charging": False}

def _nest(depth):
    cur = 1
    for _ in range(depth):
        cur = {"a": cur}
    return cur

def _cfg(**over):
    base = {"max_body_bytes": 1_000_000, "max_header_bytes": 16384,
            "max_headers": 100, "max_url_bytes": 8192, "max_depth": 32,
            "max_keys": 1000, "max_array": 10000,
            "max_concurrent_global": 100, "max_concurrent_actor": 5,
            "header_deadline_s": 10, "body_deadline_s": 30,
            "min_bytes_per_s": 100, "max_expanded_bytes": 10_000_000,
            "max_ratio": 100, "max_fanout": 20,
            "max_amplification": 1000, "max_page_limit": 100}
    base.update(over)
    return base

def selftest():
    g = DosGuard(_cfg())
    n = 0
    def eq(cond, label):
        nonlocal n
        assert cond, label
        n += 1
    eq(g.check_request("u1", "api", 100, 500, 5, 50)["allowed"], "normal ok")
    eq(not g.check_request("u1", "api", 2_000_000, 500, 5, 50)["allowed"], "huge body")
    eq(not g.check_request("u1", "api", 100, 99999, 5, 50)["allowed"], "huge headers")
    eq(not g.check_request("u1", "api", 100, 500, 5000, 50)["allowed"], "header flood")
    eq(not g.check_request("u1", "api", 100, 500, 5, 99999)["allowed"], "long url")
    eq(not g.check_request("u1", "api", float("nan"), 1, 1, 1)["allowed"], "nan fail-closed")
    eq(not g.check_request("", "api", 1, 1, 1, 1)["allowed"], "empty actor")
    eq(not g.check_request("u1", "call", 1, 1, 1, 1)["allowed"], "reserved never")
    eq(not g.check_request("boss", "api", 10**9, 1, 1, 1,
                           is_admin=True)["allowed"], "admin no bypass")
    # 并发: 单 actor 顶 5, 第 6 拒; release 后可再进; 他人不受影响
    eq(all(g.acquire("u1")["allowed"] for _ in range(5)), "acquire5")
    eq(not g.acquire("u1")["allowed"], "actor concurrency full")
    eq(g.acquire("u2")["allowed"], "other actor unaffected")
    eq(g.release("u1")["allowed"] and g.acquire("u1")["allowed"], "release re-acquire")
    eq(not g.release("ghost")["allowed"], "release without acquire")
    g2 = DosGuard(_cfg(max_concurrent_global=2, max_concurrent_actor=9))
    g2.acquire("a"); g2.acquire("b")
    eq(not g2.acquire("c")["allowed"], "global concurrency full")
    # 慢速
    eq(g.check_slow("header", 1, 500)["allowed"], "fast header ok")
    eq(not g.check_slow("header", 11, 500)["allowed"], "header deadline")
    eq(not g.check_slow("body", 20, 10)["allowed"], "slow drip floor")
    eq(g.check_slow("body", 0.1, 0)["allowed"], "grace window no false kill")
    # 解压
    eq(g.check_decompress(1000, 5000)["allowed"], "normal decompress")
    eq(not g.check_decompress(100, 20_000_000)["allowed"], "expanded cap")
    eq(not g.check_decompress(10, 5000)["allowed"], "ratio bomb")
    # 结构
    eq(g.check_structure({"a": [1, 2, {"b": 3}]})["allowed"], "normal structure")
    eq(not g.check_structure(_nest(40))["allowed"], "deep nesting")
    eq(not g.check_structure({str(i): 1 for i in range(1001)})["allowed"], "key flood")
    eq(not g.check_structure([0] * 10001)["allowed"], "array flood")
    # 放大与分页
    eq(g.check_fanout(5, 100, 5000)["allowed"], "normal fanout")
    eq(not g.check_fanout(1000, 100, 100)["allowed"], "fanout cap")
    eq(not g.check_fanout(1, 1, 10**9)["allowed"], "amplification cap")
    eq(g.page_limit(10**9) == 100, "page limit capped by config")
    eq(g.page_limit(-5) == 1, "bad page limit minimal")
    # 坏 config 与改 config 逻辑不变 (不写死)
    eq(not DosGuard({}).check_request("u", "api", 1, 1, 1, 1)["allowed"],
       "empty config fail-closed")
    eq(not DosGuard(_cfg(max_body_bytes=-1)).check_request(
        "u", "api", 1, 1, 1, 1)["allowed"], "bad cap fail-closed")
    small = DosGuard(_cfg(max_body_bytes=10))
    eq(not small.check_request("u", "api", 11, 1, 1, 1)["allowed"]
       and small.check_request("u", "api", 10, 1, 1, 1)["allowed"],
       "config-driven cap")
    ev = DosGuard(_cfg()).evolve()
    eq(ev["sealed"] and ev["leaked"] == [] and ev["lessons"] == [],
       "evolve attacks all sealed no false lessons")
    r = g.check_request("u1", "api", 1, 1, 1, 1)
    eq(r["sellable"] == 0 and r["charging"] is False, "sellable0 charging false")
    print(f"dos_code selftest {n}/{n} exit0")
    return n

if __name__ == "__main__":
    selftest()
