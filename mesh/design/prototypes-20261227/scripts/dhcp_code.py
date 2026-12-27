#!/usr/bin/env python3
"""DHCP 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

堵死面:
- 流氓 DHCP 服务器: Offer/ACK/NAK 只认 config 精确白名单服务器,
  server_id 必须与来源 IP 对版; 白名单未配 fail-closed.
- 地址池: yiaddr/requested_ip 必须在池内, 不许是网络/广播/网关/
  DNS/服务器地址; 租期上下限、子网掩码与池前缀对版.
- 网关/DNS/域名劫持: routers/dns 只认白名单, domain 只认白名单后缀;
  WPAD(252)/无类静态路由(121/249)/静态路由(33)/PXE boot(66/67)
  默认拒, config 明开才放 (WPAD 是经典代理劫持面).
- 伪造与饿死: 客户端 chaddr 必须与源 MAC 对版 (伪造 MAC 拒),
  chaddr 不许零/广播/组播; 每 MAC 请求速率封顶, 每端口 distinct
  MAC 数封顶 (DHCP starvation), DECLINE 洪水封顶.
- 中继: giaddr 非零须 config 明开且在中继白名单, option82 只许
  经中继出现 (客户端自带 option82 伪造电路 ID 拒), hops 封顶.
- 包解析严格走界: BOOTP 头/magic cookie/options TLV 逐项走界,
  选项越界/重复/overload(52) 隐藏选项/尾随垃圾全拒.
- DHCPv6: 服务器消息只认白名单, Reconfigure 默认拒, 地址在池内,
  DNS 白名单, DUID 长度闸.
阈值/名单全走 config 注入不写死.
"""
from __future__ import annotations

import ipaddress
import struct
from dataclasses import dataclass, field

CLIENT_TYPES = {1, 3, 4, 7, 8}        # DISCOVER REQUEST DECLINE RELEASE INFORM
SERVER_TYPES = {2, 5, 6}              # OFFER ACK NAK
MAGIC = bytes([99, 130, 83, 99])
DANGEROUS_OPTS = {33, 121, 249, 252}  # static route / classless / WPAD
PXE_OPTS = {66, 67, 150}


@dataclass
class Config:
    enabled: bool = False
    allowed_servers: frozenset = frozenset()     # 精确 IP 字符串
    pool_networks: tuple = ()                    # CIDR 字符串
    allowed_routers: frozenset = frozenset()
    allowed_dns: frozenset = frozenset()
    allowed_domains: tuple = ()                  # 后缀
    allowed_relays: frozenset = frozenset()      # giaddr 白名单
    allow_relay: bool = False
    allow_wpad: bool = False
    allow_classless_routes: bool = False
    allow_pxe: bool = False
    require_pending: bool = False                # REQUEST 须对版已发 Offer
    min_lease_s: int = 300
    max_lease_s: int = 86400
    max_hops: int = 4
    max_options: int = 32
    max_packet_bytes: int = 1500
    window_s: int = 60
    max_requests_per_mac: int = 20
    max_macs_per_port: int = 8
    max_declines_per_mac: int = 3
    # DHCPv6
    allowed_servers6: frozenset = frozenset()
    pool6_networks: tuple = ()
    allowed_dns6: frozenset = frozenset()
    allow_reconfigure: bool = False
    max_duid_len: int = 128


@dataclass
class State:
    requests: list = field(default_factory=list)      # (mac, ts)
    declines: list = field(default_factory=list)      # (mac, ts)
    macs_by_port: dict = field(default_factory=dict)  # port -> set(mac)
    pending: dict = field(default_factory=dict)       # xid -> mac (已发 Offer)
    leases: dict = field(default_factory=dict)        # ip -> mac


def _mac_ok(mac):
    if not isinstance(mac, str):
        return False
    parts = mac.lower().replace("-", ":").split(":")
    if len(parts) != 6:
        return False
    try:
        vals = [int(p, 16) for p in parts]
    except ValueError:
        return False
    if any(len(p) != 2 for p in parts):
        return False
    if vals == [0] * 6 or vals == [255] * 6:
        return False
    if vals[0] & 1:                      # 组播 MAC
        return False
    return True


def _norm_mac(mac):
    return mac.lower().replace("-", ":")


def _ip(s):
    try:
        return ipaddress.ip_address(s)
    except (ValueError, TypeError):
        return None


def _in_pool(ip, cfg):
    for net_s in cfg.pool_networks:
        try:
            net = ipaddress.ip_network(net_s)
        except ValueError:
            continue
        if ip in net and ip not in (net.network_address, net.broadcast_address):
            return net
    return None


def validate(msg, cfg, state=None, now=0):
    """返回 (ok, findings). msg 为 dict (parse_packet 产物或同形)."""
    f = []
    if cfg.enabled is not True:
        return False, ["disabled"]
    if not isinstance(msg, dict):
        return False, ["bad_msg"]
    mt = msg.get("msg_type")
    if mt not in CLIENT_TYPES | SERVER_TYPES:
        f.append("bad_msg_type")
    xid = msg.get("xid")
    if not isinstance(xid, int) or isinstance(xid, bool) or not (0 <= xid <= 0xFFFFFFFF):
        f.append("bad_xid")
    chaddr = msg.get("chaddr", "")
    if not _mac_ok(chaddr):
        f.append("bad_chaddr")
        chaddr = ""
    else:
        chaddr = _norm_mac(chaddr)
    hops = msg.get("hops", 0)
    if not isinstance(hops, int) or hops < 0 or hops > cfg.max_hops:
        f.append("bad_hops")
    options = msg.get("options") or {}
    if not isinstance(options, dict) or len(options) > cfg.max_options:
        f.append("too_many_options")
        options = options if isinstance(options, dict) else {}

    # 中继面
    giaddr = msg.get("giaddr") or "0.0.0.0"
    relayed = giaddr not in ("0.0.0.0", "", None)
    if relayed:
        if cfg.allow_relay is not True or giaddr not in cfg.allowed_relays:
            f.append("untrusted_relay")
    if 82 in options and not relayed:
        f.append("option82_from_client")   # 客户端伪造电路 ID

    # 危险选项
    for opt in DANGEROUS_OPTS & set(options):
        if opt == 252 and cfg.allow_wpad is True:
            continue
        if opt in (121, 249) and cfg.allow_classless_routes is True:
            continue
        f.append(f"dangerous_option_{opt}")
    if PXE_OPTS & set(options) and cfg.allow_pxe is not True:
        f.append("pxe_option")
    if 52 in options:
        f.append("option_overload")

    reserved = set(cfg.allowed_servers) | set(cfg.allowed_routers) | set(cfg.allowed_dns)

    if mt in SERVER_TYPES:
        src = msg.get("src_ip", "")
        if src not in cfg.allowed_servers:
            f.append("rogue_server")
        if msg.get("server_id") != src:
            f.append("server_id_mismatch")
        if mt in (2, 5):                   # OFFER / ACK 带地址
            yi = _ip(msg.get("yiaddr", ""))
            if yi is None or _in_pool(yi, cfg) is None:
                f.append("yiaddr_outside_pool")
            elif str(yi) in reserved:
                f.append("yiaddr_reserved")
            lease = msg.get("lease_time")
            if not isinstance(lease, int) or not (cfg.min_lease_s <= lease <= cfg.max_lease_s):
                f.append("bad_lease")
            mask = msg.get("subnet_mask")
            net = _in_pool(yi, cfg) if yi else None
            if mask is not None and net is not None and mask != str(net.netmask):
                f.append("mask_mismatch")
            for r in msg.get("routers") or []:
                if r not in cfg.allowed_routers:
                    f.append("rogue_router")
            for d in msg.get("dns") or []:
                if d not in cfg.allowed_dns:
                    f.append("rogue_dns")
            dom = msg.get("domain")
            if dom:
                if not any(dom == a or dom.endswith("." + a) for a in cfg.allowed_domains):
                    f.append("rogue_domain")
    elif mt in CLIENT_TYPES:
        src_mac = msg.get("src_mac", "")
        if not _mac_ok(src_mac) or _norm_mac(src_mac) != chaddr:
            f.append("chaddr_spoof")
        if msg.get("server_id") and mt == 3:
            if msg["server_id"] not in cfg.allowed_servers:
                f.append("request_rogue_server")
        req = msg.get("requested_ip")
        if req:
            rip = _ip(req)
            if rip is None or _in_pool(rip, cfg) is None or str(rip) in reserved:
                f.append("requested_outside_pool")
        if cfg.require_pending and mt == 3 and state is not None:
            if state.pending.get(xid) != chaddr:
                f.append("request_no_pending_offer")
        if mt in (4, 7) and state is not None and state.leases:
            ci = msg.get("ciaddr") or req or ""
            if state.leases.get(ci) != chaddr:
                f.append("release_not_owner")
        # 饿死 / 洪水 (只在形状基本合法时记账, 防坏包污染状态)
        if state is not None and chaddr and not f:
            cutoff = now - cfg.window_s
            state.requests = [(m, t) for m, t in state.requests if t > cutoff]
            state.declines = [(m, t) for m, t in state.declines if t > cutoff]
            if sum(1 for m, _ in state.requests if m == chaddr) >= cfg.max_requests_per_mac:
                f.append("request_flood")
            port = msg.get("port")
            if port is not None:
                macs = state.macs_by_port.setdefault(port, set())
                if chaddr not in macs and len(macs) >= cfg.max_macs_per_port:
                    f.append("starvation_macs_per_port")
            if mt == 4 and sum(1 for m, _ in state.declines if m == chaddr) >= cfg.max_declines_per_mac:
                f.append("decline_flood")
            if not f:
                state.requests.append((chaddr, now))
                if port is not None:
                    state.macs_by_port[port].add(chaddr)
                if mt == 4:
                    state.declines.append((chaddr, now))
    return (not f), f


def parse_packet(data, cfg):
    """BOOTP/DHCPv4 包严格解析. 坏包 raise ValueError."""
    if not isinstance(data, (bytes, bytearray)):
        raise ValueError("not_bytes")
    if len(data) > cfg.max_packet_bytes:
        raise ValueError("too_big")
    if len(data) < 240:
        raise ValueError("too_short")
    op, htype, hlen, hops = data[0], data[1], data[2], data[3]
    if op not in (1, 2) or htype != 1 or hlen != 6:
        raise ValueError("bad_header")
    xid = struct.unpack(">I", data[4:8])[0]
    ciaddr = str(ipaddress.ip_address(data[12:16]))
    yiaddr = str(ipaddress.ip_address(data[16:20]))
    siaddr = str(ipaddress.ip_address(data[20:24]))
    giaddr = str(ipaddress.ip_address(data[24:28]))
    chaddr = ":".join(f"{b:02x}" for b in data[28:34])
    if data[236:240] != MAGIC:
        raise ValueError("bad_magic")
    options = {}
    i = 240
    ended = False
    while i < len(data):
        code = data[i]
        if code == 0:                      # pad
            i += 1
            continue
        if code == 255:                    # end
            ended = True
            i += 1
            break
        if i + 2 > len(data):
            raise ValueError("option_truncated")
        ln = data[i + 1]
        if i + 2 + ln > len(data):
            raise ValueError("option_overrun")
        if code in options:
            raise ValueError("duplicate_option")
        options[code] = bytes(data[i + 2:i + 2 + ln])
        i += 2 + ln
    if not ended:
        raise ValueError("no_end_option")
    if any(b != 0 for b in data[i:]):      # end 后只许 pad
        raise ValueError("trailing_garbage")
    if 53 not in options or len(options[53]) != 1:
        raise ValueError("no_msg_type")

    def _ips(raw):
        if len(raw) % 4:
            raise ValueError("bad_ip_list")
        return [str(ipaddress.ip_address(raw[j:j + 4])) for j in range(0, len(raw), 4)]

    msg = {
        "op": op, "hops": hops, "xid": xid, "chaddr": chaddr,
        "ciaddr": ciaddr, "yiaddr": yiaddr, "siaddr": siaddr, "giaddr": giaddr,
        "msg_type": options[53][0], "options": options,
    }
    if 54 in options:
        if len(options[54]) != 4:
            raise ValueError("bad_server_id")
        msg["server_id"] = str(ipaddress.ip_address(options[54]))
    if 50 in options:
        if len(options[50]) != 4:
            raise ValueError("bad_requested_ip")
        msg["requested_ip"] = str(ipaddress.ip_address(options[50]))
    if 51 in options:
        if len(options[51]) != 4:
            raise ValueError("bad_lease")
        msg["lease_time"] = struct.unpack(">I", options[51])[0]
    if 1 in options:
        if len(options[1]) != 4:
            raise ValueError("bad_mask")
        msg["subnet_mask"] = str(ipaddress.ip_address(options[1]))
    if 3 in options:
        msg["routers"] = _ips(options[3])
    if 6 in options:
        msg["dns"] = _ips(options[6])
    if 15 in options:
        msg["domain"] = options[15].decode("ascii", "strict")
    return msg


def build_packet(msg):
    """测试用组包 (与 parse_packet 对版)."""
    op = 2 if msg.get("msg_type") in SERVER_TYPES else 1
    hdr = bytearray(240)
    hdr[0], hdr[1], hdr[2], hdr[3] = op, 1, 6, msg.get("hops", 0)
    struct.pack_into(">I", hdr, 4, msg.get("xid", 1))
    for off, key in ((12, "ciaddr"), (16, "yiaddr"), (20, "siaddr"), (24, "giaddr")):
        hdr[off:off + 4] = ipaddress.ip_address(msg.get(key) or "0.0.0.0").packed
    hdr[28:34] = bytes(int(p, 16) for p in msg["chaddr"].split(":"))
    hdr[236:240] = MAGIC
    opts = bytearray()

    def add(code, raw):
        opts.extend([code, len(raw)])
        opts.extend(raw)

    add(53, bytes([msg["msg_type"]]))
    if msg.get("server_id"):
        add(54, ipaddress.ip_address(msg["server_id"]).packed)
    if msg.get("requested_ip"):
        add(50, ipaddress.ip_address(msg["requested_ip"]).packed)
    if msg.get("lease_time") is not None:
        add(51, struct.pack(">I", msg["lease_time"]))
    if msg.get("subnet_mask"):
        add(1, ipaddress.ip_address(msg["subnet_mask"]).packed)
    if msg.get("routers"):
        add(3, b"".join(ipaddress.ip_address(r).packed for r in msg["routers"]))
    if msg.get("dns"):
        add(6, b"".join(ipaddress.ip_address(d).packed for d in msg["dns"]))
    if msg.get("domain"):
        add(15, msg["domain"].encode())
    for code, raw in (msg.get("extra_options") or {}).items():
        add(code, raw)
    opts.append(255)
    return bytes(hdr) + bytes(opts)


def validate_v6(msg, cfg):
    """DHCPv6 dict 形校验: 服务器消息白名单/Reconfigure/池/DNS/DUID."""
    f = []
    if cfg.enabled is not True:
        return False, ["disabled"]
    mt = msg.get("msg_type")
    if mt not in range(1, 14):
        f.append("bad_msg_type")
    if mt in (2, 7, 10, 13):               # Advertise Reply Reconfigure Relay-reply
        if msg.get("src_ip") not in cfg.allowed_servers6:
            f.append("rogue_server6")
        if mt == 10 and cfg.allow_reconfigure is not True:
            f.append("reconfigure_refused")
    duid = msg.get("duid") or b""
    if not isinstance(duid, (bytes, bytearray)) or not (2 <= len(duid) <= cfg.max_duid_len):
        f.append("bad_duid")
    for addr in msg.get("addresses") or []:
        ip = _ip(addr)
        ok = False
        if ip is not None and ip.version == 6:
            for net_s in cfg.pool6_networks:
                try:
                    if ip in ipaddress.ip_network(net_s):
                        ok = True
                except ValueError:
                    pass
        if not ok:
            f.append("address_outside_pool6")
    for d in msg.get("dns") or []:
        if d not in cfg.allowed_dns6:
            f.append("rogue_dns6")
    return (not f), f


def _cfg():
    return Config(
        enabled=True,
        allowed_servers=frozenset({"10.0.0.2"}),
        pool_networks=("10.0.0.0/24",),
        allowed_routers=frozenset({"10.0.0.1"}),
        allowed_dns=frozenset({"10.0.0.53"}),
        allowed_domains=("corp.example",),
        allowed_servers6=frozenset({"fd00::2"}),
        pool6_networks=("fd00::/64",),
        allowed_dns6=frozenset({"fd00::53"}),
    )


def _offer():
    return {
        "msg_type": 2, "xid": 42, "chaddr": "aa:bb:cc:dd:ee:01",
        "src_ip": "10.0.0.2", "server_id": "10.0.0.2",
        "yiaddr": "10.0.0.100", "lease_time": 3600,
        "subnet_mask": "255.255.255.0", "routers": ["10.0.0.1"],
        "dns": ["10.0.0.53"], "domain": "corp.example", "options": {53: b"\x02"},
    }


def _discover():
    return {
        "msg_type": 1, "xid": 42, "chaddr": "aa:bb:cc:dd:ee:01",
        "src_mac": "aa:bb:cc:dd:ee:01", "port": "p1", "options": {53: b"\x01"},
    }


def evolve():
    """变异攻击面: 每路变异都必须被堵, 合法样本不误杀."""
    cfg = _cfg()
    attacks = []

    def mut_offer(name, fn):
        m = _offer()
        fn(m)
        attacks.append((name, validate(m, cfg, State(), now=1000)[0]))

    def mut_client(name, fn):
        m = _discover()
        fn(m)
        attacks.append((name, validate(m, cfg, State(), now=1000)[0]))

    mut_offer("rogue_server", lambda m: m.update(src_ip="10.0.0.99", server_id="10.0.0.99"))
    mut_offer("server_id_spoof", lambda m: m.update(server_id="10.0.0.99"))
    mut_offer("yiaddr_outside", lambda m: m.update(yiaddr="192.168.1.5"))
    mut_offer("yiaddr_gateway", lambda m: m.update(yiaddr="10.0.0.1"))
    mut_offer("yiaddr_broadcast", lambda m: m.update(yiaddr="10.0.0.255"))
    mut_offer("rogue_router", lambda m: m.update(routers=["10.0.0.66"]))
    mut_offer("rogue_dns", lambda m: m.update(dns=["8.8.8.8"]))
    mut_offer("rogue_domain", lambda m: m.update(domain="evil.example"))
    mut_offer("lease_too_long", lambda m: m.update(lease_time=99999999))
    mut_offer("mask_mismatch", lambda m: m.update(subnet_mask="255.0.0.0"))
    mut_offer("wpad", lambda m: m["options"].update({252: b"http://evil/wpad.dat"}))
    mut_offer("classless_route", lambda m: m["options"].update({121: b"\x00"}))
    mut_offer("pxe_boot", lambda m: m["options"].update({66: b"evil"}))
    mut_offer("untrusted_relay", lambda m: m.update(giaddr="10.0.0.77"))
    mut_client("mac_spoof", lambda m: m.update(src_mac="aa:bb:cc:dd:ee:99"))
    mut_client("zero_mac", lambda m: m.update(chaddr="00:00:00:00:00:00",
                                               src_mac="00:00:00:00:00:00"))
    mut_client("multicast_mac", lambda m: m.update(chaddr="01:00:5e:00:00:01",
                                                    src_mac="01:00:5e:00:00:01"))
    mut_client("option82_forge", lambda m: m["options"].update({82: b"\x01\x02ab"}))
    mut_client("requested_outside", lambda m: m.update(msg_type=3,
                                                        requested_ip="172.16.0.5"))
    # 饿死: 同端口塞满 distinct MAC 后新 MAC 拒
    st = State()
    for i in range(cfg.max_macs_per_port):
        m = _discover()
        m["chaddr"] = m["src_mac"] = f"aa:bb:cc:dd:ee:{i:02x}"
        validate(m, cfg, st, now=1000)
    m = _discover()
    m["chaddr"] = m["src_mac"] = "aa:bb:cc:dd:ee:ff"
    attacks.append(("starvation", validate(m, cfg, st, now=1000)[0]))
    # 请求洪水
    st = State()
    for _ in range(cfg.max_requests_per_mac):
        validate(_discover(), cfg, st, now=1000)
    attacks.append(("request_flood", validate(_discover(), cfg, st, now=1000)[0]))
    leaked = [n for n, ok in attacks if ok]
    return {"attacks": len(attacks), "leaked": len(leaked), "names": leaked,
            "sealed": not leaked}


def selftest():
    cfg = _cfg()
    n = 0

    def check(cond, name):
        nonlocal n
        assert cond, name
        n += 1

    check(validate(_offer(), cfg, State(), now=1000)[0], "good offer")
    check(validate(_discover(), cfg, State(), now=1000)[0], "good discover")
    check(not validate(_offer(), Config(), State())[0], "disabled fail-closed")
    check(not validate(_offer(), _cfg().__class__(enabled=True), State())[0],
          "no whitelist fail-closed")
    # 包解析往返
    pkt = build_packet(_offer())
    parsed = parse_packet(pkt, cfg)
    parsed["src_ip"] = "10.0.0.2"
    check(validate(parsed, cfg, State(), now=1000)[0], "packet roundtrip offer")
    check(parsed["yiaddr"] == "10.0.0.100" and parsed["dns"] == ["10.0.0.53"],
          "packet fields")
    for name, bad in [
        ("short", pkt[:100]),
        ("bad magic", pkt[:236] + b"\x00\x00\x00\x00" + pkt[240:]),
        ("option overrun", pkt[:-1] + bytes([43, 200, 1, 2])),
        ("duplicate option", pkt[:-1] + bytes([53, 1, 2, 255])),
        ("trailing garbage", pkt + b"\x01\x02"),
        ("no end", pkt[:-1]),
    ]:
        try:
            parse_packet(bad, cfg)
            check(False, name)
        except ValueError:
            check(True, name)
    # config 不写死: 改租期上限后长租期放行, 开 WPAD 后放行
    cfg2 = _cfg()
    cfg2.max_lease_s = 99999999
    m = _offer()
    m["lease_time"] = 5000000
    check(validate(m, cfg2, State(), now=1000)[0], "lease config injected")
    cfg3 = _cfg()
    cfg3.allow_wpad = True
    m = _offer()
    m["options"][252] = b"http://wpad.corp.example/wpad.dat"
    check(validate(m, cfg3, State(), now=1000)[0], "wpad config opened")
    # pending 对版
    cfg4 = _cfg()
    cfg4.require_pending = True
    st = State(pending={42: "aa:bb:cc:dd:ee:01"})
    req = _discover()
    req["msg_type"] = 3
    check(validate(req, cfg4, st, now=1000)[0], "request pending ok")
    req2 = dict(req, xid=99)
    check(not validate(req2, cfg4, st, now=1000)[0], "request no pending refused")
    # DHCPv6
    good6 = {"msg_type": 7, "src_ip": "fd00::2", "duid": b"\x00\x01\x00\x01abcd",
             "addresses": ["fd00::100"], "dns": ["fd00::53"]}
    check(validate_v6(good6, cfg)[0], "good v6 reply")
    check(not validate_v6(dict(good6, src_ip="fd00::99"), cfg)[0], "rogue v6")
    check(not validate_v6(dict(good6, msg_type=10), cfg)[0], "reconfigure refused")
    check(not validate_v6(dict(good6, dns=["2001:4860:4860::8888"]), cfg)[0],
          "rogue dns6")
    ev = evolve()
    check(ev["sealed"] and ev["leaked"] == 0, f"evolve sealed {ev['names']}")
    print(f"dhcp_code selftest {n}/{n} exit0 attacks={ev['attacks']} "
          f"leaked=0 sellable=0 charging=false")
    return 0


if __name__ == "__main__":
    raise SystemExit(selftest())
