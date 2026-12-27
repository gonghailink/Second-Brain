#!/usr/bin/env python3
"""sFlow 采样流量堵死真代码（本地准备，未入本体/未部署，sellable=0 charging=false）。

堵面（sFlow v5 采集器入口，UDP 无认证协议的补偿闸）：
- 版本只认 5（v2/v4 降级拒）；agent 地址类型只认 IPv4/IPv6 且与地址长度对版；
  agent 精确白名单、源 IP 默认须与 agent 地址一致（防 UDP 伪造冒充交换机
  灌假流量），NAT 场景须 config 明开且源仍须在源白名单内。
- 严格走界：数据报大小封顶、num_samples 与实际样本逐个对版、每样本
  format/length 走界不溢出、尾随字节拒、样本数/记录数封顶防解析炸弹；
  enterprise 只认 0（标准格式），私有 enterprise 冒充标准格式拒。
- 样本形：flow/counters 及 expanded 四形头部长度精确、num_records 对版；
  记录格式白名单，raw packet header 头长封顶（防把载荷当采样头外泄/
  采集器存全包），header_length<=frame_length、填充对齐对版；
  IPv4/IPv6 记录定长对版；通用接口计数器定长 88 对版。
- 采样率操纵堵死：sampling_rate 须在 config 区间内（0/天文数字拒，
  防流量估算与计费被采样率放大/缩小造假）；sample_pool/drops 单调
  不回退（藏丢包/重置造假拒）；sequence 单调防重放（32 位回绕只认
  近上限跳变）；uptime 回退判重启冒充拒，须 config 明开才接受新纪元。
- 洪水闸：每 agent 滑动窗数据报数封顶走 config，超限拒不静默吞。
阈值/名单全走 config 注入不写死；开关非严格 True fail-closed。
"""
import ipaddress, struct

SAMPLE_FORMATS = {1: "flow", 2: "counters", 3: "flow_expanded", 4: "counters_expanded"}
FLOW_RECORDS = {1: "raw_header", 2: "ethernet", 3: "ipv4", 4: "ipv6",
                1001: "extended_switch", 1002: "extended_router",
                1003: "extended_gateway", 1004: "extended_user",
                1005: "extended_url", 1006: "extended_mpls",
                1007: "extended_nat", 1008: "extended_mpls_tunnel",
                1009: "extended_mpls_vc", 1010: "extended_mpls_ftn",
                1011: "extended_mpls_ldp_fec", 1012: "extended_vlantunnel"}
COUNTER_RECORDS = {1: 88, 2: 56, 3: 32, 4: 52, 5: 64, 6: 28, 7: 72,
                   1001: None, 2000: None}  # 已知定长；None=走界即可


def _cfg(config):
    c = dict(enabled=False, agent_allowlist=(), source_allowlist=(),
             require_source_match=True, max_datagram=65535, max_samples=64,
             max_records=128, min_sampling_rate=1, max_sampling_rate=1000000,
             max_header_bytes=128, allow_restart=False,
             max_per_window=10000, window_s=60,
             flow_record_allowlist=None, counter_record_allowlist=None)
    if isinstance(config, dict):
        c.update(config)
    return c


def _align4(n):
    return (n + 3) & ~3


def parse_datagram(raw, max_samples=64, max_records=128):
    """严格解析 sFlow v5 数据报，返回 dict 或 None（坏包 fail-closed）。"""
    if not isinstance(raw, (bytes, bytearray)) or len(raw) < 28 or len(raw) % 4:
        return None
    version, addr_type = struct.unpack(">II", raw[:8])
    if version != 5 or addr_type not in (1, 2):
        return None
    alen = 4 if addr_type == 1 else 16
    if len(raw) < 8 + alen + 16:
        return None
    try:
        agent = str(ipaddress.ip_address(bytes(raw[8:8 + alen])))
    except Exception:
        return None
    off = 8 + alen
    sub_agent, seq, uptime, num_samples = struct.unpack(">IIII", raw[off:off + 16])
    off += 16
    if num_samples > max_samples:
        return None
    samples = []
    for _ in range(num_samples):
        if off + 8 > len(raw):
            return None
        fmt, slen = struct.unpack(">II", raw[off:off + 8])
        enterprise, sformat = fmt >> 12, fmt & 0xFFF
        if enterprise != 0 or sformat not in SAMPLE_FORMATS:
            return None
        if slen % 4 or off + 8 + slen > len(raw):
            return None
        body = bytes(raw[off + 8:off + 8 + slen])
        parsed = _parse_sample(sformat, body, max_records)
        if parsed is None:
            return None
        samples.append(parsed)
        off += 8 + slen
    if off != len(raw):  # 尾随字节/样本数撒谎
        return None
    return {"agent": agent, "sub_agent": sub_agent, "seq": seq,
            "uptime": uptime, "samples": samples}


def _parse_records(body, off, num_records, max_records):
    if num_records > max_records:
        return None
    records = []
    for _ in range(num_records):
        if off + 8 > len(body):
            return None
        fmt, rlen = struct.unpack(">II", body[off:off + 8])
        enterprise, rformat = fmt >> 12, fmt & 0xFFF
        if enterprise != 0 or rlen % 4 or off + 8 + rlen > len(body):
            return None
        records.append((rformat, bytes(body[off + 8:off + 8 + rlen])))
        off += 8 + rlen
    if off != len(body):
        return None
    return records


def _parse_sample(sformat, body, max_records):
    if sformat == 1:  # flow_sample: 8 个 u32 头
        if len(body) < 32:
            return None
        seq, source_id, rate, pool, drops, inp, outp, nrec = struct.unpack(
            ">IIIIIIII", body[:32])
        recs = _parse_records(body, 32, nrec, max_records)
        if recs is None:
            return None
        return {"kind": "flow", "seq": seq, "source": source_id, "rate": rate,
                "pool": pool, "drops": drops, "input": inp, "output": outp,
                "records": recs}
    if sformat == 3:  # flow_sample_expanded: 11 个 u32 头
        if len(body) < 44:
            return None
        (seq, sclass, sindex, rate, pool, drops, ifmt, ival,
         ofmt, oval, nrec) = struct.unpack(">IIIIIIIIIII", body[:44])
        recs = _parse_records(body, 44, nrec, max_records)
        if recs is None:
            return None
        return {"kind": "flow", "seq": seq, "source": (sclass, sindex),
                "rate": rate, "pool": pool, "drops": drops,
                "input": (ifmt, ival), "output": (ofmt, oval), "records": recs}
    if sformat == 2:  # counters_sample: 3 个 u32 头
        if len(body) < 12:
            return None
        seq, source_id, nrec = struct.unpack(">III", body[:12])
        recs = _parse_records(body, 12, nrec, max_records)
        if recs is None:
            return None
        return {"kind": "counters", "seq": seq, "source": source_id, "records": recs}
    # counters_sample_expanded: 4 个 u32 头
    if len(body) < 16:
        return None
    seq, sclass, sindex, nrec = struct.unpack(">IIII", body[:16])
    recs = _parse_records(body, 16, nrec, max_records)
    if recs is None:
        return None
    return {"kind": "counters", "seq": seq, "source": (sclass, sindex), "records": recs}


class SflowGuard:
    def __init__(self, config=None):
        self.c = _cfg(config)
        self.last_seq = {}     # (agent, sub) -> seq
        self.last_uptime = {}  # (agent, sub) -> uptime
        self.last_pool = {}    # (agent, sub, source) -> (pool, drops)
        self.window = {}       # agent -> [ts,...]

    def check(self, raw, source_ip, now=0):
        """返回 (ok, reason)。ok 只认全闸过。"""
        c = self.c
        if c["enabled"] is not True:
            return False, "disabled"
        if not isinstance(raw, (bytes, bytearray)) or len(raw) > c["max_datagram"]:
            return False, "oversize"
        pkt = parse_datagram(raw, c["max_samples"], c["max_records"])
        if pkt is None:
            return False, "malformed"
        agents = []
        for x in c["agent_allowlist"]:
            try:
                agents.append(str(ipaddress.ip_address(x)))
            except Exception:
                return False, "bad_config"
        if pkt["agent"] not in agents:
            return False, "agent_not_allowlisted"
        try:
            src = str(ipaddress.ip_address(source_ip))
        except Exception:
            return False, "bad_source_ip"
        if c["require_source_match"]:
            if src != pkt["agent"]:
                return False, "source_agent_mismatch"
        else:
            srcs = [str(ipaddress.ip_address(x)) for x in c["source_allowlist"]]
            if src not in srcs:
                return False, "source_not_allowlisted"
        # 洪水闸（滑动窗）
        win = [t for t in self.window.get(pkt["agent"], []) if now - t < c["window_s"]]
        if len(win) >= c["max_per_window"]:
            self.window[pkt["agent"]] = win
            return False, "flood"
        key = (pkt["agent"], pkt["sub_agent"])
        last_seq = self.last_seq.get(key)
        if last_seq is not None:
            wrapped = last_seq > 0xFFFFFFF0 and pkt["seq"] < 0x10
            if not wrapped and pkt["seq"] <= last_seq:
                return False, "sequence_replay_or_rollback"
        last_up = self.last_uptime.get(key)
        if last_up is not None and pkt["uptime"] < last_up and not c["allow_restart"]:
            return False, "uptime_rollback"
        flow_allow = (set(c["flow_record_allowlist"])
                      if c["flow_record_allowlist"] is not None else set(FLOW_RECORDS))
        counter_allow = (set(c["counter_record_allowlist"])
                         if c["counter_record_allowlist"] is not None
                         else set(COUNTER_RECORDS))
        for s in pkt["samples"]:
            if s["kind"] == "flow":
                if not (c["min_sampling_rate"] <= s["rate"] <= c["max_sampling_rate"]):
                    return False, "sampling_rate_manipulation"
                pkey = key + (str(s["source"]),)
                prev = self.last_pool.get(pkey)
                if prev is not None and (s["pool"] < prev[0] or s["drops"] < prev[1]):
                    if not c["allow_restart"]:
                        return False, "pool_or_drops_rollback"
                for rformat, rbody in s["records"]:
                    if rformat not in flow_allow:
                        return False, "flow_record_not_allowlisted"
                    bad = self._check_flow_record(rformat, rbody)
                    if bad:
                        return False, bad
            else:
                for rformat, rbody in s["records"]:
                    if rformat not in counter_allow:
                        return False, "counter_record_not_allowlisted"
                    expect = COUNTER_RECORDS.get(rformat)
                    if expect is not None and len(rbody) != expect:
                        return False, "counter_record_bad_length"
        # 全过才记状态（坏包不污染单调账）
        win.append(now)
        self.window[pkt["agent"]] = win
        self.last_seq[key] = pkt["seq"]
        self.last_uptime[key] = pkt["uptime"]
        for s in pkt["samples"]:
            if s["kind"] == "flow":
                self.last_pool[key + (str(s["source"]),)] = (s["pool"], s["drops"])
        return True, "ok"

    def _check_flow_record(self, rformat, rbody):
        c = self.c
        if rformat == 1:  # raw packet header
            if len(rbody) < 16:
                return "raw_header_short"
            proto, frame_len, stripped, header_len = struct.unpack(
                ">IIII", rbody[:16])
            if header_len > c["max_header_bytes"]:
                return "raw_header_oversize_payload_leak"
            if header_len > frame_len or stripped > frame_len:
                return "raw_header_length_lie"
            if len(rbody) != 16 + _align4(header_len):
                return "raw_header_padding_mismatch"
        elif rformat == 3 and len(rbody) != 32:
            return "ipv4_record_bad_length"
        elif rformat == 4 and len(rbody) != 56:
            return "ipv6_record_bad_length"
        return None


# ---- 构造器（自测/进化用） ----
def build_datagram(agent="10.0.0.1", sub=0, seq=1, uptime=1000, samples=(),
                   version=5):
    ip = ipaddress.ip_address(agent)
    atype = 1 if ip.version == 4 else 2
    out = struct.pack(">II", version, atype) + ip.packed
    out += struct.pack(">IIII", sub, seq, uptime, len(samples))
    for fmt, body in samples:
        out += struct.pack(">II", fmt, len(body)) + body
    return out


def build_flow(seq=1, source=1, rate=1000, pool=5000, drops=0, records=()):
    body = struct.pack(">IIIIIIII", seq, source, rate, pool, drops, 1, 2,
                       len(records))
    for fmt, rbody in records:
        body += struct.pack(">II", fmt, len(rbody)) + rbody
    return (1, body)


def build_counters(seq=1, source=1, records=()):
    body = struct.pack(">III", seq, source, len(records))
    for fmt, rbody in records:
        body += struct.pack(">II", fmt, len(rbody)) + rbody
    return (2, body)


def raw_header_record(header=b"\x45" + b"\x00" * 19, frame_len=1500):
    body = struct.pack(">IIII", 1, frame_len, 0, len(header))
    body += header + b"\x00" * (_align4(len(header)) - len(header))
    return (1, body)


def good_config(**kw):
    c = dict(enabled=True, agent_allowlist=["10.0.0.1"])
    c.update(kw)
    return c


def good_datagram(seq=1, uptime=1000, **kw):
    return build_datagram(seq=seq, uptime=uptime,
                          samples=[build_flow(records=[raw_header_record()])], **kw)


def evolve():
    """变异攻击全堵 sealed、合法不误杀。返回 dict。"""
    attacks = []

    def atk(name, raw, src="10.0.0.1", cfg=None, pre=None):
        g = SflowGuard(cfg or good_config())
        if pre:
            g.check(pre, "10.0.0.1", now=0)
        ok, _ = g.check(raw, src, now=1)
        attacks.append((name, not ok))

    atk("version_downgrade", build_datagram(version=4, samples=[build_flow()]))
    atk("agent_spoof", build_datagram(agent="10.0.0.99", samples=[build_flow()]),
        src="10.0.0.99")
    atk("source_spoof", good_datagram(), src="10.0.0.99")
    atk("trailing_bytes", good_datagram() + b"\x00" * 4)
    atk("truncated", good_datagram()[:-4])
    atk("rate_zero", build_datagram(samples=[build_flow(rate=0)]))
    atk("rate_huge", build_datagram(samples=[build_flow(rate=10 ** 9)]))
    atk("header_payload_leak", build_datagram(samples=[build_flow(
        records=[raw_header_record(header=b"\x45" + b"\x00" * 499, frame_len=1500)])]))
    atk("header_length_lie", build_datagram(samples=[build_flow(
        records=[raw_header_record(header=b"\x45" * 20, frame_len=10)])]))
    atk("enterprise_spoof", build_datagram(samples=[(1 | (9 << 12), build_flow()[1])]))
    atk("unknown_sample_format", build_datagram(samples=[(77, b"\x00" * 12)]))
    atk("replay", good_datagram(seq=5, uptime=2000), pre=good_datagram(seq=5, uptime=1000))
    atk("seq_rollback", good_datagram(seq=3, uptime=2000),
        pre=good_datagram(seq=5, uptime=1000))
    atk("uptime_rollback", good_datagram(seq=6, uptime=500),
        pre=good_datagram(seq=5, uptime=1000))
    atk("pool_rollback", build_datagram(seq=6, uptime=2000, samples=[
        build_flow(pool=100, records=[raw_header_record()])]),
        pre=good_datagram(seq=5, uptime=1000))
    atk("drops_hidden", build_datagram(seq=6, uptime=2000, samples=[
        build_flow(pool=6000, drops=0, records=[raw_header_record()])]),
        pre=build_datagram(seq=5, uptime=1000, samples=[
            build_flow(pool=5000, drops=7, records=[raw_header_record()])]))
    atk("counter_bad_length", build_datagram(samples=[
        build_counters(records=[(1, b"\x00" * 40)])]))
    atk("sample_bomb", build_datagram(samples=[build_flow()] * 100))
    g = SflowGuard(good_config(max_per_window=2))
    g.check(good_datagram(seq=1, uptime=1000), "10.0.0.1", now=0)
    g.check(good_datagram(seq=2, uptime=2000), "10.0.0.1", now=0)
    ok, _ = g.check(good_datagram(seq=3, uptime=3000), "10.0.0.1", now=0)
    attacks.append(("flood", not ok))
    legit = SflowGuard(good_config())
    legit_ok = (legit.check(good_datagram(seq=1, uptime=1000), "10.0.0.1", now=0)[0]
                and legit.check(build_datagram(seq=2, uptime=2000, samples=[
                    build_counters(records=[(1, b"\x00" * 88)])]),
                    "10.0.0.1", now=1)[0])
    leaked = [n for n, blocked in attacks if not blocked]
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked and legit_ok, "legit_ok": legit_ok}


def selftest():
    checks = []

    def ck(name, cond):
        checks.append((name, bool(cond)))

    g = SflowGuard(good_config())
    ck("legit_flow", g.check(good_datagram(), "10.0.0.1", now=0) == (True, "ok"))
    ck("disabled_fail_closed",
       SflowGuard(good_config(enabled=False)).check(good_datagram(), "10.0.0.1")[0] is False)
    ck("enabled_truthy_not_true",
       SflowGuard(good_config(enabled=1)).check(good_datagram(), "10.0.0.1")[0] is False)
    ck("empty_allowlist_fail_closed",
       SflowGuard(good_config(agent_allowlist=[])).check(good_datagram(), "10.0.0.1")[0] is False)
    # config 改阈值覆盖：采样率上限收紧后原合法包被拒
    ck("config_rate_cap",
       SflowGuard(good_config(max_sampling_rate=100)).check(
           good_datagram(), "10.0.0.1")[0] is False)
    ck("config_header_cap",
       SflowGuard(good_config(max_header_bytes=10)).check(
           good_datagram(), "10.0.0.1")[0] is False)
    # NAT 明开：源白名单内放行、白名单外拒
    nat = good_config(require_source_match=False, source_allowlist=["192.168.1.1"])
    ck("nat_allowlisted_source",
       SflowGuard(nat).check(good_datagram(), "192.168.1.1", now=0)[0] is True)
    ck("nat_unlisted_source",
       SflowGuard(nat).check(good_datagram(), "192.168.1.2", now=0)[0] is False)
    # IPv6 agent
    v6 = build_datagram(agent="2001:db8::1", samples=[build_flow()])
    ck("ipv6_agent", SflowGuard(good_config(agent_allowlist=["2001:db8::1"])
                                ).check(v6, "2001:db8::1", now=0)[0] is True)
    # expanded flow 形
    exp_body = struct.pack(">IIIIIIIIIII", 1, 0, 7, 1000, 5000, 0, 0, 1, 0, 2, 0)
    ck("expanded_flow", SflowGuard(good_config()).check(
        build_datagram(samples=[(3, exp_body)]), "10.0.0.1", now=0)[0] is True)
    # 坏包不污染单调账：坏包 seq=99 被拒后合法 seq=2 仍过
    g2 = SflowGuard(good_config())
    g2.check(good_datagram(seq=1, uptime=1000), "10.0.0.1", now=0)
    g2.check(build_datagram(seq=99, uptime=2000, samples=[build_flow(rate=0)]),
             "10.0.0.1", now=1)
    ck("bad_packet_no_state_pollution",
       g2.check(good_datagram(seq=2, uptime=2000), "10.0.0.1", now=2)[0] is True)
    # 序号回绕近上限放行
    g3 = SflowGuard(good_config())
    g3.check(good_datagram(seq=0xFFFFFFFE, uptime=1000), "10.0.0.1", now=0)
    ck("seq_wrap", g3.check(good_datagram(seq=1, uptime=2000), "10.0.0.1", now=1)[0] is True)
    # allow_restart 明开后 uptime 回退放行
    g4 = SflowGuard(good_config(allow_restart=True))
    g4.check(good_datagram(seq=5, uptime=1000), "10.0.0.1", now=0)
    ck("restart_allowed_by_config",
       g4.check(good_datagram(seq=6, uptime=10), "10.0.0.1", now=1)[0] is True)
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    ck("evolve_legit_not_killed", ev["legit_ok"])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS" if ok else "FAIL"), name)
    print(f"sflow_code selftest {passed}/{len(checks)} evolve attacks={ev['attacks']} "
          f"leaked={len(ev['leaked'])} sealed={ev['sealed']}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
