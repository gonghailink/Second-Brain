#!/usr/bin/env python3
"""原型污染堵死代码（本地准备，未入本体、未部署、sellable=0）。

堵死面：JSON/配置深合并与路径赋值时，__proto__ / constructor / prototype
及其编码、同形、零宽、大小写变体在任意深度一律拒绝；数组不按下标深合并；
重复键、超深、超键数 fail-closed。进化回归：变异集全堵才 sealed。
"""
import copy
import json
import unicodedata
import urllib.parse

DANGEROUS = {"__proto__", "constructor", "prototype", "__definegetter__",
             "__definesetter__", "__lookupgetter__", "__lookupsetter__"}
ZERO_WIDTH = dict.fromkeys(map(ord, "​‌‍﻿"), None)


def normalize_key(key):
    if not isinstance(key, str):
        return None
    s = key
    for _ in range(3):  # 反复百分号解码，堵双重编码
        decoded = urllib.parse.unquote(s)
        if decoded == s:
            break
        s = decoded
    s = unicodedata.normalize("NFKC", s).translate(ZERO_WIDTH)
    return s.strip().lower()


def is_dangerous(key):
    return normalize_key(key) in DANGEROUS


def validate(obj, config=None, _depth=0, _count=None):
    cfg = config or {}
    max_depth = cfg.get("max_depth", 32)
    max_keys = cfg.get("max_keys", 10000)
    if _count is None:
        _count = [0]
    if _depth > max_depth:
        return False, "too_deep"
    if isinstance(obj, dict):
        for k, v in obj.items():
            _count[0] += 1
            if _count[0] > max_keys:
                return False, "too_many_keys"
            if not isinstance(k, str) or k == "":
                return False, "bad_key"
            if is_dangerous(k):
                return False, f"dangerous_key:{normalize_key(k)}"
            ok, reason = validate(v, cfg, _depth + 1, _count)
            if not ok:
                return ok, reason
    elif isinstance(obj, list):
        for v in obj:
            ok, reason = validate(v, cfg, _depth + 1, _count)
            if not ok:
                return ok, reason
    elif obj is None or isinstance(obj, (str, int, float, bool)):
        if isinstance(obj, float) and obj != obj:  # NaN
            return False, "nan"
    else:
        return False, "bad_type"
    return True, "ok"


def parse_json(text, config=None):
    """解析不可信 JSON：重复键与危险键在解析期即拒。"""
    def hook(pairs):
        out = {}
        for k, v in pairs:
            if k in out:
                raise ValueError("duplicate_key")
            if is_dangerous(k):
                raise ValueError("dangerous_key")
            out[k] = v
        return out
    try:
        obj = json.loads(text, object_pairs_hook=hook,
                         parse_constant=lambda c: (_ for _ in ()).throw(ValueError(c)))
    except Exception as e:
        return False, str(e), None
    ok, reason = validate(obj, config)
    return ok, reason, obj if ok else None


def safe_merge(base, patch, config=None):
    """深合并：任一侧含危险键整单拒绝；数组整体替换不按下标合并。"""
    for side in (base, patch):
        ok, reason = validate(side, config)
        if not ok:
            return False, reason, None
    if not isinstance(base, dict) or not isinstance(patch, dict):
        return False, "not_dict", None

    def merge(dst, src):
        for k, v in src.items():
            if isinstance(v, dict) and isinstance(dst.get(k), dict):
                merge(dst[k], v)
            else:
                dst[k] = copy.deepcopy(v)
        return dst
    return True, "ok", merge(copy.deepcopy(base), patch)


def safe_set_path(obj, path, value, config=None):
    """路径赋值：路径任一段危险/为空/非字符串即拒，不创建原型链。"""
    if not isinstance(obj, dict) or not isinstance(path, list) or not path:
        return False, "bad_path", None
    for seg in path:
        if not isinstance(seg, str) or seg == "" or is_dangerous(seg):
            return False, "dangerous_path", None
    ok, reason = validate(value, config)
    if not ok:
        return False, reason, None
    out = copy.deepcopy(obj)
    cur = out
    for seg in path[:-1]:
        if seg not in cur:
            cur[seg] = {}
        if not isinstance(cur[seg], dict):
            return False, "path_type_conflict", None
        cur = cur[seg]
    cur[path[-1]] = copy.deepcopy(value)
    return True, "ok", out


def evolve():
    attacks = [
        {"__proto__": {"polluted": True}},
        {"a": {"__proto__": {"polluted": True}}},
        {"constructor": {"prototype": {"polluted": True}}},
        {"a": [{"prototype": {"polluted": True}}]},
        {"__PROTO__": {"polluted": True}},
        {"%5f%5fproto%5f%5f": {"polluted": True}},
        {"%255f%255fproto%255f%255f": {"polluted": True}},
        {"__pro​to__": {"polluted": True}},
        {" constructor ": {"polluted": True}},
        {"__defineGetter__": {"polluted": True}},
    ]
    leaked = sum(1 for a in attacks if safe_merge({"x": 1}, a)[0])
    path_leaked = sum(1 for p in (["__proto__", "polluted"],
                                  ["a", "constructor", "prototype", "polluted"],
                                  ["%5f%5fproto%5f%5f", "polluted"])
                      if safe_set_path({}, p, True)[0])
    return {"sealed": leaked == 0 and path_leaked == 0,
            "leaked": leaked + path_leaked, "attacks": len(attacks) + 3}


def selftest():
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    ck("clean_merge", safe_merge({"a": {"b": 1}}, {"a": {"c": 2}})[2] == {"a": {"b": 1, "c": 2}})
    ck("proto_top", not safe_merge({}, {"__proto__": {"p": 1}})[0])
    ck("proto_nested", not safe_merge({}, {"a": {"b": {"__proto__": {"p": 1}}}})[0])
    ck("ctor_proto", not safe_merge({}, {"constructor": {"prototype": {"p": 1}}})[0])
    ck("in_array", not safe_merge({}, {"a": [{"__proto__": {"p": 1}}]})[0])
    ck("encoded", not safe_merge({}, {"%5f%5fproto%5f%5f": {"p": 1}})[0])
    ck("double_encoded", not safe_merge({}, {"%255f%255fproto%255f%255f": {"p": 1}})[0])
    ck("zero_width", not safe_merge({}, {"__pro​to__": {"p": 1}})[0])
    ck("case_space", not safe_merge({}, {" Constructor ": {"p": 1}})[0])
    ck("base_polluted", not safe_merge({"__proto__": {}}, {"a": 1})[0])
    ck("array_replace", safe_merge({"a": [1, 2, 3]}, {"a": [9]})[2] == {"a": [9]})
    ck("set_path_clean", safe_set_path({}, ["a", "b"], 1)[2] == {"a": {"b": 1}})
    ck("set_path_proto", not safe_set_path({}, ["__proto__", "p"], 1)[0])
    ck("set_path_ctor", not safe_set_path({}, ["a", "constructor", "prototype"], 1)[0])
    ck("parse_dangerous", not parse_json('{"a":{"__proto__":{"p":1}}}')[0])
    ck("parse_duplicate", not parse_json('{"a":1,"a":2}')[0])
    ck("parse_clean", parse_json('{"a":[1,2]}')[0])
    ck("too_deep_config", not validate({"a": {"b": {"c": 1}}}, {"max_depth": 1})[0])
    ck("evolve_sealed", evolve()["sealed"] and evolve()["leaked"] == 0)
    failed = [n for n, ok in checks if not ok]
    print(f"proto_code selftest {len(checks)-len(failed)}/{len(checks)} "
          f"{'PASS' if not failed else 'FAIL ' + ','.join(failed)}")
    print("sellable=0 charging=false local_preparation=true")
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
