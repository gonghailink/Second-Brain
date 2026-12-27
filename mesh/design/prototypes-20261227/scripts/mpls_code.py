#!/usr/bin/env python3
"""MPLS label-plane guard (local preparation, not deployed).

Fail-closed validation of inbound MPLS packets and LDP label bindings
before anything may be label-switched: trusted-interface allowlist
(customer-facing ports never accept labels), exact (interface, label)
binding lookup -- unknown labels drop, never forward -- reserved-label
discipline (implicit-null never on the wire, explicit-null family and
position, router-alert / GAL / entropy-label shape), S-bit and stack
depth, TTL expiry, TC allowlist, VPN tenant/VRF isolation between
outer transport and inner service labels, FEC bogon rejection, and
LDP peer/auth/GTSM/binding-churn control. Thresholds come from
config, never hard-coded acceptance. sellable=0, charging=false,
true_number_flipped=false.
"""
import ipaddress

DEFAULT_CFG = {
    "enabled": True,
    "trusted_interfaces": {"core-1", "core-2"},   # label-accepting ports
    "max_stack_depth": 5,
    "max_packet_bytes": 9000,
    "min_forward_ttl": 2,          # top TTL 0/1 expires here, never forward
    "allowed_tc": set(range(8)),
    "allow_explicit_null": False,
    "allow_router_alert": False,
    "allow_gal": False,            # generic associated channel (OAM)
    "allow_entropy": True,
    "allow_private_next_hop": False,
    "ldp_peers": {"45.33.32.254"},    # replaced by real peer set in config
    "require_ldp_auth": True,
    "require_gtsm_ttl255": True,
    "max_bindings_per_peer": 1000,
    "binding_window": 60, "binding_max_changes": 50,
    "allow_default_fec": False,
}

# RFC 3032 / 7274 reserved labels 0..15
RESERVED = {
    0: "ipv4_explicit_null", 1: "router_alert", 2: "ipv6_explicit_null",
    3: "implicit_null", 7: "entropy_label_indicator",
    13: "gal", 14: "oam_alert", 15: "extension",
}
LABEL_MAX = (1 << 20) - 1

BOGONS = [ipaddress.ip_network(n) for n in (
    "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8",
    "169.254.0.0/16", "172.16.0.0/12", "192.168.0.0/16",
    "198.18.0.0/15", "224.0.0.0/4", "240.0.0.0/4",
    "::/128", "::1/128", "fc00::/7", "fe80::/10", "ff00::/8")]


def _is_bogon(net):
    return any(net.version == b.version and
               (net.subnet_of(b) or (b.subnet_of(net)
                                     and net.prefixlen <= b.prefixlen))
               for b in BOGONS)


def parse_shim(word):
    """One 32-bit RFC 3032 shim header -> dict, or None if malformed."""
    if not isinstance(word, int) or isinstance(word, bool):
        return None
    if word < 0 or word > 0xFFFFFFFF:
        return None
    return {"label": word >> 12, "tc": (word >> 9) & 0x7,
            "s": (word >> 8) & 0x1, "ttl": word & 0xFF}


def make_shim(label, tc=0, s=0, ttl=64):
    return ((label & LABEL_MAX) << 12) | ((tc & 7) << 9) | \
           ((s & 1) << 8) | (ttl & 0xFF)


class MplsGuard:
    def __init__(self, cfg=None, bindings=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        # bindings: list of dict(in_interface, in_label, action,
        #   out_label?, next_hop?, fec?, vrf?, family?)
        self.bindings = {}
        for b in (bindings or []):
            self.bindings[(b["in_interface"], int(b["in_label"]))] = dict(b)
        self.peer_binding_count = {}
        self.binding_changes = {}   # peer -> [timestamps]

    # -- packet plane -------------------------------------------------
    def validate_packet(self, pkt):
        """pkt: dict(interface, stack=[shim words or entry dicts],
        payload_family?, tenant?, size?). Returns (ok, reasons)."""
        cfg = self.cfg
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(pkt, dict):
            return False, ["bad_packet"]
        reasons = []
        iface = pkt.get("interface")
        if iface not in cfg["trusted_interfaces"]:
            # label spoofing from customer/untrusted port: hard drop
            return False, ["untrusted_interface_label_spoof"]
        stack_raw = pkt.get("stack")
        if not isinstance(stack_raw, list) or not stack_raw:
            return False, ["empty_label_stack"]
        if len(stack_raw) > cfg["max_stack_depth"]:
            reasons.append("stack_too_deep")
        size = pkt.get("size")
        if size is not None and (not isinstance(size, int) or size <= 0
                                 or size > cfg["max_packet_bytes"]):
            reasons.append("bad_packet_size")

        stack = []
        for entry in stack_raw:
            e = parse_shim(entry) if isinstance(entry, int) else entry
            if not isinstance(e, dict):
                return False, ["bad_shim_entry"]
            stack.append(e)

        for i, e in enumerate(stack):
            label, tc, s, ttl = (e.get("label"), e.get("tc"),
                                 e.get("s"), e.get("ttl"))
            last = i == len(stack) - 1
            if not all(isinstance(v, int) and not isinstance(v, bool)
                       for v in (label, tc, s, ttl)):
                reasons.append("shim_field_type")
                continue
            if not 0 <= label <= LABEL_MAX:
                reasons.append("label_out_of_range")
            if tc not in cfg["allowed_tc"]:
                reasons.append("tc_not_allowed")
            if s not in (0, 1) or (s == 1) != last:
                reasons.append("s_bit_shape")   # exactly bottom has S=1
            if ttl == 0:
                reasons.append("ttl_zero")
            if i == 0 and ttl < cfg["min_forward_ttl"]:
                reasons.append("ttl_expires_here")
            kind = RESERVED.get(label)
            if kind == "implicit_null":
                reasons.append("implicit_null_on_wire")  # never transmitted
            elif kind in ("ipv4_explicit_null", "ipv6_explicit_null"):
                fam = 4 if label == 0 else 6
                if not cfg["allow_explicit_null"]:
                    reasons.append("explicit_null_not_allowed")
                if not last:
                    reasons.append("explicit_null_not_bottom")
                if pkt.get("payload_family") not in (None, fam):
                    reasons.append("explicit_null_family_mismatch")
            elif kind == "router_alert":
                if not cfg["allow_router_alert"]:
                    reasons.append("router_alert_not_allowed")
                if last:
                    reasons.append("router_alert_bottom_no_payload_label")
            elif kind == "gal":
                if not cfg["allow_gal"]:
                    reasons.append("gal_not_allowed")
                if not last:
                    reasons.append("gal_not_bottom")
                if pkt.get("payload_family") not in (None, "ach"):
                    reasons.append("gal_payload_not_ach")
            elif kind == "entropy_label_indicator":
                if not cfg["allow_entropy"]:
                    reasons.append("entropy_not_allowed")
                if last:
                    reasons.append("eli_without_entropy_label")
                elif isinstance(stack[i + 1].get("label"), int) and \
                        stack[i + 1]["label"] < 16:
                    reasons.append("entropy_label_reserved")
            elif label < 16:
                reasons.append("reserved_label_unknown")  # 4-6,8-12,14,15

        if reasons:
            return False, sorted(set(reasons))

        top = stack[0]["label"]
        binding = self.bindings.get((iface, top))
        if binding is None:
            # unknown label: drop, never best-effort forward (hijack/leak)
            return False, ["unknown_label_no_binding"]
        action = binding.get("action")
        if action not in ("swap", "pop", "php"):
            reasons.append("bad_binding_action")
        if action == "swap":
            out = binding.get("out_label")
            if not isinstance(out, int) or not 16 <= out <= LABEL_MAX:
                reasons.append("swap_to_reserved_or_bad_label")
        if action in ("pop", "php") and binding.get("out_label") not in (None, 3):
            reasons.append("pop_with_out_label")
        # tenant/VRF isolation: inner service label belongs to one tenant
        vrf = binding.get("vrf")
        if vrf is not None and pkt.get("tenant") != vrf:
            reasons.append("vrf_tenant_mismatch")
        fam = binding.get("family")
        if fam is not None and pkt.get("payload_family") not in (None, fam):
            reasons.append("binding_family_mismatch")
        fec = binding.get("fec")
        if fec:
            try:
                net = ipaddress.ip_network(fec)
                if net.prefixlen == 0 and not cfg["allow_default_fec"]:
                    reasons.append("default_fec_not_allowed")
                elif _is_bogon(net):
                    reasons.append("bogon_fec")
            except ValueError:
                reasons.append("bad_fec")
        nh = binding.get("next_hop")
        if nh:
            try:
                addr = ipaddress.ip_address(nh)
                if (addr.is_private or addr.is_loopback or addr.is_multicast
                        or addr.is_link_local or addr.is_unspecified) \
                        and not cfg["allow_private_next_hop"]:
                    reasons.append("next_hop_not_global")
            except ValueError:
                reasons.append("bad_next_hop")
        return (not reasons), sorted(set(reasons))

    # -- LDP control plane ---------------------------------------------
    def validate_ldp(self, msg, now=0):
        """msg: dict(peer, auth?, ttl?, fec, label, withdraw?).
        Returns (ok, reasons)."""
        cfg = self.cfg
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(msg, dict):
            return False, ["bad_ldp_msg"]
        reasons = []
        peer = msg.get("peer")
        if peer not in cfg["ldp_peers"]:
            return False, ["ldp_peer_not_allowlisted"]
        if cfg["require_ldp_auth"] and msg.get("auth") is not True:
            reasons.append("ldp_unauthenticated")
        if cfg["require_gtsm_ttl255"] and msg.get("ttl") != 255:
            reasons.append("gtsm_ttl_not_255")
        label = msg.get("label")
        if not isinstance(label, int) or isinstance(label, bool):
            reasons.append("bad_label")
        elif label == 3:
            pass  # implicit-null is legal in advertisements only
        elif label in (0, 2):
            if not cfg["allow_explicit_null"]:
                reasons.append("explicit_null_not_allowed")
        elif not 16 <= label <= LABEL_MAX:
            reasons.append("reserved_label_advertised")
        fec = msg.get("fec")
        try:
            net = ipaddress.ip_network(fec)
            if net.prefixlen == 0 and not cfg["allow_default_fec"]:
                reasons.append("default_fec_not_allowed")
            elif _is_bogon(net):
                reasons.append("bogon_fec")
        except (ValueError, TypeError):
            reasons.append("bad_fec")
        if reasons:
            return False, sorted(set(reasons))
        # binding churn / exhaustion control, only count clean messages
        changes = [t for t in self.binding_changes.get(peer, [])
                   if now - t < cfg["binding_window"]]
        if len(changes) >= cfg["binding_max_changes"]:
            return False, ["binding_churn_rate"]
        count = self.peer_binding_count.get(peer, 0)
        if not msg.get("withdraw") and count >= cfg["max_bindings_per_peer"]:
            return False, ["binding_table_full"]
        changes.append(now)
        self.binding_changes[peer] = changes
        self.peer_binding_count[peer] = max(
            0, count + (-1 if msg.get("withdraw") else 1))
        return True, []

    # -- evolution face -------------------------------------------------
    def evolve(self):
        """Mutation attacks; every one must be sealed (rejected)."""
        base = {"interface": "core-1", "payload_family": 4, "size": 500,
                "stack": [make_shim(100, s=1, ttl=64)]}
        attacks = []

        def pkt(name, **kw):
            p = dict(base)
            p.update(kw)
            attacks.append((name, lambda p=p: self.validate_packet(p)[0]))

        pkt("customer_port_label_spoof", interface="cust-1")
        pkt("unknown_label_hijack", stack=[make_shim(999, s=1, ttl=64)])
        pkt("implicit_null_on_wire", stack=[make_shim(3, s=1, ttl=64)])
        pkt("explicit_null_unconfigured", stack=[make_shim(0, s=1, ttl=64)])
        pkt("router_alert_unconfigured",
            stack=[make_shim(1, ttl=64), make_shim(100, s=1, ttl=64)])
        pkt("gal_unconfigured",
            stack=[make_shim(100, ttl=64), make_shim(13, s=1, ttl=64)])
        pkt("unknown_reserved_label", stack=[make_shim(5, s=1, ttl=64)])
        pkt("s_bit_missing", stack=[make_shim(100, s=0, ttl=64)])
        pkt("s_bit_mid_stack",
            stack=[make_shim(100, s=1, ttl=64), make_shim(200, s=1, ttl=64)])
        pkt("stack_bomb", stack=[make_shim(100 + i, ttl=64) for i in range(6)]
            + [make_shim(200, s=1, ttl=64)])
        pkt("ttl_zero", stack=[make_shim(100, s=1, ttl=0)])
        pkt("ttl_expires", stack=[make_shim(100, s=1, ttl=1)])
        pkt("eli_without_el", stack=[make_shim(7, s=1, ttl=64)])
        pkt("eli_reserved_el",
            stack=[make_shim(100, ttl=64), make_shim(7, ttl=64),
                   make_shim(3, s=1, ttl=64)])
        pkt("vpn_tenant_cross", tenant="tenant-b",
            stack=[make_shim(300, s=1, ttl=64)])
        pkt("oversize_packet", size=99999)
        pkt("empty_stack", stack=[])
        pkt("family_mismatch", payload_family=6)
        ldp = {"peer": "45.33.32.254", "auth": True, "ttl": 255,
               "fec": "45.33.32.0/24", "label": 100}
        for name, kw in [
                ("ldp_unknown_peer", {"peer": "203.0.113.9"}),
                ("ldp_no_auth", {"auth": False}),
                ("ldp_gtsm_bypass", {"ttl": 64}),
                ("ldp_bogon_fec", {"fec": "10.0.0.0/8"}),
                ("ldp_default_fec", {"fec": "0.0.0.0/0"}),
                ("ldp_reserved_label", {"label": 1}),
                ("ldp_label_overflow", {"label": LABEL_MAX + 1})]:
            m = dict(ldp)
            m.update(kw)
            attacks.append((name, lambda m=m: self.validate_ldp(m)[0]))
        leaked = [name for name, fn in attacks if fn()]
        return {"attacks": len(attacks), "leaked": leaked,
                "sealed": not leaked}


def _guard(cfg=None):
    bindings = [
        {"in_interface": "core-1", "in_label": 100, "action": "swap",
         "out_label": 101, "next_hop": "45.33.32.1",
         "fec": "45.33.32.0/24", "family": 4},
        {"in_interface": "core-1", "in_label": 200, "action": "pop",
         "next_hop": "45.33.32.2", "family": 4},
        {"in_interface": "core-1", "in_label": 300, "action": "swap",
         "out_label": 301, "next_hop": "45.33.32.3",
         "vrf": "tenant-a", "family": 4},
    ]
    c = {"ldp_peers": {"45.33.32.254"}}
    if cfg:
        c.update(cfg)
    return MplsGuard(c, bindings)


def selftest():
    g = _guard()
    checks = []

    def ok(name, cond):
        checks.append((name, bool(cond)))

    base = {"interface": "core-1", "payload_family": 4, "size": 500,
            "stack": [make_shim(100, s=1, ttl=64)]}
    ok("legit_swap", g.validate_packet(base)[0])
    ok("legit_pop_php", g.validate_packet(
        dict(base, stack=[make_shim(200, s=1, ttl=64)]))[0])
    ok("legit_vpn_tenant", g.validate_packet(
        dict(base, tenant="tenant-a",
             stack=[make_shim(300, s=1, ttl=64)]))[0])
    ok("legit_two_label_stack", g.validate_packet(
        dict(base, stack=[make_shim(100, ttl=64),
                          make_shim(200, s=1, ttl=64)]))[0])
    ok("legit_entropy", g.validate_packet(
        dict(base, stack=[make_shim(100, ttl=64), make_shim(7, ttl=64),
                          make_shim(4242, s=1, ttl=64)]))[0])
    ok("shim_roundtrip", parse_shim(make_shim(12345, tc=5, s=1, ttl=9)) ==
       {"label": 12345, "tc": 5, "s": 1, "ttl": 9})
    ok("disabled_fail_closed", not _guard({"enabled": False})
       .validate_packet(base)[0])
    ok("enabled_not_strict_true", not _guard({"enabled": 1})
       .validate_packet(base)[0])
    # config is not hard-coded: raising stack cap / allowing explicit-null
    deep = dict(base, stack=[make_shim(100, ttl=64)]
                + [make_shim(200 + i, ttl=64) for i in range(5)]
                + [make_shim(300, s=1, ttl=64)])
    ok("deep_stack_rejected_default", not g.validate_packet(deep)[0])
    ok("deep_stack_allowed_by_config",
       _guard({"max_stack_depth": 8}).validate_packet(deep)[0])
    en = dict(base, stack=[make_shim(100, ttl=64), make_shim(0, s=1, ttl=64)])
    ok("explicit_null_rejected_default", not g.validate_packet(en)[0])
    ok("explicit_null_allowed_by_config",
       _guard({"allow_explicit_null": True}).validate_packet(en)[0])
    # LDP legitimate + implicit-null advertisement + churn cap via config
    ldp = {"peer": "45.33.32.254", "auth": True, "ttl": 255,
           "fec": "45.33.32.0/24", "label": 100}
    ok("legit_ldp", g.validate_ldp(ldp, now=0)[0])
    ok("ldp_implicit_null_advertised",
       g.validate_ldp(dict(ldp, label=3), now=1)[0])
    churn = _guard({"binding_max_changes": 2})
    churn.validate_ldp(ldp, now=0)
    churn.validate_ldp(ldp, now=1)
    ok("ldp_churn_capped", not churn.validate_ldp(ldp, now=2)[0])
    ev = _guard().evolve()
    ok("evolve_all_sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(("PASS " if c else "FAIL ") + name)
    print(f"mpls_code selftest {passed}/{len(checks)} "
          f"evolve_attacks={ev['attacks']} leaked={len(ev['leaked'])} "
          f"sellable=0 charging=false true_number_flipped=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
