#!/usr/bin/env python3
"""LLDP 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

堵死面 (IEEE 802.1AB 邻居发现, 阈值/名单全走 config 不写死):
- 邻居钉死: 入口端口 -> (chassis-id, port-id) 精确钉死, 或 chassis
  白名单; 无钉死无白名单 fail-closed. 冒充已钉死邻居一律拒.
- 帧形闸: 目的 MAC 只认 LLDP 组播 01:80:c2:00:00:0e, ethertype
  只认 0x88cc; 源 MAC 不许零/广播/组播; chassis 子型为 MAC 时
  必须与源 MAC 对版.
- TLV 严格走界: 前三件必备且顺序 chassis(1)/port(2)/TTL(3),
  单例 TLV 重复拒, 长度越界/个数封顶/尾随非零拒, End(0) 必备
  且长度 0. 未知标准 TLV 默认拒, 组织专用 TLV(127) 只认 config
  OUI 白名单, 防 MED/DCBX/VLAN/供电等夹带改配置.
- TTL 纪律: 上下限走 config; TTL=0 是关机通告, 默认拒, config
  明开且身份与已登记邻居对版才放并摘除登记, 防伪造关机抹邻居.
- 能力宣称: capabilities enabled 必须是 supported 子集, 且只许
  config 允许的能力位 (默认只许 station), 冒充 router/bridge 拒.
- 管理地址: 默认拒出现; config 明开后地址须落在允许网段,
  元数据/回环/组播/未指定地址永拒, 防管理面投毒引流.
- 字符串: system name/description/port 描述只许可打印 ASCII,
  长度封顶, 控制字符/分隔符注入拒 (日志/界面注入面).
- 身份冲突与抖动: 同一入口端口在保持期内换邻居身份拒,
  每端口邻居数封顶, 身份翻转次数封顶.
- 速率: 每端口/每 chassis 滑动窗封顶 (LLDP flood), 伪造坏帧
  不消耗合法预算 (身份与形闸全过后才计窗).
"""
from __future__ import annotations

import ipaddress
import struct
from dataclasses import dataclass, field

LLDP_DST = "01:80:c2:00:00:0e"
LLDP_ETHERTYPE = 0x88CC
BROADCAST_MAC = "ff:ff:ff:ff:ff:ff"
ZERO_MAC = "00:00:00:00:00:00"

# capabilities 位 (802.1AB Table 8-4)
CAP_BITS = {
    0x0001: "other", 0x0002: "repeater", 0x0004: "bridge",
    0x0008: "wlan_ap", 0x0010: "router", 0x0020: "telephone",
    0x0040: "docsis", 0x0080: "station", 0x0100: "cvlan",
    0x0200: "svlan", 0x0400: "tpmr",
}
SINGLETON_TLVS = {1, 2, 3, 5, 6, 7}
KNOWN_TLVS = {0, 1, 2, 3, 4, 5, 6, 7, 8, 127}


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
    if any(v < 0 or v > 255 or len(p) > 2 for v, p in zip(vals, parts)):
        return None
    return ":".join(f"{v:02x}" for v in vals)


def _mac_bytes(mac):
    return bytes(int(p, 16) for p in mac.split(":"))


def _mac_bad(mac):
    if mac in (ZERO_MAC, BROADCAST_MAC):
        return True
    return bool(int(mac[:2], 16) & 1)


def _fmt_id(subtype, value: bytes):
    if subtype == 4 and len(value) == 6:  # MAC
        return "mac:" + ":".join(f"{b:02x}" for b in value)
    try:
        return f"s{subtype}:" + value.decode("ascii")
    except UnicodeDecodeError:
        return f"s{subtype}:" + value.hex()


@dataclass
class Config:
    enabled: bool = False
    pinned: dict = field(default_factory=dict)   # ingress_port -> (chassis_id, port_id)
    allowed_chassis: frozenset = frozenset()     # chassis_id 白名单
    allowed_ingress_ports: frozenset = frozenset()  # 空=fail-closed
    allowed_chassis_subtypes: frozenset = frozenset({4, 7})
    allowed_port_subtypes: frozenset = frozenset({3, 5, 7})
    require_src_mac_match: bool = True
    min_ttl_s: int = 5
    max_ttl_s: int = 300
    allow_shutdown: bool = False                 # TTL=0 关机通告
    max_frame_bytes: int = 1518
    max_tlvs: int = 32
    max_org_tlvs: int = 4
    allowed_org_ouis: frozenset = frozenset()    # bytes(3), 空=全拒
    allow_unknown_tlv: bool = False
    allowed_capabilities: frozenset = frozenset({"station"})
    allow_mgmt_addr: bool = False
    allowed_mgmt_networks: tuple = ()            # CIDR, 明开时必填
    max_string_len: int = 64
    identity_hold_s: int = 300
    max_neighbors_per_port: int = 1
    max_flaps_per_port: int = 3
    window_s: int = 60
    max_per_port_window: int = 30
    max_per_chassis_window: int = 60


@dataclass
class State:
    neighbors: dict = field(default_factory=dict)      # (port,chassis,portid)->expires
    port_identity: dict = field(default_factory=dict)  # port->(chassis,portid,expires)
    flaps: dict = field(default_factory=dict)          # port->count
    hits_port: dict = field(default_factory=dict)
    hits_chassis: dict = field(default_factory=dict)


def parse_frame(frame: bytes):
    """严格解析以太帧 -> dict 或 (None, reason)."""
    if not isinstance(frame, (bytes, bytearray)) or len(frame) < 14:
        return None, "frame_too_short"
    dst = ":".join(f"{b:02x}" for b in frame[0:6])
    src = ":".join(f"{b:02x}" for b in frame[6:12])
    ethertype = struct.unpack(">H", frame[12:14])[0]
    body = bytes(frame[14:])
    tlvs = []
    off = 0
    seen_end = False
    while off < len(body):
        if seen_end:
            if any(body[off:]):  # End 后只许零填充
                return None, "trailing_after_end"
            break
        if off + 2 > len(body):
            return None, "tlv_header_overrun"
        hdr = struct.unpack(">H", body[off:off + 2])[0]
        ttype, tlen = hdr >> 9, hdr & 0x1FF
        off += 2
        if off + tlen > len(body):
            return None, "tlv_value_overrun"
        value = body[off:off + tlen]
        off += tlen
        tlvs.append((ttype, value))
        if ttype == 0:
            if tlen != 0:
                return None, "end_tlv_nonzero_len"
            seen_end = True
    if not seen_end:
        return None, "missing_end_tlv"
    return {"dst": dst, "src": src, "ethertype": ethertype, "tlvs": tlvs}, None


def _string_ok(value: bytes, cfg: Config):
    if len(value) > cfg.max_string_len:
        return False
    # 只许空格到 ~ 的可打印 ASCII; 控制字符/DEL/高位字节全拒
    return all(0x20 <= b <= 0x7E for b in value)


def _prune(state: State, now: float):
    state.neighbors = {k: v for k, v in state.neighbors.items() if v > now}
    state.port_identity = {k: v for k, v in state.port_identity.items() if v[2] > now}


def _rate_ok(hits: dict, key, now, window, cap):
    lst = [t for t in hits.get(key, []) if now - t < window]
    hits[key] = lst
    return len(lst) < cap


def check(frame: bytes, ingress_port: str, now: float, cfg: Config, state: State):
    """-> (ok, reason). reason='ok'/'shutdown_accepted' 时放行."""
    if cfg.enabled is not True:
        return False, "disabled_fail_closed"
    if ingress_port not in cfg.allowed_ingress_ports:
        return False, "ingress_port_not_allowed"
    if not cfg.pinned and not cfg.allowed_chassis:
        return False, "no_neighbor_allowlist_fail_closed"
    if isinstance(frame, (bytes, bytearray)) and len(frame) > cfg.max_frame_bytes:
        return False, "frame_too_large"
    parsed, err = parse_frame(frame)
    if err:
        return False, err
    if parsed["dst"] != LLDP_DST:
        return False, "dst_not_lldp_multicast"
    if parsed["ethertype"] != LLDP_ETHERTYPE:
        return False, "ethertype_not_lldp"
    src = parsed["src"]
    if _mac_bad(src):
        return False, "src_mac_bad"
    tlvs = parsed["tlvs"]
    if len(tlvs) > cfg.max_tlvs:
        return False, "too_many_tlvs"
    types = [t for t, _ in tlvs]
    if types[:3] != [1, 2, 3]:
        return False, "mandatory_tlvs_missing_or_out_of_order"
    seen = set()
    for t in types:
        if t in SINGLETON_TLVS and t in seen:
            return False, "duplicate_singleton_tlv"
        seen.add(t)
        if t not in KNOWN_TLVS and not cfg.allow_unknown_tlv:
            return False, "unknown_tlv"
    vals = {}
    org_tlvs = []
    mgmt_tlvs = []
    for t, v in tlvs:
        if t == 127:
            org_tlvs.append(v)
        elif t == 8:
            mgmt_tlvs.append(v)
        elif t != 0:
            vals.setdefault(t, v)
    if len(org_tlvs) > cfg.max_org_tlvs:
        return False, "too_many_org_tlvs"
    for v in org_tlvs:
        if len(v) < 4:
            return False, "org_tlv_too_short"
        if v[:3] not in cfg.allowed_org_ouis:
            return False, "org_oui_not_allowed"
    # chassis id
    cv = vals[1]
    if len(cv) < 2:
        return False, "chassis_id_too_short"
    csub, cval = cv[0], cv[1:]
    if csub not in cfg.allowed_chassis_subtypes:
        return False, "chassis_subtype_not_allowed"
    if csub == 4:
        if len(cval) != 6:
            return False, "chassis_mac_bad_len"
        cmac = ":".join(f"{b:02x}" for b in cval)
        if _mac_bad(cmac):
            return False, "chassis_mac_bad"
        if cfg.require_src_mac_match and cmac != src:
            return False, "chassis_mac_src_mismatch"
    elif not _string_ok(cval, cfg) or not cval:
        return False, "chassis_id_bad_string"
    chassis = _fmt_id(csub, cval)
    # port id
    pv = vals[2]
    if len(pv) < 2:
        return False, "port_id_too_short"
    psub, pval = pv[0], pv[1:]
    if psub not in cfg.allowed_port_subtypes:
        return False, "port_subtype_not_allowed"
    if psub == 3:
        if len(pval) != 6:
            return False, "port_mac_bad_len"
        pmac = ":".join(f"{b:02x}" for b in pval)
        if _mac_bad(pmac):
            return False, "port_mac_bad"
    elif not _string_ok(pval, cfg) or not pval:
        return False, "port_id_bad_string"
    port_id = _fmt_id(psub, pval)
    # TTL
    tv = vals[3]
    if len(tv) != 2:
        return False, "ttl_bad_len"
    ttl = struct.unpack(">H", tv)[0]
    # 身份闸 (关机通告也要过身份闸, 防伪造抹邻居)
    pinned = cfg.pinned.get(ingress_port)
    if pinned is not None:
        if (chassis, port_id) != tuple(pinned):
            return False, "pinned_neighbor_mismatch"
    elif chassis not in cfg.allowed_chassis:
        return False, "chassis_not_allowed"
    _prune(state, now)
    if ttl == 0:
        if not cfg.allow_shutdown:
            return False, "shutdown_not_allowed"
        key = (ingress_port, chassis, port_id)
        if key not in state.neighbors:
            return False, "shutdown_unknown_neighbor"
        del state.neighbors[key]
        state.port_identity.pop(ingress_port, None)
        return True, "shutdown_accepted"
    if ttl < cfg.min_ttl_s or ttl > cfg.max_ttl_s:
        return False, "ttl_out_of_range"
    # 可选 TLV 内容闸
    if 4 in vals and not _string_ok(vals[4], cfg):  # port description
        return False, "port_description_bad"
    if 5 in vals and not _string_ok(vals[5], cfg):  # system name
        return False, "system_name_bad"
    if 6 in vals and not _string_ok(vals[6], cfg):  # system description
        return False, "system_description_bad"
    if 7 in vals:  # capabilities
        if len(vals[7]) != 4:
            return False, "capabilities_bad_len"
        supported, enabled = struct.unpack(">HH", vals[7])
        if enabled & ~supported:
            return False, "capabilities_enabled_not_supported"
        for bit, name in CAP_BITS.items():
            if enabled & bit and name not in cfg.allowed_capabilities:
                return False, f"capability_not_allowed:{name}"
        if enabled & ~sum(CAP_BITS):
            return False, "capability_unknown_bit"
    if mgmt_tlvs:
        if not cfg.allow_mgmt_addr:
            return False, "mgmt_addr_not_allowed"
        if not cfg.allowed_mgmt_networks:
            return False, "mgmt_networks_unset_fail_closed"
        for v in mgmt_tlvs:
            # addr_len(1) addr_subtype(1) addr... if_subtype(1) if_num(4) oid_len(1) oid
            if len(v) < 2:
                return False, "mgmt_addr_too_short"
            alen, asub = v[0], v[1]
            if alen < 1 or 2 + (alen - 1) + 6 > len(v):
                return False, "mgmt_addr_overrun"
            addr = v[2:2 + alen - 1]
            if asub == 1 and len(addr) == 4:
                ip = ipaddress.IPv4Address(addr)
            elif asub == 2 and len(addr) == 16:
                ip = ipaddress.IPv6Address(addr)
            else:
                return False, "mgmt_addr_subtype_not_allowed"
            if (ip.is_loopback or ip.is_multicast or ip.is_unspecified
                    or ip.is_link_local or str(ip) == "169.254.169.254"):
                return False, "mgmt_addr_dangerous"
            nets = [ipaddress.ip_network(n) for n in cfg.allowed_mgmt_networks]
            if not any(ip.version == n.version and ip in n for n in nets):
                return False, "mgmt_addr_outside_allowed_networks"
    # 身份冲突/邻居数/翻转
    ident = state.port_identity.get(ingress_port)
    if ident and ident[:2] != (chassis, port_id):
        if state.flaps.get(ingress_port, 0) >= cfg.max_flaps_per_port:
            return False, "identity_flap_cap"
        return False, "port_identity_conflict"
    port_neighbors = {k for k in state.neighbors if k[0] == ingress_port}
    key = (ingress_port, chassis, port_id)
    if key not in port_neighbors and len(port_neighbors) >= cfg.max_neighbors_per_port:
        return False, "too_many_neighbors_on_port"
    # 速率 (形闸+身份全过才计窗, 坏帧不消耗合法预算)
    if not _rate_ok(state.hits_port, ingress_port, now, cfg.window_s, cfg.max_per_port_window):
        return False, "port_rate_cap"
    if not _rate_ok(state.hits_chassis, chassis, now, cfg.window_s, cfg.max_per_chassis_window):
        return False, "chassis_rate_cap"
    state.hits_port[ingress_port].append(now)
    state.hits_chassis[chassis].append(now)
    state.neighbors[key] = now + ttl
    state.port_identity[ingress_port] = (chassis, port_id, now + cfg.identity_hold_s)
    return True, "ok"


# ---- 组帧 (自测/进化攻击样本) ----
def _tlv(ttype, value: bytes):
    return struct.pack(">H", (ttype << 9) | len(value)) + value


def build_frame(src="02:00:00:00:00:01", dst=LLDP_DST, ethertype=LLDP_ETHERTYPE,
                chassis_sub=4, chassis=None, port_sub=5, port=b"Gi1/0/1",
                ttl=120, extra_tlvs=(), order=(1, 2, 3), end=True, pad=0):
    if chassis is None:
        chassis = _mac_bytes(src) if chassis_sub == 4 else b"switch-1"
    parts = {
        1: _tlv(1, bytes([chassis_sub]) + chassis),
        2: _tlv(2, bytes([port_sub]) + port),
        3: _tlv(3, struct.pack(">H", ttl)),
    }
    body = b"".join(parts[t] for t in order)
    body += b"".join(_tlv(t, v) for t, v in extra_tlvs)
    if end:
        body += _tlv(0, b"")
    body += b"\x00" * pad
    return _mac_bytes(dst) + _mac_bytes(src) + struct.pack(">H", ethertype) + body


def _base_cfg(**kw):
    cfg = Config(enabled=True, allowed_ingress_ports=frozenset({"eth0"}),
                 pinned={"eth0": ("mac:02:00:00:00:00:01", "s5:Gi1/0/1")})
    for k, v in kw.items():
        setattr(cfg, k, v)
    return cfg


def evolve():
    """变异攻击面: 每路都必须被堵 (sealed), leaked 必须为 0."""
    attacks = [
        ("dst_not_lldp", build_frame(dst="ff:ff:ff:ff:ff:ff")),
        ("ethertype_cdp_like", build_frame(ethertype=0x2000)),
        ("src_broadcast", build_frame(src=BROADCAST_MAC)),
        ("chassis_src_mismatch", build_frame(chassis=_mac_bytes("02:00:00:00:00:99"))),
        ("pinned_impersonation", build_frame(src="02:00:00:00:00:02")),
        ("port_impersonation", build_frame(port=b"Gi1/0/2")),
        ("ttl_zero_shutdown_forge", build_frame(ttl=0)),
        ("ttl_huge", build_frame(ttl=65535)),
        ("ttl_tiny", build_frame(ttl=1)),
        ("mandatory_out_of_order", build_frame(order=(2, 1, 3))),
        ("missing_end", build_frame(end=False)),
        ("trailing_garbage", build_frame() + b"\xff"),
        ("duplicate_chassis", build_frame(extra_tlvs=[(1, b"\x04" + _mac_bytes("02:00:00:00:00:01"))])),
        ("unknown_tlv", build_frame(extra_tlvs=[(99, b"x")])),
        ("org_tlv_med_smuggle", build_frame(extra_tlvs=[(127, b"\x00\x12\xbb\x01\x01")])),
        ("org_tlv_dcbx_smuggle", build_frame(extra_tlvs=[(127, b"\x00\x1b\x21\x02\x01")])),
        ("capability_router_claim", build_frame(extra_tlvs=[(7, struct.pack(">HH", 0x0090, 0x0010))])),
        ("capability_enabled_unsupported", build_frame(extra_tlvs=[(7, struct.pack(">HH", 0x0080, 0x0090))])),
        ("mgmt_addr_poison", build_frame(extra_tlvs=[(8, bytes([5, 1]) + bytes([169, 254, 169, 254]) + bytes([2]) + struct.pack(">I", 1) + bytes([0]))])),
        ("system_name_injection", build_frame(extra_tlvs=[(5, b"sw\n[system] evil")])),
        ("system_name_too_long", build_frame(extra_tlvs=[(5, b"A" * 200)])),
        ("chassis_subtype_network", build_frame(chassis_sub=5, chassis=b"\x01\x0a\x00\x00\x01")),
        ("tlv_overrun", build_frame()[:-3] + struct.pack(">H", (5 << 9) | 500) + b"ab"),
    ]
    leaked = []
    for name, frame in attacks:
        ok, _ = check(frame, "eth0", 1000.0, _base_cfg(), State())
        if ok:
            leaked.append(name)
    return {"attacks": len(attacks), "leaked": len(leaked), "leaked_names": leaked,
            "sealed": not leaked}


def selftest():
    n = passed = 0

    def t(cond, label):
        nonlocal n, passed
        n += 1
        if cond:
            passed += 1
        else:
            print(f"FAIL {label}")

    cfg, st = _base_cfg(), State()
    ok, r = check(build_frame(), "eth0", 1000.0, cfg, st)
    t(ok and r == "ok", "legal_pinned_neighbor")
    ok, _ = check(build_frame(), "eth9", 1000.0, cfg, State())
    t(not ok, "ingress_port_not_allowed")
    ok, r = check(build_frame(), "eth0", 1000.0, _base_cfg(enabled=False), State())
    t(not ok and r == "disabled_fail_closed", "disabled_fail_closed")
    ok, r = check(build_frame(), "eth0", 1000.0,
                  Config(enabled=True, allowed_ingress_ports=frozenset({"eth0"})), State())
    t(not ok and "fail_closed" in r, "no_allowlist_fail_closed")
    # 白名单模式 (无钉死): 允许 chassis 放行, 未知拒
    cfgw = _base_cfg(pinned={}, allowed_chassis=frozenset({"mac:02:00:00:00:00:01"}))
    ok, _ = check(build_frame(), "eth0", 1000.0, cfgw, State())
    t(ok, "allowlist_chassis_ok")
    ok, _ = check(build_frame(src="02:00:00:00:00:02"), "eth0", 1000.0, cfgw, State())
    t(not ok, "allowlist_unknown_chassis")
    # 身份冲突: 同端口保持期内换邻居拒
    st2 = State()
    check(build_frame(), "eth0", 1000.0, cfgw, st2)
    cfgw2 = _base_cfg(pinned={}, allowed_chassis=frozenset(
        {"mac:02:00:00:00:00:01", "mac:02:00:00:00:00:02"}))
    ok, r = check(build_frame(src="02:00:00:00:00:02"), "eth0", 1010.0, cfgw2, st2)
    t(not ok and r == "port_identity_conflict", "identity_conflict")
    # 阈值走 config: 抬 max_ttl 后长 TTL 放行 (不写死)
    ok, _ = check(build_frame(ttl=600), "eth0", 1000.0, cfg, State())
    t(not ok, "ttl_over_default_cap")
    ok, _ = check(build_frame(ttl=600), "eth0", 1000.0, _base_cfg(max_ttl_s=900), State())
    t(ok, "ttl_cap_config_override")
    # 关机通告: 明开+身份对版才放并摘除
    cfg_s = _base_cfg(allow_shutdown=True)
    st3 = State()
    check(build_frame(), "eth0", 1000.0, cfg_s, st3)
    ok, r = check(build_frame(ttl=0), "eth0", 1030.0, cfg_s, st3)
    t(ok and r == "shutdown_accepted" and not st3.neighbors, "shutdown_accepted_removes")
    ok, _ = check(build_frame(ttl=0), "eth0", 1040.0, cfg_s, State())
    t(not ok, "shutdown_unknown_neighbor_rejected")
    # 组织 TLV: OUI 白名单明开才放
    org = [(127, b"\x00\x80\xc2\x01\x01")]
    ok, _ = check(build_frame(extra_tlvs=org), "eth0", 1000.0, cfg, State())
    t(not ok, "org_tlv_default_rejected")
    ok, _ = check(build_frame(extra_tlvs=org), "eth0", 1000.0,
                  _base_cfg(allowed_org_ouis=frozenset({b"\x00\x80\xc2"})), State())
    t(ok, "org_tlv_allowlisted_oui")
    # 管理地址: 明开+网段内放行, 元数据地址永拒
    def mgmt(ip):
        return [(8, bytes([5, 1]) + ipaddress.IPv4Address(ip).packed
                 + bytes([2]) + struct.pack(">I", 1) + bytes([0]))]
    cfg_m = _base_cfg(allow_mgmt_addr=True, allowed_mgmt_networks=("10.0.0.0/8",))
    ok, _ = check(build_frame(extra_tlvs=mgmt("10.0.0.5")), "eth0", 1000.0, cfg_m, State())
    t(ok, "mgmt_addr_in_allowed_network")
    ok, _ = check(build_frame(extra_tlvs=mgmt("169.254.169.254")), "eth0", 1000.0, cfg_m, State())
    t(not ok, "mgmt_addr_metadata_rejected")
    ok, _ = check(build_frame(extra_tlvs=mgmt("192.168.1.1")), "eth0", 1000.0, cfg_m, State())
    t(not ok, "mgmt_addr_outside_network_rejected")
    # 能力: station 放行
    ok, _ = check(build_frame(extra_tlvs=[(7, struct.pack(">HH", 0x0080, 0x0080))]),
                  "eth0", 1000.0, cfg, State())
    t(ok, "capability_station_ok")
    # 速率封顶走 config, 坏帧不消耗预算
    cfg_r = _base_cfg(max_per_port_window=3)
    st4 = State()
    for _ in range(10):
        check(build_frame(src="02:00:00:00:00:02"), "eth0", 1000.0, cfg_r, st4)
    results = [check(build_frame(), "eth0", 1000.0 + i, cfg_r, st4)[0] for i in range(4)]
    t(results == [True, True, True, False], "rate_cap_bad_frames_free")
    # 零填充尾随放行
    ok, _ = check(build_frame(pad=18), "eth0", 1000.0, cfg, State())
    t(ok, "zero_padding_ok")
    # 进化攻击全堵
    ev = evolve()
    t(ev["sealed"] and ev["leaked"] == 0, f"evolve_sealed {ev}")
    print(f"lldp_code selftest {passed}/{n} evolve_attacks={ev['attacks']} leaked={ev['leaked']}")
    return 0 if passed == n else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
