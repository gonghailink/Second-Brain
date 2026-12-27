#!/usr/bin/env python3
"""WebSocket堵死: CSWSH/未授权升级/帧协议/分片炸弹/越权消息/洪泛全堵。本地准备, 未部署。

面: 开关默认关 fail-closed; Origin+Host 精确白名单(缺/null/通配拒); 凭证不进 URL,
一次性短票据(只存哈希, 用后即焚); 握手版本/Key/子协议/扩展白名单; 客户端帧必须
掩码、RSV=0、控制帧不分片且<=125、最小长度编码、帧/消息大小封顶走 config;
分片重组总量封顶、文本 UTF-8 校验、close 码校验; 消息 type 白名单、身份字段
不信客户端、房间成员授权; 每连接限流、每用户/IP 连接数封顶走 config。
"""
import base64, binascii, hashlib, hmac, json, secrets
from urllib.parse import urlsplit, parse_qsl

OPCODES = {0, 1, 2, 8, 9, 10}
CONTROL = {8, 9, 10}
CLOSE_OK = {1000, 1001, 1002, 1003, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014}
PRIVILEGED = {"user_id", "uid", "role", "admin", "is_admin", "tier", "owner",
              "sellable", "charging", "permissions", "scope"}
CRED_PARAMS = {"token", "access_token", "api_key", "apikey", "password", "secret", "auth"}


def _on(config):
    return isinstance(config, dict) and config.get("enabled") is True


def _headers(headers):
    """大小写归一; 关键头重复(list>1)判坏, 防请求走私式双头。"""
    if not isinstance(headers, dict):
        return None
    out = {}
    for k, v in headers.items():
        if not isinstance(k, str):
            return None
        lk = k.strip().lower()
        if isinstance(v, (list, tuple)):
            if len(v) != 1:
                return None
            v = v[0]
        if not isinstance(v, str) or lk in out:
            return None
        out[lk] = v.strip()
    return out


class TicketStore:
    """一次性升级票据: 只存 sha256, 短 TTL 走 config, 兑换即焚防重放。"""

    def __init__(self, config):
        self.config = config or {}
        self._tickets = {}  # hash -> (user_id, expires_at)

    def issue(self, user_id, now):
        if not _on(self.config) or not user_id:
            return None
        ticket = secrets.token_urlsafe(32)
        ttl = self.config.get("ticket_ttl_s", 30)
        self._tickets[hashlib.sha256(ticket.encode()).hexdigest()] = (user_id, now + ttl)
        return ticket

    def redeem(self, ticket, now):
        if not _on(self.config) or not isinstance(ticket, str) or not ticket:
            return None
        digest = hashlib.sha256(ticket.encode()).hexdigest()
        hit = None
        for stored, val in list(self._tickets.items()):
            if hmac.compare_digest(stored, digest):
                hit = val
                del self._tickets[stored]  # 一次性: 无论过期与否兑换即焚
                break
        if hit is None or now > hit[1]:
            return None
        return hit[0]


def validate_handshake(method, url, headers, config, ticket_store=None, now=0):
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    h = _headers(headers)
    if h is None or method != "GET" or not isinstance(url, str):
        return {"ok": False, "reason": "bad_handshake"}
    # 凭证进 URL 会落日志/Referer: 一律拒, 只认票据头
    try:
        query = dict(parse_qsl(urlsplit(url).query, keep_blank_values=True))
    except ValueError:
        return {"ok": False, "reason": "bad_url"}
    if {k.lower() for k in query} & CRED_PARAMS:
        return {"ok": False, "reason": "credential_in_url"}
    # CSWSH: Origin 精确白名单, 缺失/null/通配/子域冒充全拒; 白名单未配 fail-closed
    origins = config.get("allowed_origins")
    origin = h.get("origin", "")
    if not origins or not origin or origin == "null" or origin not in origins:
        return {"ok": False, "reason": "origin_rejected"}
    hosts = config.get("allowed_hosts")
    if not hosts or h.get("host", "") not in hosts:
        return {"ok": False, "reason": "host_rejected"}
    if h.get("upgrade", "").lower() != "websocket":
        return {"ok": False, "reason": "upgrade_rejected"}
    conn_tokens = {t.strip().lower() for t in h.get("connection", "").split(",")}
    if "upgrade" not in conn_tokens:
        return {"ok": False, "reason": "connection_rejected"}
    if h.get("sec-websocket-version") != "13":
        return {"ok": False, "reason": "version_rejected"}
    key = h.get("sec-websocket-key", "")
    try:
        raw = base64.b64decode(key, validate=True)
    except (binascii.Error, ValueError):
        return {"ok": False, "reason": "key_rejected"}
    if len(raw) != 16 or base64.b64encode(raw).decode() != key:
        return {"ok": False, "reason": "key_rejected"}
    # 子协议白名单: 客户端提的必须全在名单内, 只选名单内第一个
    offered = [t.strip() for t in h.get("sec-websocket-protocol", "").split(",") if t.strip()]
    allowed_proto = config.get("allowed_subprotocols") or []
    if any(p not in allowed_proto for p in offered):
        return {"ok": False, "reason": "subprotocol_rejected"}
    if config.get("require_subprotocol") and not offered:
        return {"ok": False, "reason": "subprotocol_required"}
    # 扩展默认全拒(permessage-deflate 压缩炸弹面), 明开且白名单才放
    ext = [t.strip().split(";")[0].strip() for t in h.get("sec-websocket-extensions", "").split(",") if t.strip()]
    allowed_ext = config.get("allowed_extensions") or []
    if any(e not in allowed_ext for e in ext):
        return {"ok": False, "reason": "extension_rejected"}
    # 鉴权在升级前: 一次性票据头兑换, 无票据/重放/过期全拒(默认必鉴权)
    user_id = None
    if config.get("auth_required", True):
        if ticket_store is None:
            return {"ok": False, "reason": "auth_unavailable_fail_closed"}
        user_id = ticket_store.redeem(h.get("x-ws-ticket", ""), now)
        if not user_id:
            return {"ok": False, "reason": "auth_rejected"}
    return {"ok": True, "user_id": user_id,
            "subprotocol": offered[0] if offered else None,
            "sellable": 0, "charging": False}


def parse_frame(data, config, from_client=True):
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(data, (bytes, bytearray)) or len(data) < 2:
        return {"ok": False, "reason": "frame_too_short"}
    b0, b1 = data[0], data[1]
    fin, rsv, opcode = bool(b0 & 0x80), b0 & 0x70, b0 & 0x0F
    masked, length = bool(b1 & 0x80), b1 & 0x7F
    if rsv:
        return {"ok": False, "reason": "rsv_rejected"}
    if opcode not in OPCODES:
        return {"ok": False, "reason": "opcode_rejected"}
    # RFC6455: 客户端帧必须掩码, 服务端帧必须不掩码, 反了即协议攻击
    if from_client and not masked:
        return {"ok": False, "reason": "unmasked_client_frame"}
    if not from_client and masked:
        return {"ok": False, "reason": "masked_server_frame"}
    pos = 2
    if length == 126:
        if len(data) < pos + 2:
            return {"ok": False, "reason": "truncated"}
        length = int.from_bytes(data[pos:pos + 2], "big"); pos += 2
        if length < 126:
            return {"ok": False, "reason": "non_minimal_length"}
    elif length == 127:
        if len(data) < pos + 8:
            return {"ok": False, "reason": "truncated"}
        length = int.from_bytes(data[pos:pos + 8], "big"); pos += 8
        if length >> 63 or length <= 0xFFFF:
            return {"ok": False, "reason": "bad_64bit_length"}
    if opcode in CONTROL and (not fin or length > 125):
        return {"ok": False, "reason": "bad_control_frame"}
    if length > config.get("max_frame_bytes", 65536):
        return {"ok": False, "reason": "frame_too_large"}
    mask_key = b""
    if masked:
        if len(data) < pos + 4:
            return {"ok": False, "reason": "truncated"}
        mask_key = bytes(data[pos:pos + 4]); pos += 4
    if len(data) < pos + length:
        return {"ok": False, "reason": "truncated"}
    payload = bytes(data[pos:pos + length])
    if masked:
        payload = bytes(c ^ mask_key[i % 4] for i, c in enumerate(payload))
    if opcode == 8:  # close: 1 字节残码拒, 码值白名单, 原因须 UTF-8
        if length == 1:
            return {"ok": False, "reason": "bad_close_payload"}
        if length >= 2:
            code = int.from_bytes(payload[:2], "big")
            if code not in CLOSE_OK and not (3000 <= code <= 4999):
                return {"ok": False, "reason": "bad_close_code"}
            try:
                payload[2:].decode("utf-8")
            except UnicodeDecodeError:
                return {"ok": False, "reason": "bad_close_reason"}
    return {"ok": True, "fin": fin, "opcode": opcode, "payload": payload,
            "consumed": pos + length, "remaining": bytes(data[pos + length:])}


class Reassembler:
    """分片重组: 总量封顶防分片炸弹, 孤续帧/分片中插新数据帧拒, 控制帧可插队。"""

    def __init__(self, config):
        self.config = config or {}
        self._opcode = None
        self._buf = bytearray()

    def feed(self, frame):
        if not _on(self.config) or not frame.get("ok"):
            return {"ok": False, "reason": "bad_frame"}
        op, payload, fin = frame["opcode"], frame["payload"], frame["fin"]
        if op in CONTROL:
            return {"ok": True, "control": op, "payload": payload}
        if op == 0:
            if self._opcode is None:
                return {"ok": False, "reason": "orphan_continuation"}
        else:
            if self._opcode is not None:
                return {"ok": False, "reason": "data_during_fragment"}
            if op == 2 and not self.config.get("allow_binary", False):
                return {"ok": False, "reason": "binary_rejected"}
            self._opcode = op
        self._buf += payload
        if len(self._buf) > self.config.get("max_message_bytes", 65536):
            self._opcode, self._buf = None, bytearray()
            return {"ok": False, "reason": "message_too_large"}
        if not fin:
            return {"ok": True, "pending": True}
        opcode, data = self._opcode, bytes(self._buf)
        self._opcode, self._buf = None, bytearray()
        if opcode == 1:
            try:
                return {"ok": True, "opcode": 1, "text": data.decode("utf-8")}
            except UnicodeDecodeError:
                return {"ok": False, "reason": "bad_utf8"}
        return {"ok": True, "opcode": 2, "payload": data}


def validate_message(text, user_id, memberships, config):
    """消息面: type 白名单, 身份只认服务端 user_id, 房间须成员, 大小封顶。"""
    if not _on(config) or not user_id or not isinstance(text, str):
        return {"ok": False, "reason": "bad_message"}
    if len(text.encode()) > config.get("max_message_bytes", 65536):
        return {"ok": False, "reason": "message_too_large"}
    try:
        msg = json.loads(text)
    except ValueError:
        return {"ok": False, "reason": "bad_json"}
    if not isinstance(msg, dict):
        return {"ok": False, "reason": "bad_json"}
    if {k.lower() for k in msg} & PRIVILEGED:
        return {"ok": False, "reason": "privileged_field_rejected"}
    if msg.get("type") not in (config.get("allowed_types") or []):
        return {"ok": False, "reason": "type_rejected"}
    room = msg.get("room")
    if room is not None and room not in (memberships or set()):
        return {"ok": False, "reason": "not_room_member"}
    if config.get("room_required") and room is None:
        return {"ok": False, "reason": "room_required"}
    return {"ok": True, "user_id": user_id, "type": msg["type"], "room": room,
            "sellable": 0, "charging": False}


class RateLimiter:
    """每连接滑动窗限流, 阈值走 config, 时钟注入可测。"""

    def __init__(self, config):
        self.config = config or {}
        self._hits = {}

    def allow(self, key, now):
        if not _on(self.config):
            return False
        window = self.config.get("rate_window_s", 10)
        limit = self.config.get("rate_max_messages", 100)
        hits = [t for t in self._hits.get(key, []) if now - t < window]
        if len(hits) >= limit:
            self._hits[key] = hits
            return False
        hits.append(now)
        self._hits[key] = hits
        return True


class ConnectionRegistry:
    """连接数封顶(每用户/每 IP 走 config), 广播只达已鉴权房间成员连接。"""

    def __init__(self, config):
        self.config = config or {}
        self._conns = {}  # conn_id -> (user_id, ip, rooms)

    def register(self, conn_id, user_id, ip, rooms):
        if not _on(self.config) or not user_id or conn_id in self._conns:
            return False
        if sum(1 for u, _, _ in self._conns.values() if u == user_id) >= \
                self.config.get("max_conns_per_user", 5):
            return False
        if sum(1 for _, i, _ in self._conns.values() if i == ip) >= \
                self.config.get("max_conns_per_ip", 20):
            return False
        self._conns[conn_id] = (user_id, ip, set(rooms or ()))
        return True

    def unregister(self, conn_id):
        self._conns.pop(conn_id, None)

    def broadcast_targets(self, room):
        return sorted(cid for cid, (_, _, rooms) in self._conns.items() if room in rooms)


def _frame(opcode, payload, fin=True, mask=b"\x01\x02\x03\x04", rsv=0):
    b0 = (0x80 if fin else 0) | rsv | opcode
    n = len(payload)
    if n < 126:
        head = bytes([b0, 0x80 | n])
    elif n <= 0xFFFF:
        head = bytes([b0, 0x80 | 126]) + n.to_bytes(2, "big")
    else:
        head = bytes([b0, 0x80 | 127]) + n.to_bytes(8, "big")
    masked = bytes(c ^ mask[i % 4] for i, c in enumerate(payload))
    return head + mask + masked


def _good_headers(ticket):
    return {"Origin": "https://app.example.com", "Host": "ws.example.com",
            "Upgrade": "websocket", "Connection": "keep-alive, Upgrade",
            "Sec-WebSocket-Version": "13",
            "Sec-WebSocket-Key": base64.b64encode(b"0123456789abcdef").decode(),
            "Sec-WebSocket-Protocol": "chat.v1", "X-WS-Ticket": ticket}


def _cfg(**over):
    cfg = {"enabled": True, "allowed_origins": ["https://app.example.com"],
           "allowed_hosts": ["ws.example.com"], "allowed_subprotocols": ["chat.v1"],
           "allowed_types": ["chat", "join"], "room_required": True}
    cfg.update(over)
    return cfg


def evolve():
    cfg = _cfg(max_frame_bytes=1024, max_message_bytes=1024)
    attacks = []
    def hs(mut=None, url="/ws", method="GET"):
        store = TicketStore(cfg)
        h = _good_headers(store.issue("u1", 100))
        if mut:
            mut(h)
        return validate_handshake(method, url, h, cfg, store, now=100)
    attacks += [
        hs(lambda h: h.update(Origin="https://evil.example.com")),          # CSWSH
        hs(lambda h: h.update(Origin="null")),
        hs(lambda h: h.pop("Origin")),
        hs(lambda h: h.update(Origin="https://app.example.com.evil.com")),
        hs(lambda h: h.update(Host="evil.example.com")),
        hs(url="/ws?token=abc"),                                             # 凭证进 URL
        hs(lambda h: h.update(**{"X-WS-Ticket": "forged"})),
        hs(lambda h: h.update(**{"Sec-WebSocket-Version": "12"})),
        hs(lambda h: h.update(**{"Sec-WebSocket-Key": "aGVsbG8="})),
        hs(lambda h: h.update(**{"Sec-WebSocket-Protocol": "admin.v1"})),
        hs(lambda h: h.update(**{"Sec-WebSocket-Extensions": "permessage-deflate"})),
        hs(method="POST"),
        parse_frame(bytes([0x81, 0x02]) + b"hi", cfg),                      # 未掩码
        parse_frame(_frame(1, b"hi", rsv=0x40), cfg),                        # RSV
        parse_frame(_frame(3, b"hi"), cfg),                                  # 坏 opcode
        parse_frame(_frame(9, b"x" * 126), cfg),                             # 控制帧超长
        parse_frame(_frame(9, b"x", fin=False), cfg),                        # 控制帧分片
        parse_frame(_frame(1, b"x" * 2000), cfg),                            # 帧超限
        parse_frame(_frame(8, b"\x03"), cfg),                                # close 残码
        parse_frame(_frame(8, (1006).to_bytes(2, "big")), cfg),              # close 保留码
        validate_message('{"type":"chat","room":"r1","role":"admin"}', "u1", {"r1"}, cfg),
        validate_message('{"type":"chat","room":"secret"}', "u1", {"r1"}, cfg),
        validate_message('{"type":"exec","room":"r1"}', "u1", {"r1"}, cfg),
    ]
    # 分片炸弹: 单帧合规, 重组超限
    reasm = Reassembler(cfg)
    r1 = reasm.feed(parse_frame(_frame(1, b"x" * 600, fin=False), cfg))
    r2 = reasm.feed(parse_frame(_frame(0, b"x" * 600, fin=True), cfg))
    attacks.append(r2)
    leaked = sum(1 for r in attacks if r.get("ok"))
    return {"sealed": leaked == 0, "leaked": leaked, "attacks": len(attacks)}


def selftest():
    cfg = _cfg()
    cases = []
    def check(name, cond): cases.append((name, bool(cond)))
    store = TicketStore(cfg)
    ticket = store.issue("u1", 100)
    r = validate_handshake("GET", "/ws", _good_headers(ticket), cfg, store, now=100)
    check("handshake_ok", r["ok"] and r["user_id"] == "u1" and r["subprotocol"] == "chat.v1")
    r2 = validate_handshake("GET", "/ws", _good_headers(ticket), cfg, store, now=100)
    check("ticket_replay_reject", not r2["ok"])
    store2 = TicketStore(cfg)
    old = store2.issue("u1", 100)
    check("ticket_expired_reject",
          not validate_handshake("GET", "/ws", _good_headers(old), cfg, store2, now=1000)["ok"])
    check("switch_off", not validate_handshake("GET", "/ws", _good_headers("x"), {}, store)["ok"])
    check("no_allowlist_fail_closed",
          not validate_handshake("GET", "/ws", _good_headers("x"),
                                 {"enabled": True}, store)["ok"])
    f = parse_frame(_frame(1, "你好".encode()), cfg)
    check("frame_ok", f["ok"] and f["payload"].decode() == "你好")
    check("unmasked_reject", not parse_frame(bytes([0x81, 0x02]) + b"hi", cfg)["ok"])
    check("masked_server_reject", not parse_frame(_frame(1, b"hi"), cfg, from_client=False)["ok"])
    check("non_minimal_reject",
          not parse_frame(bytes([0x81, 0xFE, 0, 2]) + b"\x01\x02\x03\x04" + b"hi", cfg)["ok"])
    check("frame_cap_config",
          not parse_frame(_frame(1, b"x" * 10), _cfg(max_frame_bytes=4))["ok"])
    reasm = Reassembler(cfg)
    check("fragment_pending", reasm.feed(parse_frame(_frame(1, b"hel", fin=False), cfg)).get("pending"))
    check("fragment_ping_interleave",
          reasm.feed(parse_frame(_frame(9, b"p"), cfg)).get("control") == 9)
    done = reasm.feed(parse_frame(_frame(0, b"lo"), cfg))
    check("fragment_reassembled", done.get("text") == "hello")
    check("orphan_continuation",
          not Reassembler(cfg).feed(parse_frame(_frame(0, b"x"), cfg))["ok"])
    check("binary_default_reject",
          not Reassembler(cfg).feed(parse_frame(_frame(2, b"\x00"), cfg))["ok"])
    bad = Reassembler(cfg)
    check("bad_utf8_reject",
          not bad.feed(parse_frame(_frame(1, b"\xff\xfe"), cfg))["ok"])
    check("message_ok",
          validate_message('{"type":"chat","room":"r1","text":"hi"}', "u1", {"r1"}, cfg)["ok"])
    check("message_privileged_reject",
          not validate_message('{"type":"chat","room":"r1","user_id":"root"}', "u1", {"r1"}, cfg)["ok"])
    check("message_room_reject",
          not validate_message('{"type":"chat","room":"r2"}', "u1", {"r1"}, cfg)["ok"])
    rl = RateLimiter(_cfg(rate_max_messages=2, rate_window_s=10))
    check("rate_limit", rl.allow("c1", 0) and rl.allow("c1", 1) and not rl.allow("c1", 2)
          and rl.allow("c1", 11))
    reg = ConnectionRegistry(_cfg(max_conns_per_user=1))
    check("conn_cap", reg.register("c1", "u1", "1.1.1.1", {"r1"})
          and not reg.register("c2", "u1", "1.1.1.1", {"r1"}))
    reg.register("c3", "u2", "2.2.2.2", {"r2"})
    check("broadcast_members_only", reg.broadcast_targets("r1") == ["c1"])
    ev = evolve()
    check("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    passed = sum(1 for _, ok in cases if ok)
    for n, ok in cases:
        print(("PASS " if ok else "FAIL ") + n)
    print(f"{passed}/{len(cases)} evolve={ev['attacks']} leaked={ev['leaked']}")
    return 0 if passed == len(cases) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
