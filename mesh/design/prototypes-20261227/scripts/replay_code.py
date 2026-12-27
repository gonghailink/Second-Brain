#!/usr/bin/env python3
"""重放堵死代码:漏洞自适应进化堵死(掌舵人2026-12-27令)。
重放攻击面:同一请求/令牌/事件被截获后原样或变异重发,骗重复落账/重复开通。
堵法五闸:开关默认关fail-closed / nonce一次用(按用户域) / 时间窗+时钟偏移 /
序号单调递增(回滚拒) / 事件id全局去重幂等。载荷哈希绑定nonce,换载荷同nonce拒。
进化面:变异候选(原样/换载荷/改时间/序号回滚/跨用户)逐一试打,全堵才封死,
教训入账遗传;任一变异漏过=漏洞未堵死,不冒充。数值走config不写死。
本地准备明标:未入本体、未部署,sellable=0 charging=false,真数未翻。"""
import hashlib, json

def payload_hash(payload):
    return hashlib.sha256(json.dumps(payload, sort_keys=True,
                                     ensure_ascii=False).encode()).hexdigest()

class ReplayGuard:
    def __init__(self, config=None):
        self.config = config or {}
        self.seen_nonces = {}   # (user, nonce) -> payload_hash
        self.seen_events = set()
        self.last_seq = {}      # user -> 最大已接受序号
        self.lessons = []       # 进化教训账 append-only

    def check(self, req, now=0):
        if not self.config.get("replay_guard_enabled"):
            return {"ok": False, "reason": "switch_off", "sellable": 0}
        user, nonce, eid = req.get("user"), req.get("nonce"), req.get("id")
        ts, seq = req.get("ts"), req.get("seq")
        if not user or not nonce or not eid or ts is None or seq is None:
            return {"ok": False, "reason": "missing_fields"}
        window = self.config.get("window_seconds", 300)
        skew = self.config.get("max_skew_seconds", 60)
        if now - ts > window:
            return {"ok": False, "reason": "expired"}
        if ts - now > skew:
            return {"ok": False, "reason": "future_ts"}
        if eid in self.seen_events:
            return {"ok": False, "reason": "duplicate_event"}
        ph = payload_hash(req.get("payload") or {})
        prior = self.seen_nonces.get((user, nonce))
        if prior is not None:
            return {"ok": False,
                    "reason": "nonce_replay" if prior == ph else "nonce_reuse_tampered"}
        if seq <= self.last_seq.get(user, -1):
            return {"ok": False, "reason": "seq_rollback"}
        # 全闸过才登记(先登记后放行,防并发重放窗口)
        self.seen_events.add(eid)
        self.seen_nonces[(user, nonce)] = ph
        self.last_seq[user] = seq
        return {"ok": True, "ledgered_once": True}

    def evolve(self, valid_req, now=0):
        """变异重放进化试打:有效请求先过,再逐变异重打,全堵才封死。"""
        first = self.check(dict(valid_req), now=now)
        if not first["ok"]:
            return {"sealed": False, "reason": "base_rejected", "variants": []}
        variants = []
        def mut(name, **kw):
            r = dict(valid_req); r.update(kw); return (name, r)
        cands = [
            mut("exact_replay"),
            mut("new_event_same_nonce", id=valid_req["id"] + "-b",
                seq=valid_req["seq"] + 1),
            mut("tampered_payload", id=valid_req["id"] + "-c",
                seq=valid_req["seq"] + 1, payload={"amount": 999999}),
            mut("seq_rollback", id=valid_req["id"] + "-d",
                nonce=valid_req["nonce"] + "-d", seq=valid_req["seq"]),
            mut("expired", id=valid_req["id"] + "-e",
                nonce=valid_req["nonce"] + "-e", seq=valid_req["seq"] + 1,
                ts=now - self.config.get("window_seconds", 300) - 1),
            mut("future", id=valid_req["id"] + "-f",
                nonce=valid_req["nonce"] + "-f", seq=valid_req["seq"] + 1,
                ts=now + self.config.get("max_skew_seconds", 60) + 1),
        ]
        for name, r in cands:
            res = self.check(r, now=now)
            variants.append({"variant": name, "blocked": not res["ok"],
                             "reason": res.get("reason")})
            if res["ok"]:
                self.lessons.append({"leak": name, "at_seq": valid_req["seq"]})
        sealed = all(v["blocked"] for v in variants)
        return {"sealed": sealed, "variants": variants,
                "lessons": list(self.lessons)}

def selftest():
    g = ReplayGuard({"replay_guard_enabled": True})
    t = []
    base = {"id": "e1", "user": "u1", "nonce": "n1", "ts": 1000, "seq": 1,
            "payload": {"kind": "paid", "tier": "entry"}}
    t.append(g.check(dict(base), now=1000)["ok"])                       # 首发过
    t.append(not g.check(dict(base), now=1000)["ok"])                   # 原样重放拒
    t.append(g.check({**base, "id": "e2", "nonce": "n2", "seq": 2},
                     now=1001)["ok"])                                   # 新请求过
    t.append(g.check({**base, "id": "e3", "nonce": "n1", "seq": 3},
                     now=1002)["reason"] == "nonce_replay")             # 同nonce拒
    t.append(g.check({**base, "id": "e4", "nonce": "n2", "seq": 3,
                      "payload": {"amount": 1}},
                     now=1002)["reason"] == "nonce_reuse_tampered")     # 换载荷拒
    t.append(g.check({**base, "id": "e5", "nonce": "n5", "seq": 2},
                     now=1003)["reason"] == "seq_rollback")             # 序号回滚拒
    t.append(g.check({**base, "id": "e6", "nonce": "n6", "seq": 3,
                      "ts": 1000 - 301}, now=1000)["reason"] == "expired")
    t.append(g.check({**base, "id": "e7", "nonce": "n7", "seq": 3,
                      "ts": 1000 + 61}, now=1000)["reason"] == "future_ts")
    t.append(g.check({**base, "id": "e8", "user": "u2", "nonce": "n1",
                      "seq": 1}, now=1004)["ok"])                       # 跨用户nonce域隔离
    t.append(not ReplayGuard({}).check(dict(base), now=1000)["ok"])     # 开关关fail-closed
    t.append(not g.check({"id": "e9"}, now=1000)["ok"])                 # 缺字段拒
    # 配置不写死:改窗口逻辑不变
    g2 = ReplayGuard({"replay_guard_enabled": True, "window_seconds": 10})
    t.append(g2.check({**base, "ts": 989}, now=1000)["reason"] == "expired")
    # 进化变异试打:六变异全堵封死
    g3 = ReplayGuard({"replay_guard_enabled": True})
    ev = g3.evolve({**base, "id": "v1", "nonce": "vn1", "seq": 10, "ts": 2000},
                   now=2000)
    t.append(ev["sealed"] and len(ev["variants"]) == 6
             and all(v["blocked"] for v in ev["variants"]))
    t.append(ev["lessons"] == [])                                       # 无漏不记假教训
    print(f"selftest {sum(t)}/{len(t)} sellable=0 charging=false")
    return all(t)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
