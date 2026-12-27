#!/usr/bin/env python3
"""时序堵死：常数时间比较 + 统一响应量子填充 + 未知用户假工作。

本地准备明标：未入本体、未部署、sellable=0、charging=false、真数未翻。
"""
import hashlib
import hmac
import math

DEFAULT_CONFIG = {
    "quantum_ms": 50,       # 响应时间向上填充到量子倍数（config 可改不写死）
    "min_ms": 100,          # 最小响应时间
    "max_ms": 5000,         # 超过判异常 fail-closed
    "dummy_rounds": 3,      # 未知用户假哈希轮数，与真路径同量级
}


def _cfg(config):
    c = dict(DEFAULT_CONFIG)
    if config:
        c.update(config)
    return c


def constant_time_equal(a, b):
    """常数时间比较：长度不同也走完整比较，不提前退出泄露前缀。"""
    if not isinstance(a, (str, bytes)) or not isinstance(b, (str, bytes)):
        return False
    ab = a.encode() if isinstance(a, str) else a
    bb = b.encode() if isinstance(b, str) else b
    # 先哈希定长，再 compare_digest，长度差不泄露
    return hmac.compare_digest(hashlib.sha256(ab).digest(),
                               hashlib.sha256(bb).digest())


def verify_secret(candidate, stored_hash_hex, config=None):
    """验秘密：只比哈希，常数时间；坏输入 fail-closed。"""
    if not isinstance(candidate, str) or not candidate:
        return {"ok": False, "reason": "bad_candidate"}
    if not isinstance(stored_hash_hex, str) or len(stored_hash_hex) != 64:
        return {"ok": False, "reason": "bad_stored"}
    digest = hashlib.sha256(candidate.encode()).hexdigest()
    return {"ok": constant_time_equal(digest, stored_hash_hex),
            "reason": "compared"}


def dummy_work(identifier, config=None):
    """未知用户假工作：与真路径同量级哈希，防枚举时序差。"""
    c = _cfg(config)
    rounds = c["dummy_rounds"]
    if not isinstance(rounds, int) or rounds <= 0:
        return {"ok": False, "reason": "bad_config"}
    data = str(identifier).encode()
    for _ in range(rounds):
        data = hashlib.sha256(data).digest()
    return {"ok": True, "rounds": rounds, "digest_prefix": data.hex()[:8]}


def pad_response(elapsed_ms, config=None):
    """响应填充：向上取整到量子倍数且不低于最小值，抹平快慢差。"""
    c = _cfg(config)
    if not isinstance(elapsed_ms, (int, float)) or isinstance(elapsed_ms, bool):
        return {"ok": False, "reason": "bad_elapsed"}
    if math.isnan(elapsed_ms) or math.isinf(elapsed_ms) or elapsed_ms < 0:
        return {"ok": False, "reason": "bad_elapsed"}
    if elapsed_ms > c["max_ms"]:
        return {"ok": False, "reason": "too_slow_anomaly"}
    quantum = c["quantum_ms"]
    if not isinstance(quantum, (int, float)) or quantum <= 0:
        return {"ok": False, "reason": "bad_config"}
    padded = max(c["min_ms"], math.ceil(elapsed_ms / quantum) * quantum)
    return {"ok": True, "padded_ms": padded,
            "wait_ms": padded - elapsed_ms}


def uniform_auth_response(user_exists, password_ok, elapsed_ms, config=None):
    """统一认证响应：存在/不存在、密码对/错，形状与填充时间一致。"""
    if not user_exists:
        dummy_work("unknown", config)
        verdict = False
    else:
        verdict = bool(password_ok)
    pad = pad_response(elapsed_ms, config)
    if not pad["ok"]:
        return {"ok": False, "reason": pad["reason"], "authenticated": False}
    return {"ok": True, "authenticated": verdict,
            "padded_ms": pad["padded_ms"], "shape": "uniform"}


def evolve(config=None):
    """变异试打：前缀猜测/长度探测/枚举/快慢差，全堵才 sealed。"""
    secret_hash = hashlib.sha256(b"correct-horse").hexdigest()
    attacks = []
    # 前缀逐字猜测：任一前缀都不该通过
    for prefix in ["c", "co", "correct", "correct-hors"]:
        attacks.append(verify_secret(prefix, secret_hash, config)["ok"])
    # 长度探测
    attacks.append(verify_secret("x" * 10000, secret_hash, config)["ok"])
    # 枚举：未知用户与密码错形状/填充一致
    r_unknown = uniform_auth_response(False, False, 12, config)
    r_wrong = uniform_auth_response(True, False, 12, config)
    enum_leak = (r_unknown["shape"] != r_wrong["shape"]
                 or r_unknown["padded_ms"] != r_wrong["padded_ms"]
                 or r_unknown["authenticated"] != r_wrong["authenticated"])
    attacks.append(enum_leak)
    # 快慢差：12ms 与 49ms 填充后同量子
    fast = pad_response(12, config)["padded_ms"]
    slow = pad_response(49, config)["padded_ms"]
    attacks.append(fast != slow)
    leaked = sum(1 for a in attacks if a)
    return {"sealed": leaked == 0, "leaked": leaked,
            "attacks": len(attacks), "lessons": [] if leaked == 0 else ["timing_leak"]}


def _selftest():
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    h = hashlib.sha256(b"s3cret").hexdigest()
    ck("correct secret passes", verify_secret("s3cret", h)["ok"])
    ck("wrong secret rejected", not verify_secret("s3creu", h)["ok"])
    ck("prefix rejected", not verify_secret("s3cre", h)["ok"])
    ck("empty candidate rejected", not verify_secret("", h)["ok"])
    ck("bad stored rejected", not verify_secret("s3cret", "zz")["ok"])
    ck("ct equal true", constant_time_equal("abc", "abc"))
    ck("ct equal false diff len", not constant_time_equal("abc", "abcd"))
    ck("ct bad type false", not constant_time_equal(None, "abc"))
    ck("dummy work runs", dummy_work("nobody")["ok"])
    ck("pad to quantum", pad_response(12)["padded_ms"] == 100)
    ck("pad above min", pad_response(130)["padded_ms"] == 150)
    ck("pad config quantum", pad_response(130, {"quantum_ms": 10, "min_ms": 0})["padded_ms"] == 130)
    ck("pad nan rejected", not pad_response(float("nan"))["ok"])
    ck("pad too slow anomaly", not pad_response(99999)["ok"])
    r1 = uniform_auth_response(False, False, 12)
    r2 = uniform_auth_response(True, False, 12)
    ck("enum uniform", r1["padded_ms"] == r2["padded_ms"] and r1["shape"] == r2["shape"])
    ck("auth ok path", uniform_auth_response(True, True, 12)["authenticated"])
    ev = evolve()
    ck("evolve sealed", ev["sealed"] and ev["leaked"] == 0)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(_selftest())
