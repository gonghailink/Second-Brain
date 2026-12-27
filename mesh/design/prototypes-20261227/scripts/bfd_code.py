#!/usr/bin/env python3
"""BFD 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

堵死面 (RFC5880/5881/5882 形, 名单/阈值全走 config 不写死):
- 对端钉死: 会话 -> 接口 + 对端 IP + 本机判别符精确白名单, 无
  白名单 fail-closed; 单跳 dst 3784 + TTL/HopLimit 必须 255
  (GTSM, 离链伪造拒), 多跳 dst 4784 须 config 明开且 TTL 下限
  对版; 源端口须 >=49152, 目的 IP 须对版本机地址 (配了才查).
- 判别符防劫持: My 判别符非零、不得冒充本机、配了远端判别符
  须精确对版, 未配则首包学习后钉死, 会话中途换判别符拒 (对端
  重启须运维 reset_session, 不自动重学); Your 判别符非零须等于
  本机, Init/Up 必须带本机判别符 (没见过本机包就宣称 Up 拒).
- 状态机防跳变: Down 收到 Up 直接拒 (须 Down->Init->Up 握手);
  AdminDown 诊断须 7 且反之; 诊断码只认 0-7, 保留码拒; 本机
  AdminDown 时永不被对端拉起; flap 超 config 上限进 hold-down,
  期间拒绝重新建会话 (防抖动放大/路由震荡).
- 认证真验签: 默认必须 A 位, 只认 meticulous SHA1/MD5 (config
  白名单), Simple Password 明文口令与非 meticulous 默认拒;
  密钥按 RFC5880 形垫入 digest 字段算整包摘要, 常数时间比对,
  key-id 白名单, 序号须落在 (last, last+3*DetectMult] 循环窗内
  防重放; 验签/序号失败不推进序号账 (攻击者烧不掉合法序号).
- 定时协商闸: Detect Mult/Desired Min TX/Required Min RX 区间
  全走 config; 非 Up 状态 Desired Min TX 须 >=1s (RFC 下限, 防
  建会话期洪水); 会话 Up 后改定时参数必须带 Poll 位, 否则拒
  (防对端单方面拉长检测时间掩盖故障); 检测时间真算
  DetectMult * max(本机 Required RX, 对端 Desired TX).
- Poll/Final 纪律: Final 只认本机发过 Poll 的应答, 无 Poll 的
  Final 拒; Poll+Final 同置拒; Poll 应答速率封顶. Demand (D)
  与 Multipoint (M) 默认拒, config 明开才放; C 位与期望不符拒.
- Echo 面: Required Min Echo RX 非零须 config 明开 echo, 否则拒
  (防 echo 放大); echo 包判别符/来源/长度/速率全闸.
- 形状闸: version=1, 长度字段与实际包长逐字节对版, 无认证须
  恰 24B, 有认证须恰 24+AuthLen 且 AuthLen 按类型定长对版,
  尾随拒; Sta 只认 0-3.
- 存活: check_liveness 超检测时间未收到合格包判 Down (诊断 1),
  Demand 模式只认 Poll/Final 超时, 不冒充周期检测.
- 开关非严格 True fail-closed; sellable=0/charging=false 明标.
"""
from __future__ import annotations

import hashlib
import hmac
import ipaddress
import struct
from dataclasses import dataclass, field

STA_ADMIN_DOWN, STA_DOWN, STA_INIT, STA_UP = 0, 1, 2, 3
FLAG_P, FLAG_F, FLAG_C, FLAG_A, FLAG_D, FLAG_M = 0x20, 0x10, 0x08, 0x04, 0x02, 0x01
AUTH_SIMPLE, AUTH_MD5, AUTH_MD5_MET, AUTH_SHA1, AUTH_SHA1_MET = 1, 2, 3, 4, 5
_AUTH_LEN = {AUTH_MD5: 24, AUTH_MD5_MET: 24, AUTH_SHA1: 28, AUTH_SHA1_MET: 28}
_AUTH_DIGEST = {AUTH_MD5: ("md5", 16), AUTH_MD5_MET: ("md5", 16),
                AUTH_SHA1: ("sha1", 20), AUTH_SHA1_MET: ("sha1", 20)}


def _ip_ok(ip):
    try:
        a = ipaddress.ip_address(ip)
    except (ValueError, TypeError):
        return None
    if a.is_unspecified or a.is_multicast or a.is_reserved:
        return None
    return a


def _digest(auth_type, packet_with_key_in_digest_field):
    name, _ = _AUTH_DIGEST[auth_type]
    return hashlib.new(name, packet_with_key_in_digest_field).digest()


def build_packet(*, diag=0, sta=STA_DOWN, flags=0, detect_mult=3,
                 my_disc=0xBFD00002, your_disc=0,
                 desired_tx_us=1_000_000, required_rx_us=300_000,
                 required_echo_rx_us=0, version=1,
                 auth_type=None, auth_key_id=1, auth_seq=1, auth_key=b"",
                 simple_password=None, length_override=None, tail=b""):
    """组 BFD 控制包 (测试/对端模拟用); auth_type 给定则真签名."""
    a_bit = FLAG_A if auth_type is not None else 0
    flags = (flags & ~FLAG_A) | a_bit
    auth = b""
    if auth_type is not None:
        if auth_type == AUTH_SIMPLE:
            pw = simple_password or b""
            auth = struct.pack(">BB", auth_type, 3 + len(pw)) + bytes([auth_key_id]) + pw
        else:
            _, dlen = _AUTH_DIGEST[auth_type]
            key_field = (auth_key or b"")[:dlen].ljust(dlen, b"\x00")
            auth = struct.pack(">BBBBI", auth_type, _AUTH_LEN[auth_type],
                               auth_key_id, 0, auth_seq & 0xFFFFFFFF) + key_field
    length = 24 + len(auth) if length_override is None else length_override
    hdr = struct.pack(">BBBBIIIII", ((version & 7) << 5) | (diag & 31),
                      ((sta & 3) << 6) | (flags & 0x3F),
                      detect_mult & 0xFF, length & 0xFF,
                      my_disc & 0xFFFFFFFF, your_disc & 0xFFFFFFFF,
                      desired_tx_us & 0xFFFFFFFF, required_rx_us & 0xFFFFFFFF,
                      required_echo_rx_us & 0xFFFFFFFF)
    pkt = hdr + auth
    if auth_type in _AUTH_DIGEST:
        d = _digest(auth_type, pkt)
        pkt = pkt[:32] + d
    return pkt + tail


def parse_packet(data):
    if not isinstance(data, (bytes, bytearray)) or len(data) < 24:
        raise ValueError("short_packet")
    data = bytes(data)
    b0, b1, detect_mult, length = data[0], data[1], data[2], data[3]
    my_disc, your_disc, dtx, rrx, erx = struct.unpack(">IIIII", data[4:24])
    pkt = {"version": b0 >> 5, "diag": b0 & 31, "sta": b1 >> 6,
           "flags": b1 & 0x3F, "detect_mult": detect_mult, "length": length,
           "my_disc": my_disc, "your_disc": your_disc,
           "desired_tx_us": dtx, "required_rx_us": rrx,
           "required_echo_rx_us": erx, "auth": None}
    if length != len(data):
        raise ValueError("length_mismatch")
    if pkt["flags"] & FLAG_A:
        if len(data) < 26:
            raise ValueError("auth_short")
        auth_type, auth_len = data[24], data[25]
        if auth_len < 3 or 24 + auth_len != len(data):
            raise ValueError("auth_length_mismatch")
        auth = {"type": auth_type, "len": auth_len, "key_id": data[26]}
        if auth_type in _AUTH_LEN:
            if auth_len != _AUTH_LEN[auth_type]:
                raise ValueError("auth_len_not_fixed")
            auth["reserved"] = data[27]
            auth["seq"] = struct.unpack(">I", data[28:32])[0]
            auth["digest"] = data[32:]
        pkt["auth"] = auth
    elif len(data) != 24:
        raise ValueError("trailing_without_auth")
    return pkt


@dataclass
class Config:
    enabled: bool = False
    # session_id -> {"interface","peer_ip","local_ip"(可选),
    #   "local_disc","remote_disc"(可选钉死),"mode":"single"|"multi",
    #   "local_state": 起始本机状态,"expected_c": True/False/None}
    sessions: dict = field(default_factory=dict)
    require_auth: bool = True
    allowed_auth_types: tuple = (AUTH_SHA1_MET, AUTH_MD5_MET)
    auth_keys: dict = field(default_factory=dict)   # key_id -> bytes(<=16)
    local_desired_tx_us: int = 300_000
    local_required_rx_us: int = 300_000
    min_detect_mult: int = 2
    max_detect_mult: int = 10
    min_interval_us: int = 10_000
    max_interval_us: int = 10_000_000
    min_tx_when_not_up_us: int = 1_000_000
    demand_allowed: bool = False
    multipoint_allowed: bool = False
    echo_allowed: bool = False
    max_echo_len: int = 512
    multi_min_ttl: int = 1
    window_s: float = 60.0
    max_packets_per_window: int = 2000
    max_poll_per_window: int = 30
    max_echo_per_window: int = 600
    flap_window_s: float = 60.0
    max_flaps_per_window: int = 5
    hold_down_s: float = 30.0
    demand_poll_timeout_s: float = 5.0


@dataclass
class _State:
    local_state: int = STA_DOWN
    remote_disc: int | None = None
    last_auth_seq: int | None = None
    poll_outstanding: bool = False
    poll_sent_at: float | None = None
    last_ok_at: float | None = None
    detection_time_us: int | None = None
    tx_interval_us: int | None = None
    last_timers: tuple | None = None
    packet_times: list = field(default_factory=list)
    poll_times: list = field(default_factory=list)
    echo_times: list = field(default_factory=list)
    flap_times: list = field(default_factory=list)
    hold_down_until: float = 0.0
    demand: bool = False


class BfdGate:
    sellable = 0
    charging = False

    def __init__(self, cfg: Config):
        self.cfg = cfg
        self._st = {}
        for sid, s in (cfg.sessions or {}).items():
            self._st[sid] = _State(
                local_state=s.get("local_state", STA_DOWN),
                remote_disc=s.get("remote_disc"))

    # ---- 运维动作 (对端重启/人工恢复, 不自动) ----
    def reset_session(self, sid):
        s = self.cfg.sessions[sid]
        self._st[sid] = _State(local_state=s.get("local_state", STA_DOWN),
                               remote_disc=s.get("remote_disc"))
        return {"ok": True, "session": sid, "local_state": self._st[sid].local_state}

    def note_poll_sent(self, sid, now):
        st = self._st[sid]
        st.poll_outstanding = True
        st.poll_sent_at = now
        return {"ok": True, "session": sid}

    def _reject(self, reason, sid=None):
        return {"ok": False, "reason": reason, "session": sid,
                "sellable": 0, "charging": False}

    def check_packet(self, sid, meta, data, now):
        cfg = self.cfg
        if cfg.enabled is not True:
            return self._reject("disabled", sid)
        sess = (cfg.sessions or {}).get(sid)
        if not sess:
            return self._reject("unknown_session", sid)
        st = self._st[sid]
        # ---- 传输面钉死 ----
        if meta.get("interface") != sess.get("interface"):
            return self._reject("interface_mismatch", sid)
        peer = _ip_ok(sess.get("peer_ip"))
        src = _ip_ok(meta.get("src_ip"))
        if peer is None or src is None or src != peer:
            return self._reject("peer_mismatch", sid)
        if sess.get("local_ip") is not None:
            dst = _ip_ok(meta.get("dst_ip"))
            if dst is None or dst != _ip_ok(sess["local_ip"]):
                return self._reject("dst_mismatch", sid)
        mode = sess.get("mode", "single")
        if mode == "single":
            if meta.get("dst_port") != 3784:
                return self._reject("dst_port_mismatch", sid)
            if meta.get("ttl") != 255:
                return self._reject("gtsm_ttl_not_255", sid)
        elif mode == "multi":
            if meta.get("dst_port") != 4784:
                return self._reject("dst_port_mismatch", sid)
            ttl = meta.get("ttl")
            if not isinstance(ttl, int) or ttl < cfg.multi_min_ttl or ttl > 255:
                return self._reject("ttl_out_of_range", sid)
        else:
            return self._reject("bad_session_mode", sid)
        src_port = meta.get("src_port")
        if not isinstance(src_port, int) or not (49152 <= src_port <= 65535):
            return self._reject("src_port_out_of_range", sid)
        # ---- 形状闸 ----
        try:
            pkt = parse_packet(data)
        except ValueError as e:
            return self._reject(str(e), sid)
        if pkt["version"] != 1:
            return self._reject("bad_version", sid)
        if pkt["diag"] > 7:
            return self._reject("reserved_diag", sid)
        if (pkt["sta"] == STA_ADMIN_DOWN) != (pkt["diag"] == 7):
            return self._reject("admin_down_diag_mismatch", sid)
        flags = pkt["flags"]
        if flags & FLAG_P and flags & FLAG_F:
            return self._reject("poll_and_final", sid)
        if flags & FLAG_M and not cfg.multipoint_allowed:
            return self._reject("multipoint_not_allowed", sid)
        if flags & FLAG_D and not cfg.demand_allowed:
            return self._reject("demand_not_allowed", sid)
        expected_c = sess.get("expected_c")
        if expected_c is not None and bool(flags & FLAG_C) != bool(expected_c):
            return self._reject("c_bit_mismatch", sid)
        if pkt["required_echo_rx_us"] and not cfg.echo_allowed:
            return self._reject("echo_not_allowed", sid)
        # ---- 判别符 ----
        local_disc = sess.get("local_disc")
        if not local_disc:
            return self._reject("local_disc_not_configured", sid)
        if pkt["my_disc"] == 0:
            return self._reject("my_disc_zero", sid)
        if pkt["my_disc"] == local_disc:
            return self._reject("my_disc_is_ours", sid)
        if st.remote_disc is not None and pkt["my_disc"] != st.remote_disc:
            return self._reject("remote_disc_changed", sid)
        if pkt["your_disc"] not in (0, local_disc):
            return self._reject("your_disc_mismatch", sid)
        if pkt["sta"] in (STA_INIT, STA_UP) and pkt["your_disc"] != local_disc:
            return self._reject("init_up_without_our_disc", sid)
        # ---- 定时闸 ----
        if not (cfg.min_detect_mult <= pkt["detect_mult"] <= cfg.max_detect_mult):
            return self._reject("detect_mult_out_of_range", sid)
        for v in (pkt["desired_tx_us"], pkt["required_rx_us"]):
            if v and not (cfg.min_interval_us <= v <= cfg.max_interval_us):
                return self._reject("interval_out_of_range", sid)
        if pkt["desired_tx_us"] == 0:
            return self._reject("desired_tx_zero", sid)
        if pkt["required_rx_us"] == 0 and not (flags & FLAG_D):
            return self._reject("required_rx_zero", sid)
        if pkt["sta"] != STA_UP and pkt["desired_tx_us"] < cfg.min_tx_when_not_up_us:
            return self._reject("tx_too_fast_when_not_up", sid)
        timers = (pkt["detect_mult"], pkt["desired_tx_us"],
                  pkt["required_rx_us"], bool(flags & FLAG_D))
        if (st.local_state == STA_UP and st.last_timers is not None
                and pkt["sta"] in (STA_INIT, STA_UP)
                and timers != st.last_timers and not (flags & FLAG_P)):
            return self._reject("timer_change_without_poll", sid)
        # ---- Poll/Final 纪律 ----
        if flags & FLAG_F and not st.poll_outstanding:
            return self._reject("final_without_poll", sid)
        # ---- 状态跳变 ----
        if st.local_state == STA_DOWN and pkt["sta"] == STA_UP:
            return self._reject("up_without_init_handshake", sid)
        if now < st.hold_down_until and pkt["sta"] in (STA_INIT, STA_UP):
            return self._reject("session_hold_down", sid)
        # ---- 认证真验签 ----
        if cfg.require_auth and not (flags & FLAG_A):
            return self._reject("auth_required", sid)
        if flags & FLAG_A:
            auth = pkt["auth"]
            if auth["type"] == AUTH_SIMPLE:
                return self._reject("simple_password_rejected", sid)
            if auth["type"] not in cfg.allowed_auth_types:
                return self._reject("auth_type_not_allowed", sid)
            key = (cfg.auth_keys or {}).get(auth["key_id"])
            if key is None or not isinstance(key, (bytes, bytearray)) \
                    or not (1 <= len(key) <= 16):
                return self._reject("unknown_auth_key", sid)
            if auth.get("reserved") != 0:
                return self._reject("auth_reserved_nonzero", sid)
            _, dlen = _AUTH_DIGEST[auth["type"]]
            signed = bytes(data)[:32] + bytes(key).ljust(dlen, b"\x00")
            if not hmac.compare_digest(_digest(auth["type"], signed),
                                       auth["digest"]):
                return self._reject("auth_digest_mismatch", sid)
            if st.last_auth_seq is not None:
                delta = (auth["seq"] - st.last_auth_seq) & 0xFFFFFFFF
                meticulous = auth["type"] in (AUTH_MD5_MET, AUTH_SHA1_MET)
                lo = 1 if meticulous else 0
                if not (lo <= delta <= 3 * pkt["detect_mult"]):
                    return self._reject("auth_seq_replay_or_gap", sid)
        # ---- 速率 ----
        st.packet_times = [t for t in st.packet_times if now - t < cfg.window_s]
        if len(st.packet_times) >= cfg.max_packets_per_window:
            return self._reject("packet_flood", sid)
        respond_final = bool(flags & FLAG_P)
        if respond_final:
            st.poll_times = [t for t in st.poll_times if now - t < cfg.window_s]
            if len(st.poll_times) >= cfg.max_poll_per_window:
                return self._reject("poll_flood", sid)
        # ---- 接受: 推进账本与状态机 ----
        st.packet_times.append(now)
        if respond_final:
            st.poll_times.append(now)
        if flags & FLAG_A:
            st.last_auth_seq = pkt["auth"]["seq"]
        if st.remote_disc is None:
            st.remote_disc = pkt["my_disc"]
        if flags & FLAG_F:
            st.poll_outstanding = False
            st.poll_sent_at = None
        st.last_timers = timers
        st.demand = bool(flags & FLAG_D)
        st.tx_interval_us = max(cfg.local_desired_tx_us, pkt["required_rx_us"])
        st.detection_time_us = pkt["detect_mult"] * max(
            cfg.local_required_rx_us, pkt["desired_tx_us"])
        st.last_ok_at = now
        prev = st.local_state
        diag_out = 0
        if prev == STA_ADMIN_DOWN:
            new = STA_ADMIN_DOWN
        elif pkt["sta"] == STA_ADMIN_DOWN:
            new, diag_out = STA_DOWN, 3
        elif pkt["sta"] == STA_DOWN:
            if prev == STA_DOWN:
                new = STA_INIT
            elif prev == STA_INIT:
                new = STA_INIT
            else:
                new, diag_out = STA_DOWN, 3
        elif pkt["sta"] in (STA_INIT, STA_UP):
            new = STA_UP
        else:
            new = prev
        if prev == STA_UP and new == STA_DOWN:
            st.flap_times = [t for t in st.flap_times
                             if now - t < cfg.flap_window_s] + [now]
            if len(st.flap_times) > cfg.max_flaps_per_window:
                st.hold_down_until = now + cfg.hold_down_s
        st.local_state = new
        return {"ok": True, "session": sid, "local_state": new,
                "remote_state": pkt["sta"], "diag_out": diag_out,
                "respond_final": respond_final,
                "tx_interval_us": st.tx_interval_us,
                "detection_time_us": st.detection_time_us,
                "hold_down_until": st.hold_down_until,
                "sellable": 0, "charging": False}

    def check_echo(self, sid, meta, payload, now):
        cfg = self.cfg
        if cfg.enabled is not True:
            return self._reject("disabled", sid)
        if not cfg.echo_allowed:
            return self._reject("echo_not_allowed", sid)
        sess = (cfg.sessions or {}).get(sid)
        if not sess:
            return self._reject("unknown_session", sid)
        st = self._st[sid]
        if meta.get("interface") != sess.get("interface") \
                or _ip_ok(meta.get("src_ip")) != _ip_ok(sess.get("peer_ip")):
            return self._reject("peer_mismatch", sid)
        if meta.get("ttl") != 255 and sess.get("mode", "single") == "single":
            return self._reject("gtsm_ttl_not_255", sid)
        if not isinstance(payload, (bytes, bytearray)) \
                or not (4 <= len(payload) <= cfg.max_echo_len):
            return self._reject("echo_length_out_of_range", sid)
        disc = struct.unpack(">I", bytes(payload)[:4])[0]
        if st.remote_disc is None or disc != st.remote_disc:
            return self._reject("echo_disc_mismatch", sid)
        st.echo_times = [t for t in st.echo_times if now - t < cfg.window_s]
        if len(st.echo_times) >= cfg.max_echo_per_window:
            return self._reject("echo_flood", sid)
        st.echo_times.append(now)
        return {"ok": True, "session": sid, "sellable": 0, "charging": False}

    def check_liveness(self, sid, now):
        cfg = self.cfg
        if cfg.enabled is not True:
            return self._reject("disabled", sid)
        st = self._st.get(sid)
        if st is None:
            return self._reject("unknown_session", sid)
        if st.local_state in (STA_ADMIN_DOWN, STA_DOWN):
            return {"ok": True, "session": sid, "local_state": st.local_state,
                    "alive": False}
        if st.demand:
            if st.poll_outstanding and st.poll_sent_at is not None \
                    and now - st.poll_sent_at > cfg.demand_poll_timeout_s:
                st.local_state = STA_DOWN
                return {"ok": True, "session": sid, "local_state": STA_DOWN,
                        "alive": False, "diag_out": 1}
            return {"ok": True, "session": sid, "local_state": st.local_state,
                    "alive": True}
        if st.last_ok_at is not None and st.detection_time_us \
                and now - st.last_ok_at > st.detection_time_us / 1e6:
            st.local_state = STA_DOWN
            st.flap_times = [t for t in st.flap_times
                             if now - t < cfg.flap_window_s] + [now]
            if len(st.flap_times) > cfg.max_flaps_per_window:
                st.hold_down_until = now + cfg.hold_down_s
            return {"ok": True, "session": sid, "local_state": STA_DOWN,
                    "alive": False, "diag_out": 1}
        return {"ok": True, "session": sid, "local_state": st.local_state,
                "alive": True}


# ---------------- 自测 ----------------
_KEY = b"test-key-123456"   # 自测假钥, 非真凭证
_LOCAL_DISC, _REMOTE_DISC = 0xBFD00001, 0xBFD00002


def _cfg(**kw):
    base = dict(enabled=True,
                sessions={"s1": {"interface": "eth0", "peer_ip": "10.0.0.2",
                                 "local_ip": "10.0.0.1",
                                 "local_disc": _LOCAL_DISC,
                                 "remote_disc": _REMOTE_DISC}},
                auth_keys={1: _KEY})
    base.update(kw)
    return Config(**base)


def _meta(**kw):
    m = {"interface": "eth0", "src_ip": "10.0.0.2", "dst_ip": "10.0.0.1",
         "src_port": 49152, "dst_port": 3784, "ttl": 255}
    m.update(kw)
    return m


def _pkt(seq, sta, your=0, **kw):
    kw.setdefault("auth_type", AUTH_SHA1_MET)
    kw.setdefault("auth_key", _KEY)
    kw.setdefault("auth_seq", seq)
    return build_packet(sta=sta, your_disc=your, my_disc=_REMOTE_DISC, **kw)


def _established(cfg=None):
    g = BfdGate(cfg or _cfg())
    assert g.check_packet("s1", _meta(), _pkt(1, STA_DOWN), 100.0)["local_state"] == STA_INIT
    assert g.check_packet("s1", _meta(), _pkt(2, STA_INIT, _LOCAL_DISC), 101.0)["local_state"] == STA_UP
    r = g.check_packet("s1", _meta(), _pkt(3, STA_UP, _LOCAL_DISC), 102.0)
    assert r["ok"] and r["local_state"] == STA_UP, r
    return g


def evolve():
    """变异攻击面: 每路在已建会话上攻击, 全堵才 sealed."""
    attacks = []

    def atk(name, fn):
        attacks.append((name, fn))

    atk("peer_spoof", lambda g: g.check_packet("s1", _meta(src_ip="10.0.0.9"), _pkt(4, STA_UP, _LOCAL_DISC), 103.0))
    atk("iface_spoof", lambda g: g.check_packet("s1", _meta(interface="eth9"), _pkt(4, STA_UP, _LOCAL_DISC), 103.0))
    atk("ttl_not_255", lambda g: g.check_packet("s1", _meta(ttl=254), _pkt(4, STA_UP, _LOCAL_DISC), 103.0))
    atk("wrong_dst_port", lambda g: g.check_packet("s1", _meta(dst_port=4784), _pkt(4, STA_UP, _LOCAL_DISC), 103.0))
    atk("low_src_port", lambda g: g.check_packet("s1", _meta(src_port=3784), _pkt(4, STA_UP, _LOCAL_DISC), 103.0))
    atk("no_auth", lambda g: g.check_packet("s1", _meta(), build_packet(sta=STA_UP, your_disc=_LOCAL_DISC, my_disc=_REMOTE_DISC), 103.0))
    atk("simple_pw", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, auth_type=AUTH_SIMPLE, simple_password=b"pw"), 103.0))
    atk("non_meticulous", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, auth_type=AUTH_SHA1), 103.0))
    atk("bad_key", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, auth_key=b"wrong-key-12345"), 103.0))
    atk("unknown_key_id", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, auth_key_id=9), 103.0))
    atk("replay_seq", lambda g: g.check_packet("s1", _meta(), _pkt(3, STA_UP, _LOCAL_DISC), 103.0))
    atk("seq_gap", lambda g: g.check_packet("s1", _meta(), _pkt(99, STA_UP, _LOCAL_DISC), 103.0))
    atk("disc_hijack", lambda g: g.check_packet("s1", _meta(), build_packet(sta=STA_UP, your_disc=_LOCAL_DISC, my_disc=0xDEAD, auth_type=AUTH_SHA1_MET, auth_key=_KEY, auth_seq=4), 103.0))
    atk("your_disc_wrong", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, 0x1234), 103.0))
    atk("your_disc_zero_up", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, 0), 103.0))
    atk("reserved_diag", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, diag=9), 103.0))
    atk("bad_version", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, version=0), 103.0))
    atk("length_lie", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, length_override=24), 103.0))
    atk("trailing", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, tail=b"XX"), 103.0))
    atk("detect_mult_1", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, detect_mult=1), 103.0))
    atk("timer_change_no_poll", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, desired_tx_us=5_000_000), 103.0))
    atk("final_without_poll", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, flags=FLAG_F), 103.0))
    atk("poll_and_final", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, flags=FLAG_P | FLAG_F), 103.0))
    atk("demand_not_allowed", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, flags=FLAG_D), 103.0))
    atk("multipoint", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, flags=FLAG_M), 103.0))
    atk("echo_not_allowed", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, required_echo_rx_us=300_000), 103.0))
    atk("admin_diag_mismatch", lambda g: g.check_packet("s1", _meta(), _pkt(4, STA_ADMIN_DOWN, _LOCAL_DISC, diag=0), 103.0))
    atk("fast_tx_not_up", lambda g: BfdGate(_cfg()).check_packet(
        "s1", _meta(), _pkt(1, STA_DOWN, 0, desired_tx_us=50_000), 100.0))
    atk("up_without_init", lambda g: BfdGate(_cfg()).check_packet(
        "s1", _meta(), _pkt(1, STA_UP, _LOCAL_DISC), 100.0))
    leaked = []
    for name, fn in attacks:
        r = fn(_established())
        if r.get("ok"):
            leaked.append(name)
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked, "sellable": 0, "charging": False}


def selftest():
    n = 0
    # 1 握手 Down->Init->Up + 检测时间真算 3*max(300k,1s)=3s
    g = _established()
    assert g.check_liveness("s1", 104.0)["alive"] is True
    n += 1
    # 2 超检测时间判 Down 诊断1
    r = g.check_liveness("s1", 106.0)
    assert r["local_state"] == STA_DOWN and r["diag_out"] == 1, r
    n += 1
    # 3 合法续包 + Poll 应答 Final
    g = _established()
    r = g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC, flags=FLAG_P), 103.0)
    assert r["ok"] and r["respond_final"] is True, r
    n += 1
    # 4 本机 Poll 后 Final 合法
    g.note_poll_sent("s1", 103.5)
    r = g.check_packet("s1", _meta(), _pkt(5, STA_UP, _LOCAL_DISC, flags=FLAG_F), 104.0)
    assert r["ok"], r
    n += 1
    # 5 改定时带 Poll 合法, 检测时间随之真算
    r = g.check_packet("s1", _meta(), _pkt(6, STA_UP, _LOCAL_DISC, flags=FLAG_P,
                                           desired_tx_us=500_000), 105.0)
    assert r["ok"] and r["detection_time_us"] == 3 * 500_000, r
    n += 1
    # 6 对端 Down 拉下会话
    r = g.check_packet("s1", _meta(), _pkt(7, STA_DOWN, _LOCAL_DISC), 106.0)
    assert r["ok"] and r["local_state"] == STA_DOWN and r["diag_out"] == 3, r
    n += 1
    # 7 攻击不烧序号: 坏包后合法 seq4 仍过
    g = _established()
    assert not g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC,
                                                  auth_key=b"wrong-key-12345"), 103.0)["ok"]
    assert g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC), 103.1)["ok"]
    n += 1
    # 8 MD5 meticulous 也可 (config 白名单内)
    g = _established()
    assert g.check_packet("s1", _meta(), _pkt(4, STA_UP, _LOCAL_DISC,
                                              auth_type=AUTH_MD5_MET), 103.0)["ok"]
    n += 1
    # 9 flap 阻尼: 上限改 config=1, 两次拉下后 hold-down 拒 Init
    cfg = _cfg(max_flaps_per_window=1, hold_down_s=30.0)
    g = _established(cfg)
    seq = 4
    for t in (103.0, 110.0):
        assert g.check_packet("s1", _meta(), _pkt(seq, STA_DOWN, _LOCAL_DISC), t)["ok"]
        seq += 1
        if t == 103.0:
            assert g.check_packet("s1", _meta(), _pkt(seq, STA_INIT, _LOCAL_DISC), t + 1)["local_state"] == STA_UP
            seq += 1
    r = g.check_packet("s1", _meta(), _pkt(seq, STA_INIT, _LOCAL_DISC), 111.0)
    assert not r["ok"] and r["reason"] == "session_hold_down", r
    n += 1
    # 10 多跳模式: 4784 + TTL 下限 config
    cfg = _cfg(sessions={"s1": {"interface": "eth0", "peer_ip": "10.0.0.2",
                                "local_disc": _LOCAL_DISC,
                                "remote_disc": _REMOTE_DISC, "mode": "multi"}},
               multi_min_ttl=200)
    g = BfdGate(cfg)
    assert g.check_packet("s1", _meta(dst_port=4784, ttl=250),
                          _pkt(1, STA_DOWN), 100.0)["ok"]
    assert not g.check_packet("s1", _meta(dst_port=4784, ttl=100),
                              _pkt(2, STA_INIT, _LOCAL_DISC), 101.0)["ok"]
    n += 1
    # 11 echo 明开后判别符对版放行, 错判别符拒
    g = _established(_cfg(echo_allowed=True))
    good = struct.pack(">I", _REMOTE_DISC) + b"echo"
    assert g.check_echo("s1", _meta(), good, 103.0)["ok"]
    assert not g.check_echo("s1", _meta(), struct.pack(">I", 0xDEAD) + b"echo", 103.0)["ok"]
    n += 1
    # 12 开关非严格 True fail-closed + 未知会话拒
    assert not BfdGate(_cfg(enabled=1)).check_packet(
        "s1", _meta(), _pkt(1, STA_DOWN), 100.0)["ok"]
    assert not _established().check_packet(
        "nope", _meta(), _pkt(4, STA_UP, _LOCAL_DISC), 103.0)["ok"]
    n += 1
    # 13 reset 后对端新判别符可重学 (运维动作)
    cfg = _cfg(sessions={"s1": {"interface": "eth0", "peer_ip": "10.0.0.2",
                                "local_disc": _LOCAL_DISC}})
    g = BfdGate(cfg)
    assert g.check_packet("s1", _meta(), _pkt(1, STA_DOWN), 100.0)["ok"]
    new_disc_pkt = build_packet(sta=STA_DOWN, my_disc=0xBFD00099,
                                auth_type=AUTH_SHA1_MET, auth_key=_KEY, auth_seq=2)
    assert not g.check_packet("s1", _meta(), new_disc_pkt, 101.0)["ok"]
    g.reset_session("s1")
    new_disc_pkt = build_packet(sta=STA_DOWN, my_disc=0xBFD00099,
                                auth_type=AUTH_SHA1_MET, auth_key=_KEY, auth_seq=1)
    assert g.check_packet("s1", _meta(), new_disc_pkt, 102.0)["ok"]
    n += 1
    # 14 组包-解析往返对版
    p = parse_packet(_pkt(7, STA_INIT, _LOCAL_DISC, flags=FLAG_P))
    assert p["sta"] == STA_INIT and p["my_disc"] == _REMOTE_DISC \
        and p["auth"]["seq"] == 7 and p["length"] == 24 + 28, p
    n += 1
    # 15 进化面全堵
    ev = evolve()
    assert ev["sealed"] and ev["leaked"] == [], ev
    n += 1
    print(f"bfd_code selftest {n}/{n} PASS evolve {ev['attacks']} attacks "
          f"sealed leaked=0 sellable=0 charging=false")
    return 0


if __name__ == "__main__":
    raise SystemExit(selftest())
