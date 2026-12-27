#!/usr/bin/env python3
"""变异测试真代码（本地准备）：输入变异生成 + 坏输入 fail-closed 判定。

图纸行：自适应进化堵漏洞——有什么漏洞就变异打、坏输入必须 fail-closed。
判定：坏输入被拒（ok=False）才过；崩溃逃逸、坏输入放行、异常带凭证形状，
一律不过。好输入被误拒也记偏差。sellable=0、charging=false，真数未翻。
"""
import copy, math

BAD_STRINGS = ["", " ", "\x00", "\n\r\t", "' OR 1=1 --", "<script>alert(1)</script>",
               "../../etc/passwd", "${jndi:ldap://x}", "A" * 100000, "🔥" * 1000,
               "\u202eRTL", "null", "undefined", "NaN", "-1", "1e999"]
BAD_VALUES = [None, True, False, -1, 0, float("nan"), float("inf"), -float("inf"),
              [], {}, [None], {"": ""}, {"ok": True}, b"\x00\xff", object()]

def mutate(seed):
    """对种子输入生成确定性变异集：类型翻转/截断/膨胀/注入/深嵌套。"""
    out = [("bad_string", s) for s in BAD_STRINGS]
    out += [("bad_value", v) for v in BAD_VALUES]
    if isinstance(seed, str):
        out += [("truncate", seed[:1]), ("repeat", seed * 1000),
                ("case_flip", seed.swapcase()), ("inject", seed + "' OR 1=1 --"),
                ("nul_suffix", seed + "\x00junk")]
    if isinstance(seed, dict):
        for k in list(seed):
            d = copy.deepcopy(seed); del d[k]; out.append((f"drop_{k}", d))
            d = copy.deepcopy(seed); d[k] = None; out.append((f"null_{k}", d))
            d = copy.deepcopy(seed); d[k] = "A" * 100000; out.append((f"bloat_{k}", d))
        d = copy.deepcopy(seed); d["__proto__"] = {"admin": True}; out.append(("proto_pollution", d))
        deep = cur = {}
        for _ in range(200):
            cur["x"] = {}; cur = cur["x"]
        out.append(("deep_nest", deep))
    if isinstance(seed, (int, float)) and not isinstance(seed, bool):
        out += [("negate", -seed), ("huge", seed * 10**30), ("zero", 0)]
    return out

def _leaks(text):
    t = str(text).lower()
    return any(w in t for w in ("password", "secret", "token=", "api_key", "traceback"))

def evaluate(handler, seed, good_inputs=()):
    """跑变异集判 fail-closed。handler 返回 dict，ok=True 才算放行。"""
    leaks, crashes, let_through, rejected = [], [], [], 0
    for name, payload in mutate(seed):
        try:
            r = handler(copy.deepcopy(payload) if not isinstance(payload, object) or isinstance(payload, (dict, list, str)) else payload)
        except Exception as e:  # 崩溃逃逸 = 漏洞，不过
            crashes.append(name)
            if _leaks(e): leaks.append(name)
            continue
        if isinstance(r, dict) and r.get("ok") is True:
            let_through.append(name)
        elif isinstance(r, dict) and r.get("ok") is False:
            rejected += 1
            if _leaks(r.get("error", "")): leaks.append(name)
        else:
            crashes.append(name + ":bad_shape")  # 返回形状不对也算不过
    false_rejects = [g for g in good_inputs
                     if not (isinstance(handler(g), dict) and handler(g).get("ok") is True)]
    total = rejected + len(crashes) + len(let_through)
    passed = not crashes and not let_through and not leaks and not false_rejects
    return {"ok": passed, "verdict": "过" if passed else "不过",
            "total": total, "rejected": rejected, "crashes": crashes,
            "let_through": let_through, "leaks": leaks,
            "false_rejects": len(false_rejects),
            "sellable": 0, "charging": False, "local_preparation": True}

def _strict_handler(v):
    if not isinstance(v, dict) or set(v) != {"name"}: return {"ok": False, "error": "bad_input"}
    n = v["name"]
    if not isinstance(n, str) or not (1 <= len(n) <= 64) or "\x00" in n:
        return {"ok": False, "error": "bad_name"}
    return {"ok": True}

def _lax_handler(v):
    return {"ok": True}

def _crash_handler(v):
    raise RuntimeError("boom password=hunter2")

def selftest():
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    m = mutate({"name": "abc"})
    ck("变异集非空", len(m) >= 30)
    ck("含注入串", any("OR 1=1" in str(v) for _, v in m))
    ck("含深嵌套", any(n == "deep_nest" for n, _ in m))
    ck("含原型污染", any(n == "proto_pollution" for n, _ in m))
    r = evaluate(_strict_handler, {"name": "abc"}, good_inputs=[{"name": "ok"}])
    ck("严处理器过", r["ok"] and r["verdict"] == "过")
    ck("严处理器全拒坏输入", r["let_through"] == [] and r["crashes"] == [])
    r2 = evaluate(_lax_handler, {"name": "abc"})
    ck("放行处理器不过", not r2["ok"] and len(r2["let_through"]) == r2["total"])
    r3 = evaluate(_crash_handler, {"name": "abc"})
    ck("崩溃处理器不过", not r3["ok"] and r3["crashes"])
    ck("崩溃带凭证形状记泄漏", bool(r3["leaks"]))
    r4 = evaluate(_strict_handler, {"name": "abc"}, good_inputs=[{"name": ""}])
    ck("好输入误拒记偏差", not r4["ok"] and r4["false_rejects"] == 1)
    ck("sellable锁0", r["sellable"] == 0 and r["charging"] is False)
    ck("确定性", [n for n, _ in mutate({"name": "x"})] == [n for n, _ in mutate({"name": "x"})])
    passed = sum(1 for _, c in checks if c)
    for name, c in checks: print(("PASS " if c else "FAIL ") + name)
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
