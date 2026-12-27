#!/usr/bin/env python3
"""BGP route-announcement guard (local preparation, not deployed).

Fail-closed validation of inbound BGP announcements before they may enter
a RIB: peer/AS allowlists, bogon and martian prefixes, prefix-length
bounds, RPKI ROA origin validation, AS-path sanity (loops, private ASNs,
path length, first-hop peer AS), next-hop binding, community hygiene,
more-specific hijack detection against ROAs, route-leak (valley-free)
shape, per-peer prefix caps and flap damping. Thresholds come from
config, never hard-coded acceptance. sellable=0, charging=false.
"""
import ipaddress

DEFAULT_CFG = {
    "enabled": True,
    "peer_asns": {64500, 64501},          # configured eBGP peers
    "local_asn": 65000,
    "max_path_len": 32,
    "max_prefixes_per_peer": 1000,
    "v4_min_len": 8, "v4_max_len": 24,
    "v6_min_len": 12, "v6_max_len": 48,
    "allow_default_route": False,
    "allow_private_asn_in_path": False,
    "require_roa": True,                  # unknown origin rejected
    "flap_window": 60, "flap_max": 5,    # withdrawals+announces per prefix
    "allowed_communities": None,          # None = strip unknown, keep known shape
    "transit_asns": set(),                # ASNs allowed to provide transit (leak check)
}

BOGONS_V4 = [ipaddress.ip_network(n) for n in (
    "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8",
    "169.254.0.0/16", "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24",
    "192.88.99.0/24", "192.168.0.0/16", "198.18.0.0/15", "198.51.100.0/24",
    "203.0.113.0/24", "224.0.0.0/4", "240.0.0.0/4", "255.255.255.255/32")]
BOGONS_V6 = [ipaddress.ip_network(n) for n in (
    "::/128", "::1/128", "::ffff:0:0/96", "64:ff9b::/96", "100::/64",
    "2001::/32", "2001:2::/48", "2001:db8::/32", "2001:10::/28",
    "fc00::/7", "fe80::/10", "ff00::/8")]

def _is_bogon(net):
    bogons = BOGONS_V4 if net.version == 4 else BOGONS_V6
    return any(net.subnet_of(b) or b.subnet_of(net) and net.prefixlen <= b.prefixlen
               for b in bogons if b.version == net.version)

def _private_asn(asn):
    return 64512 <= asn <= 65534 or 4200000000 <= asn <= 4294967294

class BgpGuard:
    def __init__(self, cfg=None, roas=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        # roas: list of (prefix_str, max_len, origin_asn)
        self.roas = []
        for pfx, max_len, origin in (roas or []):
            self.roas.append((ipaddress.ip_network(pfx), int(max_len), int(origin)))
        self.peer_counts = {}
        self.flap = {}  # (peer_asn, prefix) -> [timestamps]

    def _roa_state(self, net, origin):
        """valid / invalid / notfound per RFC 6811."""
        covering = [(n, ml, o) for (n, ml, o) in self.roas
                    if n.version == net.version and net.subnet_of(n)]
        if not covering:
            return "notfound"
        for n, ml, o in covering:
            if o == origin and net.prefixlen <= ml:
                return "valid"
        return "invalid"

    def validate(self, ann, now=0):
        """ann: dict(peer_asn, prefix, as_path, next_hop, origin_asn?,
        communities?, peer_ip?, withdraw?). Returns (ok, reasons)."""
        cfg = self.cfg
        reasons = []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(ann, dict):
            return False, ["bad_announcement"]
        peer = ann.get("peer_asn")
        if peer not in cfg["peer_asns"]:
            reasons.append("peer_not_allowlisted")
        try:
            net = ipaddress.ip_network(ann.get("prefix", ""), strict=True)
        except Exception:
            return False, reasons + ["bad_prefix"]
        if net.prefixlen == 0 and not cfg["allow_default_route"]:
            reasons.append("default_route_rejected")
        lo, hi = ((cfg["v4_min_len"], cfg["v4_max_len"]) if net.version == 4
                  else (cfg["v6_min_len"], cfg["v6_max_len"]))
        if not (lo <= net.prefixlen <= hi):
            reasons.append("prefix_length_out_of_bounds")
        if _is_bogon(net):
            reasons.append("bogon_prefix")
        path = ann.get("as_path")
        if not isinstance(path, (list, tuple)) or not path:
            reasons.append("empty_as_path")
            path = []
        if len(path) > cfg["max_path_len"]:
            reasons.append("as_path_too_long")
        if any(not isinstance(a, int) or isinstance(a, bool) or a <= 0 or a > 4294967295
               for a in path):
            reasons.append("bad_asn_in_path")
        if cfg["local_asn"] in path:
            reasons.append("as_loop_local_asn")
        if len(set(path)) != len(path):
            # prepending repeats are legal only as consecutive duplicates
            collapsed = [a for i, a in enumerate(path) if i == 0 or a != path[i - 1]]
            if len(set(collapsed)) != len(collapsed):
                reasons.append("as_loop")
        if path and peer is not None and path[0] != peer:
            reasons.append("first_hop_not_peer_asn")
        if not cfg["allow_private_asn_in_path"] and any(
                _private_asn(a) for a in path if isinstance(a, int)):
            reasons.append("private_asn_in_path")
        origin = ann.get("origin_asn", path[-1] if path else None)
        if path and origin != path[-1]:
            reasons.append("origin_mismatch_path_tail")
        # RPKI origin validation; invalid always rejected, notfound per policy
        if origin is not None:
            state = self._roa_state(net, origin)
            if state == "invalid":
                reasons.append("rpki_invalid")
            elif state == "notfound" and cfg["require_roa"]:
                reasons.append("rpki_notfound_rejected")
        # next-hop must be a global unicast address, not the prefix itself
        try:
            nh = ipaddress.ip_address(ann.get("next_hop", ""))
            if nh.is_private or nh.is_loopback or nh.is_link_local or nh.is_multicast \
               or nh.is_unspecified or nh.is_reserved:
                reasons.append("next_hop_not_global")
            if nh.version != net.version:
                reasons.append("next_hop_family_mismatch")
        except Exception:
            reasons.append("bad_next_hop")
        # communities: shape ASN:value, strip/flag privileged well-known abuse
        for c in ann.get("communities") or []:
            if not isinstance(c, str) or c.count(":") != 1:
                reasons.append("bad_community_shape"); break
            a, _, v = c.partition(":")
            if not (a.isdigit() and v.isdigit()):
                reasons.append("bad_community_shape"); break
            if int(a) == cfg["local_asn"]:
                reasons.append("community_forges_local_asn"); break
        # route leak: a non-transit ASN in the middle providing transit
        if cfg["transit_asns"] and len(path) > 2:
            for a in path[1:-1]:
                if a not in cfg["transit_asns"]:
                    reasons.append("route_leak_non_transit_middle"); break
        # per-peer prefix cap
        if peer is not None and not ann.get("withdraw"):
            if self.peer_counts.get(peer, 0) >= cfg["max_prefixes_per_peer"]:
                reasons.append("peer_prefix_cap_exceeded")
        # flap damping
        key = (peer, str(net))
        hist = [t for t in self.flap.get(key, []) if now - t < cfg["flap_window"]]
        if len(hist) >= cfg["flap_max"]:
            reasons.append("flap_damped")
        ok = not reasons
        if ok:
            hist.append(now); self.flap[key] = hist
            if not ann.get("withdraw"):
                self.peer_counts[peer] = self.peer_counts.get(peer, 0) + 1
        return ok, reasons

def evolve():
    """Mutation attacks; every one must be rejected (sealed, leaked=0)."""
    roas = [("203.0.113.0/24", 24, 64500), ("198.51.100.0/24", 24, 64501),
            ("2001:db8::/32", 48, 64500)]
    # note: documentation prefixes are bogons here, use global space instead
    roas = [("45.33.0.0/16", 24, 64500), ("91.198.0.0/16", 24, 64501),
            ("2606:4700::/32", 48, 64500)]
    g = BgpGuard(roas=roas)
    base = {"peer_asn": 64500, "prefix": "45.33.10.0/24",
            "as_path": [64500], "next_hop": "45.33.0.1"}
    attacks = [
        ("hijack_wrong_origin", {**base, "as_path": [64500, 64501]}),
        ("more_specific_hijack", {**base, "prefix": "45.33.10.128/25"}),
        ("bogon_private", {**base, "prefix": "10.0.0.0/8"}),
        ("default_route", {**base, "prefix": "0.0.0.0/0"}),
        ("unknown_peer", {**base, "peer_asn": 64999, "as_path": [64999]}),
        ("as_loop", {**base, "as_path": [64500, 64501, 64500]}),
        ("local_asn_loop", {**base, "as_path": [64500, 65000]}),
        ("first_hop_spoof", {**base, "as_path": [64501]}),
        ("private_asn_path", {**base, "as_path": [64500, 64512]}),
        ("rpki_notfound", {**base, "prefix": "45.34.0.0/16"}),
        ("bad_next_hop_private", {**base, "next_hop": "192.168.1.1"}),
        ("community_forge", {**base, "communities": ["65000:666"]}),
        ("too_specific_v6", {"peer_asn": 64500, "prefix": "2606:4700::/64",
                             "as_path": [64500], "next_hop": "2606:4700::1"}),
        ("origin_mismatch", {**base, "origin_asn": 64501}),
        ("empty_path", {**base, "as_path": []}),
        ("host_route_v4", {**base, "prefix": "45.33.10.1/32"}),
    ]
    leaked = []
    for name, ann in attacks:
        ok, _ = g.validate(ann, now=1000)
        if ok:
            leaked.append(name)
    good, _ = BgpGuard(roas=roas).validate(base, now=1000)
    return {"sealed": not leaked and good, "leaked": len(leaked),
            "leaked_names": leaked, "attacks": len(attacks), "good_accepted": good}

def selftest():
    roas = [("45.33.0.0/16", 24, 64500), ("91.198.0.0/16", 24, 64501),
            ("2606:4700::/32", 48, 64500)]
    base = {"peer_asn": 64500, "prefix": "45.33.10.0/24",
            "as_path": [64500], "next_hop": "45.33.0.1"}
    checks = []
    def chk(name, cond): checks.append((name, bool(cond)))
    g = BgpGuard(roas=roas)
    chk("good_v4", g.validate(base, now=0)[0])
    chk("good_v6", BgpGuard(roas=roas).validate(
        {"peer_asn": 64500, "prefix": "2606:4700:1::/48",
         "as_path": [64500], "next_hop": "2606:4700::1"}, now=0)[0])
    chk("prepend_ok", BgpGuard(roas=roas).validate(
        {**base, "as_path": [64500, 64500]}, now=0)[0])
    chk("disabled_fail_closed", not BgpGuard({"enabled": False}, roas).validate(base)[0])
    chk("hijack_rejected", not BgpGuard(roas=roas).validate(
        {**base, "as_path": [64500, 64501]})[0])
    chk("bogon_rejected", not BgpGuard(roas=roas).validate(
        {**base, "prefix": "172.16.0.0/12"})[0])
    chk("default_rejected", not BgpGuard(roas=roas).validate(
        {**base, "prefix": "0.0.0.0/0"})[0])
    chk("unknown_peer", not BgpGuard(roas=roas).validate(
        {**base, "peer_asn": 64999, "as_path": [64999]})[0])
    chk("loop_rejected", not BgpGuard(roas=roas).validate(
        {**base, "as_path": [64500, 64501, 64500]})[0])
    chk("rpki_notfound_policy", not BgpGuard(roas=roas).validate(
        {**base, "prefix": "45.34.0.0/16"})[0])
    chk("rpki_notfound_allowed_when_off", BgpGuard(
        {"require_roa": False}, roas).validate({**base, "prefix": "45.34.0.0/16"})[0])
    # config-driven cap: change limit changes outcome (not hard-coded)
    g2 = BgpGuard({"max_prefixes_per_peer": 1}, roas)
    g2.validate(base, now=0)
    chk("peer_cap_config", not g2.validate(
        {**base, "prefix": "45.33.11.0/24"}, now=0)[0])
    # flap damping
    g3 = BgpGuard({"flap_max": 2}, roas)
    g3.validate(base, now=0); g3.validate(base, now=1)
    chk("flap_damped", not g3.validate(base, now=2)[0])
    chk("flap_recovers_after_window", g3.validate(base, now=1000)[0])
    ev = evolve()
    chk("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS" if ok else "FAIL"), name)
    print(f"{passed}/{len(checks)} evolve_attacks={ev['attacks']} leaked={ev['leaked']} "
          f"sellable=0 charging=false")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
