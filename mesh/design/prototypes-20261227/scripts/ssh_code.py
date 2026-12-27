#!/usr/bin/env python3
"""SSH hardening. Local prep only, not deployed, no network, no credentials.

Fail-closed: switch must be strictly True. Password / keyboard-interactive /
hostbased / empty-password auth are rejected; pubkey only with strong key
types and a pinned host-key fingerprint (StrictHostKeyChecking). Root login,
agent/X11/TCP forwarding, tunnels and gateway ports are off unless config
explicitly allowlists a destination. Weak ciphers/MACs/kex/host-key
algorithms are denied. Client argv is built as a list (never a shell string)
and option injection (leading '-', ProxyCommand, CRLF) is rejected.
"""
import base64
import re

USER_RE = re.compile(r"^[a-z_][a-z0-9_-]{0,31}$")
HOST_RE = re.compile(r"^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$")
FP_RE = re.compile(r"^SHA256:[A-Za-z0-9+/]{43}=?$")
BAD_CHARS = set("\r\n\x00\u2028\u2029\u0085\x0b\x0c")
STRONG_KEY_TYPES = {"ssh-ed25519", "sk-ssh-ed25519@openssh.com",
                    "ecdsa-sha2-nistp256", "ecdsa-sha2-nistp384",
                    "ecdsa-sha2-nistp521", "sk-ecdsa-sha2-nistp256@openssh.com",
                    "rsa-sha2-256", "rsa-sha2-512", "ssh-rsa"}
WEAK_ALGOS = {"arcfour", "arcfour128", "arcfour256", "3des-cbc", "des-cbc",
              "blowfish-cbc", "cast128-cbc", "aes128-cbc", "aes192-cbc",
              "aes256-cbc", "hmac-md5", "hmac-md5-96", "hmac-sha1",
              "hmac-sha1-96", "hmac-ripemd160", "diffie-hellman-group1-sha1",
              "diffie-hellman-group14-sha1", "diffie-hellman-group-exchange-sha1",
              "ssh-dss", "ssh-rsa"}  # ssh-rsa = SHA1 signature, weak as algo
# sshd directives that must hold these exact values.
REQUIRED = {
    "permitrootlogin": {"no"},
    "passwordauthentication": {"no"},
    "pubkeyauthentication": {"yes"},
    "permitemptypasswords": {"no"},
    "challengeresponseauthentication": {"no"},
    "kbdinteractiveauthentication": {"no"},
    "hostbasedauthentication": {"no"},
    "ignorerhosts": {"yes"},
    "x11forwarding": {"no"},
    "allowagentforwarding": {"no"},
    "allowtcpforwarding": {"no"},
    "gatewayports": {"no"},
    "permittunnel": {"no"},
    "permituserenvironment": {"no"},
    "strictmodes": {"yes"},
    "protocol": {"2"},
}
FORBIDDEN_CLIENT_OPTIONS = {"proxycommand", "localcommand", "permitlocalcommand",
                            "forwardagent", "forwardx11", "forwardx11trusted",
                            "dynamicforward", "localforward", "remoteforward",
                            "stricthostkeychecking", "userknownhostsfile",
                            "globalknownhostsfile", "passwordauthentication",
                            "kbdinteractiveauthentication", "identitiesonly"}


def _enabled(cfg):
    return isinstance(cfg, dict) and cfg.get("enabled") is True


def _bad(value):
    return (not isinstance(value, str) or value == ""
            or any(ch in BAD_CHARS or ord(ch) < 0x20 or ord(ch) == 0x7f
                   for ch in value))


def _cap(cfg, key, default):
    v = cfg.get(key, default)
    return v if isinstance(v, int) and not isinstance(v, bool) and v > 0 else None


def audit_sshd_config(cfg, directives):
    """directives: dict name->value (case-insensitive). Returns findings list;
    empty list means the config passes. Missing required directive = finding
    (defaults are not trusted)."""
    if not _enabled(cfg):
        return ["disabled"]
    if not isinstance(directives, dict):
        return ["bad_directives"]
    norm = {}
    for k, v in directives.items():
        if _bad(k) or _bad(str(v)):
            return ["bad_directive_value"]
        norm[k.strip().lower()] = str(v).strip().lower()
    findings = []
    for name, allowed in REQUIRED.items():
        if norm.get(name) not in allowed:
            findings.append(f"{name}={norm.get(name, 'missing')}")
    cap = _cap(cfg, "max_auth_tries_cap", 3)
    if cap is None:
        return ["bad_config"]
    tries = norm.get("maxauthtries", "")
    if not tries.isdigit() or not (1 <= int(tries) <= cap):
        findings.append(f"maxauthtries={tries or 'missing'}")
    grace_cap = _cap(cfg, "login_grace_cap_s", 60)
    grace = norm.get("logingracetime", "")
    if grace_cap is None or not grace.isdigit() or not (1 <= int(grace) <= grace_cap):
        findings.append(f"logingracetime={grace or 'missing'}")
    for field in ("ciphers", "macs", "kexalgorithms", "hostkeyalgorithms",
                  "pubkeyacceptedalgorithms"):
        raw = norm.get(field)
        if raw is None:
            continue
        for algo in raw.split(","):
            algo = algo.strip().lstrip("+-^")
            if algo in WEAK_ALGOS or "*" in algo:
                findings.append(f"weak_{field}:{algo}")
    if "allowusers" not in norm and "allowgroups" not in norm:
        findings.append("no_allowlist_users")
    return findings


def _valid_fingerprint(fp):
    if not isinstance(fp, str) or not FP_RE.match(fp):
        return False
    try:
        raw = base64.b64decode(fp[7:] + "=" * (-len(fp[7:]) % 4), validate=True)
    except Exception:
        return False
    return len(raw) == 32


def validate_connection(cfg, req):
    """req keys: host, user, port, auth, key_type, key_bits (rsa),
    hostkey_fingerprint, pinned_fingerprint, forwarding (list of
    'host:port'), agent, x11. Returns (ok, reason)."""
    if not _enabled(cfg):
        return False, "disabled"
    if not isinstance(req, dict):
        return False, "bad_request"
    host, user = req.get("host"), req.get("user")
    if _bad(host) or host.startswith("-") or not HOST_RE.match(host):
        return False, "bad_host"
    allow_hosts = cfg.get("allow_hosts")
    if not isinstance(allow_hosts, (list, tuple)) or host not in allow_hosts:
        return False, "host_not_allowlisted"
    if _bad(user) or user.startswith("-") or not USER_RE.match(user) or user == "root":
        return False, "bad_user"
    port = req.get("port", 22)
    if not isinstance(port, int) or isinstance(port, bool) or not (1 <= port <= 65535):
        return False, "bad_port"
    if req.get("auth") != "pubkey":
        return False, "auth_not_pubkey"
    if "password" in req:
        return False, "password_present"
    key_type = req.get("key_type")
    if key_type not in STRONG_KEY_TYPES:
        return False, "weak_key_type"
    if key_type in ("ssh-rsa", "rsa-sha2-256", "rsa-sha2-512"):
        min_bits = _cap(cfg, "rsa_min_bits", 3072)
        bits = req.get("key_bits")
        if min_bits is None or not isinstance(bits, int) or bits < min_bits:
            return False, "rsa_too_small"
    fp, pinned = req.get("hostkey_fingerprint"), req.get("pinned_fingerprint")
    if not _valid_fingerprint(fp) or not _valid_fingerprint(pinned):
        return False, "bad_fingerprint"
    if fp != pinned:
        return False, "hostkey_mismatch"
    if req.get("agent") or req.get("x11"):
        return False, "agent_or_x11_forwarding"
    forwarding = req.get("forwarding") or []
    if not isinstance(forwarding, (list, tuple)):
        return False, "bad_forwarding"
    allow_fwd = cfg.get("allow_forwarding") or []
    for dest in forwarding:
        if _bad(dest) or dest not in allow_fwd:
            return False, "forwarding_not_allowlisted"
    options = req.get("options") or {}
    if not isinstance(options, dict):
        return False, "bad_options"
    for k, v in options.items():
        if _bad(k) or _bad(str(v)) or k.strip().lower() in FORBIDDEN_CLIENT_OPTIONS:
            return False, f"forbidden_option:{k}"
    return True, "ok"


def build_argv(cfg, req):
    """Safe ssh argv (list, no shell). Returns None if request is rejected."""
    ok, _ = validate_connection(cfg, req)
    if not ok:
        return None
    argv = ["ssh",
            "-o", "StrictHostKeyChecking=yes",
            "-o", "BatchMode=yes",
            "-o", "IdentitiesOnly=yes",
            "-o", "ForwardAgent=no",
            "-o", "ForwardX11=no",
            "-o", "ClearAllForwardings=yes",
            "-o", "PasswordAuthentication=no",
            "-o", "KbdInteractiveAuthentication=no",
            "-p", str(req.get("port", 22)),
            "--", f"{req['user']}@{req['host']}"]
    return argv


def evolve(cfg=None):
    """Mutation attacks; all must be blocked. Returns sealed/leaked summary."""
    import copy
    fp = "SHA256:" + base64.b64encode(bytes(range(32))).decode().rstrip("=")
    base_cfg = {"enabled": True, "allow_hosts": ["bastion.example.com"]}
    base_req = {"host": "bastion.example.com", "user": "deploy", "port": 22,
                "auth": "pubkey", "key_type": "ssh-ed25519",
                "hostkey_fingerprint": fp, "pinned_fingerprint": fp}
    good_directives = {k: next(iter(v)) for k, v in REQUIRED.items()}
    good_directives.update({"maxauthtries": "3", "logingracetime": "30",
                            "allowusers": "deploy",
                            "ciphers": "chacha20-poly1305@openssh.com,aes256-gcm@openssh.com"})
    attacks = []

    def req_attack(name, mutate):
        r = copy.deepcopy(base_req)
        mutate(r)
        attacks.append((name, validate_connection(base_cfg, r)[0]))

    req_attack("password_auth", lambda r: r.update(auth="password"))
    req_attack("password_present", lambda r: r.update(password="x"))
    req_attack("root_user", lambda r: r.update(user="root"))
    req_attack("option_injection_host", lambda r: r.update(host="-oProxyCommand=id"))
    req_attack("crlf_user", lambda r: r.update(user="deploy\r\nProxyCommand id"))
    req_attack("unlisted_host", lambda r: r.update(host="evil.example.com"))
    req_attack("subdomain_impersonation", lambda r: r.update(host="bastion.example.com.evil.com"))
    req_attack("weak_dss_key", lambda r: r.update(key_type="ssh-dss"))
    req_attack("small_rsa", lambda r: r.update(key_type="ssh-rsa", key_bits=1024))
    req_attack("hostkey_mitm", lambda r: r.update(
        hostkey_fingerprint="SHA256:" + base64.b64encode(bytes(range(32, 64))).decode().rstrip("=")))
    req_attack("missing_pin", lambda r: r.update(pinned_fingerprint=""))
    req_attack("agent_forward", lambda r: r.update(agent=True))
    req_attack("x11_forward", lambda r: r.update(x11=True))
    req_attack("tcp_forward_internal", lambda r: r.update(forwarding=["169.254.169.254:80"]))
    req_attack("proxycommand_option", lambda r: r.update(options={"ProxyCommand": "id"}))
    req_attack("disable_hostkey_check", lambda r: r.update(options={"StrictHostKeyChecking": "no"}))
    req_attack("bad_port", lambda r: r.update(port=0))
    for name, mutate in [
            ("root_login_yes", {"permitrootlogin": "yes"}),
            ("password_auth_yes", {"passwordauthentication": "yes"}),
            ("empty_passwords", {"permitemptypasswords": "yes"}),
            ("agent_forwarding_yes", {"allowagentforwarding": "yes"}),
            ("tcp_forwarding_yes", {"allowtcpforwarding": "yes"}),
            ("weak_cipher", {"ciphers": "aes256-cbc,arcfour"}),
            ("weak_mac_sha1", {"macs": "hmac-sha1"}),
            ("weak_kex_sha1", {"kexalgorithms": "diffie-hellman-group14-sha1"}),
            ("wildcard_algo", {"ciphers": "*"}),
            ("too_many_tries", {"maxauthtries": "99"}),
            ("missing_directive", {"x11forwarding": None})]:
        d = dict(good_directives)
        for k, v in mutate.items():
            if v is None:
                d.pop(k, None)
            else:
                d[k] = v
        attacks.append((name, audit_sshd_config(base_cfg, d) == []))
    leaked = [name for name, passed in attacks if passed]
    benign_ok = (validate_connection(base_cfg, base_req)[0]
                 and audit_sshd_config(base_cfg, good_directives) == []
                 and build_argv(base_cfg, base_req) is not None)
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked and benign_ok, "benign_ok": benign_ok}


def _selftest():
    import copy
    fp = "SHA256:" + base64.b64encode(bytes(range(32))).decode().rstrip("=")
    cfg = {"enabled": True, "allow_hosts": ["bastion.example.com"]}
    req = {"host": "bastion.example.com", "user": "deploy", "auth": "pubkey",
           "key_type": "ssh-ed25519", "hostkey_fingerprint": fp,
           "pinned_fingerprint": fp}
    directives = {k: next(iter(v)) for k, v in REQUIRED.items()}
    directives.update({"maxauthtries": "3", "logingracetime": "30",
                       "allowgroups": "ops"})
    checks = []

    def check(name, cond):
        checks.append((name, bool(cond)))

    check("benign_connection_ok", validate_connection(cfg, req) == (True, "ok"))
    check("disabled_fail_closed", not validate_connection({"enabled": 1}, req)[0])
    check("argv_safe", build_argv(cfg, req)[-2:] == ["--", "deploy@bastion.example.com"]
          and "StrictHostKeyChecking=yes" in build_argv(cfg, req))
    check("argv_rejected_none", build_argv(cfg, {**req, "auth": "password"}) is None)
    check("good_config_no_findings", audit_sshd_config(cfg, directives) == [])
    check("missing_directive_finding",
          any("x11forwarding" in f for f in audit_sshd_config(
              cfg, {k: v for k, v in directives.items() if k != "x11forwarding"})))
    check("weak_algo_finding", audit_sshd_config(
        cfg, {**directives, "macs": "hmac-md5"}) != [])
    check("config_cap_override", audit_sshd_config(
        {**cfg, "max_auth_tries_cap": 6}, {**directives, "maxauthtries": "5"}) == []
        and audit_sshd_config(cfg, {**directives, "maxauthtries": "5"}) != [])
    check("rsa_strong_ok", validate_connection(
        cfg, {**req, "key_type": "rsa-sha2-512", "key_bits": 4096})[0])
    check("rsa_small_blocked", not validate_connection(
        cfg, {**req, "key_type": "rsa-sha2-512", "key_bits": 2048})[0])
    check("allowlisted_forwarding_ok", validate_connection(
        {**cfg, "allow_forwarding": ["db.internal:5432"]},
        {**req, "forwarding": ["db.internal:5432"]})[0])
    check("fingerprint_format", _valid_fingerprint(fp)
          and not _valid_fingerprint("SHA256:not-base64!!"))
    ev = evolve()
    check("evolve_sealed", ev["sealed"] and ev["leaked"] == [] and ev["benign_ok"])
    check("evolve_attack_count", ev["attacks"] >= 25)
    failed = [n for n, ok in checks if not ok]
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"{len(checks) - len(failed)}/{len(checks)} evolve_attacks={ev['attacks']} "
          f"leaked={len(ev['leaked'])} sealed={ev['sealed']} "
          "sellable=0 charging=false local_preparation=true")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(_selftest())
