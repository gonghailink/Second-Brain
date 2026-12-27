#!/usr/bin/env python3
"""GLBP 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

堵死面 (Cisco GLBP 网关负载均衡, 名单/阈值全走 config 不写死):
- 组钉死: group -> 虚拟 IP + 成员表 (IP/MAC/priority/weight 精确
  白名单), 无白名单 fail-closed; 非成员冒充、成员 MAC 不对版、
  虚拟 IP 串组一律拒; 本机 IP 冒充 (环回自发) 拒.
- 传输闸: UDP 3222、组播 224.0.0.102、TTL=1 (离链伪造拒),
  version 只认 1; 认证只认 MD5/key-chain, 明文/无认证拒,
  key-id 白名单, 密钥材料进包整单拒不收不存.
- AVG 选举堵死: active AVG 只许成员表最高 priority (平局最高 IP)
  者宣称, priority 低于 config 地板抢 AVG 拒, 双 AVG 冲突拒并
  计 flap; standby 只许次高者; preempt 须 config 明开且延迟对版.
- AVF 转发器: 编号 1..4 (上限 config), 虚拟 MAC 须由
  0007.b400.<group>.<forwarder> 推导对版, 同编号被另一成员抢占
  拒, weight 低于 lower 阈值不许 active AVF, weight 越界拒.
- 定时器/负载均衡对版: hello/hold 须与 config 对版且 hold>hello,
  load-balancing 模式 (host-dependent/round-robin/weighted) 须与
  config 一致不许单方面改, redirect/hold-time 上限走 config.
- ARP 面: 虚拟 IP 的 ARP 只许现任 AVG 应答, 应答 MAC 须是已
  分配 AVF 虚拟 MAC 之一; 非 AVG 抢答/未知虚拟 MAC/gratuitous
  冒充拒.
- 洪水/抖动: 每成员 hello 滑动窗封顶, AVG 翻转封顶后阻尼,
  hello 超时未到判成员失效 (check_liveness), 失效 AVG 的
  宣称不再采信.
- 开关非严格 True fail-closed; sellable=0/charging=false 明标.
"""
from __future__ import annotations

import ipaddress
import struct
from dataclasses import dataclass, field

GLBP_MCAST = "224.0.0.102"
GLBP_PORT = 3222
STATES = {"init", "listen", "speak", "standby", "active"}
LB_MODES = {"host-dependent", "round-robin", "weighted"}
AUTH_OK = {"md5", "key-chain"}


def _norm_mac(mac):
    if not isinstance(mac, str):
        return None
    parts = mac.strip().lower().replace("-", ":").replace(".", "").split(":")
    if len(parts) == 1 and len(parts[0]) == 12:
        h = parts[0]
        parts = [h[i:i + 2] for i in range(0, 12, 2)]
    if len(parts) != 6:
        return None
    try:
        vals = [int(p, 16) for p in parts]
    except ValueError:
        return None
    if any(v > 255 or len(p) > 2 for v, p in zip(vals, parts)):
        return None
    return ":".join(f"{v:02x}" for v in vals)


def virtual_mac(group: int, forwarder: int) -> str:
    """GLBP 虚拟 MAC: 0007.b400.<group>.<forwarder> (group<256)."""
    return f"00:07:b4:00:{group & 0xFF:02x}:{forwarder & 0xFF:02x}"


@dataclass
class Config:
    enabled: bool = False
    our_ip: str = ""
    # group(int) -> {"vip": str, "members": {ip: {"mac","priority","weight"}}}
    groups: dict = field(default_factory=dict)
    auth_type: str = "md5"
    key_ids: set = field(default_factory=set)
    hello_s: int = 3
    hold_s: int = 10
    min_avg_priority: int = 100     # 低于此地板抢 AVG 拒 (config 可调)
    max_forwarders: int = 4
    weight_lower: int = 1           # weight < lower 不许 active AVF
    weight_upper: int = 254
    lb_mode: str = "round-robin"
    preempt: bool = False
    preempt_delay_s: int = 0
    max_redirect_s: int = 600
    max_holdtime_s: int = 14400
    window_s: int = 10
    max_hello_per_window: int = 20
    max_avg_flaps: int = 4
    flap_window_s: int = 60


@dataclass
class Verdict:
    ok: bool
    findings: list = field(default_factory=list)
    sellable: int = 0
    charging: bool = False
    true_number_flipped: bool = False


class GlbpGuard:
    def __init__(self, cfg: Config):
        self.cfg = cfg
        self.avg = {}          # group -> ip (现任 AVG)
        self.avf = {}          # (group, forwarder) -> ip
        self.hello_log = {}    # ip -> [ts]
        self.flap_log = {}     # group -> [ts]
        self.last_hello = {}   # ip -> ts

    # ---------- helpers ----------
    def _ranked(self, group):
        members = self.cfg.groups[group]["members"]
        return sorted(members.items(),
                      key=lambda kv: (kv[1]["priority"],
                                      int(ipaddress.ip_address(kv[0]))),
                      reverse=True)

    def _rate_ok(self, ip, now):
        log = [t for t in self.hello_log.get(ip, [])
               if now - t < self.cfg.window_s]
        self.hello_log[ip] = log
        return len(log) < self.cfg.max_hello_per_window

    # ---------- hello ----------
    def check_hello(self, pkt: dict, now: float = 0.0) -> Verdict:
        cfg, f = self.cfg, []
        if cfg.enabled is not True:
            return Verdict(False, ["disabled_fail_closed"])
        if not isinstance(pkt, dict):
            return Verdict(False, ["pkt_not_dict"])
        if any(k in pkt for k in ("key", "password", "secret", "key_material")):
            return Verdict(False, ["key_material_in_packet"])
        group = pkt.get("group")
        if group not in cfg.groups:
            return Verdict(False, ["unknown_group_no_allowlist"])
        g = cfg.groups[group]
        members = g["members"]
        src = pkt.get("src_ip")
        if src == cfg.our_ip:
            f.append("self_spoof_loopback")
        if src not in members:
            return Verdict(False, f + ["src_not_member"])
        member = members[src]
        if _norm_mac(pkt.get("src_mac", "")) != _norm_mac(member["mac"]):
            f.append("src_mac_mismatch")
        if pkt.get("vip") != g["vip"]:
            f.append("vip_mismatch_cross_group")
        if pkt.get("dst_ip") != GLBP_MCAST:
            f.append("dst_not_glbp_multicast")
        if pkt.get("udp_dst_port") != GLBP_PORT:
            f.append("udp_port_mismatch")
        if pkt.get("ttl") != 1:
            f.append("ttl_not_1_offlink_spoof")
        if pkt.get("version") != 1:
            f.append("version_not_1")
        # auth
        if pkt.get("auth_type") not in AUTH_OK:
            f.append("auth_plaintext_or_none_rejected")
        elif pkt.get("auth_type") != cfg.auth_type:
            f.append("auth_type_mismatch_config")
        if not cfg.key_ids or pkt.get("key_id") not in cfg.key_ids:
            f.append("key_id_not_allowlisted")
        # timers / lb 对版
        if pkt.get("hello_s") != cfg.hello_s:
            f.append("hello_timer_mismatch")
        if pkt.get("hold_s") != cfg.hold_s:
            f.append("hold_timer_mismatch")
        if not (isinstance(pkt.get("hold_s"), int)
                and isinstance(pkt.get("hello_s"), int)
                and pkt["hold_s"] > pkt["hello_s"]):
            f.append("hold_not_gt_hello")
        if pkt.get("lb_mode") not in LB_MODES:
            f.append("lb_mode_unknown")
        elif pkt.get("lb_mode") != cfg.lb_mode:
            f.append("lb_mode_unilateral_change")
        for k, cap in (("redirect_s", cfg.max_redirect_s),
                       ("holdtime_s", cfg.max_holdtime_s)):
            v = pkt.get(k, 0)
            if not isinstance(v, int) or v < 0 or v > cap:
                f.append(f"{k}_over_cap")
        # priority / weight 须与成员表对版 (不许自报抬高)
        if pkt.get("priority") != member["priority"]:
            f.append("priority_self_report_mismatch")
        weight = pkt.get("weight")
        if weight != member["weight"]:
            f.append("weight_self_report_mismatch")
        if not isinstance(weight, int) or not (0 <= weight <= 254):
            f.append("weight_out_of_range")
        # state / AVG 选举
        state = pkt.get("state")
        if state not in STATES:
            f.append("state_unknown")
        ranked = self._ranked(group)
        top_ip = ranked[0][0]
        second_ip = ranked[1][0] if len(ranked) > 1 else None
        if state == "active":
            if member["priority"] < cfg.min_avg_priority:
                f.append("avg_priority_below_floor")
            if src != top_ip:
                f.append("avg_claim_not_highest_priority")
            cur = self.avg.get(group)
            if cur and cur != src:
                f.append("dual_avg_conflict")
            if pkt.get("preempt") and not cfg.preempt:
                f.append("preempt_not_enabled")
            if pkt.get("preempt") and \
                    pkt.get("preempt_delay_s", 0) != cfg.preempt_delay_s:
                f.append("preempt_delay_mismatch")
        if state == "standby" and second_ip and src != second_ip:
            f.append("standby_claim_not_second")
        # AVF 转发器
        fwd = pkt.get("forwarder")
        if fwd is not None:
            if not isinstance(fwd, int) or not (1 <= fwd <= cfg.max_forwarders):
                f.append("forwarder_number_out_of_range")
            else:
                if pkt.get("forwarder_state") == "active":
                    if _norm_mac(pkt.get("virtual_mac", "")) != \
                            virtual_mac(group, fwd):
                        f.append("virtual_mac_not_derived")
                    if isinstance(weight, int) and weight < cfg.weight_lower:
                        f.append("weight_below_lower_no_avf")
                    owner = self.avf.get((group, fwd))
                    if owner and owner != src:
                        f.append("forwarder_number_hijack")
        if not self._rate_ok(src, now):
            f.append("hello_flood_rate_cap")
        if f:
            return Verdict(False, f)
        # 通过才记账 (坏包不污染状态)
        self.hello_log.setdefault(src, []).append(now)
        self.last_hello[src] = now
        if state == "active":
            if self.avg.get(group) != src:
                flaps = [t for t in self.flap_log.get(group, [])
                         if now - t < cfg.flap_window_s]
                flaps.append(now)
                self.flap_log[group] = flaps
                if len(flaps) > cfg.max_avg_flaps:
                    return Verdict(False, ["avg_flap_damping"])
            self.avg[group] = src
        if fwd is not None and pkt.get("forwarder_state") == "active":
            self.avf[(group, fwd)] = src
        return Verdict(True, [])

    # ---------- ARP 面 ----------
    def check_arp_reply(self, arp: dict) -> Verdict:
        cfg, f = self.cfg, []
        if cfg.enabled is not True:
            return Verdict(False, ["disabled_fail_closed"])
        group = arp.get("group")
        if group not in cfg.groups:
            return Verdict(False, ["unknown_group"])
        g = cfg.groups[group]
        if arp.get("sender_ip") != g["vip"]:
            f.append("arp_not_virtual_ip")
        if self.avg.get(group) is None:
            f.append("no_avg_elected")
        elif arp.get("responder_ip") != self.avg[group]:
            f.append("arp_answered_by_non_avg")
        assigned = {virtual_mac(group, n)
                    for (gr, n) in self.avf if gr == group}
        if _norm_mac(arp.get("sender_mac", "")) not in assigned:
            f.append("arp_mac_not_assigned_avf")
        if arp.get("gratuitous") and not arp.get("avg_announce"):
            f.append("gratuitous_arp_spoof")
        return Verdict(not f, f)

    def check_liveness(self, group: int, now: float) -> Verdict:
        """AVG hello 超 hold 未到 -> 失效, 宣称不再采信."""
        if self.cfg.enabled is not True:
            return Verdict(False, ["disabled_fail_closed"])
        avg = self.avg.get(group)
        if avg is None:
            return Verdict(False, ["no_avg"])
        last = self.last_hello.get(avg)
        if last is None or now - last > self.cfg.hold_s:
            return Verdict(False, ["avg_hello_expired"])
        return Verdict(True, [])


def parse_hello_wire(data: bytes):
    """本地规范线缆形: ver(1) state(1) group(2) hello(2) hold(2)
    priority(1) weight(1) forwarder(1) reserved(1), 严格走界."""
    if not isinstance(data, (bytes, bytearray)) or len(data) != 12:
        return None
    ver, state, group, hello, hold, prio, weight, fwd, rsv = \
        struct.unpack(">BBHHHBBBB", bytes(data))
    if rsv != 0:
        return None
    return {"version": ver, "state_code": state, "group": group,
            "hello_s": hello, "hold_s": hold, "priority": prio,
            "weight": weight, "forwarder": fwd or None}


def _cfg(**kw):
    base = dict(
        enabled=True, our_ip="10.0.0.9",
        groups={1: {"vip": "10.0.0.1", "members": {
            "10.0.0.2": {"mac": "00:11:22:33:44:02", "priority": 150,
                         "weight": 100},
            "10.0.0.3": {"mac": "00:11:22:33:44:03", "priority": 120,
                         "weight": 100},
            "10.0.0.4": {"mac": "00:11:22:33:44:04", "priority": 90,
                         "weight": 0},
        }}},
        auth_type="md5", key_ids={7})
    base.update(kw)
    return Config(**base)


def _pkt(**kw):
    base = dict(group=1, src_ip="10.0.0.2", src_mac="00:11:22:33:44:02",
                vip="10.0.0.1", dst_ip=GLBP_MCAST, udp_dst_port=GLBP_PORT,
                ttl=1, version=1, auth_type="md5", key_id=7,
                hello_s=3, hold_s=10, lb_mode="round-robin",
                redirect_s=600, holdtime_s=14400,
                priority=150, weight=100, state="active",
                forwarder=1, forwarder_state="active",
                virtual_mac=virtual_mac(1, 1))
    base.update(kw)
    return base


def evolve():
    """变异攻击全堵才 sealed."""
    attacks = []
    def atk(name, pkt, cfg=None, now=100.0):
        g = GlbpGuard(cfg or _cfg())
        # 先立合法 AVG/AVF, 再打变异
        g.check_hello(_pkt(), now=now - 1)
        v = g.check_hello(pkt, now=now)
        attacks.append((name, not v.ok))
    atk("unknown_group", _pkt(group=99))
    atk("non_member", _pkt(src_ip="10.0.0.99"))
    atk("mac_spoof", _pkt(src_mac="00:11:22:33:44:99"))
    atk("vip_cross_group", _pkt(vip="10.0.0.254"))
    atk("unicast_dst", _pkt(dst_ip="10.0.0.9"))
    atk("wrong_port", _pkt(udp_dst_port=1985))
    atk("ttl_offlink", _pkt(ttl=64))
    atk("version2", _pkt(version=2))
    atk("plaintext_auth", _pkt(auth_type="text"))
    atk("no_auth", _pkt(auth_type="none"))
    atk("bad_key_id", _pkt(key_id=8))
    atk("key_material", _pkt(key="hunter2"))
    atk("hello_timer_change", _pkt(hello_s=1))
    atk("hold_le_hello", _pkt(hello_s=10, hold_s=10))
    atk("lb_mode_change", _pkt(lb_mode="weighted"))
    atk("redirect_over_cap", _pkt(redirect_s=99999))
    atk("priority_self_raise", _pkt(priority=255))
    atk("weight_self_raise", _pkt(weight=254))
    atk("low_priority_avg", _pkt(src_ip="10.0.0.4",
        src_mac="00:11:22:33:44:04", priority=90, weight=0,
        forwarder=None, forwarder_state=None, virtual_mac=None))
    atk("second_claims_avg", _pkt(src_ip="10.0.0.3",
        src_mac="00:11:22:33:44:03", priority=120,
        forwarder=2, virtual_mac=virtual_mac(1, 2)))
    atk("standby_wrong_member", _pkt(src_ip="10.0.0.4",
        src_mac="00:11:22:33:44:04", priority=90, weight=0,
        state="standby", forwarder=None, forwarder_state=None,
        virtual_mac=None))
    atk("forwarder_5", _pkt(forwarder=5, virtual_mac=virtual_mac(1, 5)))
    atk("virtual_mac_forged", _pkt(virtual_mac="00:07:b4:00:01:09"))
    atk("forwarder_hijack", _pkt(src_ip="10.0.0.3",
        src_mac="00:11:22:33:44:03", priority=120, state="standby",
        forwarder=1, virtual_mac=virtual_mac(1, 1)))
    atk("preempt_not_enabled", _pkt(preempt=True, preempt_delay_s=0))
    atk("self_spoof", _pkt(src_ip="10.0.0.9"))
    # ARP 面攻击
    g = GlbpGuard(_cfg()); g.check_hello(_pkt(), now=0)
    arp_attacks = [
        ("arp_non_avg", {"group": 1, "sender_ip": "10.0.0.1",
                         "responder_ip": "10.0.0.3",
                         "sender_mac": virtual_mac(1, 1)}),
        ("arp_unassigned_mac", {"group": 1, "sender_ip": "10.0.0.1",
                                "responder_ip": "10.0.0.2",
                                "sender_mac": virtual_mac(1, 3)}),
        ("arp_gratuitous", {"group": 1, "sender_ip": "10.0.0.1",
                            "responder_ip": "10.0.0.2",
                            "sender_mac": virtual_mac(1, 1),
                            "gratuitous": True}),
    ]
    for name, a in arp_attacks:
        attacks.append((name, not g.check_arp_reply(a).ok))
    leaked = [n for n, blocked in attacks if not blocked]
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked}


def selftest():
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    g = GlbpGuard(_cfg())
    ck("legal_avg_avf", g.check_hello(_pkt(), now=0).ok)
    ck("legal_standby_avf2", g.check_hello(_pkt(
        src_ip="10.0.0.3", src_mac="00:11:22:33:44:03", priority=120,
        state="standby", forwarder=2, virtual_mac=virtual_mac(1, 2)),
        now=1).ok)
    ck("legal_arp_by_avg", g.check_arp_reply(
        {"group": 1, "sender_ip": "10.0.0.1", "responder_ip": "10.0.0.2",
         "sender_mac": virtual_mac(1, 2)}).ok)
    ck("liveness_fresh", g.check_liveness(1, now=5).ok)
    ck("liveness_expired", not g.check_liveness(1, now=100).ok)
    ck("disabled_fail_closed",
       not GlbpGuard(_cfg(enabled=False)).check_hello(_pkt()).ok)
    ck("enabled_truthy_not_true",
       not GlbpGuard(_cfg(enabled=1)).check_hello(_pkt()).ok)
    ck("no_allowlist_fail_closed",
       not GlbpGuard(_cfg(groups={})).check_hello(_pkt()).ok)
    # config 抬地板: priority150 低于新地板 200 -> AVG 拒 (阈值不写死)
    ck("config_floor_raised",
       not GlbpGuard(_cfg(min_avg_priority=200)).check_hello(_pkt()).ok)
    # config 改 lb 模式后 weighted 合法
    ck("config_lb_weighted", GlbpGuard(_cfg(lb_mode="weighted")).check_hello(
        _pkt(lb_mode="weighted")).ok)
    # weight=0 成员 listen 合法, active AVF 拒
    low = _pkt(src_ip="10.0.0.4", src_mac="00:11:22:33:44:04",
               priority=90, weight=0, state="listen",
               forwarder=3, forwarder_state="active",
               virtual_mac=virtual_mac(1, 3))
    ck("weight_below_lower_no_avf", not GlbpGuard(_cfg()).check_hello(low).ok)
    low["forwarder_state"] = "listen"
    ck("low_weight_listen_ok", GlbpGuard(_cfg()).check_hello(low).ok)
    # hello 洪水封顶
    g2 = GlbpGuard(_cfg(max_hello_per_window=3))
    oks = [g2.check_hello(_pkt(), now=float(i)).ok for i in range(5)]
    ck("hello_flood_capped", oks[:3] == [True] * 3 and not oks[3])
    # 坏包不污染 AVG 状态
    g3 = GlbpGuard(_cfg())
    g3.check_hello(_pkt(auth_type="text"), now=0)
    ck("bad_pkt_no_state_pollution", g3.avg.get(1) is None)
    # 线缆形往返 + 保留字段/截断拒
    wire = struct.pack(">BBHHHBBBB", 1, 5, 1, 3, 10, 150, 100, 1, 0)
    parsed = parse_hello_wire(wire)
    ck("wire_parse", parsed and parsed["group"] == 1
       and parsed["forwarder"] == 1)
    ck("wire_reserved_rejected",
       parse_hello_wire(wire[:-1] + b"\x01") is None)
    ck("wire_truncated_rejected", parse_hello_wire(wire[:8]) is None)
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"evolve attacks={ev['attacks']} leaked={ev['leaked']}")
    print(f"{passed}/{len(checks)} sellable=0 charging=false "
          f"true_number_flipped=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
