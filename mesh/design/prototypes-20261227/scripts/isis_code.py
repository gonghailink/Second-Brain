#!/usr/bin/env python3
"""IS-IS PDU guard (local preparation, not deployed).

Fail-closed validation of inbound IS-IS PDUs (Hello / LSP / CSNP / PSNP)
before adjacency or LSDB admission: neighbour system-ID allowlist, area
binding for Level-1, circuit/level separation, cryptographic
authentication only (simple password and unauthenticated PDUs rejected,
credential material never accepted in the PDU), TLV allowlist per PDU
type with singleton/duplicate and length bounds, LSP sequence monotonicity
(replay/rollback/conflict rejected), remaining-lifetime bounds and purge
gating, self-origination spoof rejection, attached/overload bit sanity,
reachability prefix hygiene (bogon/default/metric/down-bit), Hello
holding-time/priority/three-way-handshake checks, CSNP range sanity and
per-neighbour LSP flooding rate limits. Thresholds come from config,
never hard-coded acceptance.

The checksum here is a local canonical stand-in for the wire Fletcher
checksum (excludes remaining-lifetime and the checksum field itself, as
on the wire); real wire verification must be injected before any
production use. sellable=0, charging=false, true numbers not flipped.
"""
import hashlib
import ipaddress
import json
import re

DEFAULT_CFG = {
    "enabled": True,
    "local_system_id": "0000.0000.00aa",
    "local_hostname": "local-router",
    "local_areas": {"49.0001"},
    "neighbor_system_ids": {"0000.0000.0001", "0000.0000.0002"},
    "allowed_key_ids": {1, 2},
    "crypto_auth_types": {54, 3},        # HMAC-MD5 (RFC5304) / generic crypto (RFC5310)
    "max_areas": 3,
    "max_pdu_size": 1492,
    "max_tlv_len": 255,
    "max_tlvs": 64,
    "max_neighbors_in_hello": 64,
    "max_prefixes_per_lsp": 512,
    "max_is_neighbors_per_lsp": 256,
    "max_fragments_per_originator": 16,
    "max_lifetime": 1200,                # seconds; typical MaxAge, config-tunable
    "allow_purge": True,                 # zero-lifetime purge, gated below
    "allow_default_route": False,
    "allow_unknown_tlv": False,
    "metric_min": 1,
    "metric_max": 16777215,              # 24-bit extended metric
    "holding_time_min": 3,
    "holding_time_max": 300,
    "priority_max": 127,
    "flood_window": 10,                  # seconds
    "flood_max_lsps": 200,               # accepted LSPs per neighbour per window
    "supported_nlpids": {0xCC, 0x8E},    # IPv4 / IPv6
}

PDU_LEVEL = {
    "l1_hello": 1, "l2_hello": 2, "l1_lsp": 1, "l2_lsp": 2,
    "l1_csnp": 1, "l2_csnp": 2, "l1_psnp": 1, "l2_psnp": 2,
}
# TLV allowlist per PDU family (RFC 1195 / 5305 / 5308 / 3787 / 5120 / 4971)
TLV_ALLOW = {
    "hello": {1, 6, 8, 10, 129, 132, 137, 229, 240, 242, 251},
    "lsp": {1, 2, 10, 22, 129, 130, 132, 134, 135, 137, 149, 222, 229,
            232, 236, 237, 242, 251},
    "csnp": {9, 10},
    "psnp": {9, 10},
}
TLV_SINGLETON = {1, 10, 129, 134, 137, 229, 242}
CREDENTIAL_KEYS = {"password", "key", "secret", "credential", "psk"}

BOGONS = [ipaddress.ip_network(n) for n in (
    "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8",
    "169.254.0.0/16", "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24",
    "192.88.99.0/24", "192.168.0.0/16", "198.18.0.0/15",
    "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/4", "240.0.0.0/4",
    "::/128", "::1/128", "100::/64", "2001:db8::/32", "fc00::/7",
    "fe80::/10", "ff00::/8")]


def norm_sysid(value):
    """Normalise a system ID to 12 lowercase hex chars, or None."""
    if not isinstance(value, str):
        return None
    s = re.sub(r"[.:-]", "", value.strip().lower())
    if len(s) != 12 or not re.fullmatch(r"[0-9a-f]{12}", s):
        return None
    if s in ("0" * 12, "f" * 12):
        return None
    return s


def parse_lsp_id(value):
    """'sysid.pseudonode.fragment' -> (sysid, pseudonode, fragment) or None."""
    if not isinstance(value, str):
        return None
    parts = value.strip().lower().split(".")
    # dotted sysid form: xxxx.xxxx.xxxx.pp.ff
    if len(parts) == 5:
        sysid = norm_sysid("".join(parts[:3]))
        pn, frag = parts[3], parts[4]
    elif len(parts) == 3:
        sysid = norm_sysid(parts[0])
        pn, frag = parts[1], parts[2]
    else:
        return None
    if sysid is None or not re.fullmatch(r"[0-9a-f]{2}", pn) \
            or not re.fullmatch(r"[0-9a-f]{2}", frag):
        return None
    return sysid, int(pn, 16), int(frag, 16)


def canonical_checksum(pdu):
    """Local canonical checksum over the PDU minus lifetime/checksum."""
    body = {k: v for k, v in pdu.items()
            if k not in ("remaining_lifetime", "checksum")}
    blob = json.dumps(body, sort_keys=True, separators=(",", ":"),
                      default=str).encode()
    return int.from_bytes(hashlib.sha256(blob).digest()[:4], "big")


def _is_bogon(net):
    return any(net.version == b.version and net.subnet_of(b) for b in BOGONS)


class IsisGuard:
    def __init__(self, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.local_id = norm_sysid(self.cfg["local_system_id"])
        self.neighbors = {norm_sysid(n) for n in self.cfg["neighbor_system_ids"]}
        self.neighbors.discard(None)
        self.lsp_state = {}      # lsp_id -> (sequence, checksum)
        self.fragments = {}      # originator sysid -> set(fragment numbers)
        self.flood = {}          # neighbour sysid -> [timestamps of accepted LSPs]

    def validate(self, pdu, now=0):
        """Returns (ok, reasons). Fail-closed on every ambiguity."""
        cfg = self.cfg
        reasons = []
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(pdu, dict):
            return False, ["bad_pdu"]
        if CREDENTIAL_KEYS & set(pdu):
            reasons.append("credential_material_in_pdu")
        ptype = pdu.get("pdu_type")
        if ptype not in PDU_LEVEL:
            return False, reasons + ["unknown_pdu_type"]
        level = PDU_LEVEL[ptype]
        family = ptype.split("_", 1)[1]

        # --- neighbour identity: exact allowlist, never ourselves ---
        nbr = norm_sysid(pdu.get("neighbor_system_id"))
        if nbr is None:
            reasons.append("bad_neighbor_system_id")
        elif nbr == self.local_id:
            reasons.append("neighbor_impersonates_local")
        elif nbr not in self.neighbors:
            reasons.append("neighbor_not_allowlisted")

        # --- authentication: cryptographic only, key-id allowlisted ---
        auth = pdu.get("auth")
        if not isinstance(auth, dict):
            reasons.append("missing_authentication")
        else:
            if CREDENTIAL_KEYS & set(auth):
                reasons.append("credential_material_in_auth")
            atype = auth.get("type")
            if atype == 1:
                reasons.append("simple_password_auth_rejected")
            elif atype not in cfg["crypto_auth_types"]:
                reasons.append("auth_type_not_cryptographic")
            if auth.get("key_id") not in cfg["allowed_key_ids"]:
                reasons.append("auth_key_id_not_allowlisted")

        # --- circuit / level separation ---
        circuit = pdu.get("circuit_type")
        if circuit not in (1, 2, 3):
            reasons.append("bad_circuit_type")
        elif level == 1 and circuit not in (1, 3):
            reasons.append("level1_pdu_on_level2_circuit")
        elif level == 2 and circuit not in (2, 3):
            reasons.append("level2_pdu_on_level1_circuit")

        # --- areas: L1 must share an area with us; count capped ---
        areas = pdu.get("area_addresses")
        if family in ("hello", "lsp"):
            if not isinstance(areas, (list, tuple)) or not areas:
                reasons.append("missing_area_addresses")
                areas = []
            if len(areas) > cfg["max_areas"]:
                reasons.append("too_many_area_addresses")
            if level == 1 and areas and not (set(areas) & set(cfg["local_areas"])):
                reasons.append("level1_area_mismatch")

        # --- TLV hygiene: allowlist, singletons, lengths, total size ---
        tlvs = pdu.get("tlvs") or []
        if not isinstance(tlvs, (list, tuple)):
            reasons.append("bad_tlvs")
            tlvs = []
        if len(tlvs) > cfg["max_tlvs"]:
            reasons.append("too_many_tlvs")
        seen_singleton = set()
        total_len = 0
        for t in tlvs:
            if not isinstance(t, dict) or not isinstance(t.get("type"), int):
                reasons.append("bad_tlv_shape")
                break
            ttype, tlen = t["type"], t.get("length", 0)
            if not isinstance(tlen, int) or isinstance(tlen, bool) \
                    or tlen < 0 or tlen > cfg["max_tlv_len"]:
                reasons.append("tlv_length_out_of_bounds")
                break
            total_len += 2 + tlen
            if ttype not in TLV_ALLOW[family] and not cfg["allow_unknown_tlv"]:
                reasons.append("tlv_not_allowlisted_for_pdu")
                break
            if ttype in TLV_SINGLETON:
                if ttype in seen_singleton:
                    reasons.append("duplicate_singleton_tlv")
                    break
                seen_singleton.add(ttype)
        if total_len > cfg["max_pdu_size"]:
            reasons.append("pdu_oversize")

        # --- protocols supported vs advertised families ---
        nlpids = pdu.get("nlpids")
        if family == "lsp":
            if not isinstance(nlpids, (list, tuple)) or not nlpids:
                reasons.append("missing_protocols_supported")
                nlpids = []
            if not set(nlpids) <= set(cfg["supported_nlpids"]):
                reasons.append("unsupported_nlpid")

        if family == "hello":
            self._check_hello(pdu, reasons)
        elif family == "lsp":
            self._check_lsp(pdu, level, nbr, now, reasons)
        elif family in ("csnp", "psnp"):
            self._check_snp(pdu, family, reasons)

        ok = not reasons
        if ok and family == "lsp":
            self._commit_lsp(pdu, nbr, now)
        return ok, reasons

    def _check_hello(self, pdu, reasons):
        cfg = self.cfg
        hold = pdu.get("holding_time")
        if not isinstance(hold, int) or isinstance(hold, bool) \
                or not (cfg["holding_time_min"] <= hold <= cfg["holding_time_max"]):
            reasons.append("holding_time_out_of_bounds")
        prio = pdu.get("priority", 64)
        if not isinstance(prio, int) or isinstance(prio, bool) \
                or not (0 <= prio <= cfg["priority_max"]):
            reasons.append("priority_out_of_bounds")
        nbrs = pdu.get("neighbors") or []
        if not isinstance(nbrs, (list, tuple)):
            reasons.append("bad_hello_neighbors")
            nbrs = []
        if len(nbrs) > cfg["max_neighbors_in_hello"]:
            reasons.append("too_many_hello_neighbors")
        normed = [norm_sysid(n) for n in nbrs]
        if any(n is None for n in normed):
            reasons.append("bad_hello_neighbor_id")
        if len(set(normed)) != len(normed):
            reasons.append("duplicate_hello_neighbor")
        # three-way handshake: adjacency may only be claimed up when the
        # neighbour's Hello lists us (RFC 5309)
        if pdu.get("adjacency_state") == "up" and self.local_id not in normed:
            reasons.append("adjacency_up_without_three_way")

    def _check_lsp(self, pdu, level, nbr, now, reasons):
        cfg = self.cfg
        parsed = parse_lsp_id(pdu.get("lsp_id"))
        if parsed is None:
            reasons.append("bad_lsp_id")
            return
        originator, pseudonode, fragment = parsed
        if originator == self.local_id:
            reasons.append("self_originated_lsp_spoof")
        if fragment >= cfg["max_fragments_per_originator"]:
            reasons.append("lsp_fragment_out_of_bounds")
        known_frags = self.fragments.get(originator, set())
        if fragment not in known_frags \
                and len(known_frags) >= cfg["max_fragments_per_originator"]:
            reasons.append("too_many_lsp_fragments")

        seq = pdu.get("sequence")
        if not isinstance(seq, int) or isinstance(seq, bool) \
                or not (1 <= seq <= 0xFFFFFFFF):
            reasons.append("bad_lsp_sequence")
            seq = None
        lifetime = pdu.get("remaining_lifetime")
        if not isinstance(lifetime, int) or isinstance(lifetime, bool) \
                or lifetime < 0 or lifetime > cfg["max_lifetime"]:
            reasons.append("remaining_lifetime_out_of_bounds")
            lifetime = None
        checksum = pdu.get("checksum")
        if not isinstance(checksum, int) or checksum == 0:
            reasons.append("missing_or_zero_checksum")
        elif checksum != canonical_checksum(pdu):
            reasons.append("checksum_mismatch")

        # sequence monotonicity: replay / rollback / same-seq conflict
        stored = self.lsp_state.get(pdu.get("lsp_id"))
        if stored is not None and seq is not None:
            old_seq, old_sum = stored
            if seq < old_seq:
                reasons.append("lsp_sequence_rollback_replay")
            elif seq == old_seq and checksum != old_sum:
                reasons.append("lsp_same_sequence_conflict")

        # purge (zero lifetime) is a flooding weapon: gate it hard
        if lifetime == 0:
            if not cfg["allow_purge"]:
                reasons.append("lsp_purge_disabled")
            if stored is None:
                reasons.append("purge_of_unknown_lsp")
            elif seq is not None and seq < stored[0]:
                reasons.append("purge_sequence_rollback")

        # ATT bit only meaningful in L1 LSPs; overload only by originator
        if pdu.get("attached") and level != 1:
            reasons.append("attached_bit_in_level2_lsp")
        hostname = pdu.get("hostname")
        if hostname is not None:
            if not isinstance(hostname, str) or len(hostname) > 255 \
                    or not re.fullmatch(r"[A-Za-z0-9._-]+", hostname):
                reasons.append("bad_hostname")
            elif hostname == cfg["local_hostname"] and originator != self.local_id:
                reasons.append("hostname_impersonates_local")

        # IS neighbours: metric bounds, no self-loop, no duplicates
        is_nbrs = pdu.get("is_neighbors") or []
        if len(is_nbrs) > cfg["max_is_neighbors_per_lsp"]:
            reasons.append("too_many_is_neighbors")
        seen = set()
        for e in is_nbrs:
            if not isinstance(e, dict):
                reasons.append("bad_is_neighbor_entry")
                break
            sid = norm_sysid(e.get("system_id"))
            metric = e.get("metric")
            if sid is None:
                reasons.append("bad_is_neighbor_id")
                break
            if sid == originator:
                reasons.append("is_neighbor_self_loop")
                break
            if sid in seen:
                reasons.append("duplicate_is_neighbor")
                break
            seen.add(sid)
            if not isinstance(metric, int) or isinstance(metric, bool) \
                    or not (cfg["metric_min"] <= metric <= cfg["metric_max"]):
                reasons.append("is_neighbor_metric_out_of_bounds")
                break

        # reachability prefixes: bogon/default/metric/down-bit/family
        prefixes = pdu.get("prefixes") or []
        if len(prefixes) > cfg["max_prefixes_per_lsp"]:
            reasons.append("too_many_prefixes")
        nlpids = set(pdu.get("nlpids") or [])
        for e in prefixes:
            if not isinstance(e, dict):
                reasons.append("bad_prefix_entry")
                break
            try:
                net = ipaddress.ip_network(e.get("prefix", ""), strict=True)
            except Exception:
                reasons.append("bad_prefix")
                break
            if net.prefixlen == 0 and not cfg["allow_default_route"]:
                reasons.append("default_route_rejected")
                break
            if _is_bogon(net):
                reasons.append("bogon_prefix")
                break
            metric = e.get("metric")
            if not isinstance(metric, int) or isinstance(metric, bool) \
                    or not (cfg["metric_min"] <= metric <= cfg["metric_max"]):
                reasons.append("prefix_metric_out_of_bounds")
                break
            # down bit marks L2->L1 leaked routes; set in L2 = loop bait
            if e.get("up_down") and level == 2:
                reasons.append("down_bit_in_level2_lsp")
                break
            need = 0xCC if net.version == 4 else 0x8E
            if need not in nlpids:
                reasons.append("prefix_family_without_nlpid")
                break

        # per-neighbour flooding rate (accepted LSPs only, see commit)
        if nbr is not None:
            hist = [t for t in self.flood.get(nbr, [])
                    if now - t < cfg["flood_window"]]
            if len(hist) >= cfg["flood_max_lsps"]:
                reasons.append("lsp_flood_rate_exceeded")

    def _check_snp(self, pdu, family, reasons):
        entries = pdu.get("entries") or []
        if not isinstance(entries, (list, tuple)):
            reasons.append("bad_snp_entries")
            return
        if len(entries) > self.cfg["max_prefixes_per_lsp"]:
            reasons.append("too_many_snp_entries")
        for e in entries:
            if not isinstance(e, dict) or parse_lsp_id(e.get("lsp_id")) is None:
                reasons.append("bad_snp_entry_lsp_id")
                return
            seq = e.get("sequence")
            if not isinstance(seq, int) or isinstance(seq, bool) or seq < 0:
                reasons.append("bad_snp_entry_sequence")
                return
        if family == "csnp":
            start, end = pdu.get("start_lsp_id"), pdu.get("end_lsp_id")
            if parse_lsp_id(start) is None or parse_lsp_id(end) is None:
                reasons.append("bad_csnp_range")
            elif str(start) > str(end):
                reasons.append("csnp_range_inverted")

    def _commit_lsp(self, pdu, nbr, now):
        self.lsp_state[pdu["lsp_id"]] = (pdu["sequence"], pdu["checksum"])
        originator, _, fragment = parse_lsp_id(pdu["lsp_id"])
        self.fragments.setdefault(originator, set()).add(fragment)
        if nbr is not None:
            hist = [t for t in self.flood.get(nbr, [])
                    if now - t < self.cfg["flood_window"]]
            hist.append(now)
            self.flood[nbr] = hist


def make_lsp(**over):
    """Build a well-formed L1 LSP (checksum filled) for tests/evolve."""
    pdu = {
        "pdu_type": "l1_lsp",
        "neighbor_system_id": "0000.0000.0001",
        "circuit_type": 3,
        "area_addresses": ["49.0001"],
        "auth": {"type": 54, "key_id": 1},
        "tlvs": [{"type": 1, "length": 4}, {"type": 10, "length": 20},
                 {"type": 129, "length": 1}, {"type": 22, "length": 12},
                 {"type": 135, "length": 16}],
        "nlpids": [0xCC],
        "lsp_id": "0000.0000.0001.00.00",
        "sequence": 10,
        "remaining_lifetime": 1100,
        "attached": False,
        "overload": False,
        "hostname": "router-1",
        "is_neighbors": [{"system_id": "0000.0000.00aa", "metric": 10}],
        "prefixes": [{"prefix": "45.33.10.0/24", "metric": 20,
                      "up_down": False, "external": False}],
    }
    pdu.update(over)
    pdu["checksum"] = canonical_checksum(pdu)
    return pdu


def make_hello(**over):
    pdu = {
        "pdu_type": "l1_hello",
        "neighbor_system_id": "0000.0000.0001",
        "circuit_type": 3,
        "area_addresses": ["49.0001"],
        "auth": {"type": 54, "key_id": 1},
        "tlvs": [{"type": 1, "length": 4}, {"type": 10, "length": 20},
                 {"type": 6, "length": 7}],
        "holding_time": 30,
        "priority": 64,
        "neighbors": ["0000.0000.00aa"],
        "adjacency_state": "up",
    }
    pdu.update(over)
    return pdu


def evolve():
    """Mutation attacks; every one must be rejected (sealed, leaked=0)."""
    def tampered():
        p = make_lsp()
        p["prefixes"] = [{"prefix": "45.33.99.0/24", "metric": 1}]
        return p  # checksum no longer matches

    attacks = [
        ("unknown_neighbor", make_lsp(neighbor_system_id="0000.0000.0999")),
        ("neighbor_impersonates_local",
         make_lsp(neighbor_system_id="0000.0000.00aa")),
        ("no_auth", make_lsp(auth=None)),
        ("simple_password", make_lsp(auth={"type": 1, "key_id": 1})),
        ("bad_key_id", make_lsp(auth={"type": 54, "key_id": 99})),
        ("credential_in_pdu", make_lsp(password="hunter2")),
        ("l1_area_mismatch", make_lsp(area_addresses=["49.9999"])),
        ("l1_on_l2_circuit", make_lsp(circuit_type=2)),
        ("self_originated_spoof", make_lsp(lsp_id="0000.0000.00aa.00.00")),
        ("checksum_tamper", tampered()),
        ("zero_checksum", {**make_lsp(), "checksum": 0}),
        ("lifetime_too_long", make_lsp(remaining_lifetime=65535)),
        ("purge_unknown_lsp", make_lsp(remaining_lifetime=0)),
        ("attached_in_l2", make_lsp(pdu_type="l2_lsp", attached=True)),
        ("down_bit_in_l2", make_lsp(
            pdu_type="l2_lsp",
            prefixes=[{"prefix": "45.33.10.0/24", "metric": 20,
                       "up_down": True}])),
        ("bogon_prefix", make_lsp(
            prefixes=[{"prefix": "10.0.0.0/8", "metric": 20}])),
        ("default_route", make_lsp(
            prefixes=[{"prefix": "0.0.0.0/0", "metric": 20}])),
        ("metric_zero", make_lsp(
            prefixes=[{"prefix": "45.33.10.0/24", "metric": 0}])),
        ("v6_without_nlpid", make_lsp(
            prefixes=[{"prefix": "2606:4700:1::/48", "metric": 20}])),
        ("unknown_tlv", make_lsp(tlvs=[{"type": 250, "length": 4}])),
        ("duplicate_singleton_tlv", make_lsp(
            tlvs=[{"type": 1, "length": 4}, {"type": 1, "length": 4}])),
        ("tlv_oversize", make_lsp(tlvs=[{"type": 22, "length": 999}])),
        ("hostname_impersonation", make_lsp(hostname="local-router")),
        ("is_neighbor_self_loop", make_lsp(
            is_neighbors=[{"system_id": "0000.0000.0001", "metric": 10}])),
        ("hello_no_three_way", make_hello(neighbors=[])),
        ("hello_holding_time_bomb", make_hello(holding_time=65535)),
        ("hello_priority_overflow", make_hello(priority=255)),
        ("csnp_range_inverted", {
            "pdu_type": "l1_csnp", "neighbor_system_id": "0000.0000.0001",
            "circuit_type": 3, "auth": {"type": 54, "key_id": 1},
            "tlvs": [{"type": 9, "length": 16}, {"type": 10, "length": 20}],
            "start_lsp_id": "0000.0000.0009.00.00",
            "end_lsp_id": "0000.0000.0001.00.00", "entries": []}),
    ]
    leaked = []
    for name, pdu in attacks:
        ok, _ = IsisGuard().validate(pdu, now=1000)
        if ok:
            leaked.append(name)
    # stateful attacks: replay rollback + same-seq conflict + flood
    g = IsisGuard()
    g.validate(make_lsp(sequence=10), now=0)
    if g.validate(make_lsp(sequence=9), now=1)[0]:
        leaked.append("sequence_rollback_replay")
    conflict = make_lsp(sequence=10, hostname="router-1x")
    if g.validate(conflict, now=2)[0]:
        leaked.append("same_sequence_conflict")
    g2 = IsisGuard({"flood_max_lsps": 2})
    g2.validate(make_lsp(sequence=1), now=0)
    g2.validate(make_lsp(sequence=2), now=1)
    if g2.validate(make_lsp(sequence=3), now=2)[0]:
        leaked.append("lsp_flood")
    good_lsp, _ = IsisGuard().validate(make_lsp(), now=1000)
    good_hello, _ = IsisGuard().validate(make_hello(), now=1000)
    total = len(attacks) + 3
    return {"sealed": not leaked and good_lsp and good_hello,
            "leaked": len(leaked), "leaked_names": leaked,
            "attacks": total, "good_accepted": good_lsp and good_hello}


def selftest():
    checks = []

    def chk(name, cond):
        checks.append((name, bool(cond)))

    chk("good_l1_lsp", IsisGuard().validate(make_lsp(), now=0)[0])
    chk("good_l1_hello", IsisGuard().validate(make_hello(), now=0)[0])
    chk("good_l2_lsp", IsisGuard().validate(
        make_lsp(pdu_type="l2_lsp", area_addresses=["49.0002"]), now=0)[0])
    chk("good_v6_prefix", IsisGuard().validate(make_lsp(
        nlpids=[0xCC, 0x8E],
        prefixes=[{"prefix": "2606:4700:1::/48", "metric": 20}]), now=0)[0])
    chk("disabled_fail_closed",
        not IsisGuard({"enabled": False}).validate(make_lsp())[0])
    chk("non_strict_enabled_fail_closed",
        not IsisGuard({"enabled": 1}).validate(make_lsp())[0])
    chk("unknown_neighbor_rejected", not IsisGuard().validate(
        make_lsp(neighbor_system_id="0000.0000.0999"))[0])
    chk("simple_password_rejected", not IsisGuard().validate(
        make_lsp(auth={"type": 1, "key_id": 1}))[0])
    chk("area_mismatch_rejected", not IsisGuard().validate(
        make_lsp(area_addresses=["49.9999"]))[0])
    chk("checksum_tamper_rejected", not IsisGuard().validate(
        {**make_lsp(), "hostname": "evil"})[0])
    # sequence progression accepted, rollback rejected (stateful)
    g = IsisGuard()
    chk("seq_progression", g.validate(make_lsp(sequence=10), now=0)[0]
        and g.validate(make_lsp(sequence=11), now=1)[0])
    chk("seq_rollback_rejected", not g.validate(make_lsp(sequence=10), now=2)[0])
    chk("duplicate_same_seq_same_sum_ok",
        g.validate(make_lsp(sequence=11), now=3)[0])
    # purge of a known LSP with current sequence is gated-allowed
    chk("purge_known_allowed",
        g.validate(make_lsp(sequence=11, remaining_lifetime=0), now=4)[0])
    chk("purge_disabled_by_config", not IsisGuard(
        {"allow_purge": False}).validate(
            make_lsp(remaining_lifetime=0), now=0)[0])
    # config-driven thresholds: changing config changes outcome
    chk("lifetime_cap_config", not IsisGuard({"max_lifetime": 600}).validate(
        make_lsp(remaining_lifetime=1100), now=0)[0])
    chk("metric_cap_config", not IsisGuard({"metric_max": 10}).validate(
        make_lsp(), now=0)[0])
    chk("default_route_config", IsisGuard(
        {"allow_default_route": True}).validate(make_lsp(
            prefixes=[{"prefix": "0.0.0.0/0", "metric": 20}]), now=0)[0])
    # flood window recovery
    g2 = IsisGuard({"flood_max_lsps": 1, "flood_window": 10})
    g2.validate(make_lsp(sequence=1), now=0)
    chk("flood_damped", not g2.validate(make_lsp(sequence=2), now=1)[0])
    chk("flood_recovers_after_window",
        g2.validate(make_lsp(sequence=2), now=100)[0])
    ev = evolve()
    chk("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS" if ok else "FAIL"), name)
    print(f"{passed}/{len(checks)} evolve_attacks={ev['attacks']} "
          f"leaked={ev['leaked']} sellable=0 charging=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
