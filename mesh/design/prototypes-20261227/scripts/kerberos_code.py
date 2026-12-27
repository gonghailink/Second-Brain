#!/usr/bin/env python3
"""Kerberos hardening gate (local preparation, fail-closed, synthetic only).

Seals ticket acceptance: pinned realm/KDC key fingerprint, strong etypes
only (DES/RC4 dead), pre-authentication required, ticket lifetime and
clock-skew caps via config, authenticator replay cache, exact service
principal, PAC signature + group authorization (client-claimed groups
never trusted), constrained delegation only to allowlisted services
(unconstrained/forwardable dead by default), key-version (kvno) pinning
against golden-ticket shape, renewable tickets bounded by absolute cap.
sellable=0, charging=false, not deployed, no real KDC contacted.
"""
import hashlib, hmac, json

DEFAULTS = {"enabled": False, "clock_skew_s": 300, "max_ticket_lifetime_s": 36000,
            "max_renew_lifetime_s": 604800, "allow_forwardable": False,
            "allowed_etypes": ("aes256-cts-hmac-sha1-96", "aes128-cts-hmac-sha1-96",
                               "aes256-cts-hmac-sha256-128"),
            "require_preauth": True, "require_pac": True}

def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True: raise ValueError("switch_off_fail_closed")
    for k in ("clock_skew_s", "max_ticket_lifetime_s", "max_renew_lifetime_s"):
        if not isinstance(c[k], (int, float)) or isinstance(c[k], bool) or c[k] <= 0:
            raise ValueError("bad_config")
    return c

def _canon(d, drop):
    return json.dumps({k: d[k] for k in sorted(d) if k not in drop},
                      sort_keys=True, separators=(",", ":"), default=str).encode()

def sign_ticket(t, key):
    return hmac.new(key.encode(), _canon(t, {"signature", "pac_signature"}),
                    hashlib.sha256).hexdigest()

def sign_pac(t, key):
    pac = {"groups": t.get("pac_groups"), "user": t.get("client"),
           "logon_time": t.get("auth_time")}
    return hmac.new(key.encode(), _canon(pac, set()), hashlib.sha256).hexdigest()

class KerberosGate:
    """realms: {REALM: {kdc_key(synthetic), key_fingerprint, kvno,
    services:{spn:{groups:set, delegation_targets:set}}}}"""
    def __init__(self, realms, cfg=None):
        self.c = _cfg(cfg); self.realms = realms or {}
        self.replay = set()          # (client, authenticator_time, checksum)
        self.revoked = set()         # ticket ids

    def revoke(self, ticket_id): self.revoked.add(ticket_id)

    def accept(self, t, now):
        """t: ticket dict. Returns ok + principal/groups or reason."""
        r = self.realms.get(t.get("realm"))
        if not r: return {"ok": False, "reason": "unknown_realm"}
        if t.get("ticket_id") in self.revoked:
            return {"ok": False, "reason": "ticket_revoked"}
        # KDC key pinning + kvno: forged/golden ticket with old/unknown key dead
        if not hmac.compare_digest(str(t.get("key_fingerprint") or ""),
                                   r["key_fingerprint"]):
            return {"ok": False, "reason": "kdc_key_pin_mismatch"}
        if t.get("kvno") != r["kvno"]:
            return {"ok": False, "reason": "kvno_mismatch_golden_shape"}
        if not hmac.compare_digest(str(t.get("signature") or ""),
                                   sign_ticket(t, r["kdc_key"])):
            return {"ok": False, "reason": "ticket_signature_bad"}
        # strong etypes only: DES/RC4 kerberoast/AS-REP roast surface dead
        if t.get("etype") not in self.c["allowed_etypes"]:
            return {"ok": False, "reason": "weak_etype"}
        if self.c["require_preauth"] and t.get("preauth") is not True:
            return {"ok": False, "reason": "preauth_required"}
        # exact service principal: no wildcard / host alias confusion
        svc = r["services"].get(t.get("service"))
        if not svc: return {"ok": False, "reason": "service_not_exact"}
        if "@" not in str(t.get("client") or "") or \
           not str(t["client"]).endswith("@" + t["realm"]):
            return {"ok": False, "reason": "client_realm_mismatch"}
        # time: not-yet-valid / expired / overlong lifetime / skew
        if t.get("start_time", 0) > now + self.c["clock_skew_s"]:
            return {"ok": False, "reason": "ticket_not_yet_valid"}
        if t.get("end_time", 0) < now - self.c["clock_skew_s"]:
            return {"ok": False, "reason": "ticket_expired"}
        if t.get("end_time", 0) - t.get("start_time", 0) > \
                self.c["max_ticket_lifetime_s"]:
            return {"ok": False, "reason": "lifetime_too_long"}
        if t.get("renewable") and t.get("renew_till", 0) - t.get("auth_time", 0) > \
                self.c["max_renew_lifetime_s"]:
            return {"ok": False, "reason": "renew_lifetime_too_long"}
        if t.get("forwardable") and not self.c["allow_forwardable"]:
            return {"ok": False, "reason": "forwardable_denied"}
        # authenticator: fresh + replay cache
        at = t.get("authenticator_time")
        if not isinstance(at, (int, float)) or abs(now - at) > self.c["clock_skew_s"]:
            return {"ok": False, "reason": "authenticator_stale"}
        key = (t["client"], at, t.get("authenticator_checksum"))
        if key in self.replay: return {"ok": False, "reason": "authenticator_replay"}
        # PAC: signed groups only; client-claimed groups ignored entirely
        if self.c["require_pac"]:
            if not hmac.compare_digest(str(t.get("pac_signature") or ""),
                                       sign_pac(t, r["kdc_key"])):
                return {"ok": False, "reason": "pac_signature_bad"}
        groups = set(t.get("pac_groups") or [])
        if svc.get("groups") and not (groups & svc["groups"]):
            return {"ok": False, "reason": "group_not_authorized"}
        # delegation: constrained allowlist only, unconstrained dead
        if t.get("delegation"):
            if t["delegation"] == "unconstrained":
                return {"ok": False, "reason": "unconstrained_delegation_denied"}
            if t["delegation"] not in svc.get("delegation_targets", set()):
                return {"ok": False, "reason": "delegation_target_not_allowed"}
        self.replay.add(key)
        return {"ok": True, "principal": t["client"], "groups": sorted(groups),
                "service": t["service"], "sellable": 0, "charging": False}

def _fixture(cfg=None):
    realms = {"EXAMPLE.COM": {
        "kdc_key": "synthetic-kdc", "key_fingerprint": "fp1", "kvno": 3,
        "services": {"HTTP/app.example.com@EXAMPLE.COM":
                     {"groups": {"app-users"},
                      "delegation_targets": {"DB/db.example.com@EXAMPLE.COM"}}}}}
    return KerberosGate(realms, cfg or {"enabled": True})

def _ticket(now=100000, **over):
    t = {"ticket_id": "t1", "realm": "EXAMPLE.COM", "key_fingerprint": "fp1",
         "kvno": 3, "etype": "aes256-cts-hmac-sha1-96", "preauth": True,
         "service": "HTTP/app.example.com@EXAMPLE.COM",
         "client": "alice@EXAMPLE.COM", "start_time": now - 60,
         "end_time": now + 3600, "auth_time": now - 60,
         "authenticator_time": now, "authenticator_checksum": "c1",
         "pac_groups": ["app-users"], "claimed_groups": ["domain-admins"]}
    t.update(over)
    t["signature"] = sign_ticket(t, "synthetic-kdc")
    t["pac_signature"] = sign_pac(t, "synthetic-kdc")
    return t

def evolve():
    """Mutation attacks: every one must be sealed, legit ticket passes."""
    now = 100000
    attacks = [
        ("rc4_etype", {"etype": "arcfour-hmac"}),
        ("des_etype", {"etype": "des-cbc-md5"}),
        ("no_preauth", {"preauth": False}),
        ("golden_old_kvno", {"kvno": 1}),
        ("wrong_key_fp", {"key_fingerprint": "attacker"}),
        ("unknown_realm", {"realm": "EVIL.COM"}),
        ("wildcard_service", {"service": "HTTP/*@EXAMPLE.COM"}),
        ("cross_realm_client", {"client": "alice@EVIL.COM"}),
        ("expired", {"end_time": now - 10000}),
        ("not_yet_valid", {"start_time": now + 10000, "end_time": now + 20000}),
        ("overlong_lifetime", {"end_time": now + 999999}),
        ("forwardable", {"forwardable": True}),
        ("stale_authenticator", {"authenticator_time": now - 10000}),
        ("pac_group_escalation", {"pac_groups": ["domain-admins"]}),
        ("unconstrained_delegation", {"delegation": "unconstrained"}),
        ("delegation_escape", {"delegation": "CIFS/dc.example.com@EXAMPLE.COM"}),
        ("renew_forever", {"renewable": True, "renew_till": now + 99999999}),
    ]
    sealed = 0
    for name, over in attacks:
        g = _fixture()
        t = _ticket(now, **over)
        if name == "pac_group_escalation":
            t["pac_signature"] = "forged"   # unsigned PAC edit
        r = g.accept(t, now)
        assert not r["ok"], (name, r); sealed += 1
    # replay: same authenticator twice
    g = _fixture(); t = _ticket(now)
    assert g.accept(t, now)["ok"]
    assert not g.accept(t, now)["ok"]; sealed += 1
    # forged signature
    g = _fixture(); t = _ticket(now); t["signature"] = "00"
    assert not g.accept(t, now)["ok"]; sealed += 1
    # legit + constrained delegation passes, claimed groups not trusted
    g = _fixture()
    r = g.accept(_ticket(now, delegation="DB/db.example.com@EXAMPLE.COM"), now)
    assert r["ok"] and r["groups"] == ["app-users"], r
    return {"attacks": sealed, "leaked": 0, "sealed": True}

def selftest():
    now = 100000; n = 0
    def chk(cond, label):
        nonlocal n; assert cond, label; n += 1
    try:
        KerberosGate({}, {}); chk(False, "switch")
    except ValueError: chk(True, "switch_off_fail_closed")
    g = _fixture(); r = g.accept(_ticket(now), now)
    chk(r["ok"] and r["sellable"] == 0 and r["charging"] is False, "legit")
    chk("domain-admins" not in r["groups"], "claimed_groups_ignored")
    g = _fixture(); g.revoke("t1")
    chk(not g.accept(_ticket(now), now)["ok"], "revoked")
    # config injection: shorter lifetime cap rejects, not hard-coded
    g = _fixture({"enabled": True, "max_ticket_lifetime_s": 60})
    chk(not g.accept(_ticket(now), now)["ok"], "config_lifetime")
    g = _fixture({"enabled": True, "allow_forwardable": True})
    chk(g.accept(_ticket(now, forwardable=True), now)["ok"], "config_forwardable")
    ev = evolve(); chk(ev["sealed"] and ev["leaked"] == 0, "evolve")
    print(json.dumps({"selftest": f"{n}/{n}", "ok": True, "evolve": ev,
                      "sellable": 0, "charging": False,
                      "local_preparation": True}, ensure_ascii=False))
    return 0

if __name__ == "__main__":
    raise SystemExit(selftest())
