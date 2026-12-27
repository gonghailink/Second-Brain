#!/usr/bin/env python3
"""Log-injection defence: structured single-line logs, escaped fields.

Local preparation only. Untrusted text never creates a new log record,
never emits terminal escapes, and sensitive fields are redacted.
"""
import json
import re
import unicodedata

LEVELS = {"DEBUG", "INFO", "WARN", "ERROR"}
EVENT_RE = re.compile(r"^[a-z0-9][a-z0-9_.-]{0,63}$")
KEY_RE = re.compile(r"^[A-Za-z][A-Za-z0-9_.-]{0,63}$")
SENSITIVE_KEY = re.compile(r"(pass(word)?|token|secret|authorization|cookie|api[_-]?key|credential)", re.I)
ANSI_RE = re.compile(r"\x1b(?:\[[0-9;?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\-_])")
BEARER_RE = re.compile(r"(?i)\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]+")
DEFAULT_CONFIG = {"max_field_len": 512, "max_fields": 32, "enabled": True}


def _cfg(config):
    cfg = dict(DEFAULT_CONFIG)
    if config is not None:
        if not isinstance(config, dict):
            raise ValueError("bad_config")
        cfg.update(config)
    if cfg.get("enabled") is not True:
        raise ValueError("disabled_fail_closed")
    for k in ("max_field_len", "max_fields"):
        if not isinstance(cfg[k], int) or isinstance(cfg[k], bool) or cfg[k] <= 0:
            raise ValueError("bad_config")
    return cfg


def sanitize_field(value, config=None):
    """Escape anything that could forge a line or drive a terminal."""
    cfg = _cfg(config)
    if value is None or isinstance(value, bool) or isinstance(value, (int, float)):
        return value
    if not isinstance(value, str):
        raise ValueError("non_scalar_field")
    s = ANSI_RE.sub("[ANSI]", value)
    out = []
    for ch in s:
        o = ord(ch)
        if ch == "\r":
            out.append("\\r")
        elif ch == "\n":
            out.append("\\n")
        elif ch == "\t":
            out.append("\\t")
        elif ch in ("\u2028", "\u2029", "\x85", "\x0b", "\x0c"):
            out.append(f"\\u{o:04x}")
        elif o < 0x20 or o == 0x7f or unicodedata.category(ch) == "Cc":
            out.append(f"\\x{o:02x}")
        elif unicodedata.category(ch) in ("Cf",) and ch not in ("\u200c", "\u200d"):
            # bidi overrides / zero-width tricks cannot disguise a record
            out.append(f"\\u{o:04x}")
        else:
            out.append(ch)
    s = "".join(out)
    s = BEARER_RE.sub(r"\1 [REDACTED]", s)
    if len(s) > cfg["max_field_len"]:
        s = s[: cfg["max_field_len"]] + "...[truncated]"
    return s


def format_log(level, event, fields=None, config=None):
    cfg = _cfg(config)
    if not isinstance(level, str) or level.upper() not in LEVELS:
        raise ValueError("bad_level")
    if not isinstance(event, str) or not EVENT_RE.match(event):
        raise ValueError("bad_event")
    fields = {} if fields is None else fields
    if not isinstance(fields, dict) or len(fields) > cfg["max_fields"]:
        raise ValueError("bad_fields")
    clean = {}
    for k, v in fields.items():
        if not isinstance(k, str) or not KEY_RE.match(k):
            raise ValueError("bad_field_key")
        clean[k] = "[REDACTED]" if SENSITIVE_KEY.search(k) else sanitize_field(v, cfg)
    record = {"level": level.upper(), "event": event, "fields": clean}
    line = json.dumps(record, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    # Defence in depth: the emitted record must be exactly one physical line.
    assert "\n" not in line and "\r" not in line and "\x1b" not in line
    assert not any(ord(c) < 0x20 for c in line)
    return line


def is_single_safe_line(line):
    return (
        isinstance(line, str)
        and "\n" not in line and "\r" not in line and "\x1b" not in line
        and "\u2028" not in line and "\u2029" not in line
        and not any(ord(c) < 0x20 or ord(c) == 0x7f for c in line)
    )


def evolve(config=None):
    """Mutation attacks: forged lines, ANSI, separators, secret smuggling."""
    attacks = [
        "ok\n2026-12-27 ERROR fake_admin_login",
        "ok\r\nINFO forged",
        "ok\rINFO forged",
        "ok\u2028ERROR forged",
        "ok\u2029ERROR forged",
        "ok\x85ERROR forged",
        "ok\x0bERROR forged",
        "ok\x0cERROR forged",
        "\x1b[31mRED\x1b[0m",
        "\x1b]8;;https://evil.example\x07click\x1b]8;;\x07",
        "user\x00admin",
        "a\u202eevil",
        "Bearer abcDEF123._-xyz",
        "x" * 5000,
    ]
    leaked = 0
    for a in attacks:
        line = format_log("INFO", "user.action", {"msg": a}, config)
        rec = json.loads(line)
        if not is_single_safe_line(line) or rec["level"] != "INFO" or rec["event"] != "user.action":
            leaked += 1
        if "abcDEF123" in line:
            leaked += 1
    # Structural attacks must be rejected, not sanitized into acceptance.
    for level, event, fields in [
        ("INFO\nERROR", "ok", {}),
        ("INFO", "ok\nerror", {}),
        ("INFO", "ok", {"bad\nkey": "v"}),
        ("INFO", "ok", {"nested": {"x": 1}}),
        ("TRACE", "ok", {}),
    ]:
        try:
            format_log(level, event, fields, config)
            leaked += 1
        except ValueError:
            pass
    return {"sealed": leaked == 0, "leaked": leaked, "attacks": len(attacks) + 5}


def selftest():
    checks = []
    def ok(name, cond):
        checks.append((name, bool(cond)))

    line = format_log("info", "user.login", {"user": "alice", "count": 3})
    ok("structured_single_line", is_single_safe_line(line) and json.loads(line)["level"] == "INFO")
    ok("newline_escaped", "\\n" in format_log("INFO", "e", {"m": "a\nb"}) and is_single_safe_line(format_log("INFO", "e", {"m": "a\nb"})))
    ok("crlf_forgery_blocked", json.loads(format_log("INFO", "e", {"m": "x\r\nERROR fake"}))["level"] == "INFO")
    ok("unicode_separators_escaped", all(is_single_safe_line(format_log("INFO", "e", {"m": f"a{c}b"})) for c in "\u2028\u2029\x85\x0b\x0c"))
    ok("ansi_stripped", "\x1b" not in format_log("INFO", "e", {"m": "\x1b[31mred\x1b[0m"}))
    ok("osc_link_stripped", "evil.example" not in format_log("INFO", "e", {"m": "\x1b]8;;https://evil.example\x07x\x1b]8;;\x07"}))
    ok("control_escaped", "\\x00" in format_log("INFO", "e", {"m": "a\x00b"}))
    ok("bidi_escaped", "\\u202e" in format_log("INFO", "e", {"m": "a\u202eb"}))
    ok("sensitive_key_redacted", "hunter2" not in format_log("INFO", "e", {"password": "hunter2", "api_key": "k123"}))
    ok("bearer_value_redacted", "abc123" not in format_log("INFO", "e", {"m": "Bearer abc123"}))
    ok("truncation_config", len(json.loads(format_log("INFO", "e", {"m": "x" * 100}, {"max_field_len": 10}))["fields"]["m"]) < 30)
    ok("bad_level_rejected", _raises(lambda: format_log("INFO\nERROR", "e")))
    ok("bad_event_rejected", _raises(lambda: format_log("INFO", "bad event")))
    ok("bad_key_rejected", _raises(lambda: format_log("INFO", "e", {"a b": 1})))
    ok("nested_rejected", _raises(lambda: format_log("INFO", "e", {"a": [1]})))
    ok("disabled_fail_closed", _raises(lambda: format_log("INFO", "e", {}, {"enabled": False})))
    ok("too_many_fields_rejected", _raises(lambda: format_log("INFO", "e", {f"k{i}": i for i in range(3)}, {"max_fields": 2})))
    ev = evolve()
    ok("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(f"{'PASS' if c else 'FAIL'} {name}")
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


def _raises(fn):
    try:
        fn()
        return False
    except ValueError:
        return True


if __name__ == "__main__":
    raise SystemExit(selftest())
