"""分诊+审计串联样机（本地，未部署）。
batch6 triage 分诊 -> batch8 audit 哈希链落账，串成一条流水：
received -> triaged -> 按路由落 first_check/marked/escalated/replied。
三权分立：human_final 只能 human actor；正文不入账，只存 summary_hash。
幂等：同 ticket 同文本重跑不重复落账。
"""
import hashlib, importlib.util, json, os, sys

BASE = os.path.expanduser("~/workspace/brain-maintenance")
def _load(name, rel):
    spec = importlib.util.spec_from_file_location(name, os.path.join(BASE, rel))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod); return mod

triage_mod = _load("triage", "batch6/service-triage/triage.py")
audit_mod = _load("service_audit", "batch8/service-audit/service_audit.py")

NEXT_ACTION = {  # destination -> 串联下一步动作
    "appeal_brain_first_check": ("ai:brain", "first_check"),
    "sentinel_review_mark": ("ai:sentinel", "marked"),
    "billing_human_review": ("ai:triage", "escalated"),
    "data_sovereignty_desk": ("ai:triage", "escalated"),
}

def summary_hash(text):
    return hashlib.sha256(text.strip().encode()).hexdigest()

class ServiceChain:
    def __init__(self, ledger_path):
        self.ledger = audit_mod.AuditLedger(ledger_path)

    def handle(self, ticket_id, text, ts=None):
        t = triage_mod.triage(text)  # 空文本抛 ValueError，不落账
        h = summary_hash(text)
        steps = [
            ("ai:reception", "received", ""),
            ("ai:triage", "triaged", f"dest={t.destination} prio={t.priority} conf={t.confidence}"),
        ]
        actor, action = NEXT_ACTION.get(t.destination, ("ai:reception", "replied"))
        steps.append((actor, action, f"human_final_required={t.human_final}"))
        results = [self.ledger.append(ticket_id, a, act, t.category, h,
                                      evidence=ev, ts=ts) for a, act, ev in steps]
        return {"ticket_id": ticket_id, "category": t.category, "destination": t.destination,
                "priority": t.priority, "human_final_required": t.human_final,
                "language": t.language, "steps": [r["status"] for r in results],
                "verify": self.ledger.verify()}

    def human_final(self, ticket_id, category, text, actor="human:team"):
        return self.ledger.append(ticket_id, actor, "human_final", category, summary_hash(text))

if __name__ == "__main__":
    import tempfile
    p = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.mkdtemp(), "chain.jsonl")
    c = ServiceChain(p)
    for tid, txt in [("T-1", "我的账号被封号了，要申诉误封"),
                     ("T-2", "会员扣费了想退款"),
                     ("T-3", "举报有人诈骗骚扰"),
                     ("T-4", "你好，想问一下功能建议")]:
        print(json.dumps(c.handle(tid, txt), ensure_ascii=False))
    print("summary", c.ledger.summary())
