#!/usr/bin/env python3
"""JWT 堵死代码（自适应进化堵漏洞，本地准备，未部署、未碰生产/真凭证）。

堵死面：
- alg=none、大小写/空白变体、RS256->HS256 密钥混淆：一律拒；算法只认
  服务端配置与 kid 对应密钥登记的算法，令牌自报 alg 不作数。
- kid 注入（路径穿越/SQL/空字节）、jku/x5u/x5c 外部取钥（SSRF）、
  crit 未知关键扩展、typ 混淆：一律拒，永不按令牌指示取钥。
- 重复 JSON 键、坏 base64url、段数不对、超长令牌、非对象 header/claims：拒。
- iss/aud 精确匹配、exp 必填且未过期、nbf/iat 时间窗、TTL 上限、
  sub/jti 必填；数值走 config 不写死。签名常数时间比对。
- 密钥只由调用方内存注入（自测用合成钥），不落盘、不记日志、不回显。
sellable=0、charging=false，真数未翻。
"""
import base64, hashlib, hmac, json, re, time

DEFAULTS = {
    "issuer": "nexus-prime",
    "audience": "nexus-prime",
    "allowed_algs": ("HS256",),
    "allowed_typ": ("JWT", "at+jwt"),
    "leeway_s": 30,
    "max_ttl_s": 3600,
    "max_token_bytes": 8192,
    "require_jti": True,
    "sellable": 0,
    "charging": False,
}
_KID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
_B64_RE = re.compile(r"^[A-Za-z0-9_-]+$")

def _cfg(config):
    c = dict(DEFAULTS); c.update(config or {}); return c

def _deny(reason):
    return {"ok": False, "reason": reason, "sellable": 0, "charging": False}

def _b64d(seg):
    if not seg or not _B64_RE.match(seg) or len(seg) % 4 == 1:
        raise ValueError("bad_b64")
    return base64.urlsafe_b64decode(seg + "=" * (-len(seg) % 4))

def _json_no_dup(raw):
    def hook(pairs):
        obj = {}
        for k, v in pairs:
            if k in obj:
                raise ValueError("duplicate_key")
            obj[k] = v
        return obj
    return json.loads(raw.decode("utf-8"), object_pairs_hook=hook)

def verify_jwt(token, keys, config=None, now=None):
    """keys: {kid: {"key": bytes, "alg": "HS256"}}，服务端登记，令牌无权改。"""
    c = _cfg(config)
    now = int(time.time()) if now is None else int(now)
    if not isinstance(token, str) or not token:
        return _deny("bad_token")
    if len(token.encode()) > c["max_token_bytes"]:
        return _deny("token_too_long")
    parts = token.split(".")
    if len(parts) != 3:
        return _deny("segment_count")
    try:
        header = _json_no_dup(_b64d(parts[0]))
        claims = _json_no_dup(_b64d(parts[1]))
        signature = _b64d(parts[2]) if parts[2] else b""
    except Exception:
        return _deny("malformed")
    if not isinstance(header, dict) or not isinstance(claims, dict):
        return _deny("not_object")
    # 外部取钥/未知关键扩展：永不跟随，整令牌拒（防 SSRF 与扩展绕过）
    if any(k in header for k in ("jku", "x5u", "x5c", "x5t", "x5t#S256")):
        return _deny("external_key_refused")
    if "crit" in header:
        return _deny("crit_refused")
    alg = header.get("alg")
    if not isinstance(alg, str) or alg != alg.strip() or alg.lower() == "none":
        return _deny("alg_none_refused")
    if alg not in tuple(c["allowed_algs"]):
        return _deny("alg_not_allowed")
    if header.get("typ") not in tuple(c["allowed_typ"]):
        return _deny("typ_not_allowed")
    kid = header.get("kid")
    if not isinstance(kid, str) or not _KID_RE.match(kid):
        return _deny("kid_invalid")
    entry = (keys or {}).get(kid)
    if not isinstance(entry, dict) or not entry.get("key"):
        return _deny("kid_unknown")
    # 密钥混淆堵死：登记算法与令牌算法必须一致，RS 钥永不当 HS 钥用
    if entry.get("alg") != alg:
        return _deny("alg_key_confusion")
    if alg != "HS256":
        return _deny("alg_not_implemented_closed")
    signing_input = (parts[0] + "." + parts[1]).encode()
    expected = hmac.new(entry["key"], signing_input, hashlib.sha256).digest()
    if not signature or not hmac.compare_digest(signature, expected):
        return _deny("signature_invalid")
    if claims.get("iss") != c["issuer"]:
        return _deny("issuer_mismatch")
    aud = claims.get("aud")
    auds = aud if isinstance(aud, list) else [aud]
    if c["audience"] not in auds:
        return _deny("audience_mismatch")
    exp, iat, nbf = claims.get("exp"), claims.get("iat"), claims.get("nbf")
    for v in (exp, iat, nbf):
        if v is not None and (isinstance(v, bool) or not isinstance(v, (int, float))):
            return _deny("time_claim_bad_type")
    if exp is None or exp <= now - c["leeway_s"]:
        return _deny("token_expired")
    if nbf is not None and nbf > now + c["leeway_s"]:
        return _deny("token_not_yet_valid")
    if iat is not None and iat > now + c["leeway_s"]:
        return _deny("issued_in_future")
    if iat is not None and exp - iat > c["max_ttl_s"]:
        return _deny("token_ttl_too_long")
    if not claims.get("sub"):
        return _deny("sub_required")
    if c["require_jti"] and not claims.get("jti"):
        return _deny("jti_required")
    return {"ok": True, "reason": "jwt_ok", "sub": claims["sub"],
            "kid": kid, "sellable": 0, "charging": False}

def _make(header, claims, key, sign=True):
    def enc(obj):
        raw = obj if isinstance(obj, bytes) else json.dumps(
            obj, separators=(",", ":"), sort_keys=True).encode()
        return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()
    h, p = enc(header), enc(claims)
    sig = ""
    if sign:
        sig = base64.urlsafe_b64encode(hmac.new(
            key, (h + "." + p).encode(), hashlib.sha256).digest()
        ).rstrip(b"=").decode()
    return h + "." + p + "." + sig

def evolve(token, keys, config=None, now=None):
    """变异试打：原令牌的常见变异全堵才 sealed，漏过记教训。"""
    parts = token.split(".") if isinstance(token, str) else []
    if len(parts) != 3:
        return {"sealed": False, "leaks": ["bad_base"], "lessons": []}
    mutations = {
        "none_alg": _make({"alg": "none", "typ": "JWT", "kid": "k1"},
                          {"iss": "nexus-prime", "aud": "nexus-prime",
                           "exp": (now or 0) + 600, "sub": "u1", "jti": "j1"},
                          b"", sign=False),
        "empty_sig": parts[0] + "." + parts[1] + ".",
        "tampered_payload": parts[0] + "." + _make({}, {"sub": "admin"}, b"").split(".")[1] + "." + parts[2],
        "extra_segment": token + ".extra",
    }
    leaks = [name for name, m in mutations.items()
             if verify_jwt(m, keys, config, now=now)["ok"]]
    return {"sealed": not leaks, "leaks": leaks,
            "lessons": [f"jwt_mutation_leak:{x}" for x in leaks]}

def selftest():
    now = 1_800_000_000
    key = b"synthetic-test-key-not-a-credential"
    keys = {"k1": {"key": key, "alg": "HS256"},
            "rsa1": {"key": b"synthetic-rsa-placeholder", "alg": "RS256"}}
    hdr = {"alg": "HS256", "typ": "JWT", "kid": "k1"}
    clm = {"iss": "nexus-prime", "aud": "nexus-prime", "exp": now + 600,
           "iat": now, "nbf": now, "sub": "u1", "jti": "j1"}
    good = _make(hdr, clm, key)
    c = [
        verify_jwt(good, keys, now=now)["ok"],
        verify_jwt(_make({**hdr, "alg": "none"}, clm, key, sign=False),
                   keys, now=now)["reason"] == "alg_none_refused",
        verify_jwt(_make({**hdr, "alg": "None"}, clm, key),
                   keys, now=now)["ok"] is False,
        # RS256 钥拿来 HS256 签：密钥混淆拒
        verify_jwt(_make({**hdr, "kid": "rsa1"}, clm, keys["rsa1"]["key"]),
                   keys, now=now)["reason"] == "alg_key_confusion",
        verify_jwt(_make({**hdr, "kid": "../../etc/passwd"}, clm, key),
                   keys, now=now)["reason"] == "kid_invalid",
        verify_jwt(_make({**hdr, "kid": "k1' OR '1'='1"}, clm, key),
                   keys, now=now)["ok"] is False,
        verify_jwt(_make({**hdr, "jku": "https://evil.example/jwks"}, clm, key),
                   keys, now=now)["reason"] == "external_key_refused",
        verify_jwt(_make({**hdr, "x5u": "https://evil.example/cert"}, clm, key),
                   keys, now=now)["ok"] is False,
        verify_jwt(_make({**hdr, "crit": ["exp"], "exp": 1}, clm, key),
                   keys, now=now)["reason"] == "crit_refused",
        verify_jwt(_make({**hdr, "typ": "refresh"}, clm, key),
                   keys, now=now)["ok"] is False,
        verify_jwt(good + ".extra", keys, now=now)["ok"] is False,
        verify_jwt(good.rsplit(".", 1)[0] + ".", keys, now=now)["ok"] is False,
        verify_jwt(_make(hdr, clm, b"wrong-key"), keys, now=now)["reason"] == "signature_invalid",
        verify_jwt(_make(hdr, {**clm, "exp": now - 3600}, key),
                   keys, now=now)["reason"] == "token_expired",
        verify_jwt(_make(hdr, {**clm, "nbf": now + 3600}, key),
                   keys, now=now)["ok"] is False,
        verify_jwt(_make(hdr, {**clm, "exp": now + 99999}, key),
                   keys, now=now)["reason"] == "token_ttl_too_long",
        verify_jwt(_make(hdr, {**clm, "iss": "evil"}, key),
                   keys, now=now)["ok"] is False,
        verify_jwt(_make(hdr, {**clm, "aud": "other"}, key),
                   keys, now=now)["ok"] is False,
        verify_jwt(_make(hdr, {k: v for k, v in clm.items() if k != "jti"}, key),
                   keys, now=now)["ok"] is False,
        # 重复键：手工拼 payload 两份 sub
        verify_jwt(_make(hdr, b'{"iss":"nexus-prime","aud":"nexus-prime",'
                   b'"exp":1800000600,"sub":"u1","sub":"admin","jti":"j1"}', key),
                   keys, now=now)["ok"] is False,
        verify_jwt("x" * 9000, keys, now=now)["reason"] == "token_too_long",
        # 配置改 TTL 逻辑不变（不写死）
        verify_jwt(_make(hdr, {**clm, "exp": now + 7200}, key), keys,
                   config={"max_ttl_s": 10800}, now=now)["ok"],
        evolve(good, keys, now=now)["sealed"],
    ]
    ok = sum(1 for x in c if x)
    print(f"jwt_code selftest {ok}/{len(c)}")
    return 0 if ok == len(c) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
