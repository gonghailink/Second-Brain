#!/usr/bin/env python3
"""OSPF adjacency/LSA guard (local preparation, not deployed).

Fail-closed validation before an OSPF packet or LSA may affect adjacency
or the LSDB: neighbor/interface/area allowlists, cryptographic auth only
(no null/simple-password downgrade), key-id allowlist and auth sequence
anti-replay, packet/version/length bounds, Hello timer/MTU/options
consistency, LSA type/originator binding, MaxAge premature-aging and
sequence-rollover attacks, external-route bogon/default/metric hygiene,
stub/NSSA area rules, per-neighbor LSA flood caps and pacing.
Thresholds come from config, never hard-coded acceptance.
sellable=0, charging=false, true_number_flipped=false.
"""
import ipaddress

DEFAULT_CFG = {
    "enabled": True,
    "version": 2,                       # 2 = OSPFv2, 3 = OSPFv3
    "local_router_id": "10.0.0.1",
    "areas": {"0.0.0.0": {"kind": "normal"},       # normal|stub|nssa
              "0.0.0.1": {"kind": "stub"}},
    "interfaces": {"eth0": {"area": "0.0.0.0", "mtu": 1500,
                            "hello_interval": 10, "dead_interval": 40,
                            "network_type": "broadcast"}},
    # router_id -> {interface, area, auth_key_ids}
    "neighbors": {"10.0.0.2": {"interface": "eth0", "area": "0.0.0.0",
                               "auth_key_ids": {1}}},
    "require_crypto_auth": True,
    "allowed_auth_algos": {"hmac-sha-256", "hmac-sha-512", "md5"},
    "allow_simple_password": False,
    "max_packet_len": 65535,
    "min_packet_len": 24,
    "allowed_lsa_types": {1, 2, 3, 4, 5, 7},
    "max_lsa_age": 3600,                # MaxAge
    "max_lsa_len": 4096,
    "max_links_per_router_lsa": 256,
    "max_metric": 16777215,             # 24-bit
    "allow_default_external": False,
    "allow_bogon_external": False,
    "max_lsas_per_neighbor_window": 1000,
    "flood_window": 60,
    "min_ls_arrival": 1,                # seconds between same-LSA updates
    "initial_seq": -2147483647,         # 0x80000001
    "max_seq": 2147483647,              # 0x7fffffff
}

BOGONS = [ipaddress.ip_network(n) for n in (
    "0.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16",
    "192.0.2.0/24", "198.18.0.0/15", "198.51.100.0/24",
    "203.0.113.0/24", "224.0.0.0/4", "240.0.0.0/4",
    "255.255.255.255/32")]

def _is_bogon(net):
    return any(net.version == b.version and
               (net.subnet_of(b) or b.subnet_of(net)) for b in BOGONS)

def _valid_rid(rid):
    try:
        ip = ipaddress.ip_address(rid)
        return ip.version == 4 and not ip.is_multicast and str(ip) != "0.0.0.0"
    except Exception:
        return False

class OspfGuard:
    def __init__(self, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.auth_seq = {}      # (router_id, key_id) -> last auth seq
        self.lsa_state = {}     # (type, ls_id, adv_router) -> (seq, age, ts)
        self.flood = {}         # router_id -> [timestamps]

    # ---- packet / adjacency face ----
    def validate_packet(self, pkt, now=0):
        """pkt: dict(version,type,length,router_id,area,interface,auth_type,
        auth_algo?,auth_key_id?,auth_seq?,options_e?,hello_interval?,
        dead_interval?,mtu?,src_ip?). Returns (ok, reasons)."""
        cfg, reasons = self.cfg, []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(pkt, dict):
            return False, ["bad_packet"]
        if pkt.get("version") != cfg["version"]:
            reasons.append("version_mismatch")
        if pkt.get("type") not in (1, 2, 3, 4, 5):   # Hello..LSAck
            reasons.append("bad_packet_type")
        length = pkt.get("length")
        if (not isinstance(length, int) or isinstance(length, bool)
                or not cfg["min_packet_len"] <= length <= cfg["max_packet_len"]):
            reasons.append("packet_length_out_of_bounds")
        rid = pkt.get("router_id")
        if not _valid_rid(rid):
            reasons.append("bad_router_id")
            rid = None
        if rid == cfg["local_router_id"]:
            reasons.append("router_id_spoof_self")
        nbr = cfg["neighbors"].get(rid) if rid else None
        if rid and nbr is None:
            reasons.append("neighbor_not_allowlisted")
        iface_name = pkt.get("interface")
        iface = cfg["interfaces"].get(iface_name)
        if iface is None:
            reasons.append("interface_not_allowlisted")
        area = pkt.get("area")
        area_cfg = cfg["areas"].get(area)
        if area_cfg is None:
            reasons.append("area_not_configured")
        if iface and area != iface["area"]:
            reasons.append("area_interface_mismatch")
        if nbr:
            if iface_name != nbr["interface"]:
                reasons.append("neighbor_wrong_interface")
            if area != nbr["area"]:
                reasons.append("neighbor_wrong_area")
        # auth: downgrade to null/simple is the classic adjacency hijack
        auth_type = pkt.get("auth_type")   # 0 null, 1 simple, 2 crypto
        if cfg["require_crypto_auth"]:
            if auth_type == 0:
                reasons.append("null_auth_downgrade_rejected")
            elif auth_type == 1 and not cfg["allow_simple_password"]:
                reasons.append("simple_password_rejected")
            elif auth_type != 2:
                reasons.append("auth_type_not_crypto")
        if auth_type == 2:
            if pkt.get("auth_algo") not in cfg["allowed_auth_algos"]:
                reasons.append("auth_algo_not_allowed")
            key_id = pkt.get("auth_key_id")
            if nbr and key_id not in nbr["auth_key_ids"]:
                reasons.append("auth_key_id_not_allowlisted")
            seq = pkt.get("auth_seq")
            if not isinstance(seq, int) or isinstance(seq, bool) or seq < 0:
                reasons.append("bad_auth_seq")
            elif rid:
                last = self.auth_seq.get((rid, key_id))
                if last is not None and seq <= last:
                    reasons.append("auth_seq_replay")
        # E-bit must match area kind (stub/NSSA clear E, normal sets E)
        if area_cfg is not None and "options_e" in pkt:
            expect_e = area_cfg["kind"] == "normal"
            if bool(pkt["options_e"]) != expect_e:
                reasons.append("options_e_bit_area_mismatch")
        # Hello/DBD consistency: timer or MTU mismatch = broken adjacency
        if iface:
            if pkt.get("type") == 1:
                if pkt.get("hello_interval") != iface["hello_interval"]:
                    reasons.append("hello_interval_mismatch")
                if pkt.get("dead_interval") != iface["dead_interval"]:
                    reasons.append("dead_interval_mismatch")
            if pkt.get("type") == 2 and pkt.get("mtu") is not None:
                if pkt["mtu"] != iface["mtu"]:
                    reasons.append("mtu_mismatch")
        src = pkt.get("src_ip")
        if src is not None:
            try:
                ip = ipaddress.ip_address(src)
                if ip.is_multicast or ip.is_unspecified:
                    reasons.append("bad_source_ip")
            except Exception:
                reasons.append("bad_source_ip")
        ok = not reasons
        if ok and auth_type == 2 and rid:
            self.auth_seq[(rid, pkt.get("auth_key_id"))] = pkt["auth_seq"]
        return ok, reasons

    # ---- LSA / LSDB face ----
    def validate_lsa(self, lsa, now=0):
        """lsa: dict(type,ls_id,adv_router,seq,age,length,area,from_router,
        checksum_ok?,metric?,prefix?,forwarding?,links?,external_type?).
        Returns (ok, reasons)."""
        cfg, reasons = self.cfg, []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(lsa, dict):
            return False, ["bad_lsa"]
        ltype = lsa.get("type")
        if ltype not in cfg["allowed_lsa_types"]:
            reasons.append("lsa_type_not_allowed")
        adv = lsa.get("adv_router")
        if not _valid_rid(adv):
            reasons.append("bad_adv_router")
            adv = None
        sender = lsa.get("from_router")
        if sender not in cfg["neighbors"]:
            reasons.append("lsa_from_unknown_neighbor")
        # claiming to originate *our* LSAs is identity theft of the LSDB
        if adv == cfg["local_router_id"] and sender != cfg["local_router_id"]:
            reasons.append("self_lsa_spoof")
        area = lsa.get("area")
        area_cfg = cfg["areas"].get(area)
        if area_cfg is None:
            reasons.append("area_not_configured")
        age = lsa.get("age")
        if (not isinstance(age, int) or isinstance(age, bool)
                or not 0 <= age <= cfg["max_lsa_age"]):
            reasons.append("lsa_age_out_of_bounds")
            age = None
        seq = lsa.get("seq")
        if (not isinstance(seq, int) or isinstance(seq, bool)
                or not cfg["initial_seq"] <= seq <= cfg["max_seq"]):
            reasons.append("lsa_seq_out_of_bounds")
            seq = None
        length = lsa.get("length", 20)
        if (not isinstance(length, int) or isinstance(length, bool)
                or not 20 <= length <= cfg["max_lsa_len"]):
            reasons.append("lsa_length_out_of_bounds")
        if lsa.get("checksum_ok") is False:
            reasons.append("lsa_checksum_bad")
        # area-kind rules: no type-5 into stub/NSSA, no type-7 outside NSSA
        if area_cfg:
            if ltype == 5 and area_cfg["kind"] in ("stub", "nssa"):
                reasons.append("external_lsa_in_stub_or_nssa")
            if ltype == 7 and area_cfg["kind"] != "nssa":
                reasons.append("nssa_lsa_outside_nssa")
        # external route hygiene
        if ltype in (5, 7):
            metric = lsa.get("metric")
            if (not isinstance(metric, int) or isinstance(metric, bool)
                    or not 0 <= metric <= cfg["max_metric"]):
                reasons.append("external_metric_out_of_bounds")
            if lsa.get("external_type") not in (1, 2, None):
                reasons.append("bad_external_type")
            pfx = lsa.get("prefix")
            if pfx is not None:
                try:
                    net = ipaddress.ip_network(pfx, strict=True)
                    if net.prefixlen == 0 and not cfg["allow_default_external"]:
                        reasons.append("default_external_rejected")
                    elif _is_bogon(net) and not cfg["allow_bogon_external"]:
                        reasons.append("bogon_external_rejected")
                except Exception:
                    reasons.append("bad_external_prefix")
            fwd = lsa.get("forwarding")
            if fwd not in (None, "0.0.0.0"):
                try:
                    ip = ipaddress.ip_address(fwd)
                    if ip.is_multicast or ip.is_loopback or ip.is_unspecified:
                        reasons.append("bad_forwarding_address")
                except Exception:
                    reasons.append("bad_forwarding_address")
        # router-LSA link flood / shape
        links = lsa.get("links")
        if ltype == 1 and links is not None:
            if not isinstance(links, (list, tuple)):
                reasons.append("bad_links")
            elif len(links) > cfg["max_links_per_router_lsa"]:
                reasons.append("too_many_links")
            else:
                for link in links:
                    if not isinstance(link, dict) or link.get("type") not in (1, 2, 3, 4):
                        reasons.append("bad_link_type")
                        break
                    m = link.get("metric", 1)
                    if not isinstance(m, int) or not 1 <= m <= 65535:
                        reasons.append("link_metric_out_of_bounds")
                        break
        # LSDB state: replay / rollback / premature aging / rollover
        key = (ltype, lsa.get("ls_id"), adv)
        prev = self.lsa_state.get(key)
        if prev and seq is not None:
            prev_seq, _prev_age, prev_ts = prev
            if seq < prev_seq:
                reasons.append("lsa_seq_rollback")
            elif seq == prev_seq and age == cfg["max_lsa_age"]:
                # premature aging: only the originator may flush its LSA
                if sender != adv:
                    reasons.append("premature_aging_by_non_originator")
            if seq > prev_seq and now - prev_ts < cfg["min_ls_arrival"]:
                reasons.append("lsa_update_too_fast")
            if prev_seq == cfg["max_seq"] and seq == cfg["initial_seq"]:
                reasons.append("lsa_seq_rollover_attack")
        # per-neighbor flood cap
        if sender:
            hist = [t for t in self.flood.get(sender, [])
                    if now - t < cfg["flood_window"]]
            if len(hist) >= cfg["max_lsas_per_neighbor_window"]:
                reasons.append("lsa_flood_cap")
            self.flood[sender] = hist
        ok = not reasons
        if ok:
            self.lsa_state[key] = (seq, age, now)
            if sender:
                self.flood[sender].append(now)
        return ok, reasons

def _good_pkt(**kw):
    p = {"version": 2, "type": 1, "length": 48, "router_id": "10.0.0.2",
         "area": "0.0.0.0", "interface": "eth0", "auth_type": 2,
         "auth_algo": "hmac-sha-256", "auth_key_id": 1, "auth_seq": 100,
         "options_e": True, "hello_interval": 10, "dead_interval": 40,
         "src_ip": "192.168.1.2"}
    p.update(kw)
    return p

def _good_lsa(**kw):
    l = {"type": 1, "ls_id": "10.0.0.2", "adv_router": "10.0.0.2",
         "seq": -2147483646, "age": 10, "length": 36, "area": "0.0.0.0",
         "from_router": "10.0.0.2", "checksum_ok": True,
         "links": [{"type": 3, "metric": 10}]}
    l.update(kw)
    return l

def evolve():
    """Mutation attacks; every one must be blocked (sealed, leaked=0)."""
    attacks = []
    def pkt_attack(name, **kw):
        g = OspfGuard()
        g.validate_packet(_good_pkt(), now=0)          # seed auth seq
        attacks.append((name, g.validate_packet(_good_pkt(**kw), now=1)[0]))
    def lsa_attack(name, seed=None, **kw):
        g = OspfGuard()
        if seed is not None:
            g.validate_lsa(_good_lsa(**seed), now=0)
        attacks.append((name, g.validate_lsa(_good_lsa(**kw), now=10)[0]))
    pkt_attack("null_auth_downgrade", auth_type=0, auth_seq=101)
    pkt_attack("simple_password", auth_type=1, auth_seq=101)
    pkt_attack("weak_auth_algo", auth_algo="sha1", auth_seq=101)
    pkt_attack("unknown_key_id", auth_key_id=99, auth_seq=101)
    pkt_attack("auth_seq_replay", auth_seq=100)
    pkt_attack("auth_seq_rollback", auth_seq=50)
    pkt_attack("unknown_neighbor", router_id="10.0.0.9", auth_seq=101)
    pkt_attack("self_router_id_spoof", router_id="10.0.0.1", auth_seq=101)
    pkt_attack("wrong_area", area="0.0.0.1", options_e=False, auth_seq=101)
    pkt_attack("e_bit_mismatch", options_e=False, auth_seq=101)
    pkt_attack("hello_timer_mismatch", hello_interval=5, auth_seq=101)
    pkt_attack("dead_timer_mismatch", dead_interval=20, auth_seq=101)
    pkt_attack("mtu_mismatch", type=2, mtu=9000, auth_seq=101)
    pkt_attack("version_mismatch", version=3, auth_seq=101)
    pkt_attack("oversize_packet", length=70000, auth_seq=101)
    pkt_attack("bad_packet_type", type=9, auth_seq=101)
    lsa_attack("self_lsa_spoof", adv_router="10.0.0.1", ls_id="10.0.0.1")
    lsa_attack("unknown_sender", from_router="10.0.0.9")
    lsa_attack("bad_checksum", checksum_ok=False)
    lsa_attack("age_overflow", age=9999)
    lsa_attack("seq_overflow", seq=2147483648)
    lsa_attack("external_in_stub", type=5, area="0.0.0.1", metric=10,
               prefix="45.33.32.0/24", links=None)
    lsa_attack("nssa_outside_nssa", type=7, metric=10,
               prefix="45.33.32.0/24", links=None)
    lsa_attack("default_external", type=5, metric=10, prefix="0.0.0.0/0",
               links=None)
    lsa_attack("bogon_external", type=5, metric=10, prefix="127.0.0.0/8",
               links=None)
    lsa_attack("metric_overflow", type=5, metric=99999999,
               prefix="45.33.32.0/24", links=None)
    lsa_attack("bad_forwarding", type=5, metric=10,
               prefix="45.33.32.0/24", forwarding="224.0.0.1", links=None)
    lsa_attack("link_flood", links=[{"type": 3, "metric": 1}] * 300)
    lsa_attack("seq_rollback", seed={}, seq=-2147483647)
    # premature aging: same seq, MaxAge, sender != originator.
    # Originator is a known neighbor relayed by... sender must differ, so
    # seed adv=neighbor and flush attempt claims adv but sender unknown
    # is already blocked; use second neighbor via config for the real case.
    g = OspfGuard({"neighbors": {
        "10.0.0.2": {"interface": "eth0", "area": "0.0.0.0", "auth_key_ids": {1}},
        "10.0.0.3": {"interface": "eth0", "area": "0.0.0.0", "auth_key_ids": {1}}}})
    g.validate_lsa(_good_lsa(), now=0)
    attacks.append(("premature_aging",
                    g.validate_lsa(_good_lsa(age=3600,
                                             from_router="10.0.0.3"), now=10)[0]))
    # flood cap: tiny cap via config, second LSA in window blocked
    g = OspfGuard({"max_lsas_per_neighbor_window": 1})
    g.validate_lsa(_good_lsa(), now=0)
    attacks.append(("lsa_flood",
                    g.validate_lsa(_good_lsa(ls_id="10.0.0.2",
                                             seq=-2147483645), now=10)[0]))
    leaked = [n for n, ok in attacks if ok]
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked}

def selftest():
    checks = []
    def chk(name, cond):
        checks.append((name, bool(cond)))
    g = OspfGuard()
    chk("good_hello", g.validate_packet(_good_pkt(), now=0)[0])
    chk("good_dbd_mtu", g.validate_packet(
        _good_pkt(type=2, mtu=1500, auth_seq=101), now=1)[0])
    chk("good_router_lsa", g.validate_lsa(_good_lsa(), now=0)[0])
    chk("good_external", g.validate_lsa(_good_lsa(
        type=5, ls_id="45.33.32.0", metric=20,
        prefix="45.33.32.0/24", links=None), now=10)[0])
    g2 = OspfGuard({"allow_bogon_external": True})
    chk("external_allowed_by_config", g2.validate_lsa(_good_lsa(
        type=5, ls_id="198.51.100.0", metric=20,
        prefix="198.51.100.0/24", links=None), now=0)[0])
    chk("originator_maxage_flush_ok", _flush_ok())
    chk("disabled_fail_closed",
        not OspfGuard({"enabled": False}).validate_packet(_good_pkt())[0])
    chk("config_cap_tunable", _cap_tunable())
    ev = evolve()
    chk("evolve_sealed", ev["sealed"] and ev["attacks"] >= 25)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"ospf_code selftest {passed}/{len(checks)} "
          f"evolve {ev['attacks']} attacks leaked={len(ev['leaked'])} "
          f"sellable=0 charging=false")
    return 0 if passed == len(checks) else 1

def _flush_ok():
    g = OspfGuard()
    g.validate_lsa(_good_lsa(), now=0)
    return g.validate_lsa(_good_lsa(age=3600), now=10)[0]

def _cap_tunable():
    g = OspfGuard({"max_lsas_per_neighbor_window": 100})
    g.validate_lsa(_good_lsa(), now=0)
    return g.validate_lsa(_good_lsa(seq=-2147483645), now=10)[0]

if __name__ == "__main__":
    raise SystemExit(selftest())
