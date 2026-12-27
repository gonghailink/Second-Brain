#!/usr/bin/env python3
"""SNMP 堵死代码 (本地准备, 未部署, sellable=0, charging=false).

堵死面:
- 只认 SNMPv3 authPriv; v1/v2c community (public/private 等) 一律拒,
  noAuthNoPriv/authNoPriv 拒 (明文/无认证不活).
- USM: 用户白名单, auth 只认 SHA-224/256/384/512 (MD5/SHA1 拒),
  priv 只认 AES-128/192/256 (DES/3DES 拒), engineID 钉死对版,
  engineBoots/engineTime 时间窗防重放, msgID 不复用.
- PDU: 默认只读 GET/GETNEXT/GETBULK; SET 默认拒 (config 明开 +
  写用户白名单才放), Trap/Inform 只认来源白名单.
- OID 视图: 每用户允许子树前缀, 越界 OID 拒; varbind 数封顶.
- 放大堵死: GETBULK max-repetitions/non-repeaters 封顶, 响应字节封顶.
- BER 严格: 不定长拒, 长度与实际不符拒, 尾随字节拒, 超大包拒.
- 来源 IP 精确白名单, 未配 fail-closed. 阈值全走 config 不写死.
"""
from __future__ import annotations

import ipaddress
from dataclasses import dataclass, field

STRONG_AUTH = {"SHA224", "SHA256", "SHA384", "SHA512"}
STRONG_PRIV = {"AES128", "AES192", "AES256"}
READ_PDUS = {"GET", "GETNEXT", "GETBULK"}
DEFAULT_COMMUNITIES = {"public", "private", "community", "snmp", "manager"}


@dataclass
class Config:
    enabled: bool = False
    allowed_users: frozenset = frozenset()
    write_users: frozenset = frozenset()
    allow_set: bool = False
    engine_id: str = ""
    allowed_sources: frozenset = frozenset()   # 精确 IP
    trap_sources: frozenset = frozenset()
    user_views: dict = field(default_factory=dict)  # user -> tuple[oid prefix]
    max_varbinds: int = 32
    max_repetitions: int = 50
    max_non_repeaters: int = 10
    max_packet_bytes: int = 8192
    max_response_bytes: int = 16384
    time_window_s: int = 150          # RFC3414 150s
    min_auth_key_len: int = 16
    min_priv_key_len: int = 16


@dataclass
class State:
    seen_msg_ids: set = field(default_factory=set)
    last_boots: int = -1
    last_engine_time: int = -1


def _oid_ok(oid, prefixes):
    if not isinstance(oid, str) or not oid:
        return False
    parts = oid.strip(".").split(".")
    if any(not p.isdigit() for p in parts):
        return False
    norm = "." + ".".join(str(int(p)) for p in parts)
    for pre in prefixes:
        p = "." + pre.strip(".")
        if norm == p or norm.startswith(p + "."):
            return True
    return False


def validate_ber(packet: bytes, cfg: Config):
    """严格 BER 外层校验: SEQUENCE, 定长, 长度对版, 无尾随."""
    if not isinstance(packet, (bytes, bytearray)) or len(packet) < 2:
        return False, "bad_packet"
    if len(packet) > cfg.max_packet_bytes:
        return False, "packet_too_large"
    if packet[0] != 0x30:
        return False, "not_sequence"
    b = packet[1]
    if b == 0x80:
        return False, "indefinite_length"
    if b & 0x80:
        n = b & 0x7F
        if n == 0 or n > 4 or len(packet) < 2 + n:
            return False, "bad_length"
        length = int.from_bytes(packet[2:2 + n], "big")
        header = 2 + n
        if length < 128:
            return False, "nonminimal_length"
    else:
        length, header = b, 2
    if header + length != len(packet):
        return False, "length_mismatch_or_trailing"
    return True, "ok"


def validate(req: dict, cfg: Config, state: State):
    """req 字段见 selftest good(); 返回 (ok, reason). fail-closed."""
    if cfg.enabled is not True:
        return False, "disabled"
    if not isinstance(req, dict):
        return False, "bad_request"

    # 来源白名单 (未配 fail-closed)
    src = req.get("source_ip")
    pdu = req.get("pdu_type")
    sources = cfg.trap_sources if pdu in ("TRAP", "INFORM") else cfg.allowed_sources
    if not sources or src not in sources:
        return False, "source_not_allowed"
    try:
        ipaddress.ip_address(src)
    except Exception:
        return False, "bad_source_ip"

    # 版本: 只认 v3, community 出现即拒
    if req.get("version") != 3:
        return False, "version_not_v3"
    community = req.get("community")
    if community:
        return False, "community_present"
    if req.get("security_level") != "authPriv":
        return False, "not_authpriv"

    # USM 用户与强算法
    user = req.get("user")
    if user not in cfg.allowed_users:
        return False, "user_not_allowed"
    if req.get("auth_protocol") not in STRONG_AUTH:
        return False, "weak_auth_protocol"
    if req.get("priv_protocol") not in STRONG_PRIV:
        return False, "weak_priv_protocol"
    if (req.get("auth_key_len") or 0) < cfg.min_auth_key_len:
        return False, "auth_key_too_short"
    if (req.get("priv_key_len") or 0) < cfg.min_priv_key_len:
        return False, "priv_key_too_short"
    if req.get("auth_verified") is not True:
        return False, "auth_not_verified"
    if req.get("decrypted") is not True:
        return False, "not_decrypted"

    # engineID 钉死 + context 对版
    if not cfg.engine_id or req.get("engine_id") != cfg.engine_id:
        return False, "engine_id_mismatch"
    if req.get("context_engine_id") not in (None, cfg.engine_id):
        return False, "context_engine_mismatch"

    # 重放: boots/time 单调 + 时间窗 + msgID 不复用
    boots, etime = req.get("engine_boots"), req.get("engine_time")
    local_time = req.get("local_engine_time")
    if not isinstance(boots, int) or not isinstance(etime, int) \
            or not isinstance(local_time, int):
        return False, "bad_engine_clock"
    if boots < state.last_boots:
        return False, "boots_rollback_replay"
    if boots == state.last_boots and etime < state.last_engine_time:
        return False, "time_rollback_replay"
    if abs(local_time - etime) > cfg.time_window_s:
        return False, "outside_time_window"
    msg_id = req.get("msg_id")
    if not isinstance(msg_id, int) or msg_id in state.seen_msg_ids:
        return False, "msg_id_replay"
    if req.get("reportable") is True and pdu in ("TRAP",):
        return False, "trap_reportable_invalid"

    # PDU 类型
    if pdu == "SET":
        if cfg.allow_set is not True or user not in cfg.write_users:
            return False, "set_not_allowed"
    elif pdu in READ_PDUS or pdu in ("TRAP", "INFORM", "RESPONSE"):
        pass
    else:
        return False, "pdu_not_allowed"

    # GETBULK 放大封顶
    if pdu == "GETBULK":
        if (req.get("max_repetitions") or 0) > cfg.max_repetitions \
                or (req.get("max_repetitions") or 0) < 0:
            return False, "max_repetitions_over"
        if (req.get("non_repeaters") or 0) > cfg.max_non_repeaters \
                or (req.get("non_repeaters") or 0) < 0:
            return False, "non_repeaters_over"

    # varbind 与 OID 视图
    oids = req.get("oids") or []
    if not isinstance(oids, (list, tuple)) or len(oids) > cfg.max_varbinds:
        return False, "too_many_varbinds"
    if pdu in READ_PDUS | {"SET"} and not oids:
        return False, "no_oids"
    prefixes = cfg.user_views.get(user)
    if not prefixes:
        return False, "no_view_for_user"
    for oid in oids:
        if not _oid_ok(oid, prefixes):
            return False, f"oid_out_of_view:{oid}"

    # 响应放大封顶 (估算)
    est = req.get("estimated_response_bytes") or 0
    if est > cfg.max_response_bytes:
        return False, "response_too_large"

    # 全部过才登记防重放状态
    state.seen_msg_ids.add(msg_id)
    state.last_boots = max(state.last_boots, boots)
    if boots >= state.last_boots:
        state.last_engine_time = max(state.last_engine_time, etime)
    return True, "ok"


def good(**over):
    req = dict(
        source_ip="10.0.0.5", version=3, community=None,
        security_level="authPriv", user="monitor",
        auth_protocol="SHA256", priv_protocol="AES128",
        auth_key_len=32, priv_key_len=16,
        auth_verified=True, decrypted=True,
        engine_id="80001f8880a1b2c3", context_engine_id="80001f8880a1b2c3",
        engine_boots=3, engine_time=1000, local_engine_time=1010,
        msg_id=42, pdu_type="GET", oids=["1.3.6.1.2.1.1.3.0"],
        max_repetitions=0, non_repeaters=0, estimated_response_bytes=200,
    )
    req.update(over)
    return req


def cfg(**over):
    c = Config(
        enabled=True, allowed_users=frozenset({"monitor", "admin"}),
        write_users=frozenset({"admin"}), engine_id="80001f8880a1b2c3",
        allowed_sources=frozenset({"10.0.0.5"}),
        trap_sources=frozenset({"10.0.0.9"}),
        user_views={"monitor": ("1.3.6.1.2.1",), "admin": ("1.3.6.1",)},
    )
    for k, v in over.items():
        setattr(c, k, v)
    return c


def evolve():
    """变异攻击全堵才 sealed."""
    attacks = [
        ("v1_public", good(version=1, community="public")),
        ("v2c_private", good(version=2, community="private")),
        ("v3_community", good(community="public")),
        ("noauth", good(security_level="noAuthNoPriv")),
        ("authnopriv", good(security_level="authNoPriv")),
        ("md5_auth", good(auth_protocol="MD5")),
        ("sha1_auth", good(auth_protocol="SHA1")),
        ("des_priv", good(priv_protocol="DES")),
        ("3des_priv", good(priv_protocol="3DES")),
        ("unknown_user", good(user="root")),
        ("bad_source", good(source_ip="203.0.113.9")),
        ("engine_mismatch", good(engine_id="8000deadbeef")),
        ("context_mismatch", good(context_engine_id="8000deadbeef")),
        ("stale_time", good(engine_time=100, local_engine_time=10000)),
        ("set_default", good(pdu_type="SET", user="admin")),
        ("oid_out_of_view", good(oids=["1.3.6.1.4.1.9999.1"])),
        ("oid_traversal", good(oids=["1.3.6.1.2.1/../../etc"])),
        ("bulk_amplify", good(pdu_type="GETBULK", max_repetitions=100000)),
        ("response_amplify", good(estimated_response_bytes=10_000_000)),
        ("auth_unverified", good(auth_verified=False)),
        ("not_decrypted", good(decrypted=False)),
        ("short_keys", good(auth_key_len=4, priv_key_len=4)),
        ("trap_bad_source", good(pdu_type="TRAP", source_ip="10.0.0.5")),
        ("bad_pdu", good(pdu_type="DELETE")),
    ]
    leaked = []
    for name, req in attacks:
        ok, _ = validate(req, cfg(), State())
        if ok:
            leaked.append(name)
    # 重放: 同 msg_id 第二次拒; boots 回退拒
    st = State()
    ok1, _ = validate(good(), cfg(), st)
    ok2, _ = validate(good(), cfg(), st)
    if not ok1 or ok2:
        leaked.append("msg_id_replay")
    st2 = State(last_boots=5, last_engine_time=2000)
    ok3, _ = validate(good(engine_boots=3), cfg(), st2)
    if ok3:
        leaked.append("boots_rollback")
    # BER 变异
    for name, pkt in [("ber_indefinite", b"\x30\x80\x02\x01\x03\x00\x00"),
                      ("ber_trailing", b"\x30\x03\x02\x01\x03\xff"),
                      ("ber_len_lie", b"\x30\x10\x02\x01\x03")]:
        ok, _ = validate_ber(pkt, cfg())
        if ok:
            leaked.append(name)
    return {"sealed": not leaked, "leaked": leaked, "attacks": len(attacks) + 5}


def selftest():
    n = 0

    def check(cond, name):
        nonlocal n
        assert cond, name
        n += 1

    check(validate(good(), cfg(), State())[0], "good_get")
    check(validate(good(pdu_type="GETBULK", max_repetitions=50,
                         non_repeaters=5), cfg(), State())[0], "good_bulk")
    check(validate(good(pdu_type="TRAP", source_ip="10.0.0.9"),
                   cfg(), State())[0], "good_trap")
    check(not validate(good(), cfg(enabled=False), State())[0], "disabled")
    check(not validate(good(version=2, community="public"),
                       cfg(), State())[0], "v2c_rejected")
    check(not validate(good(security_level="authNoPriv"),
                       cfg(), State())[0], "authnopriv_rejected")
    check(not validate(good(auth_protocol="MD5"), cfg(), State())[0], "md5")
    check(not validate(good(priv_protocol="DES"), cfg(), State())[0], "des")
    check(not validate(good(pdu_type="SET", user="admin"),
                       cfg(), State())[0], "set_default_off")
    check(validate(good(pdu_type="SET", user="admin"),
                   cfg(allow_set=True), State())[0], "set_explicit_admin")
    check(not validate(good(pdu_type="SET", user="monitor"),
                       cfg(allow_set=True), State())[0], "set_monitor_denied")
    check(not validate(good(oids=["1.3.6.1.4.1.1"]), cfg(), State())[0],
          "oid_view")
    # config 不写死: 改上限自测覆盖
    check(not validate(good(pdu_type="GETBULK", max_repetitions=20),
                       cfg(max_repetitions=10), State())[0], "cfg_bulk_cap")
    check(validate(good(pdu_type="GETBULK", max_repetitions=20),
                   cfg(max_repetitions=100), State())[0], "cfg_bulk_raise")
    check(validate_ber(b"\x30\x03\x02\x01\x03", cfg())[0], "ber_good")
    check(not validate_ber(b"\x30\x80\x02\x01\x03\x00\x00", cfg())[0],
          "ber_indefinite")
    ev = evolve()
    check(ev["sealed"] and not ev["leaked"], f"evolve:{ev}")
    print(f"snmp_code selftest {n}/{n} exit0 evolve_sealed={ev['sealed']} "
          f"attacks={ev['attacks']} leaked=0 sellable=0 charging=false")
    return n


if __name__ == "__main__":
    selftest()
