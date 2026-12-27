#!/usr/bin/env python3
"""ARP 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

堵死面 (动态 ARP 检查 DAI 形, 阈值/名单全走 config 不写死):
- 静态钉死绑定: 网关/服务器等关键 IP->MAC 精确钉死, 任何冒充
  (同 IP 异 MAC) 一律拒, 动态学习永不覆盖钉死项.
- 以太源 MAC 必须与 ARP sender MAC (sha) 对版, 伪造帧拒.
- 未请求回复 (unsolicited reply) 默认拒: 回复须对版已发请求
  (pending 表), 经典缓存投毒面堵死; gratuitous ARP 默认拒,
  config 明开且绑定对版才放.
- 冲突/翻转: 已绑定 IP 在 TTL 内换 MAC 拒 (spoofing), 单 MAC
  认领 IP 数封顶, 单 IP 换 MAC 次数封顶 (flapping).
- 端口绑定: IP-MAC-port 三元组可钉死 (DAI), 错端口出现拒;
  trunk 口须 config 明列才豁免端口检查, 绑定检查不豁免.
- 形状闸: opcode 只认 1/2, htype=1/ptype=0x0800/hlen=6/plen=4,
  sender MAC 不许零/广播/组播, sender IP 不许广播/组播/回环,
  须落在 config 允许网段内 (无网段 fail-closed); RFC5227 探针
  (spa=0.0.0.0) 默认拒, config 明开才放且不建绑定.
- 速率: 每 MAC / 每端口滑动窗封顶 (ARP storm).
- 原始帧解析严格走界: 以太头+28B ARP 体, 尾随只许零填充.
"""
from __future__ import annotations

import ipaddress
import struct
from dataclasses import dataclass, field

OP_REQUEST, OP_REPLY = 1, 2
BROADCAST_MAC = "ff:ff:ff:ff:ff:ff"
ZERO_MAC = "00:00:00:00:00:00"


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


def _mac_bad(mac):
    """零/广播/组播 MAC 不许作 sender."""
    if mac in (ZERO_MAC, BROADCAST_MAC):
        return True
    return bool(int(mac[:2], 16) & 1)  # 组播位


@dataclass
class Config:
    enabled: bool = False
    pinned: dict = field(default_factory=dict)       # ip -> mac 精确钉死
    port_bindings: dict = field(default_factory=dict)  # ip -> (mac, port)
    trunk_ports: frozenset = frozenset()
    allowed_networks: tuple = ()                     # CIDR, 空=fail-closed
    allow_gratuitous: bool = False
    allow_unsolicited_reply: bool = False
    allow_probe: bool = False                        # RFC5227 spa=0
    learn_dynamic: bool = True
    binding_ttl_s: int = 300
    max_ips_per_mac: int = 4
    max_flaps_per_ip: int = 2
    window_s: int = 60
    max_per_mac_window: int = 30
    max_per_port_window: int = 120


@dataclass
class State:
    bindings: dict = field(default_factory=dict)  # ip -> (mac, expires)
    pending: dict = field(default_factory=dict)   # asked_ip -> expires
    mac_ips: dict = field(default_factory=dict)   # mac -> set(ip)
    flaps: dict = field(default_factory=dict)     # ip -> count
    hits_mac: dict = field(default_factory=dict)  # mac -> [ts]
    hits_port: dict = field(default_factory=dict)  # port -> [ts]


def _rate(hits, key, now, window, cap):
    lst = [t for t in hits.get(key, []) if now - t < window]
    lst.append(now)
    hits[key] = lst
    return len(lst) <= cap


def validate(pkt, cfg, state, now=0):
    """pkt: dict(op, eth_src, eth_dst, sha, spa, tha, tpa, port).
    返回 (ok, reason). 拒时不污染绑定表."""
    if cfg.enabled is not True:
        return False, "disabled_fail_closed"
    if not cfg.allowed_networks:
        return False, "no_networks_fail_closed"
    op = pkt.get("op")
    if op not in (OP_REQUEST, OP_REPLY):
        return False, "bad_opcode"
    sha = _norm_mac(pkt.get("sha"))
    eth_src = _norm_mac(pkt.get("eth_src"))
    tha = _norm_mac(pkt.get("tha"))
    if sha is None or eth_src is None or tha is None:
        return False, "bad_mac_shape"
    if _mac_bad(sha):
        return False, "sender_mac_zero_broadcast_multicast"
    if eth_src != sha:
        return False, "eth_src_sha_mismatch"
    try:
        spa = ipaddress.ip_address(pkt.get("spa"))
        tpa = ipaddress.ip_address(pkt.get("tpa"))
    except (ValueError, TypeError):
        return False, "bad_ip_shape"
    if spa.version != 4 or tpa.version != 4:
        return False, "not_ipv4"
    nets = [ipaddress.ip_network(n) for n in cfg.allowed_networks]
    probe = str(spa) == "0.0.0.0"
    if probe:
        if cfg.allow_probe is not True:
            return False, "probe_refused"
        if op != OP_REQUEST or tha != ZERO_MAC:
            return False, "probe_shape"
    else:
        if spa.is_multicast or spa.is_loopback or spa.is_unspecified \
                or str(spa) == "255.255.255.255":
            return False, "sender_ip_reserved"
        if not any(spa in n for n in nets):
            return False, "sender_ip_outside_networks"
        if any(spa == n.network_address or spa == n.broadcast_address
               for n in nets if spa in n):
            return False, "sender_ip_network_or_broadcast"
    if tpa.is_multicast or tpa.is_loopback or tpa.is_unspecified \
            or str(tpa) == "255.255.255.255":
        return False, "target_ip_reserved"
    if not any(tpa in n for n in nets):
        return False, "target_ip_outside_networks"
    port = pkt.get("port")
    # 速率闸 (先于学习, 风暴不进绑定表)
    if not _rate(state.hits_mac, sha, now, cfg.window_s,
                 cfg.max_per_mac_window):
        return False, "rate_mac"
    if port is not None and not _rate(state.hits_port, port, now,
                                      cfg.window_s, cfg.max_per_port_window):
        return False, "rate_port"
    spa_s, tpa_s = str(spa), str(tpa)
    # 钉死绑定: 冒充一律拒
    pinned_mac = cfg.pinned.get(spa_s)
    if pinned_mac is not None and _norm_mac(pinned_mac) != sha:
        return False, "pinned_binding_spoof"
    # 端口三元组绑定
    pb = cfg.port_bindings.get(spa_s)
    if pb is not None:
        want_mac, want_port = pb
        if _norm_mac(want_mac) != sha:
            return False, "port_binding_mac_spoof"
        if port != want_port and port not in cfg.trunk_ports:
            return False, "port_binding_wrong_port"
    gratuitous = (spa_s == tpa_s)
    if gratuitous and op == OP_REPLY:
        if cfg.allow_gratuitous is not True:
            return False, "gratuitous_refused"
        known = pinned_mac is not None or spa_s in state.bindings
        if not known:
            return False, "gratuitous_unknown_binding"
    if op == OP_REPLY and not gratuitous:
        exp = state.pending.get(spa_s)
        solicited = exp is not None and exp >= now
        if not solicited and cfg.allow_unsolicited_reply is not True:
            return False, "unsolicited_reply"
    if probe:
        return True, "probe_ok_no_binding"
    # 动态绑定冲突/翻转/认领数
    cur = state.bindings.get(spa_s)
    if cur is not None and cur[1] >= now and cur[0] != sha \
            and pinned_mac is None:
        state.flaps[spa_s] = state.flaps.get(spa_s, 0) + 1
        if state.flaps[spa_s] > cfg.max_flaps_per_ip:
            return False, "binding_conflict_flap_cap"
        return False, "binding_conflict_spoof_suspect"
    claimed = state.mac_ips.get(sha, set())
    if spa_s not in claimed and len(claimed) >= cfg.max_ips_per_mac \
            and pinned_mac is None:
        return False, "mac_claims_too_many_ips"
    if cfg.learn_dynamic is True or pinned_mac is not None:
        state.bindings[spa_s] = (sha, now + cfg.binding_ttl_s)
        state.mac_ips.setdefault(sha, set()).add(spa_s)
    if op == OP_REPLY:
        state.pending.pop(spa_s, None)
    return True, "ok"


def ask(state, ip, now=0, ttl=10):
    """登记已发请求, 对版回复才放行."""
    state.pending[str(ip)] = now + ttl


def parse_frame(raw):
    """以太头14 + ARP28, 尾随只许零填充. 返回 pkt dict, 坏帧抛 ValueError."""
    if not isinstance(raw, (bytes, bytearray)) or len(raw) < 42:
        raise ValueError("short_frame")
    eth_dst = ":".join(f"{b:02x}" for b in raw[0:6])
    eth_src = ":".join(f"{b:02x}" for b in raw[6:12])
    ethertype = struct.unpack(">H", raw[12:14])[0]
    if ethertype != 0x0806:
        raise ValueError("not_arp_ethertype")
    htype, ptype, hlen, plen, op = struct.unpack(">HHBBH", raw[14:22])
    if (htype, ptype, hlen, plen) != (1, 0x0800, 6, 4):
        raise ValueError("bad_arp_header")
    sha = ":".join(f"{b:02x}" for b in raw[22:28])
    spa = str(ipaddress.ip_address(bytes(raw[28:32])))
    tha = ":".join(f"{b:02x}" for b in raw[32:38])
    tpa = str(ipaddress.ip_address(bytes(raw[38:42])))
    if any(raw[42:]):
        raise ValueError("nonzero_trailing")
    return {"op": op, "eth_src": eth_src, "eth_dst": eth_dst, "sha": sha,
            "spa": spa, "tha": tha, "tpa": tpa}


def build_frame(pkt):
    def mb(m):
        return bytes(int(x, 16) for x in _norm_mac(m).split(":"))
    body = struct.pack(">HHBBH", 1, 0x0800, 6, 4, pkt["op"]) \
        + mb(pkt["sha"]) + ipaddress.ip_address(pkt["spa"]).packed \
        + mb(pkt["tha"]) + ipaddress.ip_address(pkt["tpa"]).packed
    return mb(pkt["eth_dst"]) + mb(pkt["eth_src"]) + b"\x08\x06" + body


GW_MAC = "aa:bb:cc:dd:ee:01"
HOST_MAC = "aa:bb:cc:dd:ee:02"
EVIL_MAC = "aa:bb:cc:dd:ee:66"


def _cfg():
    return Config(enabled=True,
                  pinned={"192.168.1.1": GW_MAC},
                  port_bindings={"192.168.1.1": (GW_MAC, 1),
                                 "192.168.1.10": (HOST_MAC, 2)},
                  allowed_networks=("192.168.1.0/24",))


def _req(**kw):
    p = {"op": 1, "eth_src": HOST_MAC, "eth_dst": BROADCAST_MAC,
         "sha": HOST_MAC, "spa": "192.168.1.10", "tha": ZERO_MAC,
         "tpa": "192.168.1.1", "port": 2}
    p.update(kw)
    return p


def _gw_reply(**kw):
    p = {"op": 2, "eth_src": GW_MAC, "eth_dst": HOST_MAC,
         "sha": GW_MAC, "spa": "192.168.1.1", "tha": HOST_MAC,
         "tpa": "192.168.1.10", "port": 1}
    p.update(kw)
    return p


def evolve():
    """变异攻击面: 全堵 sealed, leaked=0 才算过."""
    attacks = []

    def atk(name, pkt, cfg=None, prep=None):
        cfg = cfg or _cfg()
        st = State()
        if prep:
            prep(st)
        ok, _ = validate(pkt, cfg, st, now=1000)
        attacks.append((name, ok))

    atk("gateway_spoof_reply", _gw_reply(eth_src=EVIL_MAC, sha=EVIL_MAC, port=9),
        prep=lambda st: ask(st, "192.168.1.1", now=1000))
    atk("gateway_spoof_request", _req(eth_src=EVIL_MAC, sha=EVIL_MAC,
                                      spa="192.168.1.1", tpa="192.168.1.10",
                                      port=9))
    atk("eth_sha_mismatch", _req(eth_src=EVIL_MAC))
    atk("unsolicited_reply", _gw_reply())
    atk("gratuitous_poison", _gw_reply(eth_src=EVIL_MAC, sha=EVIL_MAC,
                                       tpa="192.168.1.1", port=9))
    atk("wrong_port_gateway", _gw_reply(port=9),
        prep=lambda st: ask(st, "192.168.1.1", now=1000))
    atk("host_ip_on_wrong_port", _req(port=9))
    atk("broadcast_sender_mac", _req(eth_src=BROADCAST_MAC, sha=BROADCAST_MAC))
    atk("multicast_sender_mac", _req(eth_src="01:00:5e:00:00:01",
                                     sha="01:00:5e:00:00:01"))
    atk("zero_sender_mac", _req(eth_src=ZERO_MAC, sha=ZERO_MAC))
    atk("outside_network_sender", _req(spa="10.0.0.5"))
    atk("broadcast_sender_ip", _req(spa="192.168.1.255"))
    atk("network_sender_ip", _req(spa="192.168.1.0"))
    atk("loopback_sender", _req(spa="127.0.0.1"))
    atk("probe_default_refused", _req(spa="0.0.0.0"))
    atk("bad_opcode", _req(op=3))
    atk("disabled_switch", _req(), cfg=Config(enabled=False,
                                              allowed_networks=("192.168.1.0/24",)))
    atk("no_networks_fail_closed", _req(),
        cfg=Config(enabled=True, allowed_networks=()))
    # 动态绑定冲突: 先学真绑定, 再冒充
    cfg, st = _cfg(), State()
    validate(_req(spa="192.168.1.50", port=3), cfg, st, now=1000)
    ok, _ = validate(_req(eth_src=EVIL_MAC, sha=EVIL_MAC,
                          spa="192.168.1.50", port=9), cfg, st, now=1001)
    attacks.append(("dynamic_binding_conflict", ok))
    # 单 MAC 认领多 IP
    cfg, st = _cfg(), State()
    last = True
    for i in range(50, 50 + cfg.max_ips_per_mac + 1):
        last, _ = validate(_req(eth_src=EVIL_MAC, sha=EVIL_MAC,
                                spa=f"192.168.1.{i}", port=9), cfg, st, now=1000)
    attacks.append(("mac_claims_many_ips", last))
    # ARP storm 速率
    cfg, st = _cfg(), State()
    last = True
    for _ in range(cfg.max_per_mac_window + 1):
        last, _ = validate(_req(), cfg, st, now=1000)
    attacks.append(("arp_storm_rate", last))
    leaked = [n for n, ok in attacks if ok]
    return {"attacks": len(attacks), "leaked": len(leaked),
            "names": leaked, "sealed": not leaked}


def selftest():
    n = 0

    def check(cond, name):
        nonlocal n
        assert cond, name
        n += 1

    cfg = _cfg()
    check(validate(_req(), cfg, State(), now=1000)[0], "good request")
    st = State()
    ask(st, "192.168.1.1", now=1000)
    check(validate(_gw_reply(), cfg, st, now=1001)[0], "solicited gw reply")
    check(not validate(_gw_reply(), cfg, State(), now=1000)[0],
          "unsolicited refused")
    # config 不写死: 开 unsolicited / gratuitous / probe 后对版放行
    cfg2 = _cfg(); cfg2.allow_unsolicited_reply = True
    check(validate(_gw_reply(), cfg2, State(), now=1000)[0],
          "unsolicited config opened")
    cfg3 = _cfg(); cfg3.allow_gratuitous = True
    check(validate(_gw_reply(tpa="192.168.1.1"), cfg3, State(), now=1000)[0],
          "gratuitous pinned config opened")
    check(not validate(_gw_reply(eth_src=EVIL_MAC, sha=EVIL_MAC,
                                 tpa="192.168.1.1", port=9),
                       cfg3, State(), now=1000)[0],
          "gratuitous spoof still refused")
    cfg4 = _cfg(); cfg4.allow_probe = True
    ok, reason = validate(_req(spa="0.0.0.0"), cfg4, State(), now=1000)
    check(ok and reason == "probe_ok_no_binding", "probe config opened")
    # trunk 口豁免端口不豁免绑定
    cfg5 = _cfg(); cfg5.trunk_ports = frozenset({9})
    st = State(); ask(st, "192.168.1.1", now=1000)
    check(validate(_gw_reply(port=9), cfg5, st, now=1000)[0], "trunk port ok")
    st = State(); ask(st, "192.168.1.1", now=1000)
    check(not validate(_gw_reply(eth_src=EVIL_MAC, sha=EVIL_MAC, port=9),
                       cfg5, st, now=1000)[0], "trunk spoof still refused")
    # 绑定 TTL 过期后可重学
    cfg6 = _cfg(); cfg6.binding_ttl_s = 10
    st = State()
    validate(_req(spa="192.168.1.50", port=3), cfg6, st, now=1000)
    check(validate(_req(eth_src=EVIL_MAC, sha=EVIL_MAC, spa="192.168.1.50",
                        port=9), cfg6, st, now=2000)[0], "expired binding relearn")
    # 帧往返 + 坏帧
    raw = build_frame(_req())
    parsed = parse_frame(raw + b"\x00" * 18)
    check(parsed["spa"] == "192.168.1.10" and parsed["sha"] == HOST_MAC,
          "frame roundtrip")
    for bad, name in [(raw[:20], "short"), (raw + b"\x01", "trailing"),
                      (raw[:12] + b"\x08\x00" + raw[14:], "ethertype")]:
        try:
            parse_frame(bad)
            check(False, name)
        except ValueError:
            check(True, name)
    ev = evolve()
    check(ev["sealed"] and ev["leaked"] == 0, f"evolve sealed {ev['names']}")
    print(f"arp_code selftest {n}/{n} exit0 attacks={ev['attacks']} "
          f"leaked=0 sellable=0 charging=false")
    return 0


if __name__ == "__main__":
    raise SystemExit(selftest())
