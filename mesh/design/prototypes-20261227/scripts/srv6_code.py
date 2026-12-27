#!/usr/bin/env python3
"""SRv6 / SRH guard (local preparation, not deployed).

Fail-closed validation before an SRv6 packet may be processed:
RFC 8402 ingress filtering (SRH / local SIDs from untrusted external
interfaces are dropped), exact local-SID table binding (locator /
function / argument structure, behaviour, flavour, tenant/VRF/table/
adjacency), strict SRH wire parsing (Routing Type 4, lengths, segment
list bounds, TLV walk), segment-list hygiene (trusted locators only,
no loops, depth cap), HMAC TLV policy with injected verifier hook
(no hook = fail-closed, never claim verified), decapsulation inner
anti-spoofing, and per-source rate limits. Thresholds from config.
sellable=0, charging=false, true_number_flipped=false.
"""
import hashlib, hmac, ipaddress, struct
from collections import defaultdict, deque

BEHAVIOURS = {"End", "End.X", "End.T", "End.DT4", "End.DT6", "End.DT46",
              "End.DX4", "End.DX6", "End.B6", "End.B6.Encaps"}
DECAP = {"End.DT4", "End.DT6", "End.DT46", "End.DX4", "End.DX6"}
DEFAULT_CFG = {
    "enabled": True,
    # sid str -> {"behaviour":..., "tenant":..., "vrf":..., "table":...,
    #             "adjacency":..., "flavours": {"PSP","USD"},
    #             "locator_len":48, "function_len":16, "argument_len":0}
    "local_sids": {},
    "trusted_locators": [],          # prefixes; every segment must be inside
    "trusted_sources": [],           # prefixes allowed to source SRv6
    "trusted_interfaces": [],        # interface names allowed to receive SRH
    "max_segments": 8,
    "allow_segment_repeat": False,
    "require_hmac": True,
    "hmac_key_ids": [],              # allowlisted key ids (ints)
    "hmac_verify": None,             # hook(key_id, covered_bytes, mac)->bool
    "allowed_tags": None,            # None = any tag; else set of ints
    "allowed_next_headers": {4, 41, 6, 17, 58},
    "allow_nested_srh": False,
    "allow_documentation": False,    # lab only
    "rate_window": 10, "rate_max": 10000,   # per source
    "min_hop_limit": 1,
}

def _ip(s):
    try:
        return ipaddress.ip_address(s)
    except Exception:
        return None

def _in(ip, prefixes):
    for p in prefixes or []:
        try:
            if ip in ipaddress.ip_network(p, strict=False):
                return True
        except Exception:
            continue
    return False

def _bad_addr(ip, cfg):
    if ip is None or ip.version != 6:
        return True
    if (ip.is_unspecified or ip.is_loopback or ip.is_multicast
            or ip.is_link_local or ip.is_site_local):
        return True
    if ip.is_reserved and not cfg.get("allow_documentation"):
        return True
    # documentation 2001:db8::/32, 3fff::/20
    if not cfg.get("allow_documentation"):
        if ip in ipaddress.ip_network("2001:db8::/32"):
            return True
        if ip in ipaddress.ip_network("3fff::/20"):
            return True
    return False

def build_srh(segments, segments_left=None, next_header=41, flags=0, tag=0,
              tlvs=b"", routing_type=4):
    """segments in visit order [first,...,final]; wire stores reversed."""
    wire = list(reversed(segments))
    last = len(wire) - 1
    if segments_left is None:
        segments_left = last
    body = b"".join(ipaddress.ip_address(s).packed for s in wire) + tlvs
    pad = (-len(body)) % 8
    body += b"\x00" * pad          # Pad1 zeros
    hdr_len = (8 + len(body)) // 8 - 1
    return struct.pack("!BBBBBBH", next_header, hdr_len, routing_type,
                       segments_left, last, flags, tag) + body

def hmac_tlv(key_id, mac=b"\x11" * 32):
    # Type=5 (HMAC), Length, Reserved(1), D(1bit)+KeyID(31bit), HMAC(32)
    val = struct.pack("!BI", 0, key_id & 0x7FFFFFFF) + mac
    return struct.pack("!BB", 5, len(val)) + val

class Srv6Guard:
    def __init__(self, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.rate = defaultdict(deque)

    def parse_srh(self, raw):
        """Return (dict, reasons). Strict wire walk, no partial trust."""
        r = []
        if not isinstance(raw, (bytes, bytearray)) or len(raw) < 8:
            return None, ["srh_too_short"]
        raw = bytes(raw)
        if len(raw) % 8:
            r.append("srh_not_8_aligned")
        nh, hdr_len, rtype, sl, last, flags, tag = struct.unpack("!BBBBBBH", raw[:8])
        total = (hdr_len + 1) * 8
        if total != len(raw):
            r.append("srh_length_mismatch")
        if rtype != 4:
            r.append("routing_type_not_srh")
        seg_bytes = (last + 1) * 16
        if 8 + seg_bytes > total or 8 + seg_bytes > len(raw):
            r.append("segment_list_overruns_srh")
            return None, r
        total = min(total, len(raw))
        segs_wire = [str(ipaddress.ip_address(raw[8 + i * 16:8 + (i + 1) * 16]))
                     for i in range(last + 1)]
        # TLV walk over remainder
        tlvs, off = [], 8 + seg_bytes
        while off < total:
            t = raw[off]
            if t == 0:                      # Pad1
                tlvs.append((0, b"")); off += 1; continue
            if off + 2 > total:
                r.append("tlv_truncated"); break
            ln = raw[off + 1]
            if off + 2 + ln > total:
                r.append("tlv_overruns_srh"); break
            tlvs.append((t, raw[off + 2:off + 2 + ln]))
            off += 2 + ln
        if off != total:
            r.append("tlv_walk_mismatch")
        return {"next_header": nh, "segments_left": sl, "last_entry": last,
                "flags": flags, "tag": tag, "segments_wire": segs_wire,
                "segments": list(reversed(segs_wire)), "tlvs": tlvs,
                "raw": raw}, r

    def validate(self, pkt, now=0):
        """pkt: interface, interface_trust('trusted_core'|'untrusted_external'),
        src, dst (active SID), srh(bytes|None), hop_limit,
        inner{src,dst,tenant,has_srh}|None, flavour('PSP'|'USD'|None),
        adjacency/table/vrf claimed by forwarding plane (checked vs table)."""
        cfg, reasons = self.cfg, []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(pkt, dict):
            return False, ["bad_packet"]
        src, dst = _ip(pkt.get("src")), _ip(pkt.get("dst"))
        if _bad_addr(src, cfg):
            reasons.append("bad_source")
        if _bad_addr(dst, cfg):
            reasons.append("bad_destination_sid")
        if pkt.get("hop_limit", 64) < cfg["min_hop_limit"]:
            reasons.append("hop_limit_exhausted")
        # RFC 8402 ingress filtering: untrusted side never injects SRH/SIDs
        trust = pkt.get("interface_trust")
        if trust != "trusted_core" or pkt.get("interface") not in (cfg["trusted_interfaces"] or []):
            reasons.append("untrusted_ingress_srh_dropped")
        if src is not None and not _in(src, cfg["trusted_sources"]):
            reasons.append("source_not_trusted")
        if dst is not None and not _in(dst, cfg["trusted_locators"]):
            reasons.append("destination_outside_trusted_locator")
        # active SID must be an exact local SID with bound behaviour
        entry = (cfg["local_sids"] or {}).get(str(dst)) if dst else None
        if entry is None:
            reasons.append("sid_not_local_exact")
            entry = {}
        beh = entry.get("behaviour")
        if beh not in BEHAVIOURS:
            reasons.append("behaviour_not_allowlisted")
        flavour = pkt.get("flavour")
        if flavour is not None and flavour not in (entry.get("flavours") or set()):
            reasons.append("flavour_not_bound_to_sid")
        # SID structure: locator/function/argument lengths must tile 128 bits
        ll = entry.get("locator_len", 48); fl = entry.get("function_len", 16)
        al = entry.get("argument_len", 0)
        if ll + fl + al > 128 or ll < 8 or fl < 1:
            reasons.append("sid_structure_invalid")
        if al == 0 and dst is not None and ll + fl < 128:
            tail = int(dst) & ((1 << (128 - ll - fl)) - 1)
            if tail != 0:
                reasons.append("sid_argument_must_be_zero")
        # bound forwarding objects cannot be swapped by the packet
        for field in ("adjacency", "table", "vrf", "tenant"):
            if field in pkt and pkt[field] != entry.get(field):
                reasons.append(f"{field}_not_bound_to_sid")
        if beh == "End.X" and not entry.get("adjacency"):
            reasons.append("endx_without_adjacency")
        if beh == "End.T" and entry.get("table") is None:
            reasons.append("endt_without_table")
        if beh in DECAP and not entry.get("vrf"):
            reasons.append("decap_without_vrf")
        # SRH presence policy
        raw = pkt.get("srh")
        srh = None
        if raw is None:
            if beh not in DECAP and flavour != "USD":
                reasons.append("srh_missing_for_behaviour")
        else:
            srh, pr = self.parse_srh(raw)
            reasons += pr
        if srh:
            sl, last = srh["segments_left"], srh["last_entry"]
            segs = srh["segments"]
            if len(segs) > cfg["max_segments"]:
                reasons.append("segment_depth_exceeded")
            if sl > last:
                reasons.append("segments_left_beyond_last_entry")
            # active segment must be the destination; next segment defined
            idx = len(segs) - 1 - sl
            if 0 <= idx < len(segs) and segs[idx] != str(dst):
                reasons.append("active_segment_not_destination")
            for s in segs:
                sip = _ip(s)
                if _bad_addr(sip, cfg):
                    reasons.append("bad_segment_address"); break
                if not _in(sip, cfg["trusted_locators"]):
                    reasons.append("segment_outside_trusted_locator"); break
            if not cfg["allow_segment_repeat"] and len(set(segs)) != len(segs):
                reasons.append("segment_loop_repeat")
            for a, b in zip(segs, segs[1:]):
                if a == b:
                    reasons.append("consecutive_duplicate_segment"); break
            if srh["flags"] & ~0x40:        # only OAM bit (0x40) defined here
                reasons.append("reserved_srh_flags_set")
            if cfg["allowed_tags"] is not None and srh["tag"] not in cfg["allowed_tags"]:
                reasons.append("tag_not_allowlisted")
            if srh["next_header"] not in cfg["allowed_next_headers"]:
                reasons.append("next_header_not_allowlisted")
            # TLV policy: Pad1/PadN/HMAC only; unknown TLVs rejected
            hmac_seen = False
            for t, val in srh["tlvs"]:
                if t in (0, 4):             # Pad1 / PadN
                    continue
                if t == 5:                  # HMAC
                    hmac_seen = True
                    if len(val) != 1 + 4 + 32:
                        reasons.append("hmac_tlv_bad_length"); continue
                    key_id = struct.unpack("!I", val[1:5])[0] & 0x7FFFFFFF
                    if key_id not in (cfg["hmac_key_ids"] or []):
                        reasons.append("hmac_key_id_not_allowlisted"); continue
                    hook = cfg.get("hmac_verify")
                    if hook is None:
                        reasons.append("hmac_unverified_no_hook_fail_closed")
                    elif not hook(key_id, srh["raw"], val[5:]):
                        reasons.append("hmac_verification_failed")
                    continue
                reasons.append("unknown_srh_tlv")
            if cfg["require_hmac"] and not hmac_seen:
                reasons.append("hmac_required_missing")
            # PSP: SRH removal only at penultimate segment if flavour bound
            if flavour == "PSP" and sl != 1:
                reasons.append("psp_not_penultimate")
        # decapsulation inner anti-spoofing / tenant binding
        inner = pkt.get("inner")
        if beh in DECAP:
            if not isinstance(inner, dict):
                reasons.append("decap_inner_missing")
            else:
                isrc, idst = _ip(inner.get("src")), _ip(inner.get("dst"))
                if isrc is None or idst is None:
                    reasons.append("decap_inner_bad_address")
                if inner.get("tenant") != entry.get("tenant"):
                    reasons.append("decap_tenant_mismatch")
                prefixes = entry.get("inner_prefixes") or []
                if prefixes and isrc is not None and not _in(isrc, prefixes):
                    reasons.append("decap_inner_source_spoof")
                if inner.get("has_srh") and not cfg["allow_nested_srh"]:
                    reasons.append("nested_srh_rejected")
        elif inner is not None and isinstance(inner, dict) and inner.get("has_srh") \
                and not cfg["allow_nested_srh"]:
            reasons.append("nested_srh_rejected")
        # per-source rate limit (only counts otherwise-plausible packets)
        if src is not None and not reasons:
            q = self.rate[str(src)]
            while q and q[0] <= now - cfg["rate_window"]:
                q.popleft()
            q.append(now)
            if len(q) > cfg["rate_max"]:
                reasons.append("source_rate_exceeded")
        return (not reasons), reasons

def _cfg(**over):
    cfg = {
        "local_sids": {
            "2400:3200:1::1": {"behaviour": "End", "tenant": "t1",
                               "locator_len": 48, "function_len": 16, "argument_len": 64},
            "2400:3200:2::1": {"behaviour": "End.DT6", "tenant": "t1", "vrf": "vrf1",
                               "flavours": {"USD"}, "locator_len": 48,
                               "function_len": 16, "argument_len": 64,
                               "inner_prefixes": ["2400:4000::/32"]},
            "2400:3200:1::2": {"behaviour": "End.X", "tenant": "t1",
                               "adjacency": "eth1", "flavours": {"PSP"},
                               "locator_len": 48, "function_len": 16, "argument_len": 64},
        },
        "trusted_locators": ["2400:3200::/32"],
        "trusted_sources": ["2400:3200::/32"],
        "trusted_interfaces": ["core0"],
        "hmac_key_ids": [7],
        "hmac_verify": lambda kid, raw, mac: hmac.compare_digest(mac, b"\x11" * 32),
        "allowed_tags": {0, 100},
    }
    cfg.update(over)
    return cfg

def _pkt(**over):
    segs = ["2400:3200:1::1", "2400:3200:2::1"]
    p = {"interface": "core0", "interface_trust": "trusted_core",
         "src": "2400:3200:9::1", "dst": segs[0], "hop_limit": 64,
         "srh": build_srh(segs, tlvs=hmac_tlv(7))}
    p.update(over)
    return p

def evolve():
    """Mutation attacks; every one must be rejected (sealed, leaked=0)."""
    attacks = []
    def add(name, pkt, cfg=None):
        attacks.append((name, pkt, cfg))
    add("external_ingress", _pkt(interface_trust="untrusted_external"))
    add("unknown_interface", _pkt(interface="wan0"))
    add("untrusted_source", _pkt(src="2400:9999::1"))
    add("sid_not_local", _pkt(dst="2400:3200:1::99",
        srh=build_srh(["2400:3200:1::99", "2400:3200:2::1"], tlvs=hmac_tlv(7))))
    add("segment_outside_locator", _pkt(
        srh=build_srh(["2400:3200:1::1", "2400:7777::1"], tlvs=hmac_tlv(7))))
    add("segment_loop", _pkt(srh=build_srh(
        ["2400:3200:1::1", "2400:3200:2::1", "2400:3200:1::1"], tlvs=hmac_tlv(7))))
    add("depth_bomb", _pkt(srh=build_srh(
        [f"2400:3200:{i}::1" for i in range(1, 12)], tlvs=hmac_tlv(7))),
        _cfg(max_segments=4))
    add("sl_beyond_last", _pkt(srh=build_srh(
        ["2400:3200:1::1", "2400:3200:2::1"], segments_left=5, tlvs=hmac_tlv(7))))
    add("active_not_dst", _pkt(dst="2400:3200:2::1"))
    add("routing_type_0", _pkt(srh=build_srh(
        ["2400:3200:1::1", "2400:3200:2::1"], routing_type=0, tlvs=hmac_tlv(7))))
    add("hmac_missing", _pkt(srh=build_srh(["2400:3200:1::1", "2400:3200:2::1"])))
    add("hmac_bad_mac", _pkt(srh=build_srh(
        ["2400:3200:1::1", "2400:3200:2::1"], tlvs=hmac_tlv(7, b"\x22" * 32))))
    add("hmac_bad_key", _pkt(srh=build_srh(
        ["2400:3200:1::1", "2400:3200:2::1"], tlvs=hmac_tlv(99))))
    add("hmac_no_hook", _pkt(), _cfg(hmac_verify=None))
    add("unknown_tlv", _pkt(srh=build_srh(
        ["2400:3200:1::1", "2400:3200:2::1"],
        tlvs=struct.pack("!BB", 99, 4) + b"abcd" + hmac_tlv(7))))
    add("reserved_flags", _pkt(srh=build_srh(
        ["2400:3200:1::1", "2400:3200:2::1"], flags=0xFF, tlvs=hmac_tlv(7))))
    add("bad_tag", _pkt(srh=build_srh(
        ["2400:3200:1::1", "2400:3200:2::1"], tag=555, tlvs=hmac_tlv(7))))
    add("truncated_srh", _pkt(srh=_pkt()["srh"][:-8]))
    add("flavour_unbound", _pkt(flavour="PSP"))
    add("adjacency_swap", _pkt(dst="2400:3200:1::2", adjacency="eth9",
        srh=build_srh(["2400:3200:1::2", "2400:3200:2::1"], tlvs=hmac_tlv(7))))
    add("decap_tenant_spoof", _pkt(dst="2400:3200:2::1", srh=None, flavour="USD",
        inner={"src": "2400:4000::5", "dst": "2400:4000::6",
               "tenant": "evil", "has_srh": False}))
    add("decap_inner_spoof", _pkt(dst="2400:3200:2::1", srh=None, flavour="USD",
        inner={"src": "2400:8888::5", "dst": "2400:4000::6",
               "tenant": "t1", "has_srh": False}))
    add("nested_srh", _pkt(dst="2400:3200:2::1", srh=None, flavour="USD",
        inner={"src": "2400:4000::5", "dst": "2400:4000::6",
               "tenant": "t1", "has_srh": True}))
    add("multicast_sid", _pkt(dst="ff02::1"))
    add("loopback_source", _pkt(src="::1"))
    add("guard_off", _pkt(), _cfg(enabled=False))
    leaked = []
    for name, pkt, cfg in attacks:
        ok, _ = Srv6Guard(cfg or _cfg()).validate(pkt, now=1000)
        if ok:
            leaked.append(name)
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked}

def selftest():
    checks = []
    def chk(name, cond):
        checks.append((name, bool(cond)))
    g = Srv6Guard(_cfg())
    ok, r = g.validate(_pkt(), now=1000)
    chk("legal_end", ok and not r)
    # final decap with USD, inner bound
    ok, _ = g.validate(_pkt(dst="2400:3200:2::1", srh=None, flavour="USD",
        inner={"src": "2400:4000::5", "dst": "2400:4000::6",
               "tenant": "t1", "has_srh": False}), now=1001)
    chk("legal_decap_usd", ok)
    # End.X with bound adjacency + PSP at penultimate
    ok, _ = g.validate(_pkt(dst="2400:3200:1::2", adjacency="eth1", flavour="PSP",
        srh=build_srh(["2400:3200:1::2", "2400:3200:2::1"], tlvs=hmac_tlv(7))),
        now=1002)
    chk("legal_endx_psp", ok)
    # config thresholds not hard-coded: raise depth cap admits longer list
    segs = ["2400:3200:1::1"] + [f"2400:3200:{i}::1" for i in range(3, 9)] \
           + ["2400:3200:2::1"]
    p = _pkt(srh=build_srh(segs, tlvs=hmac_tlv(7)))
    chk("depth_cap_blocks", not Srv6Guard(_cfg(max_segments=4)).validate(p)[0])
    chk("depth_cap_configurable", Srv6Guard(_cfg(max_segments=16)).validate(p)[0])
    # rate limit configurable
    g2 = Srv6Guard(_cfg(rate_max=2, rate_window=60))
    res = [g2.validate(_pkt(), now=2000)[0] for _ in range(3)]
    chk("rate_limit", res == [True, True, False])
    # SRH parse round-trip
    srh, pr = g.parse_srh(_pkt()["srh"])
    chk("parse_roundtrip", not pr and srh["segments"] ==
        ["2400:3200:1::1", "2400:3200:2::1"] and srh["segments_left"] == 1)
    ev = evolve()
    chk("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    chk("evolve_count", ev["attacks"] >= 20)
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(f"{'PASS' if c else 'FAIL'} {name}")
    print(f"srv6_code selftest {passed}/{len(checks)} "
          f"evolve {ev['attacks']} attacks leaked={len(ev['leaked'])} "
          f"sellable=0 charging=false true_number_flipped=false")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
