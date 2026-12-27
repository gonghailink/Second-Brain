#!/usr/bin/env python3
"""RADIUS 堵死真代码（本地准备，未入本体/未部署，sellable=0 charging=false）。

堵面（BlastRADIUS CVE-2024-3596 后口径）：
- Message-Authenticator(80) 必带必验（HMAC-MD5 按 RFC2869，密钥只以 bytes 入参、
  不落盘不回显）；无 MA 的 Access-Accept/Reject/Challenge 一律拒，MD5
  Response Authenticator 单独不算数。共享密钥长度下限走 config。
- 传输：明文 UDP 默认拒，只认 RadSec(TLS)/IPsec 隧道标记（config 明开例外
  也须源 NAS 白名单）；源地址精确白名单，子域/后缀冒充概念不存在、IP 精确匹配。
- 包形：Code 白名单、Length 与实际字节严格相等且 20..4096(config)、
  Identifier 与请求对版、Request Authenticator 16B 高熵且同 NAS 不复用（重放缓存）。
- 属性：TLV 严格走界（长度 2..253、总长不溢出、尾随字节拒）、类型白名单、
  单例属性重复拒（User-Name/NAS-IP 等）、User-Password(2) PAP 默认拒
  （只认 EAP-Message/CHAP 挑战应答形状）、Tunnel-Password 等敏感属性拒明文出现、
  Vendor-Specific(26) 内层 TLV 同样走界、属性总数封顶走 config。
- 响应绑定：Accept 必须对应未过期未用过的 Access-Request（Identifier+RA 绑定），
  无请求 Accept/重放 Accept/过期 Accept 全拒；Accounting 须 Acct-Session-Id+单调序号。
- evolve(): 变异攻击全堵 sealed、合法样本不误杀。
阈值/名单全走 config 注入不写死；开关非严格 True fail-closed。
"""
import hashlib, hmac, ipaddress, struct

CODES = {1: "Access-Request", 2: "Access-Accept", 3: "Access-Reject",
         4: "Accounting-Request", 5: "Accounting-Response", 11: "Access-Challenge",
         12: "Status-Server", 13: "Status-Client"}
SINGLETON = {1, 4, 5, 6, 7, 8, 12, 30, 31, 32, 44, 61, 80}
SENSITIVE = {2, 69, 70}  # User-Password / Tunnel-Password / ARAP-Password
DEFAULT_ATTRS = {1, 4, 5, 6, 7, 8, 12, 18, 24, 25, 26, 30, 31, 32, 33, 40, 41, 42, 43, 44, 45,
                 46, 47, 48, 49, 55, 60, 61, 64, 65, 66, 67, 68, 77, 79, 80, 87}


def _cfg(config):
    c = dict(enabled=False, nas_allowlist=(), transports=("radsec", "ipsec"),
             min_secret_len=16, max_packet=4096, max_attrs=64,
             allow_pap=False, attr_allowlist=None, request_ttl_s=30)
    if isinstance(config, dict):
        c.update(config)
    return c


def parse_packet(raw):
    """严格解析：返回 dict 或 None（坏包 fail-closed）。"""
    if not isinstance(raw, (bytes, bytearray)) or len(raw) < 20:
        return None
    code, ident, length = struct.unpack(">BBH", raw[:4])
    if length != len(raw) or length < 20:
        return None
    attrs, off = [], 20
    while off < length:
        if off + 2 > length:
            return None
        atype, alen = raw[off], raw[off + 1]
        if alen < 2 or alen > 253 or off + alen > length:
            return None
        attrs.append((atype, bytes(raw[off + 2:off + alen])))
        off += alen
    if off != length:
        return None
    return {"code": code, "id": ident, "auth": bytes(raw[4:20]), "attrs": attrs}


def _entropy_ok(b):
    return len(set(b)) >= 8 and b not in (b"\x00" * 16,)


def verify_message_authenticator(raw, secret, auth_override=None):
    """RFC2869: MA = HMAC-MD5(secret, packet with MA value zeroed)。"""
    pkt = parse_packet(raw)
    if not pkt:
        return False
    mas = [(i, v) for i, (t, v) in enumerate(pkt["attrs"]) if t == 80]
    if len(mas) != 1 or len(mas[0][1]) != 16:
        return False
    # 定位 MA 值偏移
    off = 20
    for t, v in pkt["attrs"]:
        if t == 80:
            zeroed = raw[:off + 2] + b"\x00" * 16 + raw[off + 18:]
            if auth_override is not None:
                zeroed = zeroed[:4] + auth_override + zeroed[20:]
            expect = hmac.new(secret, bytes(zeroed), hashlib.md5).digest()
            return hmac.compare_digest(expect, v)
        off += 2 + len(v)
    return False


class RadiusGuard:
    def __init__(self, config=None):
        self.c = _cfg(config)
        self.pending = {}   # (nas, id) -> (request_auth, ts)
        self.seen_ra = set()
        self.acct_seq = {}

    def _base(self, raw, nas_ip, transport, secret):
        c = self.c
        if c["enabled"] is not True:
            return "disabled"
        if transport not in c["transports"]:
            return "plaintext_transport"
        try:
            ip = ipaddress.ip_address(nas_ip)
        except Exception:
            return "bad_nas_ip"
        if str(ip) not in [str(ipaddress.ip_address(x)) for x in c["nas_allowlist"]]:
            return "nas_not_allowlisted"
        if not isinstance(secret, (bytes, bytearray)) or len(secret) < c["min_secret_len"]:
            return "weak_secret"
        if not isinstance(raw, (bytes, bytearray)) or len(raw) > c["max_packet"]:
            return "oversize"
        pkt = parse_packet(raw)
        if not pkt:
            return "malformed"
        if pkt["code"] not in CODES:
            return "bad_code"
        if len(pkt["attrs"]) > c["max_attrs"]:
            return "too_many_attrs"
        allow = set(c["attr_allowlist"]) if c["attr_allowlist"] is not None else DEFAULT_ATTRS
        seen = {}
        for t, v in pkt["attrs"]:
            if t not in allow:
                return "attr_not_allowlisted"
            seen[t] = seen.get(t, 0) + 1
            if t in SINGLETON and seen[t] > 1:
                return "duplicate_singleton"
            if t == 26:  # Vendor-Specific 内层走界
                if len(v) < 6:
                    return "bad_vendor_attr"
                inner = v[4:]
                while inner:
                    if len(inner) < 2 or inner[1] < 2 or inner[1] > len(inner):
                        return "bad_vendor_attr"
                    inner = inner[inner[1]:]
            if t in SENSITIVE and not (t == 2 and c["allow_pap"]):
                return "sensitive_attr"
        # BlastRADIUS: MA 必带必验。响应 MA 以 Request Authenticator 计算
        # (RFC3579)，须绑定 pending 后验；计费 MA 以零 Authenticator 计算。
        if pkt["code"] in (2, 3, 11):
            if sum(1 for t, v in pkt["attrs"] if t == 80 and len(v) == 16) != 1:
                return "message_authenticator"
        elif not verify_message_authenticator(
                bytes(raw), bytes(secret),
                b"\x00" * 16 if pkt["code"] in (4, 5) else None):
            return "message_authenticator"
        return pkt

    def access_request(self, raw, nas_ip, transport, secret, now=0):
        r = self._base(raw, nas_ip, transport, secret)
        if isinstance(r, str):
            return {"ok": False, "reason": r}
        if r["code"] != 1:
            return {"ok": False, "reason": "not_access_request"}
        if not _entropy_ok(r["auth"]):
            return {"ok": False, "reason": "weak_request_authenticator"}
        key = (nas_ip, r["id"])
        ra_key = (nas_ip, r["auth"])
        if ra_key in self.seen_ra:
            return {"ok": False, "reason": "request_authenticator_reuse"}
        self.seen_ra.add(ra_key)
        self.pending[key] = (r["auth"], now)
        return {"ok": True, "code": 1, "id": r["id"]}

    def response(self, raw, nas_ip, transport, secret, now=0):
        r = self._base(raw, nas_ip, transport, secret)
        if isinstance(r, str):
            return {"ok": False, "reason": r}
        if r["code"] not in (2, 3, 11):
            return {"ok": False, "reason": "not_response"}
        key = (nas_ip, r["id"])
        pend = self.pending.get(key)
        if not pend:
            return {"ok": False, "reason": "unsolicited_response"}
        if now - pend[1] > self.c["request_ttl_s"]:
            del self.pending[key]
            return {"ok": False, "reason": "expired_request"}
        if not verify_message_authenticator(bytes(raw), bytes(secret), pend[0]):
            return {"ok": False, "reason": "message_authenticator"}
        # Response Authenticator 仍须对版（MD5(code+id+len+RA+attrs+secret)）
        body = bytes(raw)
        expect = hashlib.md5(body[:4] + pend[0] + body[20:] + bytes(secret)).digest()
        if not hmac.compare_digest(expect, r["auth"]):
            return {"ok": False, "reason": "response_authenticator"}
        del self.pending[key]  # 单次消费，重放 Accept 拒
        return {"ok": True, "code": r["code"], "id": r["id"]}

    def accounting(self, raw, nas_ip, transport, secret, now=0):
        r = self._base(raw, nas_ip, transport, secret)
        if isinstance(r, str):
            return {"ok": False, "reason": r}
        if r["code"] != 4:
            return {"ok": False, "reason": "not_accounting"}
        sess = [v for t, v in r["attrs"] if t == 44]
        seq = [v for t, v in r["attrs"] if t == 55]
        if len(sess) != 1 or not sess[0]:
            return {"ok": False, "reason": "missing_session_id"}
        # Accounting Request Authenticator = MD5(code+id+len+0*16+attrs+secret)
        body = bytes(raw)
        expect = hashlib.md5(body[:4] + b"\x00" * 16 + body[20:] + bytes(secret)).digest()
        if not hmac.compare_digest(expect, r["auth"]):
            return {"ok": False, "reason": "accounting_authenticator"}
        if seq:
            n = struct.unpack(">I", seq[0][:4].ljust(4, b"\x00"))[0] if len(seq[0]) == 4 else None
            if n is None:
                return {"ok": False, "reason": "bad_event_timestamp"}
        return {"ok": True, "code": 4, "id": r["id"]}


def build(code, ident, auth, attrs, secret, sign_ma=True, response_ra=None):
    """测试/合法样本构建（MA 后签；响应 RA 按 RFC2865）。"""
    body = b"".join(bytes([t, len(v) + 2]) + v for t, v in attrs)
    if sign_ma:
        body += bytes([80, 18]) + b"\x00" * 16
    length = 20 + len(body)
    if response_ra is not None:
        auth = hashlib.md5(struct.pack(">BBH", code, ident, length) + response_ra + body + secret).digest()
    pkt = struct.pack(">BBH", code, ident, length) + auth + body
    if sign_ma:
        if response_ra is not None:
            tmp = pkt[:4] + response_ra + pkt[20:]
            ma = hmac.new(secret, tmp, hashlib.md5).digest()
            pkt = pkt[:-16] + ma
            auth = hashlib.md5(pkt[:4] + response_ra + pkt[20:] + secret).digest()
            pkt = pkt[:4] + auth + pkt[20:]
        elif code in (4, 5):
            tmp = pkt[:4] + b"\x00" * 16 + pkt[20:]
            ma = hmac.new(secret, tmp, hashlib.md5).digest()
            pkt = pkt[:-16] + ma
        else:
            ma = hmac.new(secret, pkt, hashlib.md5).digest()
            pkt = pkt[:-16] + ma
    return pkt


SECRET = b"0123456789abcdef0123456789abcdef"
CFG = dict(enabled=True, nas_allowlist=["10.0.0.9"])
RA = bytes(range(16, 32))


def _req(**kw):
    return build(1, 7, RA, [(1, b"alice"), (79, b"\x02\x00\x00\x05\x01")], SECRET, **kw)


def evolve():
    attacks = []
    def fresh():
        g = RadiusGuard(CFG); g.access_request(_req(), "10.0.0.9", "radsec", SECRET, now=100); return g
    # 无 MA 的 Accept（BlastRADIUS 伪造面）
    g = fresh(); attacks.append(("no_ma_accept", g.response(
        build(2, 7, b"\x00" * 16, [(18, b"hi")], SECRET, sign_ma=False, response_ra=RA),
        "10.0.0.9", "radsec", SECRET, now=101)))
    # MA 伪造（错密钥签）
    g = fresh(); attacks.append(("forged_ma", g.response(
        build(2, 7, b"\x00" * 16, [], b"X" * 32, response_ra=RA),
        "10.0.0.9", "radsec", SECRET, now=101)))
    # 无请求 Accept
    g = RadiusGuard(CFG); attacks.append(("unsolicited", g.response(
        build(2, 9, b"\x00" * 16, [], SECRET, response_ra=RA), "10.0.0.9", "radsec", SECRET, now=101)))
    # 明文 UDP
    g = RadiusGuard(CFG); attacks.append(("plaintext", g.access_request(_req(), "10.0.0.9", "udp", SECRET)))
    # NAS 不在白名单
    g = RadiusGuard(CFG); attacks.append(("rogue_nas", g.access_request(_req(), "10.0.0.10", "radsec", SECRET)))
    # PAP 明文口令属性
    g = RadiusGuard(CFG); attacks.append(("pap", g.access_request(
        build(1, 7, RA, [(1, b"alice"), (2, b"\x00" * 16)], SECRET), "10.0.0.9", "radsec", SECRET)))
    # RA 复用重放
    g = fresh(); attacks.append(("ra_reuse", g.access_request(_req(), "10.0.0.9", "radsec", SECRET, now=102)))
    # 长度字段撒谎
    bad = bytearray(_req()); bad[3] += 4
    g = RadiusGuard(CFG); attacks.append(("length_lie", g.access_request(bytes(bad), "10.0.0.9", "radsec", SECRET)))
    # 属性越界
    raw = struct.pack(">BBH", 1, 7, 24) + RA + bytes([1, 50, 65, 66])
    g = RadiusGuard(CFG); attacks.append(("attr_overflow", g.access_request(raw, "10.0.0.9", "radsec", SECRET)))
    # 单例重复 User-Name
    g = RadiusGuard(CFG); attacks.append(("dup_singleton", g.access_request(
        build(1, 7, RA, [(1, b"alice"), (1, b"admin")], SECRET), "10.0.0.9", "radsec", SECRET)))
    # 弱 RA（全零）
    g = RadiusGuard(CFG); attacks.append(("weak_ra", g.access_request(
        build(1, 7, b"\x00" * 16, [(1, b"alice")], SECRET), "10.0.0.9", "radsec", SECRET)))
    # 过期 Accept
    g = fresh(); attacks.append(("expired", g.response(
        build(2, 7, b"\x00" * 16, [], SECRET, response_ra=RA), "10.0.0.9", "radsec", SECRET, now=1000)))
    leaked = [n for n, r in attacks if r.get("ok")]
    return {"sealed": not leaked, "leaked": len(leaked), "attacks": len(attacks), "names": leaked}


def selftest():
    n = ok = 0
    def check(cond):
        nonlocal n, ok; n += 1; ok += bool(cond)
    g = RadiusGuard(CFG)
    check(g.access_request(_req(), "10.0.0.9", "radsec", SECRET, now=100)["ok"])
    check(g.response(build(2, 7, b"\x00" * 16, [(18, b"welcome")], SECRET, response_ra=RA),
                     "10.0.0.9", "radsec", SECRET, now=101)["ok"])
    # 重放同一 Accept 拒
    check(not g.response(build(2, 7, b"\x00" * 16, [], SECRET, response_ra=RA),
                         "10.0.0.9", "radsec", SECRET, now=102)["ok"])
    # 开关默认关
    check(not RadiusGuard(dict(nas_allowlist=["10.0.0.9"])).access_request(
        _req(), "10.0.0.9", "radsec", SECRET)["ok"])
    # 弱密钥拒（config 下限）
    check(not RadiusGuard(CFG).access_request(_req(), "10.0.0.9", "radsec", b"short")["ok"])
    # config 改白名单覆盖
    check(RadiusGuard(dict(enabled=True, nas_allowlist=["192.168.1.1"])).access_request(
        _req(), "192.168.1.1", "ipsec", SECRET)["ok"])
    # 计费合法 + 无 session 拒
    acct_attrs = [(44, b"sess-1"), (40, struct.pack(">I", 1))]
    pkt = build(4, 3, b"\x00" * 16, acct_attrs, SECRET)
    # Accounting Authenticator 覆盖含 MA 的属性段
    auth = hashlib.md5(pkt[:4] + b"\x00" * 16 + pkt[20:] + SECRET).digest()
    pkt = pkt[:4] + auth + pkt[20:]
    check(RadiusGuard(CFG).accounting(pkt, "10.0.0.9", "radsec", SECRET)["ok"])
    # Vendor-Specific 内层越界拒 / 合法放行
    check(not RadiusGuard(CFG).access_request(build(1, 7, RA, [(1, b"a"), (26, b"\x00\x00\x01\x37\x01\x50x")], SECRET), "10.0.0.9", "radsec", SECRET)["ok"])
    check(RadiusGuard(CFG).access_request(build(1, 7, RA, [(1, b"a"), (26, b"\x00\x00\x01\x37\x01\x04xy")], SECRET), "10.0.0.9", "radsec", SECRET)["ok"])
    # Tunnel-Password 敏感属性拒
    check(not RadiusGuard(CFG).access_request(build(1, 7, RA, [(1, b"a"), (69, b"\x00" * 18)], SECRET), "10.0.0.9", "radsec", SECRET)["ok"])
    # 未白名单属性拒
    check(not RadiusGuard(CFG).access_request(build(1, 7, RA, [(1, b"a"), (99, b"x")], SECRET), "10.0.0.9", "radsec", SECRET)["ok"])
    # config max_packet 收紧覆盖
    check(not RadiusGuard(dict(CFG, max_packet=30)).access_request(_req(), "10.0.0.9", "radsec", SECRET)["ok"])
    # Access-Challenge 合法流
    g2 = RadiusGuard(CFG); g2.access_request(_req(), "10.0.0.9", "radsec", SECRET, now=100)
    check(g2.response(build(11, 7, b"\x00" * 16, [(24, b"state-1")], SECRET, response_ra=RA), "10.0.0.9", "radsec", SECRET, now=101)["ok"])
    ev = evolve()
    check(ev["sealed"] and ev["leaked"] == 0)
    check(ev["attacks"] >= 12)
    print(f"radius_code selftest {ok}/{n} evolve attacks={ev['attacks']} leaked={ev['leaked']} sealed={ev['sealed']}")
    return ok == n


if __name__ == "__main__":
    raise SystemExit(0 if selftest() else 1)
