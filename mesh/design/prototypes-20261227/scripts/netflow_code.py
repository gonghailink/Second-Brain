#!/usr/bin/env python3
"""流量（NetFlow v5/v9 / IPFIX）堵死真代码（本地准备，未入本体/未部署，
sellable=0 charging=false）。

背景：NetFlow/IPFIX 导出走 UDP、无认证无完整性，采集器裸收等于谁都能
伪造流量、投毒模板、洪水打爆解析与存储，采样率/序号还能被操纵藏流量。
堵面：
- 来源：开关非严格 True fail-closed；导出器 IP 精确白名单（未配全拒），
  可选源端口/引擎/观察域白名单；单导出器速率封顶防洪水（config）。
- 包形：版本只认 5/9/10（config 可收窄），长度与实际字节严格相等走界，
  记录数/字段数/模板数/包长全封顶（config 不写死），尾随/截断/坏填充拒。
- 时间/序号：导出时间与本地钟偏差封顶（config）；序号单调，旧包/重放
  （整包哈希缓存）拒，跳号只标记不冒充完整；v5 采样间隔须对版/封顶，
  防改采样藏流量。
- v5 记录：包数/字节数>0 且每包字节在界内、时长不倒置不超限、源地址
  非组播/未指定、目的组播默认拒、TCP 保留标志位拒、协议白名单可配。
- v9/IPFIX 模板：模板 ID>=256、字段类型白名单、定长字段长度对版、
  可变长字段默认拒、企业字段默认拒、选项模板默认拒；同 ID 改定义
  （模板投毒）拒，同定义刷新放行；数据必须先有模板，未知模板拒
  不无限缓冲；模板按导出器+引擎隔离，跨导出器借模板拒。
- 数据记录：按模板逐字段走界，填充须全零且小于一条记录；已知字段
  （协议/端口/IP/包数字节数/IP 版本）逐项校验。
- evolve(): 变异攻击全堵 sealed、合法样本不误杀。
阈值/名单全走 config 注入不写死。
"""
import hashlib, ipaddress, struct, time

# IPFIX/v9 字段类型白名单（常用 IE）；定长表只列长度唯一确定的。
FIELD_TYPES = {1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17,
               21, 22, 27, 28, 56, 57, 58, 59, 60, 61, 62, 63, 148,
               150, 151, 152, 153, 154, 155, 156, 157, 176, 177,
               180, 181, 182, 183, 184, 185, 186, 187, 224, 225,
               226, 227, 228, 229, 230, 231, 232, 233, 234, 235}
FIXED_LEN = {4: 1, 5: 1, 6: 1, 7: 2, 8: 4, 9: 1, 11: 2, 12: 4, 13: 1,
             15: 4, 16: 4, 17: 4, 27: 16, 28: 16, 56: 6, 57: 6,
             58: 2, 59: 2, 60: 1, 61: 1, 176: 1, 177: 1,
             180: 2, 181: 2, 182: 2, 183: 2}
COUNT_FIELDS = {1, 2}          # octetDeltaCount / packetDeltaCount
VAR_LEN = 0xFFFF


def _cfg(config):
    c = dict(enabled=False, exporter_allowlist=(), exporter_ports=None,
             versions=(5, 9, 10), engine_allowlist=None,
             max_datagram=8192, max_records=1000, max_fields=64,
             max_templates_per_exporter=64, max_datagrams_per_sec=1000,
             max_clock_skew_s=300, expected_sampling=None,
             max_sampling=10000, protocol_allowlist=None,
             allow_multicast_dst=False, allow_options_template=False,
             allow_enterprise=False, allow_variable_length=False,
             min_bytes_per_packet=20, max_bytes_per_packet=65535,
             max_flow_duration_ms=86400000, replay_cache=4096)
    if isinstance(config, dict):
        c.update(config)
    return c


class CollectorState:
    """采集器状态：序号/模板/重放缓存/速率窗，按导出器隔离。"""

    def __init__(self):
        self.seq = {}          # (exporter, version, engine) -> last seq
        self.templates = {}    # (exporter, engine, tid) -> tuple(fields)
        self.replay = {}       # datagram sha256 -> True (bounded FIFO)
        self.rate = {}         # exporter -> [window_start, count]


def _ip_ok(raw4, *, is_src, cfg):
    ip = ipaddress.IPv4Address(raw4)
    if ip.is_unspecified or ip.is_reserved and str(ip) == "240.0.0.0":
        return False
    if is_src and (ip.is_multicast or ip.is_unspecified):
        return False
    if not is_src and ip.is_multicast and not cfg["allow_multicast_dst"]:
        return False
    if str(ip) == "255.255.255.255":
        return False
    return True


def _check_counts(packets, octets, cfg):
    if packets <= 0 or octets <= 0:
        return False
    bpp = octets / packets
    return cfg["min_bytes_per_packet"] <= bpp <= cfg["max_bytes_per_packet"]


def _parse_v5(raw, cfg):
    if len(raw) < 24:
        return None, "short"
    ver, count, uptime, unix_s, unix_ns, seq, eng_type, eng_id, sampling = \
        struct.unpack("!HHIIIIBBH", raw[:24])
    if count < 1 or count > 30 or count > cfg["max_records"]:
        return None, "count"
    if len(raw) != 24 + 48 * count:
        return None, "length"
    if unix_ns >= 1_000_000_000:
        return None, "unix_ns"
    mode, interval = sampling >> 14, sampling & 0x3FFF
    if mode not in (0, 1, 2):
        return None, "sampling_mode"
    if interval > cfg["max_sampling"]:
        return None, "sampling_too_large"
    if cfg["expected_sampling"] is not None and interval != cfg["expected_sampling"]:
        return None, "sampling_mismatch"
    records = []
    for i in range(count):
        r = raw[24 + 48 * i:24 + 48 * (i + 1)]
        src, dst, nexthop = r[0:4], r[4:8], r[8:12]
        in_if, out_if = struct.unpack("!HH", r[12:16])
        packets, octets, first, last = struct.unpack("!IIII", r[16:32])
        sport, dport = struct.unpack("!HH", r[32:36])
        pad1, tcp_flags, proto, tos = r[36], r[37], r[38], r[39]
        src_as, dst_as = struct.unpack("!HH", r[40:44])
        if pad1 != 0 or r[46] != 0 or r[47] != 0:
            return None, "padding_nonzero"
        if not _ip_ok(src, is_src=True, cfg=cfg) or \
                not _ip_ok(dst, is_src=False, cfg=cfg):
            return None, "bad_ip"
        if not _check_counts(packets, octets, cfg):
            return None, "bad_counts"
        if last < first or last - first > cfg["max_flow_duration_ms"]:
            return None, "bad_duration"
        if tcp_flags & 0xC0:
            return None, "tcp_reserved_flags"
        if cfg["protocol_allowlist"] is not None and \
                proto not in cfg["protocol_allowlist"]:
            return None, "protocol_not_allowed"
        if proto in (6, 17, 132) and sport == 0 and dport == 0:
            return None, "zero_ports"
        records.append(dict(src=str(ipaddress.IPv4Address(src)),
                            dst=str(ipaddress.IPv4Address(dst)),
                            packets=packets, octets=octets, proto=proto,
                            sport=sport, dport=dport))
    return dict(version=5, count=count, seq=seq, engine=(eng_type, eng_id),
                export_time=unix_s, sampling=interval, records=records), None


def _parse_template_set(body, cfg, *, ipfix):
    """返回 (templates dict tid->fields, record_count, err)。"""
    templates, pos, nrec = {}, 0, 0
    while pos < len(body):
        if len(body) - pos < 4:
            # 尾部填充须全零且 <4
            if any(body[pos:]):
                return None, 0, "template_padding"
            break
        tid, fcount = struct.unpack("!HH", body[pos:pos + 4])
        pos += 4
        if tid < 256:
            return None, 0, "template_id"
        if fcount < 1 or fcount > cfg["max_fields"]:
            return None, 0, "field_count"
        fields = []
        for _ in range(fcount):
            if len(body) - pos < 4:
                return None, 0, "template_short"
            ftype, flen = struct.unpack("!HH", body[pos:pos + 4])
            pos += 4
            enterprise = bool(ftype & 0x8000)
            ftype &= 0x7FFF
            if enterprise:
                if not cfg["allow_enterprise"]:
                    return None, 0, "enterprise_field"
                if len(body) - pos < 4:
                    return None, 0, "enterprise_short"
                pos += 4
            if ftype not in FIELD_TYPES:
                return None, 0, "field_type_not_allowed"
            if flen == VAR_LEN:
                if not cfg["allow_variable_length"]:
                    return None, 0, "variable_length"
            elif flen < 1 or flen > 64:
                return None, 0, "field_length"
            elif ftype in FIXED_LEN and flen != FIXED_LEN[ftype]:
                return None, 0, "field_length_mismatch"
            fields.append((ftype, flen))
        if tid in templates and templates[tid] != tuple(fields):
            return None, 0, "template_redefine_in_datagram"
        templates[tid] = tuple(fields)
        nrec += 1
    return templates, nrec, None


def _check_data_record(rec, fields, cfg):
    vals, pos = {}, 0
    for ftype, flen in fields:
        if flen == VAR_LEN:
            return False
        chunk = rec[pos:pos + flen]
        pos += flen
        vals[ftype] = int.from_bytes(chunk, "big") if flen <= 8 else chunk
        if ftype == 8 and not _ip_ok(chunk, is_src=True, cfg=cfg):
            return False
        if ftype == 12 and not _ip_ok(chunk, is_src=False, cfg=cfg):
            return False
        if ftype == 4 and cfg["protocol_allowlist"] is not None and \
                vals[ftype] not in cfg["protocol_allowlist"]:
            return False
        if ftype == 60 and vals[ftype] not in (4, 6):
            return False
        if ftype == 6 and vals[ftype] & 0xC0:
            return False
    if 1 in vals and 2 in vals:
        if not _check_counts(vals[2], vals[1], cfg):
            return False
    elif 1 in vals and vals[1] <= 0:
        return False
    elif 2 in vals and vals[2] <= 0:
        return False
    return True


def _parse_v9_ipfix(raw, cfg, state, exporter, *, ipfix):
    if ipfix:
        if len(raw) < 16:
            return None, "short"
        ver, length, export_time, seq, engine = struct.unpack("!HHIII", raw[:16])
        if length != len(raw):
            return None, "length"
        pos, declared = 16, None
        tmpl_set, opt_set = 2, 3
    else:
        if len(raw) < 20:
            return None, "short"
        ver, declared, uptime, export_time, seq, engine = \
            struct.unpack("!HHIIII", raw[:20])
        if declared < 1 or declared > cfg["max_records"]:
            return None, "count"
        pos = 20
        tmpl_set, opt_set = 0, 1
    if cfg["engine_allowlist"] is not None and engine not in cfg["engine_allowlist"]:
        return None, "engine_not_allowed"
    # 暂存模板：整包过才提交，投毒半包不落状态
    pending = {}
    records, total = [], 0
    while pos < len(raw):
        if len(raw) - pos < 4:
            return None, "set_short"
        set_id, set_len = struct.unpack("!HH", raw[pos:pos + 4])
        if set_len < 4 or pos + set_len > len(raw):
            return None, "set_length"
        body = raw[pos + 4:pos + set_len]
        pos += set_len
        if set_id == tmpl_set:
            tmpls, nrec, err = _parse_template_set(body, cfg, ipfix=ipfix)
            if err:
                return None, err
            for tid, fields in tmpls.items():
                key = (exporter, engine, tid)
                old = pending.get(key, state.templates.get(key))
                if old is not None and old != fields:
                    return None, "template_poisoning"
                pending[key] = fields
            total += nrec
        elif set_id == opt_set:
            if not cfg["allow_options_template"]:
                return None, "options_template"
            total += 1
        elif set_id >= 256:
            key = (exporter, engine, set_id)
            fields = pending.get(key, state.templates.get(key))
            if fields is None:
                return None, "unknown_template"
            rec_size = sum(fl for _, fl in fields)
            if rec_size < 1 or len(body) < rec_size:
                return None, "data_short"
            nrec, rem = divmod(len(body), rec_size)
            if rem and any(body[nrec * rec_size:]):
                return None, "data_padding"
            if rem >= rec_size:
                return None, "data_padding"
            for i in range(nrec):
                rec = body[i * rec_size:(i + 1) * rec_size]
                if not _check_data_record(rec, fields, cfg):
                    return None, "bad_record"
                records.append(dict(template=set_id))
            total += nrec
        else:
            return None, "bad_set_id"
        if total > cfg["max_records"]:
            return None, "too_many_records"
    if declared is not None and total != declared:
        return None, "count_mismatch"
    if total < 1:
        return None, "empty"
    own = [k for k in state.templates if k[0] == exporter]
    new_keys = [k for k in pending if k not in state.templates]
    if len(own) + len(new_keys) > cfg["max_templates_per_exporter"]:
        return None, "too_many_templates"
    return dict(version=10 if ipfix else 9, count=total, seq=seq,
                engine=engine, export_time=export_time, records=records,
                _pending=pending), None


def validate_datagram(raw, peer_ip, config=None, state=None, *,
                      peer_port=None, now=None):
    """校验一个流量导出包。返回 dict(ok, reason, ...)，坏包 fail-closed。"""
    cfg = _cfg(config)
    state = state if state is not None else CollectorState()
    now = time.time() if now is None else now

    def deny(reason):
        return dict(ok=False, reason=reason, records=[])

    if cfg["enabled"] is not True:
        return deny("disabled")
    if peer_ip not in cfg["exporter_allowlist"]:
        return deny("exporter_not_allowed")
    if cfg["exporter_ports"] is not None and peer_port not in cfg["exporter_ports"]:
        return deny("exporter_port_not_allowed")
    if not isinstance(raw, (bytes, bytearray)) or len(raw) < 16:
        return deny("short")
    if len(raw) > cfg["max_datagram"]:
        return deny("too_large")
    # 速率封顶（尝试计数，洪水先挡）
    win = state.rate.setdefault(peer_ip, [now, 0])
    if now - win[0] >= 1.0:
        win[0], win[1] = now, 0
    win[1] += 1
    if win[1] > cfg["max_datagrams_per_sec"]:
        return deny("rate_limited")
    digest = hashlib.sha256(bytes(raw)).hexdigest()
    if digest in state.replay:
        return deny("replay")
    version = struct.unpack("!H", raw[:2])[0]
    if version not in cfg["versions"]:
        return deny("version_not_allowed")
    if version == 5:
        parsed, err = _parse_v5(bytes(raw), cfg)
    elif version == 9:
        parsed, err = _parse_v9_ipfix(bytes(raw), cfg, state, peer_ip, ipfix=False)
    elif version == 10:
        parsed, err = _parse_v9_ipfix(bytes(raw), cfg, state, peer_ip, ipfix=True)
    else:
        return deny("version_not_allowed")
    if err:
        return deny(err)
    if abs(parsed["export_time"] - now) > cfg["max_clock_skew_s"]:
        return deny("clock_skew")
    engine = parsed["engine"]
    if version == 5 and cfg["engine_allowlist"] is not None and \
            engine not in cfg["engine_allowlist"]:
        return deny("engine_not_allowed")
    seq_key = (peer_ip, version, engine)
    last = state.seq.get(seq_key)
    gap = False
    if last is not None:
        if version == 9:
            if parsed["seq"] <= last:
                return deny("sequence_replay")
            gap = parsed["seq"] > last + 1
        else:  # v5/IPFIX 序号是累计记录数
            if parsed["seq"] < last:
                return deny("sequence_replay")
            gap = parsed["seq"] > last
    # 全过才提交状态
    pending = parsed.pop("_pending", {})
    state.templates.update(pending)
    state.seq[seq_key] = parsed["seq"] if version == 9 else \
        max(parsed["seq"], last or 0)
    state.replay[digest] = True
    while len(state.replay) > cfg["replay_cache"]:
        state.replay.pop(next(iter(state.replay)))
    return dict(ok=True, reason="ok", gap=gap, **parsed)


# ---------- 样本构造（自测/evolve 用） ----------
NOW = 1_800_000_000
EXPORTER = "10.0.0.1"
CFG = dict(enabled=True, exporter_allowlist=(EXPORTER,))


def _v5(seq=0, count=1, *, sampling=0, unix_s=NOW, packets=10, octets=5000,
        src=b"\x0a\x00\x00\x02", dst=b"\x0a\x00\x00\x03", proto=6,
        first=1000, last=2000, tcp_flags=0x18):
    hdr = struct.pack("!HHIIIIBBH", 5, count, 100000, unix_s, 0, seq, 0, 0,
                      sampling)
    rec = src + dst + b"\x0a\x00\x00\x01" + struct.pack(
        "!HHIIIIHHBBBBHHBBH", 1, 2, packets, octets, first, last,
        12345, 443, 0, tcp_flags, proto, 0, 65001, 65002, 24, 0, 0)
    assert len(rec) == 48, len(rec)
    return hdr + rec * count


def _v9(seq=1, *, template=True, data=True, fields=((8, 4), (12, 4), (7, 2),
                                                   (11, 2), (4, 1), (1, 4),
                                                   (2, 4)), tid=256,
        unix_s=NOW, source_id=0, count=None, rec=None):
    sets, total = b"", 0
    if template:
        body = struct.pack("!HH", tid, len(fields)) + b"".join(
            struct.pack("!HH", t, l) for t, l in fields)
        sets += struct.pack("!HH", 0, 4 + len(body)) + body
        total += 1
    if data:
        if rec is None:
            rec = (b"\x0a\x00\x00\x02\x0a\x00\x00\x03" +
                   struct.pack("!HHBII", 12345, 443, 6, 5000, 10))
        sets += struct.pack("!HH", tid, 4 + len(rec)) + rec
        total += 1
    hdr = struct.pack("!HHIIII", 9, total if count is None else count,
                      100000, unix_s, seq, source_id)
    return hdr + sets


def _ipfix(seq=0, *, template=True, data=True, export_time=NOW, domain=7,
           fields=((8, 4), (12, 4), (1, 4), (2, 4)), tid=256, rec=None):
    sets = b""
    if template:
        body = struct.pack("!HH", tid, len(fields)) + b"".join(
            struct.pack("!HH", t, l) for t, l in fields)
        sets += struct.pack("!HH", 2, 4 + len(body)) + body
    if data:
        if rec is None:
            rec = b"\x0a\x00\x00\x02\x0a\x00\x00\x03" + struct.pack("!II", 5000, 10)
        sets += struct.pack("!HH", tid, 4 + len(rec)) + rec
    return struct.pack("!HHIII", 10, 16 + len(sets), export_time, seq,
                       domain) + sets


def evolve():
    """变异攻击全堵、合法不误杀。返回 dict(sealed, leaked, attacks)。"""
    attacks = []

    def atk(name, raw, peer=EXPORTER, cfg=None, state=None, now=NOW, port=None):
        st = state if state is not None else CollectorState()
        r = validate_datagram(raw, peer, cfg or CFG, st, peer_port=port, now=now)
        attacks.append((name, r["ok"]))

    atk("disabled", _v5(), cfg=dict(enabled=False, exporter_allowlist=(EXPORTER,)))
    atk("rogue_exporter", _v5(), peer="10.9.9.9")
    atk("empty_allowlist", _v5(), cfg=dict(enabled=True))
    atk("bad_version", struct.pack("!H", 7) + _v5()[2:])
    atk("v5_truncated", _v5()[:-10])
    atk("v5_trailing", _v5() + b"\x00" * 48)
    atk("v5_count_lie", _v5(count=2)[:2] + struct.pack("!H", 1) + _v5(count=2)[4:])
    atk("v5_clock_skew", _v5(unix_s=NOW - 100000))
    atk("v5_sampling_huge", _v5(sampling=0x3FFF))
    atk("v5_zero_packets", _v5(packets=0))
    atk("v5_tiny_bpp", _v5(packets=1000, octets=1000))
    atk("v5_huge_bpp", _v5(packets=1, octets=10_000_000))
    atk("v5_duration_inverted", _v5(first=5000, last=1000))
    atk("v5_multicast_src", _v5(src=b"\xe0\x00\x00\x01"))
    atk("v5_multicast_dst", _v5(dst=b"\xe0\x00\x00\x01"))
    atk("v5_unspecified_src", _v5(src=b"\x00\x00\x00\x00"))
    atk("v5_tcp_reserved", _v5(tcp_flags=0xC0))
    atk("v9_unknown_template", _v9(template=False))
    atk("v9_count_lie", _v9(count=99))
    atk("v9_bad_field_type", _v9(fields=((999, 4),), data=False))
    atk("v9_field_len_mismatch", _v9(fields=((8, 8),), data=False))
    atk("v9_variable_length", _v9(fields=((1, VAR_LEN),), data=False))
    atk("v9_enterprise", _v9(fields=((0x8008, 4),), data=False))
    atk("v9_options_template", struct.pack("!HHIIII", 9, 1, 1, NOW, 1, 0) +
        struct.pack("!HH", 1, 8) + b"\x00" * 4)
    atk("v9_template_id_low", _v9(tid=100, data=False))
    atk("ipfix_length_lie", _ipfix()[:2] + struct.pack("!H", 999) + _ipfix()[4:])
    atk("ipfix_unknown_template", _ipfix(template=False))
    atk("ipfix_clock_skew", _ipfix(export_time=NOW + 100000))
    # 状态型攻击：重放 / 序号回退 / 模板投毒 / 跨导出器借模板 / 洪水
    st = CollectorState()
    assert validate_datagram(_v9(seq=1), EXPORTER, CFG, st, now=NOW)["ok"]
    atk("replay_same_datagram", _v9(seq=1), state=st)
    atk("sequence_rollback", _v9(seq=1, unix_s=NOW + 1), state=st)
    poison = _v9(seq=2, fields=((8, 4), (12, 4)), data=False)
    atk("template_poisoning", poison, state=st)
    atk("cross_exporter_template", _v9(seq=1, template=False),
        peer="10.0.0.9",
        cfg=dict(enabled=True, exporter_allowlist=(EXPORTER, "10.0.0.9")),
        state=st)
    flood_cfg = dict(CFG, max_datagrams_per_sec=3)
    fst = CollectorState()
    for i in range(3):
        validate_datagram(_v5(seq=i, unix_s=NOW + i), EXPORTER, flood_cfg,
                          fst, now=NOW)
    atk("flood_rate", _v5(seq=9, unix_s=NOW + 9), cfg=flood_cfg, state=fst)
    leaked = [n for n, ok in attacks if ok]
    return dict(sealed=not leaked, leaked=len(leaked), attacks=len(attacks),
                leaked_names=leaked)


def selftest():
    checks = []

    def chk(name, cond):
        checks.append((name, bool(cond)))

    st = CollectorState()
    r = validate_datagram(_v5(), EXPORTER, CFG, st, now=NOW)
    chk("v5_ok", r["ok"] and r["records"][0]["dst"] == "10.0.0.3")
    r = validate_datagram(_v9(seq=1), EXPORTER, CFG, st, now=NOW)
    chk("v9_ok", r["ok"] and r["count"] == 2)
    r = validate_datagram(_v9(seq=3, template=False), EXPORTER, CFG, st, now=NOW)
    chk("v9_data_after_template_gap_flagged", r["ok"] and r["gap"])
    r = validate_datagram(_ipfix(), EXPORTER, CFG, st, now=NOW)
    chk("ipfix_ok", r["ok"])
    # config 不写死：改白名单/采样/速率/版本自测覆盖
    chk("cfg_allowlist", validate_datagram(
        _v5(), "10.0.0.5",
        dict(enabled=True, exporter_allowlist=("10.0.0.5",)),
        CollectorState(), now=NOW)["ok"])
    chk("cfg_expected_sampling_ok", validate_datagram(
        _v5(sampling=100), EXPORTER, dict(CFG, expected_sampling=100),
        CollectorState(), now=NOW)["ok"])
    chk("cfg_expected_sampling_mismatch", not validate_datagram(
        _v5(sampling=1), EXPORTER, dict(CFG, expected_sampling=100),
        CollectorState(), now=NOW)["ok"])
    chk("cfg_versions_narrow", not validate_datagram(
        _v5(), EXPORTER, dict(CFG, versions=(9, 10)),
        CollectorState(), now=NOW)["ok"])
    chk("cfg_engine_allowlist", not validate_datagram(
        _ipfix(domain=99), EXPORTER, dict(CFG, engine_allowlist=(7,)),
        CollectorState(), now=NOW)["ok"])
    chk("cfg_protocol_allowlist", not validate_datagram(
        _v5(proto=1), EXPORTER, dict(CFG, protocol_allowlist=(6, 17)),
        CollectorState(), now=NOW)["ok"])
    chk("cfg_max_datagram", not validate_datagram(
        _v5(), EXPORTER, dict(CFG, max_datagram=32),
        CollectorState(), now=NOW)["ok"])
    chk("cfg_port_allowlist", not validate_datagram(
        _v5(), EXPORTER, dict(CFG, exporter_ports=(2055,)),
        CollectorState(), peer_port=9999, now=NOW)["ok"])
    chk("template_same_redefine_ok", validate_datagram(
        _v9(seq=4), EXPORTER, CFG, st, now=NOW)["ok"])
    ev = evolve()
    chk("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    failed = [n for n, ok in checks if not ok]
    print(f"netflow_code selftest {len(checks) - len(failed)}/{len(checks)} "
          f"evolve attacks={ev['attacks']} leaked={ev['leaked']} "
          f"sellable=0 charging=false")
    if failed:
        print("FAILED:", failed, ev["leaked_names"])
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
