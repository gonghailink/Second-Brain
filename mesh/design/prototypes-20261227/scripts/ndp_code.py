#!/usr/bin/env python3
"""NDP 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

堵死面 (RA Guard / SEND 形静态闸, 阈值/名单全走 config 不写死):
- 流氓 RA: Router Advertisement(134) 只认 config 路由器白名单
  (link-local 源精确钉死)+路由器端口, 主机端口来的 RA 一律拒;
  RA 前缀/MTU/RDNSS/路由选项逐项对版白名单与上限, 劫持默认
  路由/DNS/前缀面堵死.
- NA 投毒: Neighbor Advertisement(136) 钉死绑定冒充拒, 未请求
  NA 默认拒 (须对版已发 NS pending), override 翻转已绑定拒,
  router 标志只许白名单路由器.
- Redirect(137) 只认当前网关钉死源, 目标/目的地须在允许前缀.
- RFC4861 硬闸: hop_limit 必须 255 (离链伪造拒), RA/Redirect
  源必须 link-local, RS 目的 all-routers, NS 目的须 solicited-
  node 组播 (由 target 推导对版) 或 target 单播, DAD (源 ::)
  不许带 SLLA.
- SLLA/TLLA 选项 MAC 必须与以太源对版; 以太源零/广播/组播拒.
- 动态绑定冲突/单 MAC 认领数/每 MAC·端口速率封顶 (ND storm).
- ICMPv6 原始解析严格走界: code=0, 选项 8B 单位 TLV, 定长
  选项长度对版, 未知选项默认拒 (config 明列才放).
"""
from __future__ import annotations

import ipaddress
import struct
from dataclasses import dataclass, field

RS, RA, NS, NA, REDIRECT = 133, 134, 135, 136, 137
ALL_NODES = "ff02::1"
ALL_ROUTERS = "ff02::2"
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
    if any(v > 255 or len(p) > 2 for v, p in zip(vals, parts)):
        return None
    return ":".join(f"{v:02x}" for v in vals)


def _mac_bad(mac):
    return mac in (ZERO_MAC, BROADCAST_MAC) or bool(int(mac[:2], 16) & 1)


def solicited_node(ip):
    """target -> ff02::1:ffXX:XXXX 推导对版."""
    packed = ipaddress.ip_address(ip).packed
    return str(ipaddress.ip_address(b"\xff\x02" + b"\x00" * 9
                                     + b"\x01\xff" + packed[-3:]))


@dataclass
class Config:
    enabled: bool = False
    allowed_prefixes: tuple = ()        # CIDR, 空=fail-closed
    routers: dict = field(default_factory=dict)   # link-local -> mac 钉死
    router_ports: frozenset = frozenset()         # 空=不查端口
    pinned: dict = field(default_factory=dict)    # ip -> mac
    gateway: str = ""                   # 当前网关 link-local (Redirect)
    allow_rdnss: frozenset = frozenset()          # 空=RA 不许带 DNS
    allow_unsolicited_na: bool = False
    max_ra_lifetime_s: int = 1800
    mtu_min: int = 1280
    mtu_max: int = 9000
    max_prefix_lifetime_s: int = 2592000
    min_prefix_len: int = 48
    max_prefix_len: int = 64
    max_reachable_ms: int = 3600000
    max_retrans_ms: int = 60000
    binding_ttl_s: int = 300
    max_ips_per_mac: int = 8
    window_s: int = 60
    max_per_mac_window: int = 60
    max_per_port_window: int = 240
    allowed_option_types: frozenset = frozenset({1, 2, 3, 5, 24, 25})


@dataclass
class State:
    bindings: dict = field(default_factory=dict)  # ip -> (mac, expires)
    pending: dict = field(default_factory=dict)   # target -> expires
    mac_ips: dict = field(default_factory=dict)
    hits_mac: dict = field(default_factory=dict)
    hits_port: dict = field(default_factory=dict)


def _rate(hits, key, now, window, cap):
    lst = [t for t in hits.get(key, []) if now - t < window]
    lst.append(now)
    hits[key] = lst
    return len(lst) <= cap


def _in_allowed(ip, nets):
    return ip.is_link_local or any(ip in n for n in nets)


def validate(pkt, cfg, state, now=0):
    """pkt: dict(type, eth_src, src, dst, hop_limit, port, target,
    solicited, override, router_flag, slla, tlla, options{}).
    返回 (ok, reason). 拒时不污染绑定表."""
    if cfg.enabled is not True:
        return False, "disabled_fail_closed"
    if not cfg.allowed_prefixes:
        return False, "no_prefixes_fail_closed"
    typ = pkt.get("type")
    if typ not in (RS, RA, NS, NA, REDIRECT):
        return False, "bad_type"
    if pkt.get("hop_limit") != 255:
        return False, "hop_limit_not_255_offlink_forgery"
    eth_src = _norm_mac(pkt.get("eth_src"))
    if eth_src is None or _mac_bad(eth_src):
        return False, "eth_src_bad"
    for key in ("slla", "tlla"):
        if pkt.get(key) is not None and _norm_mac(pkt[key]) != eth_src:
            return False, f"{key}_eth_mismatch"
    try:
        src = ipaddress.ip_address(pkt.get("src"))
        dst = ipaddress.ip_address(pkt.get("dst"))
    except (ValueError, TypeError):
        return False, "bad_ip_shape"
    if src.version != 6 or dst.version != 6:
        return False, "not_ipv6"
    if src.is_multicast or src.is_loopback:
        return False, "src_reserved"
    nets = [ipaddress.ip_network(n) for n in cfg.allowed_prefixes]
    port = pkt.get("port")
    if not _rate(state.hits_mac, eth_src, now, cfg.window_s,
                 cfg.max_per_mac_window):
        return False, "rate_mac"
    if port is not None and not _rate(state.hits_port, port, now,
                                      cfg.window_s, cfg.max_per_port_window):
        return False, "rate_port"
    opts = pkt.get("options") or {}
    src_s, dst_s = str(src), str(dst)

    if typ == RA:
        if not src.is_link_local:
            return False, "ra_src_not_link_local"
        if _norm_mac(cfg.routers.get(src_s)) != eth_src:
            return False, "rogue_ra_router_not_allowlisted"
        if cfg.router_ports and port not in cfg.router_ports:
            return False, "ra_on_host_port"
        if dst_s != ALL_NODES and not _in_allowed(dst, nets):
            return False, "ra_dst_bad"
        if dst.is_multicast and dst_s != ALL_NODES:
            return False, "ra_dst_bad_multicast"
        life = opts.get("ra_lifetime_s", 0)
        if not isinstance(life, int) or life < 0 \
                or life > cfg.max_ra_lifetime_s:
            return False, "ra_lifetime_over_cap"
        if opts.get("preference", 0) not in (0, 1, 3):
            return False, "ra_preference_reserved"
        mtu = opts.get("mtu")
        if mtu is not None and not (cfg.mtu_min <= mtu <= cfg.mtu_max):
            return False, "ra_mtu_out_of_bounds"
        if opts.get("reachable_ms", 0) > cfg.max_reachable_ms \
                or opts.get("retrans_ms", 0) > cfg.max_retrans_ms:
            return False, "ra_timers_over_cap"
        for p in opts.get("prefixes", []):
            try:
                net = ipaddress.ip_network(p["prefix"], strict=False)
            except (ValueError, KeyError, TypeError):
                return False, "ra_prefix_shape"
            if not (cfg.min_prefix_len <= net.prefixlen <= cfg.max_prefix_len):
                return False, "ra_prefix_len_bounds"
            if not any(net.subnet_of(n) or net == n for n in nets):
                return False, "ra_prefix_not_allowed_hijack"
            for k in ("valid_lifetime_s", "preferred_lifetime_s"):
                v = p.get(k, 0)
                if v < 0 or v > cfg.max_prefix_lifetime_s:
                    return False, "ra_prefix_lifetime_over_cap"
            if p.get("preferred_lifetime_s", 0) > p.get("valid_lifetime_s", 0):
                return False, "ra_preferred_gt_valid"
        for dns in opts.get("rdnss", []):
            if str(ipaddress.ip_address(dns)) not in cfg.allow_rdnss:
                return False, "ra_rdnss_not_allowlisted_dns_hijack"
        for r in opts.get("routes", []):
            try:
                net = ipaddress.ip_network(r, strict=False)
            except (ValueError, TypeError):
                return False, "ra_route_shape"
            if net.prefixlen == 0 or not any(net.subnet_of(n) for n in nets):
                return False, "ra_route_hijack"
        return True, "ra_ok"

    if typ == RS:
        if dst_s != ALL_ROUTERS:
            return False, "rs_dst_not_all_routers"
        if src.is_unspecified:
            if pkt.get("slla") is not None:
                return False, "rs_unspecified_with_slla"
        elif not src.is_link_local:
            return False, "rs_src_not_link_local"
        return True, "rs_ok"

    if typ in (NS, NA):
        try:
            target = ipaddress.ip_address(pkt.get("target"))
        except (ValueError, TypeError):
            return False, "target_shape"
        if target.version != 6 or target.is_multicast \
                or target.is_unspecified or target.is_loopback:
            return False, "target_reserved"
        if not _in_allowed(target, nets):
            return False, "target_outside_prefixes"
        target_s = str(target)
        if typ == NS:
            if dst_s not in (solicited_node(target), target_s):
                return False, "ns_dst_not_solicited_node"
            if src.is_unspecified:  # DAD
                if pkt.get("slla") is not None:
                    return False, "dad_with_slla"
                if dst_s != solicited_node(target):
                    return False, "dad_dst_not_solicited_node"
                return True, "dad_ok_no_binding"
            if not _in_allowed(src, nets):
                return False, "ns_src_outside"
            return True, "ns_ok"
        # NA
        if src.is_unspecified or not _in_allowed(src, nets):
            return False, "na_src_outside"
        if target_s != src_s and _norm_mac(cfg.pinned.get(target_s)) != eth_src:
            return False, "na_target_src_mismatch_proxy"
        pinned_mac = cfg.pinned.get(target_s)
        if pinned_mac is not None and _norm_mac(pinned_mac) != eth_src:
            return False, "pinned_binding_spoof"
        if pkt.get("router_flag") and \
                _norm_mac(cfg.routers.get(src_s)) != eth_src:
            return False, "na_router_flag_not_router"
        if pkt.get("solicited"):
            if dst.is_multicast:
                return False, "solicited_na_to_multicast"
            exp = state.pending.get(target_s)
            if exp is None or exp < now:
                return False, "solicited_na_no_pending_ns"
        elif cfg.allow_unsolicited_na is not True:
            return False, "unsolicited_na_poison"
        cur = state.bindings.get(target_s)
        if cur is not None and cur[1] >= now and cur[0] != eth_src \
                and pinned_mac is None:
            return False, "binding_conflict_spoof_suspect"
        claimed = state.mac_ips.get(eth_src, set())
        if target_s not in claimed and len(claimed) >= cfg.max_ips_per_mac \
                and pinned_mac is None:
            return False, "mac_claims_too_many_ips"
        state.bindings[target_s] = (eth_src, now + cfg.binding_ttl_s)
        state.mac_ips.setdefault(eth_src, set()).add(target_s)
        state.pending.pop(target_s, None)
        return True, "na_ok"

    # REDIRECT
    if not src.is_link_local or src_s != cfg.gateway \
            or _norm_mac(cfg.routers.get(src_s)) != eth_src:
        return False, "redirect_not_current_gateway"
    if dst.is_multicast or not _in_allowed(dst, nets):
        return False, "redirect_dst_bad"
    for key in ("target", "destination"):
        try:
            ip = ipaddress.ip_address(pkt.get(key))
        except (ValueError, TypeError):
            return False, f"redirect_{key}_shape"
        if ip.is_multicast or not _in_allowed(ip, nets):
            return False, f"redirect_{key}_outside"
    return True, "redirect_ok"


def ask(state, target, now=0, ttl=10):
    state.pending[str(ipaddress.ip_address(target))] = now + ttl


_FIXED_OPT_LEN = {1: 1, 2: 1, 3: 4, 5: 1}  # 8B units


def parse_icmpv6(raw, cfg=None):
    """ICMPv6 头4B + 定长体 + 选项 TLV(8B 单位). 坏包抛 ValueError."""
    cfg = cfg or Config(enabled=True, allowed_prefixes=("2001:db8::/32",))
    if not isinstance(raw, (bytes, bytearray)) or len(raw) < 4:
        raise ValueError("short")
    typ, code = raw[0], raw[1]
    if typ not in (RS, RA, NS, NA, REDIRECT):
        raise ValueError("bad_type")
    if code != 0:
        raise ValueError("code_not_zero")
    body_len = {RS: 4, RA: 12, NS: 20, NA: 20, REDIRECT: 36}[typ]
    if len(raw) < 4 + body_len:
        raise ValueError("short_body")
    off = 4 + body_len
    options = []
    while off < len(raw):
        if off + 2 > len(raw):
            raise ValueError("option_truncated")
        otype, olen = raw[off], raw[off + 1]
        if olen == 0:
            raise ValueError("option_len_zero_loop")
        total = olen * 8
        if off + total > len(raw):
            raise ValueError("option_overrun")
        if otype not in cfg.allowed_option_types:
            raise ValueError("option_type_not_allowed")
        if otype in _FIXED_OPT_LEN and olen != _FIXED_OPT_LEN[otype]:
            raise ValueError("option_fixed_len_mismatch")
        options.append((otype, bytes(raw[off + 2:off + total])))
        off += total
    return {"type": typ, "options": options}


def build_icmpv6(typ, options=()):
    body_len = {RS: 4, RA: 12, NS: 20, NA: 20, REDIRECT: 36}[typ]
    out = bytes([typ, 0, 0, 0]) + b"\x00" * body_len
    for otype, payload in options:
        total = ((len(payload) + 2 + 7) // 8) * 8
        out += bytes([otype, total // 8]) + payload \
            + b"\x00" * (total - 2 - len(payload))
    return out


GW_LL, GW_MAC = "fe80::1", "aa:bb:cc:dd:ee:01"
HOST_IP, HOST_MAC = "2001:db8:1::10", "aa:bb:cc:dd:ee:02"
EVIL_MAC = "aa:bb:cc:dd:ee:66"


def _cfg():
    return Config(enabled=True, allowed_prefixes=("2001:db8:1::/48",),
                  routers={GW_LL: GW_MAC}, router_ports=frozenset({1}),
                  pinned={HOST_IP: HOST_MAC}, gateway=GW_LL,
                  allow_rdnss=frozenset({"2001:db8:1::53"}))


def _ra(**kw):
    p = {"type": RA, "eth_src": GW_MAC, "src": GW_LL, "dst": ALL_NODES,
         "hop_limit": 255, "port": 1, "slla": GW_MAC,
         "options": {"ra_lifetime_s": 1800, "mtu": 1500,
                     "prefixes": [{"prefix": "2001:db8:1::/64",
                                   "valid_lifetime_s": 86400,
                                   "preferred_lifetime_s": 14400}],
                     "rdnss": ["2001:db8:1::53"]}}
    p.update(kw)
    return p


def _na(**kw):
    p = {"type": NA, "eth_src": HOST_MAC, "src": HOST_IP, "dst": GW_LL,
         "hop_limit": 255, "port": 2, "target": HOST_IP,
         "solicited": True, "override": True, "tlla": HOST_MAC}
    p.update(kw)
    return p


def evolve():
    attacks = []

    def atk(name, pkt, cfg=None, prep=None):
        cfg = cfg or _cfg()
        st = State()
        if prep:
            prep(st)
        ok, _ = validate(pkt, cfg, st, now=1000)
        attacks.append((name, ok))

    atk("rogue_ra_host", _ra(eth_src=EVIL_MAC, src="fe80::66", slla=EVIL_MAC,
                             port=2))
    atk("ra_gateway_mac_spoof", _ra(eth_src=EVIL_MAC, slla=EVIL_MAC))
    atk("ra_on_host_port", _ra(port=2))
    atk("ra_global_src", _ra(src="2001:db8:1::1"))
    atk("ra_offlink_hop", _ra(hop_limit=64))
    atk("ra_prefix_hijack", _ra(options={"ra_lifetime_s": 1800, "prefixes": [
        {"prefix": "2001:db8:9::/64", "valid_lifetime_s": 100,
         "preferred_lifetime_s": 50}]}))
    atk("ra_dns_hijack", _ra(options={"ra_lifetime_s": 1800,
                                      "rdnss": ["2001:db8:1::66"]}))
    atk("ra_default_route_hijack", _ra(options={"ra_lifetime_s": 1800,
                                                "routes": ["::/0"]}))
    atk("ra_mtu_dos", _ra(options={"ra_lifetime_s": 1800, "mtu": 576}))
    atk("ra_lifetime_forever", _ra(options={"ra_lifetime_s": 65535}))
    atk("na_pinned_spoof", _na(eth_src=EVIL_MAC, tlla=EVIL_MAC, port=9),
        prep=lambda st: ask(st, HOST_IP, now=1000))
    atk("na_unsolicited_poison", _na(solicited=False))
    atk("na_solicited_no_pending", _na())
    atk("na_router_flag_host", _na(router_flag=True),
        prep=lambda st: ask(st, HOST_IP, now=1000))
    atk("na_tlla_mismatch", _na(tlla=EVIL_MAC),
        prep=lambda st: ask(st, HOST_IP, now=1000))
    atk("ns_wrong_solicited_node",
        {"type": NS, "eth_src": EVIL_MAC, "src": "fe80::66",
         "dst": "ff02::1:ff00:9999", "hop_limit": 255, "port": 9,
         "target": HOST_IP, "slla": EVIL_MAC})
    atk("dad_with_slla",
        {"type": NS, "eth_src": EVIL_MAC, "src": "::",
         "dst": solicited_node(HOST_IP), "hop_limit": 255, "port": 9,
         "target": HOST_IP, "slla": EVIL_MAC})
    atk("redirect_not_gateway",
        {"type": REDIRECT, "eth_src": EVIL_MAC, "src": "fe80::66",
         "dst": HOST_IP, "hop_limit": 255, "port": 9,
         "target": "fe80::66", "destination": "2001:db8:1::99"})
    atk("rs_wrong_dst",
        {"type": RS, "eth_src": HOST_MAC, "src": "fe80::10",
         "dst": ALL_NODES, "hop_limit": 255, "port": 2, "slla": HOST_MAC})
    atk("disabled_switch", _ra(), cfg=Config(
        enabled=False, allowed_prefixes=("2001:db8:1::/48",)))
    atk("no_prefixes_fail_closed", _ra(),
        cfg=Config(enabled=True, allowed_prefixes=()))
    # 动态绑定冲突
    cfg, st = _cfg(), State()
    ask(st, "2001:db8:1::50", now=1000)
    validate(_na(src="2001:db8:1::50", target="2001:db8:1::50"),
             cfg, st, now=1000)
    ask(st, "2001:db8:1::50", now=1001)
    ok, _ = validate(_na(eth_src=EVIL_MAC, tlla=EVIL_MAC,
                         src="2001:db8:1::50", target="2001:db8:1::50",
                         port=9), cfg, st, now=1001)
    attacks.append(("dynamic_binding_conflict", ok))
    # ND storm
    cfg, st = _cfg(), State()
    last = True
    for _ in range(cfg.max_per_mac_window + 1):
        last, _ = validate({"type": RS, "eth_src": EVIL_MAC, "src": "fe80::66",
                            "dst": ALL_ROUTERS, "hop_limit": 255, "port": 9,
                            "slla": EVIL_MAC}, cfg, st, now=1000)
    attacks.append(("nd_storm_rate", last))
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
    check(validate(_ra(), cfg, State(), now=1000)[0], "good RA")
    st = State(); ask(st, HOST_IP, now=1000)
    check(validate(_na(), cfg, st, now=1001)[0], "solicited NA")
    check(solicited_node("2001:db8:1::10") == "ff02::1:ff00:10",
          "solicited node derivation")
    check(validate({"type": NS, "eth_src": HOST_MAC, "src": "fe80::10",
                    "dst": solicited_node(HOST_IP), "hop_limit": 255,
                    "port": 2, "target": HOST_IP, "slla": HOST_MAC},
                   cfg, State(), now=1000)[0], "good NS")
    check(validate({"type": NS, "eth_src": HOST_MAC, "src": "::",
                    "dst": solicited_node(HOST_IP), "hop_limit": 255,
                    "port": 2, "target": HOST_IP},
                   cfg, State(), now=1000)[0], "good DAD")
    check(validate({"type": RS, "eth_src": HOST_MAC, "src": "fe80::10",
                    "dst": ALL_ROUTERS, "hop_limit": 255, "port": 2,
                    "slla": HOST_MAC}, cfg, State(), now=1000)[0], "good RS")
    check(validate({"type": REDIRECT, "eth_src": GW_MAC, "src": GW_LL,
                    "dst": HOST_IP, "hop_limit": 255, "port": 1,
                    "target": "fe80::2", "destination": "2001:db8:1::99"},
                   cfg, State(), now=1000)[0], "good redirect")
    # config 不写死: 放宽上限/开 unsolicited 后对版放行
    cfg2 = _cfg(); cfg2.max_ra_lifetime_s = 65535
    check(validate(_ra(options={"ra_lifetime_s": 65535}), cfg2, State(),
                   now=1000)[0], "ra lifetime config raised")
    cfg3 = _cfg(); cfg3.allow_unsolicited_na = True
    check(validate(_na(solicited=False), cfg3, State(), now=1000)[0],
          "unsolicited NA config opened")
    check(not validate(_na(solicited=False, eth_src=EVIL_MAC,
                           tlla=EVIL_MAC, port=9), cfg3, State(),
                       now=1000)[0], "unsolicited spoof still refused")
    # 原始解析往返 + 坏包
    raw = build_icmpv6(NA, [(2, bytes.fromhex("aabbccddeeff"))])
    parsed = parse_icmpv6(raw, cfg)
    check(parsed["type"] == NA and parsed["options"][0][0] == 2,
          "icmpv6 roundtrip")
    for bad, name in [(raw[:10], "short"),
                      (bytes([NA, 1]) + raw[2:], "code"),
                      (raw + bytes([1, 0]), "opt len zero"),
                      (raw + bytes([99, 1]) + b"\x00" * 6, "opt unknown"),
                      (raw + bytes([3, 1]) + b"\x00" * 6, "opt fixed len")]:
        try:
            parse_icmpv6(bad, cfg)
            check(False, name)
        except ValueError:
            check(True, name)
    ev = evolve()
    check(ev["sealed"] and ev["leaked"] == 0, f"evolve sealed {ev['names']}")
    print(f"ndp_code selftest {n}/{n} exit0 attacks={ev['attacks']} "
          f"leaked=0 sellable=0 charging=false")
    return 0


if __name__ == "__main__":
    raise SystemExit(selftest())
