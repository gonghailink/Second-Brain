#!/usr/bin/env python3
"""CDP 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

堵死面 (Cisco Discovery Protocol, 名单/阈值全走 config 不写死):
- 端口信任闸: CDP 只许出现在 config 可信互联口, 用户/边缘口收到
  CDP 即违规拒 (信息泄漏+邻居冒充, 同 BPDU guard 形); 无可信口
  名单 fail-closed. 开关非严格 True fail-closed.
- 邻居钉死: device-id -> {platform, port-id, capabilities 允许掩码,
  management 地址, native VLAN, VTP domain, duplex} 精确对版,
  未知设备/平台掉包/端口串话全拒; 同一 device-id 出现在两条
  本机端口 (克隆冒充) 拒, 端口上邻居更换次数封顶后阻尼.
- 帧形状闸: dst 须 01:00:0c:cc:cc:cc, LLC/SNAP OUI 00:00:0c
  PID 0x2000, 源 MAC 须单播; version 只认 config 允许集 (v1 降级
  默认拒), holdtime(TTL) 上下限走 config, 校验和 (ones-complement)
  真算对版, 篡改拒.
- TLV 严格走界: type/length 逐项走界, length 含头 4B 且 >=4,
  截断/尾随垃圾拒; 单例 TLV 重复拒; 未知 TLV 默认拒 (config
  明列才放, 防夹带); 字符串 TLV 须可打印 ASCII 无控制符/NUL,
  长度封顶 (device-id/platform/version/port-id/vtp 各走 config).
- 能力冒充堵死: capabilities 位只许落在该邻居允许掩码内
  (主机冒充 switch/router/phone 拒), 未知能力位拒.
- 一致性对版: native VLAN 须与本机口对版 (VLAN hopping 前兆),
  duplex 须与本机口对版 (双工不匹配), VTP domain 须对版,
  management 地址须钉死对版, addresses TLV 地址数封顶且协议
  形状走界, power consumption 上限走 config (PoE 冒充耗电),
  MTU 上限走 config, voice VLAN 只许 config 明列值.
- 信息泄漏面: software version TLV 长度封顶, config 可关死
  (forbid_version_tlv) 防版本指纹外泄.
- 速率/存活: 每端口 PDU 滑动窗封顶 (CDP flood), holdtime 到期
  判邻居失效 (check_liveness), 失效后不许继续当可信邻居.
"""
from __future__ import annotations

import struct
from dataclasses import dataclass, field

CDP_DST = "01:00:0c:cc:cc:cc"
SNAP_OUI = b"\x00\x00\x0c"
SNAP_PID = 0x2000
# TLV types
T_DEVICE, T_ADDR, T_PORT, T_CAPS, T_VERSION, T_PLATFORM = 1, 2, 3, 4, 5, 6
T_VTP, T_NATIVE_VLAN, T_DUPLEX = 9, 10, 11
T_VOICE_VLAN, T_POWER, T_MTU, T_MGMT_ADDR = 14, 16, 17, 20
SINGLETONS = {T_DEVICE, T_PORT, T_CAPS, T_VERSION, T_PLATFORM,
              T_VTP, T_NATIVE_VLAN, T_DUPLEX, T_VOICE_VLAN, T_POWER,
              T_MTU}
STRING_TLVS = {T_DEVICE, T_PORT, T_VERSION, T_PLATFORM, T_VTP}
# capability bits
CAP_ROUTER, CAP_TBRIDGE, CAP_SRBRIDGE, CAP_SWITCH = 0x01, 0x02, 0x04, 0x08
CAP_HOST, CAP_IGMP, CAP_REPEATER, CAP_PHONE = 0x10, 0x20, 0x40, 0x80
CAP_KNOWN = 0xFF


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
    # 可信互联口: port -> {"native_vlan": int, "duplex": str}
    trusted_ports: dict = field(default_factory=dict)
    # 邻居钉死: device_id -> {platform, port_id, caps_mask, mgmt,
    #                          native_vlan, vtp_domain, duplex}
    neighbors: dict = field(default_factory=dict)
    allowed_versions: tuple = (2,)          # v1 降级默认拒
    min_holdtime: int = 10
    max_holdtime: int = 255
    allowed_unknown_tlvs: frozenset = frozenset()
    max_device_len: int = 64
    max_platform_len: int = 64
    max_version_len: int = 128
    max_port_len: int = 64
    max_vtp_len: int = 32
    forbid_version_tlv: bool = False
    max_addresses: int = 8
    max_power_mw: int = 15400               # PoE 802.3af 上限, 走 config
    max_mtu: int = 9216
    allowed_voice_vlans: frozenset = frozenset()
    window_s: int = 60
    max_pdu_per_window: int = 10            # CDP 默认 60s 一发, 10/min 宽松
    max_neighbor_changes: int = 3
    change_window_s: int = 300


@dataclass
class Verdict:
    ok: bool
    reasons: list = field(default_factory=list)


class CdpGate:
    def __init__(self, cfg: Config):
        self.cfg = cfg
        self._pdu_times = {}       # port -> [ts]
        self._port_neighbor = {}   # port -> device_id
        self._device_port = {}     # device_id -> port
        self._changes = {}         # port -> [ts]
        self._last_seen = {}       # port -> (ts, holdtime)

    # ---- frame build/parse (往返对版, 自测与真实帧同路) ----
    @staticmethod
    def build_frame(src_mac, version, holdtime, tlvs):
        """tlvs: [(type, value_bytes)]; 返回完整以太帧 bytes."""
        body = b"".join(struct.pack(">HH", t, len(v) + 4) + v
                        for t, v in tlvs)
        hdr = struct.pack(">BBH", version, holdtime, 0)
        csum = _checksum(hdr + body)
        hdr = struct.pack(">BBH", version, holdtime, csum)
        payload = hdr + body
        llc_snap = b"\xaa\xaa\x03" + SNAP_OUI + struct.pack(">H", SNAP_PID)
        dst = bytes(int(x, 16) for x in CDP_DST.split(":"))
        src = bytes(int(x, 16) for x in _norm_mac(src_mac).split(":"))
        length = len(llc_snap) + len(payload)
        return dst + src + struct.pack(">H", length) + llc_snap + payload

    def parse_frame(self, frame: bytes):
        """返回 (pdu_dict, reasons); 形状坏 reasons 非空."""
        r = []
        if not isinstance(frame, (bytes, bytearray)) or len(frame) < 14 + 8 + 4:
            return None, ["frame_too_short"]
        frame = bytes(frame)
        dst = ":".join(f"{b:02x}" for b in frame[0:6])
        src = ":".join(f"{b:02x}" for b in frame[6:12])
        if dst != CDP_DST:
            r.append("bad_dst")
        if frame[6] & 0x01:
            r.append("src_multicast")
        if src == "00:00:00:00:00:00":
            r.append("src_zero")
        length = struct.unpack(">H", frame[12:14])[0]
        if length > 1500:
            r.append("not_8023_length")     # CDP 走 802.3 length, 非 ethertype
        body = frame[14:14 + length] if length <= len(frame) - 14 else b""
        if len(body) < 8 + 4:
            return None, r + ["truncated"]
        if body[0:3] != b"\xaa\xaa\x03" or body[3:6] != SNAP_OUI:
            r.append("bad_llc_snap")
        if struct.unpack(">H", body[6:8])[0] != SNAP_PID:
            r.append("bad_snap_pid")
        payload = body[8:]
        version, holdtime, csum = struct.unpack(">BBH", payload[0:4])
        if _checksum(payload) != 0:
            r.append("bad_checksum")
        tlvs, off, seen = [], 4, set()
        while off < len(payload):
            if off + 4 > len(payload):
                # 只许零填充尾随
                if any(payload[off:]):
                    r.append("trailing_garbage")
                break
            t, ln = struct.unpack(">HH", payload[off:off + 4])
            if ln < 4 or off + ln > len(payload):
                r.append("tlv_length_out_of_bounds")
                break
            if t in SINGLETONS and t in seen:
                r.append(f"duplicate_tlv_{t}")
            seen.add(t)
            tlvs.append((t, payload[off + 4:off + ln]))
            off += ln
        return {"src_mac": src, "version": version,
                "holdtime": holdtime, "tlvs": tlvs}, r

    # ---- 主判定 ----
    def check(self, port, frame: bytes, now: float) -> Verdict:
        cfg, reasons = self.cfg, []
        if cfg.enabled is not True:
            return Verdict(False, ["disabled_fail_closed"])
        if port not in cfg.trusted_ports:
            return Verdict(False, ["untrusted_port_cdp_violation"])
        if not cfg.neighbors:
            return Verdict(False, ["no_neighbor_whitelist_fail_closed"])
        pdu, reasons = self.parse_frame(frame)
        if pdu is None:
            return Verdict(False, reasons)
        if pdu["version"] not in cfg.allowed_versions:
            reasons.append("version_downgrade")
        if not (cfg.min_holdtime <= pdu["holdtime"] <= cfg.max_holdtime):
            reasons.append("holdtime_out_of_bounds")

        fields = {}
        for t, v in pdu["tlvs"]:
            if t in STRING_TLVS:
                caps = {T_DEVICE: cfg.max_device_len,
                        T_PORT: cfg.max_port_len,
                        T_VERSION: cfg.max_version_len,
                        T_PLATFORM: cfg.max_platform_len,
                        T_VTP: cfg.max_vtp_len}[t]
                if len(v) > caps:
                    reasons.append(f"string_tlv_{t}_too_long")
                if any(b < 0x20 or b > 0x7E for b in v):
                    reasons.append(f"string_tlv_{t}_nonprintable")
                fields[t] = v.decode("ascii", "replace")
            elif t == T_CAPS:
                if len(v) != 4:
                    reasons.append("caps_bad_length")
                else:
                    fields[t] = struct.unpack(">I", v)[0]
            elif t in (T_NATIVE_VLAN, T_VOICE_VLAN):
                if len(v) != 2:
                    reasons.append(f"vlan_tlv_{t}_bad_length")
                else:
                    fields[t] = struct.unpack(">H", v)[0]
            elif t == T_DUPLEX:
                if len(v) != 1 or v[0] not in (0, 1):
                    reasons.append("duplex_bad_value")
                else:
                    fields[t] = "full" if v[0] == 1 else "half"
            elif t == T_POWER:
                if len(v) != 2:
                    reasons.append("power_bad_length")
                else:
                    fields[t] = struct.unpack(">H", v)[0]
                    if fields[t] > cfg.max_power_mw:
                        reasons.append("power_over_cap")
            elif t == T_MTU:
                if len(v) != 4:
                    reasons.append("mtu_bad_length")
                else:
                    fields[t] = struct.unpack(">I", v)[0]
                    if fields[t] > cfg.max_mtu or fields[t] < 64:
                        reasons.append("mtu_out_of_bounds")
            elif t in (T_ADDR, T_MGMT_ADDR):
                addrs, err = self._parse_addresses(v)
                if err:
                    reasons.append(err)
                fields[t] = addrs
            elif t not in cfg.allowed_unknown_tlvs:
                reasons.append(f"unknown_tlv_{t}")
        if cfg.forbid_version_tlv and T_VERSION in fields:
            reasons.append("version_tlv_forbidden_info_leak")
        for req in (T_DEVICE, T_PORT, T_CAPS, T_PLATFORM):
            if req not in fields:
                reasons.append(f"missing_tlv_{req}")

        dev = fields.get(T_DEVICE)
        pin = cfg.neighbors.get(dev) if dev else None
        if dev and pin is None:
            reasons.append("unknown_neighbor")
        if pin is not None:
            if fields.get(T_PLATFORM) != pin.get("platform"):
                reasons.append("platform_mismatch")
            if fields.get(T_PORT) != pin.get("port_id"):
                reasons.append("port_id_mismatch")
            caps = fields.get(T_CAPS, 0)
            if caps & ~CAP_KNOWN:
                reasons.append("caps_unknown_bits")
            if caps & ~pin.get("caps_mask", 0):
                reasons.append("caps_not_allowed_for_neighbor")
            if pin.get("native_vlan") is not None and \
                    fields.get(T_NATIVE_VLAN) != pin["native_vlan"]:
                reasons.append("native_vlan_mismatch")
            if pin.get("vtp_domain") is not None and \
                    fields.get(T_VTP) != pin["vtp_domain"]:
                reasons.append("vtp_domain_mismatch")
            if pin.get("duplex") is not None and \
                    fields.get(T_DUPLEX) != pin["duplex"]:
                reasons.append("duplex_mismatch")
            if pin.get("mgmt") is not None:
                mgmt = fields.get(T_MGMT_ADDR) or fields.get(T_ADDR) or []
                if pin["mgmt"] not in mgmt:
                    reasons.append("mgmt_address_mismatch")
        # 本机口一致性 (native vlan / duplex 与本机配置对版)
        local = cfg.trusted_ports[port]
        if local.get("native_vlan") is not None and \
                T_NATIVE_VLAN in fields and \
                fields[T_NATIVE_VLAN] != local["native_vlan"]:
            reasons.append("native_vlan_vs_local_mismatch")
        if local.get("duplex") is not None and T_DUPLEX in fields and \
                fields[T_DUPLEX] != local["duplex"]:
            reasons.append("duplex_vs_local_mismatch")
        if T_VOICE_VLAN in fields and \
                fields[T_VOICE_VLAN] not in cfg.allowed_voice_vlans:
            reasons.append("voice_vlan_not_allowed")

        # 克隆/串话: 同一 device 已钉在别的本机口
        if dev and self._device_port.get(dev) not in (None, port):
            reasons.append("device_on_multiple_ports_clone")
        # 速率闸 (坏包也计数? 不: 只对形状过关的计数, 防伪造锁死合法)
        if not reasons:
            times = [t for t in self._pdu_times.get(port, [])
                     if now - t < cfg.window_s]
            if len(times) >= cfg.max_pdu_per_window:
                reasons.append("pdu_flood")
            else:
                times.append(now)
                self._pdu_times[port] = times
        # 邻居更换阻尼
        if not reasons and dev:
            prev = self._port_neighbor.get(port)
            if prev is not None and prev != dev:
                ch = [t for t in self._changes.get(port, [])
                      if now - t < cfg.change_window_s]
                if len(ch) >= cfg.max_neighbor_changes:
                    reasons.append("neighbor_flap_damped")
                else:
                    ch.append(now)
                    self._changes[port] = ch
            if not reasons:
                if prev is not None and prev != dev:
                    self._device_port.pop(prev, None)
                self._port_neighbor[port] = dev
                self._device_port[dev] = port
                self._last_seen[port] = (now, pdu["holdtime"])
        return Verdict(not reasons, reasons)

    def _parse_addresses(self, v: bytes):
        """addresses TLV: u32 count, 每项 proto_len+proto+addr_len(u16)+addr."""
        if len(v) < 4:
            return [], "addresses_truncated"
        count = struct.unpack(">I", v[0:4])[0]
        if count > self.cfg.max_addresses:
            return [], "too_many_addresses"
        off, out = 4, []
        for _ in range(count):
            if off + 1 > len(v):
                return [], "addresses_truncated"
            plen = v[off]
            off += 1
            if plen == 0 or off + plen + 2 > len(v):
                return [], "addresses_truncated"
            proto = v[off:off + plen]
            off += plen
            alen = struct.unpack(">H", v[off:off + 2])[0]
            off += 2
            if alen == 0 or off + alen > len(v):
                return [], "addresses_truncated"
            addr = v[off:off + alen]
            off += alen
            # IPv4: proto 0xCC (NLPID), addr 4B
            if proto == b"\xcc" and alen == 4:
                out.append(".".join(str(b) for b in addr))
            else:
                out.append(addr.hex())
        if off != len(v):
            return [], "addresses_trailing"
        return out, None

    def check_liveness(self, port, now: float) -> bool:
        seen = self._last_seen.get(port)
        if seen is None:
            return False
        ts, hold = seen
        return now - ts <= hold


def _addr_tlv(ips):
    out = struct.pack(">I", len(ips))
    for ip in ips:
        out += b"\x01\xcc" + struct.pack(">H", 4) + \
            bytes(int(x) for x in ip.split("."))
    return out


def _good_tlvs(over=None):
    d = {
        T_DEVICE: b"SW-CORE-01",
        T_ADDR: _addr_tlv(["10.0.0.2"]),
        T_PORT: b"GigabitEthernet0/1",
        T_CAPS: struct.pack(">I", CAP_SWITCH | CAP_IGMP),
        T_VERSION: b"IOS 15.2",
        T_PLATFORM: b"cisco WS-C3560",
        T_VTP: b"corp",
        T_NATIVE_VLAN: struct.pack(">H", 1),
        T_DUPLEX: b"\x01",
        T_MGMT_ADDR: _addr_tlv(["10.0.0.2"]),
    }
    d.update(over or {})
    return [(t, v) for t, v in d.items() if v is not None]


def _cfg(**over):
    base = dict(
        enabled=True,
        trusted_ports={"Gi0/24": {"native_vlan": 1, "duplex": "full"}},
        neighbors={"SW-CORE-01": {
            "platform": "cisco WS-C3560",
            "port_id": "GigabitEthernet0/1",
            "caps_mask": CAP_SWITCH | CAP_IGMP,
            "mgmt": "10.0.0.2", "native_vlan": 1,
            "vtp_domain": "corp", "duplex": "full"}},
    )
    base.update(over)
    return Config(**base)


def _frame(tlvs=None, version=2, holdtime=180, src="00:11:22:33:44:55"):
    return CdpGate.build_frame(src, version, holdtime,
                               tlvs if tlvs is not None else _good_tlvs())


def evolve():
    """变异攻击全堵 sealed, leaked=0 才算过."""
    attacks = []

    def atk(name, fn):
        attacks.append((name, fn))

    atk("edge_port", lambda g: g.check("Gi0/1", _frame(), 0))
    atk("unknown_neighbor", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs({T_DEVICE: b"EVIL"})), 0))
    atk("platform_spoof", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs({T_PLATFORM: b"fake"})), 0))
    atk("port_spoof", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs({T_PORT: b"Gi0/9"})), 0))
    atk("caps_router_claim", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs(
             {T_CAPS: struct.pack(">I", CAP_SWITCH | CAP_ROUTER)})), 0))
    atk("caps_unknown_bit", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs(
             {T_CAPS: struct.pack(">I", CAP_SWITCH | 0x100)})), 0))
    atk("native_vlan_hop", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs(
             {T_NATIVE_VLAN: struct.pack(">H", 99)})), 0))
    atk("duplex_mismatch", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs({T_DUPLEX: b"\x00"})), 0))
    atk("vtp_mismatch", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs({T_VTP: b"evil"})), 0))
    atk("mgmt_spoof", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs(
             {T_MGMT_ADDR: _addr_tlv(["10.0.0.99"])})), 0))
    atk("v1_downgrade", lambda g: g.check(
        "Gi0/24", _frame(version=1), 0))
    atk("holdtime_zero", lambda g: g.check(
        "Gi0/24", _frame(holdtime=0), 0))
    atk("unknown_tlv_smuggle", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs() + [(99, b"payload")]), 0))
    atk("duplicate_device_tlv", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs() + [(T_DEVICE, b"SW-CORE-01")]), 0))
    atk("power_over_cap", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs(
             {T_POWER: struct.pack(">H", 60000)})), 0))
    atk("voice_vlan_unlisted", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs(
             {T_VOICE_VLAN: struct.pack(">H", 200)})), 0))
    atk("mtu_huge", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs(
             {T_MTU: struct.pack(">I", 99999)})), 0))
    atk("device_ctrl_chars", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs({T_DEVICE: b"SW\x00CORE"})), 0))
    atk("missing_caps", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs({T_CAPS: None})), 0))
    atk("too_many_addrs", lambda g: g.check(
        "Gi0/24", _frame(_good_tlvs(
             {T_ADDR: _addr_tlv([f"10.0.0.{i}" for i in range(20)])})), 0))

    def tampered(g):
        f = bytearray(_frame())
        f[-1] ^= 0xFF
        return g.check("Gi0/24", bytes(f), 0)
    atk("checksum_tamper", tampered)

    def truncated(g):
        return g.check("Gi0/24", _frame()[:30], 0)
    atk("truncated_frame", truncated)

    def bad_dst(g):
        f = bytearray(_frame())
        f[0] = 0xFF
        return g.check("Gi0/24", bytes(f), 0)
    atk("bad_dst_mac", bad_dst)

    def flood(g):
        last = None
        for i in range(15):
            last = g.check("Gi0/24", _frame(), float(i))
        return last
    atk("pdu_flood", flood)

    leaked = []
    for name, fn in attacks:
        v = fn(CdpGate(_cfg()))
        if v.ok:
            leaked.append(name)
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked}


def selftest():
    n = ok = 0

    def t(cond, label):
        nonlocal n, ok
        n += 1
        if cond:
            ok += 1
        else:
            print(f"FAIL {label}")

    g = CdpGate(_cfg())
    t(g.check("Gi0/24", _frame(), 0).ok, "legit_neighbor_passes")
    t(g.check_liveness("Gi0/24", 100), "liveness_within_holdtime")
    t(not g.check_liveness("Gi0/24", 1000), "liveness_expired")
    t(not CdpGate(_cfg(enabled=False)).check("Gi0/24", _frame(), 0).ok,
      "disabled_fail_closed")
    t(not CdpGate(_cfg(enabled=1)).check("Gi0/24", _frame(), 0).ok,
      "enabled_not_strict_true")
    t(not CdpGate(_cfg(neighbors={})).check("Gi0/24", _frame(), 0).ok,
      "no_whitelist_fail_closed")
    # config 不写死: 抬 power 上限后放行, 关死 version TLV 后拒
    t(CdpGate(_cfg(max_power_mw=60000)).check(
        "Gi0/24", _frame(_good_tlvs(
             {T_POWER: struct.pack(">H", 60000)})), 0).ok,
      "power_cap_config")
    t(not CdpGate(_cfg(forbid_version_tlv=True)).check(
        "Gi0/24", _frame(), 0).ok, "version_tlv_forbid_config")
    t(CdpGate(_cfg(allowed_voice_vlans=frozenset({200}))).check(
        "Gi0/24", _frame(_good_tlvs(
             {T_VOICE_VLAN: struct.pack(">H", 200)})), 0).ok,
      "voice_vlan_config")
    # 克隆: 同设备出现在第二可信口拒
    cfg2 = _cfg(trusted_ports={
        "Gi0/24": {"native_vlan": 1, "duplex": "full"},
        "Gi0/23": {"native_vlan": 1, "duplex": "full"}})
    g2 = CdpGate(cfg2)
    t(g2.check("Gi0/24", _frame(), 0).ok, "clone_first_ok")
    t(not g2.check("Gi0/23", _frame(), 1).ok, "clone_second_rejected")
    # 往返解析对版
    pdu, reasons = CdpGate(_cfg()).parse_frame(_frame())
    t(pdu and not reasons and pdu["version"] == 2
      and pdu["holdtime"] == 180, "frame_roundtrip")
    ev = evolve()
    t(ev["sealed"], f"evolve_sealed {ev}")
    print(f"cdp_code selftest {ok}/{n} evolve {ev['attacks']} attacks "
          f"leaked={len(ev['leaked'])} sellable=0 charging=false")
    return 0 if ok == n else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
