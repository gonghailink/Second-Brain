#!/usr/bin/env python3
"""STP/RSTP/MSTP BPDU guard (local preparation, not deployed).

Fail-closed validation before a BPDU may affect root election, port
roles or topology state: superior-BPDU root-bridge takeover (priority-0
spoof), BPDU guard on edge ports, root guard / loop guard, TCN and
BPDU flooding, unauthorized designated bridge, MST region/digest
mismatch, PVST VLAN mismatch, bridge-ID / port-ID shape, timer and
message-age consistency, RSTP proposal/agreement flag abuse, and
destination/source MAC binding. Thresholds come from config, never
hard-coded acceptance. sellable=0, charging=false,
true_number_flipped=false.
"""
import re

MAC_RE = re.compile(r"^([0-9a-f]{2}:){5}[0-9a-f]{2}$")

DEFAULT_CFG = {
    "enabled": True,
    # (priority, mac) of this bridge; receiving our own ID = spoof
    "local_bridge_id": (32768, "00:11:22:33:44:55"),
    # exact allowlist of legitimate root bridge IDs (priority, mac)
    "allowed_roots": {(4096, "00:aa:bb:cc:dd:01")},
    # a root claiming priority below this floor is a takeover attempt
    "min_allowed_root_priority": 4096,
    # port -> role/edge/guard/vlan/mst expectations
    "ports": {
        "Gi0/1": {"role": "root", "edge": False, "bpdu_guard": False,
                  "root_guard": False, "loop_guard": True,
                  "vlans": {1, 10}, "designated_macs": {"00:aa:bb:cc:dd:01"}},
        "Gi0/2": {"role": "designated", "edge": False, "bpdu_guard": False,
                  "root_guard": True, "loop_guard": False,
                  "vlans": {1, 10}, "designated_macs": {"00:aa:bb:cc:dd:02"}},
        "Gi0/3": {"role": "edge", "edge": True, "bpdu_guard": True,
                  "root_guard": False, "loop_guard": False,
                  "vlans": {10}, "designated_macs": set()},
    },
    "allowed_versions": {0, 2, 3},        # STP, RSTP, MSTP
    "require_rstp_or_mstp": False,        # True rejects legacy STP downgrade
    "bpdu_dst_macs": {"01:80:c2:00:00:00"},       # IEEE BPDU multicast
    "pvst_dst_mac": "01:00:0c:cc:cc:cd",
    "allow_pvst": False,
    "mst_region": {"name": "region1", "revision": 1,
                   "digest": "a" * 32},
    "require_mst_region_match": True,     # applies to version 3
    # timer bounds (seconds), all config-driven
    "hello_range": (1, 10),
    "max_age_range": (6, 40),
    "forward_delay_range": (4, 30),
    "max_root_path_cost": 200000000,
    "max_bpdus_per_port_window": 60,
    "max_tcns_per_port_window": 10,
    "flood_window": 60,
    "max_topology_changes_window": 20,
}

def _norm_mac(mac):
    if not isinstance(mac, str):
        return None
    m = mac.strip().lower().replace("-", ":")
    return m if MAC_RE.match(m) else None

def _mac_kind(mac):
    """Return 'unicast'|'multicast'|'broadcast'|'zero'|None."""
    m = _norm_mac(mac)
    if m is None:
        return None
    if m == "00:00:00:00:00:00":
        return "zero"
    if m == "ff:ff:ff:ff:ff:ff":
        return "broadcast"
    return "multicast" if int(m.split(":")[0], 16) & 1 else "unicast"

def _bridge_id_ok(bid):
    """Bridge ID = (priority multiple of 4096, unicast mac)."""
    if not (isinstance(bid, (tuple, list)) and len(bid) == 2):
        return False
    prio, mac = bid
    return (isinstance(prio, int) and not isinstance(prio, bool)
            and 0 <= prio <= 61440 and prio % 4096 == 0
            and _mac_kind(mac) == "unicast")

def _bid_tuple(bid):
    if not _bridge_id_ok(bid):
        return None
    return (bid[0], _norm_mac(bid[1]))

class StpGuard:
    def __init__(self, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.bpdu_times = {}   # port -> [timestamps]
        self.tcn_times = {}    # port -> [timestamps]
        self.tc_times = []     # topology-change timestamps (all ports)
        self.last_seen = {}    # port -> last accepted BPDU ts

    # ---- main BPDU face ----
    def validate_bpdu(self, bpdu, now=0):
        """bpdu: dict(port, version, type, dst_mac, src_mac, root_id,
        root_path_cost, designated_id, designated_port, message_age,
        max_age, hello_time, forward_delay, flags{tc,tca,proposal,
        agreement,learning,forwarding,port_role}, vlan?, system_id_ext?,
        mst{name,revision,digest,remaining_hops}?).
        type: 0 config, 0x80 TCN, 2 RST/MST. Returns (ok, reasons)."""
        cfg, reasons = self.cfg, []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(bpdu, dict):
            return False, ["bad_bpdu"]
        port_name = bpdu.get("port")
        port = cfg["ports"].get(port_name)
        if port is None:
            return False, ["port_not_allowlisted"]
        # BPDU guard: any BPDU on an edge port is a rogue switch / loop
        if port.get("edge") and port.get("bpdu_guard"):
            return False, ["bpdu_guard_edge_port_violation_errdisable"]
        version = bpdu.get("version")
        if version not in cfg["allowed_versions"]:
            reasons.append("version_not_allowed")
        if cfg["require_rstp_or_mstp"] and version == 0:
            reasons.append("legacy_stp_downgrade_rejected")
        btype = bpdu.get("type")
        # version/type consistency: STP cfg=0/TCN=0x80, RST/MST=2
        if version == 0 and btype not in (0, 0x80):
            reasons.append("type_version_mismatch")
        if version in (2, 3) and btype != 2:
            reasons.append("type_version_mismatch")
        # destination binding: BPDUs go to the reserved multicast only
        dst = _norm_mac(bpdu.get("dst_mac"))
        pvst = dst == cfg["pvst_dst_mac"]
        if pvst and not cfg["allow_pvst"]:
            reasons.append("pvst_not_allowed")
        elif not pvst and dst not in cfg["bpdu_dst_macs"]:
            reasons.append("dst_mac_not_bpdu_multicast")
        src = _norm_mac(bpdu.get("src_mac"))
        if _mac_kind(src) != "unicast":
            reasons.append("src_mac_not_unicast")
        # VLAN / system-ID extension binding (PVST & MST instance)
        vlan = bpdu.get("vlan")
        if vlan is not None and vlan not in port.get("vlans", set()):
            reasons.append("vlan_not_on_port")
        ext = bpdu.get("system_id_ext")
        if ext is not None and vlan is not None and ext != vlan:
            reasons.append("system_id_ext_vlan_mismatch")
        # flood caps first (TCN flood is its own attack)
        if self._over_cap(self.bpdu_times, port_name, now,
                          cfg["max_bpdus_per_port_window"]):
            reasons.append("bpdu_flood_cap")
        if btype == 0x80:
            if self._over_cap(self.tcn_times, port_name, now,
                              cfg["max_tcns_per_port_window"]):
                reasons.append("tcn_flood_cap")
            # a TCN carries no root claim; one that does is forged
            if bpdu.get("root_id") is not None:
                reasons.append("tcn_with_root_claim_forged")
            return self._finish(bpdu, port_name, now, reasons, tcn=True)
        # ---- configuration / RST / MST BPDU body ----
        root = _bid_tuple(bpdu.get("root_id"))
        designated = _bid_tuple(bpdu.get("designated_id"))
        if root is None:
            reasons.append("bad_root_bridge_id")
        if designated is None:
            reasons.append("bad_designated_bridge_id")
        local = _bid_tuple(cfg["local_bridge_id"])
        if designated == local or root == local and designated == local:
            reasons.append("bridge_id_spoof_self")
        if designated is not None and src and designated[1] != src:
            reasons.append("designated_mac_src_mismatch")
        allowed_macs = port.get("designated_macs") or set()
        if allowed_macs and designated is not None \
                and designated[1] not in allowed_macs:
            reasons.append("designated_bridge_not_allowlisted_on_port")
        # root takeover: unknown root, or priority below the floor
        if root is not None:
            if root[0] < cfg["min_allowed_root_priority"]:
                reasons.append("superior_bpdu_root_takeover_priority")
            if root not in {(_bid_tuple(r)) for r in cfg["allowed_roots"]}:
                reasons.append("root_bridge_not_allowlisted")
            # root guard: a superior BPDU on a designated port must
            # never make this port root / re-root the segment
            if port.get("root_guard") and root < local:
                # legitimate root heard via designated port is still
                # root-inconsistent unless it is the known root path
                if root not in {(_bid_tuple(r))
                                for r in cfg["allowed_roots"]} \
                        or port.get("role") == "designated":
                    reasons.append("root_guard_superior_bpdu")
        cost = bpdu.get("root_path_cost")
        if (not isinstance(cost, int) or isinstance(cost, bool)
                or not 0 <= cost <= cfg["max_root_path_cost"]):
            reasons.append("root_path_cost_out_of_bounds")
        if root is not None and designated == root and cost not in (0, None):
            reasons.append("root_claims_nonzero_cost")
        # designated port ID: priority multiple of 16, number 1..4095
        dport = bpdu.get("designated_port")
        if not (isinstance(dport, (tuple, list)) and len(dport) == 2
                and isinstance(dport[0], int) and 0 <= dport[0] <= 240
                and dport[0] % 16 == 0
                and isinstance(dport[1], int) and 1 <= dport[1] <= 4095):
            reasons.append("bad_designated_port_id")
        # timers: ranges + IEEE relationships + message age freshness
        hello = bpdu.get("hello_time")
        max_age = bpdu.get("max_age")
        fwd = bpdu.get("forward_delay")
        msg_age = bpdu.get("message_age")
        def _num(v):
            return isinstance(v, (int, float)) and not isinstance(v, bool)
        if not (_num(hello) and cfg["hello_range"][0] <= hello
                <= cfg["hello_range"][1]):
            reasons.append("hello_time_out_of_range")
        if not (_num(max_age) and cfg["max_age_range"][0] <= max_age
                <= cfg["max_age_range"][1]):
            reasons.append("max_age_out_of_range")
        if not (_num(fwd) and cfg["forward_delay_range"][0] <= fwd
                <= cfg["forward_delay_range"][1]):
            reasons.append("forward_delay_out_of_range")
        if _num(hello) and _num(max_age) and max_age < 2 * (hello + 1):
            reasons.append("max_age_hello_relationship_broken")
        if _num(max_age) and _num(fwd) and fwd < (max_age / 2) + 1:
            reasons.append("forward_delay_max_age_relationship_broken")
        if not _num(msg_age) or msg_age < 0:
            reasons.append("bad_message_age")
        elif _num(max_age) and msg_age >= max_age:
            reasons.append("message_age_expired_stale_bpdu")
        # flags: proposal/agreement are RSTP/MSTP only; role must be sane
        flags = bpdu.get("flags") or {}
        if not isinstance(flags, dict):
            reasons.append("bad_flags")
            flags = {}
        if version == 0 and (flags.get("proposal") or flags.get("agreement")):
            reasons.append("rstp_flags_in_legacy_stp")
        if flags.get("agreement") and not flags.get("proposal") \
                and bpdu.get("expect_agreement") is not True:
            # unsolicited agreement can force rapid transition / loop
            reasons.append("unsolicited_agreement")
        if flags.get("port_role") not in (None, "designated", "root",
                                          "alternate", "backup"):
            reasons.append("bad_port_role_flag")
        if flags.get("tc"):
            if self._over_cap_list(self.tc_times, now,
                                   cfg["max_topology_changes_window"]):
                reasons.append("topology_change_flood_cap")
        # MST region binding
        if version == 3 and cfg["require_mst_region_match"]:
            mst = bpdu.get("mst") or {}
            want = cfg["mst_region"]
            if (mst.get("name") != want["name"]
                    or mst.get("revision") != want["revision"]
                    or mst.get("digest") != want["digest"]):
                reasons.append("mst_region_mismatch_boundary")
            hops = mst.get("remaining_hops")
            if hops is not None and (not isinstance(hops, int)
                                     or not 0 <= hops <= 255):
                reasons.append("bad_mst_remaining_hops")
            if hops == 0:
                reasons.append("mst_remaining_hops_exhausted")
        return self._finish(bpdu, port_name, now, reasons)

    def _over_cap(self, store, key, now, cap):
        lst = [t for t in store.get(key, [])
               if now - t < self.cfg["flood_window"]]
        store[key] = lst
        return len(lst) >= cap

    def _over_cap_list(self, lst, now, cap):
        lst[:] = [t for t in lst if now - t < self.cfg["flood_window"]]
        return len(lst) >= cap

    def _finish(self, bpdu, port_name, now, reasons, tcn=False):
        # only accepted BPDUs consume flood budget / refresh liveness,
        # so a forged flood cannot lock out the legitimate neighbor
        if not reasons:
            self.bpdu_times.setdefault(port_name, []).append(now)
            if tcn:
                self.tcn_times.setdefault(port_name, []).append(now)
            if (bpdu.get("flags") or {}).get("tc"):
                self.tc_times.append(now)
            self.last_seen[port_name] = now
        return (not reasons), reasons

    # ---- loop guard face ----
    def check_silence(self, port_name, now, max_age=20):
        """Root/alternate port gone silent past max_age: loop guard
        holds it loop-inconsistent instead of letting it forward."""
        port = self.cfg["ports"].get(port_name)
        if port is None:
            return False, ["port_not_allowlisted"]
        if not port.get("loop_guard"):
            return True, []
        last = self.last_seen.get(port_name)
        if last is None:
            return False, ["loop_guard_no_bpdu_ever_seen"]
        if now - last > max_age:
            return False, ["loop_guard_silence_loop_inconsistent"]
        return True, []

    # ---- evolution face: mutation attacks must all stay sealed ----
    def evolve(self):
        base = legit_bpdu()
        attacks = {}
        def mut(name, **kw):
            b = dict(base); b.update(kw); attacks[name] = b
        mut("root_takeover_prio0",
            root_id=(0, "00:de:ad:be:ef:00"),
            designated_id=(0, "00:de:ad:be:ef:00"),
            src_mac="00:de:ad:be:ef:00", root_path_cost=0)
        mut("unknown_root", root_id=(4096, "00:de:ad:be:ef:01"))
        mut("edge_port_rogue_switch", port="Gi0/3")
        mut("root_guard_superior", port="Gi0/2")
        mut("designated_not_allowlisted",
            designated_id=(8192, "00:de:ad:be:ef:02"),
            src_mac="00:de:ad:be:ef:02")
        mut("src_designated_mismatch", src_mac="00:de:ad:be:ef:03")
        mut("self_spoof", designated_id=(32768, "00:11:22:33:44:55"),
            src_mac="00:11:22:33:44:55")
        mut("bad_priority_step", root_id=(4097, "00:aa:bb:cc:dd:01"))
        mut("multicast_bridge_mac",
            designated_id=(8192, "01:00:5e:00:00:01"),
            src_mac="01:00:5e:00:00:01")
        mut("dst_not_bpdu_multicast", dst_mac="00:aa:bb:cc:dd:99")
        mut("pvst_not_allowed", dst_mac="01:00:0c:cc:cc:cd", vlan=10)
        mut("vlan_not_on_port", vlan=99, system_id_ext=99)
        mut("ext_vlan_mismatch", vlan=10, system_id_ext=1)
        mut("stale_message_age", message_age=20)
        mut("timer_relationship", hello_time=10, max_age=20)
        mut("hello_out_of_range", hello_time=0)
        mut("cost_negative", root_path_cost=-1)
        mut("root_nonzero_cost", designated_id=(4096, "00:aa:bb:cc:dd:01"),
            root_path_cost=19)
        mut("bad_port_id", designated_port=(17, 1))
        mut("legacy_rstp_flags", version=0, type=0,
            flags={"proposal": True})
        mut("unsolicited_agreement", flags={"agreement": True})
        mut("mst_region_mismatch", version=3,
            mst={"name": "evil", "revision": 9, "digest": "b" * 32,
                 "remaining_hops": 20})
        mut("mst_hops_exhausted", version=3,
            mst={"name": "region1", "revision": 1, "digest": "a" * 32,
                 "remaining_hops": 0})
        mut("tcn_with_root_claim", type=0x80, version=0)
        mut("unknown_port", port="Gi9/9")
        mut("bad_version", version=1)
        leaked = []
        for name, b in attacks.items():
            ok, _ = StpGuard(self.cfg).validate_bpdu(b, now=1000)
            if ok:
                leaked.append(name)
        # flood attacks need state: TCN flood + BPDU flood
        g = StpGuard({**self.cfg, "max_tcns_per_port_window": 3})
        tcn = {"port": "Gi0/1", "version": 0, "type": 0x80,
               "dst_mac": "01:80:c2:00:00:00",
               "src_mac": "00:aa:bb:cc:dd:01"}
        results = [g.validate_bpdu(dict(tcn), now=1000 + i)[0]
                   for i in range(5)]
        if results[-1]:
            leaked.append("tcn_flood")
        g2 = StpGuard({**self.cfg, "max_bpdus_per_port_window": 3})
        results = [g2.validate_bpdu(legit_bpdu(), now=1000 + i)[0]
                   for i in range(5)]
        if results[-1]:
            leaked.append("bpdu_flood")
        legit_ok, _ = StpGuard(self.cfg).validate_bpdu(legit_bpdu(), now=1000)
        return {"attacks": len(attacks) + 2, "leaked": leaked,
                "sealed": not leaked and legit_ok, "legit_ok": legit_ok}

def legit_bpdu():
    return {"port": "Gi0/1", "version": 2, "type": 2,
            "dst_mac": "01:80:c2:00:00:00", "src_mac": "00:aa:bb:cc:dd:01",
            "root_id": (4096, "00:aa:bb:cc:dd:01"), "root_path_cost": 0,
            "designated_id": (4096, "00:aa:bb:cc:dd:01"),
            "designated_port": (128, 1), "message_age": 0, "max_age": 20,
            "hello_time": 2, "forward_delay": 15,
            "flags": {"port_role": "designated"}, "vlan": 1,
            "system_id_ext": 1}

def selftest():
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    g = StpGuard()
    ok, r = g.validate_bpdu(legit_bpdu(), now=100)
    ck("legit_rstp_root_bpdu_passes", ok and not r)
    # root takeover priority 0
    b = legit_bpdu(); b.update(root_id=(0, "00:de:ad:be:ef:00"),
        designated_id=(0, "00:de:ad:be:ef:00"),
        src_mac="00:de:ad:be:ef:00")
    ok, r = StpGuard().validate_bpdu(b, now=100)
    ck("root_takeover_blocked", not ok and
       "superior_bpdu_root_takeover_priority" in r)
    # edge BPDU guard
    b = legit_bpdu(); b["port"] = "Gi0/3"
    ok, r = StpGuard().validate_bpdu(b, now=100)
    ck("bpdu_guard_edge", not ok and
       "bpdu_guard_edge_port_violation_errdisable" in r)
    # root guard on designated port
    b = legit_bpdu(); b["port"] = "Gi0/2"
    ok, r = StpGuard().validate_bpdu(b, now=100)
    ck("root_guard_superior", not ok and "root_guard_superior_bpdu" in r)
    # stale BPDU
    b = legit_bpdu(); b["message_age"] = 20
    ok, r = StpGuard().validate_bpdu(b, now=100)
    ck("stale_message_age", not ok and "message_age_expired_stale_bpdu" in r)
    # timer relationship
    b = legit_bpdu(); b["hello_time"] = 10
    ok, r = StpGuard().validate_bpdu(b, now=100)
    ck("timer_relationship", not ok and
       "max_age_hello_relationship_broken" in r)
    # MST region match passes, mismatch blocked
    b = legit_bpdu(); b["version"] = 3
    b["mst"] = {"name": "region1", "revision": 1, "digest": "a" * 32,
                "remaining_hops": 20}
    ok, _ = StpGuard().validate_bpdu(b, now=100)
    ck("mst_region_match_passes", ok)
    b["mst"] = {"name": "region1", "revision": 2, "digest": "a" * 32,
                "remaining_hops": 20}
    ok, r = StpGuard().validate_bpdu(b, now=100)
    ck("mst_region_mismatch", not ok and "mst_region_mismatch_boundary" in r)
    # TCN legit then flood cap (config-driven)
    g = StpGuard({**DEFAULT_CFG, "max_tcns_per_port_window": 2})
    tcn = {"port": "Gi0/1", "version": 0, "type": 0x80,
           "dst_mac": "01:80:c2:00:00:00", "src_mac": "00:aa:bb:cc:dd:01"}
    r1 = g.validate_bpdu(dict(tcn), now=100)[0]
    r2 = g.validate_bpdu(dict(tcn), now=101)[0]
    ok, r = g.validate_bpdu(dict(tcn), now=102)
    ck("tcn_flood_cap_config", r1 and r2 and not ok
       and "tcn_flood_cap" in r)
    # config change: raising cap admits the third TCN
    g = StpGuard({**DEFAULT_CFG, "max_tcns_per_port_window": 5})
    results = [g.validate_bpdu(dict(tcn), now=100 + i)[0] for i in range(3)]
    ck("tcn_cap_config_raised", all(results))
    # loop guard silence
    g = StpGuard()
    g.validate_bpdu(legit_bpdu(), now=100)
    ok, _ = g.check_silence("Gi0/1", now=110, max_age=20)
    ok2, r = g.check_silence("Gi0/1", now=200, max_age=20)
    ck("loop_guard_silence", ok and not ok2 and
       "loop_guard_silence_loop_inconsistent" in r)
    # disabled guard fails closed (non-strict True too)
    ok, r = StpGuard({**DEFAULT_CFG, "enabled": 1}).validate_bpdu(
        legit_bpdu(), now=100)
    ck("disabled_fail_closed", not ok
       and "guard_disabled_fail_closed" in r)
    # legacy downgrade rejected when config requires RSTP/MSTP
    b = legit_bpdu(); b.update(version=0, type=0, flags={})
    ok, r = StpGuard({**DEFAULT_CFG,
                      "require_rstp_or_mstp": True}).validate_bpdu(b, now=100)
    ck("legacy_downgrade_config", not ok
       and "legacy_stp_downgrade_rejected" in r)
    # forged flood does not consume budget: legit still passes after
    g = StpGuard({**DEFAULT_CFG, "max_bpdus_per_port_window": 2})
    bad = legit_bpdu(); bad["message_age"] = 99
    for i in range(5):
        g.validate_bpdu(dict(bad), now=100 + i)
    ok, _ = g.validate_bpdu(legit_bpdu(), now=110)
    ck("forged_flood_no_budget_poison", ok)
    ev = StpGuard().evolve()
    ck("evolve_all_sealed", ev["sealed"] and ev["leaked"] == []
       and ev["legit_ok"])
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(f"{'PASS' if c else 'FAIL'} {name}")
    print(f"stp_code selftest {passed}/{len(checks)} "
          f"evolve_attacks={ev['attacks']} leaked={len(ev['leaked'])} "
          f"sellable=0 charging=false true_number_flipped=false")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
