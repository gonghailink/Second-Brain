#!/usr/bin/env python3
"""LDAP injection hardening: escape, whitelist, no raw filters. Local prep only."""
import re

FILTER_ESCAPES = {"\\": r"\5c", "*": r"\2a", "(": r"\28", ")": r"\29", "\x00": r"\00"}
DN_ESCAPES = set(',=+<>#;\\"')
DEFAULT_ATTRS = {"uid", "cn", "sn", "givenName", "mail", "ou", "dc", "objectClass", "memberOf"}
OPERATORS = {"eq": "=", "ge": ">=", "le": "<=", "approx": "~="}
ATTR_RE = re.compile(r"^[A-Za-z][A-Za-z0-9-]*$|^[0-9]+(\.[0-9]+)+$")


def escape_filter_value(value):
    if not isinstance(value, str) or value == "":
        raise ValueError("bad value")
    out = []
    for ch in value:
        if ch in FILTER_ESCAPES:
            out.append(FILTER_ESCAPES[ch])
        elif ord(ch) < 0x20 or ord(ch) == 0x7f:
            out.append("\\%02x" % ord(ch))
        else:
            out.append(ch)
    return "".join(out)


def escape_dn_value(value):
    if not isinstance(value, str) or value == "":
        raise ValueError("bad dn value")
    out = []
    for i, ch in enumerate(value):
        if ch in DN_ESCAPES or ord(ch) < 0x20:
            out.append("\\" + ch if ord(ch) >= 0x20 else "\\%02x" % ord(ch))
        elif i == 0 and ch in " #":
            out.append("\\" + ch)
        elif i == len(value) - 1 and ch == " ":
            out.append("\\ ")
        else:
            out.append(ch)
    return "".join(out)


def build_filter(attr, value, operator="eq", allowed_attrs=None, config=None):
    cfg = config or {}
    if cfg.get("enabled") is not True:
        return {"ok": False, "reason": "switch_off_fail_closed"}
    allowed = set(allowed_attrs) if allowed_attrs is not None else DEFAULT_ATTRS
    if not isinstance(attr, str) or not ATTR_RE.match(attr) or attr not in allowed:
        return {"ok": False, "reason": "attr_not_whitelisted"}
    if operator not in OPERATORS:
        return {"ok": False, "reason": "operator_not_whitelisted"}
    # Wildcard substring search only when explicitly enabled, still escaped segments.
    if value == "*" or (isinstance(value, str) and "*" in value and not cfg.get("allow_substring")):
        # Escaped below, never a live wildcard unless allow_substring.
        pass
    try:
        if cfg.get("allow_substring") and isinstance(value, str) and "*" in value:
            esc = "*".join(escape_filter_value(p) if p else "" for p in value.split("*"))
        else:
            esc = escape_filter_value(value)
    except ValueError:
        return {"ok": False, "reason": "bad_value"}
    return {"ok": True, "filter": f"({attr}{OPERATORS[operator]}{esc})"}


def build_dn(parts, allowed_attrs=None, config=None):
    cfg = config or {}
    if cfg.get("enabled") is not True:
        return {"ok": False, "reason": "switch_off_fail_closed"}
    allowed = set(allowed_attrs) if allowed_attrs is not None else DEFAULT_ATTRS
    if not parts or not isinstance(parts, (list, tuple)):
        return {"ok": False, "reason": "bad_dn"}
    rdns = []
    for attr, value in parts:
        if not isinstance(attr, str) or not ATTR_RE.match(attr) or attr not in allowed:
            return {"ok": False, "reason": "attr_not_whitelisted"}
        try:
            rdns.append(f"{attr}={escape_dn_value(value)}")
        except ValueError:
            return {"ok": False, "reason": "bad_dn_value"}
    return {"ok": True, "dn": ",".join(rdns)}


def reject_raw(raw, config=None):
    """Raw user-supplied LDAP filters/DNs are never accepted."""
    return {"ok": False, "reason": "raw_filter_rejected"}


def evolve(config=None):
    cfg = {"enabled": True}
    attacks = [
        ("uid", "*"), ("uid", "admin)(uid=*"), ("uid", "a\\b"), ("uid", "x\x00y"),
        ("uid|cn", "a"), ("uid)(objectClass=*", "a"), ("password", "a"),
        ("uid", "*)((|"), ("uid", "\nadmin"), ("uid", "a(b)c"),
    ]
    leaked = []
    for attr, val in attacks:
        r = build_filter(attr, val, config=cfg)
        if r["ok"]:
            f = r["filter"]
            # Live wildcard / unescaped parens inside value would be a leak.
            inner = f[len(attr) + 2:-1] if f.startswith("(" + attr + "=") else ""
            if "*" in inner or "(" in inner or ")" in inner or "\x00" in inner:
                leaked.append((attr, val, f))
    dn_attacks = [("cn", "a,dc=evil"), ("cn", "a+uid=admin"), ("cn", 'a"b'), ("cn", " a")]
    for attr, val in dn_attacks:
        r = build_dn([(attr, val), ("dc", "example")], config=cfg)
        if r["ok"] and len(re.findall(r"(?<!\\),", r["dn"])) != 1:
            leaked.append((attr, val, r["dn"]))
    return {"sealed": not leaked, "leaked": leaked, "attacks": len(attacks) + len(dn_attacks)}


def selftest():
    cfg = {"enabled": True}
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    ck("switch off", not build_filter("uid", "alice")["ok"])
    ck("normal", build_filter("uid", "alice", config=cfg)["filter"] == "(uid=alice)")
    ck("wildcard escaped", build_filter("uid", "*", config=cfg)["filter"] == r"(uid=\2a)")
    ck("paren escaped", r"\28" in build_filter("uid", "a(b)", config=cfg)["filter"])
    ck("backslash escaped", r"\5c" in build_filter("uid", "a\\b", config=cfg)["filter"])
    ck("nul escaped", r"\00" in build_filter("uid", "a\x00b", config=cfg)["filter"])
    ck("attr whitelist", not build_filter("userPassword", "x", config=cfg)["ok"])
    ck("attr inject", not build_filter("uid)(uid=*", "x", config=cfg)["ok"])
    ck("operator whitelist", not build_filter("uid", "x", operator="contains", config=cfg)["ok"])
    ck("ge operator", build_filter("uid", "x", operator="ge", config=cfg)["filter"] == "(uid>=x)")
    ck("empty value", not build_filter("uid", "", config=cfg)["ok"])
    ck("substring opt-in", build_filter("cn", "a*b", config={"enabled": True, "allow_substring": True})["filter"] == "(cn=a*b)")
    ck("substring default escaped", build_filter("cn", "a*b", config=cfg)["filter"] == r"(cn=a\2ab)")
    ck("dn normal", build_dn([("cn", "Alice"), ("dc", "example")], config=cfg)["dn"] == "cn=Alice,dc=example")
    ck("dn comma escaped", build_dn([("cn", "a,dc=evil")], config=cfg)["dn"] == r"cn=a\,dc\=evil")
    ck("dn plus escaped", r"\+" in build_dn([("cn", "a+b")], config=cfg)["dn"])
    ck("raw rejected", not reject_raw("(uid=*)")["ok"])
    ev = evolve()
    ck("evolve sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS" if ok else "FAIL"), name)
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
