#!/usr/bin/env python3
"""Directory-service (LDAP server/client policy) hardening. Local prep only.

Distinct from ldap_code.py (filter/DN injection escaping): this module is the
directory-service policy layer -- bind & transport, search limits, modify
authorization, password policy, group expansion, and server-config audit.
Fail-closed: switch must be strictly True; every limit/whitelist is config
injected, never hard-coded. sellable=0, charging=false, not deployed.
"""
import hashlib
import hmac
import re

# Attributes a normal actor must never write directly (privilege escalation /
# account-takeover surface). Password changes go through the extended op only.
PRIVILEGED_ATTRS = {
    "userpassword", "unicodepwd", "member", "memberof", "objectclass",
    "entryuuid", "entrydn", "creatorsname", "modifiersname",
    "pwdaccountlockedtime", "pwdchangedtime", "pwdfailuretime",
    "nsaccountlock", "useraccountcontrol", "admincount", "sidhistory",
    "objectsid", "primarygroupid", "samaccountname", "userprincipalname",
    "serviceprincipalname", "msds-allowedtoactonbehalfofotheridentity",
    "ntsecuritydescriptor", "acl", "aci", "ds-privilege-name",
}
OPERATIONAL_ATTRS = {
    "entryuuid", "entrydn", "createtimestamp", "modifytimestamp",
    "creatorsname", "modifiersname", "subschemasubentry", "namingcontexts",
    "supportedcontrol", "supportedextension", "supportedsaslmechanisms",
    "pwdchangedtime", "pwdfailuretime", "pwdaccountlockedtime",
    "lastlogontimestamp", "badpwdcount", "lockouttime",
}
WEAK_SASL = {"plain", "login", "digest-md5", "cram-md5", "anonymous", "external-anon"}
STRONG_SASL = {"gssapi", "gss-spnego", "scram-sha-256", "scram-sha-512",
               "external", "oauthbearer", "xoauth2"}
DANGEROUS_CONTROLS = {"vlv", "virtual-list-view", "server-side-sort-unbounded",
                      "manage-dsa-it", "proxied-auth", "password-policy-relax",
                      "relax-rules", "dont-use-copy", "subentries"}
DN_RE = re.compile(r"^[A-Za-z][A-Za-z0-9-]*=[^,=+<>#;\\\"]+(,[A-Za-z][A-Za-z0-9-]*=[^,=+<>#;\\\"]+)*$")


def _cfg(config):
    return config if isinstance(config, dict) else {}


def _on(config):
    return _cfg(config).get("enabled") is True


def _norm_dn(dn):
    return ",".join(p.strip().lower() for p in dn.split(",")) if isinstance(dn, str) else ""


def _within(dn, suffixes):
    """True iff dn equals or sits under one of the allowed suffixes."""
    nd = _norm_dn(dn)
    if not nd or not DN_RE.match(dn.strip()):
        return False
    for suf in suffixes or []:
        ns = _norm_dn(suf)
        if ns and (nd == ns or nd.endswith("," + ns)):
            return True
    return False


def validate_connection(conn, config=None):
    """Bind/transport gate: LDAPS or StartTLS only, no anonymous, no weak SASL,
    no plaintext password material in the request object."""
    cfg = _cfg(config)
    if not _on(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(conn, dict):
        return {"ok": False, "reason": "bad_conn"}
    if any(k in conn for k in ("password", "bind_password", "credentials", "secret")):
        return {"ok": False, "reason": "password_material_in_request"}
    scheme = str(conn.get("scheme", "")).lower()
    if scheme == "ldap":
        if conn.get("start_tls") is not True:
            return {"ok": False, "reason": "plaintext_ldap_rejected"}
    elif scheme != "ldaps":
        return {"ok": False, "reason": "scheme_not_whitelisted"}
    hosts = cfg.get("allowed_hosts")
    if not hosts:
        return {"ok": False, "reason": "no_host_whitelist_fail_closed"}
    if conn.get("host") not in hosts:
        return {"ok": False, "reason": "host_not_whitelisted"}
    ports = cfg.get("allowed_ports", [636] if scheme == "ldaps" else [389])
    if conn.get("port") not in ports:
        return {"ok": False, "reason": "port_not_whitelisted"}
    if conn.get("tls_verify") is not True:
        return {"ok": False, "reason": "tls_verify_required"}
    min_tls = cfg.get("min_tls", "1.2")
    if str(conn.get("tls_version", "")) < str(min_tls):
        return {"ok": False, "reason": "tls_too_old"}
    if cfg.get("cert_pin") and not hmac.compare_digest(
            str(conn.get("cert_pin", "")), str(cfg["cert_pin"])):
        return {"ok": False, "reason": "cert_pin_mismatch"}
    if conn.get("anonymous") is True or not conn.get("bind_dn"):
        return {"ok": False, "reason": "anonymous_bind_rejected"}
    if not _within(conn["bind_dn"], cfg.get("allowed_suffixes", [])):
        return {"ok": False, "reason": "bind_dn_outside_suffix"}
    mech = str(conn.get("sasl_mechanism", "")).lower()
    if mech:
        if mech in WEAK_SASL or mech not in STRONG_SASL:
            return {"ok": False, "reason": "weak_or_unknown_sasl"}
        allowed_mech = [m.lower() for m in cfg.get("allowed_sasl", [])]
        if allowed_mech and mech not in allowed_mech:
            return {"ok": False, "reason": "sasl_not_configured"}
    elif conn.get("simple_bind") is True:
        pass  # simple bind is only reachable here over TLS, checked above
    else:
        return {"ok": False, "reason": "no_auth_method"}
    if cfg.get("require_channel_binding") and conn.get("channel_binding") is not True:
        return {"ok": False, "reason": "channel_binding_required"}
    return {"ok": True}


def validate_search(req, config=None):
    """Search gate: base inside suffix, scope/size/time caps, no referral
    chasing, no alias deref blow-up, attribute & control whitelists."""
    cfg = _cfg(config)
    if not _on(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(req, dict):
        return {"ok": False, "reason": "bad_req"}
    if not _within(req.get("base_dn", ""), cfg.get("allowed_suffixes", [])):
        return {"ok": False, "reason": "base_outside_suffix"}
    scope = str(req.get("scope", "")).lower()
    if scope not in ("base", "one", "sub"):
        return {"ok": False, "reason": "scope_not_whitelisted"}
    if scope == "sub" and cfg.get("allow_subtree") is not True:
        return {"ok": False, "reason": "subtree_not_enabled"}
    max_size = cfg.get("max_size_limit", 500)
    size = req.get("size_limit")
    if not isinstance(size, int) or isinstance(size, bool) or size <= 0 or size > max_size:
        return {"ok": False, "reason": "size_limit_out_of_range"}
    max_time = cfg.get("max_time_limit", 30)
    tlim = req.get("time_limit")
    if not isinstance(tlim, int) or isinstance(tlim, bool) or tlim <= 0 or tlim > max_time:
        return {"ok": False, "reason": "time_limit_out_of_range"}
    if req.get("chase_referrals") is True:
        return {"ok": False, "reason": "referral_chasing_rejected"}
    deref = str(req.get("deref_aliases", "never")).lower()
    if deref not in ("never", "finding"):
        return {"ok": False, "reason": "alias_deref_rejected"}
    attrs = req.get("attrs")
    if attrs is not None:
        if not isinstance(attrs, (list, tuple)) or not attrs:
            return {"ok": False, "reason": "bad_attrs"}
        lowered = [str(a).lower() for a in attrs]
        if "*" in lowered or "+" in lowered:
            return {"ok": False, "reason": "wildcard_attrs_rejected"}
        allowed = [a.lower() for a in cfg.get("allowed_attrs", [])]
        if allowed and any(a not in allowed for a in lowered):
            return {"ok": False, "reason": "attr_not_whitelisted"}
        if cfg.get("allow_operational_attrs") is not True and \
                any(a in OPERATIONAL_ATTRS for a in lowered):
            return {"ok": False, "reason": "operational_attrs_rejected"}
    for ctl in req.get("controls") or []:
        if not isinstance(ctl, dict):
            return {"ok": False, "reason": "bad_control"}
        name = str(ctl.get("name", "")).lower()
        if name in DANGEROUS_CONTROLS:
            return {"ok": False, "reason": "dangerous_control_rejected"}
        if name == "paged-results":
            page = ctl.get("page_size")
            if not isinstance(page, int) or page <= 0 or page > cfg.get("max_page_size", 500):
                return {"ok": False, "reason": "page_size_out_of_range"}
        elif name == "server-side-sort":
            allowed = [a.lower() for a in cfg.get("allowed_attrs", [])]
            if allowed and str(ctl.get("attr", "")).lower() not in allowed:
                return {"ok": False, "reason": "sort_attr_not_whitelisted"}
        elif name not in ("paged-results", "server-side-sort"):
            return {"ok": False, "reason": "control_not_whitelisted"}
    return {"ok": True, "scope": scope, "size_limit": size}


def validate_modify(req, actor, config=None):
    """Modify gate: privileged attributes never writable by normal actors,
    group membership only by configured admin role, protected entries and
    subtree moves/deletes locked down."""
    cfg = _cfg(config)
    if not _on(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(req, dict) or not isinstance(actor, dict):
        return {"ok": False, "reason": "bad_req"}
    if not _within(req.get("dn", ""), cfg.get("allowed_suffixes", [])):
        return {"ok": False, "reason": "dn_outside_suffix"}
    if _within(req["dn"], cfg.get("protected_suffixes", [])) and \
            actor.get("role") != cfg.get("admin_role", "directory-admin"):
        return {"ok": False, "reason": "protected_entry"}
    op = str(req.get("op", "")).lower()
    if op not in ("add", "modify", "delete", "modrdn"):
        return {"ok": False, "reason": "op_not_whitelisted"}
    if op in ("delete", "modrdn"):
        if actor.get("role") != cfg.get("admin_role", "directory-admin"):
            return {"ok": False, "reason": "delete_move_admin_only"}
        if req.get("confirm") is not True:
            return {"ok": False, "reason": "confirm_required"}
        if op == "modrdn" and not _within(req.get("new_superior", req["dn"]),
                                           cfg.get("allowed_suffixes", [])):
            return {"ok": False, "reason": "move_outside_suffix"}
        return {"ok": True, "op": op}
    changes = req.get("changes")
    if not isinstance(changes, dict) or not changes:
        return {"ok": False, "reason": "bad_changes"}
    is_admin = actor.get("role") == cfg.get("admin_role", "directory-admin")
    self_service = [a.lower() for a in cfg.get("self_service_attrs", [])]
    is_self = _norm_dn(actor.get("dn", "")) == _norm_dn(req["dn"])
    for attr in changes:
        low = str(attr).lower()
        if low in ("member", "uniquemember", "memberuid"):
            if not is_admin:
                return {"ok": False, "reason": "group_membership_admin_only"}
            continue
        if low in PRIVILEGED_ATTRS:
            return {"ok": False, "reason": "privileged_attr_rejected"}
        if is_admin:
            continue
        if is_self and low in self_service:
            continue
        return {"ok": False, "reason": "attr_not_self_service"}
    return {"ok": True, "op": op}


def check_password(password, username, history_hashes=None, config=None):
    """Password policy: length/complexity from config, not the username,
    not in the configured denylist, not reused (hash compare only)."""
    cfg = _cfg(config)
    if not _on(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(password, str) or not password:
        return {"ok": False, "reason": "bad_password"}
    if len(password) < cfg.get("min_length", 14):
        return {"ok": False, "reason": "too_short"}
    if len(password) > cfg.get("max_length", 256):
        return {"ok": False, "reason": "too_long"}
    if username and username.lower() in password.lower():
        return {"ok": False, "reason": "contains_username"}
    classes = sum(bool(re.search(p, password)) for p in
                  (r"[a-z]", r"[A-Z]", r"[0-9]", r"[^A-Za-z0-9]"))
    if classes < cfg.get("min_classes", 3):
        return {"ok": False, "reason": "not_complex_enough"}
    if password.lower() in [d.lower() for d in cfg.get("denylist", [])]:
        return {"ok": False, "reason": "denylisted"}
    digest = hashlib.sha256(password.encode()).hexdigest()
    for old in history_hashes or []:
        if hmac.compare_digest(digest, str(old)):
            return {"ok": False, "reason": "password_reused"}
    return {"ok": True}


def evaluate_bind_attempt(state, success, now, config=None):
    """Lockout state machine. Unknown user and wrong password must produce
    the identical outward shape (no account-enumeration oracle)."""
    cfg = _cfg(config)
    if not _on(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    st = dict(state) if isinstance(state, dict) else {}
    fails = int(st.get("failures", 0))
    locked_until = st.get("locked_until", 0)
    threshold = cfg.get("lockout_threshold", 5)
    duration = cfg.get("lockout_duration", 900)
    if locked_until and now < locked_until:
        return {"ok": False, "reason": "invalid_credentials",
                "state": {"failures": fails, "locked_until": locked_until}}
    if success:
        return {"ok": True, "state": {"failures": 0, "locked_until": 0}}
    fails += 1
    locked_until = now + duration if fails >= threshold else 0
    return {"ok": False, "reason": "invalid_credentials",
            "state": {"failures": fails, "locked_until": locked_until}}


def expand_group(group_dn, members_map, config=None):
    """Nested-group expansion with depth/size caps and cycle detection."""
    cfg = _cfg(config)
    if not _on(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    max_depth = cfg.get("max_group_depth", 5)
    max_members = cfg.get("max_group_members", 1000)
    seen_groups, users, stack = set(), set(), [(group_dn, 0)]
    while stack:
        dn, depth = stack.pop()
        nd = _norm_dn(dn)
        if nd in seen_groups:
            continue
        if depth > max_depth:
            return {"ok": False, "reason": "group_nesting_too_deep"}
        seen_groups.add(nd)
        for member in (members_map or {}).get(dn, []):
            if member in (members_map or {}):
                stack.append((member, depth + 1))
            else:
                users.add(member)
                if len(users) > max_members:
                    return {"ok": False, "reason": "group_too_large"}
    return {"ok": True, "members": sorted(users), "groups_visited": len(seen_groups)}


def audit_server_config(server, config=None):
    """Audit a directory-server config dict; every insecure setting is a
    finding. Absence of a secure setting is a finding, not a pass."""
    cfg = _cfg(config)
    if not _on(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    s = server if isinstance(server, dict) else {}
    findings = []
    if s.get("allow_anonymous_bind") is not False:
        findings.append("anonymous_bind_not_disabled")
    if s.get("allow_unauthenticated_bind") is not False:
        findings.append("unauthenticated_bind_not_disabled")
    if s.get("require_secure_bind") is not True:
        findings.append("secure_bind_not_required")
    if int(s.get("min_ssf", 0) or 0) < cfg.get("min_ssf", 128):
        findings.append("ssf_too_low")
    if s.get("chase_referrals") is not False:
        findings.append("referral_chasing_enabled")
    if int(s.get("size_limit", 0) or 0) <= 0 or \
            int(s.get("size_limit", 0)) > cfg.get("max_size_limit", 500):
        findings.append("size_limit_unbounded_or_too_high")
    if int(s.get("time_limit", 0) or 0) <= 0 or \
            int(s.get("time_limit", 0)) > cfg.get("max_time_limit", 30):
        findings.append("time_limit_unbounded_or_too_high")
    if int(s.get("idle_timeout", 0) or 0) <= 0:
        findings.append("idle_timeout_unset")
    mechs = [str(m).lower() for m in s.get("sasl_mechanisms", [])]
    if any(m in WEAK_SASL for m in mechs):
        findings.append("weak_sasl_enabled")
    if s.get("password_policy_enabled") is not True:
        findings.append("password_policy_disabled")
    if int(s.get("lockout_threshold", 0) or 0) <= 0:
        findings.append("lockout_disabled")
    if s.get("audit_logging") is not True:
        findings.append("audit_logging_disabled")
    return {"ok": not findings, "findings": findings}


def evolve(config=None):
    cfg = {"enabled": True, "allowed_hosts": ["dir.example.com"],
           "allowed_suffixes": ["dc=example,dc=com"],
           "allowed_attrs": ["uid", "cn", "mail"], "allow_subtree": True,
           "self_service_attrs": ["mail", "telephoneNumber"]}
    base_conn = {"scheme": "ldaps", "host": "dir.example.com", "port": 636,
                 "tls_verify": True, "tls_version": "1.3",
                 "bind_dn": "cn=svc,dc=example,dc=com", "simple_bind": True}
    attacks = []
    for mut in ({"scheme": "ldap", "start_tls": False, "port": 389},
                {"anonymous": True, "bind_dn": ""},
                {"tls_verify": False}, {"host": "evil.example.com"},
                {"sasl_mechanism": "PLAIN", "simple_bind": False},
                {"password": "hunter2"},
                {"bind_dn": "cn=admin,dc=evil,dc=com"}):
        attacks.append(("conn", validate_connection({**base_conn, **mut}, cfg)["ok"]))
    base_search = {"base_dn": "ou=people,dc=example,dc=com", "scope": "sub",
                   "size_limit": 100, "time_limit": 10, "attrs": ["uid"]}
    for mut in ({"base_dn": "dc=evil,dc=com"}, {"size_limit": 0},
                {"size_limit": 99999}, {"chase_referrals": True},
                {"deref_aliases": "always"}, {"attrs": ["*"]},
                {"attrs": ["userPassword"]},
                {"controls": [{"name": "proxied-auth"}]},
                {"controls": [{"name": "paged-results", "page_size": 99999}]}):
        attacks.append(("search", validate_search({**base_search, **mut}, cfg)["ok"]))
    user = {"dn": "uid=alice,ou=people,dc=example,dc=com", "role": "user"}
    for changes in ({"userPassword": "x"}, {"memberOf": "cn=admins,dc=example,dc=com"},
                    {"userAccountControl": "512"}, {"cn": "Alice2"}):
        attacks.append(("modify", validate_modify(
            {"dn": user["dn"], "op": "modify", "changes": changes}, user, cfg)["ok"]))
    attacks.append(("group", validate_modify(
        {"dn": "cn=admins,dc=example,dc=com", "op": "modify",
         "changes": {"member": user["dn"]}}, user, cfg)["ok"]))
    attacks.append(("delete", validate_modify(
        {"dn": user["dn"], "op": "delete", "confirm": True}, user, cfg)["ok"]))
    leaked = [a for a in attacks if a[1]]
    return {"sealed": not leaked, "leaked": leaked, "attacks": len(attacks)}


def selftest():
    cfg = {"enabled": True, "allowed_hosts": ["dir.example.com"],
           "allowed_suffixes": ["dc=example,dc=com"],
           "protected_suffixes": ["ou=system,dc=example,dc=com"],
           "allowed_attrs": ["uid", "cn", "mail"], "allow_subtree": True,
           "self_service_attrs": ["mail", "telephoneNumber"],
           "min_length": 14, "denylist": ["Password123456!"]}
    conn = {"scheme": "ldaps", "host": "dir.example.com", "port": 636,
            "tls_verify": True, "tls_version": "1.3",
            "bind_dn": "cn=svc,dc=example,dc=com", "simple_bind": True}
    search = {"base_dn": "ou=people,dc=example,dc=com", "scope": "sub",
              "size_limit": 100, "time_limit": 10, "attrs": ["uid", "mail"]}
    user = {"dn": "uid=alice,ou=people,dc=example,dc=com", "role": "user"}
    admin = {"dn": "cn=admin,dc=example,dc=com", "role": "directory-admin"}
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    ck("switch off", not validate_connection(conn)["ok"])
    ck("ldaps ok", validate_connection(conn, cfg)["ok"])
    ck("starttls ok", validate_connection(
        {**conn, "scheme": "ldap", "port": 389, "start_tls": True}, cfg)["ok"])
    ck("plaintext rejected", not validate_connection(
        {**conn, "scheme": "ldap", "port": 389}, cfg)["ok"])
    ck("anonymous rejected", not validate_connection(
        {**conn, "anonymous": True, "bind_dn": ""}, cfg)["ok"])
    ck("weak sasl rejected", not validate_connection(
        {**conn, "simple_bind": False, "sasl_mechanism": "DIGEST-MD5"}, cfg)["ok"])
    ck("strong sasl ok", validate_connection(
        {**conn, "simple_bind": False, "sasl_mechanism": "GSSAPI"}, cfg)["ok"])
    ck("password material rejected", not validate_connection(
        {**conn, "password": "x"}, cfg)["ok"])
    ck("search ok", validate_search(search, cfg)["ok"])
    ck("search base outside", not validate_search(
        {**search, "base_dn": "dc=evil,dc=com"}, cfg)["ok"])
    ck("search size cap config", not validate_search(
        {**search, "size_limit": 600}, cfg)["ok"] and validate_search(
        {**search, "size_limit": 600}, {**cfg, "max_size_limit": 1000})["ok"])
    ck("search wildcard attrs", not validate_search({**search, "attrs": ["+"]}, cfg)["ok"])
    ck("search operational attrs", not validate_search(
        {**search, "attrs": ["uid", "entryUUID"]},
        {**cfg, "allowed_attrs": ["uid", "entryUUID"]})["ok"])
    ck("self-service ok", validate_modify(
        {"dn": user["dn"], "op": "modify", "changes": {"mail": "a@x.io"}}, user, cfg)["ok"])
    ck("privileged attr rejected even admin", not validate_modify(
        {"dn": user["dn"], "op": "modify", "changes": {"userPassword": "x"}}, admin, cfg)["ok"])
    ck("group member admin only", validate_modify(
        {"dn": "cn=team,dc=example,dc=com", "op": "modify",
         "changes": {"member": user["dn"]}}, admin, cfg)["ok"] and not validate_modify(
        {"dn": "cn=team,dc=example,dc=com", "op": "modify",
         "changes": {"member": user["dn"]}}, user, cfg)["ok"])
    ck("protected entry", not validate_modify(
        {"dn": "cn=root,ou=system,dc=example,dc=com", "op": "modify",
         "changes": {"mail": "a@x.io"}}, user, cfg)["ok"])
    ck("password ok", check_password("Tr0ub4dor&3xtra-long", "alice", config=cfg)["ok"])
    ck("password short/denylist/username/reuse",
       not check_password("short", "alice", config=cfg)["ok"]
       and not check_password("Password123456!", "alice", config=cfg)["ok"]
       and not check_password("aliceWonderland1!", "alice", config=cfg)["ok"]
       and not check_password("Tr0ub4dor&3xtra-long", "alice",
                              [hashlib.sha256(b"Tr0ub4dor&3xtra-long").hexdigest()], cfg)["ok"])
    st, locked = {}, False
    for i in range(5):
        r = evaluate_bind_attempt(st, False, 1000 + i, cfg)
        st = r["state"]
    ck("lockout after threshold", st["locked_until"] > 1004
       and not evaluate_bind_attempt(st, True, 1010, cfg)["ok"]
       and evaluate_bind_attempt(st, True, st["locked_until"] + 1, cfg)["ok"])
    ck("bind failure shape uniform",
       evaluate_bind_attempt({}, False, 0, cfg)["reason"] == "invalid_credentials")
    groups = {"cn=a,dc=example,dc=com": ["cn=b,dc=example,dc=com", "uid=x"],
              "cn=b,dc=example,dc=com": ["cn=a,dc=example,dc=com", "uid=y"]}
    ck("group cycle-safe expand",
       expand_group("cn=a,dc=example,dc=com", groups, cfg)["members"] == ["uid=x", "uid=y"])
    good = {"allow_anonymous_bind": False, "allow_unauthenticated_bind": False,
            "require_secure_bind": True, "min_ssf": 128, "chase_referrals": False,
            "size_limit": 500, "time_limit": 30, "idle_timeout": 300,
            "sasl_mechanisms": ["GSSAPI"], "password_policy_enabled": True,
            "lockout_threshold": 5, "audit_logging": True}
    ck("audit good config", audit_server_config(good, cfg)["ok"])
    ck("audit bad config findings",
       len(audit_server_config({}, cfg)["findings"]) >= 10
       and "weak_sasl_enabled" in audit_server_config(
           {**good, "sasl_mechanisms": ["PLAIN"]}, cfg)["findings"])
    ev = evolve()
    ck("evolve sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS" if ok else "FAIL"), name)
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
