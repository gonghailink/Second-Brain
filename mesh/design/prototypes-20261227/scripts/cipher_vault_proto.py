#!/usr/bin/env python3
"""暗语锁文字保险柜最小版样机（Python 标准库形状演示）。

诚实边界（不冒充）：
- 本样机只演示信封结构/口诀提熵/恢复码/无后门的产品形状与判定逻辑。
- Python 标准库无 AEAD；此处加密面是 scrypt KDF + HMAC-SHA256
  encrypt-then-MAC 的演示构造，只用合成文本，production_ready=False，
  拒绝存真秘密（条目须带 synthetic 标记）。
- 生产锁芯走成熟库不手写：Argon2id 生钥 + XChaCha20-Poly1305
  （libsodium / libsodium-wasm），信封格式与本样机同形可迁移。
  既有 Node 骨架 wiki/scripts/cipher_vault.mjs 已用内置成熟实现亲跑。
- 八维排序 8! = 40320 种 ≈ 15.3 bit，单独不构成硬锁，只作提熵一层。
- 无云端后门：无管理员重置、无明文恢复码落盘；口令与恢复码全丢
  = 数据不可恢复，明说不哄。
"""
import base64
import hashlib
import hmac
import json
import math
import secrets
import sys

SWITCH_DEFAULT = "off"          # 高级功能开关默认关
PRODUCTION_READY = False
SELLABLE = 0
RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # 去易混 31 字符
RECOVERY_LEN = 20               # 20 字符 ≈ 99 bit
BAWEI_ORDERS = math.factorial(8)  # 40320


def b64(b: bytes) -> str:
    return base64.b64encode(b).decode()


def ub64(s: str) -> bytes:
    return base64.b64decode(s.encode())


def entropy_bits(passphrase: str, bawei_order: bool = False) -> float:
    """粗估熵：字符集大小^长度 + 八维排序提熵（明标估算，非实测）。"""
    classes = 0
    if any(c.islower() for c in passphrase):
        classes += 26
    if any(c.isupper() for c in passphrase):
        classes += 26
    if any(c.isdigit() for c in passphrase):
        classes += 10
    if any(not c.isalnum() for c in passphrase):
        classes += 33
    if any(ord(c) > 127 for c in passphrase):
        classes += 3000  # 汉字常用集粗估，明标假设
    bits = len(passphrase) * math.log2(max(classes, 2))
    if bawei_order:
        bits += math.log2(BAWEI_ORDERS)  # ≈15.3
    return bits


def derive_key(secret: str, salt: bytes) -> bytes:
    # 演示参数（生产 Argon2id 64MiB/3passes）；scrypt 为 OpenSSL 成熟实现
    return hashlib.scrypt(secret.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)


def _keystream(key: bytes, nonce: bytes, n: int) -> bytes:
    out, counter = b"", 0
    while len(out) < n:
        out += hmac.new(key, nonce + counter.to_bytes(4, "big"), hashlib.sha256).digest()
        counter += 1
    return out[:n]


def seal(key: bytes, plaintext: bytes) -> dict:
    """演示构造 encrypt-then-MAC；生产换 XChaCha20-Poly1305。"""
    nonce = secrets.token_bytes(16)
    ks = _keystream(key, nonce, len(plaintext))
    ct = bytes(a ^ b for a, b in zip(plaintext, ks))
    tag = hmac.new(key, b"tag" + nonce + ct, hashlib.sha256).digest()
    return {"nonce": b64(nonce), "ct": b64(ct), "tag": b64(tag)}


def unseal(key: bytes, blob: dict) -> bytes:
    nonce, ct, tag = ub64(blob["nonce"]), ub64(blob["ct"]), ub64(blob["tag"])
    expect = hmac.new(key, b"tag" + nonce + ct, hashlib.sha256).digest()
    if not hmac.compare_digest(expect, tag):
        raise ValueError("auth_failed")  # 错钥/篡改直接拒，不降级明文
    ks = _keystream(key, nonce, len(ct))
    return bytes(a ^ b for a, b in zip(ct, ks))


def gen_recovery_code() -> str:
    raw = "".join(secrets.choice(RECOVERY_ALPHABET) for _ in range(RECOVERY_LEN))
    return "-".join(raw[i:i + 5] for i in range(0, RECOVERY_LEN, 5))


def norm_recovery(code: str) -> str:
    return code.replace("-", "").replace(" ", "").upper()


def create_vault(passphrase: str, bawei_order: bool = False) -> tuple[dict, str, bytes]:
    bits = entropy_bits(passphrase, bawei_order)
    if bits < 50:
        raise ValueError(f"weak_passphrase bits={bits:.1f}<50")
    dek = secrets.token_bytes(32)
    recovery = gen_recovery_code()
    vault = {
        "version": 1,
        "kdf": "scrypt-demo(production=argon2id)",
        "cipher": "hmac-demo(production=xchacha20-poly1305-libsodium)",
        "production_ready": PRODUCTION_READY,
        "switch": SWITCH_DEFAULT,
        "wraps": {},
        "entries": [],
    }
    for name, secret in (("pass", passphrase), ("recovery", norm_recovery(recovery))):
        salt = secrets.token_bytes(16)
        vault["wraps"][name] = {"salt": b64(salt),
                                "wrapped_dek": seal(derive_key(secret, salt), dek)}
    return vault, recovery, dek


def unlock(vault: dict, secret: str, via: str = "pass") -> bytes:
    if via not in ("pass", "recovery"):
        raise ValueError("unknown_via")  # 无第三条路：无后门
    w = vault["wraps"][via]
    s = norm_recovery(secret) if via == "recovery" else secret
    return unseal(derive_key(s, ub64(w["salt"])), w["wrapped_dek"])


def add_entry(vault: dict, dek: bytes, title: str, text: str, synthetic: bool) -> None:
    if not synthetic:
        raise ValueError("demo_refuses_real_secrets")  # 样机只收合成文本
    vault["entries"].append({"title": title, "synthetic": True,
                              "body": seal(dek, text.encode())})


def read_entry(vault: dict, dek: bytes, title: str) -> str:
    for e in vault["entries"]:
        if e["title"] == title:
            return unseal(dek, e["body"]).decode()
    raise KeyError(title)


def selftest() -> int:
    checks = []

    def ok(name, cond):
        checks.append((name, bool(cond)))

    pw = "合成口令-Example-2026!"
    vault, recovery, dek = create_vault(pw, bawei_order=True)
    ok("bawei_orders_40320", BAWEI_ORDERS == 40320)
    ok("bawei_bits~15.3", abs(math.log2(BAWEI_ORDERS) - 15.30) < 0.01)
    ok("weak_rejected", _raises(lambda: create_vault("abc123")))
    ok("switch_default_off", vault["switch"] == "off")
    ok("production_ready_false", vault["production_ready"] is False)
    add_entry(vault, dek, "合成条目", "synthetic-secret-text-合成", synthetic=True)
    ok("real_secret_refused", _raises(
        lambda: add_entry(vault, dek, "真", "x", synthetic=False)))
    ok("pass_unlock_same_dek", unlock(vault, pw) == dek)
    ok("roundtrip", read_entry(vault, dek, "合成条目") == "synthetic-secret-text-合成")
    ok("wrong_pass_rejected", _raises(lambda: unlock(vault, pw + "x")))
    ok("recovery_same_dek", unlock(vault, recovery, via="recovery") == dek)
    ok("recovery_lowercase_ok",
       unlock(vault, recovery.lower(), via="recovery") == dek)
    ok("no_backdoor_via", _raises(lambda: unlock(vault, pw, via="admin")))
    blob = json.dumps(vault, ensure_ascii=False)
    ok("no_plaintext_pass", pw not in blob)
    ok("no_plaintext_recovery", norm_recovery(recovery) not in blob.replace("-", ""))
    ok("no_plaintext_entry", "synthetic-secret-text" not in blob)
    tampered = json.loads(blob)
    ct = bytearray(ub64(tampered["entries"][0]["body"]["ct"]))
    ct[0] ^= 1
    tampered["entries"][0]["body"]["ct"] = b64(bytes(ct))
    ok("tamper_rejected", _raises(lambda: read_entry(tampered, dek, "合成条目")))
    # 改口令只重包 DEK：条目密文不动
    before = vault["entries"][0]["body"]["ct"]
    salt = secrets.token_bytes(16)
    vault["wraps"]["pass"] = {"salt": b64(salt),
                               "wrapped_dek": seal(derive_key(pw + "-new", salt), dek)}
    ok("rekey_entries_untouched", vault["entries"][0]["body"]["ct"] == before
       and unlock(vault, pw + "-new") == dek)
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(("PASS " if c else "FAIL ") + name)
    print(f"selftest ok pass={passed} fail={len(checks)-passed} "
          f"bawei_orders={BAWEI_ORDERS} switch=off production_ready=false sellable=0")
    return 0 if passed == len(checks) else 1


def _raises(fn) -> bool:
    try:
        fn()
        return False
    except Exception:
        return True


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    print("cipher_vault_proto demo-shape only; production=Argon2id+XChaCha20-Poly1305 "
          f"(libsodium) switch={SWITCH_DEFAULT} production_ready={PRODUCTION_READY} sellable={SELLABLE}")
