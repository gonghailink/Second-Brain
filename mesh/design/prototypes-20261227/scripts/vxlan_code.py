#!/usr/bin/env python3
"""VXLAN data-plane guard (local preparation, not deployed).

Fail-closed validation before a VXLAN frame may enter a tenant bridge:
exact VNI->tenant binding, per-VNI VTEP allowlists, reserved-bit and
extension hygiene, inner Ethernet/MAC anti-spoofing and MAC-move flap
damping, BUM/unknown-unicast flood control, outer fragmentation/MTU and
entropy-port checks, and an authenticated/encrypted underlay requirement
(VXLAN itself has no authentication). Thresholds come from config.
sellable=0, charging=false, true_number_flipped=false.
"""
import ipaddress, struct
from collections import defaultdict, deque

DEFAULT_CFG = {
    "enabled": True,
    # vni -> {"tenant": str, "vteps": {ip,...}, "multicast": ip|None,
    #         "allow_bum": bool, "inner_vlan": int|None}
    "vnis": {},
    "dst_port": 4789,
    "require_encrypted_underlay": True,   # IPsec/WireGuard attested by caller
    "allow_gpe": False, "allow_gbp": False,
    "allow_fragmented": False,
    "max_frame": 9216, "min_inner": 14,
    "entropy_port_min": 49152, "entropy_port_max": 65535,
    "require_entropy_port": True,
    "allow_unknown_unicast_flood": False,
    "bum_window": 10, "bum_max": 100,     # per (vni, src_vtep)
    "rate_window": 10, "rate_max": 10000, # frames per (vni, src_vtep)
    "mac_move_window": 60, "mac_move_max": 3,
    "learn_mac": True,
    "allow_inner_broadcast": True,
    "allow_inner_multicast": True,
    "require_udp_checksum": True,         # v4 zero-checksum rejected by default
}

def _mac_ok(mac):
    if not isinstance(mac, (bytes, bytearray)) or len(mac) != 6:
        return False
    return bytes(mac) != b"\x00" * 6

def _is_bcast(mac): return bytes(mac) == b"\xff" * 6
def _is_mcast(mac): return bool(mac[0] & 1) and not _is_bcast(mac)

def build(flags=0x08, vni=100, inner=b"", reserved1=0, reserved2=0):
    """Build a VXLAN header + inner frame (test/helper use)."""
    return struct.pack("!B3sI", flags, int(reserved1).to_bytes(3, "big"),
                       ((vni & 0xFFFFFF) << 8) | (reserved2 & 0xFF)) + inner

def ethernet(dst, src, ethertype=0x0800, payload=b"\x45" + b"\x00" * 39, vlan=None):
    if vlan is not None:
        return dst + src + struct.pack("!HHH", 0x8100, vlan & 0xFFF, ethertype) + payload
    return dst + src + struct.pack("!H", ethertype) + payload

class VxlanGuard:
    def __init__(self, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.mac_table = {}          # (vni, mac) -> src_vtep
        self.mac_moves = defaultdict(deque)   # (vni, mac) -> [ts]
        self.bum = defaultdict(deque)
        self.rate = defaultdict(deque)

    def _window(self, table, key, now, window, limit):
        q = table[key]
        while q and q[0] <= now - window:
            q.popleft()
        q.append(now)
        return len(q) > limit

    def validate(self, pkt, now=0):
        """pkt dict: raw(bytes), src_ip, dst_ip, src_port, dst_port,
        udp_checksum_present, fragmented, underlay_encrypted,
        known_unicast(bool, caller FDB lookup for dst MAC)."""
        cfg, reasons = self.cfg, []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(pkt, dict):
            return False, ["bad_packet"]
        raw = pkt.get("raw")
        if not isinstance(raw, (bytes, bytearray)) or len(raw) < 8 + cfg["min_inner"]:
            return False, ["short_frame"]
        if len(raw) > cfg["max_frame"]:
            reasons.append("frame_too_large_mtu")
        if pkt.get("dst_port") != cfg["dst_port"]:
            reasons.append("bad_dst_port")
        if cfg["require_entropy_port"]:
            sp = pkt.get("src_port")
            if not isinstance(sp, int) or not (cfg["entropy_port_min"] <= sp <= cfg["entropy_port_max"]):
                reasons.append("bad_entropy_src_port")
        if cfg["require_encrypted_underlay"] and pkt.get("underlay_encrypted") is not True:
            reasons.append("unencrypted_underlay_no_auth")
        if pkt.get("fragmented") and not cfg["allow_fragmented"]:
            reasons.append("outer_fragmentation")
        if cfg["require_udp_checksum"] and pkt.get("udp_checksum_present") is not True:
            reasons.append("udp_checksum_absent")

        flags = raw[0]
        reserved1 = int.from_bytes(raw[1:4], "big")
        vni_word = struct.unpack("!I", raw[4:8])[0]
        vni, reserved2 = vni_word >> 8, vni_word & 0xFF
        if not flags & 0x08:
            reasons.append("i_flag_absent_no_vni")
        # R(0x80) R(0x40) R(0x20) R(0x10) | I(0x08) P/GBP(0x04) B/GPE(0x02) O(0x01)
        if flags & 0xF0:
            reasons.append("reserved_flag_bits_set")
        if flags & 0x04 and not cfg["allow_gbp"]:
            reasons.append("gbp_extension_not_allowed")
        if flags & 0x02 and not cfg["allow_gpe"]:
            reasons.append("gpe_extension_not_allowed")
        if flags & 0x01:
            reasons.append("oam_flag_not_allowed")
        if reserved1 or reserved2:
            reasons.append("reserved_bytes_nonzero")
        if vni == 0:
            reasons.append("vni_zero")

        spec = (cfg.get("vnis") or {}).get(vni)
        if spec is None:
            reasons.append("vni_not_allowlisted_tenant_isolation")
            return False, reasons
        if pkt.get("tenant") is not None and pkt.get("tenant") != spec.get("tenant"):
            reasons.append("tenant_vni_mismatch")
        try:
            src_ip = ipaddress.ip_address(pkt.get("src_ip"))
            dst_ip = ipaddress.ip_address(pkt.get("dst_ip"))
        except Exception:
            return False, reasons + ["bad_outer_ip"]
        if src_ip.is_unspecified or src_ip.is_loopback or src_ip.is_multicast:
            reasons.append("bad_src_vtep")
        allowed = {str(x) for x in spec.get("vteps", set())}
        if not allowed:
            reasons.append("no_vtep_allowlist_fail_closed")
        elif str(src_ip) not in allowed:
            reasons.append("src_vtep_not_allowlisted_for_vni")
        group = spec.get("multicast")
        if dst_ip.is_multicast:
            if not group or str(dst_ip) != str(group):
                reasons.append("multicast_group_vni_mismatch")
        elif group and pkt.get("expect_multicast"):
            reasons.append("expected_multicast_group")

        inner = bytes(raw[8:])
        dst_mac, src_mac = inner[0:6], inner[6:12]
        if not _mac_ok(src_mac) or _is_bcast(src_mac) or _is_mcast(src_mac):
            reasons.append("bad_inner_src_mac")
        if not _mac_ok(dst_mac):
            reasons.append("bad_inner_dst_mac")
        ethertype = struct.unpack("!H", inner[12:14])[0]
        off = 14
        if ethertype == 0x8100:  # 802.1Q inside VXLAN: must match binding
            if len(inner) < 18:
                reasons.append("truncated_vlan_tag")
            else:
                vlan = struct.unpack("!H", inner[14:16])[0] & 0xFFF
                if spec.get("inner_vlan") != vlan:
                    reasons.append("inner_vlan_vni_mismatch")
                ethertype = struct.unpack("!H", inner[16:18])[0]
                off = 18
        elif spec.get("inner_vlan") is not None:
            reasons.append("inner_vlan_tag_missing")
        if ethertype < 0x0600:
            reasons.append("inner_length_field_not_ethertype")
        if len(inner) <= off:
            reasons.append("empty_inner_payload")

        is_bum = _is_bcast(dst_mac) or _is_mcast(dst_mac)
        if _is_bcast(dst_mac) and not cfg["allow_inner_broadcast"]:
            reasons.append("inner_broadcast_disabled")
        if _is_mcast(dst_mac) and not cfg["allow_inner_multicast"]:
            reasons.append("inner_multicast_disabled")
        if is_bum and not spec.get("allow_bum", True):
            reasons.append("bum_not_allowed_for_vni")
        if (not is_bum and pkt.get("known_unicast") is False
                and not cfg["allow_unknown_unicast_flood"]):
            reasons.append("unknown_unicast_flood_denied")

        key = (vni, bytes(src_mac))
        owner = self.mac_table.get(key)
        if owner is not None and owner != str(src_ip):
            if self._window(self.mac_moves, key, now,
                            cfg["mac_move_window"], cfg["mac_move_max"]):
                reasons.append("mac_move_flap_spoof_suspect")
            elif pkt.get("mac_move_authorized") is not True:
                reasons.append("mac_owned_by_other_vtep_spoof")
        if reasons:
            return False, reasons

        if self._window(self.rate, (vni, str(src_ip)), now,
                        cfg["rate_window"], cfg["rate_max"]):
            return False, ["per_vtep_rate_exceeded"]
        if is_bum and self._window(self.bum, (vni, str(src_ip)), now,
                                   cfg["bum_window"], cfg["bum_max"]):
            return False, ["bum_storm"]
        if cfg["learn_mac"]:
            self.mac_table[key] = str(src_ip)
        return True, []

    def evolve(self):
        """Mutation attacks; all must be sealed (rejected), good frame passes."""
        base = dict(src_ip="10.0.0.1", dst_ip="10.0.0.2", src_port=50000,
                    dst_port=4789, udp_checksum_present=True, fragmented=False,
                    underlay_encrypted=True, known_unicast=True, tenant="t1")
        dst = bytes.fromhex("001122334455"); src = bytes.fromhex("66778899aabb")
        good_inner = ethernet(dst, src)
        attacks = []
        def atk(name, raw=None, **kw):
            p = dict(base); p.update(kw)
            p["raw"] = raw if raw is not None else build(vni=100, inner=good_inner)
            attacks.append((name, p))
        atk("wrong_vni_tenant_escape", build(vni=200, inner=good_inner))
        atk("vni_zero", build(vni=0, inner=good_inner))
        atk("i_flag_absent", build(flags=0x00, inner=good_inner))
        atk("reserved_bits", build(flags=0x88, inner=good_inner))
        atk("reserved_bytes", build(reserved1=1, inner=good_inner))
        atk("gpe_smuggle", build(flags=0x0A, inner=good_inner))
        atk("gbp_smuggle", build(flags=0x0C, inner=good_inner))
        atk("rogue_vtep", src_ip="10.0.0.99")
        atk("tenant_mismatch", tenant="t2")
        atk("unencrypted_underlay", underlay_encrypted=False)
        atk("fragmented", fragmented=True)
        atk("no_checksum", udp_checksum_present=False)
        atk("bad_port", dst_port=8472)
        atk("low_entropy_port", src_port=4789)
        atk("src_mac_broadcast", build(inner=ethernet(dst, b"\xff" * 6)))
        atk("src_mac_multicast", build(inner=ethernet(dst, bytes.fromhex("01005e000001"))))
        atk("vlan_mismatch", build(inner=ethernet(dst, src, vlan=7)))
        atk("unknown_unicast_flood", known_unicast=False)
        atk("multicast_group_wrong", dst_ip="239.1.1.9")
        atk("short_frame", b"\x08\x00\x00")
        leaked = []
        for name, p in attacks:
            ok, _ = VxlanGuard(self.cfg).validate(p, now=1000)
            if ok:
                leaked.append(name)
        ok, why = VxlanGuard(self.cfg).validate(
            dict(base, raw=build(vni=100, inner=good_inner)), now=1000)
        return {"attacks": len(attacks), "leaked": leaked,
                "good_passes": ok, "good_reasons": why,
                "sealed": not leaked and ok}

def _cfg(**over):
    cfg = {"vnis": {100: {"tenant": "t1", "vteps": {"10.0.0.1", "10.0.0.3"},
                          "multicast": "239.1.1.1", "allow_bum": True,
                          "inner_vlan": None}}}
    cfg.update(over); return cfg

def _pkt(raw=None, **kw):
    dst = bytes.fromhex("001122334455"); src = bytes.fromhex("66778899aabb")
    p = dict(src_ip="10.0.0.1", dst_ip="10.0.0.2", src_port=50000,
             dst_port=4789, udp_checksum_present=True, fragmented=False,
             underlay_encrypted=True, known_unicast=True, tenant="t1",
             raw=raw if raw is not None else build(vni=100, inner=ethernet(dst, src)))
    p.update(kw); return p

def selftest():
    n = passed = 0
    def check(name, cond):
        nonlocal n, passed; n += 1; passed += bool(cond)
        if not cond: print("FAIL", name)
    g = VxlanGuard(_cfg())
    check("good", g.validate(_pkt(), now=1)[0])
    check("evolve_sealed", VxlanGuard(_cfg()).evolve()["sealed"])
    check("disabled_fail_closed", not VxlanGuard(_cfg(enabled=False)).validate(_pkt())[0])
    check("no_allowlist_fail_closed",
          not VxlanGuard(_cfg(vnis={100: {"tenant": "t1", "vteps": set()}})).validate(_pkt())[0])
    # MAC spoof: learned from .1, then claimed by .3 without authorization
    g2 = VxlanGuard(_cfg()); g2.validate(_pkt(), now=1)
    check("mac_spoof_other_vtep", not g2.validate(_pkt(src_ip="10.0.0.3"), now=2)[0])
    check("mac_move_authorized", g2.validate(
        _pkt(src_ip="10.0.0.3", mac_move_authorized=True), now=3)[0])
    # BUM storm cap from config
    g3 = VxlanGuard(_cfg(bum_max=2))
    braw = build(vni=100, inner=ethernet(b"\xff" * 6, bytes.fromhex("66778899aabb")))
    res = [g3.validate(_pkt(raw=braw), now=10)[0] for _ in range(3)]
    check("bum_storm_capped", res == [True, True, False])
    # raising bum_max in config lifts cap (thresholds not hard-coded)
    g4 = VxlanGuard(_cfg(bum_max=10))
    check("bum_cap_config", all(g4.validate(_pkt(raw=braw), now=10)[0] for _ in range(3)))
    # correct multicast group passes, BUM-disabled VNI rejects broadcast
    check("mcast_group_ok", VxlanGuard(_cfg()).validate(
        _pkt(raw=braw, dst_ip="239.1.1.1"), now=1)[0])
    cfg = _cfg(); cfg["vnis"][100]["allow_bum"] = False
    check("bum_disabled_vni", not VxlanGuard(cfg).validate(_pkt(raw=braw), now=1)[0])
    # inner VLAN binding
    cfg = _cfg(); cfg["vnis"][100]["inner_vlan"] = 7
    dst = bytes.fromhex("001122334455"); src = bytes.fromhex("66778899aabb")
    check("vlan_bound_ok", VxlanGuard(cfg).validate(
        _pkt(raw=build(vni=100, inner=ethernet(dst, src, vlan=7))), now=1)[0])
    check("vlan_bound_missing_rejected", not VxlanGuard(cfg).validate(_pkt(), now=1)[0])
    # oversize frame
    big = build(vni=100, inner=ethernet(dst, src, payload=b"\x00" * 10000))
    check("oversize_rejected", not VxlanGuard(_cfg()).validate(_pkt(raw=big), now=1)[0])
    print(f"vxlan_code selftest {passed}/{n}")
    return 0 if passed == n else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
