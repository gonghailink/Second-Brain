#!/usr/bin/env python3
"""单向链路 (UDLD) 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

堵死面 (Cisco UDLD 单向链路检测, 名单/阈值全走 config 不写死):
- 对端钉死: 本机端口 -> 对端 device-id + port-id + 源 MAC 精确
  白名单, 无白名单 fail-closed; 本机 device-id 冒充 (环回/自环/
  串话) 拒; 同一对端端口出现在两条本机链路 (克隆/错接) 拒.
- 双向只认回声对版: 对端 probe 的 Echo TLV 必须精确含本机
  device-id + 本机 port-id 才判 bidirectional; 无回声/回声是
  别人/只对一半 = 单向嫌疑, 永不冒充双向放行. Echo 条目数
  封顶、未知条目/重复条目拒 (邻居缓存投毒堵死).
- 模式纪律: normal 只标记不 errdisable; aggressive 连续 miss
  达 config 上限即 errdisable 锁死, flush 帧不许自动解锁,
  恢复须 config 稳定 probe 数对版 (或人工, config 明开).
- 帧形状闸: dst 须 01:00:0c:cc:cc:cc, LLC/SNAP OUI 00:00:0c
  PID 0x0111, version=1, opcode 只认 probe/echo/flush, flags
  保留位须零, IP 校验和真算对版, TLV 长度逐项走界/单例重复
  拒/尾随只许零填充; 源 MAC 单播且与钉死对版.
- 定时对版: message-interval/timeout TLV 须在 config 区间且
  timeout > interval, 与本机配置不一致超容差拒 (防对端单方面
  拉长超时掩盖单向); sequence 单调防重放 (回绕只认近上限).
- 速率: 每端口 PDU 滑动窗封顶 (UDLD flood), flush 速率单独
  封顶; 超时未收到合格 probe 判单向 (check_liveness), 不许
  继续当双向用.
- 开关非严格 True fail-closed; sellable=0/charging=false 明标.
"""
from __future__ import annotations

import struct
from dataclasses import dataclass, field

UDLD_DST = "01:00:0c:cc:cc:cc"
SNAP_OUI = b"\x00\x00\x0c"
SNAP_PID = 0x0111
OP_PROBE, OP_ECHO, OP_FLUSH = 1, 2, 3
FLAG_RTY = 0x01
TLV_DEVICE, TLV_PORT, TLV_ECHO = 1, 2, 3
TLV_INTERVAL, TLV_TIMEOUT, TLV_NAME, TLV_SEQ = 4, 5, 6, 7
_SINGLETONS = {TLV_DEVICE, TLV_PORT, TLV_INTERVAL, TLV_TIMEOUT,
               TLV_NAME, TLV_SEQ}


def _norm_mac(mac):
    if not isinstance(mac, str):
        return None
    parts = mac.strip().lower().replace("-", ":").split(":")
    if len(parts) != 6:
        return None
    try:
        vals = [int(p, 16) for p in parts]
    except ValueError:
        return None
    if any(v > 255 or len(p) > 2 for v, p in zip(vals, parts)):
        return None
    return ":".join(f"{v:02x}" for v in vals)


def _mac_bytes(mac):
    return bytes(int(p, 16) for p in mac.split(":"))


def _is_unicast(mac):
    return mac is not None and not (int(mac[:2], 16) & 1) \
        and mac != "00:00:00:00:00:00"


def _checksum(data: bytes) -> int:
    if len(data) % 2:
        data += b"\x00"
    s = sum(struct.unpack(f">{len(data)//2}H", data))
    while s >> 16:
        s = (s & 0xFFFF) + (s >> 16)
    return (~s) & 0xFFFF


@dataclass
class Config:
    enabled: bool = False
    our_device_id: str = ""          # 本机 device-id (通常机箱 MAC 串)
    our_device_name: str = ""
    # 本机端口 -> {"device": 对端device-id, "port": 对端port-id,
    #              "mac": 对端源MAC, "name": 对端名(可选),
    #              "our_port": 本机port-id(回声对版用)}
    neighbors: dict = field(default_factory=dict)
    mode: str = "aggressive"         # normal|aggressive
    message_interval: int = 15       # 秒, 对端须对版 (容差内)
    timeout: int = 45
    interval_tolerance: int = 0
    min_interval: int = 1
    max_interval: int = 90
    max_timeout: int = 300
    max_misses: int = 3              # aggressive 连续 miss 锁死
    recovery_probes: int = 3         # 解锁须连续合格 probe 数
    allow_flush_recovery: bool = False
    max_echo_entries: int = 8
    window_s: int = 60
    max_pdu_per_window: int = 30
    max_flush_per_window: int = 3
    max_name_len: int = 64
    max_id_len: int = 64


@dataclass
class PortState:
    last_seq: int | None = None
    last_ok_at: float | None = None   # 最近双向对版时刻
    last_seen_at: float | None = None
    misses: int = 0
    errdisabled: bool = False
    recovery_streak: int = 0
    pdu_times: list = field(default_factory=list)
    flush_times: list = field(default_factory=list)


class UdldGate:
    sellable = 0
    charging = False

    def __init__(self, cfg: Config):
        self.cfg = cfg
        self.state: dict[str, PortState] = {}

    # ---- 帧组包/解析 (线缆面) ----
    def build_frame(self, src_mac, opcode, device_id, port_id,
                    echo=(), interval=None, timeout=None, name="",
                    seq=None, flags=0):
        cfg = self.cfg
        tlvs = b""
        def tlv(t, v):
            return struct.pack(">HH", t, len(v) + 4) + v
        tlvs += tlv(TLV_DEVICE, device_id.encode())
        tlvs += tlv(TLV_PORT, port_id.encode())
        for dev, port in echo:
            tlvs += tlv(TLV_ECHO, f"{dev}/{port}".encode())
        tlvs += tlv(TLV_INTERVAL,
                    struct.pack(">I", cfg.message_interval
                                if interval is None else interval))
        tlvs += tlv(TLV_TIMEOUT,
                    struct.pack(">I", cfg.timeout
                                if timeout is None else timeout))
        if name:
            tlvs += tlv(TLV_NAME, name.encode())
        if seq is not None:
            tlvs += tlv(TLV_SEQ, struct.pack(">I", seq))
        hdr = struct.pack(">BBBBH", 1, opcode, flags, 0, 0)
        csum = _checksum(hdr + tlvs)
        hdr = struct.pack(">BBBBH", 1, opcode, flags, 0, csum)
        payload = b"\xaa\xaa\x03" + SNAP_OUI + struct.pack(">H", SNAP_PID) \
            + hdr + tlvs
        return _mac_bytes(UDLD_DST) + _mac_bytes(_norm_mac(src_mac)) \
            + struct.pack(">H", len(payload)) + payload

    def parse_frame(self, frame: bytes):
        """返回 dict 或 (None, reason). 严格走界."""
        if not isinstance(frame, (bytes, bytearray)) or len(frame) < 14 + 8 + 6:
            return None, "frame_too_short"
        dst = ":".join(f"{b:02x}" for b in frame[0:6])
        src = ":".join(f"{b:02x}" for b in frame[6:12])
        length = struct.unpack(">H", frame[12:14])[0]
        if length > 1500:
            return None, "not_8023_length"
        payload = bytes(frame[14:14 + length])
        if len(payload) < length:
            return None, "truncated"
        if payload[:3] != b"\xaa\xaa\x03" or payload[3:6] != SNAP_OUI \
                or struct.unpack(">H", payload[6:8])[0] != SNAP_PID:
            return None, "snap_mismatch"
        pdu = payload[8:]
        if len(pdu) < 6:
            return None, "pdu_too_short"
        version, opcode, flags, reserved, csum = \
            struct.unpack(">BBBBH", pdu[:6])
        if _checksum(pdu) != 0:
            return None, "checksum_bad"
        tlvs, off, seen = {}, 6, set()
        echo = []
        while off < len(pdu):
            if set(pdu[off:]) <= {0}:      # 零填充尾
                break
            if off + 4 > len(pdu):
                return None, "tlv_truncated"
            t, ln = struct.unpack(">HH", pdu[off:off + 4])
            if ln < 4 or off + ln > len(pdu):
                return None, "tlv_length_bad"
            val = pdu[off + 4:off + ln]
            if t in _SINGLETONS:
                if t in seen:
                    return None, "tlv_duplicate"
                seen.add(t)
                tlvs[t] = val
            elif t == TLV_ECHO:
                echo.append(val)
            else:
                return None, "tlv_unknown"
            off += ln
        def _s(b):
            try:
                return b.decode("ascii")
            except (UnicodeDecodeError, AttributeError):
                return None
        out = {"dst": dst, "src": src, "version": version,
               "opcode": opcode, "flags": flags, "reserved": reserved,
               "device_id": _s(tlvs.get(TLV_DEVICE, b"")),
               "port_id": _s(tlvs.get(TLV_PORT, b"")),
               "name": _s(tlvs.get(TLV_NAME, b"")) or "",
               "echo": [_s(e) for e in echo]}
        for key, t in (("interval", TLV_INTERVAL),
                       ("timeout", TLV_TIMEOUT), ("seq", TLV_SEQ)):
            raw = tlvs.get(t)
            if raw is None:
                out[key] = None
            elif len(raw) != 4:
                return None, f"{key}_length_bad"
            else:
                out[key] = struct.unpack(">I", raw)[0]
        return out, ""

    # ---- 判定面 ----
    def check(self, our_port: str, frame: bytes, now: float):
        """返回 (verdict, reason). verdict: bidirectional|unidirectional|
        errdisabled|rejected."""
        cfg = self.cfg
        if cfg.enabled is not True:
            return "rejected", "disabled_fail_closed"
        if cfg.mode not in ("normal", "aggressive"):
            return "rejected", "mode_bad"
        if not cfg.our_device_id or not cfg.neighbors:
            return "rejected", "no_whitelist_fail_closed"
        pin = cfg.neighbors.get(our_port)
        if pin is None:
            return "rejected", "port_not_whitelisted"
        # 克隆检测: 同一对端 device/port 钉在两条本机链路
        for other, op in cfg.neighbors.items():
            if other != our_port and op.get("device") == pin.get("device") \
                    and op.get("port") == pin.get("port"):
                return "rejected", "neighbor_cloned_on_two_links"
        st = self.state.setdefault(our_port, PortState())
        # 速率闸 (坏帧也计数? 不: 先解析形状, 伪造不消耗合法预算,
        # 但洪水本身按到达计数防 CPU 耗尽 -> 单独用到达窗)
        st.pdu_times = [t for t in st.pdu_times if now - t < cfg.window_s]
        if len(st.pdu_times) >= cfg.max_pdu_per_window:
            return "rejected", "pdu_flood"
        st.pdu_times.append(now)

        msg, err = self.parse_frame(frame)
        if msg is None:
            return "rejected", err
        if msg["dst"] != UDLD_DST:
            return "rejected", "dst_mismatch"
        if not _is_unicast(msg["src"]):
            return "rejected", "src_not_unicast"
        if msg["src"] != _norm_mac(pin.get("mac", "")):
            return "rejected", "src_mac_not_pinned"
        if msg["version"] != 1:
            return "rejected", "version_bad"
        if msg["opcode"] not in (OP_PROBE, OP_ECHO, OP_FLUSH):
            return "rejected", "opcode_bad"
        if msg["flags"] & ~FLAG_RTY or msg["reserved"] != 0:
            return "rejected", "flags_reserved_nonzero"
        dev, port = msg["device_id"], msg["port_id"]
        if not dev or not port or len(dev) > cfg.max_id_len \
                or len(port) > cfg.max_id_len:
            return "rejected", "id_bad"
        if dev == cfg.our_device_id:
            return "rejected", "self_device_spoof_loopback"
        if dev != pin.get("device") or port != pin.get("port"):
            return "rejected", "neighbor_not_pinned_miswire"
        if pin.get("name") and msg["name"] != pin["name"]:
            return "rejected", "neighbor_name_mismatch"
        if len(msg["name"]) > cfg.max_name_len:
            return "rejected", "name_too_long"
        # 定时对版
        iv, to = msg["interval"], msg["timeout"]
        if iv is None or to is None:
            return "rejected", "timing_tlv_missing"
        if not (cfg.min_interval <= iv <= cfg.max_interval) \
                or to > cfg.max_timeout or to <= iv:
            return "rejected", "timing_out_of_bounds"
        if abs(iv - cfg.message_interval) > cfg.interval_tolerance \
                or abs(to - cfg.timeout) > cfg.interval_tolerance:
            return "rejected", "timing_not_agreed"
        # sequence 单调防重放
        seq = msg["seq"]
        if seq is not None and st.last_seq is not None:
            if seq == st.last_seq:
                return "rejected", "seq_replay"
            if seq < st.last_seq and not (st.last_seq > 0xFFFFFF00
                                          and seq < 0x100):
                return "rejected", "seq_rollback"
        # Echo 条目卫生
        echo = msg["echo"]
        if len(echo) > cfg.max_echo_entries:
            return "rejected", "echo_too_many"
        if len(set(echo)) != len(echo) or any(e is None for e in echo):
            return "rejected", "echo_duplicate_or_bad"
        known = {f"{cfg.our_device_id}/{pin.get('our_port', our_port)}"}
        for p in cfg.neighbors.values():
            known.add(f"{p.get('device')}/{p.get('port')}")
        if any(e not in known for e in echo):
            return "rejected", "echo_unknown_neighbor_poison"

        if msg["opcode"] == OP_FLUSH:
            st.flush_times = [t for t in st.flush_times
                              if now - t < cfg.window_s]
            if len(st.flush_times) >= cfg.max_flush_per_window:
                return "rejected", "flush_flood"
            st.flush_times.append(now)
            if st.errdisabled and not cfg.allow_flush_recovery:
                return "errdisabled", "flush_does_not_unlock"
            st.misses, st.recovery_streak = 0, 0
            if cfg.allow_flush_recovery:
                st.errdisabled = False
            return "unidirectional", "flush_cache_cleared_not_bidirectional"

        # 双向判定: 回声必须精确含本机 device/our_port
        ours = f"{cfg.our_device_id}/{pin.get('our_port', our_port)}"
        if seq is not None:
            st.last_seq = seq
        st.last_seen_at = now
        if ours not in echo:
            st.misses += 1
            st.recovery_streak = 0
            if cfg.mode == "aggressive" and st.misses >= cfg.max_misses:
                st.errdisabled = True
                return "errdisabled", "unidirectional_aggressive_lock"
            return "unidirectional", "no_echo_of_us_single_direction"
        # 回声对版
        st.misses = 0
        if st.errdisabled:
            st.recovery_streak += 1
            if st.recovery_streak < cfg.recovery_probes:
                return "errdisabled", "recovering_needs_stable_probes"
            st.errdisabled = False
            st.recovery_streak = 0
        st.last_ok_at = now
        return "bidirectional", "echo_matches_us"

    def check_liveness(self, our_port: str, now: float):
        """超时未见双向对版 -> 单向/锁死, 不许继续当双向."""
        cfg = self.cfg
        if cfg.enabled is not True:
            return "rejected", "disabled_fail_closed"
        st = self.state.get(our_port)
        if st is None or st.last_ok_at is None:
            return "unidirectional", "never_seen_bidirectional"
        if st.errdisabled:
            return "errdisabled", "locked"
        if now - st.last_ok_at > cfg.timeout:
            if cfg.mode == "aggressive":
                st.errdisabled = True
                return "errdisabled", "probe_timeout_aggressive_lock"
            return "unidirectional", "probe_timeout"
        return "bidirectional", "within_timeout"


def _cfg(**kw):
    base = dict(enabled=True, our_device_id="aa:bb:cc:00:00:01",
                our_device_name="sw-us",
                neighbors={"Gi1/0/1": {"device": "aa:bb:cc:00:00:02",
                                       "port": "Gi1/0/24",
                                       "mac": "00:11:22:33:44:55",
                                       "name": "sw-peer",
                                       "our_port": "Gi1/0/1"}})
    base.update(kw)
    return Config(**base)


def _probe(gate, seq=1, echo=(("aa:bb:cc:00:00:01", "Gi1/0/1"),), **kw):
    return gate.build_frame("00:11:22:33:44:55", OP_PROBE,
                            "aa:bb:cc:00:00:02", "Gi1/0/24",
                            echo=echo, name="sw-peer", seq=seq, **kw)


def evolve():
    """变异攻击面: 全堵 sealed, leaked=0 才算过."""
    attacks = []

    def atk(name, fn):
        g = UdldGate(_cfg())
        try:
            verdict, _ = fn(g)
        except Exception:
            verdict = "rejected"
        attacks.append((name, verdict != "bidirectional"))

    atk("no_echo_unidirectional", lambda g: g.check(
        "Gi1/0/1", _probe(g, echo=()), 0))
    atk("echo_of_other", lambda g: g.check(
        "Gi1/0/1", _probe(g, echo=(("aa:bb:cc:00:00:02", "Gi1/0/24"),)), 0))
    atk("echo_wrong_our_port", lambda g: g.check(
        "Gi1/0/1", _probe(g, echo=(("aa:bb:cc:00:00:01", "Gi1/0/9"),)), 0))
    atk("self_spoof", lambda g: g.check("Gi1/0/1", g.build_frame(
        "00:11:22:33:44:55", OP_PROBE, "aa:bb:cc:00:00:01", "Gi1/0/1",
        echo=(("aa:bb:cc:00:00:01", "Gi1/0/1"),), seq=1), 0))
    atk("miswire_neighbor", lambda g: g.check("Gi1/0/1", g.build_frame(
        "00:11:22:33:44:55", OP_PROBE, "aa:bb:cc:00:00:99", "Gi1/0/24",
        echo=(("aa:bb:cc:00:00:01", "Gi1/0/1"),), seq=1), 0))
    atk("src_mac_spoof", lambda g: g.check("Gi1/0/1", g.build_frame(
        "00:11:22:33:44:66", OP_PROBE, "aa:bb:cc:00:00:02", "Gi1/0/24",
        echo=(("aa:bb:cc:00:00:01", "Gi1/0/1"),), name="sw-peer",
        seq=1), 0))
    atk("unknown_port", lambda g: g.check("Gi1/0/2", _probe(g), 0))
    atk("timing_stretched", lambda g: g.check(
        "Gi1/0/1", _probe(g, interval=15, timeout=300), 0))
    atk("timeout_le_interval", lambda g: g.check(
        "Gi1/0/1", _probe(g, interval=45, timeout=45), 0))
    atk("echo_poison_unknown", lambda g: g.check("Gi1/0/1", _probe(
        g, echo=(("aa:bb:cc:00:00:01", "Gi1/0/1"),
                 ("de:ad:be:ef:00:01", "Gi0/1"))), 0))
    atk("echo_duplicate", lambda g: g.check("Gi1/0/1", _probe(
        g, echo=(("aa:bb:cc:00:00:01", "Gi1/0/1"),) * 2), 0))
    atk("bad_checksum", lambda g: g.check(
        "Gi1/0/1", _probe(g)[:-1] + bytes([_probe(g)[-1] ^ 1]), 0))
    atk("reserved_flags", lambda g: g.check(
        "Gi1/0/1", _probe(g, flags=0x80), 0))
    atk("name_mismatch", lambda g: g.check("Gi1/0/1", g.build_frame(
        "00:11:22:33:44:55", OP_PROBE, "aa:bb:cc:00:00:02", "Gi1/0/24",
        echo=(("aa:bb:cc:00:00:01", "Gi1/0/1"),), name="sw-evil",
        seq=1), 0))

    def replay(g):
        g.check("Gi1/0/1", _probe(g, seq=5), 0)
        return g.check("Gi1/0/1", _probe(g, seq=5), 1)
    atk("seq_replay", replay)

    def rollback(g):
        g.check("Gi1/0/1", _probe(g, seq=5), 0)
        return g.check("Gi1/0/1", _probe(g, seq=4), 1)
    atk("seq_rollback", rollback)

    def aggressive_lock(g):
        v = None
        for i in range(3):
            v = g.check("Gi1/0/1", _probe(g, seq=i + 1, echo=()), i)
        return v
    atk("aggressive_miss_lock", aggressive_lock)

    def flush_unlock(g):
        for i in range(3):
            g.check("Gi1/0/1", _probe(g, seq=i + 1, echo=()), i)
        return g.check("Gi1/0/1", g.build_frame(
            "00:11:22:33:44:55", OP_FLUSH, "aa:bb:cc:00:00:02",
            "Gi1/0/24", name="sw-peer", seq=9), 5)
    atk("flush_does_not_unlock", flush_unlock)

    def flood(g):
        v = None
        for i in range(40):
            v = g.check("Gi1/0/1", _probe(g, seq=i + 1), 0)
        return v
    atk("pdu_flood", flood)

    def timeout_lock(g):
        g.check("Gi1/0/1", _probe(g, seq=1), 0)
        return g.check_liveness("Gi1/0/1", 1000)
    atk("liveness_timeout_lock", timeout_lock)

    leaked = [n for n, sealed in attacks if not sealed]
    return {"attacks": len(attacks), "sealed": len(attacks) - len(leaked),
            "leaked": leaked}


def selftest():
    n = ok = 0

    def t(cond, label):
        nonlocal n, ok
        n += 1
        ok += bool(cond)
        if not cond:
            print("FAIL", label)

    g = UdldGate(_cfg())
    t(g.check("Gi1/0/1", _probe(g, seq=1), 0)[0] == "bidirectional",
      "legit bidirectional")
    t(g.check_liveness("Gi1/0/1", 10)[0] == "bidirectional", "liveness ok")
    t(g.check_liveness("Gi1/0/1", 1000)[0] == "errdisabled",
      "aggressive timeout locks")

    g = UdldGate(_cfg(mode="normal"))
    for i in range(5):
        v, _ = g.check("Gi1/0/1", _probe(g, seq=i + 1, echo=()), i)
    t(v == "unidirectional", "normal mode marks not locks")
    t(g.check_liveness("Gi1/0/1", 1000)[0] == "unidirectional",
      "normal timeout unidirectional")

    # aggressive 锁后恢复须连续稳定 probe
    g = UdldGate(_cfg())
    for i in range(3):
        g.check("Gi1/0/1", _probe(g, seq=i + 1, echo=()), i)
    t(g.check("Gi1/0/1", _probe(g, seq=4), 10)[0] == "errdisabled",
      "recovery streak 1")
    t(g.check("Gi1/0/1", _probe(g, seq=5), 11)[0] == "errdisabled",
      "recovery streak 2")
    t(g.check("Gi1/0/1", _probe(g, seq=6), 12)[0] == "bidirectional",
      "recovery streak 3 unlocks")

    # config 不写死: 改 max_misses / interval 对版随之变
    g = UdldGate(_cfg(max_misses=1))
    t(g.check("Gi1/0/1", _probe(g, echo=()), 0)[0] == "errdisabled",
      "config max_misses=1")
    g = UdldGate(_cfg(message_interval=7, timeout=21))
    t(g.check("Gi1/0/1", _probe(g), 0)[0] == "bidirectional",
      "config interval agreed")
    g2 = UdldGate(_cfg())
    t(g2.check("Gi1/0/1", _probe(g), 0)[0] == "rejected",
      "interval mismatch rejected")

    # 开关/白名单 fail-closed
    t(UdldGate(_cfg(enabled=False)).check(
        "Gi1/0/1", _probe(g), 0)[0] == "rejected", "disabled")
    t(UdldGate(_cfg(enabled=1)).check(
        "Gi1/0/1", _probe(g), 0)[0] == "rejected", "enabled not strict")
    t(UdldGate(_cfg(neighbors={})).check(
        "Gi1/0/1", _probe(g), 0)[0] == "rejected", "no whitelist")

    # 克隆邻居
    nb = {"Gi1/0/1": dict(_cfg().neighbors["Gi1/0/1"]),
          "Gi1/0/2": dict(_cfg().neighbors["Gi1/0/1"])}
    g = UdldGate(_cfg(neighbors=nb))
    t(g.check("Gi1/0/1", _probe(g), 0)[1] ==
      "neighbor_cloned_on_two_links", "cloned neighbor")

    # 组包-解析往返
    g = UdldGate(_cfg())
    msg, err = g.parse_frame(_probe(g, seq=42))
    t(err == "" and msg["device_id"] == "aa:bb:cc:00:00:02"
      and msg["seq"] == 42 and msg["opcode"] == OP_PROBE, "roundtrip")

    ev = evolve()
    t(ev["leaked"] == [], f"evolve sealed {ev}")
    print(f"udld selftest {ok}/{n} evolve {ev['sealed']}/{ev['attacks']} "
          f"leaked={len(ev['leaked'])} sellable=0 charging=false")
    return 0 if ok == n else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
