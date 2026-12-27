#!/usr/bin/env python3
"""FTP file-transfer hardening. Local prep only, not deployed, no network.

Fail-closed: switch must be strictly True. Cleartext FTP and anonymous
login are rejected by default (FTPS/SFTP only unless config explicitly
relaxes, and even then only to allowlisted hosts). Commands are built
from a verb whitelist with CRLF/NUL-free args, remote paths cannot
escape the configured root, PORT/PASV data endpoints must match the
control peer (FTP bounce / internal-port-scan protection), and uploads
are extension- and size-gated.
"""
import ipaddress
import re
from urllib.parse import unquote

ALLOWED_VERBS = {"USER", "PASS", "AUTH", "PBSZ", "PROT", "TYPE", "MODE",
                 "STRU", "PASV", "EPSV", "PWD", "CWD", "CDUP", "LIST",
                 "NLST", "MLSD", "RETR", "STOR", "APPE", "DELE", "RMD",
                 "MKD", "RNFR", "RNTO", "SIZE", "MDTM", "FEAT", "OPTS",
                 "NOOP", "QUIT"}
# SITE EXEC / SITE CHMOD style escapes and proxy verbs never pass.
FORBIDDEN_VERBS = {"SITE", "PROXY", "OPEN", "SMNT", "REIN", "ACCT",
                   "PORT", "EPRT", "LPRT", "LPSV"}
BAD_CHARS = set("\r\n\x00\u2028\u2029\u0085\x0b\x0c")
HOST_RE = re.compile(r"^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$")
EXEC_EXTS = {"exe", "dll", "com", "bat", "cmd", "sh", "ps1", "vbs", "js",
             "jar", "msi", "scr", "php", "phtml", "asp", "aspx", "jsp",
             "cgi", "pl", "py", "rb", "so", "dylib"}


def _enabled(cfg):
    return isinstance(cfg, dict) and cfg.get("enabled") is True


def _has_bad(value):
    if not isinstance(value, str) or value == "":
        return True
    if any(ch in BAD_CHARS or ord(ch) < 0x20 or ord(ch) == 0x7f for ch in value):
        return True
    decoded = value
    for _ in range(3):
        nxt = unquote(decoded)
        if nxt == decoded:
            break
        decoded = nxt
    if decoded != value and any(ch in BAD_CHARS for ch in decoded):
        return True
    return False


def validate_endpoint(host, port, username, config=None):
    cfg = config or {}
    if not _enabled(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if _has_bad(host) or not HOST_RE.match(host) or ".." in host:
        return {"ok": False, "reason": "bad_host"}
    allowed = cfg.get("allowed_hosts")
    if not allowed or host.lower() not in {str(h).lower() for h in allowed}:
        return {"ok": False, "reason": "host_not_allowlisted"}
    if not isinstance(port, int) or isinstance(port, bool) or not (1 <= port <= 65535):
        return {"ok": False, "reason": "bad_port"}
    # Cleartext FTP (21) leaks credentials/data: require FTPS/SFTP ports
    # unless config explicitly allows cleartext to this allowlisted host.
    secure_ports = set(cfg.get("secure_ports", [22, 990]))
    if port not in secure_ports and cfg.get("allow_cleartext") is not True:
        return {"ok": False, "reason": "cleartext_ftp_rejected"}
    if _has_bad(username) or username.lower() in ("anonymous", "ftp", "guest"):
        if cfg.get("allow_anonymous") is not True:
            return {"ok": False, "reason": "anonymous_rejected"}
    if any(c in username for c in " \t@:/\\"):
        return {"ok": False, "reason": "bad_username"}
    return {"ok": True, "host": host.lower(), "port": port, "username": username}


def build_command(verb, arg=None, config=None):
    cfg = config or {}
    if not _enabled(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(verb, str):
        return {"ok": False, "reason": "bad_verb"}
    v = verb.strip().upper()
    if v in FORBIDDEN_VERBS or v not in ALLOWED_VERBS:
        return {"ok": False, "reason": "verb_not_whitelisted"}
    if arg is None:
        return {"ok": True, "command": v}
    if _has_bad(arg) or len(arg) > cfg.get("max_arg_len", 1024):
        return {"ok": False, "reason": "bad_arg"}
    if arg.strip() != arg or "  " in arg:
        return {"ok": False, "reason": "bad_arg"}
    # A second verb smuggled after whitespace in a path-less verb is refused
    # by callers validating paths; here CRLF freedom is the hard gate.
    return {"ok": True, "command": f"{v} {arg}"}


def validate_remote_path(path, config=None):
    cfg = config or {}
    if not _enabled(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if _has_bad(path) or len(path) > cfg.get("max_path_len", 1024):
        return {"ok": False, "reason": "bad_path"}
    decoded = path
    for _ in range(3):
        nxt = unquote(decoded)
        if nxt == decoded:
            break
        decoded = nxt
    if "\\" in decoded or re.match(r"^[A-Za-z]:", decoded):
        return {"ok": False, "reason": "bad_path"}
    root = cfg.get("root", "/")
    if not isinstance(root, str) or not root.startswith("/"):
        return {"ok": False, "reason": "bad_root_config"}
    parts = []
    for seg in decoded.split("/"):
        if seg in ("", "."):
            continue
        if seg == ".." or seg.strip() != seg or seg.endswith((".", " ")):
            return {"ok": False, "reason": "path_traversal"}
        parts.append(seg)
    joined = "/" + "/".join(parts)
    root_norm = "/" + "/".join(s for s in root.split("/") if s not in ("", "."))
    if root_norm != "/" and joined != root_norm and not joined.startswith(root_norm + "/"):
        # Relative paths are resolved under root; absolute ones must stay in.
        if decoded.startswith("/"):
            return {"ok": False, "reason": "outside_root"}
        joined = root_norm + joined
    return {"ok": True, "path": joined}


def validate_data_endpoint(peer_ip, data_ip, data_port, config=None):
    """FTP bounce guard: data endpoint must be the control peer itself."""
    cfg = config or {}
    if not _enabled(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    try:
        peer = ipaddress.ip_address(peer_ip)
        data = ipaddress.ip_address(data_ip)
    except (ValueError, TypeError):
        return {"ok": False, "reason": "bad_ip"}
    if data != peer:
        return {"ok": False, "reason": "bounce_target_mismatch"}
    if cfg.get("allow_private_data") is not True and (
            data.is_private or data.is_loopback or data.is_link_local
            or data.is_multicast or data.is_reserved or data.is_unspecified):
        # Only reachable when peer itself is private: still fail closed
        # unless the deployment explicitly runs on a private network.
        if not cfg.get("peer_is_private_ok"):
            return {"ok": False, "reason": "private_data_endpoint"}
    min_port = cfg.get("min_data_port", 1024)
    if not isinstance(data_port, int) or isinstance(data_port, bool) \
            or not (min_port <= data_port <= 65535):
        return {"ok": False, "reason": "bad_data_port"}
    return {"ok": True, "ip": str(data), "port": data_port}


def parse_pasv_response(text, peer_ip, config=None):
    cfg = config or {}
    if not _enabled(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(text, str) or len(text) > cfg.get("max_reply_len", 512):
        return {"ok": False, "reason": "bad_reply"}
    m = re.search(r"\((\d{1,3}),(\d{1,3}),(\d{1,3}),(\d{1,3}),(\d{1,3}),(\d{1,3})\)", text)
    if not m:
        return {"ok": False, "reason": "bad_pasv_reply"}
    nums = [int(g) for g in m.groups()]
    if any(n > 255 for n in nums):
        return {"ok": False, "reason": "bad_pasv_reply"}
    ip = ".".join(str(n) for n in nums[:4])
    port = nums[4] * 256 + nums[5]
    return validate_data_endpoint(peer_ip, ip, port, config=cfg)


def validate_upload(filename, size, config=None):
    cfg = config or {}
    if not _enabled(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    p = validate_remote_path(filename, config={**cfg, "root": "/"})
    if not p["ok"]:
        return {"ok": False, "reason": "bad_filename"}
    name = p["path"].rsplit("/", 1)[-1]
    if name.startswith(".") or name.endswith((".", " ")):
        return {"ok": False, "reason": "bad_filename"}
    if ":" in name:  # NTFS alternate data stream
        return {"ok": False, "reason": "bad_filename"}
    exts = [e.lower() for e in name.split(".")[1:]]
    if not exts:
        return {"ok": False, "reason": "no_extension"}
    if any(e in EXEC_EXTS for e in exts):
        return {"ok": False, "reason": "executable_extension"}
    allowed = cfg.get("allowed_extensions")
    if not allowed or exts[-1] not in {str(e).lower().lstrip(".") for e in allowed}:
        return {"ok": False, "reason": "extension_not_allowlisted"}
    if not isinstance(size, int) or isinstance(size, bool) or size < 0 \
            or size > cfg.get("max_upload_bytes", 100_000_000):
        return {"ok": False, "reason": "bad_size"}
    return {"ok": True, "filename": name, "size": size}


def evolve(config=None):
    cfg = {"enabled": True, "allowed_hosts": ["files.example.com"],
           "allowed_extensions": ["txt", "pdf", "zip"], "root": "/incoming"}
    leaked = []
    endpoints = [
        ("evil.example.com", 990, "alice"),          # not allowlisted
        ("files.example.com", 21, "alice"),          # cleartext
        ("files.example.com", 990, "anonymous"),     # anonymous
        ("files.example.com\r\nUSER x", 990, "alice"),
        ("files.example.com", 990, "alice bob"),
    ]
    for host, port, user in endpoints:
        if validate_endpoint(host, port, user, config=cfg)["ok"]:
            leaked.append(("endpoint", host, port, user))
    commands = [
        ("SITE", "EXEC id"), ("PORT", "10,0,0,1,0,22"),
        ("RETR", "a.txt\r\nDELE b.txt"), ("RETR", "a.txt%0d%0aDELE b.txt"),
        ("RETR", "a.txt\x00"), ("OPEN", "10.0.0.1"), ("PROXY", "x"),
    ]
    for verb, arg in commands:
        if build_command(verb, arg, config=cfg)["ok"]:
            leaked.append(("command", verb, arg))
    paths = ["../etc/passwd", "/etc/passwd", "/incoming/../secret",
             "%2e%2e/secret", "%252e%252e/secret", "..\\secret",
             "C:/windows/win.ini", "/incoming/ok/../../secret"]
    for path in paths:
        r = validate_remote_path(path, config=cfg)
        if r["ok"] and not r["path"].startswith("/incoming"):
            leaked.append(("path", path, r))
        elif r["ok"] and ".." in r["path"]:
            leaked.append(("path", path, r))
    # Bounce: PASV pointing at internal services must never pass.
    pasv = ["227 Entering Passive Mode (10,0,0,5,0,22)",
            "227 Entering Passive Mode (127,0,0,1,31,144)",
            "227 Entering Passive Mode (169,254,169,254,0,80)",
            "227 Entering Passive Mode (93,184,216,34,0,22)"]  # privileged port
    for text in pasv:
        if parse_pasv_response(text, "93.184.216.34", config=cfg)["ok"]:
            leaked.append(("pasv", text))
    uploads = [("shell.php", 10), ("a.txt.php", 10), ("a.php.txt", 10),
               (".htaccess", 10), ("a.txt ", 10), ("a.txt:hidden", 10),
               ("../a.txt", 10), ("a.exe", 10), ("a.txt", 10 ** 12),
               ("a.unknownext", 10)]
    for name, size in uploads:
        if validate_upload(name, size, config=cfg)["ok"]:
            leaked.append(("upload", name, size))
    total = len(endpoints) + len(commands) + len(paths) + len(pasv) + len(uploads)
    return {"sealed": not leaked, "leaked": leaked, "attacks": total}


def selftest():
    cfg = {"enabled": True, "allowed_hosts": ["files.example.com"],
           "allowed_extensions": ["txt", "pdf"], "root": "/incoming"}
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    ck("switch off", not validate_endpoint("files.example.com", 990, "alice")["ok"])
    ck("switch strict", not validate_endpoint("files.example.com", 990, "alice",
                                              config={**cfg, "enabled": 1})["ok"])
    ck("ftps ok", validate_endpoint("files.example.com", 990, "alice", config=cfg)["ok"])
    ck("sftp ok", validate_endpoint("files.example.com", 22, "alice", config=cfg)["ok"])
    ck("cleartext rejected", not validate_endpoint("files.example.com", 21, "alice", config=cfg)["ok"])
    ck("cleartext config relax", validate_endpoint(
        "files.example.com", 21, "alice", config={**cfg, "allow_cleartext": True})["ok"])
    ck("anonymous rejected", not validate_endpoint("files.example.com", 990, "anonymous", config=cfg)["ok"])
    ck("host allowlist", not validate_endpoint("other.example.com", 990, "alice", config=cfg)["ok"])
    ck("no allowlist fail closed", not validate_endpoint(
        "files.example.com", 990, "alice", config={"enabled": True})["ok"])
    ck("retr ok", build_command("RETR", "report.pdf", config=cfg)["command"] == "RETR report.pdf")
    ck("site exec rejected", not build_command("SITE", "EXEC id", config=cfg)["ok"])
    ck("port verb rejected", not build_command("PORT", "1,2,3,4,5,6", config=cfg)["ok"])
    ck("crlf arg rejected", not build_command("RETR", "a\r\nDELE b", config=cfg)["ok"])
    ck("pct crlf rejected", not build_command("RETR", "a%0d%0aDELE b", config=cfg)["ok"])
    ck("path under root", validate_remote_path("a/b.txt", config=cfg)["path"] == "/incoming/a/b.txt")
    ck("abs path in root", validate_remote_path("/incoming/a.txt", config=cfg)["ok"])
    ck("traversal rejected", not validate_remote_path("../secret", config=cfg)["ok"])
    ck("encoded traversal rejected", not validate_remote_path("%2e%2e/secret", config=cfg)["ok"])
    ck("double encoded rejected", not validate_remote_path("%252e%252e/secret", config=cfg)["ok"])
    ck("outside root rejected", not validate_remote_path("/etc/passwd", config=cfg)["ok"])
    ck("pasv same peer ok", parse_pasv_response(
        "227 Entering Passive Mode (93,184,216,34,19,136)", "93.184.216.34", config=cfg)["port"] == 5000)
    ck("pasv bounce rejected", not parse_pasv_response(
        "227 Entering Passive Mode (10,0,0,5,0,22)", "93.184.216.34", config=cfg)["ok"])
    ck("pasv privileged port rejected", not parse_pasv_response(
        "227 Entering Passive Mode (93,184,216,34,0,22)", "93.184.216.34", config=cfg)["ok"])
    ck("upload ok", validate_upload("report.pdf", 1234, config=cfg)["ok"])
    ck("upload php rejected", not validate_upload("shell.php", 10, config=cfg)["ok"])
    ck("upload double ext rejected", not validate_upload("a.php.txt", 10, config=cfg)["ok"])
    ck("upload size config", not validate_upload(
        "a.txt", 100, config={**cfg, "max_upload_bytes": 10})["ok"])
    ck("upload ads rejected", not validate_upload("a.txt:hidden", 10, config=cfg)["ok"])
    ev = evolve()
    ck("evolve sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS" if ok else "FAIL"), name)
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
