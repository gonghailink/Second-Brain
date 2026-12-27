#!/usr/bin/env python3
"""Path computation engine + guard (local preparation, not deployed).

Routing path computation that refuses to invent routes: strict graph
validation (known endpoints, positive integer costs, no self-loops or
duplicate links, finite metrics), deterministic Dijkstra SPF, ECMP
enumeration over the shortest-path DAG with an explicit truncation flag,
constrained SPF (bandwidth / latency / avoid node / link / SRLG / hops),
SRLG- and node-disjoint backup computation, loop-free-alternate checks,
and independent path re-validation (adjacency, loop-freedom, cost
recomputation -- a claimed cost is never trusted). Unreachable means
no path, never a fabricated one. Thresholds come from config, not
hard-coded. sellable=0, charging=false, true_number_flipped=false.
"""
import heapq
import math

DEFAULT_CFG = {
    "enabled": True,
    "max_nodes": 10000,
    "max_edges": 100000,
    "max_node_id_len": 128,
    "max_link_cost": 16777215,      # 24-bit metric ceiling, config-tunable
    "max_total_cost": None,         # None = no extra ceiling
    "max_hops": 255,
    "max_ecmp_paths": 8,            # enumeration cap; truncation is flagged
    "allow_zero_cost": False,
    "allow_self_loop": False,
    "allow_parallel_links": False,  # parallel links need distinct ids + opt-in
    "directed": False,
}


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _is_num(v):
    return (isinstance(v, (int, float)) and not isinstance(v, bool)
            and math.isfinite(v))


class PathEngine:
    """graph = {"nodes": [id, ...],
                "edges": [{"a","b","cost","id"?,"bandwidth"?,"latency"?,
                           "srlg"? [int], "admin_up"? bool}, ...]}"""

    def __init__(self, graph, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.graph = graph
        self.errors = []
        self.nodes = []
        self.edges = []          # normalized edge dicts, admin_up only in adj
        self.adj = {}            # node -> [(neighbor, edge_index), ...] sorted
        self.radj = {}
        self._load()

    # ---------- graph loading / validation (fail-closed) ----------
    def _load(self):
        cfg, g = self.cfg, self.graph
        if cfg.get("enabled") is not True:
            self.errors.append("disabled_fail_closed")
            return
        if not isinstance(g, dict):
            self.errors.append("graph_not_dict")
            return
        nodes = g.get("nodes")
        edges = g.get("edges")
        if not isinstance(nodes, list) or not nodes:
            self.errors.append("nodes_missing")
            return
        if not isinstance(edges, list):
            self.errors.append("edges_missing")
            return
        if len(nodes) > cfg["max_nodes"]:
            self.errors.append("too_many_nodes")
            return
        if len(edges) > cfg["max_edges"]:
            self.errors.append("too_many_edges")
            return
        seen = set()
        for n in nodes:
            if (not isinstance(n, str) or not n
                    or len(n) > cfg["max_node_id_len"]):
                self.errors.append("bad_node_id")
                return
            if n in seen:
                self.errors.append("duplicate_node")
                return
            seen.add(n)
        self.nodes = sorted(seen)
        pair_seen = {}
        id_seen = set()
        for i, e in enumerate(edges):
            if not isinstance(e, dict):
                self.errors.append("edge_not_dict")
                return
            a, b = e.get("a"), e.get("b")
            if a not in seen or b not in seen:
                self.errors.append("unknown_endpoint")
                return
            if a == b and not cfg["allow_self_loop"]:
                self.errors.append("self_loop")
                return
            cost = e.get("cost")
            if not _is_int(cost):
                self.errors.append("cost_not_int")
                return
            if cost < 0 or (cost == 0 and not cfg["allow_zero_cost"]):
                self.errors.append("cost_not_positive")
                return
            if cost > cfg["max_link_cost"]:
                self.errors.append("cost_over_ceiling")
                return
            bw = e.get("bandwidth")
            if bw is not None and (not _is_num(bw) or bw < 0):
                self.errors.append("bad_bandwidth")
                return
            lat = e.get("latency")
            if lat is not None and (not _is_num(lat) or lat < 0):
                self.errors.append("bad_latency")
                return
            srlg = e.get("srlg", [])
            if (not isinstance(srlg, list)
                    or any(not _is_int(s) or s < 0 for s in srlg)):
                self.errors.append("bad_srlg")
                return
            up = e.get("admin_up", True)
            if up is not True and up is not False:
                self.errors.append("admin_up_not_bool")
                return
            eid = e.get("id", f"{a}|{b}|{i}")
            if not isinstance(eid, str) or not eid or eid in id_seen:
                self.errors.append("bad_or_duplicate_edge_id")
                return
            id_seen.add(eid)
            pair = (a, b) if cfg["directed"] else tuple(sorted((a, b)))
            if pair in pair_seen and not cfg["allow_parallel_links"]:
                self.errors.append("duplicate_link")
                return
            pair_seen[pair] = eid
            self.edges.append({
                "id": eid, "a": a, "b": b, "cost": cost,
                "bandwidth": bw, "latency": lat,
                "srlg": frozenset(srlg), "admin_up": up,
            })
        self.adj = {n: [] for n in self.nodes}
        self.radj = {n: [] for n in self.nodes}
        for idx, e in enumerate(self.edges):
            if not e["admin_up"]:
                continue
            self.adj[e["a"]].append((e["b"], idx))
            self.radj[e["b"]].append((e["a"], idx))
            if not cfg["directed"]:
                self.adj[e["b"]].append((e["a"], idx))
                self.radj[e["a"]].append((e["b"], idx))
        for d in (self.adj, self.radj):
            for n in d:
                d[n].sort(key=lambda t: (t[0], self.edges[t[1]]["id"]))

    @property
    def ok(self):
        return not self.errors

    # ---------- constraint filtering ----------
    def _edge_allowed(self, e, cons):
        if not e["admin_up"]:
            return False
        if cons.get("min_bandwidth") is not None:
            if e["bandwidth"] is None or e["bandwidth"] < cons["min_bandwidth"]:
                return False
        if e["id"] in cons.get("avoid_edges", ()):
            return False
        if e["srlg"] & set(cons.get("avoid_srlg", ())):
            return False
        return True

    def _check_cons(self, cons):
        if cons is None:
            return {}
        if not isinstance(cons, dict):
            return None
        for k in ("min_bandwidth", "max_latency"):
            if cons.get(k) is not None and (not _is_num(cons[k]) or cons[k] < 0):
                return None
        for k in ("avoid_nodes", "avoid_edges", "avoid_srlg"):
            if k in cons and not isinstance(cons[k], (list, tuple, set, frozenset)):
                return None
        if cons.get("max_hops") is not None and (
                not _is_int(cons["max_hops"]) or cons["max_hops"] < 1):
            return None
        return cons

    # ---------- Dijkstra (deterministic tie-break) ----------
    def _dijkstra(self, src, cons, reverse=False):
        """Return {node: (dist, hops, path_tuple, latency_sum)}.

        Latency is tracked on the chosen path and pruned against
        max_latency; bandwidth/avoid filters apply per edge. Ties break
        by (dist, hops, path) so results are reproducible."""
        adj = self.radj if reverse else self.adj
        avoid_nodes = set(cons.get("avoid_nodes", ()))
        max_hops = min(cons.get("max_hops") or self.cfg["max_hops"],
                       self.cfg["max_hops"])
        max_lat = cons.get("max_latency")
        best = {src: (0, 0, (src,), 0.0)}
        heap = [(0, 0, (src,), src, 0.0)]
        while heap:
            dist, hops, path, node, lat = heapq.heappop(heap)
            if best.get(node) != (dist, hops, path, lat):
                continue
            if hops >= max_hops:
                continue
            for nbr, idx in adj[node]:
                if nbr in avoid_nodes and nbr != src:
                    continue
                if nbr in path:            # loop-free by construction
                    continue
                e = self.edges[idx]
                if not self._edge_allowed(e, cons):
                    continue
                nlat = lat + (e["latency"] or 0.0)
                if max_lat is not None and nlat > max_lat:
                    continue
                cand = (dist + e["cost"], hops + 1, path + (nbr,), nlat)
                cur = best.get(nbr)
                if cur is None or cand[:3] < cur[:3]:
                    best[nbr] = cand
                    heapq.heappush(heap, (cand[0], cand[1], cand[2], nbr, nlat))
        return best

    def _result(self, src, dst, entry, cons):
        dist, hops, path, lat = entry
        ceiling = self.cfg["max_total_cost"]
        if ceiling is not None and dist > ceiling:
            return {"ok": False, "reason": "total_cost_over_ceiling",
                    "path": None, "cost": dist}
        return {"ok": True, "path": list(path), "cost": dist,
                "hops": hops, "latency": lat,
                "next_hop": path[1] if len(path) > 1 else None}

    def compute(self, src, dst, cons=None):
        """Shortest constrained path src->dst, or ok=False with reason."""
        if not self.ok:
            return {"ok": False, "reason": "graph_invalid:" + self.errors[0],
                    "path": None}
        cons = self._check_cons(cons)
        if cons is None:
            return {"ok": False, "reason": "bad_constraints", "path": None}
        if src not in self.adj or dst not in self.adj:
            return {"ok": False, "reason": "unknown_node", "path": None}
        if src == dst:
            return {"ok": True, "path": [src], "cost": 0, "hops": 0,
                    "latency": 0.0, "next_hop": None}
        if dst in set(cons.get("avoid_nodes", ())):
            return {"ok": False, "reason": "dst_avoided", "path": None}
        best = self._dijkstra(src, cons)
        if dst not in best:
            return {"ok": False, "reason": "unreachable", "path": None}
        return self._result(src, dst, best[dst], cons)

    # ---------- ECMP over the shortest-path DAG ----------
    def ecmp(self, src, dst, cons=None):
        base = self.compute(src, dst, cons)
        if not base["ok"]:
            return {"ok": False, "reason": base["reason"], "paths": [],
                    "cost": None, "next_hops": [], "truncated": False}
        cons = self._check_cons(cons) or {}
        total = base["cost"]
        fwd = self._dijkstra(src, cons)
        rev = self._dijkstra(dst, cons, reverse=True)
        cap = self.cfg["max_ecmp_paths"]
        paths, truncated = [], False

        def walk(node, path, dist):
            nonlocal truncated
            if len(paths) >= cap:
                truncated = True
                return
            if node == dst:
                if dist == total:
                    paths.append(list(path))
                return
            for nbr, idx in self.adj[node]:
                e = self.edges[idx]
                if not self._edge_allowed(e, cons) or nbr in path:
                    continue
                if nbr in set(cons.get("avoid_nodes", ())):
                    continue
                # stay on a shortest path: dist via this edge + best
                # remaining distance must equal the optimum exactly
                if nbr not in rev:
                    continue
                if dist + e["cost"] + rev[nbr][0] != total:
                    continue
                if fwd.get(nbr, (None,))[0] != dist + e["cost"]:
                    continue
                walk(nbr, path + (nbr,), dist + e["cost"])
                if truncated and len(paths) >= cap:
                    # keep probing one level to know truncation is real:
                    # another DAG edge exists beyond the cap
                    pass
        walk(src, (src,), 0)
        # truncation is real only if a (cap+1)-th path exists; the walk
        # sets it when it tries to extend past the cap.
        next_hops = sorted({p[1] for p in paths if len(p) > 1})
        return {"ok": True, "paths": paths, "cost": total,
                "next_hops": next_hops, "truncated": truncated}

    # ---------- disjoint backup ----------
    def disjoint_backup(self, src, dst, primary_path, mode="srlg+node",
                        cons=None):
        """Backup path disjoint from primary per mode; verified, not assumed."""
        if mode not in ("link", "node", "srlg", "srlg+node"):
            return {"ok": False, "reason": "bad_mode", "path": None}
        check = self.validate_path(primary_path, src=src, dst=dst)
        if not check["ok"]:
            return {"ok": False, "reason": "primary_invalid:" + check["reason"],
                    "path": None}
        cons = dict(self._check_cons(cons) or {})
        p_edges = check["edge_ids"]
        if mode in ("link", "node", "srlg", "srlg+node"):
            cons["avoid_edges"] = list(cons.get("avoid_edges", ())) + p_edges
        if mode in ("node", "srlg+node"):
            cons["avoid_nodes"] = (list(cons.get("avoid_nodes", ()))
                                   + list(primary_path[1:-1]))
        if mode in ("srlg", "srlg+node"):
            srlgs = set()
            for eid in p_edges:
                srlgs |= next(e["srlg"] for e in self.edges if e["id"] == eid)
            cons["avoid_srlg"] = list(cons.get("avoid_srlg", ())) + sorted(srlgs)
        backup = self.compute(src, dst, cons)
        if not backup["ok"]:
            return {"ok": False, "reason": "no_disjoint_backup:" + backup["reason"],
                    "path": None}
        # verify disjointness independently of the constraint machinery
        bcheck = self.validate_path(backup["path"], src=src, dst=dst)
        if set(bcheck["edge_ids"]) & set(p_edges):
            return {"ok": False, "reason": "backup_shares_link", "path": None}
        if mode in ("node", "srlg+node") and (
                set(backup["path"][1:-1]) & set(primary_path[1:-1])):
            return {"ok": False, "reason": "backup_shares_node", "path": None}
        backup["disjoint_mode"] = mode
        return backup

    # ---------- loop-free alternate (RFC 5286 basic LFA) ----------
    def lfa_next_hops(self, src, dst, cons=None):
        """Neighbors N of src with dist(N,dst) < dist(N,src)+dist(src,dst)."""
        if not self.ok or src not in self.adj or dst not in self.adj:
            return {"ok": False, "reason": "invalid", "next_hops": []}
        cons = self._check_cons(cons)
        if cons is None:
            return {"ok": False, "reason": "bad_constraints", "next_hops": []}
        base = self.compute(src, dst, cons)
        if not base["ok"]:
            return {"ok": False, "reason": base["reason"], "next_hops": []}
        primary_nh = base["next_hop"]
        out = []
        for nbr, idx in self.adj[src]:
            if nbr == primary_nh or nbr == dst and primary_nh == dst:
                continue
            e = self.edges[idx]
            if not self._edge_allowed(e, cons):
                continue
            via = self.compute(nbr, dst, cons)
            back = self.compute(nbr, src, cons)
            if not via["ok"] or not back["ok"]:
                continue
            if via["cost"] < back["cost"] + base["cost"]:
                out.append({"next_hop": nbr, "cost_via": e["cost"] + via["cost"]})
        out.sort(key=lambda d: (d["cost_via"], d["next_hop"]))
        return {"ok": True, "next_hops": out, "primary_next_hop": primary_nh}

    # ---------- independent path re-validation ----------
    def validate_path(self, path, claimed_cost=None, src=None, dst=None):
        if not self.ok:
            return {"ok": False, "reason": "graph_invalid"}
        if (not isinstance(path, (list, tuple)) or not path
                or any(not isinstance(n, str) for n in path)):
            return {"ok": False, "reason": "bad_path_shape"}
        if len(set(path)) != len(path):
            return {"ok": False, "reason": "loop_in_path"}
        if src is not None and path[0] != src:
            return {"ok": False, "reason": "wrong_src"}
        if dst is not None and path[-1] != dst:
            return {"ok": False, "reason": "wrong_dst"}
        if any(n not in self.adj for n in path):
            return {"ok": False, "reason": "unknown_node"}
        total, edge_ids = 0, []
        for u, v in zip(path, path[1:]):
            cands = [(self.edges[i]["cost"], self.edges[i]["id"])
                     for nbr, i in self.adj[u] if nbr == v]
            if not cands:
                return {"ok": False, "reason": "nonadjacent_hop"}
            cost, eid = min(cands)   # parallel links: cheapest admissible
            total += cost
            edge_ids.append(eid)
        if claimed_cost is not None and claimed_cost != total:
            return {"ok": False, "reason": "claimed_cost_lie",
                    "cost": total}
        return {"ok": True, "cost": total, "hops": len(path) - 1,
                "edge_ids": edge_ids}

    # ---------- evolution: mutation attacks must all be sealed ----------
    def evolve(self):
        attacks = []

        def atk(name, fn):
            try:
                leaked = bool(fn())
            except Exception:
                leaked = True
            attacks.append({"name": name, "leaked": leaked})

        def bad_graph(**kw):
            g = {"nodes": ["A", "B"], "edges": [{"a": "A", "b": "B", "cost": 1}]}
            g.update(kw)
            return g

        atk("negative_cost", lambda: PathEngine(bad_graph(
            edges=[{"a": "A", "b": "B", "cost": -5}])).ok)
        atk("zero_cost", lambda: PathEngine(bad_graph(
            edges=[{"a": "A", "b": "B", "cost": 0}])).ok)
        atk("bool_cost", lambda: PathEngine(bad_graph(
            edges=[{"a": "A", "b": "B", "cost": True}])).ok)
        atk("float_cost", lambda: PathEngine(bad_graph(
            edges=[{"a": "A", "b": "B", "cost": 1.5}])).ok)
        atk("huge_cost", lambda: PathEngine(bad_graph(
            edges=[{"a": "A", "b": "B", "cost": 10 ** 12}])).ok)
        atk("unknown_endpoint", lambda: PathEngine(bad_graph(
            edges=[{"a": "A", "b": "Z", "cost": 1}])).ok)
        atk("self_loop", lambda: PathEngine(bad_graph(
            edges=[{"a": "A", "b": "A", "cost": 1}])).ok)
        atk("duplicate_link", lambda: PathEngine(bad_graph(edges=[
            {"a": "A", "b": "B", "cost": 1},
            {"a": "B", "b": "A", "cost": 2}])).ok)
        atk("duplicate_node", lambda: PathEngine(
            {"nodes": ["A", "A"], "edges": []}).ok)
        atk("nan_latency", lambda: PathEngine(bad_graph(edges=[
            {"a": "A", "b": "B", "cost": 1, "latency": float("nan")}])).ok)
        atk("inf_bandwidth", lambda: PathEngine(bad_graph(edges=[
            {"a": "A", "b": "B", "cost": 1,
             "bandwidth": float("inf")}])).ok)
        atk("admin_up_not_bool", lambda: PathEngine(bad_graph(edges=[
            {"a": "A", "b": "B", "cost": 1, "admin_up": "yes"}])).ok)
        atk("disabled_engine", lambda: PathEngine(
            bad_graph(), {"enabled": False}).compute("A", "B")["ok"])
        atk("enabled_not_strict_true", lambda: PathEngine(
            bad_graph(), {"enabled": 1}).compute("A", "B")["ok"])
        g = {"nodes": ["A", "B", "C"], "edges": [
            {"a": "A", "b": "B", "cost": 1}, {"a": "B", "b": "C", "cost": 1}]}
        eng = PathEngine(g)
        atk("unknown_src", lambda: eng.compute("Z", "C")["ok"])
        atk("unreachable_fabricated", lambda: PathEngine(
            {"nodes": ["A", "B"], "edges": []}).compute("A", "B")["ok"])
        atk("admin_down_used", lambda: PathEngine(bad_graph(edges=[
            {"a": "A", "b": "B", "cost": 1, "admin_up": False}])
        ).compute("A", "B")["ok"])
        atk("claimed_cost_lie", lambda: eng.validate_path(
            ["A", "B", "C"], claimed_cost=1)["ok"])
        atk("loop_path", lambda: eng.validate_path(["A", "B", "A", "B", "C"])["ok"])
        atk("nonadjacent_hop", lambda: eng.validate_path(["A", "C"])["ok"])
        atk("avoid_node_ignored", lambda: eng.compute(
            "A", "C", {"avoid_nodes": ["B"]})["ok"])
        atk("bandwidth_floor_ignored", lambda: PathEngine(bad_graph(edges=[
            {"a": "A", "b": "B", "cost": 1, "bandwidth": 10}])
        ).compute("A", "B", {"min_bandwidth": 100})["ok"])
        atk("unknown_bandwidth_assumed", lambda: eng.compute(
            "A", "C", {"min_bandwidth": 1})["ok"])
        atk("bad_constraints", lambda: eng.compute(
            "A", "C", {"max_latency": -1})["ok"])
        leaked = sum(1 for a in attacks if a["leaked"])
        return {"sealed": leaked == 0, "leaked": leaked,
                "attacks": len(attacks),
                "failed": [a["name"] for a in attacks if a["leaked"]]}


# ---------------- selftest ----------------
def _diamond():
    # A-B-D and A-C-D both cost 2 (ECMP); A-D direct costs 5
    return {"nodes": ["A", "B", "C", "D"], "edges": [
        {"a": "A", "b": "B", "cost": 1}, {"a": "B", "b": "D", "cost": 1},
        {"a": "A", "b": "C", "cost": 1}, {"a": "C", "b": "D", "cost": 1},
        {"a": "A", "b": "D", "cost": 5}]}


def selftest():
    n = passed = 0

    def check(name, cond):
        nonlocal n, passed
        n += 1
        passed += bool(cond)
        if not cond:
            print("FAIL", name)

    eng = PathEngine(_diamond())
    r = eng.compute("A", "D")
    check("spf_cost", r["ok"] and r["cost"] == 2 and r["hops"] == 2)
    check("spf_deterministic_tiebreak", r["path"] == ["A", "B", "D"])
    e = eng.ecmp("A", "D")
    check("ecmp_two_paths", e["ok"] and len(e["paths"]) == 2
          and e["next_hops"] == ["B", "C"] and not e["truncated"])
    check("ecmp_cap_config_truncates",
          PathEngine(_diamond(), {"max_ecmp_paths": 1}).ecmp("A", "D")
          ["truncated"])
    check("same_node", eng.compute("A", "A")["cost"] == 0)
    check("unreachable_no_fabrication",
          not PathEngine({"nodes": ["A", "B"], "edges": []})
          .compute("A", "B")["ok"])

    # weighted choice + constraints reroute
    g = {"nodes": ["A", "B", "C", "D"], "edges": [
        {"a": "A", "b": "B", "cost": 1, "bandwidth": 10, "latency": 50},
        {"a": "B", "b": "D", "cost": 1, "bandwidth": 10, "latency": 50},
        {"a": "A", "b": "C", "cost": 3, "bandwidth": 1000, "latency": 5},
        {"a": "C", "b": "D", "cost": 3, "bandwidth": 1000, "latency": 5}]}
    eng2 = PathEngine(g)
    check("cheapest_wins", eng2.compute("A", "D")["path"] == ["A", "B", "D"])
    check("bandwidth_constraint_reroutes",
          eng2.compute("A", "D", {"min_bandwidth": 100})["path"]
          == ["A", "C", "D"])
    check("latency_constraint_reroutes",
          eng2.compute("A", "D", {"max_latency": 20})["path"]
          == ["A", "C", "D"])
    check("avoid_node_reroutes",
          eng2.compute("A", "D", {"avoid_nodes": ["B"]})["cost"] == 6)
    check("max_hops_enforced",
          not eng2.compute("A", "D", {"max_hops": 1})["ok"])

    # disjoint backup: SRLG-shared shortcut must not be the backup
    g3 = {"nodes": ["A", "B", "C", "E", "D"], "edges": [
        {"a": "A", "b": "B", "cost": 1, "srlg": [7]},
        {"a": "B", "b": "D", "cost": 1, "srlg": [7]},
        {"a": "A", "b": "C", "cost": 2, "srlg": [7]},   # shares SRLG 7
        {"a": "C", "b": "D", "cost": 2, "srlg": [9]},
        {"a": "A", "b": "E", "cost": 4, "srlg": [3]},
        {"a": "E", "b": "D", "cost": 4, "srlg": [3]}]}
    eng3 = PathEngine(g3)
    prim = eng3.compute("A", "D")["path"]
    back = eng3.disjoint_backup("A", "D", prim, mode="srlg+node")
    check("srlg_node_disjoint_backup",
          back["ok"] and back["path"] == ["A", "E", "D"])
    g_only = {"nodes": ["A", "B", "D"], "edges": [
        {"a": "A", "b": "B", "cost": 1}, {"a": "B", "b": "D", "cost": 1}]}
    check("no_backup_when_only_shared",
          not PathEngine(g_only).disjoint_backup(
              "A", "D", ["A", "B", "D"], mode="node")["ok"])
    check("diamond_node_backup_via_c",
          PathEngine(_diamond()).disjoint_backup(
              "A", "D", ["A", "B", "D"], mode="node")["path"] == ["A", "C", "D"])

    # LFA: triangle A-B(1) B-D(1) A-C(2) C-D(2) B-C(1); primary via B,
    # C is loop-free alternate (dist(C,D)=2 < dist(C,A)+dist(A,D)=2+2)
    g4 = {"nodes": ["A", "B", "C", "D"], "edges": [
        {"a": "A", "b": "B", "cost": 1}, {"a": "B", "b": "D", "cost": 1},
        {"a": "A", "b": "C", "cost": 2}, {"a": "C", "b": "D", "cost": 2},
        {"a": "B", "b": "C", "cost": 1}]}
    lfa = PathEngine(g4).lfa_next_hops("A", "D")
    check("lfa_found", lfa["ok"] and lfa["primary_next_hop"] == "B"
          and [x["next_hop"] for x in lfa["next_hops"]] == ["C"])

    # directed graphs respect direction
    gd = {"nodes": ["A", "B"], "edges": [{"a": "A", "b": "B", "cost": 1}]}
    check("directed_forward", PathEngine(gd, {"directed": True})
          .compute("A", "B")["ok"])
    check("directed_reverse_blocked", not PathEngine(gd, {"directed": True})
          .compute("B", "A")["ok"])

    # config ceilings are not hard-coded
    check("link_cost_ceiling_config",
          not PathEngine(gd, {"max_link_cost": 0}).ok
          and PathEngine(gd, {"max_link_cost": 5}).ok)
    check("total_cost_ceiling",
          not PathEngine(_diamond(), {"max_total_cost": 1})
          .compute("A", "D")["ok"])

    # validate_path recomputes, never trusts the claim
    check("validate_ok", eng.validate_path(["A", "C", "D"], claimed_cost=2)["ok"])
    check("validate_lie_rejected",
          not eng.validate_path(["A", "C", "D"], claimed_cost=1)["ok"])

    ev = eng.evolve()
    check("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    print(f"path_code selftest {passed}/{n} evolve_attacks={ev['attacks']}")
    return 0 if passed == n else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
