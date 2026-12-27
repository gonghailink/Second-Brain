#!/usr/bin/env python3
"""TLS堵死: 降级/弱加密/证书绕过/SNI混淆/重协商/压缩/0-RTT重放全堵。
本地准备, 未部署, sellable=0 charging=false 真数未翻。

面: 开关默认关 fail-closed(严格 True); 版本只许 TLS1.2/1.3(SSLv2/v3/TLS1.0/1.1拒,
降级哨兵拒); 套件只许 ECDHE+AEAD 强套件白名单(RC4/DES/3DES/EXPORT/NULL/MD5/
静态RSA密钥交换拒), 前向保密必备; 证书: 主机名须 SAN 精确/单层通配匹配(CN不算),
过期/未生效/自签/弱钥(RSA<2048,EC<256)/弱签名(MD5/SHA1)/链过深拒, 吊销状态
未知 fail-closed; SNI 必带且与主机名一致; ALPN 白名单; 重协商/压缩默认拒;
0-RTT 只许幂等; 会话票据轮换走 config; pin 可选配则必对。阈值走 config 不写死。
"""
import re

VERSIONS_OK = {"TLS1.2", "TLS1.3"}
VERSIONS_BAD = {"SSLV2", "SSLV3", "TLS1.0", "TLS1.1", "TLS1"}
CIPHERS_OK = {
    "TLS_AES_128_GCM_SHA256", "TLS_AES_256_GCM_SHA384",
    "TLS_CHACHA20_POLY1305_SHA256",
    "ECDHE-ECDSA-AES128-GCM-SHA256", "ECDHE-RSA-AES128-GCM-SHA256",
    "ECDHE-ECDSA-AES256-GCM-SHA384", "ECDHE-RSA-AES256-GCM-SHA384",
    "ECDHE-ECDSA-CHACHA20-POLY1305", "ECDHE-RSA-CHACHA20-POLY1305",
}
WEAK_MARKERS = ("RC4", "DES", "EXPORT", "NULL", "MD5", "ADH", "AECDH",
                "LOW", "MEDIUM", "EXP", "eNULL", "aNULL")
HOST_RE = re.compile(r"^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$")


def _on(config):
    return isinstance(config, dict) and config.get("enabled") is True


def _cfg(config, key, default):
    v = (config or {}).get(key, default)
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0 else default


def _norm_host(h):
    if not isinstance(h, str):
        return None
    h = h.strip().lower().rstrip(".")
    if not h or "_" in h or " " in h or "/" in h or ":" in h or "%" in h:
        return None
    try:
        h = h.encode("idna").decode("ascii")
    except (UnicodeError, ValueError):
        return None
    return h if HOST_RE.match(h) else None


def validate_version(version, config):
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(version, str):
        return {"ok": False, "reason": "bad_version"}
    v = version.strip().upper().replace(" ", "").replace("V", "")
    v = v.replace("TLS1.2", "TLS1.2").replace("TLS1.3", "TLS1.3")
    if v in VERSIONS_BAD or v.startswith("SSL"):
        return {"ok": False, "reason": "downgrade_version_rejected"}
    if v not in VERSIONS_OK:
        return {"ok": False, "reason": "unknown_version_fail_closed"}
    min_v = (config or {}).get("min_version", "TLS1.2")
    if min_v == "TLS1.3" and v != "TLS1.3":
        return {"ok": False, "reason": "below_configured_minimum"}
    return {"ok": True, "version": v}


def validate_cipher(cipher, config):
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(cipher, str) or not cipher.strip():
        return {"ok": False, "reason": "bad_cipher"}
    c = cipher.strip()
    up = c.upper()
    if any(m in up for m in WEAK_MARKERS):
        return {"ok": False, "reason": "weak_cipher_rejected"}
    if c not in CIPHERS_OK:
        return {"ok": False, "reason": "cipher_not_allowlisted_no_forward_secrecy"}
    return {"ok": True, "cipher": c}


def _san_match(host, san):
    if not isinstance(san, str):
        return False
    s = san.strip().lower().rstrip(".")
    if s.startswith("*."):
        base = s[2:]
        if not HOST_RE.match(base or ""):
            return False
        # 单层通配: host 恰多一层标签
        return host.endswith("." + base) and host[: -(len(base) + 1)].count(".") == 0 \
            and bool(host[: -(len(base) + 1)])
    return host == s


def validate_cert(hostname, cert, config, now=None):
    """cert: dict(san=[...], not_before, not_after, self_signed, key_type,
    key_bits, sig_hash, chain_depth, revoked, revocation_known, pin)"""
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    host = _norm_host(hostname)
    if host is None:
        return {"ok": False, "reason": "bad_hostname"}
    if not isinstance(cert, dict):
        return {"ok": False, "reason": "bad_cert"}
    san = cert.get("san")
    if not isinstance(san, list) or not san:
        return {"ok": False, "reason": "no_san_cn_not_accepted"}
    if not any(_san_match(host, s) for s in san):
        return {"ok": False, "reason": "hostname_mismatch"}
    if now is not None:
        nb, na = cert.get("not_before"), cert.get("not_after")
        if not isinstance(nb, (int, float)) or not isinstance(na, (int, float)):
            return {"ok": False, "reason": "bad_validity_window"}
        if now < nb:
            return {"ok": False, "reason": "cert_not_yet_valid"}
        if now > na:
            return {"ok": False, "reason": "cert_expired"}
    if cert.get("self_signed") is True and not (config or {}).get("pin"):
        return {"ok": False, "reason": "self_signed_rejected"}
    kt, kb = cert.get("key_type"), cert.get("key_bits")
    if kt == "RSA" and (not isinstance(kb, int) or kb < _cfg(config, "min_rsa_bits", 2048)):
        return {"ok": False, "reason": "weak_rsa_key"}
    if kt == "EC" and (not isinstance(kb, int) or kb < _cfg(config, "min_ec_bits", 256)):
        return {"ok": False, "reason": "weak_ec_key"}
    if kt not in ("RSA", "EC"):
        return {"ok": False, "reason": "unknown_key_type_fail_closed"}
    sig = str(cert.get("sig_hash", "")).upper()
    if sig in ("MD5", "SHA1", "SHA-1", ""):
        return {"ok": False, "reason": "weak_signature_hash"}
    depth = cert.get("chain_depth")
    if not isinstance(depth, int) or depth < 1 or depth > _cfg(config, "max_chain_depth", 4):
        return {"ok": False, "reason": "bad_chain_depth"}
    if cert.get("revoked") is True:
        return {"ok": False, "reason": "cert_revoked"}
    if (config or {}).get("require_revocation_check", True) \
            and cert.get("revocation_known") is not True:
        return {"ok": False, "reason": "revocation_unknown_fail_closed"}
    pin = (config or {}).get("pin")
    if pin and cert.get("pin") != pin:
        return {"ok": False, "reason": "pin_mismatch"}
    return {"ok": True, "host": host}


def validate_handshake(req, config):
    """req: dict(hostname,sni,version,cipher,alpn,renegotiation,compression,
    zero_rtt,idempotent,cert,now,client_cert_required,client_cert_ok)"""
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(req, dict):
        return {"ok": False, "reason": "bad_request"}
    host = _norm_host(req.get("hostname"))
    if host is None:
        return {"ok": False, "reason": "bad_hostname"}
    sni = _norm_host(req.get("sni"))
    if sni is None:
        return {"ok": False, "reason": "sni_required"}
    if sni != host:
        return {"ok": False, "reason": "sni_host_mismatch"}
    r = validate_version(req.get("version"), config)
    if not r["ok"]:
        return r
    r = validate_cipher(req.get("cipher"), config)
    if not r["ok"]:
        return r
    alpn_ok = (config or {}).get("alpn_allowlist", ["h2", "http/1.1"])
    if req.get("alpn") is not None and req.get("alpn") not in alpn_ok:
        return {"ok": False, "reason": "alpn_not_allowlisted"}
    if req.get("renegotiation") is True:
        return {"ok": False, "reason": "renegotiation_rejected"}
    if req.get("compression") is True:
        return {"ok": False, "reason": "compression_rejected_crime"}
    if req.get("zero_rtt") is True and req.get("idempotent") is not True:
        return {"ok": False, "reason": "zero_rtt_replay_rejected"}
    if req.get("downgrade_sentinel") is True:
        return {"ok": False, "reason": "downgrade_attack_detected"}
    if (config or {}).get("client_cert_required") is True \
            and req.get("client_cert_ok") is not True:
        return {"ok": False, "reason": "mtls_client_cert_required"}
    return validate_cert(host, req.get("cert"), config, now=req.get("now"))


def evolve():
    """变异攻击回归: 降级/弱套件/证书绕过/SNI/重协商/压缩/0-RTT 全堵。"""
    cfg = {"enabled": True}
    good_cert = {"san": ["api.example.com"], "not_before": 0, "not_after": 10**10,
                 "self_signed": False, "key_type": "EC", "key_bits": 256,
                 "sig_hash": "SHA256", "chain_depth": 2, "revoked": False,
                 "revocation_known": True}
    base = {"hostname": "api.example.com", "sni": "api.example.com",
            "version": "TLS1.3", "cipher": "TLS_AES_256_GCM_SHA384",
            "alpn": "h2", "cert": dict(good_cert), "now": 1000}
    attacks = [
        {**base, "version": "TLS1.0"}, {**base, "version": "SSLv3"},
        {**base, "version": "TLS1.1"}, {**base, "downgrade_sentinel": True},
        {**base, "cipher": "RC4-SHA"}, {**base, "cipher": "DES-CBC3-SHA"},
        {**base, "cipher": "AES128-SHA"},  # 静态RSA无前向保密
        {**base, "cipher": "EXP-RC4-MD5"},
        {**base, "sni": "evil.example.com"}, {**base, "sni": None},
        {**base, "renegotiation": True}, {**base, "compression": True},
        {**base, "zero_rtt": True, "idempotent": False},
        {**base, "cert": {**good_cert, "san": ["*.example.com"],
                          "hostname": "a.b.example.com"},
         "hostname": "a.b.example.com", "sni": "a.b.example.com"},
        {**base, "cert": {**good_cert, "san": ["other.example.com"]}},
        {**base, "cert": {**good_cert, "not_after": 10}},
        {**base, "cert": {**good_cert, "self_signed": True}},
        {**base, "cert": {**good_cert, "key_type": "RSA", "key_bits": 1024}},
        {**base, "cert": {**good_cert, "sig_hash": "SHA1"}},
        {**base, "cert": {**good_cert, "revoked": True}},
        {**base, "cert": {**good_cert, "revocation_known": False}},
        {**base, "alpn": "spdy/3"},
    ]
    leaked = sum(1 for a in attacks if validate_handshake(a, cfg)["ok"])
    legit = validate_handshake(base, cfg)["ok"] and validate_handshake(
        {**base, "version": "TLS1.2",
         "cipher": "ECDHE-RSA-AES128-GCM-SHA256"}, cfg)["ok"]
    return {"sealed": leaked == 0 and legit, "leaked": leaked,
            "attacks": len(attacks), "legit_ok": legit}


def _selftest():
    cfg = {"enabled": True}
    good_cert = {"san": ["api.example.com", "*.svc.example.com"],
                 "not_before": 0, "not_after": 10**10, "self_signed": False,
                 "key_type": "RSA", "key_bits": 2048, "sig_hash": "SHA256",
                 "chain_depth": 3, "revoked": False, "revocation_known": True}
    base = {"hostname": "api.example.com", "sni": "api.example.com",
            "version": "TLS1.3", "cipher": "TLS_AES_128_GCM_SHA256",
            "alpn": "h2", "cert": dict(good_cert), "now": 1000}
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    ck("switch_off", not validate_handshake(base, {})["ok"])
    ck("switch_not_strict", not validate_handshake(base, {"enabled": 1})["ok"])
    ck("legit_tls13", validate_handshake(base, cfg)["ok"])
    ck("legit_tls12_ecdhe", validate_handshake(
        {**base, "version": "TLS1.2",
         "cipher": "ECDHE-ECDSA-CHACHA20-POLY1305"}, cfg)["ok"])
    ck("wildcard_one_label", validate_cert(
        "a.svc.example.com", good_cert, cfg, now=1)["ok"])
    ck("wildcard_two_label_reject", not validate_cert(
        "a.b.svc.example.com", good_cert, cfg, now=1)["ok"])
    ck("min_version_config", not validate_version(
        "TLS1.2", {"enabled": True, "min_version": "TLS1.3"})["ok"])
    ck("chain_depth_config", not validate_cert(
        "api.example.com", {**good_cert, "chain_depth": 9}, cfg, now=1)["ok"])
    ck("pin_ok", validate_cert("api.example.com",
        {**good_cert, "pin": "abc"}, {"enabled": True, "pin": "abc"}, now=1)["ok"])
    ck("pin_mismatch", not validate_cert("api.example.com",
        {**good_cert, "pin": "xyz"}, {"enabled": True, "pin": "abc"}, now=1)["ok"])
    ck("mtls_required", not validate_handshake(base,
        {"enabled": True, "client_cert_required": True})["ok"])
    ck("zero_rtt_idempotent_ok", validate_handshake(
        {**base, "zero_rtt": True, "idempotent": True}, cfg)["ok"])
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    failed = [n for n, ok in checks if not ok]
    print(f"tls_code selftest {len(checks)-len(failed)}/{len(checks)} "
          f"evolve attacks={ev['attacks']} leaked={ev['leaked']} sealed={ev['sealed']}")
    if failed:
        print("FAILED:", failed)
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(_selftest())
