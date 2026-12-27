#!/usr/bin/env python3
"""HSRP first-hop redundancy guard (local preparation, not deployed).

Fail-closed validation before an HSRP hello/coup/resign may affect the
active/standby election for a virtual gateway: rogue-router takeover
(priority-255 active claim), coup/resign spoofing, authentication
downgrade (none/plain-text instead of MD5 key-chain), HSRPv1 downgrade,
virtual-IP / virtual-MAC hijack, unknown peer or group, source IP/MAC
binding mismatch, timer manipulation (hold<=hello, zero hold), TTL and
multicast destination abuse, hello flooding, and election-state abuse
(lower-priority active claim while a legitimate active is fresh).
Thresholds and allowlists come from config, never hard-coded
acceptance. No credential material is accepted or stored; MD5 digest
verification is an injected hook result (digest_verified), never
faked here. sellable=0, charging=false, true_number_flipped=false.
"""
import ipaddress
import re

MAC_RE = re.compile(r"^([0-9a-f]{2}:){5}[0-9a-f]{2}$")

DEFAULT_CFG = {
    "enabled": True,
    # group -> virtual gateway expectations (exact, no wildcard)
    "groups": {
        10: {"virtual_ip": "192.0.2.1", "version": 2},
        20: {"virtual_ip": "198.51.100.1", "version": 2},
    },
    # peer source IP -> binding; a peer may never claim above max_priority
    "peers": {
        "192.0.2.2": {"mac": "00:aa:bb:cc:dd:02", "max_priority": 110,
                      "groups": {10}},
        "192.0.2.3": {"mac": "00:aa:bb:cc:dd:03", "max_priority": 100,
                      "groups": {10}},
        "198.51.100.2": {"mac": "00:aa:bb:cc:dd:12", "max_priority": 110,
                         "groups": {20}},
        "198.51.100.3": {"mac": "00:aa:bb:cc:dd:13", "max_priority": 100,
                         "groups": {20}},
    },
    # this router; receiving our own identity = spoof
    "local_ip": "192.0.2.254",
    "local_mac": "00:11:22:33:44:55",
    "allowed_versions": {2},          # HSRPv1 is a downgrade by default
    "dst_ip_by_version": {1: "224.0.0.2", 2: "224.0.0.102"},
    "udp_port": 1985,
    "required_ttl": 1,                # HSRP hellos never leave the segment
    # authentication: MD5 key-chain only; none/plain are downgrades
    "allowed_auth_types": {"md5"},
    "allowed_key_ids": {1, 2},
    "require_digest_verified": True,  # injected hook must have verified
    # timers (seconds), all config-driven
    "hello_range": (1, 60),
    "hold_range": (3, 180),
    "min_hold_hello_ratio": 3,        # hold must be >= ratio * hello
    "priority_range": (1, 250),       # 0/255 extremes rejected by default
    "allow_preempt": True,            # coup needs this + higher priority
    "max_track_decrement": 60,
    "max_hellos_per_peer_window": 30,
    "flood_window": 60,
}

STATES = {"initial", "learn", "listen", "speak", "standby", "active"}
OPCODES = {"hello", "coup", "resign"}
# opcode -> states from which it may legitimately be sent
OPCODE_STATES = {
    "hello": STATES,
    "coup": {"speak", "standby"},
    "resign": {"active"},
}
CREDENTIAL_FIELDS = {"password", "key", "secret", "auth_key", "digest",
                     "key_string", "credential"}


def _norm_mac(mac):
    if not isinstance(mac, str):
        return None
    m = mac.strip().lower().replace("-", ":").replace(".", "")
    if ":" not in m and len(m) == 12:
        m = ":".join(m[i:i + 2] for i in range(0, 12, 2))
    return m if MAC_RE.match(m) else None


def virtual_mac(version, group):
    """Derived HSRP virtual MAC: v1 0000.0c07.acXX, v2 0000.0c9f.fXXX."""
    if version == 1:
        if not (0 <= group <= 255):
            return None
        return f"00:00:0c:07:ac:{group:02x}"
    if version == 2:
        if not (0 <= group <= 4095):
            return None
        return f"00:00:0c:9f:f{group >> 8:x}:{group & 0xff:02x}"
    return None


class HsrpGuard:
    def __init__(self, cfg=None):
        self.cfg = {**DEFAULT_CFG, **(cfg or {})}
        self._hello_log = {}     # peer ip -> [timestamps of accepted hellos]
        self._active = {}        # group -> {peer, priority, expires}
        self._standby = {}       # group -> {peer, priority, expires}

    def validate(self, pkt, now=0):
        """Return (ok, reasons). Only accepted packets mutate state."""
        cfg = self.cfg
        reasons = []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(pkt, dict):
            return False, ["packet_not_dict"]
        if CREDENTIAL_FIELDS & set(pkt):
            reasons.append("credential_material_in_packet_rejected")

        version = pkt.get("version")
        group = pkt.get("group")
        opcode = pkt.get("opcode")
        state = pkt.get("state")
        src_ip = pkt.get("src_ip")
        src_mac = _norm_mac(pkt.get("src_mac"))

        # --- identity / binding -------------------------------------
        if src_ip == cfg["local_ip"] or src_mac == _norm_mac(cfg["local_mac"]):
            reasons.append("local_identity_spoof")
        peer = cfg["peers"].get(src_ip)
        if peer is None:
            reasons.append("unknown_peer_not_allowlisted")
        else:
            if src_mac is None or src_mac != _norm_mac(peer["mac"]):
                reasons.append("src_mac_binding_mismatch")
            if group not in peer["groups"]:
                reasons.append("peer_not_authorized_for_group")

        # --- group / virtual gateway --------------------------------
        gcfg = cfg["groups"].get(group)
        if gcfg is None:
            reasons.append("unknown_group_not_allowlisted")
        else:
            if pkt.get("virtual_ip") != gcfg["virtual_ip"]:
                reasons.append("virtual_ip_mismatch_hijack")
            if pkt.get("virtual_ip") == src_ip:
                reasons.append("src_ip_is_virtual_ip_spoof")
            if version != gcfg["version"]:
                reasons.append("group_version_mismatch")
            vmac = _norm_mac(pkt.get("virtual_mac"))
            if vmac is None or vmac != virtual_mac(version, group):
                reasons.append("virtual_mac_mismatch_hijack")
        if isinstance(group, bool) or not isinstance(group, int):
            reasons.append("group_not_int")

        # --- version / transport shape ------------------------------
        if version not in cfg["allowed_versions"]:
            reasons.append("version_downgrade_rejected")
        if pkt.get("dst_ip") != cfg["dst_ip_by_version"].get(version):
            reasons.append("dst_multicast_mismatch")
        if pkt.get("dst_port") != cfg["udp_port"] or \
                pkt.get("src_port") != cfg["udp_port"]:
            reasons.append("udp_port_mismatch")
        if pkt.get("ttl") != cfg["required_ttl"]:
            reasons.append("ttl_not_one_off_segment")
        try:
            if src_ip is not None and \
                    ipaddress.ip_address(src_ip).is_multicast:
                reasons.append("src_ip_multicast")
        except ValueError:
            reasons.append("src_ip_invalid")

        # --- authentication (no downgrade) --------------------------
        if pkt.get("auth_type") not in cfg["allowed_auth_types"]:
            reasons.append("auth_downgrade_rejected")
        if pkt.get("auth_type") == "md5":
            if pkt.get("key_id") not in cfg["allowed_key_ids"]:
                reasons.append("key_id_not_allowlisted")
            if cfg["require_digest_verified"] and \
                    pkt.get("digest_verified") is not True:
                reasons.append("digest_not_verified_fail_closed")

        # --- opcode / state consistency -----------------------------
        if opcode not in OPCODES:
            reasons.append("unknown_opcode")
        if state not in STATES:
            reasons.append("unknown_state")
        elif opcode in OPCODE_STATES and state not in OPCODE_STATES[opcode]:
            reasons.append("opcode_state_inconsistent")

        # --- priority / timers --------------------------------------
        prio = pkt.get("priority")
        lo, hi = cfg["priority_range"]
        if isinstance(prio, bool) or not isinstance(prio, int) or \
                not (lo <= prio <= hi):
            reasons.append("priority_out_of_range")
            prio = None
        elif peer is not None and prio > peer["max_priority"]:
            reasons.append("priority_above_peer_ceiling_takeover")
        decrement = pkt.get("track_decrement", 0)
        if isinstance(decrement, bool) or not isinstance(decrement, int) \
                or not (0 <= decrement <= cfg["max_track_decrement"]):
            reasons.append("track_decrement_out_of_range")
            decrement = 0
        hello, hold = pkt.get("hello_time"), pkt.get("hold_time")
        hlo, hhi = cfg["hello_range"]
        dlo, dhi = cfg["hold_range"]
        if not isinstance(hello, (int, float)) or isinstance(hello, bool) \
                or not (hlo <= hello <= hhi):
            reasons.append("hello_time_out_of_range")
        if not isinstance(hold, (int, float)) or isinstance(hold, bool) \
                or not (dlo <= hold <= dhi):
            reasons.append("hold_time_out_of_range")
        if isinstance(hello, (int, float)) and \
                isinstance(hold, (int, float)) and \
                hold < cfg["min_hold_hello_ratio"] * hello:
            reasons.append("hold_too_short_timer_manipulation")

        if reasons:
            return False, reasons

        effective = prio - decrement
        if effective < 0:
            return False, ["effective_priority_negative"]

        # --- election-state abuse -----------------------------------
        active = self._active.get(group)
        active_fresh = active and now < active["expires"]
        if opcode == "coup":
            if not cfg["allow_preempt"]:
                return False, ["coup_preempt_disabled"]
            if active_fresh and active["peer"] != src_ip and \
                    effective <= active["priority"]:
                return False, ["coup_not_higher_priority_than_active"]
            standby = self._standby.get(group)
            if not (standby and standby["peer"] == src_ip
                    and now < standby["expires"]):
                return False, ["coup_sender_not_known_standby"]
        if opcode == "resign":
            if not (active_fresh and active["peer"] == src_ip):
                return False, ["resign_sender_not_current_active"]
        if state == "active" and opcode == "hello":
            if active_fresh and active["peer"] != src_ip and \
                    effective <= active["priority"]:
                return False, ["active_claim_not_higher_than_fresh_active"]
        if state == "standby" and active_fresh and \
                active["peer"] == src_ip:
            return False, ["active_peer_claiming_standby_conflict"]

        # --- flood gate (accepted packets only; forged ones above
        #     never consume a legitimate peer's budget) --------------
        log = [t for t in self._hello_log.get(src_ip, [])
               if now - t < cfg["flood_window"]]
        if len(log) >= cfg["max_hellos_per_peer_window"]:
            self._hello_log[src_ip] = log
            return False, ["hello_flood_rate_exceeded"]
        log.append(now)
        self._hello_log[src_ip] = log

        # --- mutate election state ----------------------------------
        if opcode == "resign":
            self._active.pop(group, None)
        elif state == "active" or opcode == "coup":
            self._active[group] = {"peer": src_ip, "priority": effective,
                                   "expires": now + hold}
            if self._standby.get(group, {}).get("peer") == src_ip:
                self._standby.pop(group, None)
        elif state == "standby":
            self._standby[group] = {"peer": src_ip, "priority": effective,
                                    "expires": now + hold}
        return True, []

    # ------------------------------------------------------------------
    def evolve(self):
        """Mutation attacks; every one must be sealed (rejected)."""
        attacks = []

        def atk(name, mutate, setup=None):
            g = HsrpGuard()
            if setup:
                setup(g)
            pkt = legit_packet()
            mutate(pkt)
            ok, _ = g.validate(pkt, now=100)
            attacks.append((name, ok))

        def elect_active(g):
            g.validate(legit_packet(), now=95)          # .2 active p110
            p = legit_packet(src_ip="192.0.2.3",
                             src_mac="00:aa:bb:cc:dd:03",
                             state="standby", priority=100)
            g.validate(p, now=95)                        # .3 standby

        atk("rogue_priority255", lambda p: p.update(priority=255))
        atk("priority_above_peer_ceiling", lambda p: p.update(priority=200))
        atk("unknown_peer", lambda p: p.update(src_ip="192.0.2.99"))
        atk("src_mac_spoof", lambda p: p.update(src_mac="00:de:ad:be:ef:00"))
        atk("local_identity_spoof",
            lambda p: p.update(src_ip="192.0.2.254"))
        atk("auth_none_downgrade", lambda p: p.update(auth_type="none"))
        atk("auth_plain_downgrade", lambda p: p.update(auth_type="plain"))
        atk("key_id_not_allowlisted", lambda p: p.update(key_id=99))
        atk("digest_unverified", lambda p: p.update(digest_verified=False))
        atk("credential_material", lambda p: p.update(password="x"))
        atk("version1_downgrade",
            lambda p: p.update(version=1, dst_ip="224.0.0.2",
                               virtual_mac=virtual_mac(1, 10)))
        atk("virtual_ip_hijack", lambda p: p.update(virtual_ip="192.0.2.99"))
        atk("virtual_mac_hijack",
            lambda p: p.update(virtual_mac="00:00:0c:07:ac:0a"))
        atk("unknown_group", lambda p: p.update(group=99))
        atk("peer_wrong_group",
            lambda p: p.update(group=20, virtual_ip="198.51.100.1",
                               virtual_mac=virtual_mac(2, 20)))
        atk("ttl_off_segment", lambda p: p.update(ttl=64))
        atk("dst_not_multicast", lambda p: p.update(dst_ip="192.0.2.1"))
        atk("wrong_udp_port", lambda p: p.update(dst_port=161))
        atk("hold_zero", lambda p: p.update(hold_time=0))
        atk("hold_shorter_than_hello",
            lambda p: p.update(hello_time=10, hold_time=10))
        atk("hello_flood_shape", lambda p: p.update(hello_time=0))
        atk("track_decrement_huge", lambda p: p.update(track_decrement=200))
        atk("coup_from_active_state",
            lambda p: p.update(opcode="coup", state="active"), elect_active)
        atk("coup_not_standby",
            lambda p: p.update(opcode="coup", state="standby",
                               src_ip="192.0.2.3",
                               src_mac="00:aa:bb:cc:dd:03", priority=100))
        atk("coup_lower_priority",
            lambda p: p.update(opcode="coup", state="standby",
                               src_ip="192.0.2.3",
                               src_mac="00:aa:bb:cc:dd:03", priority=100),
            elect_active)
        atk("resign_spoof_not_active",
            lambda p: p.update(opcode="resign", state="active",
                               src_ip="192.0.2.3",
                               src_mac="00:aa:bb:cc:dd:03", priority=100),
            elect_active)
        atk("lower_active_claim_fresh_active",
            lambda p: p.update(src_ip="192.0.2.3",
                               src_mac="00:aa:bb:cc:dd:03", priority=100),
            elect_active)
        atk("unknown_opcode", lambda p: p.update(opcode="takeover"))
        atk("unknown_state", lambda p: p.update(state="king"))
        leaked = [n for n, ok in attacks if ok]
        legit_ok, _ = HsrpGuard().validate(legit_packet(), now=100)
        return {"attacks": len(attacks), "leaked": leaked,
                "sealed": not leaked, "legit_ok": legit_ok}


def legit_packet(**over):
    pkt = {
        "version": 2, "group": 10, "opcode": "hello", "state": "active",
        "src_ip": "192.0.2.2", "src_mac": "00:aa:bb:cc:dd:02",
        "dst_ip": "224.0.0.102", "src_port": 1985, "dst_port": 1985,
        "ttl": 1, "virtual_ip": "192.0.2.1",
        "virtual_mac": virtual_mac(2, 10),
        "priority": 110, "hello_time": 3, "hold_time": 10,
        "auth_type": "md5", "key_id": 1, "digest_verified": True,
        "track_decrement": 0,
    }
    pkt.update(over)
    return pkt


def selftest():
    checks = []

    def ck(name, cond):
        checks.append((name, bool(cond)))

    ck("virtual_mac_v2", virtual_mac(2, 10) == "00:00:0c:9f:f0:0a"
       and virtual_mac(2, 4095) == "00:00:0c:9f:ff:ff"
       and virtual_mac(2, 4096) is None)
    ck("virtual_mac_v1", virtual_mac(1, 10) == "00:00:0c:07:ac:0a"
       and virtual_mac(1, 256) is None)
    g = HsrpGuard()
    ok, r = g.validate(legit_packet(), now=100)
    ck("legit_active_hello", ok and r == [])
    ok, _ = g.validate(legit_packet(), now=103)
    ck("legit_active_refresh", ok)
    # standby registers, then legitimate resign by the active peer
    ok, _ = g.validate(legit_packet(
        src_ip="192.0.2.3", src_mac="00:aa:bb:cc:dd:03",
        state="standby", priority=100), now=104)
    ck("legit_standby", ok)
    ok, r = g.validate(legit_packet(opcode="resign"), now=105)
    ck("legit_resign_by_active", ok)
    # after resign + hold expiry the standby may become active
    ok, _ = g.validate(legit_packet(
        src_ip="192.0.2.3", src_mac="00:aa:bb:cc:dd:03",
        state="active", priority=100), now=106)
    ck("standby_promotion_after_resign", ok)
    # coup: known standby with higher effective priority than fresh active
    g = HsrpGuard()
    g.validate(legit_packet(
        src_ip="192.0.2.3", src_mac="00:aa:bb:cc:dd:03",
        state="active", priority=100), now=100)
    g.validate(legit_packet(state="standby", priority=110), now=100)
    ok, _ = g.validate(legit_packet(opcode="coup", state="standby",
                                    priority=110), now=101)
    ck("legit_coup_higher_priority_standby", ok)
    # coup rejected when preempt disabled in config
    g = HsrpGuard({**DEFAULT_CFG, "allow_preempt": False})
    g.validate(legit_packet(state="standby", priority=110), now=100)
    ok, r = g.validate(legit_packet(opcode="coup", state="standby"),
                       now=101)
    ck("coup_preempt_disabled_config", not ok
       and "coup_preempt_disabled" in r)
    # config-driven timer ratio: relaxing it admits hold=hello*2
    pkt = legit_packet(hello_time=5, hold_time=10)
    ok, r = HsrpGuard().validate(dict(pkt), now=100)
    ok2, _ = HsrpGuard({**DEFAULT_CFG,
                        "min_hold_hello_ratio": 2}).validate(pkt, now=100)
    ck("timer_ratio_config", not ok and ok2
       and "hold_too_short_timer_manipulation" in r)
    # config-driven flood cap; forged packets never consume budget
    g = HsrpGuard({**DEFAULT_CFG, "max_hellos_per_peer_window": 2})
    bad = legit_packet(auth_type="none")
    for i in range(5):
        g.validate(dict(bad), now=100 + i)
    ok1, _ = g.validate(legit_packet(), now=110)
    ok2, _ = g.validate(legit_packet(), now=111)
    ok3, r = g.validate(legit_packet(), now=112)
    ck("flood_cap_and_forged_no_budget_poison",
       ok1 and ok2 and not ok3 and "hello_flood_rate_exceeded" in r)
    # disabled guard fails closed (non-strict True too)
    ok, r = HsrpGuard({**DEFAULT_CFG, "enabled": 1}).validate(
        legit_packet(), now=100)
    ck("disabled_fail_closed", not ok
       and "guard_disabled_fail_closed" in r)
    # v1 admitted only when config explicitly allows it everywhere
    cfg = {**DEFAULT_CFG, "allowed_versions": {1, 2},
           "groups": {10: {"virtual_ip": "192.0.2.1", "version": 1}}}
    ok, _ = HsrpGuard(cfg).validate(legit_packet(
        version=1, dst_ip="224.0.0.2",
        virtual_mac=virtual_mac(1, 10)), now=100)
    ck("v1_only_when_config_allows", ok)
    # track decrement lowers effective priority for election checks
    g = HsrpGuard()
    g.validate(legit_packet(), now=100)  # active effective 110
    ok, r = g.validate(legit_packet(
        src_ip="192.0.2.3", src_mac="00:aa:bb:cc:dd:03",
        state="active", priority=100, track_decrement=60), now=101)
    ck("track_decrement_effective_priority", not ok
       and "active_claim_not_higher_than_fresh_active" in r)
    ev = HsrpGuard().evolve()
    ck("evolve_all_sealed", ev["sealed"] and ev["leaked"] == []
       and ev["legit_ok"])
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(f"{'PASS' if c else 'FAIL'} {name}")
    print(f"hsrp_code selftest {passed}/{len(checks)} "
          f"evolve_attacks={ev['attacks']} leaked={len(ev['leaked'])} "
          f"sellable=0 charging=false true_number_flipped=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
