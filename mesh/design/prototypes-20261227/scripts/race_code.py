#!/usr/bin/env python3
"""竞态堵死代码:漏洞自适应进化堵死(掌舵人2026-12-27令)。
竞态面:两个请求同时读同一余额/库存/开关,都判够、都落账,双花/超卖/重复开通;
TOCTOU 检查与使用之间状态被换;锁被他人释放、过期锁复活、旧版本覆盖新版本。
堵法:开关默认关fail-closed / CAS乐观锁(版本对版才写,写后版本+1) /
原子 check-and-set 单步完成不留窗口 / 锁带 owner+token+过期,非持有者不能释放 /
幂等键去重(同键同载荷只落一次,同键异载荷拒) / 余额扣减原子判够。
数值走config不写死。本地准备明标:未入本体、未部署,sellable=0 charging=false。"""
import hashlib, json, threading

def _hash(payload):
    return hashlib.sha256(json.dumps(payload, sort_keys=True,
                                     ensure_ascii=False).encode()).hexdigest()

class RaceGuard:
    def __init__(self, config=None):
        self.config = config or {}
        self.store = {}          # key -> {"value":.., "version":int}
        self.locks = {}          # key -> {"owner":.., "token":.., "expires":..}
        self.idempotent = {}     # idem_key -> payload_hash
        self.lessons = []
        self._mu = threading.Lock()   # 原子段:判+写同锁内,无TOCTOU窗口

    def _on(self):
        return self.config.get("race_guard_enabled") is True

    def put(self, key, value):
        with self._mu:
            cur = self.store.get(key)
            ver = (cur["version"] + 1) if cur else 1
            self.store[key] = {"value": value, "version": ver}
            return {"ok": True, "version": ver}

    def cas(self, key, expected_version, new_value):
        """比较并交换:版本不对版一律拒,旧读覆盖不了新写。"""
        if not self._on():
            return {"ok": False, "reason": "switch_off", "sellable": 0}
        with self._mu:
            cur = self.store.get(key)
            if cur is None:
                return {"ok": False, "reason": "missing_key"}
            if cur["version"] != expected_version:
                return {"ok": False, "reason": "version_conflict",
                        "current_version": cur["version"]}
            self.store[key] = {"value": new_value,
                               "version": cur["version"] + 1}
            return {"ok": True, "version": cur["version"] + 1}

    def debit(self, account, amount, idem_key):
        """原子扣减:判够+扣减+幂等登记同一步,双花堵死。"""
        if not self._on():
            return {"ok": False, "reason": "switch_off", "sellable": 0}
        if not isinstance(amount, (int, float)) or amount <= 0:
            return {"ok": False, "reason": "bad_amount"}
        if not idem_key:
            return {"ok": False, "reason": "missing_idem_key"}
        ph = _hash({"account": account, "amount": amount})
        with self._mu:
            prior = self.idempotent.get(idem_key)
            if prior is not None:
                if prior == ph:
                    return {"ok": True, "duplicate": True, "debited_once": True}
                return {"ok": False, "reason": "idem_key_reuse_tampered"}
            cur = self.store.get(account)
            if cur is None or not isinstance(cur["value"], (int, float)):
                return {"ok": False, "reason": "missing_account"}
            if cur["value"] < amount:
                return {"ok": False, "reason": "insufficient"}
            self.store[account] = {"value": cur["value"] - amount,
                                   "version": cur["version"] + 1}
            self.idempotent[idem_key] = ph
            return {"ok": True, "balance": cur["value"] - amount,
                    "version": cur["version"] + 1}

    def acquire(self, key, owner, token, now=0):
        if not self._on():
            return {"ok": False, "reason": "switch_off"}
        if not owner or not token:
            return {"ok": False, "reason": "missing_owner_token"}
        ttl = self.config.get("lock_ttl_seconds", 30)
        with self._mu:
            cur = self.locks.get(key)
            if cur and cur["expires"] > now:
                return {"ok": False, "reason": "locked",
                        "holder": cur["owner"]}
            self.locks[key] = {"owner": owner, "token": token,
                               "expires": now + ttl}
            return {"ok": True, "expires": now + ttl}

    def release(self, key, owner, token, now=0):
        """只有持有者带对token能释放;过期锁不能被旧持有者复活释放新锁。"""
        with self._mu:
            cur = self.locks.get(key)
            if cur is None:
                return {"ok": False, "reason": "no_lock"}
            if cur["owner"] != owner or cur["token"] != token:
                return {"ok": False, "reason": "not_holder"}
            if cur["expires"] <= now:
                return {"ok": False, "reason": "lock_expired_stale_release"}
            del self.locks[key]
            return {"ok": True}

    def evolve(self):
        """变异竞态进化试打:双花/旧版本覆盖/抢锁/冒释放/幂等篡改全堵才封死。"""
        g = RaceGuard({**self.config, "race_guard_enabled": True})
        g.put("acct", 100)
        variants = []
        def rec(name, blocked):
            variants.append({"variant": name, "blocked": bool(blocked)})
            if not blocked:
                self.lessons.append({"leak": name})
        r1 = g.debit("acct", 80, "k1")
        r2 = g.debit("acct", 80, "k2")          # 第二笔同时扣:余额只剩20
        rec("double_spend", r1["ok"] and not r2["ok"]
            and g.store["acct"]["value"] == 20)
        r3 = g.debit("acct", 80, "k1")          # 同幂等键重发:不重复扣
        rec("idem_replay_no_double", r3.get("duplicate")
            and g.store["acct"]["value"] == 20)
        r4 = g.debit("acct", 10, "k1")          # 同键异载荷
        rec("idem_tamper", not r4["ok"])
        g.put("doc", "v1"); ver = g.store["doc"]["version"]
        a = g.cas("doc", ver, "A"); b = g.cas("doc", ver, "B")
        rec("stale_cas_overwrite", a["ok"] and not b["ok"]
            and g.store["doc"]["value"] == "A")
        l1 = g.acquire("res", "alice", "t1", now=0)
        l2 = g.acquire("res", "bob", "t2", now=1)
        rec("lock_steal", l1["ok"] and not l2["ok"])
        rec("release_by_other", not g.release("res", "bob", "t2", now=2)["ok"])
        rec("release_wrong_token",
            not g.release("res", "alice", "wrong", now=2)["ok"])
        ttl = g.config.get("lock_ttl_seconds", 30)
        l3 = g.acquire("res", "bob", "t3", now=ttl + 1)   # 过期后可接管
        rec("expired_takeover_ok", l3["ok"])
        rec("stale_holder_release_new_lock",
            not g.release("res", "alice", "t1", now=ttl + 2)["ok"])
        sealed = all(v["blocked"] for v in variants)
        return {"sealed": sealed, "variants": variants,
                "sellable": 0, "charging": False}

def selftest():
    n = [0]
    def ck(cond):
        assert cond; n[0] += 1
    off = RaceGuard(); off.put("a", 10)
    ck(not off.debit("a", 1, "x")["ok"])                    # 默认关
    ck(not off.cas("a", 1, 5)["ok"])
    g = RaceGuard({"race_guard_enabled": True, "lock_ttl_seconds": 10})
    g.put("acct", 100)
    ck(g.debit("acct", 30, "k1")["balance"] == 70)
    ck(g.debit("acct", 30, "k1").get("duplicate"))          # 幂等不双扣
    ck(g.store["acct"]["value"] == 70)
    ck(not g.debit("acct", 31, "k1")["ok"])                 # 同键异载荷
    ck(not g.debit("acct", 71, "k2")["ok"])                 # 余额不够
    ck(not g.debit("acct", -5, "k3")["ok"])                 # 负数
    ck(not g.debit("acct", 5, "")["ok"])                    # 缺幂等键
    ck(not g.debit("ghost", 5, "k4")["ok"])                 # 无账户
    g.put("doc", "v1"); v = g.store["doc"]["version"]
    ck(g.cas("doc", v, "v2")["ok"])
    ck(not g.cas("doc", v, "v3-stale")["ok"])               # 旧版本拒
    ck(g.store["doc"]["value"] == "v2")
    ck(not g.cas("ghost", 1, "x")["ok"])
    ck(g.acquire("r", "alice", "t1", now=0)["ok"])
    ck(not g.acquire("r", "bob", "t2", now=1)["ok"])        # 抢锁拒
    ck(not g.release("r", "bob", "t2", now=1)["ok"])        # 他人释放拒
    ck(g.release("r", "alice", "t1", now=2)["ok"])
    ck(g.acquire("r", "alice", "t1", now=3)["ok"])
    ck(g.acquire("r", "bob", "t3", now=14)["ok"])           # 过期接管(ttl10)
    ck(not g.release("r", "alice", "t1", now=15)["ok"])     # 旧持有者拒
    ev = g.evolve()
    ck(ev["sealed"] and all(v["blocked"] for v in ev["variants"]))
    ck(ev["sellable"] == 0 and ev["charging"] is False)
    print(f"race_code selftest {n[0]}/{n[0]} sealed={ev['sealed']} "
          f"variants={len(ev['variants'])} sellable=0 charging=false")
    return n[0]

if __name__ == "__main__":
    selftest()
