#!/usr/bin/env python3
"""Innernet-style overlay (WireGuard CIDR-association mesh) guard.

Local preparation only: sellable=0, charging=false, not deployed, no live
mesh joined, no key material accepted/stored/echoed. Callers pass parsed
dicts; this module validates them fail-closed before enrollment, invite
redemption, peer-to-peer reachability, route advertisement, or admin action
may proceed.

Modelled innernet facts: a server coordinates peers; the overlay address
space is carved into a tree of CIDR *associations*; a peer joins one
association via a single-use invite bound to a fixed overlay IP; peers may
talk only when their associations are related in the tree (same, ancestor,
or descendant) unless an association is isolated; an admin peer may manage
only its own association subtree; WireGuard AllowedIPs for a peer is its
own /32 (or /128) plus explicitly approved subnet routes.
"""
import base64
import hashlib
import hmac
import ipaddress
import re
from collections import defaultdict, deque

SELLABLE = 0
CHARGING = False
TRUE_NUMBER_FLIPPED = False

SECRET_FIELDS = {
    "private_key", "privatekey", "wg_private_key", "preshared_key",
    "pre_shared_key", "psk", "password", "secret", "invite_token",
    "token", "api_token", "access_token", "key_material", "seed",
}
NAME_RE = re.compile(r"^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$")
HOST_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
METADATA_IPS = {"169.254.169.254", "fd00:ec2::254", "100.100.100.200"}

DEFAULT_CFG = {
    "enabled": True,
    "overlay_cidr": "10.42.0.0/16",
    # name -> {"cidr": str, "parent": str|None, "isolated": bool}
    "associations": {},
    "server_hosts": set(),            # exact coordination-server hostnames
    "server_pubkey_sha256": None,     # pinned server WireGuard pubkey hash
    "require_tls": True,              # coordination channel must be TLS
    "server_ip": None,                # overlay IP of server, never assignable
    "invite_ttl_max": 7 * 24 * 3600,  # seconds, config not hard-coded law
    "peer_stale_after": 24 * 3600,    # heartbeat age cap for reachability
    "key_rotation_grace": 3600,       # old pubkey accepted only inside grace
    "keepalive_min": 0, "keepalive_max": 120,
    "listen_port_min": 1024, "listen_port_max": 65535,
    "allow_exit_node": False,         # 0.0.0.0/0 or ::/0 route
    "allow_lan_routes": False,        # RFC1918 subnet-router advertisements
    "allow_relay": False,
    "relay_hosts": set(),
    "dns_suffix": "innernet",
    "enroll_window": 60, "enroll_max": 10,      # per source
    "redeem_window": 60, "redeem_max": 10,      # per source
    "max_peers": 10000,
    "max_routes_per_peer": 16,
}


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _secret_present(d):
    if not isinstance(d, dict):
        return True
    for k, v in d.items():
        if isinstance(k, str) and k.lower() in SECRET_FIELDS:
            return True
        if isinstance(v, dict) and _secret_present(v):
            return True
    return False


def _pubkey_ok(v):
    """WireGuard public key: base64 of exactly 32 bytes, canonical."""
    if not isinstance(v, str) or len(v) != 44 or not v.endswith("="):
        return False
    try:
        raw = base64.b64decode(v, validate=True)
    except Exception:
        return False
    return len(raw) == 32 and base64.b64encode(raw).decode() == v


def _net(v):
    try:
        return ipaddress.ip_network(v, strict=True)
    except Exception:
        return None


def _addr(v):
    try:
        return ipaddress.ip_address(v)
    except Exception:
        return None


class InnernetGuard:
    def __init__(self, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.peers = {}        # name -> peer dict (accepted enrollments)
        self.invites = {}      # invite_id -> invite dict
        self.redeemed = set()  # invite_id already spent (replay tombstone)
        self.revoked = set()   # peer names revoked
        self.old_keys = {}     # name -> (old_pubkey, rotated_at)
        self._enroll_hits = defaultdict(deque)
        self._redeem_hits = defaultdict(deque)

    # ---- config / tree -------------------------------------------------
    def _tree(self):
        """Return (overlay_net, {name: net}, reasons). Tree must be sound:
        every association inside overlay, child inside parent, siblings
        disjoint, exactly the declared parents, no cycles."""
        cfg, reasons = self.cfg, []
        overlay = _net(cfg.get("overlay_cidr"))
        if overlay is None or overlay.prefixlen == 0:
            return None, {}, ["bad_overlay_cidr"]
        if not overlay.is_private and not overlay.is_global:
            reasons.append("overlay_not_routable_space")
        assocs = cfg.get("associations") or {}
        if not assocs:
            return overlay, {}, ["no_associations_fail_closed"]
        nets = {}
        for name, spec in assocs.items():
            if not isinstance(name, str) or not NAME_RE.match(name):
                reasons.append("bad_association_name")
                continue
            if not isinstance(spec, dict):
                reasons.append("bad_association_spec")
                continue
            net = _net(spec.get("cidr"))
            if net is None or net.version != overlay.version:
                reasons.append("bad_association_cidr")
                continue
            if not net.subnet_of(overlay):
                reasons.append("association_outside_overlay")
            if net == overlay and spec.get("parent") is not None:
                reasons.append("root_association_has_parent")
            nets[name] = net
        for name, spec in assocs.items():
            if name not in nets or not isinstance(spec, dict):
                continue
            parent = spec.get("parent")
            if parent is None:
                if nets[name] != overlay:
                    reasons.append("orphan_association_no_parent")
                continue
            if parent not in nets:
                reasons.append("unknown_parent_association")
                continue
            if parent == name or not nets[name].subnet_of(nets[parent]) \
                    or nets[name] == nets[parent]:
                reasons.append("association_not_strict_child_of_parent")
            # cycle walk
            seen, cur = {name}, parent
            while cur is not None:
                if cur in seen:
                    reasons.append("association_cycle")
                    break
                seen.add(cur)
                cur = (assocs.get(cur) or {}).get("parent")
        names = sorted(nets)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                pa = (assocs.get(a) or {}).get("parent")
                pb = (assocs.get(b) or {}).get("parent")
                if pa is not None and pa == pb and nets[a].overlaps(nets[b]):
                    reasons.append("sibling_associations_overlap")
        return overlay, nets, reasons

    def _ancestors(self, name):
        assocs, out, cur = self.cfg.get("associations") or {}, [], name
        seen = set()
        while cur is not None and cur not in seen:
            seen.add(cur)
            out.append(cur)
            cur = (assocs.get(cur) or {}).get("parent")
        return out

    def _related(self, a, b):
        return a in self._ancestors(b) or b in self._ancestors(a)

    def _window(self, table, key, now, window, limit):
        q = table[key]
        while q and q[0] <= now - window:
            q.popleft()
        q.append(now)
        return len(q) > limit

    def _base(self, payload):
        if self.cfg.get("enabled") is not True:
            return ["guard_disabled_fail_closed"]
        if not isinstance(payload, dict):
            return ["bad_payload"]
        if _secret_present(payload):
            return ["secret_material_rejected_not_stored"]
        return []

    # ---- server pinning --------------------------------------------------
    def check_server(self, srv):
        """Coordination server must be the pinned one, over TLS."""
        reasons = self._base(srv)
        if reasons:
            return False, reasons
        cfg = self.cfg
        host = srv.get("host")
        if not isinstance(host, str) or not HOST_RE.match(host) \
                or host not in (cfg.get("server_hosts") or set()):
            reasons.append("server_host_not_pinned")
        pin = cfg.get("server_pubkey_sha256")
        if not pin or not SHA256_RE.match(str(pin)):
            reasons.append("server_pubkey_pin_missing_fail_closed")
        else:
            pub = srv.get("pubkey")
            if not _pubkey_ok(pub):
                reasons.append("server_pubkey_malformed")
            else:
                digest = hashlib.sha256(base64.b64decode(pub)).hexdigest()
                if not hmac.compare_digest(digest, pin):
                    reasons.append("server_pubkey_pin_mismatch")
        if cfg.get("require_tls") and srv.get("tls") is not True:
            reasons.append("coordination_channel_not_tls")
        if srv.get("tls_verify") is not True:
            reasons.append("tls_verification_off")
        return not reasons, reasons

    # ---- invites ---------------------------------------------------------
    def issue_invite(self, inv, now=0):
        """Register an invite: hash only, bound to association + fixed IP,
        bounded TTL. Returns (ok, reasons); nothing secret is stored."""
        reasons = self._base(inv)
        if reasons:
            return False, reasons
        cfg = self.cfg
        overlay, nets, tree_reasons = self._tree()
        reasons += tree_reasons
        iid = inv.get("invite_id")
        if not isinstance(iid, str) or not iid or len(iid) > 128:
            reasons.append("bad_invite_id")
        elif iid in self.invites or iid in self.redeemed:
            reasons.append("invite_id_reused")
        digest = inv.get("token_sha256")
        if not isinstance(digest, str) or not SHA256_RE.match(digest):
            reasons.append("invite_token_must_be_sha256_hash_only")
        assoc = inv.get("association")
        if assoc not in nets:
            reasons.append("invite_unknown_association")
        ip = _addr(inv.get("ip"))
        if ip is None or overlay is None or ip.version != overlay.version \
                or ip not in overlay:
            reasons.append("invite_ip_outside_overlay")
        elif assoc in nets:
            net = nets[assoc]
            if ip not in net:
                reasons.append("invite_ip_outside_association")
            if net.prefixlen < net.max_prefixlen - 1 and \
                    ip in (net.network_address, net.broadcast_address):
                reasons.append("invite_ip_network_or_broadcast")
            if cfg.get("server_ip") and str(ip) == str(cfg["server_ip"]):
                reasons.append("invite_ip_is_server")
            if any(p["ip"] == str(ip) for p in self.peers.values()):
                reasons.append("invite_ip_already_assigned")
            if any(i["ip"] == str(ip) for i in self.invites.values()):
                reasons.append("invite_ip_already_invited")
        issued, expires = inv.get("issued_at"), inv.get("expires_at")
        if not _is_int(issued) or not _is_int(expires) or expires <= issued:
            reasons.append("bad_invite_times")
        elif expires - issued > cfg["invite_ttl_max"]:
            reasons.append("invite_ttl_over_config_max")
        elif expires <= now:
            reasons.append("invite_already_expired")
        if reasons:
            return False, reasons
        self.invites[iid] = {
            "token_sha256": digest, "association": assoc, "ip": str(ip),
            "issued_at": issued, "expires_at": expires,
            "admin": inv.get("admin") is True,
        }
        return True, []

    # ---- enrollment --------------------------------------------------------
    def enroll(self, peer, now=0):
        """Redeem invite + enroll peer atomically. Any failure leaves the
        invite unspent except a presented-and-matched token, which is
        burned even if later checks fail (no probing oracle)."""
        reasons = self._base(peer)
        if reasons:
            return False, reasons
        cfg = self.cfg
        overlay, nets, tree_reasons = self._tree()
        reasons += tree_reasons
        src = peer.get("source")
        if not isinstance(src, str) or not src:
            reasons.append("missing_source")
        elif self._window(self._enroll_hits, src, now,
                          cfg["enroll_window"], cfg["enroll_max"]):
            reasons.append("enroll_rate_over_config_max")
        name = peer.get("name")
        if not isinstance(name, str) or not NAME_RE.match(name):
            reasons.append("bad_peer_name")
        elif name in self.peers:
            reasons.append("peer_name_taken")
        elif name in self.revoked:
            reasons.append("peer_name_revoked")
        if len(self.peers) >= cfg["max_peers"]:
            reasons.append("peer_capacity_over_config_max")
        pub = peer.get("pubkey")
        if not _pubkey_ok(pub):
            reasons.append("bad_wireguard_pubkey")
        elif any(p["pubkey"] == pub for p in self.peers.values()):
            reasons.append("pubkey_already_enrolled")
        # invite redemption
        iid = peer.get("invite_id")
        inv = self.invites.get(iid) if isinstance(iid, str) else None
        presented = peer.get("token_sha256")
        if iid in self.redeemed:
            reasons.append("invite_replay_redeemed")
            inv = None
        elif inv is None:
            reasons.append("unknown_invite")
        else:
            if not isinstance(presented, str) or not SHA256_RE.match(presented) \
                    or not hmac.compare_digest(presented, inv["token_sha256"]):
                reasons.append("invite_token_mismatch")
                inv = None
            else:
                # matched token burns now, whatever happens next
                del self.invites[iid]
                self.redeemed.add(iid)
                if now > inv["expires_at"]:
                    reasons.append("invite_expired")
        if inv is not None:
            if peer.get("association") != inv["association"]:
                reasons.append("association_not_invited_one")
            if peer.get("ip") != inv["ip"]:
                reasons.append("ip_not_invited_one")
            if peer.get("admin") is True and not inv["admin"]:
                reasons.append("admin_not_granted_by_invite")
        # endpoint / NAT candidates
        reasons += self._endpoint_reasons(peer.get("endpoint"))
        ka = peer.get("persistent_keepalive", 0)
        if not _is_int(ka) or not (cfg["keepalive_min"] <= ka <= cfg["keepalive_max"]):
            reasons.append("keepalive_out_of_config_range")
        lp = peer.get("listen_port")
        if lp is not None and (not _is_int(lp)
                               or not (cfg["listen_port_min"] <= lp <= cfg["listen_port_max"])):
            reasons.append("listen_port_out_of_config_range")
        if peer.get("relay_host") is not None:
            if not cfg.get("allow_relay"):
                reasons.append("relay_not_allowed")
            elif peer["relay_host"] not in (cfg.get("relay_hosts") or set()):
                reasons.append("relay_host_not_pinned")
        if reasons:
            return False, reasons
        self.peers[name] = {
            "name": name, "pubkey": pub, "association": inv["association"],
            "ip": inv["ip"], "admin": inv["admin"], "endpoint": peer.get("endpoint"),
            "last_seen": now, "routes": [],
        }
        return True, []

    def _endpoint_reasons(self, ep):
        if ep is None:
            return []  # behind NAT, reachable via coordination only
        if not isinstance(ep, dict):
            return ["bad_endpoint"]
        reasons = []
        host, port = ep.get("host"), ep.get("port")
        ip = _addr(host) if isinstance(host, str) else None
        if ip is not None:
            if str(ip) in METADATA_IPS or ip.is_unspecified or ip.is_multicast \
                    or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                reasons.append("endpoint_ip_forbidden")
            elif ip.is_private and not self.cfg.get("allow_lan_routes"):
                reasons.append("endpoint_private_ip_not_allowed")
        elif not isinstance(host, str) or not HOST_RE.match(host):
            reasons.append("bad_endpoint_host")
        if not _is_int(port) or not (1 <= port <= 65535):
            reasons.append("bad_endpoint_port")
        return reasons

    # ---- reachability / admin ---------------------------------------------
    def can_talk(self, a, b, now=0):
        if self.cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        reasons = []
        pa, pb = self.peers.get(a), self.peers.get(b)
        if pa is None or pb is None:
            return False, ["unknown_peer"]
        if a == b:
            reasons.append("self_talk")
        for p in (pa, pb):
            if p["name"] in self.revoked:
                reasons.append("peer_revoked")
            if now - p["last_seen"] > self.cfg["peer_stale_after"]:
                reasons.append("peer_stale_heartbeat")
        assocs = self.cfg.get("associations") or {}
        for p in (pa, pb):
            if (assocs.get(p["association"]) or {}).get("isolated") is True \
                    and pa["association"] != pb["association"]:
                reasons.append("association_isolated")
                break
        if not self._related(pa["association"], pb["association"]):
            reasons.append("associations_unrelated_in_tree")
        return not reasons, reasons

    def can_admin(self, actor, target_association):
        """Admin manages only its own association subtree."""
        if self.cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        p = self.peers.get(actor)
        if p is None:
            return False, ["unknown_peer"]
        reasons = []
        if p["name"] in self.revoked:
            reasons.append("peer_revoked")
        if p["admin"] is not True:
            reasons.append("not_admin_peer")
        if target_association not in (self.cfg.get("associations") or {}):
            reasons.append("unknown_target_association")
        elif p["association"] not in self._ancestors(target_association):
            reasons.append("admin_outside_own_subtree")
        return not reasons, reasons

    # ---- routes / AllowedIPs ------------------------------------------------
    def check_allowed_ips(self, name, allowed):
        """AllowedIPs = own host route + approved routes only. No silent
        default route, no overlap with overlay peers, no metadata."""
        if self.cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        p = self.peers.get(name)
        if p is None:
            return False, ["unknown_peer"]
        if not isinstance(allowed, (list, tuple)) or not allowed:
            return False, ["empty_allowed_ips"]
        cfg, reasons = self.cfg, []
        overlay, nets, _ = self._tree()
        own = ipaddress.ip_network(p["ip"] + ("/32" if overlay.version == 4 else "/128"))
        approved = {str(r) for r in p["routes"]}
        seen = []
        for item in allowed:
            net = _net(item)
            if net is None:
                reasons.append("bad_allowed_ip_cidr")
                continue
            if net.prefixlen == 0:
                if not cfg.get("allow_exit_node"):
                    reasons.append("default_route_exit_not_allowed")
                continue
            if any(str(net.network_address) == m or
                   ipaddress.ip_address(m) in net for m in METADATA_IPS
                   if _addr(m).version == net.version):
                reasons.append("metadata_route_forbidden")
            if net == own:
                pass
            elif str(net) in approved:
                pass
            elif overlay is not None and net.overlaps(overlay):
                reasons.append("allowed_ip_overlaps_overlay_unapproved")
            else:
                reasons.append("allowed_ip_not_own_or_approved_route")
            if any(net.overlaps(s) for s in seen):
                reasons.append("allowed_ips_overlap_each_other")
            seen.append(net)
        if own not in seen:
            reasons.append("own_host_route_missing")
        return not reasons, reasons

    def advertise_route(self, name, cidr, approved_by=None):
        """Subnet-router route needs admin approval inside the subtree,
        must not swallow overlay/metadata, LAN only if config allows."""
        if self.cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        p = self.peers.get(name)
        if p is None:
            return False, ["unknown_peer"]
        cfg, reasons = self.cfg, []
        net = _net(cidr)
        if net is None:
            return False, ["bad_route_cidr"]
        overlay, _, _ = self._tree()
        is_exit = net.prefixlen == 0
        if is_exit and not cfg.get("allow_exit_node"):
            reasons.append("default_route_exit_not_allowed")
        # an approved exit default route inherently covers overlay/metadata
        # space; WireGuard cryptokey routing still prefers longer prefixes
        if not is_exit and overlay is not None \
                and net.version == overlay.version and net.overlaps(overlay):
            reasons.append("route_overlaps_overlay")
        if not is_exit and any(_addr(m).version == net.version
                               and _addr(m) in net for m in METADATA_IPS):
            reasons.append("metadata_route_forbidden")
        if net.is_private and not cfg.get("allow_lan_routes"):
            reasons.append("lan_route_not_allowed_by_config")
        if len(p["routes"]) >= cfg["max_routes_per_peer"]:
            reasons.append("routes_over_config_max")
        # exit default route coexists with longer-prefix routes (LPM wins);
        # non-exit routes must not overlap any existing route, exit included
        # only via the longer-prefix rule, so compare non-exit pairs only
        if not is_exit:
            if any(_net(r).prefixlen and net.overlaps(_net(r))
                   for r in p["routes"]):
                reasons.append("route_overlaps_own_routes")
            for other in self.peers.values():
                if other["name"] != name and any(
                        _net(r).prefixlen and net.overlaps(_net(r))
                        for r in other["routes"]):
                    reasons.append("route_overlaps_other_peer")
        ok, why = self.can_admin(approved_by, p["association"]) \
            if approved_by else (False, ["route_unapproved"])
        if not ok:
            reasons.append("route_not_admin_approved:" + ",".join(why))
        if reasons:
            return False, reasons
        p["routes"].append(str(net))
        return True, []

    # ---- lifecycle ------------------------------------------------------------
    def revoke(self, actor, name):
        p = self.peers.get(name)
        if p is None:
            return False, ["unknown_peer"]
        ok, why = self.can_admin(actor, p["association"])
        if not ok:
            return False, why
        self.revoked.add(name)
        return True, []

    def rotate_key(self, name, new_pubkey, now=0):
        p = self.peers.get(name)
        if p is None or name in self.revoked:
            return False, ["unknown_or_revoked_peer"]
        if not _pubkey_ok(new_pubkey):
            return False, ["bad_wireguard_pubkey"]
        if new_pubkey == p["pubkey"]:
            return False, ["key_rotation_same_key"]
        if any(q["pubkey"] == new_pubkey for q in self.peers.values()):
            return False, ["pubkey_already_enrolled"]
        self.old_keys[name] = (p["pubkey"], now)
        p["pubkey"] = new_pubkey
        return True, []

    def key_accepted(self, name, pubkey, now=0):
        p = self.peers.get(name)
        if p is None or name in self.revoked:
            return False
        if hmac.compare_digest(str(pubkey), p["pubkey"]):
            return True
        old = self.old_keys.get(name)
        return bool(old and hmac.compare_digest(str(pubkey), old[0])
                    and now - old[1] <= self.cfg["key_rotation_grace"])

    def check_dns_name(self, fqdn):
        """Overlay DNS: <peer>.<suffix> only, peer must exist, no hijack
        of reserved/public names."""
        if not isinstance(fqdn, str):
            return False, ["bad_dns_name"]
        suffix = "." + str(self.cfg.get("dns_suffix") or "")
        if not fqdn.endswith(suffix):
            return False, ["dns_outside_overlay_suffix"]
        label = fqdn[: -len(suffix)]
        if not NAME_RE.match(label) or label not in self.peers \
                or label in self.revoked:
            return False, ["dns_unknown_or_revoked_peer"]
        return True, []

    # ---- evolution --------------------------------------------------------------
    def evolve(self):
        """Mutation attacks against a fresh guard; all must be sealed."""
        attacks = []

        def atk(name, fn):
            try:
                ok = fn()
            except Exception:
                ok = False
            attacks.append((name, ok is False))

        def fresh(**over):
            g = InnernetGuard(_cfg(**over))
            _seed(g)
            return g

        atk("disabled_guard", lambda: InnernetGuard(_cfg(enabled=False))
            .can_talk("alice", "bob", now=100)[0])
        atk("secret_in_payload", lambda: fresh().enroll(
            {"name": "x", "private_key": "nope"}, now=100)[0])
        atk("unpinned_server_host", lambda: fresh().check_server(
            {"host": "evil.example", "pubkey": _SERVER_PUB, "tls": True,
             "tls_verify": True})[0])
        atk("server_key_substitution", lambda: fresh().check_server(
            {"host": "coord.example", "pubkey": _pub(9), "tls": True,
             "tls_verify": True})[0])
        atk("plaintext_coordination", lambda: fresh().check_server(
            {"host": "coord.example", "pubkey": _SERVER_PUB, "tls": False,
             "tls_verify": True})[0])
        atk("invite_ip_outside_association", lambda: fresh().issue_invite(
            _inv("i9", "team-a", "10.42.9.9"), now=100)[0])
        atk("invite_server_ip", lambda: fresh().issue_invite(
            _inv("i9", "team-a", "10.42.1.1"), now=100)[0])
        atk("invite_ttl_too_long", lambda: fresh().issue_invite(
            _inv("i9", "team-a", "10.42.1.9", expires=100 + 30 * 24 * 3600),
            now=100)[0])
        atk("invite_plaintext_token", lambda: fresh().issue_invite(
            dict(_inv("i9", "team-a", "10.42.1.9"), token_sha256="hunter2"),
            now=100)[0])
        atk("invite_replay", lambda: _replay())
        atk("enroll_wrong_ip", lambda: _enroll_attack(ip="10.42.1.99"))
        atk("enroll_admin_escalation", lambda: _enroll_attack(admin=True))
        atk("enroll_bad_pubkey", lambda: _enroll_attack(pubkey="AAAA"))
        atk("enroll_metadata_endpoint", lambda: _enroll_attack(
            endpoint={"host": "169.254.169.254", "port": 51820}))
        atk("unrelated_associations_talk", lambda: fresh()
            .can_talk("alice", "carol", now=100)[0])
        atk("isolated_association_talk", lambda: fresh()
            .can_talk("alice", "dave", now=100)[0])
        atk("admin_outside_subtree", lambda: fresh()
            .can_admin("alice", "team-b")[0])
        atk("non_admin_manages", lambda: fresh()
            .can_admin("bob", "team-a")[0])
        atk("default_route_allowed_ips", lambda: fresh()
            .check_allowed_ips("alice", ["10.42.1.2/32", "0.0.0.0/0"])[0])
        atk("allowed_ips_steal_peer", lambda: fresh()
            .check_allowed_ips("alice", ["10.42.1.2/32", "10.42.1.3/32"])[0])
        atk("route_overlaps_overlay", lambda: fresh()
            .advertise_route("alice", "10.42.0.0/16", approved_by="rooty")[0])
        atk("route_unapproved", lambda: fresh(allow_lan_routes=True)
            .advertise_route("alice", "192.168.7.0/24")[0])
        atk("metadata_route", lambda: fresh(allow_lan_routes=True)
            .advertise_route("alice", "169.254.169.254/32",
                             approved_by="rooty")[0])
        atk("revoked_peer_talks", lambda: _revoked())
        atk("old_key_after_grace", lambda: _old_key())
        atk("dns_hijack_public", lambda: fresh()
            .check_dns_name("alice.example.com")[0])
        atk("sibling_overlap_tree", lambda: not InnernetGuard(_cfg(
            associations=dict(_ASSOCS, **{"team-c": {
                "cidr": "10.42.1.128/25", "parent": "root"}})))
            ._tree()[2])
        leaked = [n for n, sealed in attacks if not sealed]
        return {"sealed": not leaked, "leaked": len(leaked),
                "attacks": len(attacks), "leaked_names": leaked}


def _pub(seed):
    return base64.b64encode(bytes([seed]) * 32).decode()


_SERVER_PUB = _pub(7)
_ASSOCS = {
    "root": {"cidr": "10.42.0.0/16", "parent": None},
    "team-a": {"cidr": "10.42.1.0/24", "parent": "root"},
    "team-b": {"cidr": "10.42.2.0/24", "parent": "root"},
    "vault": {"cidr": "10.42.3.0/24", "parent": "root", "isolated": True},
}


def _cfg(**over):
    cfg = {
        "associations": dict(_ASSOCS),
        "server_hosts": {"coord.example"},
        "server_pubkey_sha256": hashlib.sha256(
            base64.b64decode(_SERVER_PUB)).hexdigest(),
        "server_ip": "10.42.1.1",
    }
    cfg.update(over)
    return cfg


def _inv(iid, assoc, ip, expires=100 + 3600, admin=False):
    return {"invite_id": iid, "association": assoc, "ip": ip,
            "token_sha256": hashlib.sha256(iid.encode()).hexdigest(),
            "issued_at": 100, "expires_at": expires, "admin": admin}


def _join(g, iid, assoc, ip, name, seed, admin=False, now=100):
    ok, why = g.issue_invite(_inv(iid, assoc, ip, admin=admin), now=now)
    assert ok, why
    ok, why = g.enroll({
        "name": name, "pubkey": _pub(seed), "invite_id": iid,
        "token_sha256": hashlib.sha256(iid.encode()).hexdigest(),
        "association": assoc, "ip": ip, "admin": admin,
        "source": "test", "persistent_keepalive": 25,
    }, now=now)
    assert ok, why


def _seed(g):
    _join(g, "i-root", "root", "10.42.0.2", "rooty", 1, admin=True)
    _join(g, "i-alice", "team-a", "10.42.1.2", "alice", 2, admin=True)
    _join(g, "i-bob", "team-a", "10.42.1.3", "bob", 3)
    _join(g, "i-carol", "team-b", "10.42.2.2", "carol", 4)
    _join(g, "i-dave", "vault", "10.42.3.2", "dave", 5)


def _replay():
    g = InnernetGuard(_cfg())
    _seed(g)
    ok, _ = g.enroll({"name": "mallory", "pubkey": _pub(8),
                      "invite_id": "i-alice",
                      "token_sha256": hashlib.sha256(b"i-alice").hexdigest(),
                      "association": "team-a", "ip": "10.42.1.2",
                      "source": "test"}, now=100)
    return ok


def _enroll_attack(**over):
    g = InnernetGuard(_cfg())
    _seed(g)
    g.issue_invite(_inv("i-new", "team-a", "10.42.1.9"), now=100)
    peer = {"name": "newbie", "pubkey": _pub(8), "invite_id": "i-new",
            "token_sha256": hashlib.sha256(b"i-new").hexdigest(),
            "association": "team-a", "ip": "10.42.1.9", "source": "test"}
    peer.update(over)
    return g.enroll(peer, now=100)[0]


def _revoked():
    g = InnernetGuard(_cfg())
    _seed(g)
    g.revoke("alice", "bob")
    return g.can_talk("alice", "bob", now=100)[0]


def _old_key():
    g = InnernetGuard(_cfg())
    _seed(g)
    g.rotate_key("bob", _pub(30), now=100)
    return g.key_accepted("bob", _pub(3), now=100 + 7200)


def selftest():
    passed = n = 0

    def check(name, cond):
        nonlocal passed, n
        n += 1
        if cond:
            passed += 1
        else:
            print("FAIL", name)

    g = InnernetGuard(_cfg())
    _seed(g)
    check("server_pinned_ok", g.check_server(
        {"host": "coord.example", "pubkey": _SERVER_PUB, "tls": True,
         "tls_verify": True})[0])
    check("same_association_talk", g.can_talk("alice", "bob", now=100)[0])
    check("ancestor_talk", g.can_talk("rooty", "alice", now=100)[0])
    check("unrelated_denied", not g.can_talk("alice", "carol", now=100)[0])
    check("isolated_denied", not g.can_talk("alice", "dave", now=100)[0])
    check("admin_own_subtree", g.can_admin("alice", "team-a")[0])
    check("admin_root_subtree", g.can_admin("rooty", "team-b")[0])
    check("admin_outside_denied", not g.can_admin("alice", "team-b")[0])
    check("allowed_ips_own", g.check_allowed_ips("alice", ["10.42.1.2/32"])[0])
    check("allowed_ips_steal_denied",
          not g.check_allowed_ips("alice", ["10.42.1.2/32", "10.42.1.3/32"])[0])
    # config-driven thresholds: exit node + LAN route only when opened
    g2 = InnernetGuard(_cfg(allow_exit_node=True, allow_lan_routes=True))
    _seed(g2)
    check("exit_route_when_config_open",
          g2.advertise_route("alice", "0.0.0.0/0", approved_by="rooty")[0])
    check("lan_route_approved",
          g2.advertise_route("bob", "192.168.7.0/24", approved_by="alice")[0])
    check("approved_route_in_allowed_ips",
          g2.check_allowed_ips("bob", ["10.42.1.3/32", "192.168.7.0/24"])[0])
    check("invite_burned_on_matched_failure", _enroll_attack(ip="10.42.1.99") is False)
    check("dns_peer_ok", g.check_dns_name("alice.innernet")[0])
    check("dns_public_denied", not g.check_dns_name("alice.example.com")[0])
    check("stale_peer_denied",
          not g.can_talk("alice", "bob", now=100 + 25 * 3600)[0])
    ev = InnernetGuard(_cfg()).evolve()
    check("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    print(f"innernet_code selftest {passed}/{n} evolve {ev['attacks']} attacks leaked={ev['leaked']}")
    return 0 if passed == n else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
