#!/usr/bin/env python3
"""BIER guard (local preparation, not deployed).

Fail-closed validation of inbound BIER (RFC 8279 architecture,
RFC 8296 MPLS encapsulation) packets and BIER control-plane
advertisements before anything may be replicated: trusted-interface
and peer-BFR allowlists (customer ports never accept BIER), exact
(interface, BIFT-id) binding lookup -- unknown BIFT-id drops, never
replicate -- sub-domain / BitStringLength / set-identifier binding
consistency, BitString discipline (exact length for the BSL,
non-zero, bits only for registered BFERs of that sub-domain+SI --
a set bit for an unknown receiver is unauthorized delivery and
amplification, fan-out popcount capped from config), header shape
(nibble 0101, version 0, reserved zero, OAM off unless config opens
it, proto/DSCP/TC allowlists, TTL expiry), BFIR-id must be a
registered ingress BFR of the sub-domain (no origin spoofing),
inner-payload proto consistency, per-peer replication rate and
replay dedup windows, and advertisement checks (advertiser
allowlist, BFR prefix bogon rejection, BFR-id range/uniqueness,
encapsulation label discipline, churn cap). Thresholds come from
config, never hard-coded acceptance. sellable=0, charging=false,
true_number_flipped=false.
"""
import ipaddress

DEFAULT_CFG = {
    "enabled": True,
    "trusted_interfaces": {"core-1", "core-2"},  # BIER-accepting ports
    "peer_bfrs": {"45.33.32.254"},   # replaced by real peer set in config
    "allowed_subdomains": {0},
    "allowed_bsl": {64, 128, 256},   # BitStringLengths we replicate for
    "max_fanout": 64,                # popcount cap: replication amplifier
    "max_packet_bytes": 9000,
    "min_forward_ttl": 2,            # TTL 0/1 expires here, never replicate
    "allowed_tc": set(range(8)),
    "allowed_dscp": set(range(64)),
    "allowed_proto": {2, 3},         # 2=IPv4 3=IPv6 payload by default
    "allow_oam": False,
    "allow_local_delivery_only": True,
    "rate_window": 60, "rate_max_packets": 10000,
    "dedup_window": 60,              # replay of same (BFIR,entropy,BS)
    "advertisers": {"45.33.32.254"},
    "max_bfr_id": 65535,
    "adv_window": 60, "adv_max_changes": 50,
    "allow_private_bfr_prefix": False,
}

# RFC 8296 BitStringLength encoding: code -> bits (0 invalid/reserved)
BSL_BY_CODE = {1: 64, 2: 128, 3: 256, 4: 512, 5: 1024, 6: 2048, 7: 4096}
CODE_BY_BSL = {v: k for k, v in BSL_BY_CODE.items()}
PROTO = {1: "mpls", 2: "ipv4", 3: "ipv6", 4: "ethernet", 5: "oam"}
LABEL_MAX = (1 << 20) - 1

BOGONS = [ipaddress.ip_network(n) for n in (
    "0.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16",
    "198.18.0.0/15", "224.0.0.0/4", "240.0.0.0/4",
    "::/128", "::1/128", "fe80::/10", "ff00::/8")]
PRIVATE = [ipaddress.ip_network(n) for n in (
    "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "fc00::/7")]


def _in_any(net, nets):
    return any(net.version == b.version and net.subnet_of(b) for b in nets)


def _is_int(x):
    return isinstance(x, int) and not isinstance(x, bool)


def parse_header(raw):
    """RFC 8296 BIER header (after/with MPLS shim) -> dict or None.

    Layout: shim(32) | nibble4 ver4 bsl4 entropy20 |
    oam2 rsv2 dscp6 proto6 bfir16 | bitstring(BSL bits).
    Returns header fields plus payload offset; bitstring as int.
    """
    if not isinstance(raw, (bytes, bytearray)) or len(raw) < 12:
        return None
    w0 = int.from_bytes(raw[0:4], "big")
    w1 = int.from_bytes(raw[4:8], "big")
    w2 = int.from_bytes(raw[8:12], "big")
    bsl_code = (w1 >> 20) & 0xF
    bsl = BSL_BY_CODE.get(bsl_code)
    if bsl is None:
        return None
    bs_bytes = bsl // 8
    if len(raw) < 12 + bs_bytes:
        return None
    return {
        "bift_id": w0 >> 12, "tc": (w0 >> 9) & 0x7,
        "s_bit": (w0 >> 8) & 0x1, "ttl": w0 & 0xFF,
        "nibble": (w1 >> 28) & 0xF, "version": (w1 >> 24) & 0xF,
        "bsl_code": bsl_code, "bsl": bsl,
        "entropy": w1 & 0xFFFFF,
        "oam": (w2 >> 30) & 0x3, "rsv": (w2 >> 28) & 0x3,
        "dscp": (w2 >> 22) & 0x3F, "proto": (w2 >> 16) & 0x3F,
        "bfir_id": w2 & 0xFFFF,
        "bitstring": int.from_bytes(raw[12:12 + bs_bytes], "big"),
        "payload": bytes(raw[12 + bs_bytes:]),
    }


def make_header(bift_id, bsl, bitstring, entropy=0, tc=0, ttl=64,
                dscp=0, proto=2, bfir_id=1, oam=0, payload=b""):
    w0 = ((bift_id & LABEL_MAX) << 12) | ((tc & 7) << 9) | (1 << 8) | \
        (ttl & 0xFF)
    w1 = (0x5 << 28) | (CODE_BY_BSL[bsl] << 20) | (entropy & 0xFFFFF)
    w2 = ((oam & 3) << 30) | ((dscp & 0x3F) << 22) | \
        ((proto & 0x3F) << 16) | (bfir_id & 0xFFFF)
    return (w0.to_bytes(4, "big") + w1.to_bytes(4, "big") +
            w2.to_bytes(4, "big") +
            bitstring.to_bytes(bsl // 8, "big") + payload)


def set_bit(bsl, bfr_id):
    """Bit for BFR-id within one set: position bfr_id-1 from the MSB
    side of the BitString (RFC 8279: rightmost bit is BFR-id 1 of
    the set when read as the low end; we keep the low-end mapping
    consistently for guard and tests)."""
    return 1 << (bfr_id - 1)


class BierGuard:
    def __init__(self, cfg=None, bindings=None, bfers=None, bfirs=None,
                 local_bfr_id=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        # bindings: list of dict(interface, bift_id, subdomain, bsl, si)
        self.bindings = {}
        for b in bindings or []:
            self.bindings[(b["interface"], b["bift_id"])] = b
        # bfers: {(subdomain, si): {bfr_id,...}} registered receivers
        self.bfers = bfers or {}
        # bfirs: {subdomain: {bfir_id,...}} registered ingress routers
        self.bfirs = bfirs or {}
        self.local_bfr_id = local_bfr_id
        self._rate = {}    # peer -> [timestamps]
        self._seen = {}    # dedup key -> timestamp
        self._adv = {}     # advertiser -> [timestamps]
        self._bfr_owner = {}  # (subdomain, bfr_id) -> advertiser

    def _deny(self, reason):
        return {"ok": False, "reason": reason, "sellable": 0,
                "charging": False, "true_number_flipped": False}

    def check_packet(self, pkt, now=0):
        """pkt: dict(interface, peer, raw bytes) or pre-parsed fields."""
        cfg = self.cfg
        if cfg.get("enabled") is not True:
            return self._deny("disabled_fail_closed")
        if not isinstance(pkt, dict):
            return self._deny("bad_packet")
        iface, peer = pkt.get("interface"), pkt.get("peer")
        if iface not in cfg["trusted_interfaces"]:
            return self._deny("untrusted_interface")
        if peer not in cfg["peer_bfrs"]:
            return self._deny("unknown_peer_bfr")
        raw = pkt.get("raw")
        if raw is not None:
            if len(raw) > cfg["max_packet_bytes"]:
                return self._deny("packet_too_large")
            h = parse_header(raw)
            if h is None:
                return self._deny("bad_header_or_bsl")
        else:
            h = pkt.get("header")
            if not isinstance(h, dict):
                return self._deny("missing_header")
            if pkt.get("packet_bytes", 0) > cfg["max_packet_bytes"]:
                return self._deny("packet_too_large")
        # header shape
        if h.get("nibble") != 0x5:
            return self._deny("bad_nibble")
        if h.get("version") != 0:
            return self._deny("bad_version")
        if h.get("rsv") != 0:
            return self._deny("reserved_nonzero")
        if h.get("s_bit") != 1:
            return self._deny("bier_label_not_bottom")
        if h.get("bsl") not in cfg["allowed_bsl"]:
            return self._deny("bsl_not_allowed")
        if not _is_int(h.get("ttl")) or h["ttl"] < cfg["min_forward_ttl"]:
            return self._deny("ttl_expired")
        if h.get("tc") not in cfg["allowed_tc"]:
            return self._deny("tc_not_allowed")
        if h.get("dscp") not in cfg["allowed_dscp"]:
            return self._deny("dscp_not_allowed")
        if h.get("proto") not in cfg["allowed_proto"]:
            return self._deny("proto_not_allowed")
        if h.get("oam") != 0 and not cfg["allow_oam"]:
            return self._deny("oam_not_allowed")
        if h.get("proto") == 5 and not cfg["allow_oam"]:
            return self._deny("oam_proto_not_allowed")
        # exact BIFT binding: unknown drops, never replicate
        b = self.bindings.get((iface, h.get("bift_id")))
        if b is None:
            return self._deny("unknown_bift_id")
        if b["subdomain"] not in cfg["allowed_subdomains"]:
            return self._deny("subdomain_not_allowed")
        if b["bsl"] != h["bsl"]:
            return self._deny("bsl_binding_mismatch")
        si = b["si"]
        if not _is_int(si) or si < 0:
            return self._deny("bad_set_identifier")
        # BFIR origin must be registered for the sub-domain
        if h.get("bfir_id") not in self.bfirs.get(b["subdomain"], set()):
            return self._deny("unregistered_bfir")
        if self.local_bfr_id is not None and \
                h.get("bfir_id") == self.local_bfr_id and \
                not pkt.get("locally_originated"):
            return self._deny("bfir_spoofs_local")
        # BitString discipline
        bs, bsl = h.get("bitstring"), h["bsl"]
        if not _is_int(bs) or bs <= 0 or bs >= (1 << bsl):
            return self._deny("bad_bitstring")
        fanout = bin(bs).count("1")
        if fanout > cfg["max_fanout"]:
            return self._deny("fanout_amplification")
        registered = self.bfers.get((b["subdomain"], si), set())
        if not registered:
            return self._deny("no_registered_bfers_fail_closed")
        receivers = {i + 1 for i in range(bsl) if bs >> i & 1}
        unknown = receivers - registered
        if unknown:
            return self._deny("bit_for_unregistered_bfer")
        # payload proto consistency
        payload = h.get("payload") or b""
        if h["proto"] in (2, 3):
            if not payload:
                return self._deny("empty_ip_payload")
            want = 4 if h["proto"] == 2 else 6
            if payload[0] >> 4 != want:
                return self._deny("payload_proto_mismatch")
        # replay dedup
        key = (h["bfir_id"], h.get("entropy"), bs, b["subdomain"], si)
        last = self._seen.get(key)
        if last is not None and now - last < cfg["dedup_window"]:
            return self._deny("replay_duplicate")
        # per-peer replication rate
        hist = [t for t in self._rate.get(peer, [])
                if now - t < cfg["rate_window"]]
        if len(hist) >= cfg["rate_max_packets"]:
            return self._deny("peer_rate_exceeded")
        hist.append(now)
        self._rate[peer] = hist
        self._seen[key] = now
        return {"ok": True, "reason": "replicate", "fanout": fanout,
                "receivers": sorted(receivers),
                "subdomain": b["subdomain"], "si": si,
                "local_delivery": self.local_bfr_id in receivers,
                "sellable": 0, "charging": False,
                "true_number_flipped": False}

    def check_advertisement(self, adv, now=0):
        """BIER info advertisement (IGP): dict(advertiser, subdomain,
        bfr_id, bfr_prefix, bsl_list, label_range)."""
        cfg = self.cfg
        if cfg.get("enabled") is not True:
            return self._deny("disabled_fail_closed")
        if not isinstance(adv, dict):
            return self._deny("bad_advertisement")
        adv_by = adv.get("advertiser")
        if adv_by not in cfg["advertisers"]:
            return self._deny("unknown_advertiser")
        if adv.get("subdomain") not in cfg["allowed_subdomains"]:
            return self._deny("subdomain_not_allowed")
        bfr_id = adv.get("bfr_id")
        if not _is_int(bfr_id) or bfr_id < 1 or bfr_id > cfg["max_bfr_id"]:
            return self._deny("bad_bfr_id")
        try:
            net = ipaddress.ip_network(adv.get("bfr_prefix"), strict=False)
        except (ValueError, TypeError):
            return self._deny("bad_bfr_prefix")
        if net.prefixlen != net.max_prefixlen:
            return self._deny("bfr_prefix_not_host_route")
        if _in_any(net, BOGONS):
            return self._deny("bfr_prefix_bogon")
        if _in_any(net, PRIVATE) and not cfg["allow_private_bfr_prefix"]:
            return self._deny("bfr_prefix_private")
        bsls = adv.get("bsl_list")
        if not bsls or any(x not in CODE_BY_BSL for x in bsls):
            return self._deny("bad_bsl_list")
        if not set(bsls) & cfg["allowed_bsl"]:
            return self._deny("no_common_bsl")
        lr = adv.get("label_range")
        if (not isinstance(lr, (list, tuple)) or len(lr) != 2 or
                not all(_is_int(x) for x in lr) or
                lr[0] < 16 or lr[1] > LABEL_MAX or lr[0] > lr[1]):
            return self._deny("bad_label_range")
        owner_key = (adv["subdomain"], bfr_id)
        owner = self._bfr_owner.get(owner_key)
        if owner is not None and owner != adv_by:
            return self._deny("bfr_id_claimed_by_other")
        hist = [t for t in self._adv.get(adv_by, [])
                if now - t < cfg["adv_window"]]
        if len(hist) >= cfg["adv_max_changes"]:
            return self._deny("advertisement_churn")
        hist.append(now)
        self._adv[adv_by] = hist
        self._bfr_owner[owner_key] = adv_by
        return {"ok": True, "reason": "advertisement_accepted",
                "sellable": 0, "charging": False,
                "true_number_flipped": False}


def _guard(cfg=None):
    return BierGuard(
        cfg=cfg,
        bindings=[{"interface": "core-1", "bift_id": 1000,
                   "subdomain": 0, "bsl": 256, "si": 0}],
        bfers={(0, 0): {1, 2, 3, 5, 8}},
        bfirs={0: {1, 2}},
        local_bfr_id=8)


def _pkt(bs=None, payload=b"\x45\x00\x00\x14", **kw):
    if bs is None:
        bs = set_bit(256, 2) | set_bit(256, 8)
    raw = make_header(kw.pop("bift_id", 1000), kw.pop("bsl", 256), bs,
                      payload=payload, **kw)
    return {"interface": "core-1", "peer": "45.33.32.254", "raw": raw}


def evolve():
    """Mutation attacks; every one must be sealed (rejected)."""
    attacks = []

    def atk(name, pkt, cfg=None, now=1000):
        attacks.append((name, _guard(cfg).check_packet(pkt, now=now)))

    atk("customer_port", {**_pkt(), "interface": "cust-1"})
    atk("unknown_peer", {**_pkt(), "peer": "45.33.32.99"})
    atk("unknown_bift", _pkt(bift_id=9999))
    atk("bsl_mismatch", _pkt(bsl=128, bs=set_bit(128, 2)))
    atk("zero_bitstring", _pkt(bs=0))
    atk("unregistered_receiver_bit", _pkt(bs=set_bit(256, 42)))
    atk("fanout_bomb", _pkt(bs=(1 << 200) - 1),
        cfg={"max_fanout": 8})
    atk("ttl_expired", _pkt(ttl=1))
    atk("unregistered_bfir", _pkt(bfir_id=77))
    atk("bfir_spoofs_local", _pkt(bfir_id=8))
    atk("oam_injection", _pkt(oam=1))
    atk("proto_mpls_smuggle", _pkt(proto=1))
    atk("payload_proto_mismatch", _pkt(payload=b"\x60\x00\x00\x00"))
    atk("empty_payload", _pkt(payload=b""))
    atk("dscp_not_allowed", _pkt(dscp=63), cfg={"allowed_dscp": {0, 46}})
    atk("tc_not_allowed", _pkt(tc=7), cfg={"allowed_tc": {0, 5}})
    # nibble/version/rsv tamper on the wire
    raw = bytearray(_pkt()["raw"]); raw[4] = 0x40
    atk("bad_nibble", {"interface": "core-1", "peer": "45.33.32.254",
                       "raw": bytes(raw)})
    raw = bytearray(_pkt()["raw"]); raw[4] = 0x51
    atk("bad_version", {"interface": "core-1", "peer": "45.33.32.254",
                        "raw": bytes(raw)})
    raw = bytearray(_pkt()["raw"]); raw[8] |= 0x10
    atk("reserved_nonzero", {"interface": "core-1",
                             "peer": "45.33.32.254", "raw": bytes(raw)})
    raw = bytearray(_pkt()["raw"]); raw[2] &= 0xFE
    atk("s_bit_clear", {"interface": "core-1", "peer": "45.33.32.254",
                        "raw": bytes(raw)})
    atk("truncated_bitstring",
        {"interface": "core-1", "peer": "45.33.32.254",
         "raw": _pkt()["raw"][:20]})
    atk("oversize", _pkt(payload=b"\x45" + b"\x00" * 9500))
    atk("switch_not_strict_true", _pkt(), cfg={"enabled": 1})
    # replay: second copy inside dedup window
    g = _guard()
    first = g.check_packet(_pkt(entropy=7), now=1000)
    second = g.check_packet(_pkt(entropy=7), now=1001)
    attacks.append(("replay_duplicate", second))
    assert first["ok"], first
    # rate cap from config
    g = _guard({"rate_max_packets": 2})
    g.check_packet(_pkt(entropy=1), now=1000)
    g.check_packet(_pkt(entropy=2), now=1000)
    attacks.append(("peer_rate_exceeded",
                    g.check_packet(_pkt(entropy=3), now=1000)))
    leaked = [n for n, r in attacks if r["ok"]]
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked}


def selftest():
    checks = []

    def ck(name, cond):
        checks.append((name, bool(cond)))

    g = _guard()
    r = g.check_packet(_pkt(entropy=11), now=1000)
    ck("legit_replicates", r["ok"] and r["fanout"] == 2 and
       r["receivers"] == [2, 8] and r["local_delivery"])
    h = parse_header(_pkt(entropy=0xABCDE, dscp=46)["raw"])
    ck("header_roundtrip", h["bift_id"] == 1000 and h["bsl"] == 256 and
       h["entropy"] == 0xABCDE and h["dscp"] == 46 and
       h["nibble"] == 0x5 and h["bfir_id"] == 1)
    ck("ipv6_payload_ok", _guard().check_packet(
        _pkt(proto=3, payload=b"\x60\x00\x00\x00"), now=1000)["ok"])
    ck("fanout_cap_config", not _guard({"max_fanout": 1}).check_packet(
        _pkt(), now=1000)["ok"])
    ck("oam_config_opens", _guard({"allow_oam": True}).check_packet(
        _pkt(oam=1), now=1000)["ok"])
    ck("dedup_window_config", _guard({"dedup_window": 0}).check_packet(
        _pkt(entropy=5), now=1000)["ok"])
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    # advertisements
    adv = {"advertiser": "45.33.32.254", "subdomain": 0, "bfr_id": 2,
           "bfr_prefix": "45.33.32.2/32", "bsl_list": [256],
           "label_range": [1000, 1255]}
    g2 = _guard()
    ck("adv_legit", g2.check_advertisement(adv, now=1000)["ok"])
    ck("adv_same_owner_refresh_ok", g2.check_advertisement(
        adv, now=1001)["ok"])
    g3 = BierGuard(cfg={"advertisers": {"45.33.32.254", "45.33.32.253"}})
    g3.check_advertisement(adv, now=1000)
    ck("adv_id_claimed_by_other", not g3.check_advertisement(
        {**adv, "advertiser": "45.33.32.253"}, now=1001)["ok"])
    ck("adv_bogon_prefix", not _guard().check_advertisement(
        {**adv, "bfr_prefix": "127.0.0.1/32"}, now=1000)["ok"])
    ck("adv_private_prefix", not _guard().check_advertisement(
        {**adv, "bfr_prefix": "10.0.0.2/32"}, now=1000)["ok"])
    ck("adv_not_host_route", not _guard().check_advertisement(
        {**adv, "bfr_prefix": "45.33.32.0/24"}, now=1000)["ok"])
    ck("adv_reserved_label_range", not _guard().check_advertisement(
        {**adv, "label_range": [3, 100]}, now=1000)["ok"])
    ck("adv_no_common_bsl", not _guard().check_advertisement(
        {**adv, "bsl_list": [4096]}, now=1000)["ok"])
    ck("adv_unknown_advertiser", not _guard().check_advertisement(
        {**adv, "advertiser": "45.33.32.99"}, now=1000)["ok"])
    ck("adv_churn_cap_config", not _guard(
        {"adv_max_changes": 0}).check_advertisement(adv, now=1000)["ok"])
    ck("sellable_zero", r["sellable"] == 0 and not r["charging"] and
       not r["true_number_flipped"])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"evolve attacks={ev['attacks']} leaked={len(ev['leaked'])}")
    print(f"selftest {passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
