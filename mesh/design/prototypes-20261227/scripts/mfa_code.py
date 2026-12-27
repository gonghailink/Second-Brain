#!/usr/bin/env python3
"""MFA hardening (local preparation, fail-closed, no real credentials).

Seals multi-factor verification: TOTP (RFC 6238) / HOTP with replay
rejection (accepted counter/step never reusable, monotonic), strict
secret/algorithm/digits policy, enrollment must be confirmed before
activation, disabling/changing MFA requires a fresh factor (step-up),
backup/recovery codes stored hashed and single-use, push approval
requires number matching + rate limit (anti fatigue-bombing), weak
factors (SMS/voice/email-link) rejected for sensitive actions, attempt
throttling with lockout, remembered-device tokens hashed/expiring/
scoped and revocable on factor change. Thresholds via config
injection, never hard-coded. sellable=0, charging=false.
"""
import base64, hashlib, hmac, secrets, struct

DEFAULTS = {"enabled": False, "period_s": 30, "digits": 6, "window": 1,
            "min_secret_bytes": 16, "max_attempts": 5, "lockout_s": 900,
            "push_max_per_window": 3, "push_window_s": 600,
            "backup_code_count": 10, "backup_code_len": 10,
            "remember_ttl_s": 2592000, "step_up_max_age_s": 300}
ALGOS = {"SHA256": hashlib.sha256, "SHA512": hashlib.sha512,
         "SHA1": hashlib.sha1}  # MD5 etc. never
WEAK = {"sms", "voice", "email_link", "security_question"}
STRONG = {"totp", "hotp", "webauthn", "push_number_match", "backup_code"}

def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True: raise ValueError("switch_off_fail_closed")
    for k in ("period_s", "digits", "max_attempts", "lockout_s",
              "min_secret_bytes", "backup_code_count", "backup_code_len"):
        if not isinstance(c[k], int) or isinstance(c[k], bool) or c[k] <= 0:
            raise ValueError("bad_config")
    if c["digits"] not in (6, 7, 8): raise ValueError("bad_digits")
    if not isinstance(c["window"], int) or not (0 <= c["window"] <= 2):
        raise ValueError("bad_window")  # wide drift window = guessing room
    return c

def hotp(secret, counter, digits=6, algo="SHA256"):
    if algo not in ALGOS: raise ValueError("algo_rejected")
    mac = hmac.new(secret, struct.pack(">Q", counter), ALGOS[algo]).digest()
    o = mac[-1] & 0x0F
    code = (struct.unpack(">I", mac[o:o + 4])[0] & 0x7FFFFFFF) % (10 ** digits)
    return str(code).zfill(digits)

def _hash(s): return hashlib.sha256(s.encode()).hexdigest()

class MFAGate:
    """users: {uid: {factors:{fid:{type,secret(bytes),algo,confirmed,
    last_counter}}, backup_hashes:set, attempts:int, locked_until,
    pushes:[ts], remember:{hash:{exp,scope}}}}"""
    def __init__(self, cfg=None):
        self.c = _cfg(cfg); self.users = {}

    def _u(self, uid):
        return self.users.setdefault(uid, {"factors": {}, "backup_hashes": set(),
            "attempts": 0, "locked_until": 0, "pushes": [], "remember": {}})

    # --- enrollment: secret shown once, inactive until confirmed ---
    def enroll_totp(self, uid, fid, secret, algo="SHA256"):
        if algo not in ALGOS: return {"ok": False, "reason": "algo_rejected"}
        if not isinstance(secret, (bytes, bytearray)) or \
                len(secret) < self.c["min_secret_bytes"]:
            return {"ok": False, "reason": "secret_too_short"}
        u = self._u(uid)
        if fid in u["factors"]: return {"ok": False, "reason": "factor_exists"}
        u["factors"][fid] = {"type": "totp", "secret": bytes(secret),
                             "algo": algo, "confirmed": False, "last_counter": -1}
        return {"ok": True, "confirmed": False}

    def _check_totp(self, f, code, now):
        """Return matched counter or None. Constant-time compare per step."""
        if not isinstance(code, str) or len(code) != self.c["digits"] \
                or not code.isdigit():
            return None
        step = int(now // self.c["period_s"])
        for d in range(-self.c["window"], self.c["window"] + 1):
            ctr = step + d
            if ctr <= f["last_counter"]: continue  # replay / backwards dead
            if hmac.compare_digest(hotp(f["secret"], ctr, self.c["digits"],
                                        f["algo"]), code):
                return ctr
        return None

    def confirm_enrollment(self, uid, fid, code, now):
        f = self._u(uid)["factors"].get(fid)
        if not f: return {"ok": False, "reason": "unknown_factor"}
        if f["confirmed"]: return {"ok": False, "reason": "already_confirmed"}
        ctr = self._check_totp(f, code, now)
        if ctr is None: return {"ok": False, "reason": "bad_code"}
        f["confirmed"] = True; f["last_counter"] = ctr  # confirm code burned
        return {"ok": True}

    # --- verification with throttling/lockout ---
    def verify_totp(self, uid, fid, code, now):
        u = self._u(uid); f = u["factors"].get(fid)
        if not f or not f["confirmed"]:
            return {"ok": False, "reason": "factor_not_active"}
        if now < u["locked_until"]:
            return {"ok": False, "reason": "locked_out"}
        ctr = self._check_totp(f, code, now)
        if ctr is None:
            u["attempts"] += 1
            if u["attempts"] >= self.c["max_attempts"]:
                u["locked_until"] = now + self.c["lockout_s"]; u["attempts"] = 0
                return {"ok": False, "reason": "locked_out"}
            return {"ok": False, "reason": "bad_code"}
        f["last_counter"] = ctr; u["attempts"] = 0
        return {"ok": True, "factor": "totp", "auth_time": now}

    # --- backup codes: hashed at rest, single-use ---
    def issue_backup_codes(self, uid):
        u = self._u(uid); codes = []
        alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no ambiguous chars
        for _ in range(self.c["backup_code_count"]):
            raw = "".join(secrets.choice(alphabet)
                          for _ in range(self.c["backup_code_len"]))
            code = raw[:5] + "-" + raw[5:]
            u["backup_hashes"].add(_hash(code.replace("-", "")))
            codes.append(code)
        return {"ok": True, "codes": codes}  # shown once, only hashes kept

    def verify_backup(self, uid, code, now):
        u = self._u(uid)
        if now < u["locked_until"]: return {"ok": False, "reason": "locked_out"}
        norm = (code or "").replace("-", "").replace(" ", "").upper()
        h = _hash(norm)
        hit = None
        for stored in u["backup_hashes"]:
            if hmac.compare_digest(stored, h): hit = stored
        if hit is None:
            u["attempts"] += 1
            if u["attempts"] >= self.c["max_attempts"]:
                u["locked_until"] = now + self.c["lockout_s"]; u["attempts"] = 0
            return {"ok": False, "reason": "bad_code"}
        u["backup_hashes"].discard(hit); u["attempts"] = 0  # burned forever
        return {"ok": True, "factor": "backup_code", "auth_time": now,
                "remaining": len(u["backup_hashes"])}

    # --- push: number matching + anti-fatigue rate limit ---
    def push_challenge(self, uid, now):
        u = self._u(uid)
        u["pushes"] = [t for t in u["pushes"]
                       if now - t < self.c["push_window_s"]]
        if len(u["pushes"]) >= self.c["push_max_per_window"]:
            return {"ok": False, "reason": "push_rate_limited_fatigue"}
        u["pushes"].append(now)
        return {"ok": True, "number": secrets.randbelow(90) + 10,
                "type": "push_number_match"}

    def verify_push(self, challenge_number, tapped_number):
        # blind approve (no number) dead: user must match shown number
        if tapped_number is None or challenge_number is None:
            return {"ok": False, "reason": "number_match_required"}
        ok = hmac.compare_digest(str(challenge_number), str(tapped_number))
        return {"ok": ok, "reason": None if ok else "number_mismatch"}

    # --- policy: weak factors, step-up, factor management ---
    def factor_allowed(self, factor_type, sensitive=True):
        if factor_type in WEAK:
            return {"ok": False, "reason": "weak_factor_rejected"} \
                if sensitive else {"ok": True, "weak": True}
        if factor_type in STRONG: return {"ok": True}
        return {"ok": False, "reason": "unknown_factor_type"}

    def step_up_ok(self, auth_time, now):
        return auth_time is not None and \
            now - auth_time <= self.c["step_up_max_age_s"]

    def disable_factor(self, uid, fid, fresh_auth_time, now):
        """Removing MFA needs fresh step-up; kills remember tokens too."""
        if not self.step_up_ok(fresh_auth_time, now):
            return {"ok": False, "reason": "step_up_required"}
        u = self._u(uid)
        if fid not in u["factors"]: return {"ok": False, "reason": "unknown_factor"}
        del u["factors"][fid]; u["remember"] = {}
        return {"ok": True}

    # --- remembered device: hashed, expiring, scoped ---
    def remember_device(self, uid, scope, now):
        tok = secrets.token_urlsafe(32)
        self._u(uid)["remember"][_hash(tok)] = {
            "exp": now + self.c["remember_ttl_s"], "scope": scope}
        return {"ok": True, "token": tok}

    def check_remember(self, uid, token, scope, now):
        rec = self._u(uid)["remember"].get(_hash(token or ""))
        if not rec: return {"ok": False, "reason": "unknown_token"}
        if now > rec["exp"]: return {"ok": False, "reason": "expired"}
        if rec["scope"] != scope: return {"ok": False, "reason": "scope_mismatch"}
        return {"ok": True}

SECRET = bytes(range(32))

def _fixture(cfg=None):
    g = MFAGate(cfg or {"enabled": True})
    g.enroll_totp("u1", "phone", SECRET)
    now = 1_700_000_000
    code = hotp(SECRET, now // 30, 6, "SHA256")
    g.confirm_enrollment("u1", "phone", code, now)
    return g, now

def evolve():
    """Mutation attacks; all sealed, legitimate flow passes."""
    atk = []
    g, now = _fixture()
    good = hotp(SECRET, (now + 30) // 30, 6, "SHA256")
    atk.append(g.verify_totp("u1", "phone", good, now + 30)["ok"])   # legit
    atk.append(not g.verify_totp("u1", "phone", good, now + 30)["ok"])  # replay
    atk.append(not g.verify_totp("u1", "phone", good, now + 60)["ok"])  # old step
    atk.append(not g.verify_totp("u1", "phone", "000000", now + 90)["ok"]
               or good == "000000")
    atk.append(not g.verify_totp("u1", "phone", good + "0", now + 90)["ok"])
    atk.append(not g.verify_totp("u1", "ghost", good, now + 90)["ok"])
    # unconfirmed factor cannot verify
    g2 = MFAGate({"enabled": True}); g2.enroll_totp("u2", "f", SECRET)
    c2 = hotp(SECRET, now // 30, 6, "SHA256")
    atk.append(not g2.verify_totp("u2", "f", c2, now)["ok"])
    atk.append(not g2.enroll_totp("u2", "g", b"short")["ok"])        # weak secret
    atk.append(not g2.enroll_totp("u2", "h", SECRET, "MD5")["ok"])   # weak algo
    # backup code single-use
    codes = g.issue_backup_codes("u1")["codes"]
    atk.append(g.verify_backup("u1", codes[0], now)["ok"])
    atk.append(not g.verify_backup("u1", codes[0], now)["ok"])       # reuse dead
    atk.append(not g.verify_backup("u1", "AAAAA-AAAAA", now)["ok"])
    # push fatigue + blind approve
    atk.append(not g.verify_push(42, None)["ok"])
    atk.append(not g.verify_push(42, 41)["ok"])
    atk.append(g.verify_push(42, 42)["ok"])
    res = [g.push_challenge("u1", now + i)["ok"] for i in range(5)]
    atk.append(res[:3] == [True] * 3 and not any(res[3:]))           # rate cap
    # weak factors + step-up
    atk.append(not g.factor_allowed("sms", sensitive=True)["ok"])
    atk.append(not g.factor_allowed("email_link", sensitive=True)["ok"])
    atk.append(not g.disable_factor("u1", "phone", now - 9999, now)["ok"])
    atk.append(not g.disable_factor("u1", "phone", None, now)["ok"])
    # lockout after max attempts (config-driven)
    g3, _ = _fixture({"enabled": True, "max_attempts": 3})
    for i in range(3):
        g3.verify_totp("u1", "phone", "999999" if good != "999999" else "111111",
                       now + 300 + i)
    later = hotp(SECRET, (now + 330) // 30, 6, "SHA256")
    atk.append(not g3.verify_totp("u1", "phone", later, now + 330)["ok"])
    return {"sealed": all(atk), "leaked": atk.count(False), "attacks": len(atk)}

def selftest():
    c = []; g, now = _fixture()
    nxt = hotp(SECRET, (now + 30) // 30, 6, "SHA256")
    r = g.verify_totp("u1", "phone", nxt, now + 30)
    c.append(r["ok"] and r["auth_time"] == now + 30)
    c.append(not g.verify_totp("u1", "phone", nxt, now + 30)["ok"])  # replay
    # drift window: next-step code accepted early, then burned
    g2, _ = _fixture()
    early = hotp(SECRET, (now + 60) // 30, 6, "SHA256")
    c.append(g2.verify_totp("u1", "phone", early, now + 30)["ok"])
    c.append(not g2.verify_totp("u1", "phone", early, now + 60)["ok"])
    # window=0 config rejects drift
    g3, _ = _fixture({"enabled": True, "window": 0})
    c.append(not g3.verify_totp("u1", "phone", early, now + 30)["ok"])
    try: MFAGate({"enabled": False}); c.append(False)
    except ValueError: c.append(True)                                  # default off
    try: MFAGate({"enabled": True, "window": 9}); c.append(False)
    except ValueError: c.append(True)                                  # wide window dead
    codes = g.issue_backup_codes("u1")["codes"]
    c.append(len(codes) == 10 and all("-" in x for x in codes))
    c.append(g.verify_backup("u1", codes[1].lower(), now)["ok"])       # normalized
    tok = g.remember_device("u1", "login", now)["token"]
    c.append(g.check_remember("u1", tok, "login", now + 10)["ok"])
    c.append(not g.check_remember("u1", tok, "admin", now + 10)["ok"])
    c.append(g.disable_factor("u1", "phone", now, now + 10)["ok"])     # fresh step-up
    c.append(not g.check_remember("u1", tok, "login", now + 20)["ok"]) # revoked
    ev = evolve(); c.append(ev["sealed"] and ev["leaked"] == 0)
    print(f"selftest {sum(c)}/{len(c)} evolve_attacks={ev['attacks']} leaked={ev['leaked']}")
    return all(c)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
