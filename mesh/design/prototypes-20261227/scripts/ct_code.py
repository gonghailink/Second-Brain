#!/usr/bin/env python3
"""Certificate Transparency hardening (local preparation, fail-closed).

Seals RFC 6962/9162 CT: trusted-log pinning (log_id = SHA-256 of log
SPKI, operator diversity, qualified/usable state, temporal interval),
SCT validation (version, entry type, timestamp window, signature-alg
allowlist, leaf/precert binding, unknown extensions dead), SCT policy
(minimum count + distinct operators via config), STH validation
(monotonic tree size, freshness, split-view detection), Merkle
inclusion-proof verification (0x00 leaf / 0x01 node domain separation),
and monitor alerting for watched domains / unauthorized issuers.
Signature verification is an injected hook; no hook = fail-closed,
never claim verified. No real log contact. sellable=0, charging=false.
"""
import base64, hashlib, hmac, re

DEFAULTS = {"enabled": False,
            "min_scts": 2, "min_operators": 2,
            "require_qualified": True,
            "allowed_sig_algs": ("ecdsa_secp256r1_sha256",
                                 "rsa_pkcs1_sha256",
                                 "ecdsa_secp384r1_sha384"),
            "allowed_entry_types": ("x509", "precert"),
            "allowed_sources": ("embedded", "ocsp", "tls_extension"),
            "max_clock_skew_s": 300,
            "max_sth_age_s": 86400,          # MMD-ish freshness ceiling
            "max_sct_age_s": None,            # None = cert lifetime governs
            "allow_readonly_logs": True,
            "max_proof_len": 64}
_HEX64 = re.compile(r"^[0-9a-f]{64}$")
_LABEL = re.compile(r"^(?!-)[a-z0-9-]{1,63}(?<!-)$")
_LOG_STATES = ("qualified", "usable", "readonly", "retired", "rejected")


def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True:
        raise ValueError("switch_off_fail_closed")
    for k in ("min_scts", "min_operators", "max_clock_skew_s",
              "max_sth_age_s", "max_proof_len"):
        if not isinstance(c[k], int) or isinstance(c[k], bool) or c[k] <= 0:
            raise ValueError("bad_config")
    if c["min_operators"] > c["min_scts"]:
        raise ValueError("bad_config_operators")  # unsatisfiable policy
    if not c["allowed_sig_algs"] or any(
            a.endswith(("_sha1", "_md5")) or a == "none"
            for a in c["allowed_sig_algs"]):
        raise ValueError("bad_config_alg")        # weak sig alg dead
    if c["max_sct_age_s"] is not None and (
            not isinstance(c["max_sct_age_s"], int)
            or isinstance(c["max_sct_age_s"], bool)
            or c["max_sct_age_s"] <= 0):
        raise ValueError("bad_config")
    return c


def _is_hex64(v):
    return isinstance(v, str) and bool(_HEX64.match(v))


def log_id_of(spki_der):
    """RFC 6962 log_id = SHA-256 of the log's SubjectPublicKeyInfo."""
    if not isinstance(spki_der, (bytes, bytearray)) or not spki_der:
        return None
    return hashlib.sha256(bytes(spki_der)).hexdigest()


def leaf_hash(leaf_data):
    return hashlib.sha256(b"\x00" + leaf_data).digest()


def node_hash(left, right):
    return hashlib.sha256(b"\x01" + left + right).digest()


def verify_inclusion(leaf_data, leaf_index, tree_size, proof, root_hash,
                     max_proof_len=64):
    """RFC 6962 section 2.1.1 inclusion proof. proof/root as hex."""
    if not isinstance(leaf_data, (bytes, bytearray)) or not leaf_data:
        return False
    if not isinstance(leaf_index, int) or isinstance(leaf_index, bool):
        return False
    if not isinstance(tree_size, int) or isinstance(tree_size, bool):
        return False
    if tree_size <= 0 or not (0 <= leaf_index < tree_size):
        return False
    if not isinstance(proof, (list, tuple)) or len(proof) > max_proof_len:
        return False
    if not _is_hex64(root_hash) or any(not _is_hex64(p) for p in proof):
        return False
    fn, sn = leaf_index, tree_size - 1
    r = leaf_hash(bytes(leaf_data))
    for p in proof:
        if sn == 0:
            return False                      # proof longer than tree
        ph = bytes.fromhex(p)
        if fn % 2 == 1 or fn == sn:
            r = node_hash(ph, r)
            while fn % 2 == 0 and fn != 0:
                fn //= 2; sn //= 2
        else:
            r = node_hash(r, ph)
        fn //= 2; sn //= 2
    return sn == 0 and hmac.compare_digest(r.hex(), root_hash)


def _valid_domain(name):
    if not isinstance(name, str) or not name or len(name) > 253:
        return False
    n = name.lower()
    if n.startswith("*."):
        n = n[2:]
    elif "*" in n:
        return False
    if n.endswith(".") or ".." in n or "_" in n or " " in n:
        return False
    labels = n.split(".")
    return len(labels) >= 2 and not labels[-1].isdigit() and \
        all(_LABEL.match(x) for x in labels)


class CTGate:
    """logs={log_id:{operator,url,state,temporal_start,temporal_end,
    spki(optional bytes, pin-checked)}}; verify_hook(kind, payload,
    signature, log_id)->bool injected; watched_domains/allowed_issuers
    for monitor(). All thresholds via config, never hard-coded."""

    def __init__(self, logs, verify_hook=None, watched_domains=(),
                 allowed_issuers=(), cfg=None):
        self.c = _cfg(cfg)
        if not isinstance(logs, dict) or not logs:
            raise ValueError("no_trusted_logs_fail_closed")
        for lid, log in logs.items():
            if not _is_hex64(lid) or not isinstance(log, dict):
                raise ValueError("bad_log_entry")
            if not log.get("operator") or \
                    log.get("state") not in _LOG_STATES:
                raise ValueError("bad_log_entry")
            url = log.get("url", "")
            if not isinstance(url, str) or not url.startswith("https://") \
                    or "@" in url.split("/")[2]:
                raise ValueError("bad_log_url")   # https, no userinfo
            ts, te = log.get("temporal_start"), log.get("temporal_end")
            if ts is not None and te is not None and te <= ts:
                raise ValueError("bad_temporal_interval")
            spki = log.get("spki")
            if spki is not None and log_id_of(spki) != lid:
                raise ValueError("log_id_pin_mismatch")  # swapped key dead
        self.logs = logs
        self.verify_hook = verify_hook
        self.watched = tuple(d.lower() for d in watched_domains)
        self.allowed_issuers = tuple(allowed_issuers)
        self._sth = {}          # log_id -> (tree_size, root_hash, ts)
        self._seen_certs = set()  # monitor dedup fingerprints

    # -- SCT ----------------------------------------------------------
    def _log_usable(self, log, cert_not_after):
        state = log["state"]
        if state in ("retired", "rejected"):
            return "log_not_trusted_state"
        if state == "readonly" and not self.c["allow_readonly_logs"]:
            return "log_readonly_not_allowed"
        ts, te = log.get("temporal_start"), log.get("temporal_end")
        if cert_not_after is not None:
            if ts is not None and cert_not_after < ts:
                return "outside_temporal_interval"
            if te is not None and cert_not_after >= te:
                return "outside_temporal_interval"
        return None

    def validate_sct(self, sct, cert, now):
        """cert={fingerprint,not_before,not_after,issuer_key_hash}.
        sct={version,log_id,timestamp,entry_type,source,sig_alg,
        signature,leaf_hash,issuer_key_hash(precert),extensions}."""
        def no(r):
            return {"ok": False, "reason": r}
        if not isinstance(sct, dict) or not isinstance(cert, dict):
            return no("bad_input")
        if sct.get("version") != 0:
            return no("bad_sct_version")          # only v1 (0) exists
        lid = sct.get("log_id")
        log = self.logs.get(lid) if _is_hex64(lid) else None
        if log is None:
            return no("untrusted_log")            # unknown log dead
        bad = self._log_usable(log, cert.get("not_after"))
        if bad:
            return no(bad)
        if sct.get("entry_type") not in self.c["allowed_entry_types"]:
            return no("bad_entry_type")
        if sct.get("source") not in self.c["allowed_sources"]:
            return no("bad_sct_source")
        if sct.get("sig_alg") not in self.c["allowed_sig_algs"]:
            return no("weak_or_unknown_sig_alg")
        ext = sct.get("extensions", b"")
        if ext not in (b"", "", None):
            return no("unknown_sct_extensions")   # must be empty in v1
        ts = sct.get("timestamp")
        if not isinstance(ts, (int, float)) or isinstance(ts, bool):
            return no("bad_timestamp")
        if ts > now + self.c["max_clock_skew_s"]:
            return no("sct_from_future")
        nb, na = cert.get("not_before"), cert.get("not_after")
        if nb is not None and ts < nb - self.c["max_clock_skew_s"]:
            return no("sct_before_cert")          # predates issuance
        if na is not None and ts > na:
            return no("sct_after_cert_expiry")
        if self.c["max_sct_age_s"] is not None and \
                now - ts > self.c["max_sct_age_s"]:
            return no("sct_too_old")
        # Leaf binding: SCT must commit to THIS certificate.
        if not _is_hex64(sct.get("leaf_hash")) or \
                not _is_hex64(cert.get("fingerprint")) or \
                not hmac.compare_digest(sct["leaf_hash"],
                                        cert["fingerprint"]):
            return no("leaf_binding_mismatch")    # SCT for other cert
        if sct["entry_type"] == "precert":
            ikh, cikh = sct.get("issuer_key_hash"), \
                cert.get("issuer_key_hash")
            if not _is_hex64(ikh) or not _is_hex64(cikh) or \
                    not hmac.compare_digest(ikh, cikh):
                return no("precert_issuer_mismatch")
        if not sct.get("signature"):
            return no("missing_signature")
        if self.verify_hook is None:
            return no("no_verify_hook_fail_closed")
        try:
            ok = self.verify_hook("sct", sct, sct["signature"], lid)
        except Exception:
            ok = False
        if ok is not True:
            return no("bad_sct_signature")
        return {"ok": True, "log_id": lid, "operator": log["operator"],
                "state": log["state"]}

    def validate_policy(self, scts, cert, now):
        """Chrome-style policy: enough SCTs, distinct operators,
        at least one qualified log, no duplicate log counted twice."""
        def no(r, **kw):
            return {"ok": False, "reason": r, **kw}
        if not isinstance(scts, (list, tuple)) or not scts:
            return no("no_scts")
        good, seen_logs = [], set()
        for sct in scts:
            r = self.validate_sct(sct, cert, now)
            if not r["ok"]:
                return no("invalid_sct:" + r["reason"])
            if r["log_id"] in seen_logs:
                return no("duplicate_log_sct")    # same log twice != 2
            seen_logs.add(r["log_id"]); good.append(r)
        if len(good) < self.c["min_scts"]:
            return no("too_few_scts", count=len(good))
        operators = {g["operator"] for g in good}
        if len(operators) < self.c["min_operators"]:
            return no("operator_diversity", operators=len(operators))
        if self.c["require_qualified"] and \
                not any(g["state"] == "qualified" for g in good):
            return no("no_qualified_log")
        return {"ok": True, "count": len(good),
                "operators": len(operators),
                "sellable": 0, "charging": False}

    # -- STH / split view ---------------------------------------------
    def validate_sth(self, sth, now):
        """sth={log_id,tree_size,timestamp,root_hash,sig_alg,signature}.
        Detects tree shrink and split view (same size, different root)."""
        def no(r):
            return {"ok": False, "reason": r}
        if not isinstance(sth, dict):
            return no("bad_input")
        lid = sth.get("log_id")
        if not _is_hex64(lid) or lid not in self.logs:
            return no("untrusted_log")
        size, ts, root = sth.get("tree_size"), sth.get("timestamp"), \
            sth.get("root_hash")
        if not isinstance(size, int) or isinstance(size, bool) or size < 0:
            return no("bad_tree_size")
        if not isinstance(ts, (int, float)) or isinstance(ts, bool):
            return no("bad_timestamp")
        if ts > now + self.c["max_clock_skew_s"]:
            return no("sth_from_future")
        if now - ts > self.c["max_sth_age_s"]:
            return no("sth_stale")                # beyond MMD ceiling
        if not _is_hex64(root):
            return no("bad_root_hash")
        if sth.get("sig_alg") not in self.c["allowed_sig_algs"]:
            return no("weak_or_unknown_sig_alg")
        if not sth.get("signature") or self.verify_hook is None:
            return no("no_verify_hook_fail_closed")
        try:
            ok = self.verify_hook("sth", sth, sth["signature"], lid)
        except Exception:
            ok = False
        if ok is not True:
            return no("bad_sth_signature")
        prev = self._sth.get(lid)
        if prev is not None:
            psize, proot, _ = prev
            if size < psize:
                return no("tree_shrink_split_view")
            if size == psize and not hmac.compare_digest(root, proot):
                return no("split_view_same_size_different_root")
        self._sth[lid] = (size, root, ts)
        return {"ok": True, "tree_size": size}

    def verify_inclusion(self, leaf_data, leaf_index, tree_size, proof,
                         root_hash):
        return verify_inclusion(leaf_data, leaf_index, tree_size, proof,
                                root_hash, self.c["max_proof_len"])

    # -- Monitor --------------------------------------------------------
    def monitor(self, entry):
        """entry={domains,issuer,fingerprint,serial,not_after,precert}.
        Alerts on watched-domain issuance by unauthorized issuer;
        dedups precert/final by fingerprint. Returns alert dict."""
        if not isinstance(entry, dict):
            return {"alert": True, "reason": "bad_entry"}
        domains = entry.get("domains") or []
        if not domains or any(not _valid_domain(d) for d in domains):
            return {"alert": True, "reason": "bad_domains"}
        fp = entry.get("fingerprint")
        if not _is_hex64(fp):
            return {"alert": True, "reason": "bad_fingerprint"}
        if fp in self._seen_certs:
            return {"alert": False, "reason": "duplicate_seen"}
        self._seen_certs.add(fp)
        hits = []
        for d in domains:
            dl = d.lower().lstrip("*.")
            for w in self.watched:
                if dl == w or dl.endswith("." + w):
                    hits.append(d)
        if not hits:
            return {"alert": False, "reason": "not_watched"}
        issuer = entry.get("issuer")
        if self.allowed_issuers and issuer not in self.allowed_issuers:
            return {"alert": True, "reason": "unauthorized_issuer",
                    "domains": hits, "issuer": issuer}
        return {"alert": True, "reason": "watched_issuance",
                "domains": hits, "issuer": issuer,
                "wildcard": any(d.startswith("*.") for d in hits)}


# -- fixtures / evolve / selftest ---------------------------------------
def _fixture(cfg=None):
    spki_a, spki_b = b"spki-log-a", b"spki-log-b"
    logs = {log_id_of(spki_a): {"operator": "OpA", "spki": spki_a,
                                "url": "https://ct-a.example.com/log",
                                "state": "qualified",
                                "temporal_start": 0,
                                "temporal_end": 2000000000},
            log_id_of(spki_b): {"operator": "OpB", "spki": spki_b,
                                "url": "https://ct-b.example.com/log",
                                "state": "usable",
                                "temporal_start": 0,
                                "temporal_end": 2000000000}}
    hook = lambda kind, payload, sig, lid: sig == "sig-ok"
    return CTGate(logs, verify_hook=hook,
                  watched_domains=("example.com",),
                  allowed_issuers=("Good CA",),
                  cfg={"enabled": True, **(cfg or {})}), logs


def _cert():
    return {"fingerprint": "a" * 64, "not_before": 1000,
            "not_after": 2000000, "issuer_key_hash": "b" * 64}


def _sct(log_id, **over):
    s = {"version": 0, "log_id": log_id, "timestamp": 1500,
         "entry_type": "x509", "source": "embedded",
         "sig_alg": "ecdsa_secp256r1_sha256", "signature": "sig-ok",
         "leaf_hash": "a" * 64, "extensions": b""}
    s.update(over); return s


def evolve():
    g, logs = _fixture()
    a, b = list(logs)
    cert = _cert()
    attacks = [
        _sct("f" * 64),                                   # untrusted log
        _sct(a, version=1),                               # bad version
        _sct(a, timestamp=999999),                        # future SCT
        _sct(a, timestamp=10),                            # predates cert
        _sct(a, sig_alg="rsa_pkcs1_sha1"),                # weak alg
        _sct(a, leaf_hash="c" * 64),                      # other cert
        _sct(a, extensions=b"\x01"),                      # unknown ext
        _sct(a, signature="forged"),                      # bad signature
        _sct(a, entry_type="precert",
             issuer_key_hash="d" * 64),                   # precert issuer
        _sct(a, source="carrier_pigeon"),                 # bad source
    ]
    leaked = sum(1 for s in attacks if g.validate_sct(s, cert, 2000)["ok"])
    # Policy attacks: duplicate log, single operator, too few.
    pol = [g.validate_policy([_sct(a), _sct(a)], cert, 2000),
           g.validate_policy([_sct(a)], cert, 2000)]
    leaked += sum(1 for r in pol if r["ok"])
    # Split view: same size, different root; then shrink.
    sth = {"log_id": a, "tree_size": 10, "timestamp": 1900,
           "root_hash": "e" * 64, "sig_alg": "ecdsa_secp256r1_sha256",
           "signature": "sig-ok"}
    g.validate_sth(sth, 2000)
    leaked += g.validate_sth({**sth, "root_hash": "f" * 64}, 2000)["ok"]
    leaked += g.validate_sth({**sth, "tree_size": 9}, 2000)["ok"]
    leaked += g.validate_sth({**sth, "tree_size": 11,
                              "timestamp": 10}, 100000)["ok"]  # stale
    total = len(attacks) + len(pol) + 3
    return {"attacks": total, "leaked": leaked, "sealed": leaked == 0}


def selftest():
    c = []
    g, logs = _fixture()
    a, b = list(logs)
    cert = _cert()
    c.append(g.validate_sct(_sct(a), cert, 2000)["ok"])
    c.append(g.validate_policy([_sct(a), _sct(b)], cert, 2000)["ok"])
    c.append(g.validate_sct(_sct(a, entry_type="precert",
                                 issuer_key_hash="b" * 64),
                            cert, 2000)["ok"])
    # Merkle inclusion: 2-leaf tree, prove leaf 0 and leaf 1.
    l0, l1 = b"leaf-zero", b"leaf-one"
    root = node_hash(leaf_hash(l0), leaf_hash(l1)).hex()
    c.append(g.verify_inclusion(l0, 0, 2, [leaf_hash(l1).hex()], root))
    c.append(g.verify_inclusion(l1, 1, 2, [leaf_hash(l0).hex()], root))
    c.append(not g.verify_inclusion(l0, 0, 2, [leaf_hash(l0).hex()], root))
    c.append(not g.verify_inclusion(l0, 2, 2, [leaf_hash(l1).hex()], root))
    # Single-leaf tree: root is the leaf hash, empty proof.
    c.append(g.verify_inclusion(l0, 0, 1, [], leaf_hash(l0).hex()))
    # STH happy path + growth.
    sth = {"log_id": a, "tree_size": 10, "timestamp": 1900,
           "root_hash": "e" * 64, "sig_alg": "ecdsa_secp256r1_sha256",
           "signature": "sig-ok"}
    c.append(g.validate_sth(sth, 2000)["ok"])
    c.append(g.validate_sth({**sth, "tree_size": 12,
                             "root_hash": "f" * 64}, 2000)["ok"])
    # Monitor: watched + unauthorized issuer alerts; dedup; unwatched quiet.
    e = {"domains": ["login.example.com"], "issuer": "Evil CA",
         "fingerprint": "1" * 64}
    c.append(g.monitor(e)["reason"] == "unauthorized_issuer")
    c.append(g.monitor(e)["reason"] == "duplicate_seen")
    c.append(not g.monitor({"domains": ["other.org"], "issuer": "Evil CA",
                            "fingerprint": "2" * 64})["alert"])
    c.append(g.monitor({"domains": ["*.example.com"], "issuer": "Good CA",
                        "fingerprint": "3" * 64})["wildcard"])
    try:
        _fixture({"enabled": False}); c.append(False)
    except ValueError:
        c.append(True)                       # default off fail-closed
    g2, logs2 = _fixture({"min_scts": 3, "min_operators": 2})
    a2, b2 = list(logs2)                     # config drives, not hard-coded
    c.append(not g2.validate_policy([_sct(a2), _sct(b2)], cert, 2000)["ok"])
    # No verify hook = fail-closed, never claim verified.
    g3 = CTGate(logs, cfg={"enabled": True})
    c.append(not g3.validate_sct(_sct(a), cert, 2000)["ok"])
    ev = evolve(); c.append(ev["sealed"] and ev["leaked"] == 0)
    print(f"selftest {sum(c)}/{len(c)} evolve_attacks={ev['attacks']} "
          f"leaked={ev['leaked']}")
    return all(c)


if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
