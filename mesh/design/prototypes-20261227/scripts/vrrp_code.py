#!/usr/bin/env python3
"""VRRP 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

堵死面 (RFC 5798 VRRPv3 / RFC 3768 VRRPv2, 名单/阈值全走 config 不写死):
- 流氓 Master 堵死: 每 VRID 精确钉死对端 (源 IP + 源 MAC + priority
  + advert interval), 无白名单 fail-closed; 本机 IP/MAC 冒充拒;
  priority 255 只许 VIP 拥有者 (owner), priority 0 (释放) 只许现任
  Master, 高于本机 priority 只许 config 指定 Master, 对端 priority
  与钉死值不符 (偷偷抬优先级抢 Master) 一律拒.
- VIP 劫持堵死: 通告的 virtual IP 集合须与 config 精确对版 (多一个
  少一个换一个全拒), count 须与地址数对版且不超 config 上限;
  gratuitous ARP/NA 只认现任 Master 且源 MAC 须是该 VRID 的虚拟
  MAC (v4 00:00:5e:00:01:xx / v6 00:00:5e:00:02:xx), 冒充拒.
- 双 Master 堵死: 现任 Master 新鲜 (未超 master-down) 时, 异对端
  通告默认拒; 只许 preempt 开 + 更高 priority, 或现任已释放
  (priority 0) / 已过期, 才许接管. Master 翻转次数窗口封顶阻尼.
- 线缆形状闸: type 只认 1 (Advertisement), 目的组播 v4
  224.0.0.18 / v6 ff02::12 精确对版, TTL/hop-limit 必须 255
  (离链伪造拒), IP protocol 112, 接口白名单; v2 默认拒 (config
  明开才放), v2 明文口令认证 (auth type 1) 与 AH (2) 配置层死,
  只认无认证 + 白名单钉死; advert interval 与 config 不符拒
  (改间隔诱发 master-down 抢占堵死).
- 原始包严格走界: v3 IPv4 组包/解析往返对版, 校验和真算
  (伪首部), 截断/尾随/保留位非零/count 与长度不符全拒.
- 洪水/存活: 每对端通告滑动窗封顶 (config); check_liveness 按
  master-down = 3*interval + skew 真算判过期, 未过期不误杀.
- 开关非严格 True fail-closed; sellable=0/charging=false 明标.
"""
from __future__ import annotations

import ipaddress
import struct
from dataclasses import dataclass, field

MCAST_V4 = "224.0.0.18"
MCAST_V6 = "ff02::12"
MCAST_MAC_V4 = "01:00:5e:00:00:12"
MCAST_MAC_V6 = "33:33:00:00:00:12"
IP_PROTO_VRRP = 112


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


def virtual_mac(vrid: int, family: int) -> str:
    return f"00:00:5e:00:{1 if family == 4 else 2:02x}:{vrid:02x}"


@dataclass
class Config:
    enabled: bool = False
    our_ip: str = ""
    our_mac: str = ""
    our_priority: int = 100
    interfaces: set = field(default_factory=set)
    # vrid -> {"family":4|6, "virtual_ips":[...], "advert_interval_cs":100,
    #          "designated_master": src_ip or "",
    #          "peers": {src_ip: {"mac":..,"priority":..}}}
    groups: dict = field(default_factory=dict)
    allow_v2: bool = False          # v2 须 config 明开
    preempt: bool = True
    max_virtual_ips: int = 16
    window_s: int = 10
    max_adv_per_window: int = 30    # 1s 间隔 10s 窗 30 已宽松
    max_master_flaps: int = 4
    flap_window_s: int = 60


@dataclass
class State:
    master: dict = field(default_factory=dict)      # vrid -> src_ip
    last_seen: dict = field(default_factory=dict)   # vrid -> ts
    released: set = field(default_factory=set)      # vrid 已 priority-0 释放
    flaps: dict = field(default_factory=dict)       # vrid -> [ts]
    hits: dict = field(default_factory=dict)        # (vrid,src) -> [ts]
    garp_hits: dict = field(default_factory=dict)   # vrid -> [ts]


def _deny(reason):
    return {"ok": False, "reason": reason, "master_accepted": False,
            "sellable": 0, "charging": False, "true_number_flipped": False}


def _interval_s(cfg: Config, grp: dict) -> float:
    return grp.get("advert_interval_cs", 100) / 100.0


def master_down_s(cfg: Config, grp: dict, priority: int) -> float:
    interval = _interval_s(cfg, grp)
    skew = ((256 - priority) / 256.0) * interval
    return 3 * interval + skew


def check_advert(cfg: Config, st: State, adv: dict, now: float = 0.0) -> dict:
    """adv: {interface, vrid, version, type, priority, count,
    advert_interval_cs (v3) / advert_interval_s (v2), auth_type,
    src_ip, src_mac, dst_ip, dst_mac, ttl, ip_protocol, virtual_ips}"""
    if cfg.enabled is not True:
        return _deny("disabled_fail_closed")
    if not cfg.groups or not cfg.interfaces:
        return _deny("no_allowlist_fail_closed")
    if adv.get("interface") not in cfg.interfaces:
        return _deny("interface_not_allowlisted")
    vrid = adv.get("vrid")
    grp = cfg.groups.get(vrid)
    if grp is None:
        return _deny("vrid_not_allowlisted")
    family = grp.get("family", 4)
    peers = grp.get("peers") or {}
    if not peers:
        return _deny("no_peer_allowlist_fail_closed")
    # 版本/类型/认证
    version = adv.get("version")
    if version == 2:
        if cfg.allow_v2 is not True:
            return _deny("v2_not_allowed")
        if adv.get("auth_type", 0) != 0:
            return _deny("v2_plaintext_or_ah_auth_dead")
        int_s = adv.get("advert_interval_s")
        if not isinstance(int_s, (int, float)) or isinstance(int_s, bool) \
                or int_s * 100 != grp.get("advert_interval_cs", 100):
            return _deny("advert_interval_mismatch")
    elif version == 3:
        if adv.get("auth_type", 0) != 0:
            return _deny("v3_no_auth_field")
        if adv.get("advert_interval_cs") != grp.get("advert_interval_cs", 100):
            return _deny("advert_interval_mismatch")
    else:
        return _deny("bad_version")
    if adv.get("type") != 1:
        return _deny("bad_type_not_advertisement")
    # 线缆形状
    if adv.get("ttl") != 255:
        return _deny("ttl_not_255_offlink_forgery")
    if adv.get("ip_protocol") != IP_PROTO_VRRP:
        return _deny("bad_ip_protocol")
    want_dst = MCAST_V4 if family == 4 else MCAST_V6
    try:
        dst_ok = ipaddress.ip_address(adv.get("dst_ip", "")) == \
            ipaddress.ip_address(want_dst)
    except ValueError:
        dst_ok = False
    if not dst_ok:
        return _deny("bad_multicast_dst")
    if adv.get("dst_mac") is not None:
        want_mac = MCAST_MAC_V4 if family == 4 else MCAST_MAC_V6
        if _norm_mac(adv["dst_mac"]) != want_mac:
            return _deny("bad_multicast_dst_mac")
    # 对端钉死
    src_ip = adv.get("src_ip")
    peer = peers.get(src_ip)
    if peer is None:
        return _deny("src_not_allowlisted_rogue_master")
    if src_ip == cfg.our_ip or _norm_mac(adv.get("src_mac", "")) == \
            _norm_mac(cfg.our_mac):
        return _deny("our_identity_impersonation")
    src_mac = _norm_mac(adv.get("src_mac", ""))
    if src_mac is None or int(src_mac[:2], 16) & 1:
        return _deny("bad_src_mac")
    if src_mac != _norm_mac(peer.get("mac", "")):
        return _deny("src_mac_not_pinned")
    # VIP 集合精确对版
    vips = adv.get("virtual_ips")
    if not isinstance(vips, list) or not vips:
        return _deny("no_virtual_ips")
    if adv.get("count") != len(vips):
        return _deny("count_mismatch")
    if len(vips) > cfg.max_virtual_ips:
        return _deny("too_many_virtual_ips")
    try:
        got = {str(ipaddress.ip_address(v)) for v in vips}
        want = {str(ipaddress.ip_address(v)) for v in grp["virtual_ips"]}
    except (ValueError, KeyError):
        return _deny("bad_virtual_ip")
    if got != want or len(got) != len(vips):
        return _deny("virtual_ip_set_mismatch_hijack")
    # priority 纪律
    prio = adv.get("priority")
    if not isinstance(prio, int) or isinstance(prio, bool) or not 0 <= prio <= 255:
        return _deny("bad_priority")
    if prio == 255 and src_ip not in want:
        return _deny("priority_255_not_vip_owner")
    if prio != 0 and prio != peer.get("priority"):
        return _deny("priority_not_pinned_sneaky_raise")
    if prio > cfg.our_priority and grp.get("designated_master") != src_ip \
            and prio != 255:
        return _deny("higher_priority_not_designated_master")
    # 洪水闸 (坏包不消耗合法预算: 只对已过形状闸的通告计数)
    key = (vrid, src_ip)
    hits = [t for t in st.hits.get(key, []) if now - t < cfg.window_s]
    if len(hits) >= cfg.max_adv_per_window:
        st.hits[key] = hits
        return _deny("advert_flood")
    # priority 0 释放: 只许现任 Master
    cur = st.master.get(vrid)
    if prio == 0:
        if cur != src_ip:
            return _deny("priority_0_release_not_current_master")
        hits.append(now)
        st.hits[key] = hits
        st.released.add(vrid)
        st.last_seen[vrid] = now
        return {"ok": True, "reason": "master_released",
                "master_accepted": False, "released": True,
                "sellable": 0, "charging": False,
                "true_number_flipped": False}
    # 双 Master: 现任新鲜且异对端通告
    if cur is not None and cur != src_ip and vrid not in st.released:
        cur_peer = peers.get(cur) or {}
        down = master_down_s(cfg, grp, cur_peer.get("priority", 100))
        fresh = now - st.last_seen.get(vrid, -1e18) < down
        if fresh:
            takeover = cfg.preempt is True and \
                prio > cur_peer.get("priority", 100)
            if not takeover:
                return _deny("dual_master_current_fresh")
    # Master 翻转阻尼
    if cur is not None and cur != src_ip:
        flaps = [t for t in st.flaps.get(vrid, [])
                 if now - t < cfg.flap_window_s]
        if len(flaps) >= cfg.max_master_flaps:
            st.flaps[vrid] = flaps
            return _deny("master_flap_damping")
        flaps.append(now)
        st.flaps[vrid] = flaps
    hits.append(now)
    st.hits[key] = hits
    st.master[vrid] = src_ip
    st.last_seen[vrid] = now
    st.released.discard(vrid)
    return {"ok": True, "reason": "master_advert_accepted",
            "master_accepted": True, "master": src_ip, "vrid": vrid,
            "virtual_mac": virtual_mac(vrid, family),
            "sellable": 0, "charging": False, "true_number_flipped": False}


def check_garp(cfg: Config, st: State, garp: dict, now: float = 0.0) -> dict:
    """gratuitous ARP/NA: {vrid, sender_ip, sender_mac, src_ip}"""
    if cfg.enabled is not True:
        return _deny("disabled_fail_closed")
    vrid = garp.get("vrid")
    grp = cfg.groups.get(vrid)
    if grp is None:
        return _deny("vrid_not_allowlisted")
    family = grp.get("family", 4)
    try:
        sender = str(ipaddress.ip_address(garp.get("sender_ip", "")))
        want = {str(ipaddress.ip_address(v)) for v in grp["virtual_ips"]}
    except (ValueError, KeyError):
        return _deny("bad_sender_ip")
    if sender not in want:
        return _deny("garp_sender_not_vip")
    if _norm_mac(garp.get("sender_mac", "")) != virtual_mac(vrid, family):
        return _deny("garp_mac_not_virtual_mac_spoof")
    if st.master.get(vrid) != garp.get("src_ip"):
        return _deny("garp_not_current_master")
    hits = [t for t in st.garp_hits.get(vrid, []) if now - t < cfg.window_s]
    if len(hits) >= cfg.max_adv_per_window:
        st.garp_hits[vrid] = hits
        return _deny("garp_flood")
    hits.append(now)
    st.garp_hits[vrid] = hits
    return {"ok": True, "reason": "garp_accepted", "master_accepted": True,
            "sellable": 0, "charging": False, "true_number_flipped": False}


def check_liveness(cfg: Config, st: State, vrid: int, now: float) -> dict:
    grp = cfg.groups.get(vrid) or {}
    cur = st.master.get(vrid)
    if cur is None:
        return {"master": None, "expired": True, "takeover_allowed": True}
    prio = (grp.get("peers") or {}).get(cur, {}).get("priority", 100)
    down = master_down_s(cfg, grp, prio)
    expired = vrid in st.released or now - st.last_seen.get(vrid, -1e18) >= down
    return {"master": cur, "expired": expired,
            "takeover_allowed": expired, "master_down_s": down}


# ---- 原始包 v3 IPv4: 组包/解析, 校验和真算 (伪首部) ----
def _checksum(data: bytes) -> int:
    if len(data) % 2:
        data += b"\x00"
    total = sum(struct.unpack(f">{len(data)//2}H", data))
    while total >> 16:
        total = (total & 0xFFFF) + (total >> 16)
    return (~total) & 0xFFFF


def build_packet(adv: dict) -> bytes:
    vips = [ipaddress.ip_address(v).packed for v in adv["virtual_ips"]]
    hdr = struct.pack(">BBBBHH", (3 << 4) | 1, adv["vrid"],
                      adv["priority"], len(vips),
                      adv["advert_interval_cs"], 0)
    body = hdr + b"".join(vips)
    pseudo = (ipaddress.ip_address(adv["src_ip"]).packed
              + ipaddress.ip_address(MCAST_V4).packed
              + struct.pack(">BBH", 0, IP_PROTO_VRRP, len(body)))
    csum = _checksum(pseudo + body)
    body = body[:6] + struct.pack(">H", csum) + body[8:]
    return body


def parse_packet(data: bytes, src_ip: str) -> dict:
    if len(data) < 8:
        raise ValueError("truncated")
    ver_type, vrid, prio, count, interval_cs, csum = \
        struct.unpack(">BBBBHH", data[:8])
    if ver_type >> 4 != 3 or ver_type & 0x0F != 1:
        raise ValueError("bad_version_type")
    if count == 0 or len(data) != 8 + 4 * count:
        raise ValueError("count_length_mismatch_or_trailing")
    pseudo = (ipaddress.ip_address(src_ip).packed
              + ipaddress.ip_address(MCAST_V4).packed
              + struct.pack(">BBH", 0, IP_PROTO_VRRP, len(data)))
    if _checksum(pseudo + data) != 0:
        raise ValueError("bad_checksum")
    vips = [str(ipaddress.ip_address(data[8 + 4 * i:12 + 4 * i]))
            for i in range(count)]
    return {"version": 3, "type": 1, "vrid": vrid, "priority": prio,
            "count": count, "advert_interval_cs": interval_cs,
            "virtual_ips": vips, "src_ip": src_ip}


# ---- 自测 ----
def _cfg(**kw):
    base = dict(
        enabled=True, our_ip="10.0.0.3", our_mac="00:11:22:33:44:03",
        our_priority=100, interfaces={"eth0"},
        groups={1: {"family": 4, "virtual_ips": ["10.0.0.1"],
                    "advert_interval_cs": 100,
                    "designated_master": "10.0.0.2",
                    "peers": {
                        "10.0.0.2": {"mac": "00:11:22:33:44:02",
                                     "priority": 150},
                        "10.0.0.4": {"mac": "00:11:22:33:44:04",
                                     "priority": 90}}}})
    base.update(kw)
    return Config(**base)


def _adv(**kw):
    base = dict(interface="eth0", vrid=1, version=3, type=1, priority=150,
                count=1, advert_interval_cs=100, auth_type=0,
                src_ip="10.0.0.2", src_mac="00:11:22:33:44:02",
                dst_ip=MCAST_V4, dst_mac=MCAST_MAC_V4, ttl=255,
                ip_protocol=112, virtual_ips=["10.0.0.1"])
    base.update(kw)
    return base


def evolve() -> dict:
    """变异攻击全堵才 sealed; 合法通告不误杀."""
    attacks = [
        ("流氓Master未知源", _adv(src_ip="10.0.0.9",
                                  src_mac="00:11:22:33:44:09")),
        ("源MAC冒充", _adv(src_mac="00:11:22:33:44:99")),
        ("本机身份冒充", _adv(src_ip="10.0.0.3",
                              src_mac="00:11:22:33:44:03")),
        ("偷抬priority抢Master", _adv(priority=200)),
        ("priority255非VIP拥有者", _adv(priority=255)),
        ("VIP劫持换地址", _adv(virtual_ips=["10.0.0.66"])),
        ("VIP多加一个", _adv(count=2,
                             virtual_ips=["10.0.0.1", "10.0.0.66"])),
        ("count撒谎", _adv(count=2)),
        ("TTL非255离链伪造", _adv(ttl=64)),
        ("目的非组播", _adv(dst_ip="10.0.0.3")),
        ("目的MAC错", _adv(dst_mac="01:00:5e:00:00:99")),
        ("protocol错", _adv(ip_protocol=17)),
        ("改advert间隔抢占", _adv(advert_interval_cs=10)),
        ("v2降级", _adv(version=2, advert_interval_s=1)),
        ("v2明文口令认证", _adv(version=2, advert_interval_s=1, auth_type=1)),
        ("type非通告", _adv(type=2)),
        ("VRID未登记", _adv(vrid=7)),
        ("接口未登记", _adv(interface="eth9")),
        ("组播源MAC", _adv(src_mac="01:11:22:33:44:02")),
        ("priority越界", _adv(priority=256)),
    ]
    leaked = []
    for label, bad in attacks:
        cfg = _cfg(allow_v2=True) if "明文" in label else _cfg()
        if check_advert(cfg, State(), bad, now=100.0)["ok"]:
            leaked.append(label)
    # 双 Master: 现任新鲜, 低 priority 对端通告拒
    st = State()
    check_advert(_cfg(), st, _adv(), now=100.0)
    dual = _adv(src_ip="10.0.0.4", src_mac="00:11:22:33:44:04", priority=90)
    if check_advert(_cfg(), st, dual, now=101.0)["ok"]:
        leaked.append("双Master低优先级")
    # priority 0 释放伪造: 非现任释放拒
    if check_advert(_cfg(), st, _adv(src_ip="10.0.0.4",
                                     src_mac="00:11:22:33:44:04",
                                     priority=0), now=101.0)["ok"]:
        leaked.append("priority0释放伪造")
    # GARP 冒充: 非虚拟 MAC / 非现任 Master
    garp = {"vrid": 1, "sender_ip": "10.0.0.1",
            "sender_mac": "00:11:22:33:44:02", "src_ip": "10.0.0.2"}
    if check_garp(_cfg(), st, garp, now=101.0)["ok"]:
        leaked.append("GARP非虚拟MAC")
    garp2 = {"vrid": 1, "sender_ip": "10.0.0.1",
             "sender_mac": virtual_mac(1, 4), "src_ip": "10.0.0.4"}
    if check_garp(_cfg(), st, garp2, now=101.0)["ok"]:
        leaked.append("GARP非现任Master")
    legit_ok = check_advert(_cfg(), State(), _adv(), now=100.0)["ok"]
    return {"attacks": len(attacks) + 4, "leaked": leaked,
            "sealed": not leaked and legit_ok}


def selftest() -> int:
    n = ok = 0

    def t(cond, label):
        nonlocal n, ok
        n += 1
        ok += bool(cond)
        print(("PASS" if cond else "FAIL"), label)

    cfg, st = _cfg(), State()
    r = check_advert(cfg, st, _adv(), now=100.0)
    t(r["ok"] and r["master_accepted"]
      and r["virtual_mac"] == "00:00:5e:00:01:01", "合法Master通告接受")
    t(not check_advert(_cfg(enabled=False), State(), _adv())["ok"],
      "开关关fail-closed")
    t(not check_advert(_cfg(enabled=1), State(), _adv())["ok"],
      "开关非严格True拒")
    t(not check_advert(_cfg(groups={}), State(), _adv())["ok"],
      "无白名单fail-closed")
    # 现任释放后低优先级接管合法
    r = check_advert(cfg, st, _adv(priority=0), now=101.0)
    t(r["ok"] and r["released"], "现任priority0释放")
    r = check_advert(cfg, st, _adv(src_ip="10.0.0.4",
                                   src_mac="00:11:22:33:44:04",
                                   priority=90), now=101.5)
    t(r["ok"] and r["master"] == "10.0.0.4", "释放后接管合法")
    # GARP 合法: 现任 + 虚拟 MAC
    r = check_garp(cfg, st, {"vrid": 1, "sender_ip": "10.0.0.1",
                             "sender_mac": virtual_mac(1, 4),
                             "src_ip": "10.0.0.4"}, now=102.0)
    t(r["ok"], "现任Master虚拟MAC GARP放行")
    # liveness: 未过期不误杀, 过 master-down 可接管
    live = check_liveness(cfg, st, 1, now=103.0)
    t(not live["expired"] and not live["takeover_allowed"], "未过期不误杀")
    live = check_liveness(cfg, st, 1, now=101.5 + live["master_down_s"] + 1)
    t(live["expired"] and live["takeover_allowed"], "过期可接管")
    # v2 config 明开 + 无认证放行 (阈值/开关走 config)
    r = check_advert(_cfg(allow_v2=True), State(),
                     _adv(version=2, advert_interval_s=1), now=100.0)
    t(r["ok"], "v2明开无认证放行 (config)")
    # 洪水上限走 config: 上限 2 时第 3 次拒
    st2 = State()
    cfg2 = _cfg(max_adv_per_window=2)
    check_advert(cfg2, st2, _adv(), now=100.0)
    check_advert(cfg2, st2, _adv(), now=100.1)
    t(not check_advert(cfg2, st2, _adv(), now=100.2)["ok"],
      "通告洪水封顶 (config)")
    # 原始包往返 + 篡改拒
    pkt = build_packet(_adv())
    parsed = parse_packet(pkt, "10.0.0.2")
    parsed.update(interface="eth0", src_mac="00:11:22:33:44:02",
                  dst_ip=MCAST_V4, dst_mac=MCAST_MAC_V4, ttl=255,
                  ip_protocol=112, auth_type=0)
    t(check_advert(_cfg(), State(), parsed, now=100.0)["ok"],
      "原始包解析往返对版")
    for label, bad in [("截断包拒", pkt[:8]),
                       ("尾随垃圾拒", pkt + b"\x00"),
                       ("篡改校验和拒", pkt[:11] + b"\x63" + pkt[12:])]:
        try:
            parse_packet(bad, "10.0.0.2")
            t(False, label)
        except ValueError:
            t(True, label)
    ev = evolve()
    t(ev["sealed"] and not ev["leaked"],
      f"evolve {ev['attacks']}路全堵 leaked=0")
    print(f"{ok}/{n} exit={0 if ok == n else 1} sellable=0 charging=false "
          f"本地准备明标")
    return 0 if ok == n else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
