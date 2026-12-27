#!/usr/bin/env python3
"""Anycast guard (local preparation, not deployed).

Fail-closed validation for anycast service announcements and serving:
only authorized sites/ASNs may announce the exact configured prefix
(RPKI-valid, no unauthorized more-specifics, no bogon/default, community
allowlist, flap/rate damping), a site may announce only after a healthy
streak and must withdraw on critical failure or drain (no blackholing),
observed catchment must match expected shares with only known sites
serving (hijack detection), responses must carry an authorized node
identity and consistent service version, and long-lived TCP flows must
be pinned rather than ride catchment shifts. Thresholds from config.
sellable=0, charging=false, true_number_flipped=false.
"""
import ipaddress
from collections import defaultdict, deque

DEFAULT_CFG = {
    "enabled": True,
    # prefix -> {"service_ip": str, "expected_version": str|None,
    #   "sites": {site: {"asn": int, "node_id": str, "region": str}},
    #   "communities": {str,...}, "max_len": int|None,
    #   "expected_share": {site: float}}
    "prefixes": {},
    "require_rpki_valid": True,
    "allow_more_specific": False,
    "min_healthy_streak": 3,        # consecutive healthy reports to announce
    "min_capacity_headroom": 0.15,  # withdraw below this headroom ratio
    "flap_window": 600, "flap_max": 6,          # announce transitions / site
    "announce_window": 60, "announce_max": 30,  # announcements / site+prefix
    "catchment_min_samples": 100,
    "catchment_max_deviation": 0.25,            # share points vs expected
    "max_unpinned_tcp_s": 300,
}

_BOGON_NETS = [ipaddress.ip_network(n) for n in (
    "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8",
    "169.254.0.0/16", "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24",
    "192.168.0.0/16", "198.51.100.0/24", "203.0.113.0/24",
    "224.0.0.0/4", "240.0.0.0/4", "::1/128", "fc00::/7", "fe80::/10",
    "ff00::/8", "2001:db8::/32")]

def _is_bogon(net):
    return any(net.version == b.version and net.subnet_of(b)
               for b in _BOGON_NETS)

class AnycastGuard:
    def __init__(self, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.streak = defaultdict(int)        # (prefix, site) -> healthy streak
        self.announcing = set()               # (prefix, site)
        self.flaps = defaultdict(deque)       # (prefix, site) -> [ts]
        self.announces = defaultdict(deque)   # (prefix, site) -> [ts]

    def _window(self, table, key, now, window, limit):
        q = table[key]
        while q and q[0] <= now - window:
            q.popleft()
        q.append(now)
        return len(q) > limit

    def _lookup(self, prefix):
        """Return (cfg_prefix, pcfg, net, reasons) for an announced prefix."""
        try:
            net = ipaddress.ip_network(str(prefix), strict=True)
        except ValueError:
            return None, None, None, ["bad_prefix"]
        if net.prefixlen == 0:
            return None, None, net, ["default_route_rejected"]
        if _is_bogon(net):
            return None, None, net, ["bogon_prefix_rejected"]
        for pfx, pcfg in (self.cfg.get("prefixes") or {}).items():
            try:
                base = ipaddress.ip_network(pfx, strict=True)
            except ValueError:
                continue
            if net == base:
                return pfx, pcfg, net, []
            if (net.version == base.version and net.subnet_of(base)
                    and net.prefixlen > base.prefixlen):
                if not self.cfg.get("allow_more_specific"):
                    return pfx, pcfg, net, ["more_specific_rejected"]
                max_len = pcfg.get("max_len")
                if max_len is None or net.prefixlen > int(max_len):
                    return pfx, pcfg, net, ["more_specific_beyond_max_len"]
                return pfx, pcfg, net, []
        return None, None, net, ["prefix_not_configured"]

    def validate_announcement(self, ann, now=0):
        """ann dict: prefix, site, origin_asn, rpki, communities, as_path,
        next_hop. Only an authorized site may originate the prefix."""
        cfg, reasons = self.cfg, []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(ann, dict):
            return False, ["bad_announcement"]
        pfx, pcfg, net, why = self._lookup(ann.get("prefix"))
        reasons += why
        if pcfg is None:
            return False, reasons
        sites = pcfg.get("sites") or {}
        if not sites:
            return False, reasons + ["no_sites_fail_closed"]
        site = ann.get("site")
        scfg = sites.get(site)
        if scfg is None:
            reasons.append("unauthorized_site_announcing")
        else:
            if ann.get("origin_asn") != scfg.get("asn"):
                reasons.append("origin_asn_mismatch_for_site")
            # next-hop must be the site's own unicast node address if pinned
            pinned = scfg.get("next_hop")
            if pinned and ann.get("next_hop") != pinned:
                reasons.append("next_hop_not_site_node")
        # any origin ASN outside the authorized set is a hijack, site or not
        if ann.get("origin_asn") not in {s.get("asn") for s in sites.values()}:
            reasons.append("unauthorized_origin_asn_hijack")
        path = ann.get("as_path") or []
        if not path or path[-1] != ann.get("origin_asn"):
            reasons.append("as_path_origin_mismatch")
        if len(path) != len(set(path)):
            reasons.append("as_path_loop")
        rpki = ann.get("rpki")
        if rpki == "invalid":
            reasons.append("rpki_invalid")
        elif cfg.get("require_rpki_valid") and rpki != "valid":
            reasons.append("rpki_not_valid")
        allowed_comm = pcfg.get("communities") or set()
        for c in ann.get("communities") or []:
            if c not in allowed_comm:
                reasons.append("community_not_allowlisted")
                break
        if self._window(self.announces, (pfx, site), now,
                        cfg["announce_window"], cfg["announce_max"]):
            reasons.append("announcement_rate_exceeded")
        return not reasons, reasons

    def check_health(self, report, now=0):
        """Decide announce/withdraw for one site. Returns (announce, reasons).
        Announce only after min_healthy_streak consecutive healthy reports;
        critical failure, drain, low headroom or version drift withdraws
        immediately (a sick anycast node must not blackhole its catchment).
        Flap damping holds a bouncing site withdrawn."""
        cfg, reasons = self.cfg, []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(report, dict):
            return False, ["bad_report"]
        pfx, pcfg, net, why = self._lookup(report.get("prefix"))
        if pcfg is None or why:
            return False, why or ["prefix_not_configured"]
        site = report.get("site")
        scfg = (pcfg.get("sites") or {}).get(site)
        if scfg is None:
            return False, ["unauthorized_site"]
        if report.get("node_id") != scfg.get("node_id"):
            return False, ["node_identity_mismatch"]
        key = (pfx, site)
        healthy = True
        checks = report.get("checks")
        if not isinstance(checks, dict) or not checks or not all(
                v is True for v in checks.values()):
            healthy = False; reasons.append("health_check_failed")
        if report.get("draining") is True:
            healthy = False; reasons.append("draining_withdraw")
        headroom = report.get("capacity_headroom")
        if not isinstance(headroom, (int, float)) or isinstance(headroom, bool) \
                or headroom < cfg["min_capacity_headroom"]:
            healthy = False; reasons.append("capacity_headroom_low")
        expected_version = pcfg.get("expected_version")
        if expected_version and report.get("version") != expected_version:
            healthy = False; reasons.append("service_version_inconsistent")
        if healthy:
            self.streak[key] += 1
        else:
            self.streak[key] = 0
        want = healthy and self.streak[key] >= cfg["min_healthy_streak"]
        if want and key not in self.announcing:
            # flap damping: too many transitions -> hold withdrawn
            if self._window(self.flaps, key, now,
                            cfg["flap_window"], cfg["flap_max"]):
                return False, reasons + ["flap_damped_hold_withdrawn"]
            self.announcing.add(key)
        elif not want and key in self.announcing:
            self.announcing.discard(key)
            self._window(self.flaps, key, now,
                         cfg["flap_window"], cfg["flap_max"])
        if healthy and not want:
            reasons.append("healthy_streak_not_met_yet")
        return key in self.announcing, reasons

    def validate_catchment(self, obs, now=0):
        """obs dict: prefix, samples {site: count}. Unknown site serving =
        hijack suspect; share far from expected = catchment manipulation
        or a site silently down/hijacked."""
        cfg, reasons = self.cfg, []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(obs, dict):
            return False, ["bad_observation"]
        pfx, pcfg, net, why = self._lookup(obs.get("prefix"))
        if pcfg is None or why:
            return False, why or ["prefix_not_configured"]
        samples = obs.get("samples")
        if not isinstance(samples, dict) or not samples:
            return False, ["no_samples"]
        sites = pcfg.get("sites") or {}
        for site, count in samples.items():
            if site not in sites:
                reasons.append("unknown_site_serving_hijack_suspect")
            if not isinstance(count, int) or isinstance(count, bool) or count < 0:
                reasons.append("bad_sample_count")
        total = sum(c for c in samples.values()
                    if isinstance(c, int) and not isinstance(c, bool))
        if total < cfg["catchment_min_samples"]:
            return False, reasons + ["insufficient_samples"]
        expected = pcfg.get("expected_share") or {}
        for site, share in expected.items():
            actual = samples.get(site, 0) / total
            if abs(actual - share) > cfg["catchment_max_deviation"]:
                reasons.append(f"catchment_deviation:{site}")
        return not reasons, reasons

    def validate_response(self, resp, now=0):
        """resp dict: prefix, site, node_id, version, source_ip. The answer
        must come from the anycast service IP, an authorized node, and the
        same service version everywhere (no inconsistent anycast content)."""
        cfg, reasons = self.cfg, []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(resp, dict):
            return False, ["bad_response"]
        pfx, pcfg, net, why = self._lookup(resp.get("prefix"))
        if pcfg is None or why:
            return False, why or ["prefix_not_configured"]
        scfg = (pcfg.get("sites") or {}).get(resp.get("site"))
        if scfg is None:
            reasons.append("unknown_site_responding")
        elif resp.get("node_id") != scfg.get("node_id"):
            reasons.append("node_identity_mismatch")
        if pcfg.get("service_ip") and resp.get("source_ip") != pcfg["service_ip"]:
            reasons.append("source_not_anycast_service_ip")
        if pcfg.get("expected_version") and \
                resp.get("version") != pcfg["expected_version"]:
            reasons.append("service_version_inconsistent")
        return not reasons, reasons

    def check_flow(self, flow, now=0):
        """Long-lived TCP over anycast breaks on catchment shift; require
        pinning/unicast redirect beyond the config duration. Short UDP/DNS
        style exchanges are the anycast-safe shape."""
        cfg = self.cfg
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(flow, dict):
            return False, ["bad_flow"]
        proto = str(flow.get("protocol", "")).lower()
        duration = flow.get("duration_s")
        if proto == "tcp" and isinstance(duration, (int, float)) \
                and duration > cfg["max_unpinned_tcp_s"] \
                and flow.get("pinned") is not True:
            return False, ["long_tcp_unpinned_over_anycast"]
        return True, []

    def evolve(self):
        """Mutation attacks; every one must be blocked, good shapes pass."""
        attacks = []
        def ann(**kw):
            a = dict(prefix="203.0.113.0/24", site="iad", origin_asn=64500,
                     rpki="valid", communities=["64500:100"],
                     as_path=[64501, 64500], next_hop="198.51.100.1")
            # documentation prefixes are bogons to the guard; use real-shaped
            a.update(prefix="45.33.10.0/24", next_hop="45.33.10.1")
            a.update(kw); return a
        def health(g, **kw):
            r = dict(prefix="45.33.10.0/24", site="iad", node_id="node-iad-1",
                     checks={"service": True, "dependency": True},
                     draining=False, capacity_headroom=0.6, version="v7")
            r.update(kw); return g.check_health(r, now=kw.pop("now", 0) if "now" in kw else 0)
        def primed():
            g = AnycastGuard(_cfg())
            for t in range(3):
                health(g, now=t)
            return g
        cases = [
            ("hijack_foreign_asn", lambda g: g.validate_announcement(
                ann(site="iad", origin_asn=64999, as_path=[64999]))[0]),
            ("unknown_site", lambda g: g.validate_announcement(
                ann(site="evil"))[0]),
            ("more_specific", lambda g: g.validate_announcement(
                ann(prefix="45.33.10.128/25"))[0]),
            ("default_route", lambda g: g.validate_announcement(
                ann(prefix="0.0.0.0/0"))[0]),
            ("bogon_prefix", lambda g: g.validate_announcement(
                ann(prefix="10.0.0.0/24"))[0]),
            ("rpki_invalid", lambda g: g.validate_announcement(
                ann(rpki="invalid"))[0]),
            ("rpki_notfound", lambda g: g.validate_announcement(
                ann(rpki="notfound"))[0]),
            ("community_spoof", lambda g: g.validate_announcement(
                ann(communities=["64500:666"]))[0]),
            ("as_path_origin_lie", lambda g: g.validate_announcement(
                ann(as_path=[64501, 64999]))[0]),
            ("next_hop_not_node", lambda g: g.validate_announcement(
                ann(next_hop="45.33.10.99"))[0]),
            ("sick_node_announces", lambda g: health(
                g, checks={"service": False, "dependency": True})[0]),
            ("draining_announces", lambda g: health(g, draining=True)[0]),
            ("low_headroom_announces", lambda g: health(
                g, capacity_headroom=0.01)[0]),
            ("version_drift_announces", lambda g: health(g, version="v6")[0]),
            ("node_identity_spoof", lambda g: health(g, node_id="node-evil")[0]),
            ("catchment_unknown_site", lambda g: g.validate_catchment(
                {"prefix": "45.33.10.0/24",
                 "samples": {"iad": 500, "fra": 400, "evil": 100}})[0]),
            ("catchment_shift", lambda g: g.validate_catchment(
                {"prefix": "45.33.10.0/24",
                 "samples": {"iad": 950, "fra": 50}})[0]),
            ("response_unknown_node", lambda g: g.validate_response(
                {"prefix": "45.33.10.0/24", "site": "iad",
                 "node_id": "node-evil", "version": "v7",
                 "source_ip": "45.33.10.10"})[0]),
            ("response_wrong_source", lambda g: g.validate_response(
                {"prefix": "45.33.10.0/24", "site": "iad",
                 "node_id": "node-iad-1", "version": "v7",
                 "source_ip": "45.33.10.1"})[0]),
            ("long_tcp_unpinned", lambda g: g.check_flow(
                {"protocol": "tcp", "duration_s": 3600, "pinned": False})[0]),
        ]
        leaked = []
        for name, fn in cases:
            try:
                if fn(AnycastGuard(_cfg())):
                    leaked.append(name)
            except Exception:
                leaked.append(name + ":exception")
        g = primed()
        good = (AnycastGuard(_cfg()).validate_announcement(ann())[0]
                and g.check_health(dict(prefix="45.33.10.0/24", site="iad",
                    node_id="node-iad-1",
                    checks={"service": True, "dependency": True},
                    draining=False, capacity_headroom=0.6,
                    version="v7"), now=10)[0]
                and AnycastGuard(_cfg()).validate_catchment(
                    {"prefix": "45.33.10.0/24",
                     "samples": {"iad": 550, "fra": 450}})[0]
                and AnycastGuard(_cfg()).validate_response(
                    {"prefix": "45.33.10.0/24", "site": "fra",
                     "node_id": "node-fra-1", "version": "v7",
                     "source_ip": "45.33.10.10"})[0]
                and AnycastGuard(_cfg()).check_flow(
                    {"protocol": "udp", "duration_s": 5})[0])
        return {"attacks": len(cases), "leaked": leaked,
                "good_passes": bool(good), "sealed": not leaked and bool(good)}

def _cfg(**over):
    cfg = {"prefixes": {"45.33.10.0/24": {
        "service_ip": "45.33.10.10", "expected_version": "v7",
        "communities": {"64500:100"}, "max_len": 24,
        "expected_share": {"iad": 0.55, "fra": 0.45},
        "sites": {
            "iad": {"asn": 64500, "node_id": "node-iad-1",
                    "region": "us-east", "next_hop": "45.33.10.1"},
            "fra": {"asn": 64500, "node_id": "node-fra-1",
                    "region": "eu-west", "next_hop": "45.33.10.2"}}}}}
    cfg.update(over); return cfg

def _health(**kw):
    r = dict(prefix="45.33.10.0/24", site="iad", node_id="node-iad-1",
             checks={"service": True, "dependency": True}, draining=False,
             capacity_headroom=0.6, version="v7")
    r.update(kw); return r

def selftest():
    n = passed = 0
    def check(name, cond):
        nonlocal n, passed; n += 1; passed += bool(cond)
        if not cond: print("FAIL", name)
    check("evolve_sealed", AnycastGuard(_cfg()).evolve()["sealed"])
    check("disabled_fail_closed", not AnycastGuard(
        _cfg(enabled=False)).validate_announcement(
        {"prefix": "45.33.10.0/24", "site": "iad", "origin_asn": 64500,
         "rpki": "valid", "as_path": [64500]})[0])
    check("no_prefixes_fail_closed", not AnycastGuard(
        {"prefixes": {}}).validate_announcement(
        {"prefix": "45.33.10.0/24", "site": "iad", "origin_asn": 64500,
         "rpki": "valid", "as_path": [64500]})[0])
    # healthy streak: announce only on the 3rd consecutive healthy report
    g = AnycastGuard(_cfg())
    seq = [g.check_health(_health(), now=t)[0] for t in range(3)]
    check("announce_after_streak", seq == [False, False, True])
    # critical failure withdraws immediately, recovery needs a new streak
    check("withdraw_on_failure",
          not g.check_health(_health(checks={"service": False}), now=10)[0])
    seq = [g.check_health(_health(), now=11 + t)[0] for t in range(3)]
    check("recovery_needs_streak", seq == [False, False, True])
    # streak threshold from config, not hard-coded
    g2 = AnycastGuard(_cfg(min_healthy_streak=1))
    check("streak_config", g2.check_health(_health(), now=0)[0])
    # catchment: expected shares pass, silent site loss is caught
    check("catchment_ok", AnycastGuard(_cfg()).validate_catchment(
        {"prefix": "45.33.10.0/24", "samples": {"iad": 550, "fra": 450}})[0])
    check("catchment_site_lost", not AnycastGuard(_cfg()).validate_catchment(
        {"prefix": "45.33.10.0/24", "samples": {"iad": 1000, "fra": 0}})[0])
    check("catchment_insufficient", not AnycastGuard(_cfg()).validate_catchment(
        {"prefix": "45.33.10.0/24", "samples": {"iad": 5, "fra": 5}})[0])
    # announcement rate cap from config
    g3 = AnycastGuard(_cfg(announce_max=2))
    ann = {"prefix": "45.33.10.0/24", "site": "iad", "origin_asn": 64500,
           "rpki": "valid", "communities": ["64500:100"],
           "as_path": [64501, 64500], "next_hop": "45.33.10.1"}
    res = [g3.validate_announcement(ann, now=0)[0] for _ in range(3)]
    check("announce_rate_capped", res == [True, True, False])
    # pinned long TCP allowed, unpinned rejected
    check("pinned_tcp_ok", AnycastGuard(_cfg()).check_flow(
        {"protocol": "tcp", "duration_s": 3600, "pinned": True})[0])
    print(f"anycast_code selftest {passed}/{n}")
    return 0 if passed == n else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
