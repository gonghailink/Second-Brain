#!/usr/bin/env python3
"""LACP 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

堵死面 (IEEE 802.1AX 链路聚合, 名单/阈值全走 config 不写死):
- 对端钉死: partner system-id (MAC) + system-priority + key 精确
  白名单, 无白名单 fail-closed; 本机 system-id 冒充 (环回/自环)
  一律拒; actor/partner 镜像对版: 收到的 PDU 里 actor 须是对端、
  partner 须是本机 (system/priority/key/port 全对), 错接线/串话/
  伪造 PDU 堵死.
- 端口白名单: 本机 port 与对端 port-number/priority 精确钉死,
  同一对端端口出现在两条本机链路 (重复/克隆) 拒, 聚合成员数
  上下限走 config (超 max 拒入, 低于 min 不许 distributing).
- 状态位一致性 (防半开黑洞): distributing=>collecting=>sync=>
  aggregation 逐级必备, 跳级拒; defaulted/expired 置位拒入聚合;
  activity/timeout 须与 config 模式对版 (active/passive、fast/slow
  不许对端单方面改), expired+distributing 矛盾组合拒.
- 帧形状闸: dst 须 01:80:c2:00:00:02 慢协议组播, ethertype
  0x8809, subtype=1 (LACP), version=1, TLV 序 actor(0x01/20) ->
  partner(0x02/20) -> collector(0x03/16) -> terminator(0x00/0),
  长度逐项走界、保留字段须零、尾随只许零填充; 源 MAC 须单播
  且与 actor system-id 对版 (config 可关, 默认开).
- collector max-delay 上限走 config, 超限拒 (防对端拖死收集).
- 速率/抖动: 每端口 PDU 滑动窗封顶 (LACP flood), 状态翻转
  (sync 掉/回) 次数封顶后阻尼 (flap damping), PDU 超时未到
  判 expired 不许继续 distributing (check_liveness).
- 开关非严格 True fail-closed; sellable=0/charging=false 明标.
"""
from __future__ import annotations

import struct
from dataclasses import dataclass, field

SLOW_DST = "01:80:c2:00:00:02"
ETHERTYPE_SLOW = 0x8809
SUBTYPE_LACP = 1
# state bits
ACTIVITY, TIMEOUT, AGGREGATION, SYNC = 0x01, 0x02, 0x04, 0x08
COLLECTING, DISTRIBUTING, DEFAULTED, EXPIRED = 0x10, 0x20, 0x40, 0x80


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


@dataclass
class Config:
    enabled: bool = False
    # 本机身份 (镜像对版用)
    our_system_id: str = ""
    our_system_priority: int = 32768
    our_key: int = 1
    # 对端钉死: system_id -> {"priority": int, "key": int}
    partners: dict = field(default_factory=dict)
    # 本机端口 -> 对端 (port_number, port_priority) 精确钉死
    port_map: dict = field(default_factory=dict)
    require_src_mac_match: bool = True
    activity: str = "active"        # active|passive, 对端须对版
    timeout: str = "fast"           # fast(1s)|slow(30s), 对端须对版
    min_links: int = 1
    max_links: int = 8
    max_collector_delay: int = 0    # 0=只许 0; 走 config 可抬
    window_s: int = 10
    max_pdu_per_window: int = 30    # fast=1/s, 30/10s 已宽松
    max_flaps: int = 4              # 窗口内 sync 翻转上限
    flap_window_s: int = 60
    pdu_timeout_s: int = 3          # fast 3x1s; slow 须 config 抬 90


@dataclass
class State:
    members: dict = field(default_factory=dict)    # our_port -> partner_port
    last_seen: dict = field(default_factory=dict)  # our_port -> ts
    last_sync: dict = field(default_factory=dict)  # our_port -> bool
    flaps: dict = field(default_factory=dict)      # our_port -> [ts]
    hits: dict = field(default_factory=dict)       # our_port -> [ts]


def _deny(reason):
    return {"ok": False, "reason": reason, "bundled": False,
            "sellable": 0, "charging": False, "true_number_flipped": False}


def check_pdu(cfg: Config, st: State, pdu: dict, now: float = 0.0) -> dict:
    """pdu: {our_port, src_mac, dst_mac, ethertype, subtype, version,
    actor:{system_id,system_priority,key,port_number,port_priority,state},
    partner:{...同形}, collector_delay}"""
    if cfg.enabled is not True:
        return _deny("disabled_fail_closed")
    if not cfg.partners or not cfg.port_map:
        return _deny("no_allowlist_fail_closed")
    our_port = pdu.get("our_port")
    if our_port not in cfg.port_map:
        return _deny("our_port_not_allowlisted")
    # 帧头形状
    if _norm_mac(pdu.get("dst_mac", "")) != SLOW_DST:
        return _deny("bad_dst_mac")
    if pdu.get("ethertype") != ETHERTYPE_SLOW:
        return _deny("bad_ethertype")
    if pdu.get("subtype") != SUBTYPE_LACP:
        return _deny("bad_subtype")
    if pdu.get("version") != 1:
        return _deny("bad_version")
    src = _norm_mac(pdu.get("src_mac", ""))
    if src is None or int(src[:2], 16) & 1:
        return _deny("bad_src_mac")
    actor, partner = pdu.get("actor") or {}, pdu.get("partner") or {}
    a_sys = _norm_mac(actor.get("system_id", ""))
    p_sys = _norm_mac(partner.get("system_id", ""))
    our_sys = _norm_mac(cfg.our_system_id)
    if a_sys is None or p_sys is None or our_sys is None:
        return _deny("bad_system_id")
    if a_sys == our_sys:
        return _deny("self_loop_actor_is_us")
    # 对端钉死
    pin = cfg.partners.get(a_sys)
    if pin is None:
        return _deny("partner_not_allowlisted")
    if actor.get("system_priority") != pin.get("priority"):
        return _deny("partner_priority_mismatch")
    if actor.get("key") != pin.get("key"):
        return _deny("partner_key_mismatch")
    if cfg.require_src_mac_match and src != a_sys:
        return _deny("src_mac_not_actor_system")
    # 镜像对版: PDU 里 partner 须是本机
    if p_sys != our_sys:
        return _deny("mirror_partner_not_us_miswire")
    if partner.get("system_priority") != cfg.our_system_priority:
        return _deny("mirror_our_priority_mismatch")
    if partner.get("key") != cfg.our_key:
        return _deny("mirror_our_key_mismatch")
    if partner.get("port_number") != our_port:
        return _deny("mirror_our_port_mismatch")
    # 端口钉死 + 克隆检查
    exp_port, exp_prio = cfg.port_map[our_port]
    if actor.get("port_number") != exp_port:
        return _deny("partner_port_mismatch")
    if actor.get("port_priority") != exp_prio:
        return _deny("partner_port_priority_mismatch")
    for op, pp in st.members.items():
        if op != our_port and pp == exp_port:
            return _deny("partner_port_cloned_on_two_links")
    # collector delay
    delay = pdu.get("collector_delay", 0)
    if not isinstance(delay, int) or delay < 0 or delay > cfg.max_collector_delay:
        return _deny("collector_delay_over_limit")
    # 状态位
    s = actor.get("state")
    if not isinstance(s, int) or s < 0 or s > 255:
        return _deny("bad_state")
    if s & DEFAULTED:
        return _deny("partner_defaulted_not_bundled")
    if s & EXPIRED:
        return _deny("partner_expired_not_bundled")
    want_act = ACTIVITY if cfg.activity == "active" else 0
    if bool(s & ACTIVITY) != bool(want_act):
        return _deny("activity_mode_mismatch")
    want_to = TIMEOUT if cfg.timeout == "fast" else 0
    if bool(s & TIMEOUT) != bool(want_to):
        return _deny("timeout_mode_mismatch")
    if s & DISTRIBUTING and not (s & COLLECTING):
        return _deny("distributing_without_collecting_blackhole")
    if s & COLLECTING and not (s & SYNC):
        return _deny("collecting_without_sync")
    if s & SYNC and not (s & AGGREGATION):
        return _deny("sync_without_aggregation")
    if not (s & AGGREGATION):
        return _deny("individual_link_not_aggregatable")
    # 速率闸
    hits = [t for t in st.hits.get(our_port, []) if now - t < cfg.window_s]
    if len(hits) >= cfg.max_pdu_per_window:
        st.hits[our_port] = hits
        return _deny("pdu_flood_rate_limited")
    hits.append(now)
    st.hits[our_port] = hits
    # flap 阻尼: sync 翻转计数
    sync_now = bool(s & SYNC)
    fl = [t for t in st.flaps.get(our_port, []) if now - t < cfg.flap_window_s]
    if our_port in st.last_sync and st.last_sync[our_port] != sync_now:
        fl.append(now)
    st.flaps[our_port] = fl
    st.last_sync[our_port] = sync_now
    if len(fl) > cfg.max_flaps:
        return _deny("flap_damping_engaged")
    if not sync_now:
        st.members.pop(our_port, None)
        st.last_seen[our_port] = now
        return {"ok": True, "reason": "seen_not_synced", "bundled": False,
                "sellable": 0, "charging": False, "true_number_flipped": False}
    # 成员数上限 (新成员才查)
    if our_port not in st.members and len(st.members) >= cfg.max_links:
        return _deny("max_links_exceeded")
    st.members[our_port] = exp_port
    st.last_seen[our_port] = now
    distributing = bool(s & DISTRIBUTING) and len(st.members) >= cfg.min_links
    return {"ok": True, "reason": "bundled", "bundled": True,
            "distributing_allowed": distributing,
            "members": len(st.members),
            "sellable": 0, "charging": False, "true_number_flipped": False}


def check_liveness(cfg: Config, st: State, now: float) -> dict:
    """PDU 超时未到的成员剔除, 不许继续 distributing."""
    dead = [p for p, t in st.last_seen.items()
            if p in st.members and now - t > cfg.pdu_timeout_s]
    for p in dead:
        st.members.pop(p, None)
    return {"ok": True, "expired_members": sorted(dead),
            "members": len(st.members),
            "distributing_allowed": len(st.members) >= cfg.min_links,
            "sellable": 0, "charging": False}


def parse_frame(frame: bytes) -> dict:
    """以太帧 -> pdu dict; 严格走界, 坏帧抛 ValueError."""
    if len(frame) < 14 + 2 + 20 + 20 + 16 + 2:
        raise ValueError("frame_too_short")
    dst = ":".join(f"{b:02x}" for b in frame[0:6])
    src = ":".join(f"{b:02x}" for b in frame[6:12])
    ethertype = struct.unpack(">H", frame[12:14])[0]
    body = frame[14:]
    subtype, version = body[0], body[1]
    off = 2

    def tlv(expect_type, expect_len):
        nonlocal off
        if off + 2 > len(body):
            raise ValueError("tlv_truncated")
        t, ln = body[off], body[off + 1]
        if t != expect_type or ln != expect_len:
            raise ValueError(f"bad_tlv_{t}_{ln}")
        if off + ln > len(body):
            raise ValueError("tlv_overrun")
        chunk = body[off:off + ln]
        off += ln
        return chunk

    def actor_info(chunk):
        prio = struct.unpack(">H", chunk[2:4])[0]
        sysid = ":".join(f"{b:02x}" for b in chunk[4:10])
        key = struct.unpack(">H", chunk[10:12])[0]
        pprio = struct.unpack(">H", chunk[12:14])[0]
        pnum = struct.unpack(">H", chunk[14:16])[0]
        state = chunk[16]
        if chunk[17:20] != b"\x00\x00\x00":
            raise ValueError("reserved_nonzero")
        return {"system_priority": prio, "system_id": sysid, "key": key,
                "port_priority": pprio, "port_number": pnum, "state": state}

    actor = actor_info(tlv(0x01, 20))
    partner = actor_info(tlv(0x02, 20))
    coll = tlv(0x03, 16)
    delay = struct.unpack(">H", coll[2:4])[0]
    if coll[4:16] != b"\x00" * 12:
        raise ValueError("collector_reserved_nonzero")
    # terminator: type 0 len 0, 其后只许零填充
    if off + 2 > len(body) or body[off] != 0x00 or body[off + 1] != 0x00:
        raise ValueError("bad_terminator")
    off += 2
    if any(body[off:]):
        raise ValueError("nonzero_trailing")
    return {"dst_mac": dst, "src_mac": src, "ethertype": ethertype,
            "subtype": subtype, "version": version, "actor": actor,
            "partner": partner, "collector_delay": delay}


def build_frame(pdu: dict) -> bytes:
    def macb(m):
        return bytes(int(x, 16) for x in m.split(":"))

    def info(d, t):
        return (bytes([t, 20]) + struct.pack(">H", d["system_priority"])
                + macb(d["system_id"]) + struct.pack(">H", d["key"])
                + struct.pack(">H", d["port_priority"])
                + struct.pack(">H", d["port_number"])
                + bytes([d["state"]]) + b"\x00\x00\x00")

    frame = (macb(pdu["dst_mac"]) + macb(pdu["src_mac"])
             + struct.pack(">H", pdu["ethertype"])
             + bytes([pdu["subtype"], pdu["version"]])
             + info(pdu["actor"], 0x01) + info(pdu["partner"], 0x02)
             + bytes([0x03, 16]) + struct.pack(">H", pdu["collector_delay"])
             + b"\x00" * 12 + b"\x00\x00")
    return frame + b"\x00" * max(0, 60 - len(frame))  # 以太最小帧填充


def _cfg(**kw):
    base = dict(enabled=True, our_system_id="02:00:00:00:00:01",
                our_system_priority=32768, our_key=7,
                partners={"02:00:00:00:00:02": {"priority": 32768, "key": 9}},
                port_map={1: (11, 32768), 2: (12, 32768)})
    base.update(kw)
    return Config(**base)


def _pdu(**kw):
    p = {"our_port": 1, "src_mac": "02:00:00:00:00:02", "dst_mac": SLOW_DST,
         "ethertype": ETHERTYPE_SLOW, "subtype": 1, "version": 1,
         "actor": {"system_id": "02:00:00:00:00:02", "system_priority": 32768,
                   "key": 9, "port_number": 11, "port_priority": 32768,
                   "state": ACTIVITY | TIMEOUT | AGGREGATION | SYNC
                            | COLLECTING | DISTRIBUTING},
         "partner": {"system_id": "02:00:00:00:00:01",
                     "system_priority": 32768, "key": 7, "port_number": 1,
                     "port_priority": 32768, "state": 0x3d},
         "collector_delay": 0}
    for k, v in kw.items():
        if k in ("actor", "partner"):
            p[k] = {**p[k], **v}
        else:
            p[k] = v
    return p


def evolve() -> dict:
    """变异攻击面: 每路须被堵 (ok=False 或 bundled=False)."""
    attacks = {
        "unknown_partner": _pdu(actor={"system_id": "02:00:00:00:00:99"},
                                src_mac="02:00:00:00:00:99"),
        "self_loop": _pdu(actor={"system_id": "02:00:00:00:00:01"},
                          src_mac="02:00:00:00:00:01"),
        "wrong_key": _pdu(actor={"key": 8}),
        "wrong_priority": _pdu(actor={"system_priority": 100}),
        "miswire_mirror": _pdu(partner={"system_id": "02:00:00:00:00:77"}),
        "mirror_wrong_port": _pdu(partner={"port_number": 2}),
        "wrong_partner_port": _pdu(actor={"port_number": 12}),
        "src_mac_spoof": _pdu(src_mac="02:00:00:00:00:55"),
        "bad_dst": _pdu(dst_mac="ff:ff:ff:ff:ff:ff"),
        "bad_subtype_marker": _pdu(subtype=2),
        "distributing_no_collecting": _pdu(actor={
            "state": ACTIVITY | TIMEOUT | AGGREGATION | SYNC | DISTRIBUTING}),
        "collecting_no_sync": _pdu(actor={
            "state": ACTIVITY | TIMEOUT | AGGREGATION | COLLECTING}),
        "sync_no_aggregation": _pdu(actor={
            "state": ACTIVITY | TIMEOUT | SYNC | COLLECTING | DISTRIBUTING}),
        "defaulted": _pdu(actor={"state": 0x3f | DEFAULTED}),
        "expired_distributing": _pdu(actor={"state": 0x3f | EXPIRED}),
        "passive_sneak": _pdu(actor={"state": 0x3e}),   # activity 位清
        "slow_timeout_sneak": _pdu(actor={"state": 0x3d}),  # timeout 位清
        "individual_link": _pdu(actor={"state": ACTIVITY | TIMEOUT}),
        "collector_delay": _pdu(collector_delay=65535),
        "unknown_our_port": _pdu(our_port=9, partner={"port_number": 9}),
    }
    leaked = []
    for name, p in attacks.items():
        r = check_pdu(_cfg(), State(), p, now=100.0)
        if r["ok"] and r["bundled"]:
            leaked.append(name)
    # 克隆: 同对端端口绑两条本机链路
    st = State(members={2: 11})
    if check_pdu(_cfg(), st, _pdu(), now=100.0)["bundled"]:
        leaked.append("partner_port_clone")
    # 洪水
    st = State()
    cfg = _cfg(max_pdu_per_window=3)
    rs = [check_pdu(cfg, st, _pdu(), now=100.0 + i * 0.01) for i in range(5)]
    if rs[-1]["ok"]:
        leaked.append("pdu_flood")
    # flap 阻尼
    st = State()
    cfg = _cfg(max_flaps=2, max_pdu_per_window=1000)
    on, off = _pdu(), _pdu(actor={"state": ACTIVITY | TIMEOUT | AGGREGATION})
    seq = [on, off, on, off, on]
    rs = [check_pdu(cfg, st, p, now=100.0 + i) for i, p in enumerate(seq)]
    if rs[-1]["ok"] and rs[-1]["bundled"]:
        leaked.append("flap_not_damped")
    # 超时剔除
    st = State()
    check_pdu(_cfg(), st, _pdu(), now=100.0)
    live = check_liveness(_cfg(), st, now=100.0 + 99)
    if live["members"] != 0 or live["distributing_allowed"]:
        leaked.append("stale_member_kept")
    return {"attacks": len(attacks) + 4, "leaked": leaked,
            "sealed": not leaked, "sellable": 0, "charging": False}


def selftest() -> int:
    n = ok = 0

    def t(cond, label):
        nonlocal n, ok
        n += 1
        ok += bool(cond)
        print(("PASS" if cond else "FAIL"), label)

    cfg, st = _cfg(), State()
    r = check_pdu(cfg, st, _pdu(), now=100.0)
    t(r["ok"] and r["bundled"] and r["distributing_allowed"], "合法PDU入聚合")
    r = check_pdu(cfg, st, _pdu(our_port=2, actor={"port_number": 12},
                                partner={"port_number": 2}), now=101.0)
    t(r["bundled"] and r["members"] == 2, "第二成员入聚合")
    t(not check_pdu(_cfg(enabled=False), State(), _pdu())["ok"], "开关关fail-closed")
    t(not check_pdu(_cfg(enabled=1), State(), _pdu())["ok"], "开关非严格True拒")
    t(not check_pdu(_cfg(partners={}), State(), _pdu())["ok"], "无白名单fail-closed")
    # 未 sync 只见不绑
    r = check_pdu(_cfg(), State(),
                  _pdu(actor={"state": ACTIVITY | TIMEOUT | AGGREGATION}),
                  now=100.0)
    t(r["ok"] and not r["bundled"], "未sync不入聚合")
    # min_links: 1 成员 < min 2 不许 distributing
    r = check_pdu(_cfg(min_links=2), State(), _pdu(), now=100.0)
    t(r["bundled"] and not r["distributing_allowed"], "低于min_links不分发")
    # max_links 走 config
    st = State(members={2: 12})
    r = check_pdu(_cfg(max_links=1), st, _pdu(), now=100.0)
    t(not r["ok"], "超max_links拒 (config)")
    # collector delay 抬 config 后放行
    r = check_pdu(_cfg(max_collector_delay=100), State(),
                  _pdu(collector_delay=50), now=100.0)
    t(r["bundled"], "collector delay config抬后放行")
    # 帧往返
    frame = build_frame(_pdu())
    parsed = parse_frame(frame)
    parsed["our_port"] = 1
    r = check_pdu(_cfg(), State(), parsed, now=100.0)
    t(r["bundled"], "原始帧解析往返对版")
    for label, bad in [("截断帧拒", frame[:40]),
                       ("非零尾随拒", frame + b"\x01"),
                       ("保留非零拒", frame[:14 + 2 + 17] + b"\x01"
                        + frame[14 + 2 + 18:])]:
        try:
            parse_frame(bad)
            t(False, label)
        except ValueError:
            t(True, label)
    # liveness 正常不误杀
    st = State()
    check_pdu(_cfg(), st, _pdu(), now=100.0)
    live = check_liveness(_cfg(), st, now=102.0)
    t(live["members"] == 1 and live["distributing_allowed"], "未超时不误杀")
    ev = evolve()
    t(ev["sealed"] and not ev["leaked"], f"evolve {ev['attacks']}路全堵 leaked=0")
    print(f"{ok}/{n} exit={0 if ok == n else 1} sellable=0 charging=false "
          f"本地准备明标")
    return 0 if ok == n else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
