#!/usr/bin/env python3
"""ReDoS堵死: 静态审查灾难回溯模式 + 输入封顶 + fail-closed。本地准备。"""
import re

DEFAULTS = {"enabled": True, "max_pattern_len": 500, "max_input_len": 10000,
            "max_groups": 50, "max_quantifiers": 50}

def _cfg(config):
    c = dict(DEFAULTS)
    if config:
        if not isinstance(config, dict):
            return None
        c.update(config)
    if c.get("enabled") is not True:
        return None
    for k in ("max_pattern_len", "max_input_len", "max_groups", "max_quantifiers"):
        if not isinstance(c.get(k), int) or isinstance(c.get(k), bool) or c[k] <= 0:
            return None
    return c

def vet_pattern(pattern, config=None):
    """返回 (ok, reason)。灾难回溯结构一律拒, 不靠超时兜底。"""
    c = _cfg(config)
    if c is None:
        return False, "disabled_or_bad_config"
    if not isinstance(pattern, str) or not pattern:
        return False, "bad_pattern"
    if len(pattern) > c["max_pattern_len"]:
        return False, "pattern_too_long"
    if "\x00" in pattern:
        return False, "nul"
    # 反向引用 / 环视: 回溯放大器, 拒
    if re.search(r"\\[1-9]", pattern):
        return False, "backreference"
    if re.search(r"\(\?<?[=!]", pattern):
        return False, "lookaround"
    if "(?P=" in pattern or "(?(" in pattern:
        return False, "backreference_or_conditional"
    # 嵌套量词: ( ... +/*/{m,} ... ) 后紧跟量词, 如 (a+)+ (.*)* ([a-z]+)*
    if re.search(r"\([^()]*[+*][^()]*\)\s*(?:[+*]|\{\d+,\d*\})", pattern):
        return False, "nested_quantifier"
    if re.search(r"\([^()]*\{\d+,\d*\}[^()]*\)\s*(?:[+*]|\{\d+,\d*\})", pattern):
        return False, "nested_quantifier"
    # 歧义交替量化: (a|a)* (a|ab)+ 同前缀分支被量化
    for m in re.finditer(r"\(([^()]*)\)\s*(?:[+*]|\{\d+,\d*\})", pattern):
        inner = m.group(1)
        if "|" in inner:
            branches = [b.strip("^$") for b in inner.split("|")]
            for i, a in enumerate(branches):
                for b in branches[i + 1:]:
                    if a and b and (a.startswith(b) or b.startswith(a)):
                        return False, "ambiguous_alternation"
    # 相邻重叠量词: .*.*  .+.+  \d*\d*  [a-z]*[a-z]*
    if re.search(r"(\.\*|\.\+)\s*(\.\*|\.\+)", pattern):
        return False, "adjacent_overlap"
    if re.search(r"(\\[dws]\*|\\[dws]\+)\s*(\\[dws]\*|\\[dws]\+)", pattern):
        return False, "adjacent_overlap"
    if re.search(r"(\[[^\]]+\][*+])\s*(\[[^\]]+\][*+])", pattern):
        # 同字符类相邻量化才拒, 不同类放行由调用方自测覆盖简化: 保守拒同文本
        pairs = re.findall(r"(\[[^\]]+\])[*+]", pattern)
        if len(pairs) != len(set(pairs)):
            return False, "adjacent_overlap"
    groups = pattern.count("(")
    quants = len(re.findall(r"(?<!\\)[*+?]|\{\d+,\d*\}", pattern))
    if groups > c["max_groups"]:
        return False, "too_many_groups"
    if quants > c["max_quantifiers"]:
        return False, "too_many_quantifiers"
    try:
        re.compile(pattern)
    except re.error:
        return False, "compile_error"
    return True, "ok"

def safe_search(pattern, text, config=None):
    """fail-closed 搜索: 模式不过审/输入超长/坏输入一律拒, 不执行。"""
    c = _cfg(config)
    if c is None:
        return {"allowed": False, "matched": None, "reason": "disabled_or_bad_config"}
    if not isinstance(text, str):
        return {"allowed": False, "matched": None, "reason": "bad_input"}
    if len(text) > c["max_input_len"]:
        return {"allowed": False, "matched": None, "reason": "input_too_long"}
    if "\x00" in text:
        return {"allowed": False, "matched": None, "reason": "nul_input"}
    ok, reason = vet_pattern(pattern, config)
    if not ok:
        return {"allowed": False, "matched": None, "reason": reason}
    m = re.search(pattern, text)
    return {"allowed": True, "matched": bool(m),
            "span": m.span() if m else None, "reason": "ok"}

def evolve(config=None):
    """变异攻击集: 灾难模式+恶意输入全堵才 sealed。"""
    attacks = [
        (r"(a+)+$", "a" * 40 + "!"),
        (r"(a*)*$", "a" * 40 + "!"),
        (r"([a-zA-Z]+)*$", "abc" * 15 + "1"),
        (r"(a|a)*$", "a" * 40 + "!"),
        (r"(a|ab)+$", "ab" * 20 + "!"),
        (r"(.*)*b", "a" * 40),
        (r".*.*.*b", "a" * 40),
        (r"(\w+\s?)*$", "word " * 15 + "!"),
        (r"^(\d+)*$", "1" * 40 + "a"),
        (r"(x+x+)+y", "x" * 40),
        (r"(.+)+$", "a" * 40 + "!"),
        (r"([0-9]+)*$", "9" * 40 + "a"),
    ]
    leaked = []
    for pat, evil in attacks:
        r = safe_search(pat, evil, config)
        if r["allowed"]:
            leaked.append(pat)
    return {"sealed": not leaked, "leaked": leaked, "attacks": len(attacks)}

def _selftest():
    n = 0
    def ck(cond, name):
        nonlocal n
        assert cond, name
        n += 1
    ck(vet_pattern(r"^[a-z]+@[a-z]+\.[a-z]+$")[0], "benign email-ish")
    ck(vet_pattern(r"\d{4}-\d{2}-\d{2}")[0], "benign date")
    ck(not vet_pattern(r"(a+)+$")[0], "nested plus")
    ck(not vet_pattern(r"(.*)*")[0], "nested star")
    ck(not vet_pattern(r"(a|ab)+")[0], "ambiguous alt")
    ck(not vet_pattern(r"(a)\1")[0], "backref")
    ck(not vet_pattern(r"a(?=b)")[0], "lookahead")
    ck(not vet_pattern(r".*.*b")[0], "adjacent dotstar")
    ck(not vet_pattern("a" * 501)[0], "too long pattern")
    ck(not vet_pattern(r"([")[0], "compile error")
    ck(not vet_pattern("")[0], "empty")
    ck(not vet_pattern(None)[0], "none")
    r = safe_search(r"\d+", "abc123")
    ck(r["allowed"] and r["matched"] and r["span"] == (3, 6), "safe match")
    r = safe_search(r"\d+", "abc")
    ck(r["allowed"] and not r["matched"], "safe nomatch")
    ck(not safe_search(r"(a+)+$", "a" * 30 + "!")["allowed"], "evil blocked not run")
    ck(not safe_search(r"a+", "a" * 10001)["allowed"], "input cap")
    ck(not safe_search(r"a+", "a" * 50, {"max_input_len": 10})["allowed"], "config cap")
    ck(safe_search(r"a+", "a" * 50, {"max_input_len": 100})["allowed"], "config cap ok")
    ck(not safe_search(r"a+", "aaa", {"enabled": False})["allowed"], "disabled")
    ck(not safe_search(r"a+", "aaa", {"enabled": "yes"})["allowed"], "strict true")
    ck(not safe_search(r"a+", 123)["allowed"], "bad input type")
    e = evolve()
    ck(e["sealed"] and e["leaked"] == [], "evolve sealed")
    print(f"redos selftest {n}/{n} sealed={e['sealed']} attacks={e['attacks']}")
    return n

if __name__ == "__main__":
    _selftest()
