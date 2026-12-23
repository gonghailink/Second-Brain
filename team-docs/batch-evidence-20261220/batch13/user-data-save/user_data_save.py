"""用户数据保存接口样机 (batch13 第4线).

口径 (2026-12-19 定版):
- 用户数据存用户层: GitHub 私仓或网盘 (R2 用户层), 统一 save/read/export/delete 接口
- 加密存储, 钥匙在用户层 (口令派生, 平台不存钥匙), 平台盲存只见密文+元数据
- 数据主权在用户, 管理员不可看他人原始数据; 管理员亲用同路 (管理员=普通用户_id)
- 本地样机未部署; 生产须换 AES-256-GCM 成熟库 (本机无 cryptography,
  样机以 stdlib scrypt + HMAC-SHA256 keystream EtM 验证流程, 勿上生产)
"""
import hashlib, hmac, json, os, re, secrets, time

_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
_USER = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")

class SaveError(Exception): pass
class PermissionDenied(SaveError): pass

# ---- 可插拔后端: 生产接 GitHub 私仓 / R2 网盘, 样机本地目录 + 内存 ----
class LocalStore:
    """模拟用户层存储 (GitHub 私仓/R2 的本地替身): root/<user>/<name>.blob"""
    name = "local-user-layer"
    def __init__(self, root): self.root = root
    def _p(self, user, name): return os.path.join(self.root, user, name + ".blob")
    def put(self, user, name, blob):
        p = self._p(user, name); os.makedirs(os.path.dirname(p), exist_ok=True)
        tmp = p + ".tmp"
        with open(tmp, "wb") as f: f.write(blob)
        os.replace(tmp, p)
    def get(self, user, name):
        try:
            with open(self._p(user, name), "rb") as f: return f.read()
        except FileNotFoundError: return None
    def delete(self, user, name):
        try: os.remove(self._p(user, name)); return True
        except FileNotFoundError: return False
    def list(self, user):
        d = os.path.join(self.root, user)
        if not os.path.isdir(d): return []
        return sorted(f[:-5] for f in os.listdir(d) if f.endswith(".blob"))

class MemoryStore:
    name = "memory"
    def __init__(self): self.d = {}
    def put(self, user, name, blob): self.d[(user, name)] = blob
    def get(self, user, name): return self.d.get((user, name))
    def delete(self, user, name): return self.d.pop((user, name), None) is not None
    def list(self, user): return sorted(n for (u, n) in self.d if u == user)

# ---- 加密: 口令 scrypt 派生, 平台不存钥匙 ----
def _derive(passphrase, salt):
    if not passphrase: raise SaveError("empty passphrase")
    return hashlib.scrypt(passphrase.encode(), salt=salt, n=2**14, r=8, p=1, dklen=64)

def _keystream(key, nonce, n):
    out, ctr = b"", 0
    while len(out) < n:
        out += hmac.new(key, nonce + ctr.to_bytes(4, "big"), hashlib.sha256).digest()
        ctr += 1
    return out[:n]

def _encrypt(passphrase, data: bytes) -> bytes:
    salt, nonce = secrets.token_bytes(16), secrets.token_bytes(16)
    dk = _derive(passphrase, salt); enc_key, mac_key = dk[:32], dk[32:]
    ct = bytes(a ^ b for a, b in zip(data, _keystream(enc_key, nonce, len(data))))
    tag = hmac.new(mac_key, salt + nonce + ct, hashlib.sha256).digest()
    header = json.dumps({"v": 1, "alg": "scrypt+hmac-stream-etm-prototype",
                         "salt": salt.hex(), "nonce": nonce.hex(), "tag": tag.hex(),
                         "plain_len": len(data), "saved_at": int(time.time())}).encode()
    return len(header).to_bytes(4, "big") + header + ct

def _decrypt(passphrase, blob: bytes) -> bytes:
    hlen = int.from_bytes(blob[:4], "big")
    h = json.loads(blob[4:4 + hlen]); ct = blob[4 + hlen:]
    salt, nonce = bytes.fromhex(h["salt"]), bytes.fromhex(h["nonce"])
    dk = _derive(passphrase, salt); enc_key, mac_key = dk[:32], dk[32:]
    tag = hmac.new(mac_key, salt + nonce + ct, hashlib.sha256).digest()
    if not hmac.compare_digest(tag.hex(), h["tag"]):
        raise SaveError("decrypt failed: wrong passphrase or tampered")
    return bytes(a ^ b for a, b in zip(ct, _keystream(enc_key, nonce, len(ct))))

class UserDataSave:
    """统一接口. actor 必须 == owner 才能存取; 管理员无跨用户特权 (亲用同路)."""
    def __init__(self, store): self.store = store

    def _check(self, actor, owner, name=None):
        if not _USER.match(owner or ""): raise SaveError("bad user id")
        if actor != owner:
            raise PermissionDenied("platform/admin cannot access another user's raw data")
        if name is not None and not _NAME.match(name or ""):
            raise SaveError("bad name (path traversal rejected)")

    def save(self, actor, owner, name, data: bytes, passphrase):
        self._check(actor, owner, name)
        if not isinstance(data, (bytes, bytearray)): raise SaveError("data must be bytes")
        blob = _encrypt(passphrase, bytes(data))
        self.store.put(owner, name, blob)
        return self._meta(owner, name, blob)

    def read(self, actor, owner, name, passphrase) -> bytes:
        self._check(actor, owner, name)
        blob = self.store.get(owner, name)
        if blob is None: raise SaveError("not found")
        return _decrypt(passphrase, blob)

    def export(self, actor, owner, passphrase) -> dict:
        """导出全部明文 (用户主权: 可带走). 返回 {name: bytes}."""
        self._check(actor, owner)
        return {n: self.read(actor, owner, n, passphrase) for n in self.store.list(owner)}

    def delete(self, actor, owner, name) -> bool:
        self._check(actor, owner, name)
        return self.store.delete(owner, name)

    def list(self, actor, owner):
        """元数据清单: 平台可见面只有名字/密文大小/哈希, 无明文."""
        self._check(actor, owner)
        return [self._meta(owner, n, self.store.get(owner, n)) for n in self.store.list(owner)]

    def _meta(self, owner, name, blob):
        return {"owner": owner, "name": name, "backend": self.store.name,
                "cipher_bytes": len(blob),
                "cipher_sha256": hashlib.sha256(blob).hexdigest()}
