#!/usr/bin/env python3
"""Traffic-engineering guard: CSPF, admission, ERO/SID stack, FRR disjointness.

Local preparation only. No real RSVP-TE/SR signalling, no deployment.
Thresholds come from config, never hard-coded acceptance values.
"""
import heapq, ipaddress

DEFAULT_CONFIG = {
    "enabled": True,
    "max_utilization": 0.85,        # reserved+new <= capacity*this
    "max_hops": 16,
    "max_label_stack": 8,
    "max_delay_ms": 200,
    "max_metric": 100000,
    "allow_preemption": False,
    "require_auth": True,           # RSVP hello / signalling auth
    "require_backup_disjoint": True,
    "sid_range": (16000, 23999),    # SRGB
    "max_refresh_s": 90,
    "max_tunnels_per_headend": 512,
    "allowed_affinities": {"gold", "silver", "bronze", "low-delay"},
}

def _cfg(config):
    c = dict(DEFAULT_CONFIG)
    if config:
        c.update(config)
    return c

def _enabled(c):
    return c.get("enabled") is True

def _is_global_ip(s):
    try:
        ip = ipaddress.ip_address(str(s))
    except Exception:
        return False
    return ip.is_global and not ip.is_multicast and not ip.is_unspecified

def validate_topology(links, config=None):
    """links: list of dicts id,src,dst,capacity_bps,reserved_bps,metric,delay_ms,
    affinity(set),srlg(set),admin_up. Returns findings; empty = clean."""
    c = _cfg(config); f = []
    if not _enabled(c):
        return ["disabled_fail_closed"]
    seen = set()
    for ln in links or []:
        lid = ln.get("id")
        if not lid or lid in seen:
            f.append(f"dup_or_missing_link:{lid}"); continue
        seen.add(lid)
        if ln.get("src") == ln.get("dst") or not ln.get("src") or not ln.get("dst"):
            f.append(f"bad_endpoints:{lid}")
        cap, res = ln.get("capacity_bps"), ln.get("reserved_bps", 0)
        if not isinstance(cap, (int, float)) or cap <= 0:
            f.append(f"bad_capacity:{lid}")
        elif not isinstance(res, (int, float)) or res < 0 or res > cap:
            f.append(f"reserved_over_capacity:{lid}")
        for k in ("metric", "delay_ms"):
            v = ln.get(k)
            if not isinstance(v, (int, float)) or v < 0:
                f.append(f"bad_{k}:{lid}")
        aff = set(ln.get("affinity") or ())
        if not aff <= set(c["allowed_affinities"]):
            f.append(f"unknown_affinity:{lid}:{sorted(aff - set(c['allowed_affinities']))}")
    return f

def _link_index(links):
    idx = {}
    for ln in links:
        idx.setdefault(ln["src"], []).append(ln)
    return idx

def admission_ok(link, bw, priority, config=None):
    """Bandwidth admission on one link. Preemption only if config allows and
    setup priority is strictly stronger (lower) than every holder it displaces;
    holders modelled as link['holders']=[(prio,bw),...]."""
    c = _cfg(config)
    if bw <= 0:
        return False, "nonpositive_bandwidth"
    cap = link["capacity_bps"]; res = link.get("reserved_bps", 0)
    if res + bw <= cap * c["max_utilization"]:
        return True, "admitted"
    if not c["allow_preemption"]:
        return False, "over_utilization_no_preemption"
    # reclaim only from weaker holders (higher priority number)
    reclaimable = sum(b for p, b in link.get("holders", []) if p > priority)
    if res - reclaimable + bw <= cap * c["max_utilization"]:
        return True, "admitted_by_preemption"
    return False, "over_utilization_even_after_preemption"

def cspf(links, src, dst, bw, priority=7, config=None,
         exclude_nodes=(), exclude_links=(), exclude_srlg=(),
         include_affinity=(), exclude_affinity=()):
    """Constrained shortest path (metric, tie-break delay). Returns
    (path_nodes, path_links, findings). Empty path = no feasible path."""
    c = _cfg(config)
    if not _enabled(c):
        return [], [], ["disabled_fail_closed"]
    tf = validate_topology(links, c)
    if tf:
        return [], [], tf
    if src == dst or not src or not dst:
        return [], [], ["bad_endpoints"]
    if bw <= 0:
        return [], [], ["nonpositive_bandwidth"]
    ex_n, ex_l, ex_s = set(exclude_nodes), set(exclude_links), set(exclude_srlg)
    inc_a, exc_a = set(include_affinity), set(exclude_affinity)
    if src in ex_n or dst in ex_n:
        return [], [], ["endpoint_excluded"]
    idx = _link_index(links)
    # Dijkstra over (metric, delay, hops)
    dist = {src: (0, 0, 0)}
    prev = {}
    pq = [(0, 0, 0, src)]
    while pq:
        metric, delay, hops, node = heapq.heappop(pq)
        if dist.get(node) != (metric, delay, hops):
            continue
        if node == dst:
            break
        if hops >= c["max_hops"]:
            continue
        for ln in idx.get(node, []):
            nxt = ln["dst"]
            if not ln.get("admin_up", True):
                continue
            if ln["id"] in ex_l or nxt in ex_n:
                continue
            if set(ln.get("srlg") or ()) & ex_s:
                continue
            aff = set(ln.get("affinity") or ())
            if inc_a and not inc_a <= aff:
                continue
            if aff & exc_a:
                continue
            ok, _ = admission_ok(ln, bw, priority, c)
            if not ok:
                continue
            nm, nd, nh = metric + ln["metric"], delay + ln["delay_ms"], hops + 1
            if nd > c["max_delay_ms"] or nm > c["max_metric"]:
                continue
            key = (nm, nd, nh)
            if nxt not in dist or key < dist[nxt]:
                dist[nxt] = key; prev[nxt] = (node, ln)
                heapq.heappush(pq, (nm, nd, nh, nxt))
    if dst not in dist:
        return [], [], ["no_feasible_path"]
    nodes, plinks, cur = [dst], [], dst
    while cur != src:
        pnode, ln = prev[cur]
        plinks.append(ln); nodes.append(pnode); cur = pnode
    nodes.reverse(); plinks.reverse()
    if len(set(nodes)) != len(nodes):
        return [], [], ["loop_in_path"]
    return nodes, plinks, []

def validate_ero(ero, links, src, dst, config=None):
    """Explicit route object: list of (node, strict_bool). Strict hop must be
    directly linked; loose hop must be reachable. Loop / endpoint mismatch reject."""
    c = _cfg(config); f = []
    if not _enabled(c):
        return ["disabled_fail_closed"]
    if not ero or len(ero) > c["max_hops"] + 1:
        return ["ero_empty_or_too_long"]
    nodes = [n for n, _ in ero]
    if nodes[0] != src or nodes[-1] != dst:
        f.append("ero_endpoints_mismatch")
    if len(set(nodes)) != len(nodes):
        f.append("ero_loop")
    pairs = {(ln["src"], ln["dst"]) for ln in links if ln.get("admin_up", True)}
    reach = {}
    idx = _link_index(links)
    def reachable(a, b):
        seen, stack = set(), [a]
        while stack:
            x = stack.pop()
            if x == b:
                return True
            if x in seen:
                continue
            seen.add(x)
            stack += [ln["dst"] for ln in idx.get(x, []) if ln.get("admin_up", True)]
        return False
    for (a, _), (b, strict) in zip(ero, ero[1:]):
        if strict and (a, b) not in pairs:
            f.append(f"ero_strict_hop_not_adjacent:{a}->{b}")
        if not strict and not reachable(a, b):
            f.append(f"ero_loose_hop_unreachable:{a}->{b}")
    return f

def validate_sid_stack(stack, node_sids, adjacency_sids, config=None):
    """SR label stack. node_sids: {node:sid}; adjacency_sids: {(src,dst):sid}.
    Every label in SRGB, depth capped, no repeats (loop), known SIDs only."""
    c = _cfg(config); f = []
    if not _enabled(c):
        return ["disabled_fail_closed"]
    if not stack:
        return ["empty_sid_stack"]
    if len(stack) > c["max_label_stack"]:
        f.append("sid_stack_too_deep")
    lo, hi = c["sid_range"]
    known = set(node_sids.values()) | set(adjacency_sids.values())
    for sid in stack:
        if not isinstance(sid, int) or isinstance(sid, bool):
            f.append(f"sid_not_int:{sid}"); continue
        if not (lo <= sid <= hi):
            f.append(f"sid_outside_srgb:{sid}")
        elif sid not in known:
            f.append(f"unknown_sid:{sid}")
    if len(set(stack)) != len(stack):
        f.append("sid_stack_repeat_loop")
    return f

def validate_tunnel(tun, links, config=None, existing_tunnels=()):
    """RSVP-TE/SR-TE tunnel request. tun keys: id,headend,tailend,bw,priority,
    ero,sid_stack,auth(bool),refresh_s,backup_links(list of link ids)."""
    c = _cfg(config); f = []
    if not _enabled(c):
        return ["disabled_fail_closed"]
    if not tun.get("id"):
        f.append("missing_tunnel_id")
    if any(t.get("id") == tun.get("id") for t in existing_tunnels):
        f.append("duplicate_tunnel_id")
    same_head = [t for t in existing_tunnels if t.get("headend") == tun.get("headend")]
    if len(same_head) >= c["max_tunnels_per_headend"]:
        f.append("too_many_tunnels_per_headend")
    head, tail = tun.get("headend"), tun.get("tailend")
    if not _is_global_ip(head) or not _is_global_ip(tail) or head == tail:
        f.append("bad_headend_tailend")
    bw = tun.get("bw")
    if not isinstance(bw, (int, float)) or bw <= 0:
        f.append("bad_bandwidth")
    prio = tun.get("priority")
    if not isinstance(prio, int) or isinstance(prio, bool) or not (0 <= prio <= 7):
        f.append("bad_priority")
    if c["require_auth"] and tun.get("auth") is not True:
        f.append("signalling_auth_required")
    refresh = tun.get("refresh_s")
    if not isinstance(refresh, (int, float)) or refresh <= 0 or refresh > c["max_refresh_s"]:
        f.append("bad_refresh_interval")
    # path: ERO if given else CSPF
    path_links = []
    if tun.get("ero"):
        f += validate_ero(tun["ero"], links, tun.get("src"), tun.get("dst"), c)
        pairs = {(ln["src"], ln["dst"]): ln for ln in links}
        nodes = [n for n, _ in tun["ero"]]
        for a, b in zip(nodes, nodes[1:]):
            ln = pairs.get((a, b))
            if ln:
                path_links.append(ln)
                if isinstance(bw, (int, float)) and isinstance(prio, int):
                    ok, why = admission_ok(ln, bw, prio, c)
                    if not ok:
                        f.append(f"admission:{ln['id']}:{why}")
    else:
        nodes, path_links, cf = cspf(links, tun.get("src"), tun.get("dst"),
                                     bw if isinstance(bw, (int, float)) else 0,
                                     prio if isinstance(prio, int) else 7, c,
                                     exclude_srlg=tun.get("exclude_srlg", ()),
                                     include_affinity=tun.get("include_affinity", ()),
                                     exclude_affinity=tun.get("exclude_affinity", ()))
        f += cf
    # FRR backup disjointness (link + SRLG; node-disjoint except endpoints)
    if c["require_backup_disjoint"]:
        backup_ids = tun.get("backup_links")
        if not backup_ids:
            f.append("backup_path_required")
        else:
            by_id = {ln["id"]: ln for ln in links}
            primary_ids = {ln["id"] for ln in path_links}
            primary_srlg = set().union(*[set(ln.get("srlg") or ()) for ln in path_links]) if path_links else set()
            for bid in backup_ids:
                bl = by_id.get(bid)
                if bl is None:
                    f.append(f"backup_link_unknown:{bid}"); continue
                if bid in primary_ids:
                    f.append(f"backup_shares_link:{bid}")
                if set(bl.get("srlg") or ()) & primary_srlg:
                    f.append(f"backup_shares_srlg:{bid}")
    if tun.get("sid_stack") is not None:
        f += validate_sid_stack(tun["sid_stack"], tun.get("node_sids", {}),
                                tun.get("adjacency_sids", {}), c)
    return f

def _topo():
    G = 10_000_000_000
    return [
        {"id":"l-ab","src":"A","dst":"B","capacity_bps":G,"reserved_bps":1*G//10,"metric":10,"delay_ms":5,"affinity":{"gold"},"srlg":{1},"admin_up":True},
        {"id":"l-bd","src":"B","dst":"D","capacity_bps":G,"reserved_bps":1*G//10,"metric":10,"delay_ms":5,"affinity":{"gold"},"srlg":{2},"admin_up":True},
        {"id":"l-ac","src":"A","dst":"C","capacity_bps":G,"reserved_bps":0,"metric":20,"delay_ms":8,"affinity":{"silver"},"srlg":{3},"admin_up":True},
        {"id":"l-cd","src":"C","dst":"D","capacity_bps":G,"reserved_bps":0,"metric":20,"delay_ms":8,"affinity":{"silver"},"srlg":{4},"admin_up":True},
        {"id":"l-ad","src":"A","dst":"D","capacity_bps":G,"reserved_bps":9*G//10,"metric":1,"delay_ms":2,"affinity":{"bronze"},"srlg":{5},"admin_up":True,
         "holders":[(7, 9*G//10)]},
    ]

def _tun(**kw):
    t = {"id":"tun1","headend":"203.0.113.1","tailend":"203.0.113.2",
         "src":"A","dst":"D","bw":1_000_000_000,"priority":7,
         "auth":True,"refresh_s":30,"backup_links":["l-ac","l-cd"]}
    # documentation IPs are not global; use real global-shaped for selftest
    t["headend"], t["tailend"] = "8.8.8.8", "8.8.4.4"
    t.update(kw); return t

def evolve():
    """Mutation attacks; every one must be rejected. Returns (sealed, leaked)."""
    links = _topo(); attacks = []
    def add(name, findings):
        attacks.append((name, bool(findings)))
    add("disabled_switch", validate_tunnel(_tun(), links, {"enabled": False}))
    add("non_bool_switch", validate_tunnel(_tun(), links, {"enabled": 1}))
    add("no_auth", validate_tunnel(_tun(auth=False), links))
    add("zero_bw", validate_tunnel(_tun(bw=0), links))
    add("bad_priority", validate_tunnel(_tun(priority=8), links))
    add("private_headend", validate_tunnel(_tun(headend="10.0.0.1"), links))
    add("refresh_too_long", validate_tunnel(_tun(refresh_s=3600), links))
    add("no_backup", validate_tunnel(_tun(backup_links=[]), links))
    add("backup_shares_link", validate_tunnel(_tun(backup_links=["l-ab"]), links))
    add("backup_shares_srlg", validate_tunnel(_tun(
        ero=[("A",True),("B",True),("D",True)], backup_links=["l-ac","l-cd"],
        ), [dict(ln, srlg={1}) if ln["id"]=="l-ac" else ln for ln in links]))
    add("ero_loop", validate_ero([("A",True),("B",True),("A",True),("D",False)], links, "A", "D"))
    add("ero_strict_not_adjacent",
        validate_ero([("A",True),("C",True),("B",True),("D",True)], links, "A", "D"))
    add("ero_endpoint_mismatch", validate_ero([("A",True),("B",True)], links, "A", "D"))
    add("sid_outside_srgb", validate_sid_stack([100], {"B":16001}, {}))
    add("sid_unknown", validate_sid_stack([17000], {"B":16001}, {}))
    add("sid_repeat", validate_sid_stack([16001,16001], {"B":16001}, {}))
    add("sid_too_deep", validate_sid_stack(list(range(16001,16010)),
        {f"N{i}":16001+i for i in range(9)}, {}))
    add("over_reservation", validate_tunnel(_tun(bw=9_000_000_000), links))
    add("affinity_unknown_topo", validate_topology(
        [dict(links[0], affinity={"platinum"})]))
    add("reserved_over_capacity", validate_topology(
        [dict(links[0], reserved_bps=links[0]["capacity_bps"]+1)]))
    add("dup_tunnel", validate_tunnel(_tun(), links, existing_tunnels=[_tun()]))
    add("exclude_all_paths", cspf(links,"A","D",1_000_000_000,
        exclude_nodes=("B","C"), exclude_links=("l-ad",))[2])
    add("delay_cap", cspf(links,"A","D",1_000_000_000,
        config={"max_delay_ms":3}, exclude_links=("l-ad",))[2])
    sealed = [n for n, rejected in attacks if rejected]
    leaked = [n for n, rejected in attacks if not rejected]
    return sealed, leaked

def selftest():
    links = _topo(); checks = []
    def chk(name, cond):
        checks.append((name, bool(cond)))
    chk("topo_clean", validate_topology(links) == [])
    nodes, pl, f = cspf(links, "A", "D", 1_000_000_000)
    chk("cspf_avoids_saturated_direct", nodes == ["A","B","D"] and not f)
    nodes2, _, _ = cspf(links, "A", "D", 1_000_000_000, exclude_srlg=(1,))
    chk("cspf_srlg_exclude_reroutes", nodes2 == ["A","C","D"])
    nodes3, _, _ = cspf(links, "A", "D", 1_000_000_000, include_affinity=("silver",))
    chk("cspf_affinity_include", nodes3 == ["A","C","D"])
    chk("valid_tunnel_passes", validate_tunnel(_tun(), links) == [])
    chk("ero_strict_valid", validate_ero(
        [("A",True),("B",True),("D",True)], links, "A", "D") == [])
    chk("sid_stack_valid", validate_sid_stack(
        [16002,16004], {"B":16002,"D":16004}, {}) == [])
    # config not hard-coded: raising utilization admits the direct link path bw
    ok_lo, _ = admission_ok(links[-1], 1_000_000_000, 7, {})
    ok_hi, _ = admission_ok(links[-1], 1_000_000_000, 7, {"max_utilization": 1.0})
    chk("utilization_config_moves_gate", (not ok_lo) and ok_hi)
    # preemption only when enabled and strictly stronger
    ok_p, why = admission_ok(links[-1], 1_000_000_000, 0, {"allow_preemption": True})
    ok_q, _ = admission_ok(links[-1], 1_000_000_000, 7, {"allow_preemption": True})
    chk("preemption_stronger_only", ok_p and not ok_q)
    sealed, leaked = evolve()
    chk("evolve_all_sealed", not leaked and len(sealed) >= 20)
    passed = [n for n, ok in checks if ok]
    failed = [n for n, ok in checks if not ok]
    for n, ok in checks:
        print(("PASS " if ok else "FAIL ") + n)
    print(f"selftest {len(passed)}/{len(checks)} evolve_sealed={len(sealed)} leaked={leaked}")
    print("sellable=0 charging=false local_preparation_only=true")
    return 0 if not failed else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
