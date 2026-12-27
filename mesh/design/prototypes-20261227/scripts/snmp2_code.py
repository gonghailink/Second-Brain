#!/usr/bin/env python3
"""SNMPv3 wire-level USM/VACM hardening (local preparation, fail-closed).

Distinct from snmp_code.py (admission policy): this seals the wire itself.
Real RFC3414 password->Ku->localized key derivation, RFC7860 SHA-2 HMAC
auth verification (truncated lengths pinned), RFC3826 AES-CFB128 priv
decryption (pure-python AES, FIPS-197 vector tested; 192/256 key
extension), strict BER (definite minimal lengths, no trailing bytes),
msgFlags auth+priv mandatory, engineID pinned, engineBoots/Time replay
window + monotonic state, discovery answered report-only and rate
capped, contextEngineID/contextName allowlists, VACM included/excluded
view subtrees with mask bits (longest match, excluded wins ties),
sensitive USM/VACM subtrees dead by default, SET dead by default,
GETBULK/varbind/OID caps. Thresholds via config, switch strict True.
No network, no real credentials. sellable=0, charging=false.
"""
import hashlib, hmac, struct

AUTH = {"SHA224": ("sha224", 16), "SHA256": ("sha256", 24),
        "SHA384": ("sha384", 32), "SHA512": ("sha512", 48)}  # RFC7860
PRIV = {"AES128": 16, "AES192": 24, "AES256": 32}
PDU = {0xA0: "GET", 0xA1: "GETNEXT", 0xA2: "RESPONSE", 0xA3: "SET",
       0xA5: "GETBULK", 0xA6: "INFORM", 0xA7: "TRAP"}
SENSITIVE = ((1, 3, 6, 1, 6, 3, 15), (1, 3, 6, 1, 6, 3, 16),
             (1, 3, 6, 1, 2, 1, 11))  # usm / vacm / snmp group
DEFAULTS = {"enabled": False, "engine_id": b"", "users": {},
            "contexts": (b"",), "views": {}, "allow_set": False,
            "write_users": (), "allow_sensitive": False,
            "time_window_s": 150, "max_packet_bytes": 8192,
            "max_varbinds": 32, "max_repetitions": 50,
            "max_non_repeaters": 10, "max_oid_arcs": 32,
            "min_password_len": 12, "discovery_cap": 10,
            "seen_cap": 4096, "require_reportable": True}


def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True:
        raise ValueError("switch_off_fail_closed")
    eid = c["engine_id"]
    if not isinstance(eid, (bytes, bytearray)) or not 5 <= len(eid) <= 32:
        raise ValueError("bad_config_engine_id")
    if not c["users"]:
        raise ValueError("bad_config_no_users")
    for name, u in c["users"].items():
        if u.get("auth") not in AUTH or u.get("priv") not in PRIV:
            raise ValueError("bad_config_weak_proto:" + str(name))
        if len(u.get("auth_key", b"")) < hashlib.new(AUTH[u["auth"]][0]).digest_size:
            raise ValueError("bad_config_auth_key_short:" + str(name))
        if len(u.get("priv_key", b"")) < PRIV[u["priv"]]:
            raise ValueError("bad_config_priv_key_short:" + str(name))
    return c


# ---- RFC3414 key derivation ----
def derive_ku(password, auth):
    if auth not in AUTH:
        raise ValueError("weak_auth")
    h = hashlib.new(AUTH[auth][0])
    buf = (password * (1048576 // len(password) + 1))[:1048576]
    h.update(buf)
    return h.digest()


def localize(ku, engine_id, auth):
    h = hashlib.new(AUTH[auth][0]); h.update(ku + engine_id + ku)
    return h.digest()


def extend_priv_key(kul, auth, need):
    """RFC3826 Blumenthal extension for AES-192/256."""
    out = kul
    while len(out) < need:
        h = hashlib.new(AUTH[auth][0]); h.update(out); out += h.digest()
    return out[:need]


# ---- pure-python AES (encrypt block; CFB uses it both ways) ----
def _gf_mul(a, b):
    p = 0
    for _ in range(8):
        if b & 1: p ^= a
        hi = a & 0x80; a = (a << 1) & 0xFF
        if hi: a ^= 0x1B
        b >>= 1
    return p


def _sbox():
    box = []
    for x in range(256):
        inv = 0
        if x:
            # x^254 = inverse
            r, base, e = 1, x, 254
            while e:
                if e & 1: r = _gf_mul(r, base)
                base = _gf_mul(base, base); e >>= 1
            inv = r
        s = inv
        for rot in (1, 2, 3, 4):
            s ^= ((inv << rot) | (inv >> (8 - rot))) & 0xFF
        box.append((s ^ 0x63) & 0xFF)
    return box


_S = _sbox()
_RCON = [1, 2, 4, 8, 16, 32, 64, 128, 27, 54, 108, 216, 171, 77]


def aes_encrypt_block(key, block):
    nk = len(key) // 4; nr = nk + 6
    w = [list(key[i:i + 4]) for i in range(0, len(key), 4)]
    for i in range(nk, 4 * (nr + 1)):
        t = list(w[i - 1])
        if i % nk == 0:
            t = [_S[t[1]] ^ _RCON[i // nk - 1], _S[t[2]], _S[t[3]], _S[t[0]]]
        elif nk > 6 and i % nk == 4:
            t = [_S[b] for b in t]
        w.append([w[i - nk][j] ^ t[j] for j in range(4)])
    st = [[block[r + 4 * c] for c in range(4)] for r in range(4)]

    def add_rk(rnd):
        for c in range(4):
            for r in range(4):
                st[r][c] ^= w[4 * rnd + c][r]
    add_rk(0)
    for rnd in range(1, nr + 1):
        for r in range(4):
            st[r] = [_S[b] for b in st[r]]
            st[r] = st[r][r:] + st[r][:r]
        if rnd < nr:
            for c in range(4):
                a = [st[r][c] for r in range(4)]
                st[0][c] = _gf_mul(a[0], 2) ^ _gf_mul(a[1], 3) ^ a[2] ^ a[3]
                st[1][c] = a[0] ^ _gf_mul(a[1], 2) ^ _gf_mul(a[2], 3) ^ a[3]
                st[2][c] = a[0] ^ a[1] ^ _gf_mul(a[2], 2) ^ _gf_mul(a[3], 3)
                st[3][c] = _gf_mul(a[0], 3) ^ a[1] ^ a[2] ^ _gf_mul(a[3], 2)
        add_rk(rnd)
    return bytes(st[r][c] for c in range(4) for r in range(4))


def aes_cfb(key, iv, data):
    out, prev = bytearray(), iv
    for i in range(0, len(data), 16):
        ks = aes_encrypt_block(key, prev)
        chunk = data[i:i + 16]
        enc = bytes(a ^ b for a, b in zip(chunk, ks))
        out += enc
        prev = enc if len(enc) == 16 else prev  # CFB128 full-block feedback
    return bytes(out)


def aes_cfb_decrypt(key, iv, data):
    out, prev = bytearray(), iv
    for i in range(0, len(data), 16):
        ks = aes_encrypt_block(key, prev)
        chunk = data[i:i + 16]
        out += bytes(a ^ b for a, b in zip(chunk, ks))
        if len(chunk) == 16:
            prev = chunk
    return bytes(out)


# ---- strict BER ----
class BerError(ValueError):
    pass


def ber_read(buf, pos):
    if pos >= len(buf):
        raise BerError("truncated")
    tag = buf[pos]; pos += 1
    if tag & 0x1F == 0x1F:
        raise BerError("multi_byte_tag")
    if pos >= len(buf):
        raise BerError("truncated_len")
    lb = buf[pos]; pos += 1
    if lb == 0x80:
        raise BerError("indefinite_length")
    if lb & 0x80:
        n = lb & 0x7F
        if n == 0 or n > 4 or pos + n > len(buf):
            raise BerError("bad_length")
        if buf[pos] == 0:
            raise BerError("nonminimal_length")
        length = int.from_bytes(buf[pos:pos + n], "big"); pos += n
        if length < 128:
            raise BerError("nonminimal_length")
    else:
        length = lb
    if pos + length > len(buf):
        raise BerError("overrun")
    return tag, buf[pos:pos + length], pos, pos + length


def ber_int(val):
    if not val or len(val) > 5:
        raise BerError("bad_int")
    return int.from_bytes(val, "big", signed=True)


def ber_oid(val, max_arcs):
    if not val:
        raise BerError("empty_oid")
    arcs = [val[0] // 40, val[0] % 40]
    if arcs[0] > 2 or (arcs[0] < 2 and arcs[1] > 39):
        raise BerError("bad_oid_head")
    cur, open_arc = 0, False
    for b in val[1:]:
        cur = (cur << 7) | (b & 0x7F); open_arc = bool(b & 0x80)
        if cur > 0xFFFFFFFF:
            raise BerError("oid_arc_overflow")
        if not open_arc:
            arcs.append(cur); cur = 0
    if open_arc:
        raise BerError("oid_truncated_arc")
    if len(arcs) > max_arcs:
        raise BerError("oid_too_long")
    return tuple(arcs)


def _seq(buf, want=0x30):
    tag, val, _, end = ber_read(buf, 0)
    if tag != want or end != len(buf):
        raise BerError("not_sequence_or_trailing")
    items, pos = [], 0
    while pos < len(val):
        t, v, vs, ve = ber_read(val, pos)
        items.append((t, v, vs, ve)); pos = ve
    return items, val


def _view_allows(entries, oid):
    best_len, verdict = -1, None
    for prefix, mask, kind in entries:
        if len(prefix) > len(oid):
            continue
        ok = True
        for i, arc in enumerate(prefix):
            if mask is not None:
                byte = mask[i // 8] if i // 8 < len(mask) else 0
                if not (byte >> (7 - i % 8)) & 1:
                    continue  # wildcard arc
            if oid[i] != arc:
                ok = False; break
        if ok and (len(prefix) > best_len or
                   (len(prefix) == best_len and kind == "excluded")):
            best_len, verdict = len(prefix), kind
    return verdict == "included"


class Gate:
    def __init__(self, cfg):
        self.c = _cfg(cfg)
        self.seen = set(); self.last = None; self.discovery = 0

    def _deny(self, why):
        return {"ok": False, "reason": why, "sellable": 0, "charging": False}

    def check(self, msg, now_engine_time=None):
        c = self.c
        try:
            if not isinstance(msg, (bytes, bytearray)):
                return self._deny("not_bytes")
            msg = bytes(msg)
            if len(msg) > c["max_packet_bytes"] or len(msg) < 20:
                return self._deny("packet_size")
            top, _ = _seq(msg)
            if len(top) != 4:
                return self._deny("message_shape")
            (vt, vv, _, _), (gt, gv, _, _), (st, sv, _, _), scoped = top
            if vt != 0x02 or ber_int(vv) != 3:
                return self._deny("not_v3")  # v1/v2c community dead
            if gt != 0x30 or st != 0x04:
                return self._deny("message_shape")
            gitems, _ = _seq(bytes([0x30, len(gv)]) + gv if len(gv) < 128
                             else _wrap(gv))
            if len(gitems) != 4:
                return self._deny("global_shape")
            msg_id = ber_int(gitems[0][1])
            max_size = ber_int(gitems[1][1])
            flags = gitems[2][1]
            model = ber_int(gitems[3][1])
            if gitems[0][0] != 0x02 or not 0 <= msg_id <= 0x7FFFFFFF:
                return self._deny("bad_msg_id")
            if not 484 <= max_size <= c["max_packet_bytes"]:
                return self._deny("bad_msg_max_size")
            if gitems[2][0] != 0x04 or len(flags) != 1:
                return self._deny("bad_flags")
            if model != 3:
                return self._deny("not_usm_model")
            flag = flags[0]
            if flag & ~0x07:
                return self._deny("reserved_flag_bits")
            sec_items, _ = _seq(sv)
            if len(sec_items) != 6 or any(t != 0x04 and i not in (1, 2)
                                          for i, (t, *_r) in enumerate(sec_items)):
                return self._deny("usm_shape")
            eid, boots_b, time_b, user_b, auth_p, priv_p = [v for _t, v, *_ in sec_items]
            if sec_items[1][0] != 0x02 or sec_items[2][0] != 0x02:
                return self._deny("usm_shape")
            boots, etime = ber_int(boots_b), ber_int(time_b)
            # discovery: report-only, capped, never data
            if not eid and not user_b:
                self.discovery += 1
                if self.discovery > c["discovery_cap"]:
                    return self._deny("discovery_rate_cap")
                return {"ok": False, "reason": "discovery_report_only",
                        "report": True, "sellable": 0, "charging": False}
            if eid != bytes(c["engine_id"]):
                return self._deny("engine_id_mismatch")  # generic, no oracle
            user = user_b.decode("utf-8", "strict")
            u = c["users"].get(user)
            if u is None:
                return self._deny("unknown_user")
            if not (flag & 0x01) or not (flag & 0x02):
                return self._deny("authpriv_required")
            if c["require_reportable"] and not (flag & 0x04):
                return self._deny("reportable_required")
            if not 1 <= boots < 0x7FFFFFFF:
                return self._deny("boots_exhausted_rekey")
            if not 0 <= etime <= 0x7FFFFFFF:
                return self._deny("bad_engine_time")
            if now_engine_time is not None and \
                    abs(now_engine_time - etime) > c["time_window_s"]:
                return self._deny("replay_window")
            if self.last is not None:
                lb, lt = self.last
                if boots < lb or (boots == lb and etime < lt - c["time_window_s"]):
                    return self._deny("boots_time_regression")
            key = (user, msg_id)
            if key in self.seen:
                return self._deny("msg_id_replay")
            # auth: zero authParams in place, HMAC, constant-time compare
            trunc = AUTH[u["auth"]][1]
            if len(auth_p) != trunc:
                return self._deny("auth_params_length")
            zeroed = _zero_auth(msg, auth_p)
            mac = hmac.new(u["auth_key"][:hashlib.new(AUTH[u["auth"]][0]).digest_size],
                           zeroed, AUTH[u["auth"]][0]).digest()[:trunc]
            if not hmac.compare_digest(mac, auth_p):
                return self._deny("auth_mismatch")
            if len(priv_p) != 8:
                return self._deny("priv_params_salt_length")
            if scoped[0] != 0x04:
                return self._deny("plaintext_scoped_pdu")
            iv = struct.pack(">II", boots, etime) + priv_p
            pkey = extend_priv_key(u["priv_key"], u["auth"], PRIV[u["priv"]])
            plain = aes_cfb_decrypt(pkey, iv, scoped[1])
            sp_items, _ = _seq(plain)
            if len(sp_items) != 3:
                return self._deny("scoped_shape")
            ctx_eid, ctx_name, pdu = sp_items
            if ctx_eid[0] != 0x04 or ctx_eid[1] != bytes(c["engine_id"]):
                return self._deny("context_engine_mismatch")
            if ctx_name[0] != 0x04 or ctx_name[1] not in c["contexts"]:
                return self._deny("context_not_allowed")
            kind = PDU.get(pdu[0])
            if kind is None or kind in ("RESPONSE", "TRAP"):
                return self._deny("pdu_not_request")
            pdu_body = pdu[1]
            pitems, _ = _seq(_wrap(pdu_body, pdu[0]), want=pdu[0])
            if len(pitems) != 4:
                return self._deny("pdu_shape")
            req_id = ber_int(pitems[0][1])
            f2, f3 = ber_int(pitems[1][1]), ber_int(pitems[2][1])
            if kind == "GETBULK":
                if not 0 <= f2 <= c["max_non_repeaters"] or \
                        not 0 <= f3 <= c["max_repetitions"]:
                    return self._deny("getbulk_amplification_cap")
            elif f2 != 0 or f3 != 0:
                return self._deny("request_error_fields_nonzero")
            if pitems[3][0] != 0x30:
                return self._deny("varbind_shape")
            vb_items, _ = _seq(_wrap(pitems[3][1]))
            if not 1 <= len(vb_items) <= c["max_varbinds"]:
                return self._deny("varbind_cap")
            if kind == "SET" and not (c["allow_set"] is True
                                      and user in c["write_users"]):
                return self._deny("set_dead_by_default")
            entries = c["views"].get(user, ())
            oids = []
            for t, v, _vs, _ve in vb_items:
                if t != 0x30:
                    return self._deny("varbind_shape")
                pair, _ = _seq(_wrap(v))
                if len(pair) != 2 or pair[0][0] != 0x06:
                    return self._deny("varbind_shape")
                oid = ber_oid(pair[0][1], c["max_oid_arcs"])
                if not c["allow_sensitive"] and any(
                        oid[:len(s)] == s for s in SENSITIVE):
                    return self._deny("sensitive_subtree_dead")
                if not _view_allows(entries, oid):
                    return self._deny("outside_vacm_view")
                if kind != "SET" and pair[1][0] != 0x05:
                    return self._deny("read_value_must_be_null")
                oids.append(oid)
            if len(self.seen) >= c["seen_cap"]:
                self.seen.clear()
            self.seen.add(key)
            self.last = (boots, etime)
            return {"ok": True, "user": user, "pdu": kind, "request_id": req_id,
                    "oids": oids, "sellable": 0, "charging": False,
                    "true_number_flipped": False}
        except (BerError, ValueError, UnicodeDecodeError, IndexError,
                struct.error) as e:
            return self._deny("malformed:" + str(e)[:60])


def _wrap(body, tag=0x30):
    n = len(body)
    if n < 128:
        return bytes([tag, n]) + body
    lb = n.to_bytes((n.bit_length() + 7) // 8, "big")
    return bytes([tag, 0x80 | len(lb)]) + lb + body


def _zero_auth(msg, auth_p):
    # authParams is the unique trunc-length octet string; zero its value.
    # Locate via re-parse to avoid matching payload bytes.
    top, _ = _seq(msg)
    sv = top[2][1]
    sec, _ = _seq(sv)
    # offset of securityParams value inside msg: rebuild by search of sv
    base = msg.index(sv)
    off = base + sec[4][2]  # value start within sv content... adjust below
    # sec offsets are within sv's inner content; sv itself is a SEQUENCE
    inner = sv
    tag, _v, vstart, _e = ber_read(inner, 0)
    off = base + vstart + sec[4][2]
    return msg[:off] + b"\x00" * len(auth_p) + msg[off + len(auth_p):]


def validate_provisioning(cfg, user, password, auth, priv, clone_from=None):
    c = dict(DEFAULTS); c.update(cfg or {})
    if auth not in AUTH or priv not in PRIV:
        return {"ok": False, "reason": "weak_proto_dead"}
    if len(password) < c["min_password_len"]:
        return {"ok": False, "reason": "password_too_short"}
    if user in ("", "initial", "default") or len(user) > 32:
        return {"ok": False, "reason": "bad_username"}
    if clone_from is not None and clone_from == user:
        return {"ok": False, "reason": "clone_self"}
    return {"ok": True, "reason": "provisionable_inactive_until_key_change"}


# ---- test builder (synthetic keys only) ----
def _enc_int(n):
    b = n.to_bytes(max(1, (n.bit_length() + 8) // 8), "big", signed=False)
    if b[0] & 0x80:
        b = b"\x00" + b
    return b"\x02" + bytes([len(b)]) + b


def _enc_oct(b):
    return _wrap(b, 0x04)


def _enc_oid(oid):
    body = bytes([oid[0] * 40 + oid[1]])
    for arc in oid[2:]:
        stack = [arc & 0x7F]; arc >>= 7
        while arc:
            stack.append(0x80 | (arc & 0x7F)); arc >>= 7
        body += bytes(reversed(stack))
    return _wrap(body, 0x06)


def build(cfg_user, engine_id, user, msg_id=1, boots=5, etime=1000,
          oid=(1, 3, 6, 1, 2, 1, 1, 1, 0), pdu_tag=0xA0, flags=0x07,
          version=3, ctx=b"", salt=b"\x01" * 8, f2=0, f3=0,
          tamper_auth=False, plaintext=False):
    vb = _wrap(_enc_oid(oid) + b"\x05\x00")
    pdu = _wrap(_enc_int(42) + _enc_int(f2) + _enc_int(f3) + _wrap(vb), pdu_tag)
    scoped_plain = _wrap(_enc_oct(engine_id) + _enc_oct(ctx) + pdu)
    trunc = AUTH[cfg_user["auth"]][1]
    if plaintext:
        scoped = scoped_plain
    else:
        iv = struct.pack(">II", boots, etime) + salt
        pkey = extend_priv_key(cfg_user["priv_key"], cfg_user["auth"],
                               PRIV[cfg_user["priv"]])
        scoped = _enc_oct(aes_cfb(pkey, iv, scoped_plain))
    sec = _wrap(_enc_oct(engine_id) + _enc_int(boots) + _enc_int(etime) +
                _enc_oct(user.encode()) + _enc_oct(b"\x00" * trunc) +
                _enc_oct(salt))
    glob = _wrap(_enc_int(msg_id) + _enc_int(4096) +
                 _enc_oct(bytes([flags])) + _enc_int(3))
    msg = _wrap(_enc_int(version) + glob + _enc_oct(sec) + scoped)
    mac = hmac.new(cfg_user["auth_key"][:hashlib.new(
        AUTH[cfg_user["auth"]][0]).digest_size], msg,
        AUTH[cfg_user["auth"]][0]).digest()[:trunc]
    if tamper_auth:
        mac = bytes([mac[0] ^ 1]) + mac[1:]
    return _splice_auth(msg, mac)


def _splice_auth(msg, mac):
    top, _ = _seq(msg)
    sv = top[2][1]
    sec, _ = _seq(sv)
    base = msg.index(sv)
    _t, _v, vstart, _e = ber_read(sv, 0)
    off = base + vstart + sec[4][2]
    return msg[:off] + mac + msg[off + len(mac):]


def _test_cfg():
    eid = b"\x80\x00\x1f\x88\x80\x01\x02\x03"
    ku = derive_ku(b"synthetic-test-password", "SHA256")
    kul = localize(ku, eid, "SHA256")
    user = {"auth": "SHA256", "priv": "AES128",
            "auth_key": kul, "priv_key": kul}
    return {"enabled": True, "engine_id": eid, "users": {"monitor": user},
            "views": {"monitor": [((1, 3, 6, 1, 2, 1, 1), None, "included"),
                                  ((1, 3, 6, 1, 2, 1, 1, 9), None, "excluded")]}}, user, eid


def evolve():
    cfg, user, eid = _test_cfg()
    good = build(user, eid, "monitor")
    attacks = {
        "v2c_version": build(user, eid, "monitor", version=1),
        "noauth_flag": build(user, eid, "monitor", flags=0x04),
        "authonly_flag": build(user, eid, "monitor", flags=0x05),
        "reserved_flag": build(user, eid, "monitor", flags=0x0F),
        "tampered_auth": build(user, eid, "monitor", tamper_auth=True),
        "plaintext_scoped": build(user, eid, "monitor", plaintext=True),
        "outside_view": build(user, eid, "monitor", oid=(1, 3, 6, 1, 4, 1, 9)),
        "excluded_subtree": build(user, eid, "monitor",
                                  oid=(1, 3, 6, 1, 2, 1, 1, 9, 1, 0)),
        "sensitive_usm": build(user, eid, "monitor",
                               oid=(1, 3, 6, 1, 6, 3, 15, 1, 2, 0)),
        "set_default": build(user, eid, "monitor", pdu_tag=0xA3),
        "response_inbound": build(user, eid, "monitor", pdu_tag=0xA2),
        "getbulk_amplify": build(user, eid, "monitor", pdu_tag=0xA5, f3=10000),
        "boots_exhausted": build(user, eid, "monitor", boots=0x7FFFFFFF),
        "wrong_context": build(user, eid, "monitor", ctx=b"evil"),
        "trailing_bytes": good + b"\x00",
        "truncated": good[:-3],
        "unknown_user": build(user, eid, "ghost"),
        "wrong_engine": build(user, b"\x80\x00\x1f\x88\x80\x09\x09\x09", "monitor"),
    }
    leaked = []
    for name, pkt in attacks.items():
        if Gate(cfg).check(pkt, now_engine_time=1000)["ok"]:
            leaked.append(name)
    g = Gate(cfg)
    first = g.check(good, now_engine_time=1000)["ok"]
    replay = g.check(good, now_engine_time=1000)["ok"]
    stale = Gate(cfg).check(build(user, eid, "monitor", msg_id=9),
                            now_engine_time=1000 + 10000)["ok"]
    if not first:
        leaked.append("legal_rejected")
    if replay:
        leaked.append("msg_id_replay")
    if stale:
        leaked.append("stale_replay")
    return {"attacks": len(attacks) + 3, "leaked": leaked,
            "sealed": not leaked}


def selftest():
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    # FIPS-197 AES-128 vector
    ck("aes128_vector", aes_encrypt_block(
        bytes.fromhex("000102030405060708090a0b0c0d0e0f"),
        bytes.fromhex("00112233445566778899aabbccddeeff")).hex()
        == "69c4e0d86a7b0430d8cdb78070b4c55a")
    ck("aes256_vector", aes_encrypt_block(
        bytes.fromhex("000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f"),
        bytes.fromhex("00112233445566778899aabbccddeeff")).hex()
        == "8ea2b7ca516745bfeafc49904b496089")
    cfg, user, eid = _test_cfg()
    ck("legal_get", Gate(cfg).check(build(user, eid, "monitor"),
                                    now_engine_time=1000)["ok"])
    ck("legal_getbulk_capped", Gate(cfg).check(
        build(user, eid, "monitor", pdu_tag=0xA5, f2=1, f3=10),
        now_engine_time=1000)["ok"])
    try:
        Gate(dict(cfg, enabled=False)); ck("switch_off", False)
    except ValueError:
        ck("switch_off", True)
    try:
        Gate(dict(cfg, users={"x": dict(user, auth="SHA1")})); ck("sha1_dead", False)
    except ValueError:
        ck("sha1_dead", True)
    try:
        Gate(dict(cfg, users={"x": dict(user, priv="DES")})); ck("des_dead", False)
    except ValueError:
        ck("des_dead", True)
    disc = Gate(cfg).check(build(user, b"", "", flags=0x04), now_engine_time=1000)
    ck("discovery_report_only", disc.get("report") is True and not disc["ok"])
    ck("ku_localize_differs", derive_ku(b"synthetic-test-password", "SHA256")
       != localize(derive_ku(b"synthetic-test-password", "SHA256"), eid, "SHA256"))
    ck("provision_weak", not validate_provisioning(
        cfg, "bob", b"short", "SHA256", "AES128")["ok"])
    ck("provision_ok", validate_provisioning(
        cfg, "bob", b"long-enough-password", "SHA256", "AES128")["ok"])
    # config threshold actually moves verdict (time window)
    pkt = build(user, eid, "monitor", msg_id=77)
    ck("window_config", not Gate(cfg).check(pkt, now_engine_time=2000)["ok"]
       and Gate(dict(cfg, time_window_s=5000)).check(
           pkt, now_engine_time=2000)["ok"])
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _n, ok in checks if ok)
    for name, ok in checks:
        print(("PASS " if ok else "FAIL ") + name)
    print(f"snmp2 selftest {passed}/{len(checks)} evolve_attacks={ev['attacks']} "
          f"leaked={len(ev['leaked'])} sellable=0 charging=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
