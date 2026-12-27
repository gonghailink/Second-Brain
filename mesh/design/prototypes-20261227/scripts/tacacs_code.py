#!/usr/bin/env python3
"""TACACS+ 堵死真代码（本地准备，未入本体/未部署，sellable=0 charging=false）。

背景：TACACS+（RFC 8907）本体只有 MD5 填充 XOR 混淆、无完整性校验，
长度明文、口令仅混淆、序号/会话可操纵，裸 TCP/49 上跑等于半明文。
堵面：
- 传输：裸 TCP 默认拒，只认 TLS 封装标记（config 明开例外也须源白名单）；
  源服务器 IP 精确白名单。共享密钥长度下限走 config，只以 bytes 入参、
  不落盘不回显。
- 头部：12B 严格走界，major=0xc、minor 白名单（可抬下限防降级）、
  type 只认 authen/author/acct、length 与实际字节严格相等且封顶、
  flags 未加密位(0x01)一律拒、single-connect(0x04)默认拒（多路复用劫持面）、
  未知 flag 位拒。
- 会话状态机：session_id 活跃期唯一、完结后进重放缓存不许复用；
  seq_no 客户端奇数起、服务端偶数、逐包严格 +1（跳号/回退/同号重放全拒）；
  同会话 type 不许中途变（authen 会话变 author 提权面堵死）；会话 TTL 过期拒。
- 混淆体：MD5(session_id+secret+version+seq_no) 填充链解混淆后逐字段走界，
  各 *_len 之和与 body 长严格相等、尾随字节拒、字符串须可打印 ASCII。
- 认证：ASCII 明文口令型默认拒（只混淆不加密）、priv_lvl 请求超 config
  上限拒（enable 提权不靠请求自称）、REPLY PASS 必须对应活跃 authen 会话
  且序号对版，无会话 PASS/重放 PASS 全拒。
- 授权：arg 须 name=value/name*value 形、name 白名单、重复 arg 拒；
  priv-lvl 参数超上限拒、cmd 参数须在 config 命令白名单且无 shell 元字符；
  RESPONSE PASS_REPL 替换出更高 priv-lvl 拒。
- 记账：start/stop/watchdog 标志互斥、stop 须对应同 task_id 的 start、
  elapsed_time 单调不回退，无 start 的 stop（伪造记账）拒。
- evolve(): 变异攻击全堵 sealed、合法样本不误杀。
阈值/名单全走 config 注入不写死；开关非严格 True fail-closed。
"""
import hashlib, ipaddress, re, struct

TYPES = {1: "authen", 2: "author", 3: "acct"}
FLAG_UNENCRYPTED, FLAG_SINGLE_CONNECT = 0x01, 0x04
KNOWN_FLAGS = FLAG_UNENCRYPTED | FLAG_SINGLE_CONNECT
AUTHEN_TYPES = {1: "ASCII", 2: "PAP", 3: "CHAP", 4: "ARAP", 5: "MSCHAP", 6: "MSCHAPV2"}
REPLY_STATUS = {1: "PASS", 2: "FAIL", 3: "GETDATA", 4: "GETUSER",
                5: "GETPASS", 6: "RESTART", 7: "ERROR"}
AUTHOR_STATUS = {1: "PASS_ADD", 2: "PASS_REPL", 3: "FAIL", 0x10: "ERROR"}
DEFAULT_ARGS = {"service", "cmd", "cmd-arg", "priv-lvl", "task_id",
                "elapsed_time", "start_time", "stop_time", "timezone",
                "bytes_in", "bytes_out", "paks_in", "paks_out", "reason"}
SHELL_META = re.compile(r"[;|&$`\\<>\n\r\x00*?~#(){}[\]!'\"]")
PRINTABLE = re.compile(r"^[\x20-\x7e]*$")


def _cfg(config):
    c = dict(enabled=False, server_allowlist=(), transports=("tls",),
             min_secret_len=16, max_body=65536, min_minor=0,
             allow_single_connect=False, allow_ascii=False,
             max_priv_lvl=1, arg_allowlist=None, cmd_allowlist=(),
             session_ttl_s=120, max_args=64)
    if isinstance(config, dict):
        c.update(config)
    return c


def parse_header(raw):
    """严格解析 12B 头：返回 dict 或 None（坏包 fail-closed）。"""
    if not isinstance(raw, (bytes, bytearray)) or len(raw) < 12:
        return None
    major, minor = raw[0] >> 4, raw[0] & 0x0F
    ptype, seq, flags = raw[1], raw[2], raw[3]
    session_id, length = struct.unpack(">II", raw[4:12])
    if length != len(raw) - 12:
        return None
    return {"major": major, "minor": minor, "type": ptype, "seq": seq,
            "flags": flags, "session_id": session_id, "length": length,
            "body": bytes(raw[12:])}


def _pad(secret, session_id, version, seq, n):
    out, prev = b"", b""
    while len(out) < n:
        prev = hashlib.md5(struct.pack(">I", session_id) + secret +
                           bytes([version, seq]) + prev).digest()
        out += prev
    return out[:n]


def deobfuscate(body, secret, session_id, version, seq):
    pad = _pad(secret, session_id, version, seq, len(body))
    return bytes(b ^ p for b, p in zip(body, pad))


def _fields(body, lens, off):
    """按 lens 切字段，严格走界+可打印；返回 list[str] 或 None。"""
    out = []
    for ln in lens:
        if off + ln > len(body):
            return None
        try:
            s = body[off:off + ln].decode("ascii")
        except UnicodeDecodeError:
            return None
        if not PRINTABLE.match(s):
            return None
        out.append(s)
        off += ln
    if off != len(body):
        return None
    return out


class TacacsGuard:
    def __init__(self, config=None):
        self.c = _cfg(config)
        self.sessions = {}      # session_id -> state
        self.done_sessions = set()
        self.acct_open = {}     # task_id -> elapsed_time

    # ---------- 基础闸 ----------
    def _base(self, raw, server_ip, transport, secret, direction):
        c = self.c
        if c["enabled"] is not True:
            return None, "disabled"
        if transport not in c["transports"]:
            return None, "transport_not_tls"
        try:
            ip = str(ipaddress.ip_address(server_ip))
        except Exception:
            return None, "bad_server_ip"
        if ip not in [str(ipaddress.ip_address(x)) for x in c["server_allowlist"]]:
            return None, "server_not_allowlisted"
        if not isinstance(secret, (bytes, bytearray)) or len(secret) < c["min_secret_len"]:
            return None, "weak_secret"
        h = parse_header(raw)
        if h is None:
            return None, "bad_header"
        if h["major"] != 0xC or h["minor"] not in (0, 1) or h["minor"] < c["min_minor"]:
            return None, "bad_version"
        if h["type"] not in TYPES:
            return None, "bad_type"
        if h["length"] > c["max_body"]:
            return None, "body_too_large"
        if h["flags"] & ~KNOWN_FLAGS:
            return None, "unknown_flags"
        if h["flags"] & FLAG_UNENCRYPTED:
            return None, "unencrypted_flag"
        if h["flags"] & FLAG_SINGLE_CONNECT and not c["allow_single_connect"]:
            return None, "single_connect_refused"
        if h["seq"] == 0:
            return None, "seq_zero"
        if direction == "client" and h["seq"] % 2 == 0:
            return None, "client_seq_must_be_odd"
        if direction == "server" and h["seq"] % 2 == 1:
            return None, "server_seq_must_be_even"
        if h["session_id"] == 0:
            return None, "session_id_zero"
        version = (h["major"] << 4) | h["minor"]
        h["plain"] = deobfuscate(h["body"], bytes(secret), h["session_id"],
                                 version, h["seq"])
        return h, None

    def _session_gate(self, h, now, expect_new):
        sid = h["session_id"]
        if sid in self.done_sessions:
            return "session_replay"
        st = self.sessions.get(sid)
        if expect_new:
            if st is not None:
                return "session_id_reuse_active"
            self.sessions[sid] = {"type": h["type"], "seq": h["seq"],
                                  "born": now, "authed": False}
            return None
        if st is None:
            return "no_active_session"
        if now - st["born"] > self.c["session_ttl_s"]:
            return "session_expired"
        if st["type"] != h["type"]:
            return "session_type_switch"
        if h["seq"] != st["seq"] + 1:
            return "seq_not_next"
        st["seq"] = h["seq"]
        return None

    def _close(self, sid):
        self.sessions.pop(sid, None)
        self.done_sessions.add(sid)

    # ---------- 参数闸（author/acct 共用） ----------
    def _args_ok(self, args):
        c = self.c
        allow = set(c["arg_allowlist"]) if c["arg_allowlist"] is not None else DEFAULT_ARGS
        seen = set()
        for a in args:
            m = re.match(r"^([a-zA-Z][a-zA-Z0-9_-]*)([=*])(.*)$", a)
            if not m:
                return "bad_arg_shape"
            name, _sep, val = m.groups()
            if name not in allow:
                return "arg_not_allowlisted"
            if name in seen:
                return "duplicate_arg"
            seen.add(name)
            if name == "priv-lvl":
                if not val.isdigit() or int(val) > c["max_priv_lvl"]:
                    return "priv_lvl_escalation"
            if name == "cmd":
                if SHELL_META.search(val):
                    return "cmd_shell_meta"
                if val not in c["cmd_allowlist"]:
                    return "cmd_not_allowlisted"
            if name == "cmd-arg" and SHELL_META.search(val):
                return "cmd_arg_shell_meta"
        return None

    def _parse_arg_block(self, body, head_len, lens3, arg_cnt):
        """head 后: user/port/rem 三字段 + arg_cnt 个 arg（lens 在 head 尾）。"""
        if arg_cnt > self.c["max_args"]:
            return None
        arg_lens = list(body[head_len:head_len + arg_cnt])
        if len(arg_lens) != arg_cnt:
            return None
        fields = _fields(body, list(lens3) + arg_lens, head_len + arg_cnt)
        if fields is None:
            return None
        return fields[:3], fields[3:]

    # ---------- 认证 ----------
    def authen_start(self, raw, server_ip, transport, secret, now=0):
        h, err = self._base(raw, server_ip, transport, secret, "client")
        if err:
            return False, err
        if h["type"] != 1 or h["seq"] != 1:
            return False, "authen_start_must_be_seq1"
        b = h["plain"]
        if len(b) < 8:
            return False, "short_authen_start"
        action, priv, atype, _svc = b[0], b[1], b[2], b[3]
        lens = list(b[4:8])
        fields = _fields(b, lens, 8)
        if fields is None:
            return False, "authen_start_fields"
        if action not in (1, 2, 3, 4):  # LOGIN/CHPASS/SENDAUTH/SENDAUTH*
            return False, "bad_action"
        if atype not in AUTHEN_TYPES:
            return False, "bad_authen_type"
        if atype == 1 and not self.c["allow_ascii"]:
            return False, "ascii_cleartext_refused"
        if priv > self.c["max_priv_lvl"]:
            return False, "priv_lvl_escalation"
        if not fields[0]:
            return False, "empty_user"
        err = self._session_gate(h, now, expect_new=True)
        if err:
            return False, err
        return True, {"user": fields[0], "priv_lvl": priv,
                      "authen_type": AUTHEN_TYPES[atype]}

    def authen_reply(self, raw, server_ip, transport, secret, now=0):
        h, err = self._base(raw, server_ip, transport, secret, "server")
        if err:
            return False, err
        if h["type"] != 1:
            return False, "not_authen"
        b = h["plain"]
        if len(b) < 6:
            return False, "short_authen_reply"
        status, _flags = b[0], b[1]
        msg_len, data_len = struct.unpack(">HH", b[2:6])
        if status not in REPLY_STATUS:
            return False, "bad_reply_status"
        if _fields(b, [msg_len, data_len], 6) is None:
            return False, "authen_reply_fields"
        err = self._session_gate(h, now, expect_new=False)
        if err:
            return False, err
        if status in (1, 2, 6, 7):  # PASS/FAIL/RESTART/ERROR 终结会话
            self._close(h["session_id"])
        return True, {"status": REPLY_STATUS[status]}

    # ---------- 授权 ----------
    def author_request(self, raw, server_ip, transport, secret, now=0):
        h, err = self._base(raw, server_ip, transport, secret, "client")
        if err:
            return False, err
        if h["type"] != 2 or h["seq"] != 1:
            return False, "author_must_be_seq1"
        b = h["plain"]
        if len(b) < 8:
            return False, "short_author_request"
        _method, priv, atype, _svc = b[0], b[1], b[2], b[3]
        lens3, arg_cnt = list(b[4:7]), b[7]
        parsed = self._parse_arg_block(b, 8, lens3, arg_cnt)
        if parsed is None:
            return False, "author_fields"
        fields, args = parsed
        if atype not in AUTHEN_TYPES and atype != 0:
            return False, "bad_authen_type"
        if priv > self.c["max_priv_lvl"]:
            return False, "priv_lvl_escalation"
        if not fields[0]:
            return False, "empty_user"
        err = self._args_ok(args)
        if err:
            return False, err
        err = self._session_gate(h, now, expect_new=True)
        if err:
            return False, err
        return True, {"user": fields[0], "args": args}

    def author_response(self, raw, server_ip, transport, secret, now=0):
        h, err = self._base(raw, server_ip, transport, secret, "server")
        if err:
            return False, err
        if h["type"] != 2:
            return False, "not_author"
        b = h["plain"]
        if len(b) < 6:
            return False, "short_author_response"
        status, arg_cnt = b[0], b[1]
        msg_len, data_len = struct.unpack(">HH", b[2:6])
        if status not in AUTHOR_STATUS:
            return False, "bad_author_status"
        if arg_cnt > self.c["max_args"]:
            return False, "too_many_args"
        arg_lens = list(b[6:6 + arg_cnt])
        if len(arg_lens) != arg_cnt:
            return False, "author_response_fields"
        fields = _fields(b, [msg_len, data_len] + arg_lens, 6 + arg_cnt)
        if fields is None:
            return False, "author_response_fields"
        err = self._args_ok(fields[2:])
        if err:
            return False, err
        err = self._session_gate(h, now, expect_new=False)
        if err:
            return False, err
        self._close(h["session_id"])
        return True, {"status": AUTHOR_STATUS[status], "args": fields[2:]}

    # ---------- 记账 ----------
    def acct_request(self, raw, server_ip, transport, secret, now=0):
        h, err = self._base(raw, server_ip, transport, secret, "client")
        if err:
            return False, err
        if h["type"] != 3 or h["seq"] != 1:
            return False, "acct_must_be_seq1"
        b = h["plain"]
        if len(b) < 9:
            return False, "short_acct_request"
        flags, _method, priv, atype, _svc = b[0], b[1], b[2], b[3], b[4]
        lens3, arg_cnt = list(b[5:8]), b[8]
        parsed = self._parse_arg_block(b, 9, lens3, arg_cnt)
        if parsed is None:
            return False, "acct_fields"
        fields, args = parsed
        kinds = [bool(flags & 0x02), bool(flags & 0x04), bool(flags & 0x08)]
        if flags & ~0x0E or sum(kinds) != 1:
            return False, "bad_acct_flags"
        if priv > self.c["max_priv_lvl"]:
            return False, "priv_lvl_escalation"
        err = self._args_ok(args)
        if err:
            return False, err
        kv = dict(a.split("=", 1) if "=" in a else a.split("*", 1) for a in args)
        task = kv.get("task_id")
        if not task:
            return False, "acct_no_task_id"
        elapsed = kv.get("elapsed_time", "0")
        if not elapsed.isdigit():
            return False, "bad_elapsed_time"
        elapsed = int(elapsed)
        if kinds[0]:  # start
            if task in self.acct_open:
                return False, "acct_start_duplicate"
            self.acct_open[task] = elapsed
        else:         # stop / watchdog 须有对应 start 且时间单调
            if task not in self.acct_open:
                return False, "acct_stop_without_start"
            if elapsed < self.acct_open[task]:
                return False, "elapsed_time_regress"
            if kinds[1]:
                del self.acct_open[task]
            else:
                self.acct_open[task] = elapsed
        err = self._session_gate(h, now, expect_new=True)
        if err:
            return False, err
        self._close(h["session_id"])  # 记账单包会话，完结防重放
        return True, {"user": fields[0], "task_id": task,
                      "kind": ("start", "stop", "watchdog")[kinds.index(True)]}


# ---------- 构建（自测/合法样本用） ----------
def build(ptype, seq, session_id, plain, secret, minor=1, flags=0):
    version = 0xC0 | minor
    body = deobfuscate(plain, secret, session_id, version, seq)
    return struct.pack(">BBBBII", version, ptype, seq, flags,
                       session_id, len(body)) + body


def authen_start_plain(user="alice", priv=1, atype=2, port="tty0",
                       rem="10.0.0.9", data=""):
    f = [user, port, rem, data]
    return bytes([1, priv, atype, 1]) + bytes(len(x) for x in f) + \
        b"".join(x.encode() for x in f)


def authen_reply_plain(status=1, msg="ok", data=""):
    return bytes([status, 0]) + struct.pack(">HH", len(msg), len(data)) + \
        msg.encode() + data.encode()


def author_request_plain(user="alice", priv=1, args=("service=shell",),
                         port="tty0", rem="10.0.0.9"):
    f = [user, port, rem]
    return bytes([6, priv, 2, 1]) + bytes(len(x) for x in f) + \
        bytes([len(args)]) + bytes(len(a) for a in args) + \
        b"".join(x.encode() for x in f + list(args))


def author_response_plain(status=1, args=(), msg="ok", data=""):
    return bytes([status, len(args)]) + struct.pack(">HH", len(msg), len(data)) + \
        bytes(len(a) for a in args) + msg.encode() + data.encode() + \
        b"".join(a.encode() for a in args)


def acct_plain(kind="start", user="alice", args=("task_id=42", "elapsed_time=0")):
    flag = {"start": 0x02, "stop": 0x04, "watchdog": 0x08}[kind]
    f = [user, "tty0", "10.0.0.9"]
    return bytes([flag, 6, 1, 2, 1]) + bytes(len(x) for x in f) + \
        bytes([len(args)]) + bytes(len(a) for a in args) + \
        b"".join(x.encode() for x in f + list(args))


SECRET = b"0123456789abcdef0123456789abcdef"
CFG = dict(enabled=True, server_allowlist=("192.0.2.10",),
           cmd_allowlist=("show", "ping"))


def evolve():
    """变异攻击全堵 sealed；合法样本放行。返回 (sealed, leaked, detail)。"""
    attacks = []

    def fresh(**over):
        cfg = dict(CFG)
        cfg.update(over)
        return TacacsGuard(cfg)

    def atk(name, fn):
        try:
            ok, _ = fn()
        except Exception:
            ok = False
        attacks.append((name, not ok))

    S, IP, T = SECRET, "192.0.2.10", "tls"
    start = lambda sid=1001, **kw: build(1, 1, sid, authen_start_plain(**kw), S)
    atk("裸TCP传输", lambda: fresh().authen_start(start(), IP, "tcp", S))
    atk("源不在白名单", lambda: fresh().authen_start(start(), "192.0.2.99", T, S))
    atk("弱密钥", lambda: fresh().authen_start(start(), IP, T, b"short"))
    atk("未加密标志", lambda: fresh().authen_start(
        build(1, 1, 1002, authen_start_plain(), S, flags=FLAG_UNENCRYPTED), IP, T, S))
    atk("single-connect", lambda: fresh().authen_start(
        build(1, 1, 1003, authen_start_plain(), S, flags=FLAG_SINGLE_CONNECT), IP, T, S))
    atk("未知flag位", lambda: fresh().authen_start(
        build(1, 1, 1004, authen_start_plain(), S, flags=0x02), IP, T, S))
    atk("版本降级", lambda: fresh(min_minor=1).authen_start(
        build(1, 1, 1005, authen_start_plain(), S, minor=0), IP, T, S))
    atk("长度谎报", lambda: fresh().authen_start(start(1006) + b"X", IP, T, S))
    atk("ASCII明文口令型", lambda: fresh().authen_start(start(1007, atype=1), IP, T, S))
    atk("priv15自称", lambda: fresh().authen_start(start(1008, priv=15), IP, T, S))
    atk("空用户", lambda: fresh().authen_start(start(1009, user=""), IP, T, S))
    atk("客户端偶数seq", lambda: fresh().authen_start(
        build(1, 2, 1010, authen_start_plain(), S), IP, T, S))

    def no_session_pass():
        return fresh().authen_reply(build(1, 2, 2001, authen_reply_plain(1), S), IP, T, S)
    atk("无会话PASS", no_session_pass)

    def seq_skip():
        g = fresh()
        g.authen_start(start(2002), IP, T, S)
        return g.authen_reply(build(1, 4, 2002, authen_reply_plain(1), S), IP, T, S)
    atk("序号跳号", seq_skip)

    def replay_session():
        g = fresh()
        g.authen_start(start(2003), IP, T, S)
        g.authen_reply(build(1, 2, 2003, authen_reply_plain(1), S), IP, T, S)
        return g.authen_start(start(2003), IP, T, S)
    atk("会话ID重放", replay_session)

    def type_switch():
        g = fresh()
        g.authen_start(start(2004), IP, T, S)
        return g.author_response(build(2, 2, 2004, author_response_plain(1), S), IP, T, S)
    atk("会话中途变授权", type_switch)

    atk("授权priv-lvl=15", lambda: fresh().author_request(
        build(2, 1, 3001, author_request_plain(args=("service=shell", "priv-lvl=15")), S), IP, T, S))
    atk("授权cmd不在白名单", lambda: fresh().author_request(
        build(2, 1, 3002, author_request_plain(args=("cmd=reload",)), S), IP, T, S))
    atk("授权cmd元字符", lambda: fresh().author_request(
        build(2, 1, 3003, author_request_plain(args=("cmd=show;reload",)), S), IP, T, S))
    atk("授权未知arg", lambda: fresh().author_request(
        build(2, 1, 3004, author_request_plain(args=("evil=1",)), S), IP, T, S))
    atk("授权重复arg", lambda: fresh().author_request(
        build(2, 1, 3005, author_request_plain(args=("service=shell", "service=exec")), S), IP, T, S))

    def pass_repl_escalate():
        g = fresh()
        g.author_request(build(2, 1, 3006, author_request_plain(), S), IP, T, S)
        return g.author_response(build(2, 2, 3006,
            author_response_plain(2, args=("priv-lvl=15",)), S), IP, T, S)
    atk("PASS_REPL替换提权", pass_repl_escalate)

    atk("记账无start的stop", lambda: fresh().acct_request(
        build(3, 1, 4001, acct_plain("stop", args=("task_id=9", "elapsed_time=5")), S), IP, T, S))

    def elapsed_regress():
        g = fresh()
        g.acct_request(build(3, 1, 4002, acct_plain("start",
            args=("task_id=7", "elapsed_time=100")), S), IP, T, S)
        return g.acct_request(build(3, 1, 4003, acct_plain("stop",
            args=("task_id=7", "elapsed_time=50")), S), IP, T, S)
    atk("记账时间回退", elapsed_regress)

    leaked = [n for n, blocked in attacks if not blocked]
    return (not leaked), len(leaked), attacks


def selftest():
    checks = []

    def check(cond):
        checks.append(bool(cond))

    S, IP, T = SECRET, "192.0.2.10", "tls"
    g = TacacsGuard(CFG)
    ok, info = g.authen_start(build(1, 1, 5001, authen_start_plain(), S), IP, T, S, now=0)
    check(ok and info["user"] == "alice")
    ok, info = g.authen_reply(build(1, 2, 5001, authen_reply_plain(1), S), IP, T, S, now=1)
    check(ok and info["status"] == "PASS")
    ok, _ = g.author_request(build(2, 1, 5002, author_request_plain(
        args=("service=shell", "cmd=show", "priv-lvl=1")), S), IP, T, S, now=2)
    check(ok)
    ok, info = g.author_response(build(2, 2, 5002, author_response_plain(1), S), IP, T, S, now=3)
    check(ok and info["status"] == "PASS_ADD")
    ok, _ = g.acct_request(build(3, 1, 5003, acct_plain("start"), S), IP, T, S, now=4)
    check(ok)
    ok, _ = g.acct_request(build(3, 1, 5004, acct_plain("stop",
        args=("task_id=42", "elapsed_time=60")), S), IP, T, S, now=5)
    check(ok)
    # 开关非严格 True / config 改上限生效
    check(not TacacsGuard(dict(CFG, enabled=1)).authen_start(
        build(1, 1, 5005, authen_start_plain(), S), IP, T, S)[0])
    check(TacacsGuard(dict(CFG, max_priv_lvl=15)).authen_start(
        build(1, 1, 5006, authen_start_plain(priv=15), S), IP, T, S)[0])
    check(TacacsGuard(dict(CFG, allow_ascii=True)).authen_start(
        build(1, 1, 5007, authen_start_plain(atype=1), S), IP, T, S)[0])
    # 混淆往返 + 头解析
    plain = authen_start_plain()
    check(deobfuscate(deobfuscate(plain, S, 9, 0xC1, 1), S, 9, 0xC1, 1) == plain)
    check(parse_header(build(1, 1, 5008, plain, S))["session_id"] == 5008)
    check(parse_header(b"\xc1\x01") is None)
    sealed, leaked, attacks = evolve()
    check(sealed and leaked == 0)
    check(len(attacks) >= 20)
    passed = sum(checks)
    print(f"tacacs_code selftest {passed}/{len(checks)} "
          f"evolve_attacks={len(attacks)} leaked={leaked} sealed={sealed} "
          f"sellable=0 charging=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
