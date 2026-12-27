#!/usr/bin/env python3
"""SMTP / email header injection hardening. Local prep only, not deployed.

Fail-closed: switch must be strictly True. Header fields never carry CR/LF/NUL
or unicode line separators, percent-encoded CRLF is rejected not decoded into
a header, extra headers are whitelist-only, envelope commands are built from
validated addresses only, and DATA bodies are dot-stuffed.
"""
import re
from urllib.parse import unquote

ADDR_RE = re.compile(
    r"^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*"
    r"@[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)+$"
)
HEADER_NAME_RE = re.compile(r"^[A-Za-z][A-Za-z0-9-]*$")
ALLOWED_EXTRA = {"Reply-To", "X-Campaign", "X-Request-Id", "List-Unsubscribe"}
FORBIDDEN_EXTRA = {"Bcc", "Cc", "From", "To", "Subject", "Content-Type",
                   "MIME-Version", "DKIM-Signature", "Authentication-Results"}
BAD_CHARS = set("\r\n\x00\u2028\u2029\u0085\x0b\x0c")


def _has_bad(value):
    if not isinstance(value, str) or value == "":
        return True
    if any(ch in BAD_CHARS or ord(ch) < 0x20 or ord(ch) == 0x7f for ch in value):
        return True
    # Percent-encoded CRLF/NUL must not survive a downstream decode.
    decoded = unquote(value)
    if decoded != value and any(ch in BAD_CHARS for ch in decoded):
        return True
    return False


def validate_address(addr, config=None):
    cfg = config or {}
    if cfg.get("enabled") is not True:
        return {"ok": False, "reason": "switch_off_fail_closed"}
    max_len = cfg.get("max_address_len", 254)
    if _has_bad(addr) or len(addr) > max_len:
        return {"ok": False, "reason": "bad_address"}
    # One address per field: no lists, angle brackets, comments or spaces.
    if any(c in addr for c in " \t,;<>\"()[]\\"):
        return {"ok": False, "reason": "bad_address"}
    if addr.count("@") != 1 or not ADDR_RE.match(addr):
        return {"ok": False, "reason": "bad_address"}
    local, domain = addr.split("@")
    if len(local) > cfg.get("max_local_len", 64) or ".." in addr:
        return {"ok": False, "reason": "bad_address"}
    if domain.startswith("-") or domain.endswith("-") or "." not in domain:
        return {"ok": False, "reason": "bad_address"}
    return {"ok": True, "address": addr.lower()}


def format_mailbox(addr, display_name=None, config=None):
    v = validate_address(addr, config=config)
    if not v["ok"]:
        return v
    if display_name is None:
        return {"ok": True, "mailbox": f"<{v['address']}>"}
    if _has_bad(display_name) or len(display_name) > (config or {}).get("max_name_len", 78):
        return {"ok": False, "reason": "bad_display_name"}
    # Quote and escape; a name can never break out into a new header/address.
    esc = display_name.replace("\\", "\\\\").replace('"', '\\"')
    return {"ok": True, "mailbox": f'"{esc}" <{v["address"]}>'}


def validate_subject(subject, config=None):
    cfg = config or {}
    if cfg.get("enabled") is not True:
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if _has_bad(subject) or len(subject) > cfg.get("max_subject_len", 200):
        return {"ok": False, "reason": "bad_subject"}
    # Encoded-word smuggling of a second header is rejected outright.
    if "=?" in subject:
        return {"ok": False, "reason": "encoded_word_rejected"}
    return {"ok": True, "subject": subject.strip()}


def build_headers(sender, recipients, subject, extra=None, config=None):
    cfg = config or {}
    if cfg.get("enabled") is not True:
        return {"ok": False, "reason": "switch_off_fail_closed"}
    max_rcpt = cfg.get("max_recipients", 50)
    if not isinstance(recipients, (list, tuple)) or not recipients or len(recipients) > max_rcpt:
        return {"ok": False, "reason": "bad_recipients"}
    frm = format_mailbox(sender, config=cfg)
    if not frm["ok"]:
        return {"ok": False, "reason": "bad_sender"}
    tos = []
    for r in recipients:
        m = format_mailbox(r, config=cfg)
        if not m["ok"]:
            return {"ok": False, "reason": "bad_recipient"}
        tos.append(m["mailbox"])
    subj = validate_subject(subject, config=cfg)
    if not subj["ok"]:
        return subj
    headers = [("From", frm["mailbox"]), ("To", ", ".join(tos)),
               ("Subject", subj["subject"])]
    for name, value in (extra or {}).items():
        if not isinstance(name, str) or not HEADER_NAME_RE.match(name):
            return {"ok": False, "reason": "bad_header_name"}
        canon = "-".join(p.capitalize() for p in name.split("-"))
        if canon in FORBIDDEN_EXTRA or canon not in ALLOWED_EXTRA:
            return {"ok": False, "reason": "header_not_whitelisted"}
        if canon == "Reply-To":
            m = format_mailbox(value, config=cfg)
            if not m["ok"]:
                return {"ok": False, "reason": "bad_reply_to"}
            value = m["mailbox"]
        elif _has_bad(value):
            return {"ok": False, "reason": "bad_header_value"}
        headers.append((canon, value))
    raw = "\r\n".join(f"{k}: {v}" for k, v in headers)
    return {"ok": True, "headers": headers, "raw": raw}


def envelope_commands(sender, recipients, config=None):
    """SMTP MAIL FROM / RCPT TO built only from validated addresses."""
    cfg = config or {}
    if cfg.get("enabled") is not True:
        return {"ok": False, "reason": "switch_off_fail_closed"}
    s = validate_address(sender, config=cfg)
    if not s["ok"]:
        return {"ok": False, "reason": "bad_sender"}
    cmds = [f"MAIL FROM:<{s['address']}>"]
    for r in recipients or []:
        v = validate_address(r, config=cfg)
        if not v["ok"]:
            return {"ok": False, "reason": "bad_recipient"}
        cmds.append(f"RCPT TO:<{v['address']}>")
    if len(cmds) == 1:
        return {"ok": False, "reason": "bad_recipients"}
    return {"ok": True, "commands": cmds}


def dot_stuff(body, config=None):
    """Normalize to CRLF and dot-stuff so body cannot end DATA early."""
    cfg = config or {}
    if cfg.get("enabled") is not True:
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(body, str) or "\x00" in body:
        return {"ok": False, "reason": "bad_body"}
    if len(body) > cfg.get("max_body_len", 1_000_000):
        return {"ok": False, "reason": "body_too_large"}
    lines = body.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    stuffed = ["." + ln if ln.startswith(".") else ln for ln in lines]
    return {"ok": True, "data": "\r\n".join(stuffed) + "\r\n.\r\n"}


def evolve(config=None):
    cfg = {"enabled": True}
    attacks = [
        ("a@example.com\r\nBcc: evil@example.com", ["b@example.com"], "hi", None),
        ("a@example.com", ["b@example.com\nCc: evil@example.com"], "hi", None),
        ("a@example.com", ["b@example.com"], "hi\r\nBcc: evil@example.com", None),
        ("a@example.com", ["b@example.com"], "hi%0d%0aBcc: evil@example.com", None),
        ("a@example.com", ["b@example.com"], "hi\u2028Bcc: evil@example.com", None),
        ("a@example.com", ["b@example.com"], "=?utf-8?b?aGk=?=", None),
        ("a@example.com", ["b@example.com, evil@example.com"], "hi", None),
        ("a@example.com", ["<b@example.com>"], "hi", None),
        ("a@example.com\x00", ["b@example.com"], "hi", None),
        ("a@example.com", ["b@example.com"], "hi", {"Bcc": "evil@example.com"}),
        ("a@example.com", ["b@example.com"], "hi", {"X-Campaign": "x\r\nBcc: e@example.com"}),
        ("a@example.com", ["b@example.com"], "hi", {"Reply-To": "e@example.com\r\nBcc: x@example.com"}),
        ("a@example.com", ["b@@example.com"], "hi", None),
        ("a@example.com", ["b@example"], "hi", None),
    ]
    leaked = []
    for sender, rcpts, subj, extra in attacks:
        r = build_headers(sender, rcpts, subj, extra=extra, config=cfg)
        if r["ok"]:
            raw = r["raw"]
            if "\nBcc:" in raw or "\nCc:" in raw or raw.count("\r\n") != len(r["headers"]) - 1:
                leaked.append((sender, rcpts, subj, raw))
            else:
                leaked.append((sender, rcpts, subj, "accepted_attack"))
    env = envelope_commands("a@example.com\r\nDATA", ["b@example.com"], config=cfg)
    if env["ok"]:
        leaked.append(("envelope", env))
    body = dot_stuff("hello\r\n.\r\nMAIL FROM:<evil@example.com>", config=cfg)
    if not body["ok"] or "\r\n.\r\nMAIL" in body["data"][:-3]:
        leaked.append(("dot_stuff", body))
    return {"sealed": not leaked, "leaked": leaked, "attacks": len(attacks) + 2}


def selftest():
    cfg = {"enabled": True}
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    ck("switch off", not validate_address("a@example.com")["ok"])
    ck("switch strict", not validate_address("a@example.com", config={"enabled": 1})["ok"])
    ck("normal addr", validate_address("Alice@Example.COM", config=cfg)["address"] == "alice@example.com")
    ck("crlf addr", not validate_address("a@example.com\r\nBcc: e@example.com", config=cfg)["ok"])
    ck("pct crlf addr", not validate_address("a%0d%0a@example.com", config=cfg)["ok"])
    ck("list addr", not validate_address("a@example.com, e@example.com", config=cfg)["ok"])
    ck("angle addr", not validate_address("<a@example.com>", config=cfg)["ok"])
    ck("no dot domain", not validate_address("a@example", config=cfg)["ok"])
    ck("double dot", not validate_address("a..b@example.com", config=cfg)["ok"])
    ck("config max len", not validate_address("longname@example.com", config={"enabled": True, "max_address_len": 10})["ok"])
    ck("display quoted", format_mailbox("a@example.com", 'Al "x" \\', config=cfg)["mailbox"] == '"Al \\"x\\" \\\\" <a@example.com>')
    ck("display crlf", not format_mailbox("a@example.com", "Al\r\nBcc: e@example.com", config=cfg)["ok"])
    h = build_headers("a@example.com", ["b@example.com", "c@example.com"], "Hello", config=cfg)
    ck("headers ok", h["ok"] and h["raw"].count("\r\n") == 2)
    ck("subject crlf", not build_headers("a@example.com", ["b@example.com"], "hi\nBcc: e@example.com", config=cfg)["ok"])
    ck("bcc extra rejected", not build_headers("a@example.com", ["b@example.com"], "hi", extra={"Bcc": "e@example.com"}, config=cfg)["ok"])
    ck("unknown extra rejected", not build_headers("a@example.com", ["b@example.com"], "hi", extra={"X-Evil": "1"}, config=cfg)["ok"])
    ck("whitelist extra ok", build_headers("a@example.com", ["b@example.com"], "hi", extra={"X-Request-Id": "abc-1"}, config=cfg)["ok"])
    ck("reply-to validated", not build_headers("a@example.com", ["b@example.com"], "hi", extra={"Reply-To": "not-an-addr"}, config=cfg)["ok"])
    ck("too many rcpt config", not build_headers("a@example.com", ["b@example.com", "c@example.com"], "hi", config={"enabled": True, "max_recipients": 1})["ok"])
    env = envelope_commands("a@example.com", ["b@example.com"], config=cfg)
    ck("envelope ok", env["ok"] and env["commands"] == ["MAIL FROM:<a@example.com>", "RCPT TO:<b@example.com>"])
    ck("envelope inject", not envelope_commands("a@example.com> \r\nDATA", ["b@example.com"], config=cfg)["ok"])
    d = dot_stuff("line\n.\n..dots", config=cfg)
    ck("dot stuffed", d["ok"] and "\r\n..\r\n...dots\r\n.\r\n" in d["data"])
    ck("body nul", not dot_stuff("a\x00b", config=cfg)["ok"])
    ev = evolve()
    ck("evolve sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS" if ok else "FAIL"), name)
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
