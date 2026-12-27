#!/usr/bin/env python3
"""ECMP (equal-cost multipath) selection guard (local preparation).

Equal cost means equal: members with a higher cost are never silently
folded into the group (unequal-cost needs explicit weighted mode, and
even then cost spread is capped by config). Flow selection uses
weighted rendezvous (highest-random-weight) hashing so removing one
member only moves that member's flows -- no full rehash storm. Hash
inputs are whitelisted flow fields only; credential-shaped fields are
refused, tenant must match the group, and the hash seed is referenced
by id, never carried as a secret value. Same seed + same fields on
two tiers is hash polarization and is rejected. Per-packet spraying
(reordering) is off unless config explicitly opens it. Member flap
damping, capacity ceilings and weight bounds all come from config,
not hard-coded. sellable=0, charging=false, true_number_flipped=false,
not deployed, no real forwarding touched.
"""
import hashlib
import ipaddress
import math
import re

DEFAULT_CFG = {
    "enabled": True,
    "max_members": 64,
    "min_members": 1,
    "max_weight": 1000,
    "allow_unequal_cost": False,   # strict ECMP by default
    "max_cost_spread": 0,          # only consulted if unequal allowed
    "hash_fields": ["src", "dst", "proto", "sport", "dport"],
    "require_entropy_fields": ["src", "dst"],
    "allowed_protos": ["tcp", "udp", "sctp", "icmp", "icmpv6"],
    "per_packet_spray": False,     # reordering risk: off unless opened
    "max_flap_in_window": 5,
    "flap_window_s": 60,
    "max_disruption_ratio": 0.5,   # removal may move at most this share
    "seed_id_pattern": r"^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$",
}

_FIELD_OK = {"src", "dst", "proto", "sport", "dport", "vlan", "tenant",
             "flow_label", "in_iface"}
_SECRET_FIELD = re.compile(
    r"(pass|secret|token|credential|private|api[_-]?key|auth)", re.I)
_SECRET_VALUE = re.compile(
    r"(sk-[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{12,}|-----BEGIN)")


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


class EcmpGroup:
    """group = {"id","tenant","seed_id","members":[
        {"id","next_hop","cost","weight"?,"admin_up"?,"healthy"?}]}"""

    def __init__(self, group, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.group = group
        self.errors = []
        self.members = []       # eligible (admin_up and healthy) members
        self.all_members = []
        self._flaps = {}        # member id -> [timestamps]
        self._load()

    @property
    def ok(self):
        return not self.errors

    def _load(self):
        cfg, g = self.cfg, self.group
        if cfg.get("enabled") is not True:
            self.errors.append("disabled_fail_closed")
            return
        if not isinstance(g, dict):
            self.errors.append("group_not_dict")
            return
        for k in g:
            if _SECRET_FIELD.search(str(k)):
                self.errors.append("secret_field_in_group")
                return
        if not isinstance(g.get("id"), str) or not g["id"]:
            self.errors.append("bad_group_id")
            return
        if not isinstance(g.get("tenant"), str) or not g["tenant"]:
            self.errors.append("bad_tenant")
            return
        seed = g.get("seed_id")
        if (not isinstance(seed, str)
                or not re.match(cfg["seed_id_pattern"], seed)
                or _SECRET_VALUE.search(seed)):
            self.errors.append("bad_seed_id")
            return
        fields = cfg["hash_fields"]
        if (not isinstance(fields, list) or not fields
                or any(f not in _FIELD_OK for f in fields)
                or len(set(fields)) != len(fields)):
            self.errors.append("bad_hash_fields")
            return
        for f in cfg["require_entropy_fields"]:
            if f not in fields:
                self.errors.append("entropy_field_not_hashed")
                return
        members = g.get("members")
        if not isinstance(members, list) or not members:
            self.errors.append("members_missing")
            return
        if len(members) > cfg["max_members"]:
            self.errors.append("too_many_members")
            return
        seen_id, seen_nh = set(), set()
        costs = []
        for m in members:
            if not isinstance(m, dict):
                self.errors.append("member_not_dict")
                return
            for k in m:
                if _SECRET_FIELD.search(str(k)):
                    self.errors.append("secret_field_in_member")
                    return
            mid, nh = m.get("id"), m.get("next_hop")
            if not isinstance(mid, str) or not mid or mid in seen_id:
                self.errors.append("bad_or_duplicate_member_id")
                return
            if not isinstance(nh, str) or not nh or nh in seen_nh:
                self.errors.append("bad_or_duplicate_next_hop")
                return
            seen_id.add(mid)
            seen_nh.add(nh)
            cost = m.get("cost")
            if not _is_int(cost) or cost < 0:
                self.errors.append("bad_cost")
                return
            costs.append(cost)
            w = m.get("weight", 1)
            if not _is_int(w) or w < 1 or w > cfg["max_weight"]:
                self.errors.append("bad_weight")
                return
            for flag in ("admin_up", "healthy"):
                if flag in m and not isinstance(m[flag], bool):
                    self.errors.append("bad_member_flag")
                    return
            self.all_members.append(
                {"id": mid, "next_hop": nh, "cost": cost, "weight": w,
                 "admin_up": m.get("admin_up", True),
                 "healthy": m.get("healthy", True)})
        spread = max(costs) - min(costs)
        if spread and not cfg["allow_unequal_cost"]:
            self.errors.append("unequal_cost_in_ecmp_group")
            return
        if spread > cfg["max_cost_spread"]:
            self.errors.append("cost_spread_over_ceiling")
            return
        self.members = [m for m in self.all_members
                        if m["admin_up"] and m["healthy"]]
        if len(self.members) < cfg["min_members"]:
            self.errors.append("no_eligible_member")
            return
        self.cost = min(costs)
        self.total_weight = sum(m["weight"] for m in self.members)

    # ---------- flow validation ----------
    def _flow_key(self, flow):
        cfg = self.cfg
        if not isinstance(flow, dict):
            return None, "flow_not_dict"
        for k, v in flow.items():
            if _SECRET_FIELD.search(str(k)):
                return None, "secret_field_in_flow"
            if isinstance(v, str) and _SECRET_VALUE.search(v):
                return None, "secret_value_in_flow"
            if k not in _FIELD_OK and k != "packet_seq":
                return None, "unknown_flow_field"
        if flow.get("tenant", self.group["tenant"]) != self.group["tenant"]:
            return None, "tenant_mismatch"
        if "packet_seq" in flow and not cfg["per_packet_spray"]:
            return None, "per_packet_spray_not_open"
        parts = []
        for f in cfg["hash_fields"]:
            if f not in flow:
                if f in cfg["require_entropy_fields"]:
                    return None, "entropy_field_missing"
                parts.append("")
                continue
            v = flow[f]
            if f in ("src", "dst"):
                try:
                    v = str(ipaddress.ip_address(v))
                except Exception:
                    return None, "bad_flow_ip"
            elif f == "proto":
                if v not in cfg["allowed_protos"]:
                    return None, "proto_not_allowed"
            elif f in ("sport", "dport"):
                if not _is_int(v) or not (0 <= v <= 65535):
                    return None, "bad_port"
            elif f == "vlan":
                if not _is_int(v) or not (0 <= v <= 4094):
                    return None, "bad_vlan"
            elif f == "flow_label":
                if not _is_int(v) or not (0 <= v <= 0xFFFFF):
                    return None, "bad_flow_label"
            parts.append(str(v))
        if "packet_seq" in flow:
            if not _is_int(flow["packet_seq"]) or flow["packet_seq"] < 0:
                return None, "bad_packet_seq"
            parts.append(str(flow["packet_seq"]))
        return "\x1f".join(parts), None

    def _score(self, key, member):
        h = hashlib.sha256(
            (self.group["seed_id"] + "\x1f" + key + "\x1f"
             + member["id"]).encode()).digest()
        u = (int.from_bytes(h[:8], "big") + 1) / (2 ** 64 + 1)
        # weighted rendezvous: smaller wins; weight bends the odds
        return -math.log(u) / member["weight"]

    def select(self, flow, members=None):
        if not self.ok:
            return {"ok": False, "errors": list(self.errors)}
        key, err = self._flow_key(flow)
        if err:
            return {"ok": False, "errors": [err]}
        pool = members if members is not None else self.members
        if not pool:
            return {"ok": False, "errors": ["no_eligible_member"]}
        best = min(pool, key=lambda m: (self._score(key, m), m["id"]))
        return {"ok": True, "member": best["id"],
                "next_hop": best["next_hop"], "cost": self.cost,
                "group": self.group["id"]}

    # ---------- distribution / disruption evidence ----------
    def distribution(self, flows):
        counts = {m["id"]: 0 for m in self.members}
        for fl in flows:
            r = self.select(fl)
            if not r["ok"]:
                return {"ok": False, "errors": r["errors"]}
            counts[r["member"]] += 1
        total = sum(counts.values()) or 1
        return {"ok": True, "counts": counts,
                "shares": {k: v / total for k, v in counts.items()},
                "expected": {m["id"]: m["weight"] / self.total_weight
                             for m in self.members}}

    def removal_disruption(self, flows, remove_id):
        """Flows that move when one member leaves; rendezvous hashing
        must move only that member's flows, never reshuffle the rest."""
        if remove_id not in {m["id"] for m in self.members}:
            return {"ok": False, "errors": ["unknown_member"]}
        rest = [m for m in self.members if m["id"] != remove_id]
        if not rest:
            return {"ok": False, "errors": ["removal_empties_group"]}
        moved = reshuffled = 0
        for fl in flows:
            before = self.select(fl)["member"]
            after = self.select(fl, members=rest)["member"]
            if before != after:
                moved += 1
                if before != remove_id:
                    reshuffled += 1
        ratio = moved / (len(flows) or 1)
        return {"ok": reshuffled == 0
                and ratio <= self.cfg["max_disruption_ratio"],
                "moved": moved, "reshuffled_others": reshuffled,
                "ratio": ratio}

    # ---------- polarization / flap guards ----------
    def check_polarization(self, other):
        """Two tiers hashing the same fields with the same seed pick the
        same member index -- polarization. Different seed or fields ok."""
        if not isinstance(other, EcmpGroup) or not other.ok or not self.ok:
            return {"ok": False, "errors": ["bad_peer_group"]}
        same = (self.group["seed_id"] == other.group["seed_id"]
                and self.cfg["hash_fields"] == other.cfg["hash_fields"])
        return {"ok": not same,
                "errors": ["hash_polarization_same_seed_fields"] if same
                else []}

    def note_flap(self, member_id, now):
        if member_id not in {m["id"] for m in self.all_members}:
            return {"ok": False, "errors": ["unknown_member"]}
        if not isinstance(now, (int, float)) or isinstance(now, bool):
            return {"ok": False, "errors": ["bad_time"]}
        hist = [t for t in self._flaps.get(member_id, [])
                if now - t <= self.cfg["flap_window_s"]]
        hist.append(now)
        self._flaps[member_id] = hist
        damped = len(hist) > self.cfg["max_flap_in_window"]
        return {"ok": True, "flaps_in_window": len(hist),
                "damped": damped,
                "action": "hold_down" if damped else "track"}

    def evolve(self):
        base = {"id": "g1", "tenant": "t1", "seed_id": "seed-tier1",
                "members": [{"id": "m1", "next_hop": "10.0.0.1",
                             "cost": 10},
                            {"id": "m2", "next_hop": "10.0.0.2",
                             "cost": 10}]}
        flow = {"src": "192.0.2.1", "dst": "198.51.100.9",
                "proto": "tcp", "sport": 12345, "dport": 443}
        attacks = []

        def grp(**kw):
            import copy
            g = copy.deepcopy(base)
            g.update(kw)
            return g

        def mem(i, **kw):
            import copy
            g = copy.deepcopy(base)
            g["members"][i].update(kw)
            return g

        cases = [
            ("unequal_cost", grp(members=[
                {"id": "m1", "next_hop": "10.0.0.1", "cost": 10},
                {"id": "m2", "next_hop": "10.0.0.2", "cost": 11}]),
             flow),
            ("dup_member", mem(1, id="m1"), flow),
            ("dup_next_hop", mem(1, next_hop="10.0.0.1"), flow),
            ("zero_weight", mem(0, weight=0), flow),
            ("huge_weight", mem(0, weight=10 ** 9), flow),
            ("bool_weight", mem(0, weight=True), flow),
            ("negative_cost", mem(0, cost=-1), flow),
            ("all_down", grp(members=[
                {"id": "m1", "next_hop": "10.0.0.1", "cost": 10,
                 "healthy": False},
                {"id": "m2", "next_hop": "10.0.0.2", "cost": 10,
                 "admin_up": False}]), flow),
            ("secret_seed", grp(seed_id="sk-1234567890abcdef"), flow),
            ("no_tenant", grp(tenant=""), flow),
            ("tenant_mismatch", base, dict(flow, tenant="other")),
            ("secret_flow_field", base, dict(flow, api_key="x")),
            ("bad_src_ip", base, dict(flow, src="999.1.1.1")),
            ("bad_port", base, dict(flow, sport=70000)),
            ("bad_proto", base, dict(flow, proto="gre")),
            ("missing_entropy", base,
             {k: v for k, v in flow.items() if k != "src"}),
            ("packet_spray_closed", base, dict(flow, packet_seq=3)),
            ("unknown_field", base, dict(flow, user_agent="x")),
        ]
        leaked = 0
        for name, g, fl in cases:
            eng = EcmpGroup(g)
            r = eng.select(fl) if eng.ok else {"ok": False}
            blocked = not r["ok"]
            attacks.append({"name": name, "blocked": blocked})
            if not blocked:
                leaked += 1
        # polarization attack: identical twin tier must be flagged
        twin = EcmpGroup(grp(id="g2"))
        pol = EcmpGroup(base).check_polarization(twin)
        attacks.append({"name": "polarization_twin",
                        "blocked": not pol["ok"]})
        if pol["ok"]:
            leaked += 1
        return {"attacks": len(attacks), "leaked": leaked,
                "sealed": leaked == 0, "cases": attacks}


def _flows(n=400):
    return [{"src": f"192.0.2.{i % 250 + 1}",
             "dst": "198.51.100.9", "proto": "tcp",
             "sport": 1024 + i, "dport": 443} for i in range(n)]


def _group(weights=(1, 1, 1, 1)):
    return {"id": "g1", "tenant": "t1", "seed_id": "seed-tier1",
            "members": [{"id": f"m{i+1}", "next_hop": f"10.0.0.{i+1}",
                         "cost": 10, "weight": w}
                        for i, w in enumerate(weights)]}


def selftest():
    passed = n = 0

    def check(name, cond):
        nonlocal passed, n
        n += 1
        if cond:
            passed += 1
        else:
            print("FAIL", name)

    eng = EcmpGroup(_group())
    check("group_ok", eng.ok and len(eng.members) == 4)
    fl = _flows(1)[0]
    r1, r2 = eng.select(fl), eng.select(dict(fl))
    check("deterministic_affinity", r1["ok"] and r1 == r2)
    dist = eng.distribution(_flows(800))
    check("roughly_even", dist["ok"] and all(
        0.15 < s < 0.35 for s in dist["shares"].values()))
    weng = EcmpGroup(_group(weights=(3, 1)))
    wdist = weng.distribution(_flows(800))
    check("weighted_share", wdist["ok"]
          and wdist["shares"]["m1"] > 0.6)
    dis = eng.removal_disruption(_flows(800), "m2")
    check("removal_moves_only_own", dis["ok"]
          and dis["reshuffled_others"] == 0 and dis["moved"] > 0)
    check("removal_unknown_rejected",
          not eng.removal_disruption(_flows(10), "nope")["ok"])
    down = _group()
    down["members"][0]["healthy"] = False
    deng = EcmpGroup(down)
    check("unhealthy_excluded", deng.ok and len(deng.members) == 3
          and all(deng.select(f)["member"] != "m1"
                  for f in _flows(50)))
    check("unequal_rejected_by_default",
          not EcmpGroup({"id": "g", "tenant": "t", "seed_id": "seed-x1",
                         "members": [
                             {"id": "a", "next_hop": "10.0.0.1",
                              "cost": 1},
                             {"id": "b", "next_hop": "10.0.0.2",
                              "cost": 2}]}).ok)
    check("unequal_within_config_spread",
          EcmpGroup({"id": "g", "tenant": "t", "seed_id": "seed-x1",
                     "members": [{"id": "a", "next_hop": "10.0.0.1",
                                  "cost": 1},
                                 {"id": "b", "next_hop": "10.0.0.2",
                                  "cost": 2}]},
                    {"allow_unequal_cost": True,
                     "max_cost_spread": 1}).ok)
    twin = EcmpGroup(dict(_group(), id="g2"))
    check("polarization_flagged",
          not eng.check_polarization(twin)["ok"])
    other_seed = EcmpGroup(dict(_group(), id="g2",
                                seed_id="seed-tier2"))
    check("different_seed_ok", eng.check_polarization(other_seed)["ok"])
    check("spray_closed_by_default",
          not eng.select(dict(fl, packet_seq=1))["ok"])
    check("spray_open_by_config",
          EcmpGroup(_group(), {"per_packet_spray": True})
          .select(dict(fl, packet_seq=1))["ok"])
    flap = None
    for t in range(7):
        flap = eng.note_flap("m1", 1000 + t)
    check("flap_damped", flap["ok"] and flap["damped"]
          and flap["action"] == "hold_down")
    check("member_cap_config",
          not EcmpGroup(_group(), {"max_members": 2}).ok
          and EcmpGroup(_group(), {"max_members": 8}).ok)
    check("disabled_fail_closed",
          not EcmpGroup(_group(), {"enabled": False}).ok)
    ev = eng.evolve()
    check("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    print(f"ecmp_code selftest {passed}/{n} evolve_attacks={ev['attacks']}")
    return 0 if passed == n else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
