#!/usr/bin/env python3
"""LDP protocol-plane guard (local preparation, not deployed).

Fail-closed validation of LDP (RFC 5036 / 7552) discovery, session
negotiation, label bindings and wire PDUs before anything may install
a label: exact peer allowlist (transport IP + LSR ID pinned together),
targeted-hello GTSM TTL=255, TCP auth required (key material never in
the message), downstream-unsolicited advertisement only unless config
opens on-demand, platform label space only, prefix-FEC discipline
(wildcard / bogon / default rejected), reserved-label discipline in
advertisements (implicit-null legal, explicit-null config-gated, the
rest rejected), ATM/Frame-Relay label TLVs rejected, session state
machine (no label mapping before Operational, fatal notification
tears down, hold-timer expiry), per-peer message/binding churn caps,
and strict PDU/TLV wire walking (lengths, trailing bytes, unknown
message/TLV types fail closed). Thresholds come from config, never
hard-coded acceptance. Distinct from mpls_code.py (label packet
plane); this file owns the LDP control protocol itself.
sellable=0, charging=false, true_number_flipped=false.
"""
import ipaddress
import struct

DEFAULT_CFG = {
    "enabled": True,
    # peer transport IP -> pinned LSR ID; empty = fail closed
    "peers": {"45.33.32.254": "45.33.32.254"},
    "require_auth": True,               # TCP MD5 / TCP-AO on session
    "require_gtsm_ttl255": True,        # targeted hello + session
    "allow_targeted_hello": True,
    "hello_hold_min": 5, "hello_hold_max": 45,
    "keepalive_hold_min": 10, "keepalive_hold_max": 180,
    "max_pdu_len_min": 256, "max_pdu_len_max": 4096,
    "allow_downstream_on_demand": False,
    "allow_per_interface_label_space": False,
    "allow_wildcard_fec": False,
    "allow_default_fec": False,
    "allow_explicit_null": False,
    "allow_unknown_tlv": False,
    "max_path_vector": 0,               # 0 = loop detection path-vector off
    "max_hop_count": 32,
    "max_addresses_per_msg": 64,
    "max_bindings_per_peer": 1000,
    "msg_window": 60, "msg_max_per_window": 600,
    "binding_window": 60, "binding_max_changes": 50,
    "prefix_len_v4": (8, 32), "prefix_len_v6": (12, 128),
}

# RFC 5036 message types
MSG = {
    "notification": 0x0001, "hello": 0x0100, "initialization": 0x0200,
    "keepalive": 0x0201, "address": 0x0300, "address_withdraw": 0x0301,
    "label_mapping": 0x0400, "label_request": 0x0401,
    "label_abort_request": 0x0404, "label_withdraw": 0x0402,
    "label_release": 0x0403,
}
MSG_BY_CODE = {v: k for k, v in MSG.items()}
# TLV types we recognise; anything else is unknown -> fail closed
TLV_KNOWN = {
    0x0100, 0x0400, 0x0401, 0x0402, 0x0403,  # FEC, common hello, IPv4/6 transport
    0x0500, 0x0501,                          # common session, ATM session params
    0x0502,                                  # frame-relay session params
    0x0101, 0x0102, 0x0103,                  # address list, hop count, path vector
    0x0200, 0x0201, 0x0202,                  # generic / ATM / FR label
    0x0300, 0x0301,                          # status, extended status
    0x0404, 0x0405,                          # config seq, dual-stack capability
}
LABEL_MAX = (1 << 20) - 1
RESERVED_OK_ADVERTISE = {3}        # implicit-null: legal in advertisements
RESERVED_EXPLICIT_NULL = {0, 2}

BOGONS = [ipaddress.ip_network(n) for n in (
    "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8",
    "169.254.0.0/16", "172.16.0.0/12", "192.168.0.0/16",
    "198.18.0.0/15", "224.0.0.0/4", "240.0.0.0/4",
    "::/128", "::1/128", "fc00::/7", "fe80::/10", "ff00::/8")]


def _is_bogon(net):
    return any(net.version == b.version and
               (net.subnet_of(b) or (b.subnet_of(net)
                                     and net.prefixlen <= b.prefixlen))
               for b in BOGONS)


def _global_addr(text):
    try:
        ip = ipaddress.ip_address(text)
    except (ValueError, TypeError):
        return None
    if ip.is_unspecified or ip.is_loopback or ip.is_multicast \
            or ip.is_link_local or ip.is_reserved or ip.is_private:
        return None
    return ip


class LdpGuard:
    """One guard instance; session state tracked per peer transport IP."""

    def __init__(self, cfg=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        self.state = {}            # peer -> nonexistent|opensent|openrecv|operational
        self.last_seen = {}        # peer -> last valid msg time
        self.hold_time = {}        # peer -> negotiated keepalive hold
        self.msg_times = {}        # peer -> [timestamps]
        self.binding_count = {}    # peer -> current bindings
        self.binding_changes = {}  # peer -> [timestamps]
        self.bindings = {}         # (peer, fec) -> label

    # -- helpers ------------------------------------------------------
    def _peer_ok(self, msg, reasons):
        cfg = self.cfg
        peer = msg.get("peer")
        if not cfg["peers"]:
            reasons.append("no_peer_allowlist_fail_closed")
            return None
        if peer not in cfg["peers"]:
            reasons.append("unknown_peer")
            return None
        if msg.get("lsr_id") != cfg["peers"][peer]:
            reasons.append("lsr_id_not_pinned_to_peer")
            return None
        if msg.get("label_space", 0) != 0 \
                and not cfg["allow_per_interface_label_space"]:
            reasons.append("per_interface_label_space_rejected")
        if "key_material" in msg or "password" in msg:
            reasons.append("credential_material_in_message")
        return peer

    def _rate(self, table, peer, now, window, cap, reason, reasons):
        times = [t for t in table.get(peer, []) if now - t < window]
        times.append(now)
        table[peer] = times
        if len(times) > cap:
            reasons.append(reason)

    # -- discovery ----------------------------------------------------
    def validate_hello(self, msg, now=0):
        """msg: dict(peer, lsr_id, targeted, ttl, dst, hold_time,
        transport_address, label_space?, tlvs=[codes])."""
        cfg = self.cfg
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(msg, dict):
            return False, ["bad_message"]
        reasons = []
        peer = self._peer_ok(msg, reasons)
        if msg.get("dst_port", 646) != 646:
            reasons.append("hello_wrong_port")
        if msg.get("targeted"):
            if not cfg["allow_targeted_hello"]:
                reasons.append("targeted_hello_disabled")
            if cfg["require_gtsm_ttl255"] and msg.get("ttl") != 255:
                reasons.append("targeted_hello_gtsm_ttl_not_255")
            if msg.get("dst") != peer:
                reasons.append("targeted_hello_dst_not_peer")
        else:
            if msg.get("dst") not in ("224.0.0.2", "ff02::2"):
                reasons.append("basic_hello_dst_not_all_routers")
            if msg.get("ttl") != 1:
                reasons.append("basic_hello_ttl_not_1")
        hold = msg.get("hold_time")
        if not isinstance(hold, int) or isinstance(hold, bool) \
                or not cfg["hello_hold_min"] <= hold <= cfg["hello_hold_max"]:
            reasons.append("hello_hold_time_out_of_bounds")
        ta = msg.get("transport_address")
        if ta is not None:
            if _global_addr(ta) is None:
                reasons.append("transport_address_not_global")
            elif ta != peer:
                # transport address must be the pinned peer, no redirect
                reasons.append("transport_address_redirect")
        for tlv in msg.get("tlvs", []):
            if tlv not in TLV_KNOWN and not cfg["allow_unknown_tlv"]:
                reasons.append("unknown_tlv_fail_closed")
                break
        return (not reasons), reasons

    # -- session + label messages -------------------------------------
    def validate_message(self, msg, now=0):
        """msg: dict(type, peer, lsr_id, ttl?, auth?, params..., fec?,
        label?, label_tlv?, addresses?, fatal?). Returns (ok, reasons).
        State advances only on a fully valid message."""
        cfg = self.cfg
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"]
        if not isinstance(msg, dict):
            return False, ["bad_message"]
        reasons = []
        peer = self._peer_ok(msg, reasons)
        mtype = msg.get("type")
        if mtype not in MSG or mtype == "hello":
            reasons.append("unknown_or_misplaced_message_type")
            return False, reasons
        if cfg["require_gtsm_ttl255"] and msg.get("ttl", 255) != 255:
            reasons.append("session_gtsm_ttl_not_255")
        if cfg["require_auth"] and msg.get("auth") not in ("tcp_md5", "tcp_ao"):
            reasons.append("session_auth_required")
        if peer is not None:
            self._rate(self.msg_times, peer, now, cfg["msg_window"],
                       cfg["msg_max_per_window"], "message_flood", reasons)
            # hold-timer expiry: silent peer loses the session
            if self.state.get(peer) == "operational" \
                    and peer in self.last_seen \
                    and now - self.last_seen[peer] > self.hold_time.get(peer, 0):
                self.state[peer] = "nonexistent"
                reasons.append("hold_timer_expired_session_down")
        state = self.state.get(peer, "nonexistent") if peer else "nonexistent"

        if mtype == "initialization":
            if state != "nonexistent":
                reasons.append("initialization_out_of_state")
            if msg.get("protocol_version", 1) != 1:
                reasons.append("protocol_version_not_1")
            hold = msg.get("keepalive_hold")
            if not isinstance(hold, int) or isinstance(hold, bool) \
                    or not cfg["keepalive_hold_min"] <= hold \
                    <= cfg["keepalive_hold_max"]:
                reasons.append("keepalive_hold_out_of_bounds")
            pdu = msg.get("max_pdu_len")
            if not isinstance(pdu, int) or isinstance(pdu, bool) \
                    or not cfg["max_pdu_len_min"] <= pdu \
                    <= cfg["max_pdu_len_max"]:
                reasons.append("max_pdu_len_out_of_bounds")
            if msg.get("label_advertisement") == "downstream_on_demand" \
                    and not cfg["allow_downstream_on_demand"]:
                reasons.append("downstream_on_demand_rejected")
            elif msg.get("label_advertisement",
                         "downstream_unsolicited") != "downstream_unsolicited" \
                    and not cfg["allow_downstream_on_demand"]:
                reasons.append("unknown_advertisement_mode")
            if msg.get("pvlim", 0) > cfg["max_path_vector"]:
                reasons.append("path_vector_limit_exceeded")
            if msg.get("atm_session_params") or msg.get("fr_session_params"):
                reasons.append("atm_fr_session_params_rejected")
        elif mtype == "keepalive":
            if state not in ("opensent", "openrecv", "operational"):
                reasons.append("keepalive_out_of_state")
        elif mtype == "notification":
            if msg.get("fatal"):
                pass  # handled below: tears the session down
            elif state != "operational":
                reasons.append("advisory_notification_out_of_state")
        else:  # address / label family: Operational only
            if state != "operational":
                reasons.append("label_or_address_before_operational")
            if mtype in ("address", "address_withdraw"):
                addrs = msg.get("addresses")
                if not isinstance(addrs, list) or not addrs \
                        or len(addrs) > cfg["max_addresses_per_msg"]:
                    reasons.append("bad_address_list")
                else:
                    for a in addrs:
                        if _global_addr(a) is None:
                            reasons.append("advertised_address_not_global")
                            break
            if mtype.startswith("label_"):
                self._check_fec_label(msg, reasons)

        if reasons:
            return False, reasons
        # advance state only on clean messages
        if peer is not None:
            self.last_seen[peer] = now
            if mtype == "initialization":
                self.state[peer] = "opensent"
                self.hold_time[peer] = msg["keepalive_hold"]
            elif mtype == "keepalive" and state in ("opensent", "openrecv"):
                self.state[peer] = "operational"
            elif mtype == "notification" and msg.get("fatal"):
                self.state[peer] = "nonexistent"
                self.bindings = {k: v for k, v in self.bindings.items()
                                 if k[0] != peer}
                self.binding_count[peer] = 0
            elif mtype == "label_mapping":
                key = (peer, msg["fec"])
                if key not in self.bindings:
                    if self.binding_count.get(peer, 0) \
                            >= cfg["max_bindings_per_peer"]:
                        return False, ["binding_capacity_exceeded"]
                    self.binding_count[peer] = \
                        self.binding_count.get(peer, 0) + 1
                self.bindings[key] = msg["label"]
                self._rate(self.binding_changes, peer, now,
                           cfg["binding_window"],
                           cfg["binding_max_changes"],
                           "binding_churn", reasons)
                if reasons:
                    return False, reasons
            elif mtype in ("label_withdraw", "label_release"):
                key = (peer, msg.get("fec"))
                if self.bindings.pop(key, None) is not None:
                    self.binding_count[peer] = max(
                        0, self.binding_count.get(peer, 0) - 1)
        return True, []

    def _check_fec_label(self, msg, reasons):
        cfg = self.cfg
        fec = msg.get("fec")
        if fec == "wildcard":
            if not cfg["allow_wildcard_fec"]:
                reasons.append("wildcard_fec_rejected")
        else:
            try:
                net = ipaddress.ip_network(fec, strict=True)
            except (ValueError, TypeError):
                reasons.append("bad_fec_prefix")
                net = None
            if net is not None:
                if net.prefixlen == 0:
                    if not cfg["allow_default_fec"]:
                        reasons.append("default_fec_rejected")
                elif _is_bogon(net):
                    reasons.append("bogon_fec_rejected")
                lo, hi = cfg["prefix_len_v4" if net.version == 4
                             else "prefix_len_v6"]
                if net.prefixlen and not lo <= net.prefixlen <= hi:
                    reasons.append("fec_prefix_len_out_of_bounds")
        hop = msg.get("hop_count")
        if hop is not None and (not isinstance(hop, int)
                                or isinstance(hop, bool)
                                or hop < 1 or hop > cfg["max_hop_count"]):
            reasons.append("hop_count_out_of_bounds")
        pv = msg.get("path_vector")
        if pv is not None and (not isinstance(pv, list)
                               or len(pv) > cfg["max_path_vector"]):
            reasons.append("path_vector_too_long")
        if msg.get("type") in ("label_mapping", "label_withdraw",
                               "label_release"):
            if msg.get("label_tlv", "generic") != "generic":
                reasons.append("atm_fr_label_tlv_rejected")
            label = msg.get("label")
            if not isinstance(label, int) or isinstance(label, bool) \
                    or label < 0 or label > LABEL_MAX:
                reasons.append("label_out_of_range")
            elif label in RESERVED_EXPLICIT_NULL \
                    and not cfg["allow_explicit_null"]:
                reasons.append("explicit_null_not_allowed")
            elif label < 16 and label not in RESERVED_OK_ADVERTISE \
                    and label not in RESERVED_EXPLICIT_NULL:
                reasons.append("reserved_label_advertised")

    # -- wire PDU -------------------------------------------------------
    def parse_pdu(self, data):
        """Strict RFC 5036 PDU walk. Returns (ok, reasons, messages).
        Header: version(2) pdu_length(2) lsr_id(4) label_space(2);
        then messages: type(2) length(2) id(4) params/TLVs."""
        cfg = self.cfg
        if cfg.get("enabled") is not True:
            return False, ["guard_disabled_fail_closed"], []
        if not isinstance(data, (bytes, bytearray)) or len(data) < 10:
            return False, ["pdu_too_short"], []
        version, pdu_len = struct.unpack(">HH", data[:4])
        reasons = []
        if version != 1:
            reasons.append("pdu_version_not_1")
        if pdu_len != len(data) - 4:
            reasons.append("pdu_length_mismatch")
        if pdu_len + 4 > cfg["max_pdu_len_max"]:
            reasons.append("pdu_too_large")
        lsr_id = ".".join(str(b) for b in data[4:8])
        label_space = struct.unpack(">H", data[8:10])[0]
        if label_space != 0 and not cfg["allow_per_interface_label_space"]:
            reasons.append("per_interface_label_space_rejected")
        if lsr_id not in cfg["peers"].values():
            reasons.append("pdu_lsr_id_not_pinned_peer")
        messages = []
        off = 10
        while off < len(data):
            if off + 8 > len(data):
                reasons.append("truncated_message_header")
                break
            mtype, mlen = struct.unpack(">HH", data[off:off + 4])
            # U-bit is the top bit of the type field
            base_type = mtype & 0x7FFF
            if base_type not in MSG_BY_CODE:
                reasons.append("unknown_message_type_on_wire")
                break
            if mlen < 4 or off + 4 + mlen > len(data):
                reasons.append("message_length_out_of_bounds")
                break
            body = data[off + 8:off + 4 + mlen]
            # walk TLVs inside the message body where they are expected:
            # every TLV must fit exactly, no trailing garbage
            toff = 0
            tlvs = []
            while toff < len(body):
                if toff + 4 > len(body):
                    # fixed params shorter than a TLV header are only
                    # legal for keepalive (empty body)
                    if body:
                        reasons.append("trailing_bytes_in_message")
                    break
                ttype, tlen = struct.unpack(">HH", body[toff:toff + 4])
                if toff + 4 + tlen > len(body):
                    reasons.append("tlv_length_out_of_bounds")
                    break
                if (ttype & 0x3FFF) not in TLV_KNOWN \
                        and not cfg["allow_unknown_tlv"]:
                    reasons.append("unknown_tlv_on_wire")
                    break
                tlvs.append(ttype & 0x3FFF)
                toff += 4 + tlen
            messages.append({"type": MSG_BY_CODE[base_type],
                             "tlvs": tlvs})
            off += 4 + mlen
        if off != len(data) and not reasons:
            reasons.append("pdu_trailing_bytes")
        return (not reasons), reasons, messages

    # -- evolution attacks ---------------------------------------------
    def evolve(self):
        peer = "45.33.32.254"
        base = {"peer": peer, "lsr_id": peer, "ttl": 255, "auth": "tcp_ao"}

        def operational():
            g = LdpGuard()
            g.validate_message(dict(base, type="initialization",
                                    keepalive_hold=30, max_pdu_len=4096,
                                    label_advertisement=
                                    "downstream_unsolicited"), now=0)
            g.validate_message(dict(base, type="keepalive"), now=1)
            return g

        def mapping(**kw):
            m = dict(base, type="label_mapping", fec="45.33.32.0/24",
                     label=1001)
            m.update(kw)
            return m

        attacks = []

        def atk(name, fn):
            attacks.append((name, fn))

        atk("unknown_peer", lambda: LdpGuard().validate_hello(
            {"peer": "45.33.32.99", "lsr_id": "45.33.32.99",
             "dst": "224.0.0.2", "ttl": 1, "hold_time": 15})[0])
        atk("lsr_id_impersonation", lambda: LdpGuard().validate_hello(
            {"peer": peer, "lsr_id": "45.33.32.1", "dst": "224.0.0.2",
             "ttl": 1, "hold_time": 15})[0])
        atk("targeted_hello_no_gtsm", lambda: LdpGuard().validate_hello(
            {"peer": peer, "lsr_id": peer, "targeted": True, "dst": peer,
             "ttl": 64, "hold_time": 15})[0])
        atk("transport_redirect", lambda: LdpGuard().validate_hello(
            {"peer": peer, "lsr_id": peer, "dst": "224.0.0.2", "ttl": 1,
             "hold_time": 15, "transport_address": "45.33.32.1"})[0])
        atk("hello_hold_bomb", lambda: LdpGuard().validate_hello(
            {"peer": peer, "lsr_id": peer, "dst": "224.0.0.2", "ttl": 1,
             "hold_time": 65535})[0])
        atk("no_auth_session", lambda: LdpGuard().validate_message(
            dict(base, type="initialization", auth=None, keepalive_hold=30,
                 max_pdu_len=4096), now=0)[0])
        atk("on_demand_mode", lambda: LdpGuard().validate_message(
            dict(base, type="initialization", keepalive_hold=30,
                 max_pdu_len=4096,
                 label_advertisement="downstream_on_demand"), now=0)[0])
        atk("mapping_before_operational", lambda: LdpGuard()
            .validate_message(mapping(), now=0)[0])
        atk("wildcard_fec", lambda: operational().validate_message(
            mapping(fec="wildcard"), now=2)[0])
        atk("default_fec", lambda: operational().validate_message(
            mapping(fec="0.0.0.0/0"), now=2)[0])
        atk("bogon_fec", lambda: operational().validate_message(
            mapping(fec="10.0.0.0/8"), now=2)[0])
        atk("reserved_label", lambda: operational().validate_message(
            mapping(label=1), now=2)[0])
        atk("explicit_null", lambda: operational().validate_message(
            mapping(label=0), now=2)[0])
        atk("atm_label_tlv", lambda: operational().validate_message(
            mapping(label_tlv="atm"), now=2)[0])
        atk("label_overflow", lambda: operational().validate_message(
            mapping(label=1 << 20), now=2)[0])
        atk("private_address_advert", lambda: operational()
            .validate_message(dict(base, type="address",
                                   addresses=["192.168.1.1"]), now=2)[0])
        atk("per_interface_space", lambda: operational().validate_message(
            mapping(label_space=7), now=2)[0])
        atk("credential_in_msg", lambda: operational().validate_message(
            mapping(password="x"), now=2)[0])
        atk("hop_count_bomb", lambda: operational().validate_message(
            mapping(hop_count=999), now=2)[0])

        def hold_expiry():
            g = operational()
            return g.validate_message(mapping(), now=10000)[0]
        atk("hold_timer_expiry", hold_expiry)

        def fatal_then_mapping():
            g = operational()
            g.validate_message(dict(base, type="notification", fatal=True),
                               now=2)
            return g.validate_message(mapping(), now=3)[0]
        atk("fatal_teardown_bypass", fatal_then_mapping)

        def churn():
            g = LdpGuard({"binding_max_changes": 3})
            g.validate_message(dict(base, type="initialization",
                                    keepalive_hold=30, max_pdu_len=4096),
                               now=0)
            g.validate_message(dict(base, type="keepalive"), now=1)
            ok = True
            for i in range(6):
                ok = g.validate_message(
                    mapping(fec=f"45.33.{40 + i}.0/24"), now=2 + i)[0]
            return ok
        atk("binding_churn_flood", churn)

        def wire_unknown_msg():
            pdu = struct.pack(">HH", 1, 6 + 8) + bytes([45, 33, 32, 254]) \
                + struct.pack(">H", 0) \
                + struct.pack(">HHI", 0x7F00, 4, 1)
            return LdpGuard().parse_pdu(pdu)[0]
        atk("wire_unknown_message", wire_unknown_msg)

        def wire_trailing():
            body = struct.pack(">HHI", MSG["keepalive"], 4, 1) + b"\x00"
            pdu = struct.pack(">HH", 1, 6 + len(body)) \
                + bytes([45, 33, 32, 254]) + struct.pack(">H", 0) + body
            return LdpGuard().parse_pdu(pdu)[0]
        atk("wire_trailing_bytes", wire_trailing)

        def wire_length_lie():
            body = struct.pack(">HHI", MSG["keepalive"], 400, 1)
            pdu = struct.pack(">HH", 1, 6 + len(body)) \
                + bytes([45, 33, 32, 254]) + struct.pack(">H", 0) + body
            return LdpGuard().parse_pdu(pdu)[0]
        atk("wire_length_lie", wire_length_lie)

        leaked = [name for name, fn in attacks if fn()]
        return {"attacks": len(attacks), "leaked": leaked,
                "sealed": not leaked}


def _operational(cfg=None):
    g = LdpGuard(cfg)
    base = {"peer": "45.33.32.254", "lsr_id": "45.33.32.254",
            "ttl": 255, "auth": "tcp_ao"}
    assert g.validate_message(dict(base, type="initialization",
                                   keepalive_hold=30, max_pdu_len=4096,
                                   label_advertisement=
                                   "downstream_unsolicited"), now=0)[0]
    assert g.validate_message(dict(base, type="keepalive"), now=1)[0]
    return g, base


def selftest():
    checks = []

    def ok(name, cond):
        checks.append((name, bool(cond)))

    peer = "45.33.32.254"
    g = LdpGuard()
    ok("basic_hello_ok", g.validate_hello(
        {"peer": peer, "lsr_id": peer, "dst": "224.0.0.2", "ttl": 1,
         "hold_time": 15, "transport_address": peer})[0])
    ok("targeted_hello_ok", g.validate_hello(
        {"peer": peer, "lsr_id": peer, "targeted": True, "dst": peer,
         "ttl": 255, "hold_time": 45})[0])
    ok("no_allowlist_fail_closed",
       not LdpGuard({"peers": {}}).validate_hello(
           {"peer": peer, "lsr_id": peer, "dst": "224.0.0.2", "ttl": 1,
            "hold_time": 15})[0])
    ok("disabled_fail_closed",
       not LdpGuard({"enabled": 1}).validate_hello(
           {"peer": peer, "lsr_id": peer, "dst": "224.0.0.2", "ttl": 1,
            "hold_time": 15})[0])

    g, base = _operational()
    ok("operational_reached", g.state[peer] == "operational")
    ok("mapping_ok", g.validate_message(
        dict(base, type="label_mapping", fec="45.33.32.0/24",
             label=1001), now=2)[0])
    ok("implicit_null_advertise_ok", g.validate_message(
        dict(base, type="label_mapping", fec="45.33.33.0/24",
             label=3), now=3)[0])
    ok("address_ok", g.validate_message(
        dict(base, type="address", addresses=[peer]), now=4)[0])
    ok("withdraw_ok", g.validate_message(
        dict(base, type="label_withdraw", fec="45.33.32.0/24",
             label=1001), now=5)[0]
       and g.binding_count[peer] == 1)
    # config thresholds are live, not hard-coded
    g2, base2 = _operational({"allow_explicit_null": True,
                              "allow_default_fec": True})
    ok("config_opens_explicit_null_and_default", g2.validate_message(
        dict(base2, type="label_mapping", fec="0.0.0.0/0", label=0),
        now=2)[0])
    g3 = LdpGuard({"hello_hold_max": 90})
    ok("config_raises_hello_hold", g3.validate_hello(
        {"peer": peer, "lsr_id": peer, "dst": "224.0.0.2", "ttl": 1,
         "hold_time": 60})[0])
    # wire PDU: keepalive round-trip
    body = struct.pack(">HHI", MSG["keepalive"], 4, 7)
    pdu = struct.pack(">HH", 1, 6 + len(body)) + bytes([45, 33, 32, 254]) \
        + struct.pack(">H", 0) + body
    wok, _, msgs = LdpGuard().parse_pdu(pdu)
    ok("wire_keepalive_pdu_ok", wok and msgs[0]["type"] == "keepalive")
    # wire PDU with a FEC TLV inside label mapping
    fec_tlv = struct.pack(">HH", 0x0100, 4) + b"\x02\x00\x18\x00"
    mbody = struct.pack(">HHI", MSG["label_mapping"], 4 + len(fec_tlv), 8) \
        + fec_tlv
    pdu2 = struct.pack(">HH", 1, 6 + len(mbody)) \
        + bytes([45, 33, 32, 254]) + struct.pack(">H", 0) + mbody
    wok2, _, msgs2 = LdpGuard().parse_pdu(pdu2)
    ok("wire_mapping_fec_tlv_ok",
       wok2 and msgs2[0]["tlvs"] == [0x0100])
    ev = LdpGuard().evolve()
    ok("evolve_all_sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        if not c:
            print(f"FAIL {name}")
    print(f"ldp_code selftest {passed}/{len(checks)} "
          f"evolve_attacks={ev['attacks']} leaked={len(ev['leaked'])} "
          f"sellable=0 charging=false true_number_flipped=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
