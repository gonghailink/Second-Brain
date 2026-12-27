#!/usr/bin/env python3
"""证书体系(PKI)堵死: 信任锚投毒/链构建绕过/约束逃逸/吊销未知/CT缺失全堵。
本地准备, 未部署, sellable=0 charging=false 真数未翻。与 tls_code(TLS握手面)、
acme_code(签发面)错开: 本件管信任库与证书链验证本体。

面: 开关默认关 fail-closed(严格 True); 信任锚只认 config 钉死指纹, 系统库
不隐式信任, 锚须自签根+CA:TRUE+keyCertSign+强钥强签名+在有效期; 链构建
逐环 issuer=上环 subject 且签名验真标记必 True(注入验签, 无标记拒不冒充),
环路/重复证书/深度超限(config)拒; basicConstraints: 叶子 CA:FALSE,
中间 CA:TRUE 且 pathlen 逐级递减不许越; EKU 按用途(server/client)叶子必含,
中间 EKU 限制交集, anyEKU 拒; keyUsage 叶子 digitalSignature、中间
keyCertSign; 名称约束 permitted/excluded 子树; 策略 OID 白名单(配则必中);
SAN 精确/单层通配(CN不算), IP SAN 精确; 弱签名(MD5/SHA1)/弱钥
(RSA<2048,EC<256)全链拒; 吊销 OCSP/CRL 状态必 good 且新鲜(next_update
未过), unknown/stale fail-closed; CT SCT 数量下限走 config+日志白名单+
时间戳不未来; SPKI pin 配则必中且须有不同 backup pin; 私钥材料进
证书对象一律拒, 只比 SPKI 指纹。阈值走 config 不写死。
"""
import ipaddress
import re

WEAK_SIGS = {"md5withrsa", "sha1withrsa", "md5", "sha1", "ecdsa-with-sha1"}
STRONG_SIGS = {"sha256withrsa", "sha384withrsa", "sha512withrsa",
               "ecdsa-with-sha256", "ecdsa-with-sha384", "ecdsa-with-sha512",
               "ed25519", "rsassa-pss"}
EKU_BY_PURPOSE = {"server": "serverAuth", "client": "clientAuth",
                  "code": "codeSigning", "email": "emailProtection"}
HOST_RE = re.compile(r"^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$")
FP_RE = re.compile(r"^[0-9a-f]{64}$")
PRIVATE_KEYS = {"private_key", "privkey", "key_pem", "key_material", "secret"}


def _on(config):
    return isinstance(config, dict) and config.get("enabled") is True


def _cfg(config, key, default):
    v = (config or {}).get(key, default)
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0 else default


def _bad(reason):
    return {"ok": False, "reason": reason}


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


def _fp(v):
    return v if isinstance(v, str) and FP_RE.match(v.lower()) else None


def _check_cert_basics(cert, now, config, role):
    """单证书基础闸: 形状/私钥/有效期/弱签名/弱钥。"""
    if not isinstance(cert, dict):
        return "bad_cert"
    if PRIVATE_KEYS & set(cert):
        return "private_key_material_rejected"
    for f in ("subject", "issuer", "serial", "fingerprint", "spki_fingerprint",
              "not_before", "not_after", "sig_alg", "key_alg", "key_bits"):
        if f not in cert:
            return "missing_field_" + f
    if _fp(cert["fingerprint"]) is None or _fp(cert["spki_fingerprint"]) is None:
        return "bad_fingerprint"
    if not isinstance(cert["serial"], int) or isinstance(cert["serial"], bool) \
            or cert["serial"] <= 0:
        return "bad_serial"
    nb, na = cert["not_before"], cert["not_after"]
    if not all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in (nb, na, now)):
        return "bad_validity"
    if na <= nb:
        return "inverted_validity"
    if now < nb:
        return "not_yet_valid"
    if now > na:
        return "expired"
    max_days = _cfg(config, "max_leaf_days", 398) if role == "leaf" \
        else _cfg(config, "max_ca_days", 3650)
    if na - nb > max_days * 86400:
        return "validity_too_long"
    sig = str(cert["sig_alg"]).strip().lower()
    if sig in WEAK_SIGS:
        return "weak_signature"
    if sig not in STRONG_SIGS:
        return "unknown_signature_fail_closed"
    alg = str(cert["key_alg"]).strip().lower()
    bits = cert["key_bits"]
    if not isinstance(bits, int) or isinstance(bits, bool):
        return "bad_key_bits"
    if alg == "rsa" and bits < int(_cfg(config, "min_rsa_bits", 2048)):
        return "weak_rsa_key"
    if alg in ("ec", "ecdsa") and bits < int(_cfg(config, "min_ec_bits", 256)):
        return "weak_ec_key"
    if alg not in ("rsa", "ec", "ecdsa", "ed25519"):
        return "unknown_key_alg_fail_closed"
    return None


def validate_anchor(anchor, now, config):
    """信任锚闸: 指纹钉死+自签根+CA约束+用途。"""
    if not _on(config):
        return _bad("switch_off_fail_closed")
    pinned = config.get("pinned_anchors")
    if not isinstance(pinned, (list, tuple, set)) or not pinned:
        return _bad("no_pinned_anchors_fail_closed")
    err = _check_cert_basics(anchor, now, config, "ca")
    if err:
        return _bad(err)
    if anchor["fingerprint"].lower() not in {str(p).lower() for p in pinned}:
        return _bad("anchor_not_pinned")
    if anchor["subject"] != anchor["issuer"]:
        return _bad("anchor_not_self_signed_root")
    if anchor.get("ca") is not True:
        return _bad("anchor_not_ca")
    ku = anchor.get("key_usage") or []
    if "keyCertSign" not in ku:
        return _bad("anchor_missing_keycertsign")
    pl = anchor.get("path_len")
    if pl is not None and (not isinstance(pl, int) or isinstance(pl, bool) or pl < 0):
        return _bad("bad_path_len")
    return {"ok": True, "reason": "anchor_pinned_root"}


def _san_match(cert, hostname):
    sans = cert.get("san_dns") or []
    host = _norm_host(hostname)
    if host is None:
        # 可能是 IP 字面量: 只认 IP SAN 精确
        try:
            ip = ipaddress.ip_address(str(hostname).strip())
        except ValueError:
            return False
        return str(ip) in {str(x) for x in (cert.get("san_ip") or [])}
    for san in sans:
        if not isinstance(san, str):
            continue
        s = san.strip().lower().rstrip(".")
        if s.startswith("*."):
            base = _norm_host(s[2:])
            if base and host.endswith("." + base) \
                    and host[: -(len(base) + 1)].count(".") == 0 \
                    and host[: -(len(base) + 1)]:
                return True
        elif _norm_host(s) == host:
            return True
    return False


def _name_constraints_ok(chain):
    """中间/根名称约束: permitted 子树(配则叶子 SAN 必在内), excluded 必不在内。"""
    leaf_sans = [str(s).lower().lstrip("*.") for s in (chain[0].get("san_dns") or [])]
    for ca in chain[1:]:
        nc = ca.get("name_constraints") or {}
        if not isinstance(nc, dict):
            return "bad_name_constraints"
        permitted = nc.get("permitted_dns")
        excluded = nc.get("excluded_dns") or []
        for san in leaf_sans:
            if permitted is not None:
                if not any(san == p or san.endswith("." + p) for p in permitted):
                    return "name_constraint_permitted_violation"
            if any(san == e or san.endswith("." + e) for e in excluded):
                return "name_constraint_excluded_violation"
    return None


def _revocation_ok(cert, now, config):
    rev = cert.get("revocation")
    if not isinstance(rev, dict):
        return "revocation_unknown_fail_closed"
    if rev.get("status") != "good":
        return "revoked_or_unknown"
    if rev.get("method") not in ("ocsp", "crl"):
        return "bad_revocation_method"
    nu = rev.get("next_update")
    if not isinstance(nu, (int, float)) or isinstance(nu, bool) or nu < now:
        return "revocation_stale_fail_closed"
    if rev["method"] == "ocsp" and rev.get("responder_eku") != "ocspSigning" \
            and rev.get("direct_issuer_signed") is not True:
        return "ocsp_responder_not_authorized"
    return None


def validate_chain(chain, hostname, purpose, now, config):
    """全链验证: chain=[leaf, intermediate..., root]。"""
    if not _on(config):
        return _bad("switch_off_fail_closed")
    if purpose not in EKU_BY_PURPOSE:
        return _bad("unknown_purpose_fail_closed")
    if not isinstance(chain, list) or len(chain) < 2:
        return _bad("chain_too_short")
    if len(chain) > int(_cfg(config, "max_chain_len", 5)):
        return _bad("chain_too_long")
    fps = []
    for i, cert in enumerate(chain):
        role = "leaf" if i == 0 else "ca"
        err = _check_cert_basics(cert, now, config, role)
        if err:
            return _bad(f"cert{i}_{err}")
        fps.append(cert["fingerprint"].lower())
    if len(set(fps)) != len(fps):
        return _bad("duplicate_cert_loop")
    # 逐环链接 + 签名验真标记(注入验签结果, 缺失即拒)
    for i in range(len(chain) - 1):
        if chain[i]["issuer"] != chain[i + 1]["subject"]:
            return _bad("issuer_subject_mismatch")
        if chain[i].get("sig_verified") is not True:
            return _bad("signature_not_verified_fail_closed")
    root = chain[-1]
    if root.get("sig_verified") is not True:
        return _bad("root_self_signature_not_verified")
    anch = validate_anchor(root, now, config)
    if not anch["ok"]:
        return anch
    # CA 约束与 pathlen: 中间证书数(不含叶子/根)受各 CA path_len 限
    leaf = chain[0]
    if leaf.get("ca") is True:
        return _bad("leaf_must_not_be_ca")
    for i in range(1, len(chain)):
        ca = chain[i]
        if ca.get("ca") is not True:
            return _bad("intermediate_not_ca")
        if "keyCertSign" not in (ca.get("key_usage") or []):
            return _bad("ca_missing_keycertsign")
        pl = ca.get("path_len")
        if pl is not None:
            below_ca = i - 1  # 该 CA 之下中间 CA 数
            if below_ca > pl:
                return _bad("path_len_exceeded")
    if "digitalSignature" not in (leaf.get("key_usage") or []):
        return _bad("leaf_missing_digitalsignature")
    # EKU: 叶子必含用途, 中间 EKU 交集限制, anyEKU 拒
    need = EKU_BY_PURPOSE[purpose]
    leaf_eku = leaf.get("eku") or []
    if "anyExtendedKeyUsage" in leaf_eku:
        return _bad("any_eku_rejected")
    if need not in leaf_eku:
        return _bad("leaf_eku_missing_purpose")
    for ca in chain[1:]:
        ca_eku = ca.get("eku")
        if ca_eku is not None:
            if "anyExtendedKeyUsage" in ca_eku:
                return _bad("ca_any_eku_rejected")
            if need not in ca_eku:
                return _bad("ca_eku_restricts_purpose")
    # 策略 OID 白名单(配则叶子必中其一)
    policies = config.get("allowed_policies")
    if policies:
        if not (set(leaf.get("policies") or []) & set(policies)):
            return _bad("policy_not_allowed")
    err = _name_constraints_ok(chain)
    if err:
        return _bad(err)
    if hostname is not None and not _san_match(leaf, hostname):
        return _bad("san_hostname_mismatch_cn_ignored")
    # 吊销: 叶子+中间必查(根靠锚钉死/移除)
    for i in range(len(chain) - 1):
        err = _revocation_ok(chain[i], now, config)
        if err:
            return _bad(f"cert{i}_{err}")
    # CT: SCT 下限+日志白名单+时间戳
    min_sct = int(_cfg(config, "min_sct", 2))
    scts = leaf.get("scts") or []
    logs = config.get("ct_logs")
    good_sct = 0
    for sct in scts:
        if not isinstance(sct, dict):
            continue
        if logs and sct.get("log_id") not in logs:
            continue
        ts = sct.get("timestamp")
        if not isinstance(ts, (int, float)) or isinstance(ts, bool) or ts > now:
            continue
        if sct.get("verified") is not True:
            continue
        good_sct += 1
    if good_sct < min_sct:
        return _bad("ct_sct_insufficient")
    # SPKI pin: 配则必中 + backup pin 不同
    pins = config.get("spki_pins")
    if pins:
        if not isinstance(pins, (list, tuple)) or len(pins) < 2:
            return _bad("pin_requires_backup_pin")
        norm = [str(p).lower() for p in pins]
        if len(set(norm)) != len(norm):
            return _bad("pin_backup_must_differ")
        chain_spki = {c["spki_fingerprint"].lower() for c in chain}
        if not (chain_spki & set(norm)):
            return _bad("spki_pin_mismatch")
    return {"ok": True, "reason": "chain_valid", "length": len(chain),
            "sellable": 0, "charging": False}


def audit_trust_store(anchors, now, config):
    """信任库审计: 未钉死/过期/非CA/弱锚/重复全报 finding。"""
    if not _on(config):
        return {"ok": False, "reason": "switch_off_fail_closed", "findings": []}
    findings = []
    seen = set()
    for a in anchors or []:
        fp = str((a or {}).get("fingerprint", "")).lower()
        if fp in seen:
            findings.append("duplicate_anchor:" + fp[:12])
        seen.add(fp)
        r = validate_anchor(a, now, config)
        if not r["ok"]:
            findings.append(r["reason"] + ":" + fp[:12])
    return {"ok": not findings, "findings": findings, "count": len(anchors or [])}


# ---- 自测 ----
NOW = 1_800_000_000
ROOT_FP = "a" * 64
CFG = {"enabled": True, "pinned_anchors": [ROOT_FP], "ct_logs": ["log1", "log2"]}


def _cert(subject, issuer, fp, **kw):
    c = {"subject": subject, "issuer": issuer, "serial": 1001,
         "fingerprint": fp, "spki_fingerprint": fp[::-1],
         "not_before": NOW - 86400, "not_after": NOW + 86400 * 90,
         "sig_alg": "sha256WithRSA", "key_alg": "rsa", "key_bits": 2048,
         "sig_verified": True, "ca": False,
         "key_usage": ["digitalSignature"], "eku": ["serverAuth"],
         "san_dns": ["example.com"], "policies": ["1.2.3"],
         "revocation": {"status": "good", "method": "ocsp",
                        "next_update": NOW + 3600, "responder_eku": "ocspSigning"},
         "scts": [{"log_id": "log1", "timestamp": NOW - 10, "verified": True},
                  {"log_id": "log2", "timestamp": NOW - 20, "verified": True}]}
    c.update(kw)
    return c


def _chain():
    leaf = _cert("example.com", "Inter CA", "b" * 64)
    inter = _cert("Inter CA", "Root CA", "c" * 64, ca=True, path_len=0,
                  key_usage=["keyCertSign", "cRLSign"], eku=["serverAuth"],
                  not_after=NOW + 86400 * 1000)
    root = _cert("Root CA", "Root CA", ROOT_FP, ca=True, path_len=1,
                 key_usage=["keyCertSign", "cRLSign"], eku=None,
                 not_after=NOW + 86400 * 3000)
    return [leaf, inter, root]


def evolve():
    """变异攻击全堵 sealed。"""
    attacks = []

    def atk(name, mutate):
        chain = _chain()
        mutate(chain)
        r = validate_chain(chain, "example.com", "server", NOW, CFG)
        attacks.append((name, not r["ok"]))

    atk("unpinned_root", lambda c: c[2].update(fingerprint="d" * 64))
    atk("expired_leaf", lambda c: c[0].update(not_after=NOW - 1))
    atk("weak_sig", lambda c: c[0].update(sig_alg="sha1WithRSA"))
    atk("weak_key", lambda c: c[1].update(key_bits=1024))
    atk("issuer_mismatch", lambda c: c[0].update(issuer="Evil CA"))
    atk("sig_unverified", lambda c: c[0].update(sig_verified=False))
    atk("leaf_is_ca", lambda c: c[0].update(ca=True))
    atk("inter_not_ca", lambda c: c[1].update(ca=False))
    atk("pathlen_breach", lambda c: c[2].update(path_len=0))
    atk("any_eku", lambda c: c[0].update(eku=["anyExtendedKeyUsage", "serverAuth"]))
    atk("eku_wrong_purpose", lambda c: c[0].update(eku=["clientAuth"]))
    atk("ca_eku_restrict", lambda c: c[1].update(eku=["clientAuth"]))
    atk("san_mismatch", lambda c: c[0].update(san_dns=["evil.com"]))
    atk("cn_only", lambda c: c[0].update(san_dns=[], subject="example.com"))
    atk("revoked", lambda c: c[0]["revocation"].update(status="revoked"))
    atk("revocation_unknown", lambda c: c[0].pop("revocation"))
    atk("revocation_stale", lambda c: c[0]["revocation"].update(next_update=NOW - 1))
    atk("ct_missing", lambda c: c[0].update(scts=[]))
    atk("ct_future", lambda c: [s.update(timestamp=NOW + 999) for s in c[0]["scts"]])
    atk("private_key_in_cert", lambda c: c[0].update(private_key="x"))
    atk("duplicate_loop", lambda c: c.insert(1, dict(c[1])))
    atk("name_constraint", lambda c: c[1].update(
        name_constraints={"excluded_dns": ["example.com"]}))
    leaked = [n for n, blocked in attacks if not blocked]
    return {"sealed": not leaked, "leaked": len(leaked), "attacks": len(attacks),
            "leaked_names": leaked}


def selftest():
    checks = []

    def ck(name, cond):
        checks.append((name, bool(cond)))

    ck("switch_off", not validate_chain(_chain(), "example.com", "server", NOW, {})["ok"])
    ck("valid_chain", validate_chain(_chain(), "example.com", "server", NOW, CFG)["ok"])
    ck("wildcard_san", validate_chain(
        [_cert("x", "Inter CA", "b" * 64, san_dns=["*.example.com"])] + _chain()[1:],
        "www.example.com", "server", NOW, CFG)["ok"])
    ck("wildcard_two_label_reject", not validate_chain(
        [_cert("x", "Inter CA", "b" * 64, san_dns=["*.example.com"])] + _chain()[1:],
        "a.b.example.com", "server", NOW, CFG)["ok"])
    ck("ip_san", validate_chain(
        [_cert("x", "Inter CA", "b" * 64, san_dns=[], san_ip=["203.0.113.7"])]
        + _chain()[1:], "203.0.113.7", "server", NOW, CFG)["ok"])
    ck("policy_gate", not validate_chain(
        _chain(), "example.com", "server", NOW,
        dict(CFG, allowed_policies=["9.9.9"]))["ok"])
    ck("policy_ok", validate_chain(
        _chain(), "example.com", "server", NOW,
        dict(CFG, allowed_policies=["1.2.3"]))["ok"])
    leaf_spki = _chain()[0]["spki_fingerprint"]
    ck("pin_ok", validate_chain(_chain(), "example.com", "server", NOW,
                                 dict(CFG, spki_pins=[leaf_spki, "e" * 64]))["ok"])
    ck("pin_no_backup", not validate_chain(
        _chain(), "example.com", "server", NOW, dict(CFG, spki_pins=[leaf_spki]))["ok"])
    ck("pin_mismatch", not validate_chain(
        _chain(), "example.com", "server", NOW,
        dict(CFG, spki_pins=["e" * 64, "f" * 64]))["ok"])
    ck("max_chain_cfg", not validate_chain(
        _chain(), "example.com", "server", NOW, dict(CFG, max_chain_len=2))["ok"])
    ck("min_sct_cfg", validate_chain(
        _chain(), "example.com", "server", NOW, dict(CFG, min_sct=1))["ok"])
    ck("audit_clean", audit_trust_store([_chain()[2]], NOW, CFG)["ok"])
    ck("audit_unpinned", not audit_trust_store(
        [_cert("R", "R", "d" * 64, ca=True, key_usage=["keyCertSign"])], NOW, CFG)["ok"])
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS " if ok else "FAIL ") + name)
    print(f"evolve attacks={ev['attacks']} leaked={ev['leaked']} sealed={ev['sealed']}")
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
