#!/usr/bin/env python3
"""RSVP / RSVP-TE guard (local preparation, not deployed).

Fail-closed validation of inbound RSVP signalling before any state or
bandwidth is committed: peer allowlist, RFC 2747 integrity (injected
verifier hook, no hook = fail closed, monotonic sequence per peer),
raw header/object TLV bounds and checksum, session/sender binding
(PATH sender authorised, hop previous-hop must be the peer), RESV
only against existing PATH state with filter-spec and flowspec bound
to the sender template/tspec (no reservation theft or inflation),
per-interface and per-sender bandwidth accounting caps, setup
priority preemption abuse, ERO strict-hop/loop/bogon discipline,
label reserved-value discipline, teardown/error only from the state
owner or a peer on the path, refresh-period bounds and refresh
flooding rate caps, style/filter-list caps, ADSPEC sanity. Thresholds
come from config, never hard-coded acceptance. sellable=0,
charging=false, true_number_flipped=false.
"""
import ipaddress
import struct
import time

DEFAULT_CFG = {
    "enabled": True,
    "peers": {"45.33.32.254"},          # replaced by real peer set
    "authorized_senders": {"45.33.32.1"},
    "require_integrity": True,
    "integrity_key_ids": {"rsvp-key-1"},
    "interface_capacity_bps": 10_000_000_000,
    "max_reservation_fraction": 0.8,    # of interface capacity, total
    "max_sender_bps": 1_000_000_000,
    "min_rate_bps": 8_000,
    "flowspec_over_tspec_factor": 1.0,  # RESV rate may not exceed tspec
    "max_message_bytes": 4096,
    "max_objects": 32,
    "unknown_object_reject": True,
    "allow_multicast_session": False,
    "allow_loose_ero": False,
    "max_ero_hops": 16,
    "ero_strict_allowlist": set(),      # empty = any global strict hop
    "min_setup_priority": 2,            # lower number preempts harder
    "privileged_peers": set(),          # may use setup priority < floor
    "refresh_period_min_s": 5,
    "refresh_period_max_s": 120,
    "refresh_window_s": 10,
    "refresh_max_per_window": 20,       # per peer, all sessions
    "max_filter_specs": 8,
    "allow_wildcard_filter": False,
    "allow_policy_data": False,
    "max_mtu": 9000,
    "state_timeout_factor": 4.5,        # ~ (K+0.5)*1.5*R with K=2..3
}

MSG_TYPES = {"PATH": 1, "RESV": 2, "PATH_ERR": 3, "RESV_ERR": 4,
             "PATH_TEAR": 5, "RESV_TEAR": 6, "RESV_CONF": 7,
             "HELLO": 20}
# RFC 2205/3209 object classes this guard understands
OBJECT_CLASSES = {
    1: "SESSION", 2: "RSVP_HOP", 3: "INTEGRITY", 4: "TIME_VALUES",
    5: "ERROR_SPEC", 6: "SCOPE", 7: "STYLE", 8: "FLOWSPEC",
    9: "FILTER_SPEC", 10: "SENDER_TEMPLATE", 11: "SENDER_TSPEC",
    12: "ADSPEC", 13: "POLICY_DATA", 14: "CONFIRM", 16: "LABEL",
    19: "LABEL_REQUEST", 20: "ERO", 21: "RRO", 22: "HELLO",
    23: "ADMIN_STATUS", 195: "LSP_ATTRIBUTES",
}
STYLES = {"FF", "SE", "WF"}            # fixed / shared-explicit / wildcard
BOGONS = [ipaddress.ip_network(n) for n in (
    "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8",
    "169.254.0.0/16", "172.16.0.0/12", "192.168.0.0/16",
    "198.18.0.0/15", "224.0.0.0/4", "240.0.0.0/4",
    "::/128", "::1/128", "fc00::/7", "fe80::/10", "ff00::/8")]


def _ip(v):
    try:
        return ipaddress.ip_address(v)
    except (ValueError, TypeError):
        return None


def _is_bogon(ip):
    return ip is None or any(ip.version == b.version and ip in b
                             for b in BOGONS)


def rsvp_checksum(data):
    """RFC 2205 ones-complement checksum over the whole message."""
    if len(data) % 2:
        data += b"\x00"
    total = sum(struct.unpack("!%dH" % (len(data) // 2), data))
    while total >> 16:
        total = (total & 0xFFFF) + (total >> 16)
    return (~total) & 0xFFFF


def parse_raw(raw, cfg=None):
    """Common header + object TLV walk. Returns (info, reasons)."""
    cfg = {**DEFAULT_CFG, **(cfg or {})}
    if not isinstance(raw, (bytes, bytearray)):
        return None, ["bad_raw"]
    raw = bytes(raw)
    if len(raw) < 8 or len(raw) > cfg["max_message_bytes"]:
        return None, ["bad_message_length"]
    version_flags, msg_type, checksum, ttl, length = struct.unpack(
        "!BBHHH", raw[:8])
    reasons = []
    if version_flags >> 4 != 1:
        reasons.append("bad_version")
    if msg_type not in MSG_TYPES.values():
        reasons.append("unknown_msg_type")
    if length != len(raw) or length % 4:
        reasons.append("length_mismatch")
    if ttl == 0:
        reasons.append("ttl_zero")
    zeroed = raw[:2] + b"\x00\x00" + raw[4:]
    if rsvp_checksum(zeroed) != checksum:
        reasons.append("bad_checksum")
    objects, off = [], 8
    while off < len(raw):
        if off + 4 > len(raw):
            reasons.append("truncated_object")
            break
        olen, oclass, ctype = struct.unpack("!HBB", raw[off:off + 4])
        if olen < 4 or olen % 4 or off + olen > len(raw):
            reasons.append("object_length_out_of_bounds")
            break
        objects.append((oclass, ctype, olen))
        off += olen
    if len(objects) > cfg["max_objects"]:
        reasons.append("too_many_objects")
    for oclass, _ctype, _olen in objects:
        if oclass not in OBJECT_CLASSES and cfg["unknown_object_reject"]:
            # RFC 2205: unknown class 00xxxxxx must be rejected anyway;
            # strict guard rejects all unknown classes by default.
            reasons.append("unknown_object_class_%d" % oclass)
    info = {"msg_type": msg_type, "ttl": ttl, "objects": objects}
    return info, reasons


class RsvpGuard:
    def __init__(self, cfg=None, integrity_verifier=None):
        self.cfg = dict(DEFAULT_CFG)
        if cfg:
            self.cfg.update(cfg)
        # integrity_verifier(msg, integrity_dict) -> bool; injected so
        # real RFC 2747 HMAC verification plugs in without this guard
        # ever claiming a signature it did not check.
        self.integrity_verifier = integrity_verifier
        self.sessions = {}      # key -> state dict
        self.peer_seq = {}      # peer -> last integrity sequence
        self.refresh_log = {}   # peer -> [timestamps]

    # -- helpers ------------------------------------------------------
    def _session_key(self, msg):
        s = msg.get("session") or {}
        st = msg.get("sender_template") or msg.get("filter_spec") or {}
        return (s.get("dst"), s.get("tunnel_id", 0),
                st.get("src"), st.get("lsp_id", st.get("sender_id", 0)))

    def _check_common(self, msg, now):
        cfg, reasons = self.cfg, []
        if cfg.get("enabled") is not True:
            return ["guard_disabled_fail_closed"]
        if not isinstance(msg, dict):
            return ["bad_message"]
        peer = msg.get("peer")
        if peer not in cfg["peers"]:
            return ["unknown_peer"]
        if msg.get("version", 1) != 1:
            reasons.append("bad_version")
        if msg.get("msg_type") not in MSG_TYPES:
            reasons.append("unknown_msg_type")
        size = msg.get("size")
        if size is not None and (not isinstance(size, int)
                                 or isinstance(size, bool) or size < 8
                                 or size > cfg["max_message_bytes"]):
            reasons.append("bad_message_size")
        if msg.get("checksum_ok") is not True:
            reasons.append("checksum_not_verified")
        # integrity: required by default, verified only via hook
        integ = msg.get("integrity")
        if cfg["require_integrity"]:
            if not isinstance(integ, dict):
                reasons.append("integrity_missing")
            else:
                if integ.get("key_id") not in cfg["integrity_key_ids"]:
                    reasons.append("integrity_unknown_key")
                seq = integ.get("seq")
                if not isinstance(seq, int) or isinstance(seq, bool) \
                        or seq <= self.peer_seq.get(peer, -1):
                    reasons.append("integrity_seq_replay")
                if self.integrity_verifier is None:
                    reasons.append("integrity_no_verifier_fail_closed")
                elif not self.integrity_verifier(msg, integ):
                    reasons.append("integrity_verify_failed")
        # session destination discipline
        sess = msg.get("session") or {}
        dst = _ip(sess.get("dst"))
        if dst is None:
            reasons.append("bad_session_dst")
        elif dst.is_multicast:
            if not cfg["allow_multicast_session"]:
                reasons.append("multicast_session_not_allowed")
        elif _is_bogon(dst) or dst.is_unspecified:
            reasons.append("session_dst_bogon")
        if msg.get("policy_data") and not cfg["allow_policy_data"]:
            reasons.append("policy_data_not_allowed")
        # refresh flooding: every signalling message counts
        log = [t for t in self.refresh_log.get(peer, [])
               if now - t < cfg["refresh_window_s"]]
        log.append(now)
        self.refresh_log[peer] = log
        if len(log) > cfg["refresh_max_per_window"]:
            reasons.append("refresh_flood")
        return reasons

    def _check_rate_spec(self, spec, label):
        cfg, reasons = self.cfg, []
        if not isinstance(spec, dict):
            return [label + "_missing"]
        rate = spec.get("rate_bps")
        if not isinstance(rate, (int, float)) or isinstance(rate, bool) \
                or rate < cfg["min_rate_bps"] \
                or rate > cfg["max_sender_bps"]:
            reasons.append(label + "_rate_out_of_bounds")
        peak = spec.get("peak_bps", rate)
        if not isinstance(peak, (int, float)) or peak < (rate or 0) \
                or peak > cfg["interface_capacity_bps"]:
            reasons.append(label + "_peak_bad")
        bucket = spec.get("bucket_bytes")
        max_pkt = spec.get("max_packet_bytes")
        if bucket is not None and max_pkt is not None \
                and bucket < max_pkt:
            reasons.append(label + "_bucket_smaller_than_max_packet")
        if max_pkt is not None and (max_pkt <= 0
                                    or max_pkt > cfg["max_mtu"]):
            reasons.append(label + "_max_packet_bad")
        return reasons

    def _reserved_total(self, exclude_key=None):
        return sum(s["bandwidth_bps"] for k, s in self.sessions.items()
                   if k != exclude_key and s.get("state") == "reserved")

    # -- PATH ---------------------------------------------------------
    def validate_path(self, msg, now=None):
        now = time.time() if now is None else now
        cfg = self.cfg
        reasons = self._check_common(msg, now)
        if msg.get("msg_type") != "PATH":
            reasons.append("not_path")
        st = msg.get("sender_template") or {}
        src = _ip(st.get("src"))
        if src is None or _is_bogon(src):
            reasons.append("sender_bogon")
        elif st.get("src") not in cfg["authorized_senders"]:
            reasons.append("sender_not_authorized")
        hop = msg.get("hop") or {}
        if hop.get("prev_hop") != msg.get("peer"):
            reasons.append("prev_hop_not_peer_spoof")
        reasons += self._check_rate_spec(msg.get("sender_tspec"),
                                         "tspec")
        # refresh period bounds (TIME_VALUES)
        period = (msg.get("time_values") or {}).get("refresh_period_s")
        if period is not None and not (
                cfg["refresh_period_min_s"] <= period
                <= cfg["refresh_period_max_s"]):
            reasons.append("refresh_period_out_of_bounds")
        # priorities: setup preempts holding; floor stops priority theft
        setup, holding = msg.get("setup_priority"), \
            msg.get("holding_priority")
        for name, val in (("setup", setup), ("holding", holding)):
            if val is not None and not (isinstance(val, int)
                                        and 0 <= val <= 7):
                reasons.append(name + "_priority_bad")
        if isinstance(setup, int) and setup < cfg["min_setup_priority"] \
                and msg.get("peer") not in cfg["privileged_peers"]:
            reasons.append("setup_priority_preemption_abuse")
        # ERO discipline
        ero = msg.get("ero")
        if ero is not None:
            if not isinstance(ero, list) or len(ero) > cfg["max_ero_hops"]:
                reasons.append("ero_too_long")
                ero = ero if isinstance(ero, list) else []
            seen = set()
            for hop_e in ero:
                if not isinstance(hop_e, dict):
                    reasons.append("ero_bad_hop")
                    continue
                hip = _ip(hop_e.get("addr"))
                if hip is None or _is_bogon(hip):
                    reasons.append("ero_bogon_hop")
                if hop_e.get("addr") in seen:
                    reasons.append("ero_loop")
                seen.add(hop_e.get("addr"))
                if hop_e.get("loose") and not cfg["allow_loose_ero"]:
                    reasons.append("ero_loose_hop_not_allowed")
                if not hop_e.get("loose") and cfg["ero_strict_allowlist"] \
                        and hop_e.get("addr") \
                        not in cfg["ero_strict_allowlist"]:
                    reasons.append("ero_strict_hop_not_in_topology")
            if ero and isinstance(ero[-1], dict):
                sess_dst = (msg.get("session") or {}).get("dst")
                if ero[-1].get("addr") != sess_dst:
                    reasons.append("ero_last_hop_not_session_dst")
        # ADSPEC sanity: cannot claim more than the link has
        adspec = msg.get("adspec") or {}
        avail = adspec.get("available_bps")
        if avail is not None and (avail < 0
                                  or avail > cfg["interface_capacity_bps"]):
            reasons.append("adspec_available_exceeds_link")
        mtu = adspec.get("path_mtu")
        if mtu is not None and not (576 <= mtu <= cfg["max_mtu"]):
            reasons.append("adspec_mtu_bad")
        # admin status delete only by existing owner
        admin = msg.get("admin_status") or {}
        if admin.get("delete"):
            state = self.sessions.get(self._session_key(msg))
            if not state or state["owner_peer"] != msg.get("peer"):
                reasons.append("admin_delete_not_owner")
        if reasons:
            return False, reasons
        key = self._session_key(msg)
        self.peer_seq[msg["peer"]] = (msg.get("integrity") or {}).get(
            "seq", self.peer_seq.get(msg["peer"], -1))
        existing = self.sessions.get(key)
        self.sessions[key] = {
            "owner_peer": msg["peer"], "sender": st.get("src"),
            "tspec_rate_bps": msg["sender_tspec"]["rate_bps"],
            "bandwidth_bps": existing["bandwidth_bps"] if existing else 0,
            "state": existing["state"] if existing else "path",
            "refresh_period_s": period or 30,
            "expires": now + cfg["state_timeout_factor"]
                       * (period or 30),
        }
        return True, []

    # -- RESV ---------------------------------------------------------
    def validate_resv(self, msg, now=None):
        now = time.time() if now is None else now
        cfg = self.cfg
        reasons = self._check_common(msg, now)
        if msg.get("msg_type") != "RESV":
            reasons.append("not_resv")
        style = msg.get("style", "FF")
        if style not in STYLES:
            reasons.append("bad_style")
        if style == "WF" and not cfg["allow_wildcard_filter"]:
            reasons.append("wildcard_filter_not_allowed")
        filters = msg.get("filter_specs")
        if filters is None and msg.get("filter_spec"):
            filters = [msg["filter_spec"]]
        if not isinstance(filters, list) or not filters:
            reasons.append("filter_spec_missing")
            filters = []
        if len(filters) > cfg["max_filter_specs"]:
            reasons.append("too_many_filter_specs")
        reasons += self._check_rate_spec(msg.get("flowspec"), "flowspec")
        # label discipline (RSVP-TE)
        label = msg.get("label")
        if label is not None:
            if not isinstance(label, int) or isinstance(label, bool) \
                    or label < 0 or label > (1 << 20) - 1:
                reasons.append("label_out_of_range")
            elif label in (0, 1, 2, 7, 13, 14, 15):
                reasons.append("label_reserved_value")
            # 3 = implicit-null is the one reserved label allowed here
        # every filter must bind to live PATH state; flowspec may not
        # inflate past that sender's tspec
        states = []
        for f in filters:
            probe = dict(msg)
            probe["filter_spec"] = f
            key = self._session_key(probe)
            state = self.sessions.get(key)
            if state is None:
                reasons.append("resv_without_path_state")
            elif state["expires"] < now:
                reasons.append("resv_path_state_expired")
            else:
                states.append((key, state))
                flow_rate = (msg.get("flowspec") or {}).get("rate_bps", 0)
                if flow_rate > state["tspec_rate_bps"] \
                        * cfg["flowspec_over_tspec_factor"]:
                    reasons.append("flowspec_inflates_past_tspec")
        # bandwidth accounting: total reserved may not exceed cap
        if states and isinstance((msg.get("flowspec") or {}).get(
                "rate_bps"), (int, float)):
            flow_rate = msg["flowspec"]["rate_bps"]
            # SE/WF share one flowspec; FF sums per filter
            new_bw = flow_rate if style in ("SE", "WF") \
                else flow_rate * len(states)
            others = self._reserved_total()
            old = sum(s["bandwidth_bps"] for _k, s in states)
            cap = cfg["interface_capacity_bps"] \
                * cfg["max_reservation_fraction"]
            if others - old + new_bw > cap:
                reasons.append("reservation_exceeds_interface_cap")
        if reasons:
            return False, reasons
        self.peer_seq[msg["peer"]] = (msg.get("integrity") or {}).get(
            "seq", self.peer_seq.get(msg["peer"], -1))
        per = new_bw / len(states)
        for _key, state in states:
            state["state"] = "reserved"
            state["bandwidth_bps"] = per
            state["resv_peer"] = msg["peer"]
            state["expires"] = now + cfg["state_timeout_factor"] \
                * state["refresh_period_s"]
        return True, []

    # -- teardown / error / hello --------------------------------------
    def validate_teardown(self, msg, now=None):
        now = time.time() if now is None else now
        reasons = self._check_common(msg, now)
        if msg.get("msg_type") not in ("PATH_TEAR", "RESV_TEAR"):
            reasons.append("not_teardown")
        key = self._session_key(msg)
        state = self.sessions.get(key)
        if state is None:
            reasons.append("teardown_unknown_session")
        elif msg["msg_type"] == "PATH_TEAR" \
                and msg.get("peer") != state["owner_peer"]:
            reasons.append("path_tear_not_owner_spoof")
        elif msg["msg_type"] == "RESV_TEAR" \
                and msg.get("peer") not in (state["owner_peer"],
                                            state.get("resv_peer")):
            reasons.append("resv_tear_not_owner_spoof")
        if reasons:
            return False, reasons
        self.peer_seq[msg["peer"]] = (msg.get("integrity") or {}).get(
            "seq", self.peer_seq.get(msg["peer"], -1))
        if msg["msg_type"] == "PATH_TEAR":
            del self.sessions[key]
        else:
            state["state"] = "path"
            state["bandwidth_bps"] = 0
        return True, []

    def validate_error(self, msg, now=None):
        now = time.time() if now is None else now
        reasons = self._check_common(msg, now)
        if msg.get("msg_type") not in ("PATH_ERR", "RESV_ERR",
                                       "RESV_CONF"):
            reasons.append("not_error_or_confirm")
        state = self.sessions.get(self._session_key(msg))
        if state is None:
            reasons.append("error_unknown_session")
        elif msg.get("peer") not in (state["owner_peer"],
                                     state.get("resv_peer")):
            reasons.append("error_not_from_path_peer_spoof")
        err = msg.get("error_spec") or {}
        if err:
            node = _ip(err.get("node"))
            if node is None or _is_bogon(node):
                reasons.append("error_node_bogon")
            code = err.get("code")
            if code is not None and not (isinstance(code, int)
                                         and 0 <= code <= 31):
                reasons.append("error_code_bad")
        if msg.get("msg_type") == "RESV_CONF":
            recv = (msg.get("confirm") or {}).get("receiver")
            if state is not None and recv != state["sender"]:
                reasons.append("confirm_receiver_not_sender")
        if reasons:
            return False, reasons
        self.peer_seq[msg["peer"]] = (msg.get("integrity") or {}).get(
            "seq", self.peer_seq.get(msg["peer"], -1))
        return True, []

    def validate_hello(self, msg, now=None):
        now = time.time() if now is None else now
        reasons = self._check_common(msg, now)
        if msg.get("msg_type") != "HELLO":
            reasons.append("not_hello")
        hello = msg.get("hello") or {}
        src_inst = hello.get("src_instance")
        dst_inst = hello.get("dst_instance")
        if not isinstance(src_inst, int) or src_inst <= 0:
            reasons.append("hello_bad_src_instance")
        if dst_inst not in (0, None) and hello.get("restart"):
            # restart claim with non-zero dst instance is malformed
            reasons.append("hello_restart_instance_bad")
        if reasons:
            return False, reasons
        self.peer_seq[msg["peer"]] = (msg.get("integrity") or {}).get(
            "seq", self.peer_seq.get(msg["peer"], -1))
        return True, []

    def expire(self, now=None):
        now = time.time() if now is None else now
        dead = [k for k, s in self.sessions.items()
                if s["expires"] < now]
        for k in dead:
            del self.sessions[k]
        return dead


# -- fixtures / evolve --------------------------------------------------
PEER = "45.33.32.254"
SENDER = "45.33.32.1"
DST = "45.33.32.99"


def _guard(cfg=None):
    return RsvpGuard(cfg, integrity_verifier=lambda m, i: i.get("sig")
                     == "ok")


def _path(seq=1, **over):
    msg = {
        "peer": PEER, "version": 1, "msg_type": "PATH", "size": 200,
        "checksum_ok": True,
        "integrity": {"key_id": "rsvp-key-1", "seq": seq, "sig": "ok"},
        "session": {"dst": DST, "tunnel_id": 7},
        "sender_template": {"src": SENDER, "lsp_id": 3},
        "sender_tspec": {"rate_bps": 100_000_000,
                         "peak_bps": 200_000_000,
                         "bucket_bytes": 100_000,
                         "max_packet_bytes": 1500},
        "hop": {"prev_hop": PEER},
        "time_values": {"refresh_period_s": 30},
        "setup_priority": 5, "holding_priority": 5,
        "ero": [{"addr": PEER}, {"addr": DST}],
    }
    msg.update(over)
    return msg


def _resv(seq=2, **over):
    msg = {
        "peer": PEER, "version": 1, "msg_type": "RESV", "size": 160,
        "checksum_ok": True,
        "integrity": {"key_id": "rsvp-key-1", "seq": seq, "sig": "ok"},
        "session": {"dst": DST, "tunnel_id": 7},
        "filter_spec": {"src": SENDER, "lsp_id": 3},
        "flowspec": {"rate_bps": 100_000_000,
                     "peak_bps": 200_000_000,
                     "bucket_bytes": 100_000,
                     "max_packet_bytes": 1500},
        "style": "FF", "label": 24001,
    }
    msg.update(over)
    return msg


def evolve():
    """Mutation attacks; every one must be sealed (rejected)."""
    attacks = []

    def atk(name, fn):
        attacks.append((name, fn))

    atk("unknown_peer", lambda g: g.validate_path(
        _path(peer="45.33.32.200",
              hop={"prev_hop": "45.33.32.200"}))[0])
    atk("no_integrity", lambda g: g.validate_path(
        _path(integrity=None))[0])
    atk("bad_signature", lambda g: g.validate_path(_path(
        integrity={"key_id": "rsvp-key-1", "seq": 1, "sig": "x"}))[0])
    atk("unknown_key", lambda g: g.validate_path(_path(
        integrity={"key_id": "evil", "seq": 1, "sig": "ok"}))[0])
    atk("unauthorized_sender", lambda g: g.validate_path(_path(
        sender_template={"src": "45.33.32.55", "lsp_id": 3}))[0])
    atk("prev_hop_spoof", lambda g: g.validate_path(
        _path(hop={"prev_hop": "45.33.32.55"}))[0])
    atk("tspec_rate_theft", lambda g: g.validate_path(_path(
        sender_tspec={"rate_bps": 9_000_000_000,
                      "peak_bps": 9_000_000_000}))[0])
    atk("priority_theft", lambda g: g.validate_path(
        _path(setup_priority=0))[0])
    atk("ero_loop", lambda g: g.validate_path(_path(ero=[
        {"addr": PEER}, {"addr": PEER}, {"addr": DST}]))[0])
    atk("ero_bogon_hop", lambda g: g.validate_path(_path(ero=[
        {"addr": "10.0.0.1"}, {"addr": DST}]))[0])
    atk("ero_loose_hop", lambda g: g.validate_path(_path(ero=[
        {"addr": PEER, "loose": True}, {"addr": DST}]))[0])
    atk("ero_wrong_endpoint", lambda g: g.validate_path(_path(ero=[
        {"addr": PEER}, {"addr": "45.33.32.98"}]))[0])
    atk("refresh_period_abuse", lambda g: g.validate_path(
        _path(time_values={"refresh_period_s": 1}))[0])
    atk("adspec_lie", lambda g: g.validate_path(_path(
        adspec={"available_bps": 999_000_000_000}))[0])
    atk("multicast_session", lambda g: g.validate_path(_path(
        session={"dst": "224.0.0.5", "tunnel_id": 7},
        ero=[{"addr": PEER}, {"addr": "224.0.0.5"}]))[0])
    atk("resv_without_path", lambda g: g.validate_resv(_resv())[0])
    atk("wildcard_filter", lambda g: (
        g.validate_path(_path()), g.validate_resv(
            _resv(style="WF")))[1][0])
    atk("reserved_label", lambda g: (
        g.validate_path(_path()), g.validate_resv(
            _resv(label=0)))[1][0])
    atk("flowspec_inflation", lambda g: (
        g.validate_path(_path()), g.validate_resv(_resv(
            flowspec={"rate_bps": 900_000_000,
                      "peak_bps": 900_000_000})))[1][0])
    atk("filter_mismatch", lambda g: (
        g.validate_path(_path()), g.validate_resv(_resv(
            filter_spec={"src": SENDER, "lsp_id": 9})))[1][0])
    atk("seq_replay", lambda g: (
        g.validate_path(_path(seq=5)),
        g.validate_path(_path(seq=5)))[1][0])
    atk("tear_spoof", lambda g: (
        g.validate_path(_path()),
        g.validate_teardown(_path(seq=9, msg_type="PATH_TEAR",
                                  peer=PEER)))[1][0]
        if False else _tear_spoof(g))
    atk("error_spoof", lambda g: _error_spoof(g))
    atk("admin_delete_not_owner", lambda g: g.validate_path(
        _path(admin_status={"delete": True}))[0])
    atk("policy_data_smuggle", lambda g: g.validate_path(
        _path(policy_data={"x": 1}))[0])
    atk("checksum_unverified", lambda g: g.validate_path(
        _path(checksum_ok=False))[0])
    leaked = []
    for name, fn in attacks:
        g = _guard()
        try:
            accepted = fn(g)
        except Exception as exc:            # crash = not sealed cleanly
            accepted = "crash:%r" % (exc,)
        if accepted is not False:
            leaked.append((name, accepted))
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked}


def _tear_spoof(g):
    # second authorised peer tries to tear down the owner's state
    g.cfg["peers"] = set(g.cfg["peers"]) | {"45.33.32.253"}
    g.validate_path(_path())
    ok, _ = g.validate_teardown(_path(
        seq=1, msg_type="PATH_TEAR", peer="45.33.32.253",
        hop={"prev_hop": "45.33.32.253"}))
    return ok


def _error_spoof(g):
    g.cfg["peers"] = set(g.cfg["peers"]) | {"45.33.32.253"}
    g.validate_path(_path())
    ok, _ = g.validate_error(_path(
        seq=1, msg_type="PATH_ERR", peer="45.33.32.253",
        error_spec={"node": "45.33.32.253", "code": 1}))
    return ok


def _raw(msg_type=1, objects=((1, 7, 12),), corrupt=False):
    body = b""
    for oclass, ctype, olen in objects:
        body += struct.pack("!HBB", olen, oclass, ctype) \
            + b"\x00" * (olen - 4)
    total = 8 + len(body)
    hdr = struct.pack("!BBHHH", 0x10, msg_type, 0, 64, total)
    raw = hdr + body
    csum = rsvp_checksum(raw)
    if corrupt:
        csum ^= 0xFFFF
    return raw[:2] + struct.pack("!H", csum) + raw[4:]


def selftest():
    checks = []

    def chk(name, cond):
        checks.append((name, bool(cond)))

    g = _guard()
    ok, why = g.validate_path(_path(), now=1000.0)
    chk("legit_path", ok and not why)
    ok, why = g.validate_resv(_resv(), now=1001.0)
    chk("legit_resv", ok and not why)
    state = list(g.sessions.values())[0]
    chk("bandwidth_accounted", state["state"] == "reserved"
        and state["bandwidth_bps"] == 100_000_000)
    ok, _ = g.validate_path(_path(seq=3), now=1030.0)
    chk("refresh_keeps_reservation", ok
        and list(g.sessions.values())[0]["state"] == "reserved")
    ok, _ = g.validate_teardown(_path(seq=4, msg_type="RESV_TEAR"),
                                now=1031.0)
    chk("owner_resv_tear", ok
        and list(g.sessions.values())[0]["bandwidth_bps"] == 0)
    ok, _ = g.validate_teardown(_path(seq=5, msg_type="PATH_TEAR"),
                                now=1032.0)
    chk("owner_path_tear", ok and not g.sessions)

    # implicit-null label is the one reserved label allowed
    g = _guard()
    g.validate_path(_path(), now=0.0)
    chk("implicit_null_label_ok",
        g.validate_resv(_resv(label=3), now=1.0)[0])

    # interface cap: config-driven, raising cap admits the same RESV
    tight = {"interface_capacity_bps": 200_000_000,
             "max_reservation_fraction": 0.25}
    g = _guard(tight)
    g.validate_path(_path(), now=0.0)
    chk("interface_cap_blocks", not g.validate_resv(_resv(), now=1.0)[0])
    g = _guard({**tight, "max_reservation_fraction": 0.5})
    g.validate_path(_path(), now=0.0)
    chk("interface_cap_config", g.validate_resv(_resv(), now=1.0)[0])

    # refresh flood cap is config-driven
    g = _guard({"refresh_max_per_window": 3})
    results = [g.validate_path(_path(seq=i + 1), now=100.0 + i * 0.1)[0]
               for i in range(5)]
    chk("refresh_flood_capped", results[:3] == [True] * 3
        and not results[4])

    # state expiry frees bandwidth
    g = _guard()
    g.validate_path(_path(), now=0.0)
    g.validate_resv(_resv(), now=1.0)
    dead = g.expire(now=10_000.0)
    chk("state_expires", len(dead) == 1 and not g.sessions)

    # no verifier hook = fail closed even with well-formed integrity
    g = RsvpGuard()
    chk("no_verifier_fail_closed", not g.validate_path(_path())[0])

    # disabled guard rejects everything
    g = _guard({"enabled": False})
    chk("disabled_fail_closed", not g.validate_path(_path())[0])
    g = _guard({"enabled": 1})          # truthy is not strict True
    chk("enabled_strict_true", not g.validate_path(_path())[0])

    # raw header / TLV walk
    info, why = parse_raw(_raw(objects=((1, 7, 12), (10, 7, 12))))
    chk("raw_parse_ok", info and not why
        and info["objects"] == [(1, 7, 12), (10, 7, 12)])
    _info, why = parse_raw(_raw(corrupt=True))
    chk("raw_bad_checksum", "bad_checksum" in why)
    _info, why = parse_raw(_raw(objects=((99, 1, 8),)))
    chk("raw_unknown_object", any("unknown_object" in r for r in why))
    _info, why = parse_raw(_raw()[:10])
    chk("raw_truncated", bool(why))

    ev = evolve()
    chk("evolve_sealed", ev["sealed"] and ev["attacks"] >= 20)
    passed = sum(1 for _n, c in checks if c)
    for name, cond in checks:
        print("%s %s" % ("PASS" if cond else "FAIL", name))
    print("evolve attacks=%d leaked=%d" % (ev["attacks"],
                                           len(ev["leaked"])))
    print("selftest %d/%d" % (passed, len(checks)))
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
