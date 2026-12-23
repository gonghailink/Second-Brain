"""审计落账本样机 (batch27 第2线, 2026-12-20).

统一审计落账器官: 各器官 (开关族/矩阵社交/客服/算力/封号申诉) 的审计
事件统一落一本 append-only 哈希链账本, 不再各记各的内存日志.

口径:
- 只追加不改删: 每条 seq 单调递增, prev_hash 串链, hash=sha256(规范JSON).
- event_id 幂等: 同 id 同内容回既有记录不重复落; 同 id 异内容冲突拒绝.
- 隐私: summary 只存 summary_hash, 原文不落账; secret-like 键/值拒绝入账
  (钥匙只存指纹引用, 值永不入系统).
- human_final 动作必须 actor_type=human, AI/系统冒充终裁拒绝落账.
- checkpoint (seq+hash) 可外存对账: 账本被截尾/改写时 verify 对不上.
- 落盘 JSONL, 重开恢复索引; 生产换 D1/账本仓只换 Store, 接口不变.
"""
import hashlib
import json
import os
import re
import time

ACTOR_TYPES = {"human", "ai", "system", "platform", "vendor", "user", "admin"}
OUTCOMES = {"ok", "allow", "deny", "fail", "pending"}
_SECRET_KEY = re.compile(r"(key|token|secret|password|passwd|credential|private)", re.I)
_SECRET_VAL = re.compile(r"(sk-[A-Za-z0-9]{8,}|ghp_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{12,})")
GENESIS = "0" * 64


class AuditError(ValueError):
    pass


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class AuditLedger:
    def __init__(self, path):
        self.path = path
        self.records = []
        self.by_id = {}
        if path and os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    rec = json.loads(line)
                    self.records.append(rec)
                    self.by_id[rec["event_id"]] = rec
            ok, why = self.verify()
            if not ok:
                raise AuditError(f"账本重开校验失败: {why}")

    def _check_secret(self, meta):
        for k, v in (meta or {}).items():
            if _SECRET_KEY.search(str(k)) and not str(k).endswith(("_fingerprint", "_ref", "_hash")):
                raise AuditError(f"secret-like 键拒绝入账: {k}")
            if isinstance(v, str) and _SECRET_VAL.search(v):
                raise AuditError(f"secret-like 值拒绝入账: {k}")

    def append(self, event_id, actor, actor_type, action, target,
               outcome="ok", summary="", meta=None, ts=None):
        if not event_id or not actor or not action or not target:
            raise AuditError("event_id/actor/action/target 必填")
        if actor_type not in ACTOR_TYPES:
            raise AuditError(f"actor_type 非枚举: {actor_type}")
        if outcome not in OUTCOMES:
            raise AuditError(f"outcome 非枚举: {outcome}")
        if action.endswith("human_final") and actor_type != "human":
            raise AuditError("human_final 必须 human actor, AI/系统不得终裁")
        self._check_secret(meta)
        body = {
            "event_id": event_id, "actor": actor, "actor_type": actor_type,
            "action": action, "target": target, "outcome": outcome,
            "summary_hash": _hash({"s": summary}) if summary else "",
            "meta": meta or {},
        }
        if event_id in self.by_id:
            old = self.by_id[event_id]
            if all(old[k] == body[k] for k in body):
                return old
            raise AuditError(f"event_id 冲突 (同 id 异内容): {event_id}")
        rec = dict(body)
        rec["seq"] = len(self.records) + 1
        rec["ts"] = ts if ts is not None else int(time.time())
        rec["prev_hash"] = self.records[-1]["hash"] if self.records else GENESIS
        rec["hash"] = _hash({k: rec[k] for k in sorted(rec)})
        if self.path:
            os.makedirs(os.path.dirname(os.path.abspath(self.path)), exist_ok=True)
            with open(self.path, "a", encoding="utf-8") as f:
                f.write(_canon(rec) + "\n")
                f.flush()
                os.fsync(f.fileno())
        self.records.append(rec)
        self.by_id[event_id] = rec
        return rec

    def verify(self):
        prev = GENESIS
        for i, rec in enumerate(self.records, 1):
            if rec["seq"] != i:
                return False, f"seq 断号 at {i}"
            if rec["prev_hash"] != prev:
                return False, f"prev_hash 断链 at seq {i}"
            expect = _hash({k: rec[k] for k in sorted(rec) if k != "hash"})
            if expect != rec["hash"]:
                return False, f"hash 不符 (疑篡改) at seq {i}"
            prev = rec["hash"]
        return True, f"ok {len(self.records)} 条"

    def checkpoint(self):
        if not self.records:
            return {"seq": 0, "hash": GENESIS, "count": 0}
        last = self.records[-1]
        return {"seq": last["seq"], "hash": last["hash"], "count": len(self.records)}

    def verify_checkpoint(self, cp):
        """外存 checkpoint 对账: 截尾/改写后对不上即报警."""
        if cp["seq"] == 0:
            return len(self.records) == 0, "空账本 checkpoint"
        if len(self.records) < cp["seq"]:
            return False, f"账本截尾: 现 {len(self.records)} < checkpoint {cp['seq']}"
        rec = self.records[cp["seq"] - 1]
        if rec["hash"] != cp["hash"]:
            return False, f"checkpoint hash 不符 at seq {cp['seq']} (疑改写)"
        return True, "checkpoint 对平"

    def query(self, actor=None, action=None, target=None, outcome=None,
              since_ts=None, until_ts=None):
        out = []
        for r in self.records:
            if actor and r["actor"] != actor:
                continue
            if action and r["action"] != action:
                continue
            if target and r["target"] != target:
                continue
            if outcome and r["outcome"] != outcome:
                continue
            if since_ts is not None and r["ts"] < since_ts:
                continue
            if until_ts is not None and r["ts"] > until_ts:
                continue
            out.append(r)
        return out
