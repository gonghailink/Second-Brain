#!/usr/bin/env python3
"""EVPN control-plane guard (local preparation, not deployed).

Fail-closed validation before an EVPN route (RFC 7432 types 1-4,
RFC 9136 type 5) may be imported: peer/next-hop pinning, route-target
tenant isolation, RD/RT shape, ESI discipline, MAC/IP advertisement
anti-hijack (mobility sequence, sticky MAC, duplicate-MAC and flap
damping), mass-withdraw and route-churn rate gates, IMET/PMSI and
DF-election sanity, label/VNI tenant binding, bogon/default-prefix
rejection and split-horizon loop rejection. Thresholds come from
config, never hard-coded policy. sellable=0, charging=false,
true_number_flipped=false. No real BGP session is touched.
"""
import ipaddress
from collections import defaultdict, deque

DEFAULT_CFG = {
    "enabled": True,
    # peer ip -> {"rts": {rt,...}, "tenant": str}
    "peers": {},
    "local_id": "local-vtep",          # routes originated by us: reject (loop)
    "vni_tenant": {},                  # vni int -> tenant str
    "allowed_types": {1, 2, 3, 4, 5},
    "require_next_hop_is_peer": True,
    "allow_default_prefix": False,
    "allow_private_prefix": True,      # tenant prefixes may be RFC1918
    "prefix_len_v4": (8, 32), "prefix_len_v6": (16, 128),
    "max_ethernet_tag": 4094,          # VLAN-based service; MAX-ET only type1/es
    "esi_types": {0, 1, 2, 3, 4, 5},
    "pmsi_tunnel_types": {"ingress_replication", "assisted_replication"},
    "df_pref_range": (0, 65535),
    "mobility_seq_max": 2**32 - 1,
    "mac_move_window": 60, "mac_move_max": 3,
    "duplicate_window": 180,
    "churn_window": 10, "churn_max": 1000,        # routes per peer
    "mass_withdraw_window": 60, "mass_withdraw_max": 5,
    "imet_window": 10, "imet_max": 100,           # type3 per peer
    "label_range": (16, 1048575),                 # MPLS non-reserved
    "vni_range": (1, 16777215),
}

_CREDENTIAL_KEYS = {"password", "secret", "token", "credential", "private_key", "psk"}

def _parse_rd_rt(value):
    """RD/RT 'admin:assigned' -> (admin, assigned) or None. Admin is an
    ASN (0..4294967295, not 0) or an IPv4 address; assigned fits 32 bits
    (16 when admin is a 4-byte ASN, approximated by the 32-bit cap)."""
    if not isinstance(value, str) or value.count(":") != 1:
        return None
    admin, assigned = value.split(":")
    if not assigned.isdigit() or int(assigned) > 4294967295:
        return None
    if admin.isdigit():
        if not (1 <= int(admin) <= 4294967295):
            return None
    else:
        try:
            ip = ipaddress.ip_address(admin)
        except ValueError:
            return None
        if ip.version != 4 or ip.is_unspecified or ip.is_multicast:
            return None
    return admin, int(assigned)

def _mac_bytes(mac):
    if isinstance(mac, (bytes, bytearray)) and len(mac) == 6:
        return bytes(mac)
    if isinstance(mac, str):
        parts = mac.replace("-", ":").split(":")
        if len(parts) == 6:
            try:
                return bytes(int(p, 16) for p in parts)
            except ValueError:
                return None
    return None

def _esi_bytes(esi):
    if isinstance(esi, (bytes, bytearray)) and len(esi) == 10:
        return bytes(esi)
    if isinstance(esi, str):
        h = esi.replace(":", "").replace("-", "")
        if len(h) == 20:
            try:
                return bytes.fromhex(h)
            except ValueError:
                return None
    return None

def _global_unicast(ip):
    try:
        a = ipaddress.ip_address(ip)
    except (ValueError, TypeError):
        return False
    return not (a.is_unspecified or a.is_multicast or a.is_loopback
                or a.is_link_local or a.is_reserved or a.is_private)

class EvpnGuard:
    def __init__(self, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.mac_table = {}   # (tenant, mac) -> dict(peer, esi, seq, sticky, ts)
        self.mac_moves = defaultdict(deque)
        self.churn = defaultdict(deque)
        self.mass_wd = defaultdict(deque)
        self.imet = defaultdict(deque)
        self.es_table = {}    # esi -> set(originator)

    def _window(self, table, key, now, window, limit):
        q = table[key]
        while q and q[0] <= now - window:
            q.popleft()
        q.append(now)
        return len(q) > limit

    def validate(self, route, now=0):
        """route dict: peer, next_hop, route_type, rd, rts[list], tenant,
        esi, ethernet_tag, mac, ip, prefix, gw_ip, label, vni,
        mobility_seq, sticky, withdraw, ad_scope, originator_ip,
        originator_id, pmsi_tunnel_type, tunnel_id, df_pref."""
        cfg, reasons = self.cfg, []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(route, dict):
            return False, ["bad_route"]
        if _CREDENTIAL_KEYS & {str(k).lower() for k in route}:
            reasons.append("credential_material_in_route")

        peer = route.get("peer")
        spec = (cfg.get("peers") or {}).get(peer)
        if spec is None:
            return False, reasons + ["unknown_peer_no_allowlist"]
        tenant = spec.get("tenant")
        if route.get("tenant") is not None and route.get("tenant") != tenant:
            reasons.append("tenant_claim_mismatch_peer_binding")
        if route.get("originator_id") == cfg["local_id"]:
            reasons.append("split_horizon_own_route_loop")

        nh = route.get("next_hop")
        if not _global_unicast(nh):
            reasons.append("next_hop_not_global_unicast")
        elif cfg["require_next_hop_is_peer"] and nh != peer:
            reasons.append("next_hop_not_peer_hijack")

        rtype = route.get("route_type")
        if rtype not in cfg["allowed_types"]:
            reasons.append("route_type_not_allowed")

        if _parse_rd_rt(route.get("rd")) is None:
            reasons.append("bad_rd_shape")
        rts = route.get("rts")
        if not isinstance(rts, (list, tuple, set)) or not rts:
            reasons.append("rt_absent_no_tenant_isolation")
            rts = []
        else:
            for rt in rts:
                if _parse_rd_rt(rt) is None:
                    reasons.append("bad_rt_shape")
                    break
            if not (set(rts) & set(spec.get("rts") or set())):
                reasons.append("rt_not_imported_for_peer_tenant_escape")

        # Ethernet tag / MAX-ET discipline
        etag = route.get("ethernet_tag", 0)
        if not isinstance(etag, int) or isinstance(etag, bool) or etag < 0:
            reasons.append("bad_ethernet_tag")
        elif etag == 0xFFFFFFFF:
            if not (rtype == 1 and route.get("ad_scope") == "es"):
                reasons.append("max_et_only_per_es_ad")
        elif etag > cfg["max_ethernet_tag"]:
            reasons.append("ethernet_tag_out_of_range")

        # ESI discipline (types 1,2,4 require a real segment id)
        esi = _esi_bytes(route.get("esi")) if route.get("esi") is not None else None
        if rtype in (1, 2, 4):
            if esi is None:
                reasons.append("esi_missing_or_bad_shape")
            elif esi == b"\x00" * 10:
                reasons.append("esi_zero_no_segment")
            elif esi[0] not in cfg["esi_types"]:
                reasons.append("esi_type_unknown")
        elif esi is not None and esi != b"\x00" * 10 and esi[0] not in cfg["esi_types"]:
            reasons.append("esi_type_unknown")

        # Label / VNI tenant binding (types 1,2,5 carry forwarding label)
        label, vni = route.get("label"), route.get("vni")
        if rtype in (1, 2, 5):
            if label is None and vni is None:
                reasons.append("no_label_or_vni")
            if label is not None:
                lo, hi = cfg["label_range"]
                if not isinstance(label, int) or isinstance(label, bool) or not (lo <= label <= hi):
                    reasons.append("label_reserved_or_out_of_range")
            if vni is not None:
                lo, hi = cfg["vni_range"]
                if not isinstance(vni, int) or isinstance(vni, bool) or not (lo <= vni <= hi):
                    reasons.append("vni_out_of_range")
                elif (cfg.get("vni_tenant") or {}).get(vni) != tenant:
                    reasons.append("vni_not_bound_to_peer_tenant")

        withdraw = route.get("withdraw") is True

        # --- per-type checks ---
        mac = None
        if rtype == 1:
            if route.get("ad_scope") not in ("es", "evi"):
                reasons.append("ad_scope_unknown")
            if withdraw:  # mass withdraw of a whole segment: rate-gated
                if self._window(self.mass_wd, peer, now,
                                cfg["mass_withdraw_window"], cfg["mass_withdraw_max"]):
                    reasons.append("mass_withdraw_rate_exceeded")
        elif rtype == 2:
            mac = _mac_bytes(route.get("mac"))
            if mac is None or mac == b"\x00" * 6:
                reasons.append("mac_missing_or_zero")
            elif mac == b"\xff" * 6 or mac[0] & 1:
                reasons.append("mac_broadcast_or_multicast_advertised")
            ip = route.get("ip")
            if ip is not None:
                try:
                    a = ipaddress.ip_address(ip)
                    if a.is_unspecified or a.is_multicast or a.is_loopback or a.is_link_local:
                        reasons.append("mac_ip_binding_bad_ip")
                except (ValueError, TypeError):
                    reasons.append("mac_ip_binding_bad_ip")
            seq = route.get("mobility_seq", 0)
            if not isinstance(seq, int) or isinstance(seq, bool) \
                    or not (0 <= seq <= cfg["mobility_seq_max"]):
                reasons.append("mobility_seq_out_of_range")
                seq = 0
            if mac is not None and not withdraw:
                cur = self.mac_table.get((tenant, mac))
                if cur and (cur["peer"] != peer or cur["esi"] != esi):
                    if cur["sticky"]:
                        reasons.append("sticky_mac_move_hijack")
                    elif seq <= cur["seq"]:
                        # duplicate MAC without mobility progress = hijack/loop
                        if now - cur["ts"] <= cfg["duplicate_window"]:
                            reasons.append("duplicate_mac_no_mobility_progress")
                        else:
                            reasons.append("mobility_seq_rollback")
                    elif self._window(self.mac_moves, (tenant, mac), now,
                                      cfg["mac_move_window"], cfg["mac_move_max"]):
                        reasons.append("mac_move_flap_damped")
                elif cur and seq < cur["seq"]:
                    reasons.append("mobility_seq_rollback")
        elif rtype == 3:
            if not _global_unicast(route.get("originator_ip")):
                reasons.append("imet_originator_not_global")
            if route.get("pmsi_tunnel_type") not in cfg["pmsi_tunnel_types"]:
                reasons.append("pmsi_tunnel_type_not_allowed")
            if route.get("tunnel_id") is None:
                reasons.append("imet_tunnel_id_absent")
            if self._window(self.imet, peer, now, cfg["imet_window"], cfg["imet_max"]):
                reasons.append("imet_flood_rate_exceeded")
        elif rtype == 4:
            if not _global_unicast(route.get("originator_ip")):
                reasons.append("es_originator_not_global")
            lo, hi = cfg["df_pref_range"]
            pref = route.get("df_pref", 0)
            if not isinstance(pref, int) or isinstance(pref, bool) or not (lo <= pref <= hi):
                reasons.append("df_preference_out_of_range")
        elif rtype == 5:
            try:
                net = ipaddress.ip_network(route.get("prefix"), strict=False)
                if str(net.network_address) != str(route.get("prefix")).split("/")[0]:
                    reasons.append("prefix_host_bits_set")
                is_default = net.prefixlen == 0
                if is_default and not cfg["allow_default_prefix"]:
                    reasons.append("default_prefix_not_allowed")
                lo, hi = cfg["prefix_len_v4"] if net.version == 4 else cfg["prefix_len_v6"]
                if not is_default and not (lo <= net.prefixlen <= hi):
                    reasons.append("prefix_length_out_of_range")
                a = net.network_address
                if a.is_multicast or a.is_loopback or a.is_link_local \
                        or (a.is_unspecified and not is_default) \
                        or (a.is_reserved and net.version == 4 and not is_default):
                    reasons.append("prefix_bogon")
                if a.is_private and not cfg["allow_private_prefix"]:
                    reasons.append("private_prefix_not_allowed")
            except (ValueError, TypeError):
                reasons.append("bad_ip_prefix")
            gw = route.get("gw_ip")
            if gw is not None and not _global_unicast(gw) \
                    and not (cfg["allow_private_prefix"] and _is_private_host(gw)):
                reasons.append("gw_ip_bad")

        if self._window(self.churn, peer, now, cfg["churn_window"], cfg["churn_max"]):
            reasons.append("route_churn_rate_exceeded")

        if reasons:
            return False, reasons

        # commit state only for accepted routes
        if rtype == 2 and mac is not None:
            if withdraw:
                self.mac_table.pop((tenant, mac), None)
            else:
                self.mac_table[(tenant, mac)] = {
                    "peer": peer, "esi": esi, "seq": route.get("mobility_seq", 0),
                    "sticky": route.get("sticky") is True, "ts": now}
        if rtype == 4 and esi is not None:
            self.es_table.setdefault(esi, set()).add(route.get("originator_ip"))
        return True, []

def _is_private_host(ip):
    try:
        a = ipaddress.ip_address(ip)
    except (ValueError, TypeError):
        return False
    return a.is_private and not (a.is_loopback or a.is_link_local or a.is_unspecified)

# ---------------------------------------------------------------- tests
# ipaddress marks documentation ranges private, so peer/next-hop
# fixtures use genuinely global addresses.
PEER, PEER2 = "8.8.8.8", "8.8.4.4"
ESI = "01:00:00:00:00:00:00:00:00:01"
ESI2 = "01:00:00:00:00:00:00:00:00:02"
MAC = "00:11:22:33:44:55"

def _cfg(**over):
    cfg = {"peers": {PEER: {"rts": {"65001:100"}, "tenant": "t1"},
                     PEER2: {"rts": {"65001:100"}, "tenant": "t1"}},
           "vni_tenant": {100: "t1", 200: "t2"}}
    cfg.update(over)
    return cfg

def _route(**over):
    r = {"peer": PEER, "next_hop": PEER, "route_type": 2, "rd": "65001:1",
         "rts": ["65001:100"], "tenant": "t1", "esi": ESI, "ethernet_tag": 100,
         "mac": MAC, "ip": "10.0.0.5", "vni": 100, "mobility_seq": 1}
    r.update(over)
    return r

def evolve():
    """Mutation attacks; every one must be rejected (leaked=0)."""
    attacks = []
    def add(name, route, seed=None, cfg=None):
        attacks.append((name, route, seed, cfg))
    add("unknown_peer", _route(peer="9.9.9.9", next_hop="9.9.9.9"))
    add("next_hop_hijack", _route(next_hop=PEER2))
    add("next_hop_private", _route(next_hop="10.0.0.1"))
    add("rt_tenant_escape", _route(rts=["65001:999"]))
    add("rt_absent", _route(rts=[]))
    add("bad_rd", _route(rd="not-an-rd"))
    add("tenant_claim", _route(tenant="t2"))
    add("own_route_loop", _route(originator_id="local-vtep"))
    add("bad_type", _route(route_type=9))
    add("esi_zero", _route(esi="00:00:00:00:00:00:00:00:00:00"))
    add("esi_bad_type", _route(esi="09:00:00:00:00:00:00:00:00:01"))
    add("max_et_on_mac_route", _route(ethernet_tag=0xFFFFFFFF))
    add("etag_range", _route(ethernet_tag=5000))
    add("mac_multicast", _route(mac="01:00:5e:00:00:01"))
    add("mac_broadcast", _route(mac="ff:ff:ff:ff:ff:ff"))
    add("mac_ip_loopback", _route(ip="127.0.0.1"))
    add("vni_other_tenant", _route(vni=200))
    add("vni_zero", _route(vni=0))
    add("label_reserved", _route(vni=None, label=3))
    add("no_label_vni", _route(vni=None, label=None))
    add("credential_field", _route(password="x"))
    add("seq_negative", _route(mobility_seq=-1))
    # stateful attacks: seed a valid route first
    add("duplicate_mac_hijack", _route(peer=PEER2, next_hop=PEER2, esi=ESI2,
                                       mobility_seq=1), seed=_route())
    add("seq_rollback", _route(peer=PEER2, next_hop=PEER2, esi=ESI2,
                               mobility_seq=1), seed=_route(mobility_seq=5))
    add("sticky_mac_move", _route(peer=PEER2, next_hop=PEER2, esi=ESI2,
                                  mobility_seq=9), seed=_route(sticky=True))
    # type 1 / 3 / 4 / 5 attacks
    add("ad_bad_scope", _route(route_type=1, ad_scope="all", mac=None))
    add("imet_bad_tunnel", _route(route_type=3, mac=None, originator_ip=PEER,
                                  pmsi_tunnel_type="multicast_tree", tunnel_id=100))
    add("imet_originator_private", _route(route_type=3, mac=None,
                                          originator_ip="10.0.0.1",
                                          pmsi_tunnel_type="ingress_replication",
                                          tunnel_id=100))
    add("es_df_pref_range", _route(route_type=4, mac=None, originator_ip=PEER,
                                   df_pref=70000))
    add("prefix_default", _route(route_type=5, mac=None, prefix="0.0.0.0/0"))
    add("prefix_bogon", _route(route_type=5, mac=None, prefix="224.0.0.0/4"))
    add("prefix_host_bits", _route(route_type=5, mac=None, prefix="10.0.0.5/24"))
    add("prefix_too_specific_v4", _route(route_type=5, mac=None,
                                         prefix="10.0.0.0/24"),
        cfg=_cfg(prefix_len_v4=(8, 16)))
    leaked = []
    for name, route, seed, cfg in attacks:
        g = EvpnGuard(cfg or _cfg())
        if seed is not None:
            ok, why = g.validate(seed, now=100)
            assert ok, (name, why)
        ok, _ = g.validate(route, now=110)
        if ok:
            leaked.append(name)
    return {"attacks": len(attacks), "leaked": len(leaked), "leaked_names": leaked,
            "sealed": not leaked}

def selftest():
    tests = []
    def check(name, cond):
        tests.append((name, bool(cond)))
    g = EvpnGuard(_cfg())
    check("valid_mac_ip_route", g.validate(_route(), now=1)[0])
    check("valid_type1_es_max_et", EvpnGuard(_cfg()).validate(
        _route(route_type=1, ad_scope="es", ethernet_tag=0xFFFFFFFF, mac=None), now=1)[0])
    check("valid_type3_imet", EvpnGuard(_cfg()).validate(
        _route(route_type=3, mac=None, originator_ip=PEER,
               pmsi_tunnel_type="ingress_replication", tunnel_id=100), now=1)[0])
    check("valid_type4_es", EvpnGuard(_cfg()).validate(
        _route(route_type=4, mac=None, originator_ip=PEER, df_pref=100), now=1)[0])
    check("valid_type5_prefix", EvpnGuard(_cfg()).validate(
        _route(route_type=5, mac=None, prefix="10.1.0.0/16", gw_ip="10.0.0.1"), now=1)[0])
    check("valid_label_instead_of_vni", EvpnGuard(_cfg()).validate(
        _route(vni=None, label=24001), now=1)[0])
    # legitimate MAC move with mobility progress is accepted
    g = EvpnGuard(_cfg()); g.validate(_route(), now=1)
    check("legit_mac_move_seq_progress", g.validate(
        _route(peer=PEER2, next_hop=PEER2, esi=ESI2, mobility_seq=2), now=10)[0])
    # withdraw clears the binding; re-advertise elsewhere then works
    g = EvpnGuard(_cfg()); g.validate(_route(), now=1)
    check("withdraw_then_readvertise",
          g.validate(_route(withdraw=True), now=2)[0] and
          g.validate(_route(peer=PEER2, next_hop=PEER2, esi=ESI2,
                            mobility_seq=1), now=3)[0])
    # config thresholds are honoured, not hard-coded
    g = EvpnGuard(_cfg(churn_max=2))
    results = [g.validate(_route(mac=f"00:11:22:33:44:{i:02x}"), now=1)[0]
               for i in range(4)]
    check("churn_cap_from_config", results[:2] == [True, True] and not results[3])
    g = EvpnGuard(_cfg(allow_default_prefix=True))
    check("default_prefix_when_config_allows", g.validate(
        _route(route_type=5, mac=None, prefix="0.0.0.0/0"), now=1)[0])
    check("disabled_guard_fail_closed",
          not EvpnGuard(_cfg(enabled=False)).validate(_route(), now=1)[0])
    check("enabled_must_be_strict_true",
          not EvpnGuard(_cfg(enabled=1)).validate(_route(), now=1)[0])
    ev = evolve()
    check("evolve_all_sealed", ev["sealed"] and ev["leaked"] == 0)
    passed = sum(1 for _, ok in tests if ok)
    for name, ok in tests:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"evolve attacks={ev['attacks']} leaked={ev['leaked']}")
    print(f"{passed}/{len(tests)}")
    return 0 if passed == len(tests) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
