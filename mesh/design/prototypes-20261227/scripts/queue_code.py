#!/usr/bin/env python3
"""Job-queue abuse defence: bounded, fair, poison-proof in-memory queue.

Local preparation only. Untrusted producers cannot flood the queue,
starve other tenants, replay jobs, steal acks, or loop a poison job
forever. Every limit comes from config; nothing is hard-coded.
"""
import hashlib
import json
import re
import secrets

TENANT_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$")
KEY_RE = re.compile(r"^[A-Za-z][A-Za-z0-9_.-]{0,63}$")
DEFAULT_CONFIG = {
    "enabled": True,
    "max_depth": 1000,
    "max_per_tenant": 100,
    "max_payload_bytes": 16384,
    "max_retries": 3,
    "visibility_timeout_s": 30,
    "base_backoff_s": 1,
    "max_backoff_s": 60,
    "max_delay_s": 3600,
    "max_priority": 10,
    "aging_interval_s": 60,
    "allowed_job_types": ["email.send", "report.build", "data.sync"],
}
_INT_KEYS = ("max_depth", "max_per_tenant", "max_payload_bytes", "max_retries",
             "visibility_timeout_s", "base_backoff_s", "max_backoff_s",
             "max_delay_s", "max_priority", "aging_interval_s")


class QueueRejected(ValueError):
    pass


def _cfg(config):
    cfg = dict(DEFAULT_CONFIG)
    if config is not None:
        if not isinstance(config, dict):
            raise QueueRejected("bad_config")
        cfg.update(config)
    if cfg.get("enabled") is not True:
        raise QueueRejected("disabled_fail_closed")
    for k in _INT_KEYS:
        if not isinstance(cfg[k], int) or isinstance(cfg[k], bool) or cfg[k] <= 0:
            raise QueueRejected("bad_config")
    if cfg["max_per_tenant"] > cfg["max_depth"]:
        raise QueueRejected("bad_config")
    types = cfg["allowed_job_types"]
    if not isinstance(types, (list, tuple)) or not types or \
            not all(isinstance(t, str) and KEY_RE.match(t) for t in types):
        raise QueueRejected("bad_config")
    cfg["allowed_job_types"] = tuple(types)
    return cfg


class SecureQueue:
    def __init__(self, config=None):
        self.cfg = _cfg(config)
        self.jobs = {}          # id -> job dict
        self.dedup = {}         # (tenant, idem_key) -> (job_id, payload_hash)
        self.dead = []          # dead-letter job ids, in order
        self.seq = 0

    # -- producer side -------------------------------------------------
    def enqueue(self, tenant, job_type, payload, idempotency_key,
                priority=0, delay_s=0, now=0):
        cfg = self.cfg
        if not isinstance(tenant, str) or not TENANT_RE.match(tenant):
            raise QueueRejected("bad_tenant")
        if job_type not in cfg["allowed_job_types"]:
            raise QueueRejected("job_type_not_allowed")
        if not isinstance(payload, dict) or not all(
                isinstance(k, str) and KEY_RE.match(k) and
                (v is None or isinstance(v, (bool, int, float, str)))
                for k, v in payload.items()):
            raise QueueRejected("bad_payload")
        blob = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()
        if len(blob) > cfg["max_payload_bytes"]:
            raise QueueRejected("payload_too_large")
        if not isinstance(idempotency_key, str) or not (1 <= len(idempotency_key) <= 128):
            raise QueueRejected("bad_idempotency_key")
        if not isinstance(priority, int) or isinstance(priority, bool) or \
                not (0 <= priority <= cfg["max_priority"]):
            raise QueueRejected("bad_priority")
        if not isinstance(delay_s, (int, float)) or isinstance(delay_s, bool) or \
                not (0 <= delay_s <= cfg["max_delay_s"]):
            raise QueueRejected("bad_delay")
        digest = hashlib.sha256(blob).hexdigest()
        prior = self.dedup.get((tenant, idempotency_key))
        if prior is not None:
            if prior[1] != digest:
                raise QueueRejected("idempotency_conflict")
            return {"job_id": prior[0], "duplicate": True}   # replay: no second job
        live = [j for j in self.jobs.values() if j["state"] in ("ready", "inflight")]
        if len(live) >= cfg["max_depth"]:
            raise QueueRejected("queue_full_backpressure")
        if sum(1 for j in live if j["tenant"] == tenant) >= cfg["max_per_tenant"]:
            raise QueueRejected("tenant_quota_exceeded")
        self.seq += 1
        job_id = f"job-{self.seq}"
        self.jobs[job_id] = {
            "id": job_id, "tenant": tenant, "type": job_type, "payload": dict(payload),
            "priority": priority, "seq": self.seq, "state": "ready", "attempts": 0,
            "enqueued_at": now, "visible_at": now + delay_s,
            "worker": None, "ack_token": None, "deadline": None,
        }
        self.dedup[(tenant, idempotency_key)] = (job_id, digest)
        return {"job_id": job_id, "duplicate": False}

    # -- consumer side -------------------------------------------------
    def _effective_priority(self, job, now):
        waited = max(0, now - job["enqueued_at"])
        bonus = int(waited // self.cfg["aging_interval_s"])
        return min(job["priority"] + bonus, self.cfg["max_priority"] + bonus)

    def dequeue(self, worker, now=0):
        if not isinstance(worker, str) or not TENANT_RE.match(worker):
            raise QueueRejected("bad_worker")
        self.requeue_expired(now)
        ready = [j for j in self.jobs.values()
                 if j["state"] == "ready" and j["visible_at"] <= now]
        if not ready:
            return None
        # Aging lifts long-waiting low-priority jobs: no starvation.
        job = max(ready, key=lambda j: (self._effective_priority(j, now), -j["seq"]))
        job["state"] = "inflight"
        job["attempts"] += 1
        job["worker"] = worker
        job["ack_token"] = secrets.token_hex(16)
        job["deadline"] = now + self.cfg["visibility_timeout_s"]
        return {"job_id": job["id"], "type": job["type"], "payload": dict(job["payload"]),
                "attempt": job["attempts"], "ack_token": job["ack_token"]}

    def _owned(self, job_id, worker, ack_token, now):
        job = self.jobs.get(job_id)
        if job is None or job["state"] != "inflight":
            raise QueueRejected("not_inflight")
        if job["worker"] != worker or not isinstance(ack_token, str) or \
                not secrets.compare_digest(job["ack_token"] or "", ack_token):
            raise QueueRejected("ack_not_owned")
        if now > job["deadline"]:
            raise QueueRejected("visibility_expired")
        return job

    def ack(self, job_id, worker, ack_token, now=0):
        job = self._owned(job_id, worker, ack_token, now)
        job["state"] = "done"
        job["ack_token"] = None
        return {"job_id": job_id, "state": "done"}

    def nack(self, job_id, worker, ack_token, now=0):
        job = self._owned(job_id, worker, ack_token, now)
        job["ack_token"] = None
        job["worker"] = None
        if job["attempts"] > self.cfg["max_retries"]:
            job["state"] = "dead"          # poison job: dead-letter, never loops
            self.dead.append(job_id)
            return {"job_id": job_id, "state": "dead"}
        backoff = min(self.cfg["max_backoff_s"],
                      self.cfg["base_backoff_s"] * (2 ** (job["attempts"] - 1)))
        jitter = (job["seq"] * 2654435761 % 1000) / 1000.0   # deterministic spread
        job["state"] = "ready"
        job["visible_at"] = now + backoff + jitter
        return {"job_id": job_id, "state": "ready", "visible_at": job["visible_at"]}

    def requeue_expired(self, now=0):
        moved = 0
        for job in self.jobs.values():
            if job["state"] == "inflight" and now > job["deadline"]:
                job["ack_token"] = None
                job["worker"] = None
                if job["attempts"] > self.cfg["max_retries"]:
                    job["state"] = "dead"
                    self.dead.append(job["id"])
                else:
                    job["state"] = "ready"
                    job["visible_at"] = now
                moved += 1
        return moved

    def stats(self):
        out = {"ready": 0, "inflight": 0, "done": 0, "dead": 0}
        for j in self.jobs.values():
            if j["state"] in out:
                out[j["state"]] += 1
        out["sellable"] = 0
        out["charging"] = False
        return out


def evolve(config=None):
    """Mutation attacks: flood, replay, ack theft, poison loop, starvation."""
    cfg = dict(config or {}, max_depth=20, max_per_tenant=5, max_retries=2,
               visibility_timeout_s=10, aging_interval_s=10)
    leaked = 0
    attacks = 0
    q = SecureQueue(cfg)
    # 1. One tenant floods: quota stops it, other tenant still gets in.
    attacks += 1
    for i in range(30):
        try:
            q.enqueue("evil", "email.send", {"n": i}, f"flood-{i}", now=0)
        except QueueRejected:
            pass
    try:
        q.enqueue("good", "email.send", {"n": 1}, "good-1", now=0)
    except QueueRejected:
        leaked += 1
    if sum(1 for j in q.jobs.values() if j["tenant"] == "evil") > 5:
        leaked += 1
    # 2. Replay same idempotency key: one job only; changed payload conflicts.
    attacks += 1
    q2 = SecureQueue(cfg)
    a = q2.enqueue("t1", "email.send", {"n": 1}, "k1", now=0)
    b = q2.enqueue("t1", "email.send", {"n": 1}, "k1", now=0)
    if not b["duplicate"] or a["job_id"] != b["job_id"] or len(q2.jobs) != 1:
        leaked += 1
    try:
        q2.enqueue("t1", "email.send", {"n": 2}, "k1", now=0)
        leaked += 1
    except QueueRejected:
        pass
    # 3. Ack theft: wrong worker / wrong token cannot complete a job.
    attacks += 1
    got = q2.dequeue("w1", now=0)
    for worker, token in (("w2", got["ack_token"]), ("w1", "0" * 32), ("w1", None)):
        try:
            q2.ack(got["job_id"], worker, token, now=1)
            leaked += 1
        except QueueRejected:
            pass
    # 4. Poison job: bounded retries then dead-letter, never loops forever.
    attacks += 1
    q3 = SecureQueue(cfg)
    q3.enqueue("t1", "report.build", {"x": 1}, "poison", now=0)
    now = 0
    for _ in range(20):
        got = q3.dequeue("w1", now=now)
        if got is None:
            now += 100
            continue
        r = q3.nack(got["job_id"], "w1", got["ack_token"], now=now)
        now = r.get("visible_at", now) + 1
        if r["state"] == "dead":
            break
    if q3.stats()["dead"] != 1 or q3.dequeue("w1", now=now + 10000) is not None:
        leaked += 1
    # 5. Starvation: aged low-priority job beats fresh high-priority job.
    attacks += 1
    q4 = SecureQueue(cfg)
    low = q4.enqueue("t1", "data.sync", {"n": "low"}, "low", priority=0, now=0)
    q4.enqueue("t1", "data.sync", {"n": "high"}, "high", priority=5, now=100)
    if q4.dequeue("w1", now=100)["job_id"] != low["job_id"]:
        leaked += 1
    # 6. Structural abuse rejected: oversize, bad type, huge delay/priority.
    for args in [
        ("t1", "email.send", {"blob": "x" * 99999}, "big"),
        ("t1", "shell.exec", {"cmd": "id"}, "shell"),
        ("t1", "email.send", {"nested": {"a": 1}}, "nested"),
        ("bad tenant!", "email.send", {"n": 1}, "bt"),
    ]:
        attacks += 1
        try:
            SecureQueue(cfg).enqueue(*args, now=0)
            leaked += 1
        except QueueRejected:
            pass
    for kwargs in ({"priority": 999}, {"delay_s": 999999}, {"priority": True}):
        attacks += 1
        try:
            SecureQueue(cfg).enqueue("t1", "email.send", {"n": 1}, "kw", now=0, **kwargs)
            leaked += 1
        except QueueRejected:
            pass
    return {"sealed": leaked == 0, "leaked": leaked, "attacks": attacks}


def _raises(fn):
    try:
        fn()
        return False
    except QueueRejected:
        return True


def selftest():
    checks = []
    def ok(name, cond):
        checks.append((name, bool(cond)))

    q = SecureQueue()
    r = q.enqueue("alice", "email.send", {"to": "a@example.com"}, "k1", now=0)
    ok("enqueue_ok", not r["duplicate"])
    got = q.dequeue("w1", now=0)
    ok("dequeue_payload", got["payload"]["to"] == "a@example.com" and got["attempt"] == 1)
    ok("ack_owner_ok", q.ack(got["job_id"], "w1", got["ack_token"], now=1)["state"] == "done")
    ok("empty_dequeue_none", q.dequeue("w1", now=1) is None)
    q2 = SecureQueue({"max_depth": 2, "max_per_tenant": 2})
    q2.enqueue("a", "email.send", {"n": 1}, "1", now=0)
    q2.enqueue("b", "email.send", {"n": 2}, "2", now=0)
    ok("depth_backpressure", _raises(lambda: q2.enqueue("c", "email.send", {"n": 3}, "3", now=0)))
    q3 = SecureQueue({"max_per_tenant": 1})
    q3.enqueue("a", "email.send", {"n": 1}, "1", now=0)
    ok("tenant_quota", _raises(lambda: q3.enqueue("a", "email.send", {"n": 2}, "2", now=0)))
    ok("quota_config_not_hardcoded",
       SecureQueue({"max_per_tenant": 5}).enqueue("a", "email.send", {"n": 1}, "1", now=0)["job_id"])
    ok("dedup_replay", q.enqueue("alice", "email.send", {"to": "a@example.com"}, "k1", now=5)["duplicate"])
    ok("dedup_conflict_rejected",
       _raises(lambda: q.enqueue("alice", "email.send", {"to": "b@example.com"}, "k1", now=5)))
    ok("oversize_rejected", _raises(lambda: SecureQueue().enqueue(
        "a", "email.send", {"blob": "x" * 99999}, "big", now=0)))
    ok("job_type_whitelist", _raises(lambda: SecureQueue().enqueue(
        "a", "shell.exec", {"cmd": "id"}, "s", now=0)))
    ok("disabled_fail_closed", _raises(lambda: SecureQueue({"enabled": False})))
    ok("bad_config_rejected", _raises(lambda: SecureQueue({"max_depth": 0})))
    q4 = SecureQueue({"visibility_timeout_s": 10})
    q4.enqueue("a", "email.send", {"n": 1}, "1", now=0)
    g4 = q4.dequeue("w1", now=0)
    ok("expired_ack_rejected", _raises(lambda: q4.ack(g4["job_id"], "w1", g4["ack_token"], now=11)))
    ok("expired_requeued", q4.dequeue("w2", now=11)["attempt"] == 2)
    q5 = SecureQueue({"max_retries": 1, "base_backoff_s": 2})
    q5.enqueue("a", "report.build", {"n": 1}, "1", now=0)
    g5 = q5.dequeue("w1", now=0)
    r5 = q5.nack(g5["job_id"], "w1", g5["ack_token"], now=0)
    ok("nack_backoff", r5["state"] == "ready" and r5["visible_at"] > 2)
    ok("not_visible_during_backoff", q5.dequeue("w1", now=1) is None)
    g5 = q5.dequeue("w1", now=10)
    ok("poison_dead_lettered",
       q5.nack(g5["job_id"], "w1", g5["ack_token"], now=10)["state"] == "dead"
       and q5.stats()["dead"] == 1 and q5.dequeue("w1", now=10000) is None)
    q6 = SecureQueue({"aging_interval_s": 10})
    low = q6.enqueue("a", "data.sync", {"n": "low"}, "low", priority=0, now=0)
    q6.enqueue("a", "data.sync", {"n": "high"}, "high", priority=5, now=100)
    ok("aging_no_starvation", q6.dequeue("w1", now=100)["job_id"] == low["job_id"])
    ev = evolve()
    ok("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    ok("sellable_zero", q.stats()["sellable"] == 0 and q.stats()["charging"] is False)
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(f"{'PASS' if c else 'FAIL'} {name}")
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
