#!/usr/bin/env python3
"""gRPC堵死: 反射/越权方法/metadata注入/帧炸弹/解压炸弹/deadline/流式洪泛/明文全堵。
本地准备, 未部署, sellable=0 charging=false 真数未翻。

面: 开关默认关 fail-closed; 方法路径精确白名单(反射/admin默认拒, 编码/穿越/大小写
变体拒); 身份只认服务端 actor, metadata 自称身份/权限一律不信且剥离, 键格式/数量/
大小封顶走 config, -bin 须合法 base64, 保留键拒; 帧前缀压缩标志/长度封顶/截断/尾随
字节拒, 解压输出与膨胀比封顶; grpc-timeout 格式与上限走 config; 流式消息数/总字节
封顶; 错误详情不漏堆栈/内部路径; 通道须 TLS 且校验证书, 明文拒。
"""
import base64, binascii, gzip, re

METHOD_RE = re.compile(r"^/([A-Za-z][\w.]*)\.([A-Z][A-Za-z0-9]*)/([A-Z][A-Za-z0-9]*)$")
META_KEY_RE = re.compile(r"^[a-z0-9][a-z0-9_.\-]*$")
TIMEOUT_RE = re.compile(r"^([0-9]{1,8})([HMSmun])$")
TIMEOUT_UNIT_S = {"H": 3600, "M": 60, "S": 1, "m": 0.001, "u": 1e-6, "n": 1e-9}
RESERVED_PREFIXES = ("grpc-", ":", "content-type", "te", "user-agent")
PRIVILEGED_META = {"x-user-id", "x-uid", "x-role", "x-admin", "x-tier", "x-owner",
                   "x-sellable", "x-charging", "x-permissions", "x-scope", "x-scopes"}
REFLECTION = ("grpc.reflection.", "grpc.health.", "grpc.channelz.", "grpc.admin.")
LEAK_RE = re.compile(r"(Traceback|File \"|/home/|/usr/|password|secret|token=|SELECT |stack)", re.I)
STATUS_OK = set(range(17))  # 0..16 canonical gRPC status codes


def _on(config):
    return isinstance(config, dict) and config.get("enabled") is True


def _cfg(config, key, default):
    v = (config or {}).get(key, default)
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0 else default


def validate_method(path, config, actor=None):
    """精确白名单 + 每方法 scope; actor 来自服务端会话, 不信 metadata。"""
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(path, str) or "%" in path or "\\" in path or "//" in path \
            or "?" in path or "#" in path or path != path.strip():
        return {"ok": False, "reason": "bad_method_path"}
    m = METHOD_RE.match(path)
    if not m:
        return {"ok": False, "reason": "bad_method_path"}
    full = f"{m.group(1)}.{m.group(2)}"
    if full.startswith(REFLECTION) and not config.get("allow_reflection"):
        return {"ok": False, "reason": "reflection_denied"}
    methods = config.get("methods")
    if not isinstance(methods, dict) or path not in methods:
        return {"ok": False, "reason": "method_not_whitelisted"}
    spec = methods[path] or {}
    required = spec.get("scope")
    if required:
        scopes = (actor or {}).get("scopes") or []
        if not actor or required not in scopes:
            return {"ok": False, "reason": "scope_denied"}
    elif not spec.get("public") and not actor:
        return {"ok": False, "reason": "auth_required"}
    return {"ok": True, "service": full, "method": m.group(3)}


def sanitize_metadata(metadata, config):
    """返回可信 metadata: 特权自称剥离, 保留键/坏键/超限整单拒。"""
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(metadata, dict):
        return {"ok": False, "reason": "bad_metadata"}
    max_keys = int(_cfg(config, "max_metadata_keys", 32))
    max_bytes = int(_cfg(config, "max_metadata_bytes", 8192))
    if len(metadata) > max_keys:
        return {"ok": False, "reason": "metadata_too_many"}
    out, total = {}, 0
    for k, v in metadata.items():
        if not isinstance(k, str) or k != k.lower() or not META_KEY_RE.match(k):
            return {"ok": False, "reason": "bad_metadata_key"}
        if k.startswith(RESERVED_PREFIXES):
            return {"ok": False, "reason": "reserved_metadata_key"}
        if k in PRIVILEGED_META:
            continue  # 身份/权限只认服务端, 客户端自称直接剥离不报错不采信
        if not isinstance(v, str) or any(ord(c) < 0x20 or ord(c) == 0x7F for c in v):
            return {"ok": False, "reason": "bad_metadata_value"}
        if k.endswith("-bin"):
            try:
                raw = base64.b64decode(v, validate=True)
            except (binascii.Error, ValueError):
                return {"ok": False, "reason": "bad_binary_metadata"}
            if base64.b64encode(raw).decode() != v:
                return {"ok": False, "reason": "bad_binary_metadata"}
        total += len(k) + len(v.encode())
        if total > max_bytes:
            return {"ok": False, "reason": "metadata_too_large"}
        out[k] = v
    return {"ok": True, "metadata": out}


def validate_frame(data, config, encoding="identity"):
    """单帧: 1B 压缩标志 + 4B 大端长度 + payload; 截断/尾随/超限/解压炸弹拒。"""
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(data, (bytes, bytearray)) or len(data) < 5:
        return {"ok": False, "reason": "bad_frame"}
    flag = data[0]
    if flag not in (0, 1):
        return {"ok": False, "reason": "bad_compressed_flag"}
    declared = int.from_bytes(data[1:5], "big")
    max_msg = int(_cfg(config, "max_message_bytes", 4 * 1024 * 1024))
    if declared > max_msg:
        return {"ok": False, "reason": "message_too_large"}
    payload = bytes(data[5:])
    if len(payload) != declared:
        return {"ok": False, "reason": "frame_length_mismatch"}
    allowed = config.get("allowed_encodings") or ["identity"]
    if encoding not in allowed:
        return {"ok": False, "reason": "encoding_not_allowed"}
    if flag == 0:
        if encoding != "identity":
            return {"ok": False, "reason": "encoding_flag_mismatch"}
        return {"ok": True, "payload": payload}
    if encoding != "gzip":
        return {"ok": False, "reason": "encoding_flag_mismatch"}
    max_out = int(_cfg(config, "max_decompressed_bytes", max_msg))
    max_ratio = _cfg(config, "max_compression_ratio", 100)
    try:
        out = gzip.decompress(payload)
    except Exception:
        return {"ok": False, "reason": "bad_gzip"}
    if len(out) > max_out or (payload and len(out) / max(1, len(payload)) > max_ratio):
        return {"ok": False, "reason": "decompression_bomb"}
    return {"ok": True, "payload": out}


def parse_timeout(value, config):
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if value is None:
        if config.get("require_deadline"):
            return {"ok": False, "reason": "deadline_required"}
        return {"ok": True, "seconds": None}
    m = TIMEOUT_RE.match(value) if isinstance(value, str) else None
    if not m:
        return {"ok": False, "reason": "bad_timeout"}
    seconds = int(m.group(1)) * TIMEOUT_UNIT_S[m.group(2)]
    if seconds <= 0 or seconds > _cfg(config, "max_deadline_s", 60):
        return {"ok": False, "reason": "deadline_out_of_range"}
    return {"ok": True, "seconds": seconds}


class StreamGuard:
    """流式封顶: 消息数/总字节走 config, 超限即断, 半关后拒新消息。"""

    def __init__(self, config):
        self.config = config or {}
        self.count = 0
        self.bytes = 0
        self.half_closed = False

    def accept(self, size):
        if not _on(self.config):
            return {"ok": False, "reason": "switch_off_fail_closed"}
        if self.half_closed or not isinstance(size, int) or size < 0:
            return {"ok": False, "reason": "stream_closed_or_bad"}
        if self.count + 1 > int(_cfg(self.config, "max_stream_messages", 1000)) \
                or self.bytes + size > int(_cfg(self.config, "max_stream_bytes", 16 * 1024 * 1024)):
            return {"ok": False, "reason": "stream_limit"}
        self.count += 1
        self.bytes += size
        return {"ok": True, "count": self.count, "bytes": self.bytes}

    def half_close(self):
        self.half_closed = True
        return {"ok": True}


def validate_channel(target, config):
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(target, dict):
        return {"ok": False, "reason": "bad_channel"}
    if target.get("tls") is not True or target.get("verify_cert") is not True:
        return {"ok": False, "reason": "tls_required"}
    if target.get("insecure_skip_verify"):
        return {"ok": False, "reason": "tls_verify_disabled"}
    return {"ok": True}


def sanitize_error(status, detail, config):
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if status not in STATUS_OK:
        return {"ok": False, "reason": "bad_status"}
    text = detail if isinstance(detail, str) else ""
    if LEAK_RE.search(text) or len(text) > int(_cfg(config, "max_error_detail", 200)):
        text = "internal error" if status == 13 else "request failed"
    return {"ok": True, "status": status, "detail": text}


def evolve(config=None):
    cfg = {"enabled": True, "methods": {"/pkg.Svc/Get": {"scope": "read"},
                                        "/pkg.Svc/Pub": {"public": True}},
           "max_message_bytes": 1024, "max_decompressed_bytes": 4096,
           "allowed_encodings": ["identity", "gzip"], "require_deadline": True}
    actor = {"id": "u1", "scopes": ["read"]}
    attacks = [
        validate_method("/grpc.reflection.v1.ServerReflection/ServerReflectionInfo", cfg, actor),
        validate_method("/pkg.Svc/Delete", cfg, actor),
        validate_method("/pkg.Svc/Get", cfg, {"id": "u2", "scopes": []}),
        validate_method("/pkg.Svc%2fGet", cfg, actor),
        validate_method("//pkg.Svc/Get", cfg, actor),
        validate_method("/pkg.Svc/get", cfg, actor),
        validate_method("/pkg.Svc/Get", cfg, None),
        sanitize_metadata({"grpc-timeout": "1H"}, cfg),
        sanitize_metadata({"X-Role": "admin"}, cfg),
        sanitize_metadata({"x-bin": "!!!not-b64"}, cfg),
        sanitize_metadata({"a": "x\r\ninjected: 1"}, cfg),
        validate_frame(b"\x02\x00\x00\x00\x00", cfg),
        validate_frame(b"\x00\x00\x00\x10\x00short", cfg),
        validate_frame(b"\x00\x00\x00\x00\x01ab", cfg),
        parse_timeout("99999999H", cfg),
        parse_timeout("0S", cfg),
        parse_timeout(None, cfg),
        validate_channel({"tls": False, "verify_cert": False}, cfg),
        validate_channel({"tls": True, "verify_cert": True, "insecure_skip_verify": True}, cfg),
    ]
    bomb = gzip.compress(b"A" * 100000)
    attacks.append(validate_frame(b"\x01" + len(bomb).to_bytes(4, "big") + bomb, cfg, "gzip"))
    leaked = [a for a in attacks if a.get("ok")]
    meta = sanitize_metadata({"x-role": "admin", "x-trace": "t1"}, cfg)
    if not meta["ok"] or "x-role" in meta["metadata"]:
        leaked.append({"privileged_meta_not_stripped": meta})
    err = sanitize_error(13, "Traceback File \"/home/x\" secret", cfg)
    if "Traceback" in err.get("detail", ""):
        leaked.append({"error_leak": err})
    return {"sealed": not leaked, "leaked": leaked, "attacks": len(attacks) + 2}


def selftest():
    cfg = {"enabled": True, "methods": {"/pkg.Svc/Get": {"scope": "read"},
                                        "/pkg.Svc/Pub": {"public": True}},
           "max_message_bytes": 1024, "allowed_encodings": ["identity", "gzip"],
           "max_stream_messages": 2, "max_stream_bytes": 10}
    actor = {"id": "u1", "scopes": ["read"]}
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    ck("switch off", not validate_method("/pkg.Svc/Get", {}, actor)["ok"])
    ck("method ok", validate_method("/pkg.Svc/Get", cfg, actor)["ok"])
    ck("public ok", validate_method("/pkg.Svc/Pub", cfg, None)["ok"])
    ck("scope denied", not validate_method("/pkg.Svc/Get", cfg, {"scopes": []})["ok"])
    ck("reflection denied", not validate_method(
        "/grpc.reflection.v1.ServerReflection/ServerReflectionInfo", cfg, actor)["ok"])
    ck("meta strip privileged", sanitize_metadata({"x-admin": "1", "x-trace": "t"}, cfg)
       ["metadata"] == {"x-trace": "t"})
    ck("meta reserved", not sanitize_metadata({"grpc-encoding": "gzip"}, cfg)["ok"])
    ck("meta bin ok", sanitize_metadata({"x-bin": base64.b64encode(b"ab").decode()}, cfg)["ok"])
    ck("meta crlf", not sanitize_metadata({"a": "x\n"}, cfg)["ok"])
    frame = b"\x00" + (3).to_bytes(4, "big") + b"abc"
    ck("frame ok", validate_frame(frame, cfg)["payload"] == b"abc")
    ck("frame truncated", not validate_frame(frame[:-1], cfg)["ok"])
    ck("frame trailing", not validate_frame(frame + b"x", cfg)["ok"])
    gz = gzip.compress(b"hello")
    ck("gzip ok", validate_frame(b"\x01" + len(gz).to_bytes(4, "big") + gz, cfg, "gzip")
       ["payload"] == b"hello")
    ck("encoding denied", not validate_frame(frame, cfg, "deflate")["ok"])
    ck("timeout ok", parse_timeout("500m", cfg)["seconds"] == 0.5)
    ck("timeout cap config", not parse_timeout("2M", {**cfg, "max_deadline_s": 60})["ok"]
       and parse_timeout("2M", {**cfg, "max_deadline_s": 300})["ok"])
    sg = StreamGuard(cfg)
    ck("stream ok", sg.accept(5)["ok"] and sg.accept(5)["ok"])
    ck("stream limit", not sg.accept(1)["ok"])
    sg2 = StreamGuard(cfg); sg2.half_close()
    ck("stream half-closed", not sg2.accept(1)["ok"])
    ck("channel tls", validate_channel({"tls": True, "verify_cert": True}, cfg)["ok"]
       and not validate_channel({"tls": True, "verify_cert": False}, cfg)["ok"])
    ck("error sanitized", sanitize_error(13, "Traceback secret", cfg)["detail"] == "internal error")
    ev = evolve()
    ck("evolve sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS" if ok else "FAIL"), name)
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
