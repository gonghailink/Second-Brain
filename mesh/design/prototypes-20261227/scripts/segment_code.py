#!/usr/bin/env python3
"""Segment Routing (SRv6/SR-MPLS) guard (local preparation, not deployed).

Fail-closed validation before a segment-routed packet/policy may be
accepted: trusted-interface-only SRH insertion (customer source routing
rejected), exact locator->tenant binding, function allowlist, SRH wire
bounds and Segments-Left discipline, HMAC TLV requirement, loop/stack
caps, SR-MPLS SRGB/label discipline, and SR Policy candidate-path
validation (color/endpoint binding, disjointness, bandwidth/delay
bounds from config). Thresholds come from config, never hard-coded
policy. sellable=0, charging=false, true_number_flipped=false.
"""
import ipaddress, struct
from collections import defaultdict, deque

DEFAULT_CFG = {
    "enabled": True,
    # locator prefix -> {"tenant": str, "functions": {int,...}|None}
    "locators": {},
    "trusted_interfaces": set(),     # interfaces allowed to carry SRH in
    "allow_customer_srh": False,     # source routing from customers: dead
    "require_hmac_tlv": True,
    "hmac_key_ids": set(),           # allowlisted HMAC key ids (ids only)
    "max_segments": 10,
    "max_srh_bytes": 1024,
    "allow_padding_tlv": True,
    "allowed_tlv_types": {1, 4, 5},  # Ingress, Opaque, HMAC (RFC 8754)
    "max_tag": 0xFFFF,
    # SR-MPLS
    "srgb_base": 16000, "srgb_size": 8000,
    "max_label_stack": 10,
    "allow_entropy_label": True,
    "entropy_label": 7,
    "reserved_labels": set(range(16)),
    "min_ttl": 1,
    "allowed_exp": set(range(8)),
    # SR Policy
    "policies": {},  # (color, endpoint) -> {"tenant":str,"min_bw":num,"max_delay":num}
    "max_candidate_paths": 8,
    "require_disjoint_backup": False,
    "rate_window": 10, "rate_max": 10000,  # packets per ingress interface
}

# Well-known SRv6 endpoint function codes (local registry subset).
FUNCTIONS = {0x0001: "End", 0x0002: "End.X", 0x0003: "End.T",
             0x0011: "End.DX4", 0x0012: "End.DX6", 0x0013: "End.DT4",
             0x0014: "End.DT6", 0x0015: "End.DT46", 0x0021: "End.B6.Encaps",
             0x0022: "End.B6.Encaps.Red", 0x0031: "End.AM"}

def build_srh(segments, segments_left=None, next_header=41, tag=0, flags=0,
              tlvs=b""):
    """Build an SRH (test/helper). segments in wire order (last first)."""
    segs = [ipaddress.IPv6Address(s).packed for s in segments]
    if segments_left is None:
        segments_left = len(segs) - 1
    body = struct.pack("!BBBBH", next_header, 0, 4, segments_left,
                       len(segs) - 1) + bytes([flags & 0xFF]) + struct.pack("!H", tag)
    # fix layout: nh, extlen, type, segleft, lastentry, flags, tag = 8B
    body = struct.pack("!BBBBBBH", next_header, 0, 4, segments_left,
                       len(segs) - 1, flags & 0xFF, tag)
    raw = body + b"".join(segs) + tlvs
    extlen = (len(raw) // 8) - 1
    return raw[:1] + bytes([extlen]) + raw[2:]

def tlv(t, value):
    return bytes([t, len(value)]) + value

def hmac_tlv(key_id=1, mac=b"\x11" * 32):
    return tlv(5, struct.pack("!H", key_id) + b"\x00\x00" + mac)

class SegmentGuard:
    def __init__(self, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self._rate = defaultdict(deque)
        self._locators = []
        for prefix, spec in (self.cfg.get("locators") or {}).items():
            try:
                net = ipaddress.ip_network(prefix)
            except ValueError:
                continue
            if isinstance(net, ipaddress.IPv6Network):
                self._locators.append((net, spec or {}))

    def _rate_ok(self, key, now):
        q = self._rate[key]
        w = self.cfg["rate_window"]
        while q and q[0] <= now - w:
            q.popleft()
        if len(q) >= self.cfg["rate_max"]:
            return False
        q.append(now)
        return True

    def _locator_of(self, sid):
        best = None
        for net, spec in self._locators:
            if sid in net and (best is None or net.prefixlen > best[0].prefixlen):
                best = (net, spec)
        return best

    def check_sid(self, sid, tenant=None):
        """Return (ok, reason, function_code). SID = locator+function+args."""
        try:
            addr = ipaddress.IPv6Address(sid)
        except (ValueError, TypeError):
            return False, "bad_sid", None
        if addr.is_unspecified or addr.is_loopback or addr.is_multicast \
                or addr.is_link_local or addr.is_site_local:
            return False, "sid_not_global", None
        found = self._locator_of(addr)
        if not found:
            return False, "locator_not_allowlisted", None
        net, spec = found
        if tenant is not None and spec.get("tenant") != tenant:
            return False, "tenant_mismatch", None
        # function = 16 bits right after locator
        shift = 128 - net.prefixlen - 16
        if shift < 0:
            return False, "locator_too_long_for_function", None
        func = (int(addr) >> shift) & 0xFFFF
        allowed = spec.get("functions")
        if allowed is not None and func not in allowed:
            return False, "function_not_allowlisted", func
        if func not in FUNCTIONS:
            return False, "unknown_function", func
        return True, "ok", func

    def check_srh(self, raw, interface=None, tenant=None, now=0,
                  from_customer=False, outer_dst=None):
        c = self.cfg
        if c.get("enabled") is not True:
            return False, "disabled_fail_closed"
        if from_customer and not c["allow_customer_srh"]:
            return False, "customer_source_routing_rejected"
        if interface not in (c.get("trusted_interfaces") or set()):
            return False, "untrusted_interface_srh"
        if not isinstance(raw, (bytes, bytearray)) or len(raw) < 8:
            return False, "srh_too_short"
        if len(raw) > c["max_srh_bytes"] or len(raw) % 8:
            return False, "srh_size"
        nh, extlen, rtype, seg_left, last_entry, flags, tag = struct.unpack(
            "!BBBBBBH", raw[:8])
        if rtype != 4:
            return False, "routing_type_not_srh"
        if (extlen + 1) * 8 != len(raw):
            return False, "extlen_mismatch"
        nseg = last_entry + 1
        if nseg > c["max_segments"]:
            return False, "segment_stack_too_deep"
        if seg_left > last_entry:
            return False, "segments_left_beyond_list"
        if tag > c["max_tag"]:
            return False, "tag_out_of_range"
        if flags & 0xF8:  # only low flag bits defined; reserved must be 0
            return False, "reserved_flags_set"
        seg_bytes = raw[8:8 + 16 * nseg]
        if len(seg_bytes) < 16 * nseg:
            return False, "segment_list_truncated"
        segments = [ipaddress.IPv6Address(seg_bytes[i*16:(i+1)*16])
                    for i in range(nseg)]
        # active segment must be outer destination (RFC 8754 processing)
        if outer_dst is not None:
            try:
                if ipaddress.IPv6Address(outer_dst) != segments[seg_left]:
                    return False, "active_segment_not_outer_dst"
            except ValueError:
                return False, "bad_outer_dst"
        seen = set()
        for sid in segments:
            if sid in seen:
                return False, "segment_loop_repeated_sid"
            seen.add(sid)
            ok, reason, _ = self.check_sid(str(sid), tenant=tenant)
            if not ok:
                return False, f"sid:{reason}"
        # TLV walk with strict bounds
        off = 8 + 16 * nseg
        hmac_seen = False
        while off < len(raw):
            if off + 2 > len(raw):
                return False, "tlv_truncated"
            t, ln = raw[off], raw[off + 1]
            if t == 0:  # Pad1 is single byte in some encodings; treat len form
                if not c["allow_padding_tlv"]:
                    return False, "padding_tlv_rejected"
            elif t not in c["allowed_tlv_types"]:
                return False, "tlv_type_not_allowlisted"
            if off + 2 + ln > len(raw):
                return False, "tlv_overrun"
            val = raw[off + 2:off + 2 + ln]
            if t == 5:
                if ln < 4:
                    return False, "hmac_tlv_short"
                key_id = struct.unpack("!H", val[:2])[0]
                if key_id not in (c.get("hmac_key_ids") or set()):
                    return False, "hmac_key_not_allowlisted"
                if len(val) < 36:
                    return False, "hmac_mac_too_short"
                hmac_seen = True
            off += 2 + ln
            # TLVs are not 8-aligned individually; final pad handled by size
            if off < len(raw) and raw[off:off+1] == b"\x00" and off + 1 == len(raw):
                off += 1
        if c["require_hmac_tlv"] and not hmac_seen:
            return False, "hmac_tlv_required"
        if not self._rate_ok(("srh", interface), now):
            return False, "rate_exceeded"
        return True, "ok"

    def check_label_stack(self, labels, tenant=None):
        """labels: list of (label, exp, s_bit, ttl) top-first."""
        c = self.cfg
        if c.get("enabled") is not True:
            return False, "disabled_fail_closed"
        if not labels or len(labels) > c["max_label_stack"]:
            return False, "label_stack_depth"
        base, size = c["srgb_base"], c["srgb_size"]
        for i, entry in enumerate(labels):
            try:
                label, exp, s_bit, ttl = entry
            except (TypeError, ValueError):
                return False, "bad_label_entry"
            last = i == len(labels) - 1
            if bool(s_bit) != last:
                return False, "s_bit_mismatch"
            if ttl < c["min_ttl"]:
                return False, "ttl_expired"
            if exp not in c["allowed_exp"]:
                return False, "exp_not_allowed"
            if label in c["reserved_labels"]:
                if label == c["entropy_label"] and c["allow_entropy_label"]:
                    if last:
                        return False, "entropy_label_at_bottom"
                    continue
                return False, "reserved_label"
            if not (base <= label < base + size):
                return False, "label_outside_srgb"
        return True, "ok"

    def check_policy(self, color, endpoint, tenant, candidate_paths):
        """candidate_paths: [{preference, segments:[sid], bw, delay, disjoint_group}]"""
        c = self.cfg
        if c.get("enabled") is not True:
            return False, "disabled_fail_closed"
        spec = (c.get("policies") or {}).get((color, endpoint))
        if spec is None:
            return False, "policy_not_registered"
        if spec.get("tenant") != tenant:
            return False, "policy_tenant_mismatch"
        if not candidate_paths or len(candidate_paths) > c["max_candidate_paths"]:
            return False, "candidate_path_count"
        prefs = [p.get("preference") for p in candidate_paths]
        if len(set(prefs)) != len(prefs):
            return False, "duplicate_preference"
        groups = set()
        for p in candidate_paths:
            segs = p.get("segments") or []
            if not segs or len(segs) > c["max_segments"]:
                return False, "path_segment_count"
            if len(set(segs)) != len(segs):
                return False, "path_loop"
            for sid in segs:
                ok, reason, _ = self.check_sid(sid, tenant=tenant)
                if not ok:
                    return False, f"path_sid:{reason}"
            if p.get("bw", 0) < spec.get("min_bw", 0):
                return False, "bandwidth_below_policy"
            if p.get("delay", 10**9) > spec.get("max_delay", 10**9):
                return False, "delay_above_policy"
            g = p.get("disjoint_group")
            if g is not None:
                if g in groups and c["require_disjoint_backup"]:
                    return False, "backup_not_disjoint"
                groups.add(g)
        if c["require_disjoint_backup"] and len(candidate_paths) < 2:
            return False, "disjoint_backup_required"
        return True, "ok"

def _cfg(**over):
    cfg = {
        "locators": {
            "2001:db8:1::/48": {"tenant": "t1", "functions": {1, 2, 0x13, 0x14, 0x15}},
            "2001:db8:2::/48": {"tenant": "t2", "functions": {1, 0x13}},
        },
        "trusted_interfaces": {"core0"},
        "hmac_key_ids": {1},
        "policies": {(100, "2001:db8:9::1"): {"tenant": "t1", "min_bw": 1000, "max_delay": 50}},
    }
    cfg.update(over)
    return cfg

# SID helper: locator 2001:db8:1::/48 + function in next 16 bits
def sid(loc_last, func, args=0):
    return f"2001:db8:{loc_last}:{func:x}::{args:x}" if args else f"2001:db8:{loc_last}:{func:x}::"

def evolve():
    g = SegmentGuard(_cfg())
    good = build_srh([sid(1, 0x13), sid(1, 1)], tlvs=_pad(hmac_tlv()))
    attacks = []
    def add(name, fn):
        try:
            ok, _ = fn()
        except Exception:
            ok = False
        attacks.append((name, not ok))
    add("customer_srh", lambda: g.check_srh(good, "core0", "t1", from_customer=True))
    add("untrusted_iface", lambda: g.check_srh(good, "cust0", "t1"))
    add("no_hmac", lambda: g.check_srh(build_srh([sid(1, 1)]), "core0", "t1"))
    add("bad_hmac_key", lambda: g.check_srh(build_srh([sid(1, 1)], tlvs=_pad(hmac_tlv(9))), "core0", "t1"))
    add("cross_tenant_sid", lambda: g.check_srh(build_srh([sid(2, 1)], tlvs=_pad(hmac_tlv())), "core0", "t1"))
    add("unknown_locator", lambda: g.check_srh(build_srh([sid(7, 1)], tlvs=_pad(hmac_tlv())), "core0", "t1"))
    add("bad_function", lambda: g.check_srh(build_srh([sid(1, 0x99)], tlvs=_pad(hmac_tlv())), "core0", "t1"))
    add("loop_sid", lambda: g.check_srh(build_srh([sid(1, 1), sid(1, 1)], tlvs=_pad(hmac_tlv())), "core0", "t1"))
    add("segleft_beyond", lambda: g.check_srh(build_srh([sid(1, 1)], segments_left=5, tlvs=_pad(hmac_tlv())), "core0", "t1"))
    add("wrong_outer_dst", lambda: g.check_srh(good, "core0", "t1", outer_dst=sid(1, 2)))
    add("reserved_flags", lambda: g.check_srh(build_srh([sid(1, 1)], flags=0x80, tlvs=_pad(hmac_tlv())), "core0", "t1"))
    add("bad_tlv_type", lambda: g.check_srh(build_srh([sid(1, 1)], tlvs=_pad(tlv(99, b"abcd") + hmac_tlv())), "core0", "t1"))
    add("deep_stack", lambda: g.check_srh(build_srh([sid(1, 1, i) for i in range(1, 13)], tlvs=_pad(hmac_tlv())), "core0", "t1"))
    add("label_outside_srgb", lambda: g.check_label_stack([(100, 0, 1, 64)]))
    add("reserved_label", lambda: g.check_label_stack([(3, 0, 1, 64)]))
    add("s_bit_wrong", lambda: g.check_label_stack([(16001, 0, 1, 64), (16002, 0, 1, 64)]))
    add("ttl_zero", lambda: g.check_label_stack([(16001, 0, 1, 0)]))
    add("policy_unregistered", lambda: g.check_policy(999, "2001:db8:9::1", "t1",
        [{"preference": 1, "segments": [sid(1, 1)], "bw": 2000, "delay": 10}]))
    add("policy_low_bw", lambda: g.check_policy(100, "2001:db8:9::1", "t1",
        [{"preference": 1, "segments": [sid(1, 1)], "bw": 10, "delay": 10}]))
    add("policy_cross_tenant", lambda: g.check_policy(100, "2001:db8:9::1", "t1",
        [{"preference": 1, "segments": [sid(2, 1)], "bw": 2000, "delay": 10}]))
    add("disabled", lambda: SegmentGuard(_cfg(enabled=1)).check_srh(good, "core0", "t1"))
    leaked = [n for n, blocked in attacks if not blocked]
    return {"attacks": len(attacks), "blocked": len(attacks) - len(leaked),
            "leaked": leaked, "sealed": not leaked}

def _pad(tlvs):
    pad = (-(8 + 16 + len(tlvs))) % 8  # only exact for 1-seg; generic pad below
    # pad to 8-byte boundary for arbitrary segment counts handled by caller
    # using PadN TLV type 4 is opaque here; use zero bytes via padding tlv 0
    total = len(tlvs)
    # caller builds with nseg unknown here; pad tlvs itself to multiple of 8
    # minus header+segments which are multiples of 8, so pad tlvs to mult of 8
    p = (-total) % 8
    if p == 1:
        return tlvs + b"\x00"
    if p >= 2:
        return tlvs + bytes([0, p - 2]) + b"\x00" * (p - 2)
    return tlvs

def selftest():
    checks = []
    def chk(name, cond):
        checks.append((name, bool(cond)))
    g = SegmentGuard(_cfg())
    good1 = build_srh([sid(1, 0x13)], tlvs=_pad(hmac_tlv()))
    chk("valid_srh", g.check_srh(good1, "core0", "t1", outer_dst=sid(1, 0x13))[0])
    good2 = build_srh([sid(1, 0x13), sid(1, 1)], tlvs=_pad(hmac_tlv()))
    chk("valid_two_seg", g.check_srh(good2, "core0", "t1")[0])
    chk("customer_rejected", not g.check_srh(good1, "core0", "t1", from_customer=True)[0])
    chk("untrusted_rejected", not g.check_srh(good1, "cust0", "t1")[0])
    chk("no_hmac_rejected", not g.check_srh(build_srh([sid(1, 1)]), "core0", "t1")[0])
    chk("cross_tenant_rejected", not g.check_srh(
        build_srh([sid(2, 1)], tlvs=_pad(hmac_tlv())), "core0", "t1")[0])
    chk("sid_function", g.check_sid(sid(1, 0x13), "t1")[2] == 0x13)
    chk("label_stack_ok", g.check_label_stack([(16001, 5, 0, 64), (7, 0, 0, 64), (24000 - 1, 0, 1, 64)])[0])
    chk("label_outside_srgb", not g.check_label_stack([(100, 0, 1, 64)])[0])
    chk("policy_ok", g.check_policy(100, "2001:db8:9::1", "t1",
        [{"preference": 200, "segments": [sid(1, 1), sid(1, 0x13)], "bw": 5000, "delay": 20}])[0])
    chk("policy_delay_rejected", not g.check_policy(100, "2001:db8:9::1", "t1",
        [{"preference": 1, "segments": [sid(1, 1)], "bw": 5000, "delay": 999}])[0])
    # config-driven threshold: raise max_segments allows deeper stack
    deep = build_srh([sid(1, 1, i) for i in range(1, 13)], tlvs=_pad(hmac_tlv()))
    chk("deep_rejected_default", not g.check_srh(deep, "core0", "t1")[0])
    g2 = SegmentGuard(_cfg(max_segments=16))
    chk("deep_allowed_by_config", g2.check_srh(deep, "core0", "t1")[0])
    ev = evolve()
    chk("evolve_sealed", ev["sealed"] and ev["attacks"] >= 20)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"segment_code selftest {passed}/{len(checks)} evolve={ev}")
    print("sellable=0 charging=false true_number_flipped=false local_preparation=true")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
