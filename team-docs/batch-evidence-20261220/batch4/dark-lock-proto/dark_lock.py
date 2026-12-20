"""暗语锁最小原型: scrypt口令派生 + ChaCha20(openssl) + HMAC-SHA256 EtM.
设计正本: Argon2id+XChaCha20-Poly1305成熟库; 本机无argon2/nacl/cryptography,
原型以stdlib scrypt+openssl ChaCha20替代验证流程, 生产换成熟库锁芯, 不手写原语.
DEK双槽: 口令槽 + 恢复码槽, 无云端后门.
"""
import hashlib, hmac, os, json, base64, subprocess, secrets

def _derive(passphrase: str, salt: bytes) -> bytes:
    return hashlib.scrypt(passphrase.encode(), salt=salt, n=2**14, r=8, p=1, dklen=64)

def _chacha20(key: bytes, nonce: bytes, data: bytes) -> bytes:
    # openssl chacha20: key 32B hex, iv 16B hex (counter||nonce)
    iv = b"\x00\x00\x00\x00" + nonce
    p = subprocess.run(["openssl","enc","-chacha20","-K",key.hex(),"-iv",iv.hex()],
                       input=data, capture_output=True, check=True)
    return p.stdout

def _wrap(dek: bytes, passphrase: str) -> dict:
    salt = os.urandom(16); nonce = os.urandom(12)
    km = _derive(passphrase, salt)
    ct = _chacha20(km[:32], nonce, dek)
    tag = hmac.new(km[32:], salt+nonce+ct, hashlib.sha256).hexdigest()
    return {"salt":base64.b64encode(salt).decode(),"nonce":base64.b64encode(nonce).decode(),
            "ct":base64.b64encode(ct).decode(),"tag":tag}

def _unwrap(slot: dict, passphrase: str) -> bytes:
    salt = base64.b64decode(slot["salt"]); nonce = base64.b64decode(slot["nonce"])
    ct = base64.b64decode(slot["ct"])
    km = _derive(passphrase, salt)
    tag = hmac.new(km[32:], salt+nonce+ct, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(tag, slot["tag"]):
        raise ValueError("口令错误, 拒绝解锁")
    return _chacha20(km[:32], nonce, ct)

def create_vault(passphrase: str, plaintext: str) -> tuple[dict, str]:
    if not passphrase:
        raise ValueError("口令不能为空")
    dek = os.urandom(32)
    recovery = "-".join(secrets.token_hex(2).upper() for _ in range(6))
    nonce = os.urandom(12)
    ct = _chacha20(dek, nonce, plaintext.encode())
    tag = hmac.new(hashlib.sha256(dek+b"mac").digest(), nonce+ct, hashlib.sha256).hexdigest()
    vault = {"v":1,"slots":{"passphrase":_wrap(dek,passphrase),"recovery":_wrap(dek,recovery)},
             "nonce":base64.b64encode(nonce).decode(),"ct":base64.b64encode(ct).decode(),"tag":tag}
    return vault, recovery

def open_vault(vault: dict, passphrase: str = None, recovery: str = None) -> str:
    if recovery:
        dek = _unwrap(vault["slots"]["recovery"], recovery)
    else:
        dek = _unwrap(vault["slots"]["passphrase"], passphrase)
    nonce = base64.b64decode(vault["nonce"]); ct = base64.b64decode(vault["ct"])
    tag = hmac.new(hashlib.sha256(dek+b"mac").digest(), nonce+ct, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(tag, vault["tag"]):
        raise ValueError("密文被篡改, 拒绝")
    return _chacha20(dek, nonce, ct).decode()

if __name__ == "__main__":
    v, rec = create_vault("八维口诀-示例短语", "保险柜里的秘密文字")
    print("恢复码(只显示一次):", rec)
    print("口令解锁:", open_vault(v, passphrase="八维口诀-示例短语"))
    print("恢复码解锁:", open_vault(v, recovery=rec))
