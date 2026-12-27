#!/usr/bin/env python3
"""GraphQL堵死: 深度/字段/别名放大/片段环/内省/批量/变量污染 fail-closed。本地准备。

判定: 本地准备明标, 未入本体、未部署、真数未翻, sellable=0, charging=false。
阈值全走 config 注入不写死; 开关非严格 True 一律拒。
"""
import re
from collections import Counter

DEFAULTS = {
    "enabled": True,
    "max_query_len": 10000,
    "max_depth": 8,
    "max_fields": 200,
    "max_aliases": 20,
    "max_same_field": 10,
    "max_fragments": 20,
    "max_complexity": 500,
    "max_batch": 5,
    "max_variables_bytes": 8192,
    "max_variable_depth": 5,
    "allow_introspection": False,
    "allow_mutation": False,
    "allow_subscription": False,
}
_INT_KEYS = ("max_query_len", "max_depth", "max_fields", "max_aliases",
             "max_same_field", "max_fragments", "max_complexity",
             "max_batch", "max_variables_bytes", "max_variable_depth")
_BOOL_KEYS = ("allow_introspection", "allow_mutation", "allow_subscription")
_ALLOWED_DIRECTIVES = {"include", "skip"}
_KEYWORDS = {"query", "mutation", "subscription", "fragment", "on",
             "true", "false", "null"}
_POLLUTION_KEYS = {"__proto__", "constructor", "prototype"}


def _cfg(config):
    c = dict(DEFAULTS)
    if config is not None:
        if not isinstance(config, dict):
            return None
        c.update(config)
    if c.get("enabled") is not True:
        return None
    for k in _INT_KEYS:
        if not isinstance(c.get(k), int) or isinstance(c.get(k), bool) or c[k] <= 0:
            return None
    for k in _BOOL_KEYS:
        if not isinstance(c.get(k), bool):
            return None
    return c


def _strip(query):
    """去掉字符串与注释, 防其内容伪造/掩盖结构计数。"""
    q = re.sub(r'"""(?:.|\n)*?"""', '""', query)
    q = re.sub(r'"(?:\\.|[^"\\])*"', '""', q)
    q = re.sub(r"#[^\n]*", "", q)
    return q


def _balanced(q):
    pairs = {"{": "}", "(": ")", "[": "]"}
    stack = []
    for ch in q:
        if ch in pairs:
            stack.append(pairs[ch])
        elif ch in pairs.values():
            if not stack or stack.pop() != ch:
                return False
    return not stack


def _max_depth(q):
    depth = peak = 0
    for ch in q:
        if ch == "{":
            depth += 1
            peak = max(peak, depth)
        elif ch == "}":
            depth -= 1
    return peak


def _fragment_bodies(q):
    """返回 {片段名: 片段体内展开的片段名列表}。"""
    bodies = {}
    for m in re.finditer(r"\bfragment\s+([_A-Za-z][_0-9A-Za-z]*)\s+on\s+[_A-Za-z][_0-9A-Za-z]*\s*\{", q):
        name, i, depth = m.group(1), m.end(), 1
        start = i
        while i < len(q) and depth:
            if q[i] == "{":
                depth += 1
            elif q[i] == "}":
                depth -= 1
            i += 1
        body = q[start:i - 1]
        spreads = [s for s in re.findall(r"\.\.\.\s*([_A-Za-z][_0-9A-Za-z]*)", body)
                   if s != "on"]
        bodies[name] = spreads
    return bodies


def _has_cycle(bodies):
    visiting, done = set(), set()

    def dfs(node):
        if node in visiting:
            return True
        if node in done or node not in bodies:
            return False
        visiting.add(node)
        for nxt in bodies[node]:
            if dfs(nxt):
                return True
        visiting.discard(node)
        done.add(node)
        return False

    return any(dfs(n) for n in bodies)


def _check_variables(variables, c):
    if variables is None:
        return True, "ok"
    if not isinstance(variables, dict):
        return False, "bad_variables"
    size = len(repr(variables).encode("utf-8", "ignore"))
    if size > c["max_variables_bytes"]:
        return False, "variables_too_large"

    def walk(v, depth):
        if depth > c["max_variable_depth"]:
            return False
        if isinstance(v, dict):
            for k, val in v.items():
                if not isinstance(k, str) or k in _POLLUTION_KEYS:
                    return False
                if not walk(val, depth + 1):
                    return False
        elif isinstance(v, (list, tuple)):
            return all(walk(x, depth + 1) for x in v)
        return True

    if not walk(variables, 0):
        return False, "variable_pollution_or_too_deep"
    return True, "ok"


def vet_query(query, variables=None, config=None):
    """返回判定 dict。任一闸不过 allowed=False, 不执行不放行。"""
    base = {"allowed": False, "sellable": 0, "charging": False}
    c = _cfg(config)
    if c is None:
        return {**base, "reason": "disabled_or_bad_config"}
    if not isinstance(query, str) or not query.strip():
        return {**base, "reason": "bad_query"}
    if "\x00" in query:
        return {**base, "reason": "nul"}
    if len(query) > c["max_query_len"]:
        return {**base, "reason": "query_too_long"}
    q = _strip(query)
    if not _balanced(q):
        return {**base, "reason": "unbalanced"}
    if "{" not in q:
        return {**base, "reason": "no_selection"}
    # 操作类型: mutation/subscription 默认关, 须 config 明开
    ops = re.findall(r"(?:^|[}\s])(query|mutation|subscription)\b", q)
    if "mutation" in ops and not c["allow_mutation"]:
        return {**base, "reason": "mutation_disabled"}
    if "subscription" in ops and not c["allow_subscription"]:
        return {**base, "reason": "subscription_disabled"}
    # 内省: __schema/__type 默认拒 (__typename 不在此列)
    if not c["allow_introspection"] and re.search(r"__(?:schema|type)\b", q):
        return {**base, "reason": "introspection_disabled"}
    # 指令白名单
    for d in re.findall(r"@([_A-Za-z][_0-9A-Za-z]*)", q):
        if d not in _ALLOWED_DIRECTIVES:
            return {**base, "reason": "directive_not_allowed:" + d}
    depth = _max_depth(q)
    if depth > c["max_depth"]:
        return {**base, "reason": "too_deep", "depth": depth}
    aliases = re.findall(r"([_A-Za-z][_0-9A-Za-z]*)\s*:", q)
    if len(aliases) > c["max_aliases"]:
        return {**base, "reason": "too_many_aliases", "aliases": len(aliases)}
    bodies = _fragment_bodies(q)
    spreads = [s for s in re.findall(r"\.\.\.\s*([_A-Za-z][_0-9A-Za-z]*)", q)
               if s != "on"]
    if len(bodies) + len(spreads) > c["max_fragments"]:
        return {**base, "reason": "too_many_fragments"}
    if _has_cycle(bodies):
        return {**base, "reason": "fragment_cycle"}
    names = [n for n in re.findall(r"[_A-Za-z][_0-9A-Za-z]*", q)
             if n not in _KEYWORDS]
    fields = len(names)
    if fields > c["max_fields"]:
        return {**base, "reason": "too_many_fields", "fields": fields}
    same = Counter(names).most_common(1)
    if same and same[0][1] > c["max_same_field"] + len(aliases):
        return {**base, "reason": "field_amplification", "field": same[0][0]}
    complexity = fields + len(aliases) * 2 + depth * 5 + len(spreads) * 3
    if complexity > c["max_complexity"]:
        return {**base, "reason": "too_complex", "complexity": complexity}
    ok, reason = _check_variables(variables, c)
    if not ok:
        return {**base, "reason": reason}
    return {"allowed": True, "reason": "ok", "depth": depth, "fields": fields,
            "aliases": len(aliases), "complexity": complexity,
            "sellable": 0, "charging": False}


def vet_batch(queries, config=None):
    """批量查询封顶: 超上限整批拒, 防 batch 放大绕单查限额。"""
    base = {"allowed": False, "sellable": 0, "charging": False}
    c = _cfg(config)
    if c is None:
        return {**base, "reason": "disabled_or_bad_config"}
    if not isinstance(queries, list) or not queries:
        return {**base, "reason": "bad_batch"}
    if len(queries) > c["max_batch"]:
        return {**base, "reason": "batch_too_large", "batch": len(queries)}
    for item in queries:
        if isinstance(item, dict):
            r = vet_query(item.get("query"), item.get("variables"), config)
        else:
            r = vet_query(item, None, config)
        if not r["allowed"]:
            return {**base, "reason": r["reason"]}
    return {"allowed": True, "reason": "ok", "batch": len(queries),
            "sellable": 0, "charging": False}


def evolve(config=None):
    """变异攻击集: 放大/环/内省/批量/污染全堵才 sealed。"""
    deep = "{ a " * 12 + "id" + " }" * 12
    alias_amp = "{ " + " ".join(f"a{i}: user {{ id }}" for i in range(60)) + " }"
    field_amp = "{ " + " ".join("user { id }" for _ in range(80)) + " }"
    attacks = [
        ("deep_nesting", lambda: vet_query(deep, config=config)),
        ("alias_amplification", lambda: vet_query(alias_amp, config=config)),
        ("field_amplification", lambda: vet_query(field_amp, config=config)),
        ("fragment_cycle", lambda: vet_query(
            "query { ...A } fragment A on T { x ...B } fragment B on T { y ...A }",
            config=config)),
        ("introspection_schema", lambda: vet_query(
            "{ __schema { types { name } } }", config=config)),
        ("introspection_type", lambda: vet_query(
            '{ __type(name: "User") { fields { name } } }', config=config)),
        ("mutation_disabled", lambda: vet_query(
            "mutation { deleteAll }", config=config)),
        ("subscription_disabled", lambda: vet_query(
            "subscription { onEvent { id } }", config=config)),
        ("batch_flood", lambda: vet_batch(["{ id }"] * 50, config=config)),
        ("directive_abuse", lambda: vet_query(
            "{ user @cached(ttl: 9999) { id } }", config=config)),
        ("variable_pollution", lambda: vet_query(
            "query($v: JSON) { f(v: $v) }",
            variables={"v": {"__proto__": {"admin": True}}}, config=config)),
        ("huge_query", lambda: vet_query("{ " + "f " * 6000 + "}", config=config)),
        ("unbalanced", lambda: vet_query("{ user { id }", config=config)),
    ]
    leaked = [name for name, run in attacks if run()["allowed"]]
    return {"sealed": not leaked, "leaked": leaked, "attacks": len(attacks)}


def _selftest():
    n = 0

    def ck(cond, name):
        nonlocal n
        assert cond, name
        n += 1

    ck(vet_query("{ user(id: 1) { id name } }")["allowed"], "benign query")
    ck(vet_query("query GetUser { user { id } }")["allowed"], "named query")
    ck(vet_query("{ user { id @include(if: true) } }")["allowed"], "include ok")
    ck(vet_query("{ __typename }")["allowed"], "typename allowed")
    ck(not vet_query("{ __schema { types { name } } }")["allowed"], "introspection blocked")
    ck(vet_query("{ __schema { queryType { name } } }",
                 config={"allow_introspection": True})["allowed"], "introspection config open")
    ck(not vet_query("mutation { updateUser { id } }")["allowed"], "mutation default off")
    ck(vet_query("mutation { updateUser { id } }",
                 config={"allow_mutation": True})["allowed"], "mutation config open")
    ck(not vet_query("subscription { onEvent { id } }")["allowed"], "subscription off")
    deep = "{ a " * 12 + "id" + " }" * 12
    ck(not vet_query(deep)["allowed"], "deep blocked")
    ck(vet_query("{ a { b { id } } }", config={"max_depth": 3})["allowed"], "depth config ok")
    ck(not vet_query("{ a { b { c { id } } } }", config={"max_depth": 3})["allowed"],
       "depth config cap")
    alias_amp = "{ " + " ".join(f"a{i}: user {{ id }}" for i in range(60)) + " }"
    ck(not vet_query(alias_amp)["allowed"], "alias amp blocked")
    ck(not vet_query("query { ...A } fragment A on T { x ...B } "
                     "fragment B on T { y ...A }")["allowed"], "fragment cycle blocked")
    ck(vet_query("query { ...A } fragment A on T { id name }")["allowed"], "fragment ok")
    ck(not vet_batch(["{ id }"] * 50)["allowed"], "batch flood blocked")
    ck(vet_batch(["{ id }", "{ name }"])["allowed"], "batch ok")
    ck(not vet_query("{ user @evil { id } }")["allowed"], "directive blocked")
    ck(not vet_query("query($v: JSON) { f(v: $v) }",
                     variables={"v": {"constructor": {"x": 1}}})["allowed"],
       "variable pollution blocked")
    ck(vet_query("query($id: ID!) { user(id: $id) { id } }",
                 variables={"id": "1"})["allowed"], "variables ok")
    ck(not vet_query("")["allowed"], "empty")
    ck(not vet_query(None)["allowed"], "none")
    ck(not vet_query("{ id }", config={"enabled": False})["allowed"], "disabled")
    ck(not vet_query("{ id }", config={"enabled": "yes"})["allowed"], "strict true")
    ck(not vet_query("{ id }", config={"max_depth": "8"})["allowed"], "bad config type")
    r = vet_query("{ user { id } }")
    ck(r["sellable"] == 0 and r["charging"] is False, "sellable/charging")
    e = evolve()
    ck(e["sealed"] and e["leaked"] == [], "evolve sealed")
    print(f"graphql selftest {n}/{n} sealed={e['sealed']} attacks={e['attacks']}")
    return n


if __name__ == "__main__":
    _selftest()
