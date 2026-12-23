"""客服审计落账本样机（本地，未部署）。
承接 batch6/service-triage 的 audit.trace=ledger 待补项：
分诊/回复/升级/终裁每一步 append-only 落账，哈希链防篡改，幂等键防重。
三权分立落账面：钱与处罚的 final 动作 actor 必须是 human，AI 只记 first_check/mark。
隐私：正文不入账，只存 summary_hash（调用方先脱敏摘要再哈希）。
"""
import hashlib, json, os, time

ACTIONS = {"received", "triaged", "first_check", "marked", "replied",
           "escalated", "human_final", "resolved", "appeal_opened", "appeal_closed"}
HUMAN_ONLY = {"human_final"}          # 钱/处罚终裁：AI 不得落此动作
GENESIS = "0" * 64

def _hash(obj) -> str:
    return hashlib.sha256(json.dumps(obj, ensure_ascii=False, sort_keys=True).encode()).hexdigest()

class AuditLedger:
    def __init__(self, path):
        self.path = path
        self.entries = []
        self._keys = set()
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line:
                        e = json.loads(line)
                        self.entries.append(e)
                        self._keys.add(e["idempotency_key"])

    @property
    def head(self):
        return self.entries[-1]["entry_hash"] if self.entries else GENESIS

    def append(self, ticket_id, actor, action, category, summary_hash,
               evidence="", idempotency_key=None, ts=None):
        if action not in ACTIONS:
            raise ValueError(f"unknown action: {action}")
        if action in HUMAN_ONLY and not str(actor).startswith("human:"):
            raise PermissionError("human_final requires human actor (三权分立)")
        if not ticket_id or not summary_hash:
            raise ValueError("ticket_id and summary_hash required (正文不入账)")
        key = idempotency_key or _hash([ticket_id, actor, action, summary_hash])
        if key in self._keys:
            return {"status": "duplicate", "idempotency_key": key}
        entry = {
            "seq": len(self.entries) + 1,
            "ts": ts if ts is not None else int(time.time()),
            "ticket_id": ticket_id, "actor": actor, "action": action,
            "category": category, "summary_hash": summary_hash,
            "evidence": evidence, "idempotency_key": key,
            "prev_hash": self.head,
        }
        entry["entry_hash"] = _hash(entry)
        with open(self.path, "a", encoding="utf-8") as f:
            f.write(json.dumps(entry, ensure_ascii=False) + "\n")
        self.entries.append(entry)
        self._keys.add(key)
        return {"status": "appended", "seq": entry["seq"], "entry_hash": entry["entry_hash"]}

    def verify(self):
        prev = GENESIS
        for i, e in enumerate(self.entries, 1):
            if e["seq"] != i or e["prev_hash"] != prev:
                return {"ok": False, "at_seq": i, "reason": "chain_break"}
            body = {k: v for k, v in e.items() if k != "entry_hash"}
            if _hash(body) != e["entry_hash"]:
                return {"ok": False, "at_seq": i, "reason": "hash_mismatch"}
            prev = e["entry_hash"]
        return {"ok": True, "entries": len(self.entries), "head": prev}

    def by_ticket(self, ticket_id):
        return [e for e in self.entries if e["ticket_id"] == ticket_id]

    def summary(self):
        by_action, by_category = {}, {}
        for e in self.entries:
            by_action[e["action"]] = by_action.get(e["action"], 0) + 1
            by_category[e["category"]] = by_category.get(e["category"], 0) + 1
        return {"total": len(self.entries), "by_action": by_action, "by_category": by_category}

if __name__ == "__main__":
    import sys, tempfile
    p = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.mkdtemp(), "audit.jsonl")
    led = AuditLedger(p)
    h = _hash("脱敏摘要示例")
    print(led.append("T-1", "ai:triage", "triaged", "appeal_ban", h, evidence="route_table=v1"))
    print(led.append("T-1", "ai:brain", "first_check", "appeal_ban", h))
    print(led.append("T-1", "human:team", "human_final", "appeal_ban", h))
    print(led.verify(), led.summary())
