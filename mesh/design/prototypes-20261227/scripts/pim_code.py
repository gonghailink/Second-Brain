#!/usr/bin/env python3
"""PIM guard (local preparation, not deployed).

Fail-closed validation of inbound PIMv2 (RFC 4601 PIM-SM/SSM,
RFC 7761 PIM-DM shapes) control messages before any neighbour,
join/prune, register, assert, bootstrap or candidate-RP state may
change: trusted-interface and exact peer allowlists (customer
ports never accept PIM, no allowlist = fail-closed), protocol 103
/ all-PIM-routers destination / TTL 1 discipline, version 2 only,
message-type allowlist with PIM-DM graft off unless config opens
it, Hello discipline (holdtime/DR-priority bounds, generation-id
restart detection, secondary-address caps, goodbye only from a
known neighbour), Join/Prune discipline (upstream neighbour must
be us, group ranges allowlisted, link-local control groups
refused, SSM range is source-specific only -- no (*,G) there,
wildcard joins need an allowlisted RP, source/RP bogon refusal,
join/prune caps, prune only against existing state, infinite
holdtime off unless config opens it), Register discipline (only
from an allowlisted DR, only to an allowlisted RP, encapsulated
inner source/destination must match the register group/source,
size and rate caps -- register is a data-plane amplifier),
Register-Stop only from an allowlisted RP against live register
state (spoofed stops refused), Assert metric bounds and LAN-only,
Bootstrap only from an allowlisted BSR with priority-takeover and
RP-set caps, Candidate-RP allowlist and group-range caps, RPF
neighbour consistency where config supplies it, per-peer/per-type
rate caps, and raw wire parsing with real PIM checksum
verification (Register checksum over header + first 8 bytes of
the encapsulated packet) and strict TLV/address-encoding walks.
Thresholds come from config, never hard-coded acceptance.
sellable=0, charging=false, true_number_flipped=false.
"""
import ipaddress
import struct

DEFAULT_CFG = {
    "enabled": True,
    "trusted_interfaces": {"core-1", "core-2"},
    "lan_interfaces": {"core-1"},          # assert allowed here
    "allowed_peers": {"45.33.32.254", "45.33.32.253"},
    "local_addresses": {"45.33.32.1"},
    "allowed_rps": {"45.33.32.10"},
    "bsr_addresses": {"45.33.32.10"},
    "dr_addresses": {"45.33.32.254"},
    "allowed_group_prefixes": ["232.0.0.0/8", "239.0.0.0/8",
                               "233.0.0.0/8"],
    "ssm_prefix": "232.0.0.0/8",
    "allowed_types": {"hello", "register", "register_stop",
                      "join_prune", "bootstrap", "assert",
                      "candidate_rp"},
    "allow_dm": False,                     # graft/graft_ack
    "allow_wildcard_join": True,           # (*,G) ASM only, RP pinned
    "allow_infinite_hold": False,          # holdtime 0xffff
    "require_hello_first": True,
    "hello_holdtime_min": 3, "hello_holdtime_max": 3600,
    "join_holdtime_max": 3600,
    "dr_priority_max": 4294967295,
    "max_secondary_addrs": 16,
    "max_groups_per_msg": 64,
    "max_sources_per_group": 64,
    "max_rps_per_bootstrap": 32,
    "max_group_ranges": 32,
    "assert_metric_pref_max": 4294967295,
    "assert_metric_max": 4294967295,
    "register_max_bytes": 9000,
    "candidate_rp_holdtime_max": 3600,
    "bsr_priority_min": 0,
    "rpf_neighbors": {},                   # source prefix -> peer ip
    "rate_window": 60, "rate_max_per_type": 600,
    "register_rate_max": 600,
}

MSG_TYPES = {0: "hello", 1: "register", 2: "register_stop",
             3: "join_prune", 4: "bootstrap", 5: "assert",
             6: "graft", 7: "graft_ack", 8: "candidate_rp"}
TYPE_IDS = {v: k for k, v in MSG_TYPES.items()}
HELLO_OPTIONS = {1: "holdtime", 2: "lan_prune_delay",
                 19: "dr_priority", 20: "genid",
                 21: "state_refresh", 24: "address_list"}
BOGONS = [ipaddress.ip_network(n) for n in (
    "0.0.0.0/8", "127.0.0.0/8", "169.254.0.0/16",
    "192.0.0.0/24", "198.18.0.0/15", "224.0.0.0/4",
    "240.0.0.0/4", "::/128", "::1/128", "ff00::/8")]
LINK_LOCAL_GROUP = ipaddress.ip_network("224.0.0.0/24")


def _is_int(x):
    return isinstance(x, int) and not isinstance(x, bool)


def _ip(x):
    try:
        return ipaddress.ip_address(x)
    except Exception:
        return None


def _bogon(ip):
    return any(ip.version == b.version and ip in b for b in BOGONS)


def _in_any(ip, nets):
    out = []
    for n in nets:
        try:
            out.append(ipaddress.ip_network(n))
        except Exception:
            return False
    return any(ip.version == b.version and ip in b for b in out)


def checksum(data):
    if len(data) % 2:
        data += b"\x00"
    s = sum(struct.unpack("!%dH" % (len(data) // 2), data))
    while s >> 16:
        s = (s & 0xFFFF) + (s >> 16)
    return (~s) & 0xFFFF


def make_message(mtype, payload=b""):
    """PIMv2 header: ver/type, reserved, checksum."""
    tid = TYPE_IDS[mtype] if isinstance(mtype, str) else mtype
    hdr = struct.pack("!BBH", (2 << 4) | tid, 0, 0)
    if tid == 1:      # register: cksum over header + first 8 encap bytes
        c = checksum(hdr + payload[:8])
    else:
        c = checksum(hdr + payload)
    return struct.pack("!BBH", (2 << 4) | tid, 0, c) + payload


def _enc_unicast(raw, off):
    if off + 6 > len(raw) or raw[off] != 1 or raw[off + 1] != 0:
        return None, off
    return str(ipaddress.ip_address(raw[off + 2:off + 6])), off + 6


def _enc_group(raw, off):
    if off + 8 > len(raw) or raw[off] != 1 or raw[off + 1] != 0:
        return None, off
    flags, masklen = raw[off + 2], raw[off + 3]
    grp = str(ipaddress.ip_address(raw[off + 4:off + 8]))
    return {"group": grp, "masklen": masklen,
            "bidir": bool(flags & 0x80), "zone": bool(flags & 0x40)}, off + 8


def _enc_source(raw, off):
    if off + 8 > len(raw) or raw[off] != 1 or raw[off + 1] != 0:
        return None, off
    flags, masklen = raw[off + 2], raw[off + 3]
    src = str(ipaddress.ip_address(raw[off + 4:off + 8]))
    return {"source": src, "masklen": masklen,
            "sparse": bool(flags & 0x04), "wildcard": bool(flags & 0x02),
            "rpt": bool(flags & 0x01)}, off + 8


def parse_message(raw):
    """Raw PIMv2 -> dict or None. Strict walks, checksum verified."""
    if not isinstance(raw, (bytes, bytearray)) or len(raw) < 4:
        return None
    raw = bytes(raw)
    ver, tid, reserved = raw[0] >> 4, raw[0] & 0x0F, raw[1]
    if ver != 2 or tid not in MSG_TYPES or reserved != 0:
        return None
    body = raw[:12] if tid == 1 and len(raw) >= 12 else raw
    if checksum(body) != 0:
        return None
    out = {"type": MSG_TYPES[tid], "version": ver, "payload": raw[4:]}
    p = raw[4:]
    if tid == 0:                                   # hello options
        opts, off = [], 0
        while off < len(p):
            if off + 4 > len(p):
                return None
            otype, olen = struct.unpack("!HH", p[off:off + 4])
            if off + 4 + olen > len(p):
                return None
            opts.append((otype, p[off + 4:off + 4 + olen]))
            off += 4 + olen
        out["options"] = opts
    elif tid == 3:                                 # join/prune
        upstream, off = _enc_unicast(p, 0)
        if upstream is None or off + 4 > len(p):
            return None
        ngroups = p[off + 1]
        holdtime = struct.unpack("!H", p[off + 2:off + 4])[0]
        off += 4
        groups = []
        for _ in range(ngroups):
            g, off = _enc_group(p, off)
            if g is None or off + 4 > len(p):
                return None
            njoined, npruned = struct.unpack("!HH", p[off:off + 4])
            off += 4
            joined, pruned = [], []
            for lst, n in ((joined, njoined), (pruned, npruned)):
                for _ in range(n):
                    s, off = _enc_source(p, off)
                    if s is None:
                        return None
                    lst.append(s)
            g["joined"], g["pruned"] = joined, pruned
            groups.append(g)
        if off != len(p):
            return None
        out.update(upstream=upstream, holdtime=holdtime, groups=groups)
    elif tid == 1:                                 # register
        if len(p) < 4:
            return None
        flags = struct.unpack("!I", p[:4])[0]
        out.update(border=bool(flags & 0x80000000),
                   null_register=bool(flags & 0x40000000),
                   encapsulated=p[4:])
    elif tid == 5:                                 # assert
        g, off = _enc_group(p, 0)
        s, off = _enc_source(p, off) if g else (None, off)
        if g is None or s is None or off + 8 != len(p):
            return None
        pref, metric = struct.unpack("!II", p[off:off + 8])
        out.update(group=g, source=s, rpt=bool(pref & 0x80000000),
                   metric_pref=pref & 0x7FFFFFFF, metric=metric)
    elif tid == 4:                                 # bootstrap header
        if len(p) < 4:
            return None
        frag, hashmask, prio = struct.unpack("!HBB", p[:4])
        bsr, off = _enc_unicast(p, 4)
        if bsr is None:
            return None
        out.update(fragment_tag=frag, hash_masklen=hashmask,
                   bsr_priority=prio, bsr=bsr, rest=p[off:])
    elif tid == 8:                                 # candidate RP
        if len(p) < 4:
            return None
        count, prio, hold = p[0], p[1], struct.unpack("!H", p[2:4])[0]
        rp, off = _enc_unicast(p, 4)
        if rp is None:
            return None
        ranges = []
        for _ in range(count):
            g, off = _enc_group(p, off)
            if g is None:
                return None
            ranges.append(g)
        if off != len(p):
            return None
        out.update(priority=prio, holdtime=hold, rp=rp, ranges=ranges)
    return out


def make_hello(holdtime=105, dr_priority=1, genid=7):
    payload = b""
    for otype, val in ((1, struct.pack("!H", holdtime)),
                       (19, struct.pack("!I", dr_priority)),
                       (20, struct.pack("!I", genid))):
        payload += struct.pack("!HH", otype, len(val)) + val
    return make_message("hello", payload)


def make_join_prune(upstream, holdtime, groups):
    """groups: [(group, [joined src dicts], [pruned src dicts])]"""
    payload = bytes([1, 0]) + ipaddress.ip_address(upstream).packed
    payload += struct.pack("!BBH", 0, len(groups), holdtime)
    for group, joined, pruned in groups:
        payload += bytes([1, 0, 0, 32]) + \
            ipaddress.ip_address(group).packed
        payload += struct.pack("!HH", len(joined), len(pruned))
        for s in joined + pruned:
            flags = (0x04 if s.get("sparse", True) else 0) | \
                    (0x02 if s.get("wildcard") else 0) | \
                    (0x01 if s.get("rpt") else 0)
            payload += bytes([1, 0, flags, s.get("masklen", 32)]) + \
                ipaddress.ip_address(s["source"]).packed
    return make_message("join_prune", payload)


class PimGuard:
    def __init__(self, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.neighbors = {}      # peer -> {genid, expires, interface}
        self.joins = set()       # (group, source) source may be "*"
        self.registers = set()   # (group, source)
        self.bsr = None          # (address, priority, expires)
        self.rates = {}          # (peer,type) -> [timestamps]

    # -- helpers -----------------------------------------------------
    def _rate(self, peer, mtype, now, cap):
        key = (peer, mtype)
        lst = [t for t in self.rates.get(key, [])
               if now - t < self.cfg["rate_window"]]
        lst.append(now)
        self.rates[key] = lst
        return len(lst) <= cap

    def _group_ok(self, grp, findings):
        ip = _ip(grp)
        if ip is None or not ip.is_multicast:
            findings.append("group_not_multicast")
            return None
        if ip.version == 4 and ip in LINK_LOCAL_GROUP:
            findings.append("link_local_control_group")
            return None
        if not _in_any(ip, self.cfg["allowed_group_prefixes"]):
            findings.append("group_not_allowlisted")
            return None
        return ip

    def _source_ok(self, src, findings):
        ip = _ip(src)
        if ip is None or ip.is_multicast or ip.is_unspecified \
                or _bogon(ip):
            findings.append("bad_source")
            return None
        return ip

    # -- main --------------------------------------------------------
    def check(self, msg, now=1000):
        cfg, f = self.cfg, []
        if cfg.get("enabled") is not True:
            return False, ["disabled"]
        if not isinstance(msg, dict):
            return False, ["bad_message"]
        if any(k in msg for k in ("key", "password", "secret",
                                  "auth_key")):
            f.append("credential_material")
        iface, peer = msg.get("interface"), msg.get("peer")
        if iface not in cfg["trusted_interfaces"]:
            f.append("untrusted_interface")
        peer_ip = _ip(peer)
        if peer_ip is None or _bogon(peer_ip):
            f.append("bad_peer")
        elif peer not in cfg["allowed_peers"]:
            f.append("peer_not_allowlisted")
        if peer in cfg["local_addresses"]:
            f.append("peer_is_local_spoof")
        if msg.get("proto", 103) != 103:
            f.append("bad_proto")
        if msg.get("ttl", 1) != 1:
            f.append("ttl_not_1")
        dst = msg.get("dst", "224.0.0.13")
        if dst not in ("224.0.0.13", "ff02::d") and \
                dst not in cfg["local_addresses"]:
            f.append("bad_destination")
        if msg.get("version", 2) != 2:
            f.append("bad_version")
        mtype = msg.get("type")
        if _is_int(mtype):
            mtype = MSG_TYPES.get(mtype)
        if mtype in ("graft", "graft_ack") and not cfg["allow_dm"]:
            f.append("dm_not_allowed")
        elif mtype not in cfg["allowed_types"] and \
                not (mtype in ("graft", "graft_ack") and cfg["allow_dm"]):
            f.append("type_not_allowed")
        if f:
            return False, f
        cap = cfg["register_rate_max"] if mtype == "register" \
            else cfg["rate_max_per_type"]
        if not self._rate(peer, mtype, now, cap):
            return False, ["rate_exceeded"]
        if cfg["require_hello_first"] and mtype != "hello":
            nb = self.neighbors.get(peer)
            if not nb or nb["expires"] <= now:
                return False, ["no_live_neighbor_hello"]
        handler = getattr(self, "_chk_" + str(mtype), None)
        if handler is None:
            return False, ["unhandled_type"]
        handler(msg, peer, now, f)
        return (not f), f

    # -- per type ----------------------------------------------------
    def _chk_hello(self, msg, peer, now, f):
        cfg = self.cfg
        hold = msg.get("holdtime")
        if not _is_int(hold) or hold < 0 or \
                hold > cfg["hello_holdtime_max"] or \
                (0 < hold < cfg["hello_holdtime_min"]):
            f.append("bad_hello_holdtime")
            return
        if hold == 0:      # goodbye: only from a known neighbour
            if peer not in self.neighbors:
                f.append("goodbye_from_unknown")
            else:
                del self.neighbors[peer]
            return
        prio = msg.get("dr_priority", 1)
        if not _is_int(prio) or not (0 <= prio <= cfg["dr_priority_max"]):
            f.append("bad_dr_priority")
        genid = msg.get("genid")
        if not _is_int(genid) or not (0 <= genid <= 0xFFFFFFFF):
            f.append("bad_genid")
        secondaries = msg.get("secondary_addresses", [])
        if not isinstance(secondaries, list) or \
                len(secondaries) > cfg["max_secondary_addrs"]:
            f.append("too_many_secondaries")
        else:
            for a in secondaries:
                ip = _ip(a)
                if ip is None or _bogon(ip) or ip.is_multicast:
                    f.append("bad_secondary")
                    break
        for otype in msg.get("option_types", []):
            if otype not in HELLO_OPTIONS:
                f.append("unknown_hello_option")
                break
        if not f:
            old = self.neighbors.get(peer)
            restarted = bool(old and old["genid"] != genid)
            self.neighbors[peer] = {
                "genid": genid, "expires": now + hold,
                "interface": msg.get("interface"),
                "restarted": restarted}
            if restarted:      # neighbour restarted: drop its state
                self.joins = {j for j in self.joins
                              if j[2] != peer}
                self.registers = {r for r in self.registers
                                  if r[2] != peer}

    def _chk_join_prune(self, msg, peer, now, f):
        cfg = self.cfg
        if msg.get("upstream") not in cfg["local_addresses"]:
            f.append("upstream_not_us")
        hold = msg.get("holdtime", 210)
        if not _is_int(hold) or hold < 0 or \
                (hold == 0xFFFF and not cfg["allow_infinite_hold"]) or \
                (hold != 0xFFFF and hold > cfg["join_holdtime_max"]):
            f.append("bad_join_holdtime")
        groups = msg.get("groups")
        if not isinstance(groups, list) or not groups or \
                len(groups) > cfg["max_groups_per_msg"]:
            f.append("bad_group_count")
            return
        ssm = ipaddress.ip_network(cfg["ssm_prefix"])
        pending = []
        for g in groups:
            if not isinstance(g, dict):
                f.append("bad_group_entry")
                continue
            gip = self._group_ok(g.get("group"), f)
            if gip is None:
                continue
            if g.get("masklen", 32) != 32:
                f.append("group_mask_not_host")
            rp = g.get("rp")
            for action in ("joined", "pruned"):
                srcs = g.get(action, [])
                if not isinstance(srcs, list) or \
                        len(srcs) > cfg["max_sources_per_group"]:
                    f.append("bad_source_count")
                    continue
                for s in srcs:
                    if not isinstance(s, dict):
                        f.append("bad_source_entry")
                        continue
                    wildcard = bool(s.get("wildcard"))
                    if wildcard:
                        if gip in ssm:
                            f.append("wildcard_in_ssm")
                        if not cfg["allow_wildcard_join"]:
                            f.append("wildcard_join_off")
                        if rp not in cfg["allowed_rps"]:
                            f.append("wildcard_without_pinned_rp")
                        key = (g["group"], "*", peer)
                    else:
                        sip = self._source_ok(s.get("source"), f)
                        if sip is None:
                            continue
                        if s.get("masklen", 32) != 32:
                            f.append("source_mask_not_host")
                        if s.get("rpt") and rp not in cfg["allowed_rps"]:
                            f.append("rpt_without_pinned_rp")
                        key = (g["group"], s["source"], peer)
                    if action == "pruned" and key not in self.joins:
                        f.append("prune_without_join_state")
                    pending.append((action, key))
        if not f:
            for action, key in pending:
                if action == "joined":
                    self.joins.add(key)
                else:
                    self.joins.discard(key)

    def _chk_register(self, msg, peer, now, f):
        cfg = self.cfg
        if peer not in cfg["dr_addresses"]:
            f.append("register_not_from_dr")
        if msg.get("rp", next(iter(cfg["allowed_rps"]), None)) \
                not in cfg["allowed_rps"]:
            f.append("register_to_unpinned_rp")
        gip = self._group_ok(msg.get("group"), f)
        sip = self._source_ok(msg.get("source"), f)
        size = msg.get("encapsulated_bytes", 0)
        if not _is_int(size) or size < 0 or \
                size > cfg["register_max_bytes"]:
            f.append("register_too_large")
        if not msg.get("null_register"):
            if msg.get("inner_dst") != msg.get("group"):
                f.append("inner_dst_mismatch")
            if msg.get("inner_src") != msg.get("source"):
                f.append("inner_src_mismatch")
            inner_ttl = msg.get("inner_ttl", 1)
            if not _is_int(inner_ttl) or inner_ttl < 1:
                f.append("inner_ttl_expired")
        rpf = cfg["rpf_neighbors"]
        if sip is not None and rpf:
            want = None
            for prefix, nb in rpf.items():
                if _in_any(sip, [prefix]):
                    want = nb
            if want is not None and want != peer:
                f.append("rpf_neighbor_mismatch")
        if not f and gip is not None and sip is not None:
            self.registers.add((msg["group"], msg["source"], peer))

    def _chk_register_stop(self, msg, peer, now, f):
        if peer not in self.cfg["allowed_rps"]:
            f.append("register_stop_not_from_rp")
        self._group_ok(msg.get("group"), f)
        self._source_ok(msg.get("source"), f)
        live = {(g, s) for g, s, _ in self.registers}
        if (msg.get("group"), msg.get("source")) not in live:
            f.append("register_stop_without_state")
        if not f:
            self.registers = {r for r in self.registers
                              if (r[0], r[1]) !=
                              (msg["group"], msg["source"])}

    def _chk_assert(self, msg, peer, now, f):
        cfg = self.cfg
        if msg.get("interface") not in cfg["lan_interfaces"]:
            f.append("assert_not_on_lan")
        self._group_ok(msg.get("group"), f)
        if not msg.get("wildcard"):
            self._source_ok(msg.get("source"), f)
        pref, metric = msg.get("metric_pref"), msg.get("metric")
        if not _is_int(pref) or not (0 <= pref <=
                                     cfg["assert_metric_pref_max"]):
            f.append("bad_assert_pref")
        if not _is_int(metric) or not (0 <= metric <=
                                       cfg["assert_metric_max"]):
            f.append("bad_assert_metric")

    def _chk_bootstrap(self, msg, peer, now, f):
        cfg = self.cfg
        if peer not in cfg["bsr_addresses"] or \
                msg.get("bsr") not in cfg["bsr_addresses"]:
            f.append("bootstrap_not_from_pinned_bsr")
        prio = msg.get("bsr_priority")
        if not _is_int(prio) or not (cfg["bsr_priority_min"] <= prio <= 255):
            f.append("bad_bsr_priority")
        if not _is_int(msg.get("hash_masklen", 30)) or \
                not (0 <= msg.get("hash_masklen", 30) <= 32):
            f.append("bad_hash_masklen")
        rps = msg.get("rps", [])
        if not isinstance(rps, list) or \
                len(rps) > cfg["max_rps_per_bootstrap"]:
            f.append("too_many_bootstrap_rps")
        else:
            for entry in rps:
                rp = entry.get("rp") if isinstance(entry, dict) else entry
                if rp not in cfg["allowed_rps"]:
                    f.append("bootstrap_unpinned_rp")
                    break
                if isinstance(entry, dict):
                    for rng in entry.get("group_ranges", []):
                        self._group_ok(
                            rng.get("group") if isinstance(rng, dict)
                            else rng, f)
        if self.bsr and self.bsr[2] > now and _is_int(prio) and \
                prio < self.bsr[1] and msg.get("bsr") != self.bsr[0]:
            f.append("bsr_priority_takeover_refused")
        if not f:
            self.bsr = (msg["bsr"], prio, now + 130)

    def _chk_candidate_rp(self, msg, peer, now, f):
        cfg = self.cfg
        if msg.get("rp") not in cfg["allowed_rps"]:
            f.append("candidate_rp_not_pinned")
        hold = msg.get("holdtime")
        if not _is_int(hold) or hold <= 0 or \
                hold > cfg["candidate_rp_holdtime_max"]:
            f.append("bad_candidate_holdtime")
        prio = msg.get("priority", 192)
        if not _is_int(prio) or not (0 <= prio <= 255):
            f.append("bad_candidate_priority")
        ranges = msg.get("group_ranges", [])
        if not isinstance(ranges, list) or not ranges or \
                len(ranges) > cfg["max_group_ranges"]:
            f.append("bad_candidate_ranges")
        else:
            for rng in ranges:
                self._group_ok(rng.get("group") if isinstance(rng, dict)
                               else rng, f)

    def _chk_graft(self, msg, peer, now, f):
        self._chk_join_prune(msg, peer, now, f)

    _chk_graft_ack = _chk_graft


def _seeded(cfg=None):
    g = PimGuard(cfg)
    ok, f = g.check({"type": "hello", "interface": "core-1",
                     "peer": "45.33.32.254", "holdtime": 105,
                     "dr_priority": 1, "genid": 7}, now=1000)
    assert ok, f
    ok, f = g.check({"type": "hello", "interface": "core-1",
                     "peer": "45.33.32.253", "holdtime": 105,
                     "dr_priority": 1, "genid": 9}, now=1000)
    assert ok, f
    # RP also speaks as a neighbour for register-stop tests: widen
    # peer list only inside this seeded test guard via cfg merge.
    return g


def _join(**kw):
    m = {"type": "join_prune", "interface": "core-1",
         "peer": "45.33.32.254", "upstream": "45.33.32.1",
         "holdtime": 210,
         "groups": [{"group": "232.1.2.3", "masklen": 32,
                     "joined": [{"source": "45.33.32.99",
                                 "masklen": 32, "sparse": True}],
                     "pruned": []}]}
    m.update(kw)
    return m


def evolve():
    """Mutation attacks; every one must be refused (sealed)."""
    attacks = []

    def add(name, fn):
        attacks.append((name, fn))

    add("customer_port", lambda g: g.check(
        _join(interface="cust-1"), now=1010))
    add("unknown_peer", lambda g: g.check(
        _join(peer="45.33.32.200"), now=1010))
    add("local_spoof", lambda g: g.check(
        _join(peer="45.33.32.1"), now=1010))
    add("ttl_not_1", lambda g: g.check(_join(ttl=64), now=1010))
    add("bad_dst", lambda g: g.check(
        _join(dst="45.33.32.200"), now=1010))
    add("version1", lambda g: g.check(_join(version=1), now=1010))
    add("dm_graft", lambda g: g.check(
        _join(type="graft"), now=1010))
    add("upstream_not_us", lambda g: g.check(
        _join(upstream="45.33.32.254"), now=1010))
    add("link_local_group", lambda g: g.check(_join(groups=[
        {"group": "224.0.0.5", "joined": [
            {"source": "45.33.32.99"}], "pruned": []}]), now=1010))
    add("unlisted_group", lambda g: g.check(_join(groups=[
        {"group": "225.1.1.1", "joined": [
            {"source": "45.33.32.99"}], "pruned": []}]), now=1010))
    add("wildcard_in_ssm", lambda g: g.check(_join(groups=[
        {"group": "232.1.2.3", "rp": "45.33.32.10", "joined": [
            {"source": "45.33.32.10", "wildcard": True}],
         "pruned": []}]), now=1010))
    add("wildcard_no_rp", lambda g: g.check(_join(groups=[
        {"group": "239.1.1.1", "joined": [
            {"source": "45.33.32.10", "wildcard": True}],
         "pruned": []}]), now=1010))
    add("bogon_source", lambda g: g.check(_join(groups=[
        {"group": "232.1.2.3", "joined": [
            {"source": "127.0.0.1"}], "pruned": []}]), now=1010))
    add("infinite_hold", lambda g: g.check(
        _join(holdtime=0xFFFF), now=1010))
    add("prune_no_state", lambda g: g.check(_join(groups=[
        {"group": "232.1.2.3", "joined": [], "pruned": [
            {"source": "45.33.32.99"}]}]), now=1010))
    add("register_not_dr", lambda g: g.check(
        {"type": "register", "interface": "core-1",
         "peer": "45.33.32.253", "rp": "45.33.32.10",
         "group": "232.1.2.3", "source": "45.33.32.99",
         "inner_src": "45.33.32.99", "inner_dst": "232.1.2.3",
         "encapsulated_bytes": 100}, now=1010))
    add("register_inner_mismatch", lambda g: g.check(
        {"type": "register", "interface": "core-1",
         "peer": "45.33.32.254", "rp": "45.33.32.10",
         "group": "232.1.2.3", "source": "45.33.32.99",
         "inner_src": "45.33.32.99", "inner_dst": "239.9.9.9",
         "encapsulated_bytes": 100}, now=1010))
    add("register_oversize", lambda g: g.check(
        {"type": "register", "interface": "core-1",
         "peer": "45.33.32.254", "rp": "45.33.32.10",
         "group": "232.1.2.3", "source": "45.33.32.99",
         "inner_src": "45.33.32.99", "inner_dst": "232.1.2.3",
         "encapsulated_bytes": 99999}, now=1010))
    add("spoofed_register_stop", lambda g: g.check(
        {"type": "register_stop", "interface": "core-1",
         "peer": "45.33.32.254", "group": "232.1.2.3",
         "source": "45.33.32.99"}, now=1010))
    add("assert_off_lan", lambda g: g.check(
        {"type": "assert", "interface": "core-2",
         "peer": "45.33.32.254", "group": "232.1.2.3",
         "source": "45.33.32.99", "metric_pref": 1,
         "metric": 10}, now=1010))
    add("bootstrap_impersonation", lambda g: g.check(
        {"type": "bootstrap", "interface": "core-1",
         "peer": "45.33.32.254", "bsr": "45.33.32.254",
         "bsr_priority": 255, "hash_masklen": 30,
         "rps": [{"rp": "45.33.32.254"}]}, now=1010))
    add("candidate_rp_impersonation", lambda g: g.check(
        {"type": "candidate_rp", "interface": "core-1",
         "peer": "45.33.32.254", "rp": "45.33.32.254",
         "holdtime": 150, "priority": 1,
         "group_ranges": [{"group": "239.1.1.1"}]}, now=1010))
    add("goodbye_unknown", lambda g: (
        g.neighbors.clear(),
        g.check({"type": "hello", "interface": "core-1",
                 "peer": "45.33.32.254", "holdtime": 0},
                now=1010))[1])
    add("unknown_hello_option", lambda g: g.check(
        {"type": "hello", "interface": "core-1",
         "peer": "45.33.32.254", "holdtime": 105, "genid": 7,
         "option_types": [99]}, now=1010))
    add("credential_material", lambda g: g.check(
        _join(password="x"), now=1010))
    add("no_hello_first", lambda g: (
        g.neighbors.clear(), g.check(_join(), now=1010))[1])
    add("switch_not_strict", lambda g: PimGuard(
        {"enabled": 1}).check(_join(), now=1010))

    leaked = []
    for name, fn in attacks:
        ok, _f = fn(_seeded())
        if ok:
            leaked.append(name)
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked}


def selftest():
    n = 0

    def ok(cond, label):
        nonlocal n
        assert cond, label
        n += 1

    g = _seeded()
    ok(g.check(_join(), now=1010)[0], "ssm join")
    ok(("232.1.2.3", "45.33.32.99", "45.33.32.254") in g.joins,
       "join state")
    prune = _join(groups=[{"group": "232.1.2.3", "joined": [],
                           "pruned": [{"source": "45.33.32.99"}]}])
    ok(g.check(prune, now=1020)[0], "prune existing")
    wild = _join(groups=[{"group": "239.1.1.1", "rp": "45.33.32.10",
                          "joined": [{"source": "45.33.32.10",
                                      "wildcard": True}],
                          "pruned": []}])
    ok(g.check(wild, now=1030)[0], "asm wildcard pinned rp")
    reg = {"type": "register", "interface": "core-1",
           "peer": "45.33.32.254", "rp": "45.33.32.10",
           "group": "232.1.2.3", "source": "45.33.32.99",
           "inner_src": "45.33.32.99", "inner_dst": "232.1.2.3",
           "inner_ttl": 64, "encapsulated_bytes": 500}
    ok(g.check(reg, now=1040)[0], "register from dr")
    # register-stop from the RP itself (RP as neighbour in this cfg)
    g2 = PimGuard({"allowed_peers": {"45.33.32.254", "45.33.32.10"}})
    ok(g2.check({"type": "hello", "interface": "core-1",
                 "peer": "45.33.32.254", "holdtime": 105,
                 "genid": 7}, now=1000)[0], "g2 hello dr")
    ok(g2.check({"type": "hello", "interface": "core-1",
                 "peer": "45.33.32.10", "holdtime": 105,
                 "genid": 3}, now=1000)[0], "g2 hello rp")
    ok(g2.check(reg, now=1010)[0], "g2 register")
    ok(g2.check({"type": "register_stop", "interface": "core-1",
                 "peer": "45.33.32.10", "group": "232.1.2.3",
                 "source": "45.33.32.99"}, now=1020)[0],
       "register stop from rp")
    ok(g.check({"type": "assert", "interface": "core-1",
                "peer": "45.33.32.254", "group": "232.1.2.3",
                "source": "45.33.32.99", "metric_pref": 1,
                "metric": 10}, now=1050)[0], "assert lan")
    g3 = PimGuard({"allowed_peers": {"45.33.32.10"}})
    ok(g3.check({"type": "hello", "interface": "core-1",
                 "peer": "45.33.32.10", "holdtime": 105,
                 "genid": 3}, now=1000)[0], "g3 hello bsr")
    ok(g3.check({"type": "bootstrap", "interface": "core-1",
                 "peer": "45.33.32.10", "bsr": "45.33.32.10",
                 "bsr_priority": 100, "hash_masklen": 30,
                 "rps": [{"rp": "45.33.32.10",
                          "group_ranges": [{"group": "239.1.1.1"}]}]},
                now=1010)[0], "bootstrap pinned")
    ok(g3.check({"type": "candidate_rp", "interface": "core-1",
                 "peer": "45.33.32.10", "rp": "45.33.32.10",
                 "holdtime": 150, "priority": 192,
                 "group_ranges": [{"group": "239.1.1.1"}]},
                now=1020)[0], "candidate rp pinned")
    # neighbour restart (genid change) drops its join state
    g.check(_join(), now=1060)
    ok(g.check({"type": "hello", "interface": "core-1",
                "peer": "45.33.32.254", "holdtime": 105,
                "genid": 12345}, now=1070)[0], "hello restart")
    ok(not any(j[2] == "45.33.32.254" for j in g.joins),
       "restart drops joins")
    # config thresholds are not hard-coded: shrink group cap
    g4 = _seeded({"max_groups_per_msg": 1})
    two = _join(groups=[
        {"group": "232.1.2.3", "joined": [{"source": "45.33.32.99"}],
         "pruned": []},
        {"group": "232.1.2.4", "joined": [{"source": "45.33.32.99"}],
         "pruned": []}])
    ok(not g4.check(two, now=1010)[0], "config cap bites")
    # raw wire round-trips + checksum
    hello = parse_message(make_hello())
    ok(hello and hello["type"] == "hello" and
       [o[0] for o in hello["options"]] == [1, 19, 20], "hello wire")
    jp = parse_message(make_join_prune(
        "45.33.32.1", 210,
        [("232.1.2.3", [{"source": "45.33.32.99"}], [])]))
    ok(jp and jp["upstream"] == "45.33.32.1" and
       jp["groups"][0]["joined"][0]["source"] == "45.33.32.99",
       "join wire")
    bad = bytearray(make_hello())
    bad[-1] ^= 0xFF
    ok(parse_message(bytes(bad)) is None, "checksum tamper refused")
    reg_raw = make_message("register",
                           struct.pack("!I", 0x40000000) + b"\x45" * 40)
    ok(parse_message(reg_raw)["null_register"], "register wire")
    ev = evolve()
    ok(ev["sealed"] and ev["leaked"] == [], "evolve sealed %s" % ev)
    ok(ev["attacks"] >= 20, "evolve breadth")
    return n


if __name__ == "__main__":
    total = selftest()
    print("pim_code selftest %d/%d exit 0 evolve=%s" %
          (total, total, evolve()))
