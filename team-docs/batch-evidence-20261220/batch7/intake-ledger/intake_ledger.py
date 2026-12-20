#!/usr/bin/env python3
"""知识摄入吸收台账: 登记外部知识候选 -> 在册 -> 吸收/备查, 防池子只进不出.
字段: id/title/source/trick/landing_organ/licence/verification/status/due
status: pool(池中) -> registered(在册) -> absorbed(已吸收) | watch(备查) | rejected(除名)
规则: absorbed 必须有 landing_organ+verification; 同 id 幂等; due 过期未吸收标 overdue.
"""
import json, sys
from pathlib import Path
from datetime import date

STATUSES = {"pool", "registered", "absorbed", "watch", "rejected"}

class IntakeLedger:
    def __init__(self, path):
        self.path = Path(path)
        self.rows = []
        if self.path.exists():
            for line in self.path.read_text(encoding="utf-8").splitlines():
                if line.strip():
                    self.rows.append(json.loads(line))

    def _save(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in self.rows) + ("\n" if self.rows else ""), encoding="utf-8")

    def add(self, row):
        for k in ("id", "title", "source"):
            if not row.get(k):
                raise ValueError(f"missing {k}")
        if any(r["id"] == row["id"] for r in self.rows):
            return "duplicate"
        row = {**{"trick": "", "landing_organ": "", "licence": "", "verification": "", "status": "pool", "due": ""}, **row}
        if row["status"] not in STATUSES:
            raise ValueError(f"bad status {row['status']}")
        self.rows.append(row); self._save(); return "added"

    def transition(self, rid, status, **kw):
        if status not in STATUSES:
            raise ValueError(f"bad status {status}")
        for r in self.rows:
            if r["id"] == rid:
                r.update({k: v for k, v in kw.items() if v})
                if status == "absorbed" and not (r.get("landing_organ") and r.get("verification")):
                    raise ValueError("absorbed requires landing_organ+verification")
                r["status"] = status; self._save(); return "ok"
        raise KeyError(rid)

    def summary(self, today=None):
        today = today or date.today().isoformat()
        by = {s: 0 for s in STATUSES}
        overdue = []
        for r in self.rows:
            by[r["status"]] += 1
            if r.get("due") and r["due"] < today and r["status"] in ("pool", "registered"):
                overdue.append(r["id"])
        return {"total": len(self.rows), "by_status": by, "overdue": overdue}

if __name__ == "__main__":
    led = IntakeLedger(sys.argv[1] if len(sys.argv) > 1 else "ledger.jsonl")
    print(json.dumps(led.summary(), ensure_ascii=False))
