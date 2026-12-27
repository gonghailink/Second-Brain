#!/usr/bin/env python3
"""反序列化堵死代码 (S1 liudi-deser-code-s1-1227, 本地准备明标)

图纸行: 漏洞自适应进化堵死 — 反序列化面。
口径:
- 不可信输入只许数据格式 (默认 JSON), 永不进代码执行型反序列化:
  pickle/marshal/shelve/YAML unsafe/PHP serialize/Java 序列化/.NET
  BinaryFormatter 一律在解析前按魔数/标记堵死, 不真解析不试探。
- JSON 也 fail-closed: 大小/深度/键数/串长上限走 config 不写死,
  重复键、NaN/Infinity、原型污染键 (__proto__/constructor/prototype)、
  dunder 键拒绝; 坏类型/坏编码拒绝。
- 解析后按 schema 白名单验类型, 未知字段拒绝, 不靠黑名单猜变体。
- 进化回归: 危险格式 payload 变异集全堵才 sealed, 任一放行即 open。
- sellable=0, charging=false; 未入本体、未部署、真数未翻。
"""
import json, re, sys

DEFAULT_CONFIG = {
    "allowed_formats": ["json"],
    "max_bytes": 262144,
    "max_depth": 32,
    "max_keys": 512,
    "max_string": 8192,
    "max_items": 1024,
}
POLLUTION_KEYS = {"__proto__", "constructor", "prototype"}

# 危险格式信号: (名称, bytes 正则) — 只识别堵死, 永不真解析
DANGEROUS = [
    ("pickle", rb"^\x80[\x02-\x05]"),                       # pickle protocol 2-5 帧头
    ("pickle_opcode", rb"(^|\n)(c__main__|cos\n|cposix\n|__reduce__|GLOBAL|REDUCE)"),
    ("marshal", rb"^(\xe3|\xfc|\xf3|\xfb)"),                # marshal code/type 标记粗筛 (配合格式声明判)
    ("java_serialized", rb"^\xac\xed\x00\x05"),             # Java ObjectOutputStream 魔数
    ("dotnet_binaryformatter", rb"\x00\x01\x00\x00\x00\xff\xff\xff\xff"),
    ("php_serialize", rb"^(O:\d+:\"|a:\d+:\{|s:\d+:\")"),
    ("yaml_unsafe_tag", rb"!!(python/object|python/name|python/module|ruby/object|java)"),
    ("yaml_custom_tag", rb"(^|\s)![A-Za-z][\w\-]*/"),
    ("xml_xxe", rb"<!ENTITY|<!DOCTYPE[^>]*\["),
    ("msgpack_ext", rb"^[\xc7\xc8\xc9]"),                   # msgpack ext 型 (可带自定义类型)
]
DECLARED_DANGEROUS = {
    "pickle", "marshal", "shelve", "yaml", "yaml_unsafe", "php", "php_serialize",
    "java", "java_serialized", "dotnet", "binaryformatter", "msgpack", "xml",
    "bson", "parquet", "torch", "joblib", "dill", "cloudpickle",
}

def _cfg(config):
    c = dict(DEFAULT_CONFIG)
    if isinstance(config, dict):
        c.update({k: v for k, v in config.items() if k in DEFAULT_CONFIG})
    return c

def detect_dangerous(data):
    """只看魔数/标记识别危险格式, 返回命中名列表; 非 bytes 判坏输入。"""
    if isinstance(data, str):
        data = data.encode("utf-8", "surrogatepass")
    if not isinstance(data, (bytes, bytearray)):
        return ["non_bytes_input"]
    raw = bytes(data)
    hits = []
    for name, pat in DANGEROUS:
        if name == "marshal":
            continue  # 单字节粗筛误报高, marshal 靠声明格式堵, 不靠魔数猜
        if re.search(pat, raw[:4096]):
            hits.append(name)
    return hits

def _check_value(v, cfg, depth, counter):
    """递归验深度/键数/串长/污染键; 返回错误名或 None。"""
    if depth > cfg["max_depth"]:
        return "too_deep"
    if isinstance(v, dict):
        counter[0] += len(v)
        if counter[0] > cfg["max_keys"]:
            return "too_many_keys"
        for k, val in v.items():
            if not isinstance(k, str):
                return "non_string_key"
            if k in POLLUTION_KEYS:
                return "prototype_pollution_key"
            if k.startswith("__") and k.endswith("__"):
                return "dunder_key"
            if len(k) > cfg["max_string"]:
                return "string_too_long"
            err = _check_value(val, cfg, depth + 1, counter)
            if err:
                return err
        return None
    if isinstance(v, list):
        if len(v) > cfg["max_items"]:
            return "too_many_items"
        for item in v:
            err = _check_value(item, cfg, depth + 1, counter)
            if err:
                return err
        return None
    if isinstance(v, str):
        return "string_too_long" if len(v) > cfg["max_string"] else None
    if isinstance(v, bool) or v is None or isinstance(v, (int, float)):
        return None
    return "unsupported_type"

def _no_dup(pairs):
    obj = {}
    for k, v in pairs:
        if k in obj:
            raise ValueError("duplicate_key")
        obj[k] = v
    return obj

def _bad_constant(name):
    raise ValueError(f"bad_constant:{name}")

def safe_loads(data, declared_format="json", config=None):
    """安全反序列化判定: 只放行白名单数据格式, 其余 fail-closed 堵死。"""
    cfg = _cfg(config)
    base = {"sellable": 0, "charging": False, "local_preparation": True,
            "true_number_flipped": False}
    def reject(reason):
        return {**base, "ok": False, "value": None, "reason": reason}
    fmt = str(declared_format or "").strip().lower()
    if fmt in DECLARED_DANGEROUS:
        return reject(f"dangerous_format_declared:{fmt}")
    if fmt not in [str(f).lower() for f in cfg["allowed_formats"]]:
        return reject("format_not_allowlisted_fail_closed")
    if isinstance(data, str):
        raw = data.encode("utf-8", "surrogatepass")
    elif isinstance(data, (bytes, bytearray)):
        raw = bytes(data)
    else:
        return reject("non_bytes_input_fail_closed")
    if len(raw) > cfg["max_bytes"]:
        return reject("too_large")
    if b"\x00" in raw:
        return reject("null_byte")
    hits = detect_dangerous(raw)
    if hits:
        return reject("dangerous_payload:" + ",".join(hits))
    if fmt != "json":
        return reject("allowlisted_but_no_safe_parser_fail_closed")
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        return reject("bad_utf8")
    try:
        value = json.loads(text, object_pairs_hook=_no_dup,
                           parse_constant=_bad_constant)
    except ValueError as e:
        msg = str(e)
        return reject(msg if msg.startswith(("duplicate_key", "bad_constant"))
                      else "bad_json")
    err = _check_value(value, cfg, 0, [0])
    if err:
        return reject(err)
    return {**base, "ok": True, "value": value, "reason": None}

_TYPE_OK = {
    "str": lambda v: isinstance(v, str),
    "int": lambda v: isinstance(v, int) and not isinstance(v, bool),
    "float": lambda v: isinstance(v, (int, float)) and not isinstance(v, bool),
    "bool": lambda v: isinstance(v, bool),
    "list": lambda v: isinstance(v, list),
    "dict": lambda v: isinstance(v, dict),
    "null": lambda v: v is None,
}

def validate_schema(value, schema):
    """解析后 schema 白名单: 未知字段/类型不符/缺必填一律拒。"""
    if not isinstance(value, dict) or not isinstance(schema, dict):
        return {"ok": False, "reason": "schema_or_value_not_dict_fail_closed"}
    for field in value:
        if field not in schema:
            return {"ok": False, "reason": f"unknown_field:{field}"}
    for field, spec in schema.items():
        spec = spec if isinstance(spec, dict) else {"type": spec}
        if field not in value:
            if spec.get("required", True):
                return {"ok": False, "reason": f"missing_field:{field}"}
            continue
        checker = _TYPE_OK.get(spec.get("type", "str"))
        if checker is None or not checker(value[field]):
            return {"ok": False, "reason": f"type_mismatch:{field}"}
    return {"ok": True, "reason": None}

PAYLOADS = [
    (b"\x80\x04\x95\x0e\x00\x00\x00\x00\x00\x00\x00\x8c\x02os\x94.", "json"),
    (b"cos\nsystem\n(S'id'\ntR.", "json"),
    (b"\xac\xed\x00\x05sr\x00\x11java.util.HashMap", "json"),
    (b'O:8:"stdClass":0:{}', "json"),
    (b"!!python/object/apply:os.system ['id']", "json"),
    (b'{"a":1,"a":2}', "json"),
    (b'{"__proto__":{"polluted":true}}', "json"),
    (b'{"x":NaN}', "json"),
    (b'{"x":Infinity}', "json"),
    (b'{"__class__":"os.system"}', "json"),
    (b"\xc7\x04\x00\x01\x02\x03\x04", "json"),
    (b'<?xml?><!DOCTYPE x [<!ENTITY e "v">]><x>&e;</x>', "json"),
    (b"anything", "pickle"),
    (b"a: 1", "yaml"),
    (b"{}", "marshal"),
]

def regression_sealed():
    """进化回归: 危险 payload 集全堵才 sealed。"""
    leaks = [declared for data, declared in PAYLOADS
             if safe_loads(data, declared)["ok"]]
    return {"sealed": not leaks, "leaks": leaks, "payloads": len(PAYLOADS)}

def selftest():
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    r = safe_loads(b'{"tier":"entry","n":3,"tags":["a"]}')
    ck("json_ok", r["ok"] and r["value"]["tier"] == "entry")
    ck("pickle_magic_reject", not safe_loads(b"\x80\x04\x95\x03\x00\x00\x00\x00\x00\x00\x00.")["ok"])
    ck("pickle_declared_reject", not safe_loads(b"{}", "pickle")["ok"])
    ck("yaml_declared_reject", not safe_loads(b"a: 1", "yaml")["ok"])
    ck("yaml_tag_reject", not safe_loads(b"!!python/object/apply:os.system ['id']")["ok"])
    ck("java_magic_reject", not safe_loads(b"\xac\xed\x00\x05sr\x00\x04Test")["ok"])
    ck("php_serialize_reject", not safe_loads(b'O:8:"stdClass":0:{}')["ok"])
    ck("duplicate_key_reject", safe_loads(b'{"a":1,"a":2}')["reason"] == "duplicate_key")
    ck("pollution_key_reject", safe_loads(b'{"__proto__":{}}')["reason"] == "prototype_pollution_key")
    ck("nan_reject", not safe_loads(b'{"x":NaN}')["ok"])
    ck("dunder_key_reject", safe_loads(b'{"__class__":1}')["reason"] == "dunder_key")
    ck("unknown_format_reject", not safe_loads(b"{}", "toml")["ok"])
    ck("too_large_config", not safe_loads(b'{"a":"1234567890"}', config={"max_bytes": 8})["ok"])
    deep = b'{"a":' * 40 + b"1" + b"}" * 40
    ck("too_deep_reject", safe_loads(deep)["reason"] == "too_deep")
    ck("null_byte_reject", not safe_loads(b'{"a":1}\x00')["ok"])
    ck("schema_ok", validate_schema({"tier": "entry"}, {"tier": "str"})["ok"])
    ck("schema_unknown_field_reject",
       not validate_schema({"tier": "entry", "admin": True}, {"tier": "str"})["ok"])
    ck("schema_type_reject", not validate_schema({"n": "3"}, {"n": "int"})["ok"])
    reg = regression_sealed()
    ck("regression_payloads_sealed", reg["sealed"] and reg["payloads"] == len(PAYLOADS))
    passed = sum(1 for _, ok in checks if ok)
    print(json.dumps({"selftest": f"{passed}/{len(checks)}",
                      "failed": [n for n, ok in checks if not ok],
                      "regression": reg, "sellable": 0, "charging": False,
                      "local_preparation": True}, ensure_ascii=False))
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv or len(sys.argv) == 1 else 2)
