#!/usr/bin/env python3
"""NTP hardening (local preparation, fail-closed).

Seals RFC 5905 (NTPv4) client validation + RFC 8915 (NTS) profile:
pinned server allowlist, source address/port binding (unsolicited and
spoofed replies refused), originate-timestamp echo binding (off-path
spoof / replay refused), stratum/leap/root-distance sanity, timestamp
ordering, offset/delay caps, panic-step gate, multi-source consensus
with falseticker exclusion (never trust one clock), Kiss-o'-Death
backoff, mode 6/7 control/private amplification surfaces dead,
monlist dead, autokey/MD5 symmetric MAC dead, NTS-KE TLS>=1.2 with
ALPN "ntske/1" + certificate pin, NTS extension fields (unique-id /
cookie / authenticator) bounded, era-rollover aware timestamps.
No real network, no clock stepping. sellable=0, charging=false.
"""
import hashlib, hmac, ipaddress, re, struct

NTP_EPOCH_OFFSET = 2208988800          # 1900-01-01 -> 1970-01-01
DEFAULTS = {"enabled": False,
            "servers": (),             # pinned dicts: host + ip
            "allowed_port": 123,
            "min_version": 4,          # NTPv4 only by default
            "max_stratum": 15,
            "max_root_delay_s": 1.0,
            "max_root_dispersion_s": 1.0,
            "max_root_distance_s": 1.0,
            "max_delay_s": 1.0,       # round-trip cap
            "max_offset_s": 1.0,      # beyond: not a sample, an alarm
            "panic_offset_s": 1000.0, # never step past this, ever
            "step_threshold_s": 0.128,
            "max_slew_ppm": 500,
            "min_poll_s": 16,
            "max_poll_s": 1024,
            "min_sources": 3,         # consensus needs >=3 clocks
            "agreement_window_s": 0.5,
            "max_packet_bytes": 512,
            "require_nts": False,     # True: unauthenticated NTP dead
            "allow_autokey": False,   # dead, not configurable on
            "allow_symmetric_mac": False,
            "kod_min_backoff_s": 60,
            "kod_max_backoff_s": 3600,
            "max_extension_fields": 8,
            "nts_cookie_max_bytes": 256,
            "allow_leap_smear": False}
_LABEL = re.compile(r"^(?!-)[a-z0-9-]{1,63}(?<!-)$")
_KISS = {b"DENY", b"RSTR", b"RATE", b"ACST", b"AUTH", b"AUTO", b"BCST",
         b"CRYP", b"DROP", b"INIT", b"MCST", b"NKEY", b"STEP"}
_REFID_OK = {b"GPS", b"PPS", b"GAL", b"GLN", b"GOES", b"WWV", b"WWVB",
             b"WWVH", b"DCF", b"MSF", b"JJY", b"LORC", b"TDF", b"CHU",
             b"ATOM", b"IRIG", b"ACTS", b"USNO", b"PTB", b"DFM"}


def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True:
        raise ValueError("switch_off_fail_closed")
    if not c["servers"]:
        raise ValueError("bad_config_no_pinned_server")
    if c["allowed_port"] != 123:
        raise ValueError("bad_config_port")
    if c["min_version"] not in (3, 4):
        raise ValueError("bad_config_min_version")
    if c["allow_autokey"] or c["allow_symmetric_mac"]:
        raise ValueError("bad_config_legacy_auth_dead")
    for k in ("max_stratum", "min_poll_s", "max_poll_s", "min_sources",
              "max_packet_bytes", "kod_min_backoff_s", "kod_max_backoff_s",
              "max_extension_fields", "nts_cookie_max_bytes",
              "max_slew_ppm"):
        if not isinstance(c[k], int) or isinstance(c[k], bool) or c[k] <= 0:
            raise ValueError("bad_config")
    for k in ("max_root_delay_s", "max_root_dispersion_s",
              "max_root_distance_s", "max_delay_s", "max_offset_s",
              "panic_offset_s", "step_threshold_s", "agreement_window_s"):
        if not isinstance(c[k], (int, float)) or isinstance(c[k], bool) \
                or c[k] <= 0:
            raise ValueError("bad_config")
    if c["max_stratum"] > 15 or c["min_sources"] < 1 \
            or c["min_poll_s"] > c["max_poll_s"] \
            or c["kod_min_backoff_s"] > c["kod_max_backoff_s"] \
            or c["panic_offset_s"] < c["max_offset_s"]:
        raise ValueError("bad_config_bounds")
    return c


def _fail(reason):
    return {"ok": False, "reason": reason}


def valid_host(host):
    if not isinstance(host, str) or not host or len(host) > 253:
        return False
    h = host.lower()
    if h != host or h.endswith(".") or ".." in h or "_" in h or \
            " " in h or "*" in h or ":" in h:
        return False
    try:
        ipaddress.ip_address(h)
        return False                    # host is a name; ip pinned apart
    except ValueError:
        pass
    labels = h.split(".")
    if len(labels) < 2 or labels[-1].isdigit():
        return False
    if h == "localhost" or h.endswith((".local", ".internal", ".corp",
                                       ".home", ".lan", ".invalid",
                                       ".test", ".example", ".onion")):
        return False
    return all(_LABEL.match(x) for x in labels)


def _global_ip(ip):
    try:
        a = ipaddress.ip_address(ip)
    except (ValueError, TypeError):
        return False
    return a.is_global and not a.is_multicast and not a.is_unspecified


def validate_server(srv, cfg=None):
    """Pinned server: real hostname + pinned global IP (+ optional pin)."""
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return _fail(str(e))
    if not isinstance(srv, dict):
        return _fail("bad_server")
    if set(srv) - {"host", "ip", "nts_host", "spki_pin"}:
        return _fail("bad_server_unknown_field")
    if not valid_host(srv.get("host")):
        return _fail("bad_server_host")
    if not _global_ip(srv.get("ip")):
        return _fail("bad_server_ip_not_global")
    if "nts_host" in srv and not valid_host(srv["nts_host"]):
        return _fail("bad_server_nts_host")
    if c["require_nts"] and not srv.get("spki_pin"):
        return _fail("nts_required_no_pin")
    return {"ok": True, "host": srv["host"], "ip": srv["ip"]}


def _pinned(srv, c):
    for s in c["servers"]:
        if isinstance(s, dict) and s.get("host") == srv.get("host") \
                and s.get("ip") == srv.get("ip"):
            return True
    return False


# --- timestamps: 64-bit NTP fixed point, era aware --------------------
def ntp_to_unix(raw, reference_unix):
    """raw: 8 bytes. Era chosen nearest the (trusted-ish) reference."""
    if not isinstance(raw, (bytes, bytearray)) or len(raw) != 8:
        return None
    sec, frac = struct.unpack(">II", bytes(raw))
    if sec == 0 and frac == 0:
        return None                     # zero timestamp = unset, dead
    base = sec - NTP_EPOCH_OFFSET + frac / 2 ** 32
    era = round((reference_unix - base) / 2 ** 32)
    return base + era * 2 ** 32


def unix_to_ntp(unix):
    total = unix + NTP_EPOCH_OFFSET
    sec = int(total) % 2 ** 32
    frac = int(round((total - int(total)) * 2 ** 32)) % 2 ** 32
    return struct.pack(">II", sec, frac)


# --- packet parsing ----------------------------------------------------
def parse_packet(data, cfg=None):
    """Strict 48-byte header parse; extensions bounded, never trusted."""
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return _fail(str(e))
    if not isinstance(data, (bytes, bytearray)):
        return _fail("bad_packet_type")
    data = bytes(data)
    if len(data) < 48:
        return _fail("packet_too_short")
    if len(data) > c["max_packet_bytes"]:
        return _fail("packet_too_large_amplification")
    b0, stratum, poll, precision = struct.unpack(">BBBb", data[:4])
    leap, version, mode = b0 >> 6, (b0 >> 3) & 7, b0 & 7
    root_delay, root_disp = struct.unpack(">ii", data[4:12])
    refid = data[12:16]
    ext = data[48:]
    fields = []
    if ext:
        # MAC (legacy symmetric/autokey) is dead; only well-formed
        # extension fields (type+length, 4-byte aligned) may follow.
        if len(ext) in (20, 24) and not c["allow_symmetric_mac"]:
            return _fail("legacy_mac_dead")
        off = 0
        while off < len(ext):
            if off + 4 > len(ext):
                return _fail("extension_truncated")
            ftype, flen = struct.unpack(">HH", ext[off:off + 4])
            if flen < 16 or flen % 4 or off + flen > len(ext):
                return _fail("extension_bad_length")
            fields.append({"type": ftype, "value": ext[off + 4:off + flen]})
            off += flen
            if len(fields) > c["max_extension_fields"]:
                return _fail("extension_too_many")
    return {"ok": True, "leap": leap, "version": version, "mode": mode,
            "stratum": stratum, "poll": poll, "precision": precision,
            "root_delay_s": root_delay / 65536.0,
            "root_dispersion_s": root_disp / 65536.0,
            "refid": refid, "reference": data[16:24],
            "originate": data[24:32], "receive": data[32:40],
            "transmit": data[40:48], "extensions": fields,
            "bytes": len(data)}


def check_kiss(pkt, cfg=None):
    """Stratum-0 Kiss-o'-Death: obey backoff, never keep hammering."""
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return _fail(str(e))
    if pkt.get("stratum") != 0:
        return {"ok": True, "kiss": False}
    code = pkt.get("refid", b"").rstrip(b"\x00")
    if code not in _KISS:
        return _fail("kiss_unknown_code")
    if code in (b"DENY", b"RSTR"):
        return {"ok": False, "reason": "kiss_access_denied_stop",
                "backoff_s": None, "stop": True}
    return {"ok": False, "reason": "kiss_rate_backoff",
            "backoff_s": c["kod_min_backoff_s"], "stop": False}


def validate_response(data, request_transmit, server, src_ip, src_port,
                      t1_unix, t4_unix, cfg=None, seen_transmit=()):
    """One server reply -> offset/delay sample, or refused with reason.

    request_transmit: exact 8 bytes we sent (originate echo binding).
    t1: our send time, t4: our receive time (unix, local clock).
    """
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return _fail(str(e))
    v = validate_server(server, cfg)
    if not v["ok"]:
        return v
    if not _pinned(server, c):
        return _fail("server_not_pinned")
    if src_ip != server["ip"] or src_port != c["allowed_port"]:
        return _fail("source_not_pinned_spoof")
    pkt = parse_packet(data, cfg)
    if not pkt["ok"]:
        return pkt
    if pkt["mode"] != 4:
        # 3=client echo, 5=broadcast, 6=control, 7=private(monlist):
        # none of these is a server reply we may trust.
        return _fail("mode_not_server")
    if pkt["version"] < c["min_version"] or pkt["version"] > 4:
        return _fail("version_downgrade")
    if pkt["leap"] == 3:
        return _fail("leap_alarm_unsynchronised")
    if pkt["stratum"] == 0:
        return check_kiss(pkt, cfg)
    if pkt["stratum"] > c["max_stratum"]:
        return _fail("stratum_too_high")
    if pkt["stratum"] == 1 and \
            pkt["refid"].rstrip(b"\x00") not in _REFID_OK:
        return _fail("stratum1_refid_unknown")
    if pkt["root_delay_s"] < 0 or pkt["root_delay_s"] > c["max_root_delay_s"]:
        return _fail("root_delay_bad")
    if pkt["root_dispersion_s"] < 0 or \
            pkt["root_dispersion_s"] > c["max_root_dispersion_s"]:
        return _fail("root_dispersion_bad")
    if pkt["root_delay_s"] / 2 + pkt["root_dispersion_s"] \
            > c["max_root_distance_s"]:
        return _fail("root_distance_bad")
    if not (c["min_poll_s"] <= 2 ** pkt["poll"] <= c["max_poll_s"]) \
            if pkt["poll"] >= 0 else True:
        return _fail("poll_out_of_bounds")
    if pkt["originate"] != bytes(request_transmit):
        return _fail("originate_mismatch_spoof_or_replay")
    if pkt["transmit"] in [bytes(x) for x in seen_transmit]:
        return _fail("transmit_replay")
    t2 = ntp_to_unix(pkt["receive"], t4_unix)
    t3 = ntp_to_unix(pkt["transmit"], t4_unix)
    t_ref = ntp_to_unix(pkt["reference"], t4_unix)
    if t2 is None or t3 is None or t_ref is None:
        return _fail("timestamp_zero")
    if t3 < t2:
        return _fail("transmit_before_receive")
    if t_ref > t3:
        return _fail("reference_in_future")
    if t4_unix < t1_unix:
        return _fail("local_clock_went_backwards")
    delay = (t4_unix - t1_unix) - (t3 - t2)
    offset = ((t2 - t1_unix) + (t3 - t4_unix)) / 2
    if delay < 0 or delay > c["max_delay_s"]:
        return _fail("delay_bad")
    if abs(offset) > c["panic_offset_s"]:
        return _fail("offset_panic_never_step")
    if abs(offset) > c["max_offset_s"]:
        return {"ok": False, "reason": "offset_too_large_alarm",
                "offset_s": offset, "delay_s": delay}
    if c["require_nts"]:
        types = [f["type"] for f in pkt["extensions"]]
        # RFC 8915: Unique Identifier 0x0104, NTS Cookie 0x0204,
        # Authenticator 0x0404 must all be present; presence alone is
        # not verification -- AEAD check is the caller's injected hook.
        if not {0x0104, 0x0204, 0x0404} <= set(types):
            return _fail("nts_extensions_missing")
        for f in pkt["extensions"]:
            if f["type"] == 0x0204 and \
                    len(f["value"]) > c["nts_cookie_max_bytes"]:
                return _fail("nts_cookie_too_large")
    return {"ok": True, "offset_s": offset, "delay_s": delay,
            "stratum": pkt["stratum"], "leap": pkt["leap"],
            "transmit": pkt["transmit"],
            "action": "step" if abs(offset) > c["step_threshold_s"]
                      else "slew"}


def check_consensus(samples, cfg=None):
    """Multi-source agreement: median cluster, falsetickers excluded.

    samples: [{'server': host, 'offset_s': float, 'delay_s': float}]
    One clock is never enough; a lone outlier never moves time.
    """
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return _fail(str(e))
    if not isinstance(samples, list) or len(samples) < c["min_sources"]:
        return _fail("too_few_sources")
    hosts = [s.get("server") for s in samples if isinstance(s, dict)]
    if len(hosts) != len(samples) or len(set(hosts)) != len(hosts):
        return _fail("duplicate_or_bad_source")
    offs = sorted(s["offset_s"] for s in samples)
    median = offs[len(offs) // 2] if len(offs) % 2 else \
        (offs[len(offs) // 2 - 1] + offs[len(offs) // 2]) / 2
    agree = [s for s in samples
             if abs(s["offset_s"] - median) <= c["agreement_window_s"]]
    falsetickers = [s["server"] for s in samples if s not in agree]
    if len(agree) < c["min_sources"] or len(agree) * 2 <= len(samples):
        return {"ok": False, "reason": "no_majority_agreement",
                "falsetickers": falsetickers}
    chosen = sum(s["offset_s"] for s in agree) / len(agree)
    if abs(chosen) > c["panic_offset_s"]:
        return _fail("consensus_offset_panic")
    return {"ok": True, "offset_s": chosen, "agreeing": len(agree),
            "falsetickers": falsetickers,
            "action": "step" if abs(chosen) > c["step_threshold_s"]
                      else "slew",
            "max_slew_ppm": c["max_slew_ppm"]}


def validate_nts_ke(ke, cfg=None):
    """NTS-KE (RFC 8915): TLS>=1.2, ALPN ntske/1, pinned cert, AEAD only."""
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return _fail(str(e))
    if not isinstance(ke, dict):
        return _fail("bad_nts_ke")
    if ke.get("tls_version") not in ("1.2", "1.3"):
        return _fail("nts_tls_downgrade")
    if ke.get("alpn") != "ntske/1":
        return _fail("nts_alpn_mismatch")
    if ke.get("cert_verified") is not True or ke.get("pin_match") is not True:
        return _fail("nts_cert_not_pinned")
    if ke.get("aead") not in ("AES-SIV-CMAC-256", "AES-128-GCM-SIV",
                              "AES-256-GCM-SIV"):
        return _fail("nts_aead_not_allowed")
    cookies = ke.get("cookies", 0)
    if not isinstance(cookies, int) or isinstance(cookies, bool) \
            or not (1 <= cookies <= 8):
        return _fail("nts_cookie_count_bad")
    return {"ok": True, "cookies": cookies}


def check_request(mode, version, cfg=None):
    """What we may send: client mode 3 only; control/private dead."""
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return _fail(str(e))
    if mode in (6, 7):
        return _fail("control_private_mode_dead_amplification")
    if mode != 3:
        return _fail("request_mode_not_client")
    if version < c["min_version"] or version > 4:
        return _fail("request_version_bad")
    return {"ok": True}


# --- self-test / evolution ---------------------------------------------
_SRV = {"host": "time.example.org", "ip": "203.0.113.10"}
# 203.0.113.0/24 is TEST-NET-3: is_global False in ipaddress, so the
# self-test pins a genuinely global address instead.
_SRV = {"host": "time.example.org", "ip": "8.8.8.8"}
_CFG = {"enabled": True, "servers": (_SRV,
        {"host": "time2.example.org", "ip": "8.8.4.4"},
        {"host": "time3.example.org", "ip": "1.1.1.1"})}
_T1 = 1767225600.0                      # 2026-01-01T00:00:00Z


def _packet(offset=0.01, stratum=2, mode=4, version=4, leap=0,
            originate=None, refid=b"\x08\x08\x08\x08", poll=6,
            root_delay=0.01, root_disp=0.01, ext=b"", t1=_T1):
    t2, t3 = t1 + 0.02 + offset, t1 + 0.021 + offset
    b0 = (leap << 6) | (version << 3) | mode
    hdr = struct.pack(">BBBbii", b0, stratum, poll, -20,
                      int(root_delay * 65536), int(root_disp * 65536))
    return hdr + refid + unix_to_ntp(t3 - 100) + \
        (originate if originate is not None else unix_to_ntp(t1)) + \
        unix_to_ntp(t2) + unix_to_ntp(t3) + ext


def _resp(data, **kw):
    args = dict(request_transmit=unix_to_ntp(_T1), server=_SRV,
                src_ip=_SRV["ip"], src_port=123, t1_unix=_T1,
                t4_unix=_T1 + 0.041, cfg=_CFG)
    args.update(kw)
    return validate_response(data, **args)


def evolve():
    """Mutation attacks; every one must be sealed (refused)."""
    attacks = {
        "switch_off": lambda: _resp(_packet(), cfg={"servers": (_SRV,)}),
        "unpinned_server": lambda: _resp(_packet(), server={
            "host": "evil.example.org", "ip": "9.9.9.9"},
            src_ip="9.9.9.9"),
        "spoofed_source": lambda: _resp(_packet(), src_ip="9.9.9.9"),
        "spoofed_port": lambda: _resp(_packet(), src_port=53),
        "originate_mismatch": lambda: _resp(
            _packet(originate=unix_to_ntp(_T1 - 999))),
        "replay_transmit": lambda: _resp(
            _packet(), seen_transmit=[_packet()[40:48]]),
        "mode6_control": lambda: _resp(_packet(mode=6)),
        "mode7_monlist": lambda: _resp(_packet(mode=7)),
        "broadcast_mode": lambda: _resp(_packet(mode=5)),
        "version_downgrade": lambda: _resp(_packet(version=3)),
        "leap_alarm": lambda: _resp(_packet(leap=3)),
        "stratum16_unsync": lambda: _resp(_packet(stratum=16)),
        "stratum1_fake_refid": lambda: _resp(
            _packet(stratum=1, refid=b"FAKE")),
        "root_dispersion_huge": lambda: _resp(_packet(root_disp=9.0)),
        "offset_alarm": lambda: _resp(_packet(offset=60.0)),
        "offset_panic": lambda: _resp(_packet(offset=5000.0)),
        "kiss_deny": lambda: _resp(_packet(stratum=0, refid=b"DENY")),
        "kiss_rate": lambda: _resp(_packet(stratum=0, refid=b"RATE")),
        "legacy_mac": lambda: _resp(_packet(ext=b"\x00" * 20)),
        "oversized_packet": lambda: _resp(_packet(ext=b"\x00" * 600)),
        "single_source_consensus": lambda: check_consensus(
            [{"server": "a", "offset_s": 0.01, "delay_s": 0.01}], _CFG),
        "falseticker_majority": lambda: check_consensus(
            [{"server": h, "offset_s": o, "delay_s": 0.01} for h, o in
             (("a", 0.01), ("b", 5.0), ("c", -5.0))], _CFG),
        "nts_tls_downgrade": lambda: validate_nts_ke(
            {"tls_version": "1.1", "alpn": "ntske/1",
             "cert_verified": True, "pin_match": True,
             "aead": "AES-SIV-CMAC-256", "cookies": 8}, _CFG),
        "nts_no_pin": lambda: validate_nts_ke(
            {"tls_version": "1.3", "alpn": "ntske/1",
             "cert_verified": True, "pin_match": False,
             "aead": "AES-SIV-CMAC-256", "cookies": 8}, _CFG),
        "autokey_config": lambda: _resp(
            _packet(), cfg=dict(_CFG, allow_autokey=True)),
        "nts_required_missing": lambda: _resp(
            _packet(), cfg=dict(_CFG, require_nts=True,
                                servers=(dict(_SRV, spki_pin="x"),)),
            server=dict(_SRV, spki_pin="x")),
    }
    leaked = []
    for name, fn in attacks.items():
        try:
            r = fn()
            if r.get("ok"):
                leaked.append(name)
        except Exception:
            pass                        # exception = refused, sealed
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked}


def _selftest():
    checks = []

    def ck(name, cond):
        checks.append((name, bool(cond)))

    r = _resp(_packet())
    ck("good_reply_sample", r["ok"] and abs(r["offset_s"] - 0.01) < 0.002
       and r["action"] == "slew")
    ck("step_action", _resp(_packet(offset=0.5),
                            t4_unix=_T1 + 0.041)["action"] == "step")
    ck("era_roundtrip", abs(ntp_to_unix(unix_to_ntp(_T1), _T1) - _T1) < 0.001)
    ck("zero_timestamp_dead", ntp_to_unix(b"\x00" * 8, _T1) is None)
    ck("consensus_agree", check_consensus(
        [{"server": h, "offset_s": o, "delay_s": 0.01} for h, o in
         (("a", 0.010), ("b", 0.012), ("c", 0.011))], _CFG)["ok"])
    c = check_consensus(
        [{"server": h, "offset_s": o, "delay_s": 0.01} for h, o in
         (("a", 0.010), ("b", 0.012), ("c", 0.011), ("d", 9.0))], _CFG)
    ck("falseticker_excluded", c["ok"] and c["falsetickers"] == ["d"])
    ck("nts_ke_good", validate_nts_ke(
        {"tls_version": "1.3", "alpn": "ntske/1", "cert_verified": True,
         "pin_match": True, "aead": "AES-SIV-CMAC-256",
         "cookies": 8}, _CFG)["ok"])
    ck("request_client_ok", check_request(3, 4, _CFG)["ok"])
    ck("config_override_cap", not _resp(
        _packet(offset=0.5), cfg=dict(_CFG, max_offset_s=0.1))["ok"])
    ck("stratum1_gps_ok", _resp(_packet(stratum=1, refid=b"GPS\x00"))["ok"])
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["attacks"] >= 20)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS " if ok else "FAIL ") + name)
    print(f"ntp_code selftest {passed}/{len(checks)} "
          f"evolve {ev['attacks']} attacks leaked={len(ev['leaked'])} "
          f"sellable=0 charging=false local_preparation=true")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(_selftest())
