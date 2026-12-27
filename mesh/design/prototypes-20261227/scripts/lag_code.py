#!/usr/bin/env python3
"""链路聚合 (LAG) 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

与 lacp_code.py (LACP PDU 协议面) 错开: 本件管聚合组本体——
成员准入 / 一致性 / 哈希分发 / 故障摘除 / MLAG 对端.
- 成员准入: 只认 config 精确白名单端口, 无白名单 fail-closed;
  同一物理口重复入组/跨组克隆拒; 成员数上下限走 config.
- 一致性闸 (防半开黑洞/静默丢包): 速率/双工/MTU/VLAN 集/
  trunk 模式/介质须全组对版, 任一成员不一致拒入组, 不许
  "先加进来再说"; 速率只认 config 白名单, 降速成员拒.
- 状态纪律: 只有 sync+collecting+distributing 全齐的成员才
  算 active 并参与分发; defaulted/expired/standby 不分发;
  active 数低于 config 下限整组判 down 不冒充可用 (防单链
  假聚合), 超上限拒.
- 哈希分发: 只认 config 白名单哈希字段 (src/dst mac/ip/port),
  字段缺失/未知字段拒不猜; 同流恒定同成员 (防乱序), 成员
  摘除后只重映射受影响流的判定面 (一致性哈希环), 极化
  检测: 单成员流量占比超 config 上限报警拒宣称均衡.
- 故障摘除: 链路 down/错误率超 config/光功率越界成员立即
  摘出分发, 恢复须连续 config 次健康探针才回组 (防抖动
  反复进出), flap 次数封顶后锁死待人工.
- MLAG: 对端只认 config 钉死 peer-id+系统 MAC, 双活须
  peer-link 健康+keepalive 新鲜, peer 失联时本端按 config
  角色 (primary 保活/secondary 停分发防双活脑裂), 自称
  primary 与钉死角色不符拒.
- 静态聚合 (mode on) 默认拒, config 明开才放且成员须双端
  对版证明; 开关非严格 True fail-closed; 阈值全走 config.
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass, field

SELLABLE = 0
CHARGING = False

HASH_FIELDS = {"src_mac", "dst_mac", "src_ip", "dst_ip", "src_port", "dst_port", "vlan"}
ACTIVE_STATES = {"sync", "collecting", "distributing"}


@dataclass
class Config:
    enabled: bool = False
    allowed_ports: tuple = ()          # 精确白名单, 空=fail-closed
    min_active: int = 2
    max_members: int = 8
    allowed_speeds_mbps: tuple = (1000, 10000, 25000, 100000)
    require_lacp: bool = True          # mode on 默认拒
    hash_fields: tuple = ("src_ip", "dst_ip", "src_port", "dst_port")
    max_member_share: float = 0.7      # 极化上限
    max_error_rate: float = 0.01
    min_optical_dbm: float = -14.0
    recovery_probes: int = 3
    max_flaps: int = 5
    mlag_peer_id: str = ""
    mlag_peer_mac: str = ""
    mlag_role: str = ""                # primary / secondary
    keepalive_max_age_s: float = 3.0


def _is_strict_true(v):
    return v is True


def validate_bundle(cfg: Config, bundle: dict, members: list) -> dict:
    """整组校验. 返回 {ok, findings, active:[port...]}."""
    f = []
    if not _is_strict_true(cfg.enabled):
        return {"ok": False, "findings": ["disabled_fail_closed"], "active": []}
    if not cfg.allowed_ports:
        f.append("no_port_whitelist_fail_closed")
    if not isinstance(bundle, dict) or not isinstance(members, list):
        return {"ok": False, "findings": ["bad_shape"], "active": []}
    mode = bundle.get("mode")
    if mode not in ("lacp", "static"):
        f.append("bad_mode")
    elif mode == "static" and cfg.require_lacp:
        f.append("static_mode_rejected_require_lacp")
    elif mode == "static" and bundle.get("peer_proof") is not True:
        f.append("static_without_peer_proof")
    if len(members) > cfg.max_members:
        f.append("too_many_members")
    if not members:
        f.append("empty_bundle")
    seen_ports, seen_remote = set(), set()
    ref = None
    active = []
    for m in members:
        if not isinstance(m, dict):
            f.append("bad_member_shape"); continue
        port = m.get("port")
        if port not in cfg.allowed_ports:
            f.append(f"port_not_whitelisted:{port}")
        if port in seen_ports:
            f.append(f"duplicate_port:{port}")
        seen_ports.add(port)
        remote = (m.get("remote_system"), m.get("remote_port"))
        if remote in seen_remote and remote != (None, None):
            f.append(f"remote_clone:{remote}")
        seen_remote.add(remote)
        if m.get("speed_mbps") not in cfg.allowed_speeds_mbps:
            f.append(f"speed_not_allowed:{port}:{m.get('speed_mbps')}")
        sig = (m.get("speed_mbps"), m.get("duplex"), m.get("mtu"),
               tuple(sorted(m.get("vlans") or [])), m.get("trunk"), m.get("media"))
        if ref is None:
            ref = sig
        elif sig != ref:
            f.append(f"member_mismatch:{port}")
        if m.get("duplex") != "full":
            f.append(f"not_full_duplex:{port}")
        states = set(m.get("states") or [])
        if states & {"defaulted", "expired"}:
            if "distributing" in states:
                f.append(f"expired_distributing:{port}")
        elif ACTIVE_STATES <= states and m.get("link_up") is True:
            if (m.get("error_rate") or 0) > cfg.max_error_rate:
                f.append(f"error_rate_high:{port}")
            elif m.get("optical_dbm") is not None and m["optical_dbm"] < cfg.min_optical_dbm:
                f.append(f"optical_low:{port}")
            else:
                active.append(port)
    if len(active) < cfg.min_active:
        f.append(f"active_below_min:{len(active)}<{cfg.min_active}")
    return {"ok": not f, "findings": f, "active": active}


def distribute(cfg: Config, flow: dict, active: list) -> dict:
    """一致性哈希分发: 同流恒定, 摘成员只动受影响流."""
    if not _is_strict_true(cfg.enabled):
        return {"ok": False, "findings": ["disabled_fail_closed"]}
    if not active:
        return {"ok": False, "findings": ["no_active_member"]}
    bad = [h for h in cfg.hash_fields if h not in HASH_FIELDS]
    if bad:
        return {"ok": False, "findings": [f"bad_hash_field:{bad}"]}
    missing = [h for h in cfg.hash_fields if flow.get(h) is None]
    if missing:
        return {"ok": False, "findings": [f"flow_missing_fields:{missing}"]}
    key = "|".join(str(flow[h]) for h in cfg.hash_fields)
    # rendezvous (HRW) hashing: 摘除成员只重映射其流
    best, best_score = None, -1
    for port in active:
        score = int(hashlib.sha256(f"{key}@{port}".encode()).hexdigest(), 16)
        if score > best_score:
            best, best_score = port, score
    return {"ok": True, "member": best, "findings": []}


def check_polarization(cfg: Config, counts: dict) -> dict:
    total = sum(counts.values())
    if total <= 0 or not counts:
        return {"ok": False, "findings": ["no_traffic_evidence"]}
    worst = max(counts.values()) / total
    if worst > cfg.max_member_share:
        return {"ok": False, "findings": [f"polarized:{worst:.2f}>{cfg.max_member_share}"]}
    return {"ok": True, "findings": [], "max_share": round(worst, 4)}


@dataclass
class MemberHealth:
    flaps: int = 0
    good_probes: int = 0
    locked: bool = False
    in_service: bool = True

    def on_failure(self, cfg: Config):
        self.flaps += 1
        self.good_probes = 0
        self.in_service = False
        if self.flaps > cfg.max_flaps:
            self.locked = True
        return {"in_service": False, "locked": self.locked, "flaps": self.flaps}

    def on_probe_ok(self, cfg: Config):
        if self.locked:
            return {"in_service": False, "locked": True, "reason": "flap_locked_manual"}
        self.good_probes += 1
        if self.good_probes >= cfg.recovery_probes:
            self.in_service = True
        return {"in_service": self.in_service, "good_probes": self.good_probes}


def check_mlag(cfg: Config, claim: dict) -> dict:
    """MLAG 双活/脑裂闸."""
    f = []
    if not _is_strict_true(cfg.enabled):
        return {"ok": False, "findings": ["disabled_fail_closed"], "distribute": False}
    if not cfg.mlag_peer_id or not cfg.mlag_peer_mac or cfg.mlag_role not in ("primary", "secondary"):
        return {"ok": False, "findings": ["mlag_not_pinned_fail_closed"], "distribute": False}
    if claim.get("peer_id") != cfg.mlag_peer_id:
        f.append("peer_id_mismatch")
    if (claim.get("peer_mac") or "").lower() != cfg.mlag_peer_mac.lower():
        f.append("peer_mac_mismatch")
    if claim.get("self_role") != cfg.mlag_role:
        f.append("self_role_claim_mismatch")
    peer_alive = (claim.get("peer_link_up") is True
                  and isinstance(claim.get("keepalive_age_s"), (int, float))
                  and claim["keepalive_age_s"] <= cfg.keepalive_max_age_s)
    if f:
        return {"ok": False, "findings": f, "distribute": False}
    if peer_alive:
        return {"ok": True, "findings": [], "distribute": True, "mode": "dual_active"}
    # peer 失联: primary 保活, secondary 停分发防双活脑裂
    if cfg.mlag_role == "primary":
        return {"ok": True, "findings": ["peer_down_primary_holds"], "distribute": True,
                "mode": "primary_alone"}
    return {"ok": True, "findings": ["peer_down_secondary_stops"], "distribute": False,
            "mode": "secondary_fenced"}


# ---------------- selftest / evolve ----------------

def _cfg(**kw):
    base = dict(enabled=True, allowed_ports=("Eth1/1", "Eth1/2", "Eth1/3", "Eth1/4"),
                mlag_peer_id="mlag-peer-1", mlag_peer_mac="aa:bb:cc:dd:ee:01",
                mlag_role="secondary")
    base.update(kw)
    return Config(**base)


def _member(port, **kw):
    m = dict(port=port, speed_mbps=10000, duplex="full", mtu=9216, vlans=[10, 20],
             trunk=True, media="fiber", link_up=True,
             states=["sync", "collecting", "distributing"],
             remote_system="peer-sw", remote_port=f"Eth9/{port[-1]}",
             error_rate=0.0, optical_dbm=-5.0)
    m.update(kw)
    return m


def _bundle(**kw):
    b = dict(mode="lacp")
    b.update(kw)
    return b


def evolve():
    """变异攻击面: 每路都必须被拒/被围栏."""
    cfg = _cfg()
    good = [_member("Eth1/1"), _member("Eth1/2")]
    attacks = []

    def atk(name, blocked):
        attacks.append((name, bool(blocked)))

    atk("disabled", validate_bundle(_cfg(enabled=False), _bundle(), good)["ok"] is False)
    atk("enabled_not_strict", validate_bundle(_cfg(enabled=1), _bundle(), good)["ok"] is False)
    atk("no_whitelist", validate_bundle(_cfg(allowed_ports=()), _bundle(), good)["ok"] is False)
    atk("rogue_port", validate_bundle(cfg, _bundle(), good + [_member("Eth9/9")])["ok"] is False)
    atk("dup_port", validate_bundle(cfg, _bundle(), [_member("Eth1/1"), _member("Eth1/1")])["ok"] is False)
    atk("remote_clone", validate_bundle(cfg, _bundle(),
        [_member("Eth1/1"), _member("Eth1/2", remote_port="Eth9/1")])["ok"] is False)
    atk("speed_mismatch", validate_bundle(cfg, _bundle(),
        [_member("Eth1/1"), _member("Eth1/2", speed_mbps=1000)])["ok"] is False)
    atk("speed_not_allowed", validate_bundle(cfg, _bundle(),
        [_member("Eth1/1", speed_mbps=100), _member("Eth1/2", speed_mbps=100)])["ok"] is False)
    atk("mtu_mismatch", validate_bundle(cfg, _bundle(),
        [_member("Eth1/1"), _member("Eth1/2", mtu=1500)])["ok"] is False)
    atk("vlan_mismatch", validate_bundle(cfg, _bundle(),
        [_member("Eth1/1"), _member("Eth1/2", vlans=[10])])["ok"] is False)
    atk("half_duplex", validate_bundle(cfg, _bundle(),
        [_member("Eth1/1", duplex="half"), _member("Eth1/2", duplex="half")])["ok"] is False)
    atk("static_mode", validate_bundle(cfg, _bundle(mode="static"), good)["ok"] is False)
    atk("static_no_proof", validate_bundle(_cfg(require_lacp=False),
        _bundle(mode="static"), good)["ok"] is False)
    atk("below_min_active", validate_bundle(cfg, _bundle(),
        [_member("Eth1/1"), _member("Eth1/2", link_up=False)])["ok"] is False)
    atk("expired_distributing", validate_bundle(cfg, _bundle(),
        [_member("Eth1/1"), _member("Eth1/2", states=["expired", "distributing"])])["ok"] is False)
    atk("error_rate", validate_bundle(cfg, _bundle(),
        [_member("Eth1/1"), _member("Eth1/2", error_rate=0.5)])["ok"] is False)
    atk("optical_low", validate_bundle(cfg, _bundle(),
        [_member("Eth1/1"), _member("Eth1/2", optical_dbm=-30.0)])["ok"] is False)
    atk("too_many", validate_bundle(_cfg(max_members=1), _bundle(), good)["ok"] is False)
    flow = dict(src_ip="10.0.0.1", dst_ip="10.0.0.2", src_port=1234, dst_port=443)
    atk("flow_missing_field", distribute(cfg, {"src_ip": "10.0.0.1"}, ["Eth1/1"])["ok"] is False)
    atk("bad_hash_field", distribute(_cfg(hash_fields=("payload",)), flow, ["Eth1/1"])["ok"] is False)
    atk("no_active_distribute", distribute(cfg, flow, [])["ok"] is False)
    atk("polarized", check_polarization(cfg, {"Eth1/1": 95, "Eth1/2": 5})["ok"] is False)
    claim = dict(peer_id="mlag-peer-1", peer_mac="aa:bb:cc:dd:ee:01",
                 self_role="secondary", peer_link_up=True, keepalive_age_s=0.5)
    atk("mlag_peer_spoof", check_mlag(cfg, {**claim, "peer_id": "evil"})["distribute"] is False)
    atk("mlag_role_claim", check_mlag(cfg, {**claim, "self_role": "primary"})["distribute"] is False)
    atk("mlag_secondary_fenced",
        check_mlag(cfg, {**claim, "peer_link_up": False})["distribute"] is False)
    atk("mlag_stale_keepalive",
        check_mlag(cfg, {**claim, "keepalive_age_s": 99})["distribute"] is False)
    h = MemberHealth()
    for _ in range(7):
        h.on_failure(cfg)
    atk("flap_locked", h.on_probe_ok(cfg)["in_service"] is False)
    leaked = [n for n, blocked in attacks if not blocked]
    return {"attacks": len(attacks), "leaked": leaked, "sealed": not leaked}


def selftest():
    cfg = _cfg()
    good = [_member("Eth1/1"), _member("Eth1/2"), _member("Eth1/3")]
    cases = []

    def case(name, cond):
        cases.append((name, bool(cond)))

    r = validate_bundle(cfg, _bundle(), good)
    case("good_bundle", r["ok"] and len(r["active"]) == 3)
    # standby 成员不分发但不误杀整组 (active 仍 >= min)
    r2 = validate_bundle(cfg, _bundle(),
                         [_member("Eth1/1"), _member("Eth1/2"),
                          _member("Eth1/3", states=["sync", "collecting"])])
    case("standby_not_active", r2["ok"] and r2["active"] == ["Eth1/1", "Eth1/2"])
    flow = dict(src_ip="10.0.0.1", dst_ip="10.0.0.2", src_port=1234, dst_port=443)
    a = distribute(cfg, flow, r["active"])
    b = distribute(cfg, flow, r["active"])
    case("flow_sticky", a["ok"] and a["member"] == b["member"])
    # HRW: 摘除非命中成员, 流不漂移
    others = [p for p in r["active"] if p != a["member"]]
    c = distribute(cfg, flow, [a["member"], others[0]])
    case("hrw_minimal_remap", c["member"] == a["member"])
    case("balanced_ok", check_polarization(cfg, {"Eth1/1": 40, "Eth1/2": 35, "Eth1/3": 25})["ok"])
    # 故障摘除 + 恢复须连续探针
    h = MemberHealth()
    h.on_failure(cfg)
    case("failure_removes", h.in_service is False)
    h.on_probe_ok(cfg); h.on_probe_ok(cfg)
    case("recovery_needs_probes", h.in_service is False)
    h.on_probe_ok(cfg)
    case("recovery_after_probes", h.in_service is True)
    # MLAG primary 失联保活
    pcfg = _cfg(mlag_role="primary")
    claim = dict(peer_id="mlag-peer-1", peer_mac="aa:bb:cc:dd:ee:01",
                 self_role="primary", peer_link_up=False, keepalive_age_s=99)
    case("mlag_primary_holds", check_mlag(pcfg, claim)["distribute"] is True)
    claim2 = {**claim, "peer_link_up": True, "keepalive_age_s": 0.5}
    case("mlag_dual_active", check_mlag(pcfg, claim2)["mode"] == "dual_active")
    # config 不写死: 抬 min_active 翻判, 放宽极化翻判
    case("config_min_active", validate_bundle(_cfg(min_active=4), _bundle(), good)["ok"] is False)
    case("config_share", check_polarization(_cfg(max_member_share=0.99),
                                            {"Eth1/1": 95, "Eth1/2": 5})["ok"])
    case("static_with_proof", validate_bundle(_cfg(require_lacp=False),
         _bundle(mode="static", peer_proof=True), good)["ok"])
    ev = evolve()
    case("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, ok in cases if ok)
    for name, ok in cases:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"evolve attacks={ev['attacks']} leaked={ev['leaked']}")
    print(f"selftest {passed}/{len(cases)} sellable={SELLABLE} charging={CHARGING}")
    return 0 if passed == len(cases) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
