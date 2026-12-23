"""审计接线串联样机 (batch28 第2线, 2026-12-20).

收口 batch27 audit-ledger 待补「各器官审计事件接线改走本账本」:
开关族(batch13)/矩阵社交(batch12)/封号申诉(batch14)/厂商接入(batch14)/
同意门(batch14) 等器官各记各的内存 audit list, 形状异构; 本总线把它们
归一化排水进 batch27 统一 append-only 哈希链账本, 一本账对全部器官。

口径:
- 适配器按器官形状归一化: actor/action/target/outcome/summary/meta,
  正文/detail 只进 summary_hash (账本侧), 原文不落账.
- event_id 确定性: organ:seq (有 seq) 或 organ:idxN (无 seq);
  同批重放同 id 同内容幂等跳过, 同 id 异内容账本冲突拒绝 (防改写重灌).
- 游标增量排水: 每器官记住已排位置, 只排新尾; 坏条目 (secret/human_final
  冒充) 排水停在该条、游标不越过, 修好后可续排, 不丢不跳.
- human_final 闸透传: action 含 final 的终裁动作归一化为 *_human_final,
  actor_type 非 human 时账本拒绝 (钱/封号终裁不降格).
- secret 透传拒绝: 钥匙只存指纹引用, secret-like 键/值账本拒收.
- checkpoint/verify/query 透传账本; query_organ 按器官过滤对账.
生产: 器官改直写总线 emit() 或定时 drain, 账本换 D1/账本仓只换 Store.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "batch27", "audit-ledger"))
from audit_ledger import AuditLedger, AuditError  # noqa: E402

_ACTOR_PREFIX = {"human", "ai", "system", "platform", "vendor", "user", "admin"}


def _actor_type(actor, default="system"):
    head = str(actor).split(":", 1)[0].strip().lower()
    return head if head in _ACTOR_PREFIX else default


def _finalize_action(organ, action):
    a = f"{organ}.{action}"
    if "final" in action and not a.endswith("human_final"):
        a += "_human_final"
    return a


# --- 各器官适配器: entry dict -> ledger.append kwargs (不含 event_id) ---

def _adapt_switch_family(e):
    if "key_ref" in e:  # {key_ref: user_id, fp: fingerprint}
        return dict(actor=f"user:{e['key_ref']}", actor_type="user",
                    action="switch_family.register_key_ref",
                    target=str(e["key_ref"]), outcome="ok",
                    summary="register key fingerprint ref",
                    meta={"key_fingerprint": str(e.get("fp", ""))})
    if e.get("kill"):  # {switch, kill: True, actor: circle}
        actor = str(e.get("actor", "platform"))
        return dict(actor=actor, actor_type=_actor_type(actor, "platform"),
                    action="switch_family.kill", target=str(e["switch"]),
                    outcome="deny", summary=f"kill {e['switch']}", meta={})
    actor = str(e.get("actor", "system"))  # {switch, on, actor: circle:id}
    return dict(actor=actor, actor_type=_actor_type(actor),
                action="switch_family.set", target=str(e["switch"]),
                outcome="allow" if e.get("on") else "deny",
                summary=f"set {e['switch']}={'on' if e.get('on') else 'off'}",
                meta={"on": bool(e.get("on"))})


def _adapt_matrix_switch(e):  # {seq, action, actor, detail}
    actor = str(e.get("actor", "system"))
    return dict(actor=actor, actor_type=_actor_type(actor),
                action=_finalize_action("matrix_switch", str(e["action"])),
                target=str(e.get("target", "matrix_social")), outcome="ok",
                summary=str(e.get("detail", "")), meta={})


def _adapt_ban_appeal(e):  # {seq, actor, action, account, detail, hash}
    actor = str(e.get("actor", "system"))
    return dict(actor=actor, actor_type=_actor_type(actor),
                action=_finalize_action("ban_appeal", str(e["action"])),
                target=str(e.get("account", "")), outcome="ok",
                summary=str(e.get("detail", "")),
                meta={"organ_hash": str(e.get("hash", ""))})


def _adapt_vendor_onboard(e):  # {ts, action, actor, detail}
    actor = str(e.get("actor", "system"))
    return dict(actor=actor, actor_type=_actor_type(actor),
                action=_finalize_action("vendor_onboard", str(e["action"])),
                target=str(e.get("vendor", e.get("target", "vendor"))),
                outcome="ok", summary=str(e.get("detail", "")), meta={})


def _adapt_consent_gate(e):  # {ts, action, detail, prev, hash} (+user_id 可选)
    user = str(e.get("user_id", "user"))
    return dict(actor=f"user:{user}", actor_type="user",
                action=_finalize_action("consent_gate", str(e["action"])),
                target=user, outcome="ok",
                summary=str(e.get("detail", "")),
                meta={"organ_hash": str(e.get("hash", ""))})


def _adapt_generic(organ):
    def adapt(e):  # {actor, action, target, outcome?, detail?/summary?}
        actor = str(e.get("actor", "system"))
        return dict(actor=actor, actor_type=_actor_type(actor),
                    action=_finalize_action(organ, str(e["action"])),
                    target=str(e.get("target", organ)),
                    outcome=str(e.get("outcome", "ok")),
                    summary=str(e.get("summary", e.get("detail", ""))),
                    meta=dict(e.get("meta") or {}))
    return adapt


ADAPTERS = {
    "switch_family": _adapt_switch_family,
    "matrix_switch": _adapt_matrix_switch,
    "ban_appeal": _adapt_ban_appeal,
    "vendor_onboard": _adapt_vendor_onboard,
    "consent_gate": _adapt_consent_gate,
}


class AuditBus:
    """器官 audit list -> 统一账本的接线总线 (游标增量 + 重放幂等)."""

    def __init__(self, ledger_path=None):
        self.ledger = AuditLedger(ledger_path)
        self.cursors = {}   # organ -> 已排条数
        self.stats = {}     # organ -> {added, skipped}

    def _event_id(self, organ, entry, idx):
        seq = entry.get("seq")
        return f"{organ}:{seq}" if seq is not None else f"{organ}:idx{idx}"

    def emit(self, organ, entry, idx=None):
        """单条直写 (器官新代码直连总线时用); 返回 (record, added_bool)."""
        adapt = ADAPTERS.get(organ) or _adapt_generic(organ)
        kw = adapt(entry)
        kw["meta"] = {**kw.get("meta", {}), "organ": organ}
        if idx is None:
            idx = self.cursors.get(organ, 0)
        event_id = self._event_id(organ, entry, idx)
        before = len(self.ledger.records)
        rec = self.ledger.append(event_id=event_id, **kw)
        added = len(self.ledger.records) > before
        st = self.stats.setdefault(organ, {"added": 0, "skipped": 0})
        st["added" if added else "skipped"] += 1
        return rec, added

    def drain(self, organ, entries, from_cursor=True):
        """把器官 audit list 新尾排进账本; 坏条目停排不越游标.

        返回 {added, skipped, cursor}; 坏条目抛 AuditError 且游标停在其前.
        from_cursor=False 为全量重放 (幂等校验用), 不动游标.
        """
        start = self.cursors.get(organ, 0) if from_cursor else 0
        added = skipped = 0
        for idx in range(start, len(entries)):
            _rec, was_added = self.emit(organ, entries[idx], idx=idx)
            added += was_added
            skipped += not was_added
            if from_cursor:
                self.cursors[organ] = idx + 1
        return {"added": added, "skipped": skipped,
                "cursor": self.cursors.get(organ, 0)}

    def drain_all(self, organs):
        """organs: {organ_name: audit_list}; 逐器官排水, 一器官坏不拖累其他."""
        out = {}
        for organ, entries in organs.items():
            try:
                out[organ] = self.drain(organ, entries)
            except AuditError as exc:
                out[organ] = {"error": str(exc),
                              "cursor": self.cursors.get(organ, 0)}
        return out

    def query_organ(self, organ):
        return [r for r in self.ledger.records
                if r.get("meta", {}).get("organ") == organ]

    def verify(self):
        return self.ledger.verify()

    def checkpoint(self):
        return self.ledger.checkpoint()

    def summary(self):
        return {"total": len(self.ledger.records),
                "organs": {o: {"ledger_rows": len(self.query_organ(o)),
                               "cursor": self.cursors.get(o, 0),
                               **self.stats.get(o, {"added": 0, "skipped": 0})}
                           for o in sorted(set(self.cursors) | set(self.stats))}}


if __name__ == "__main__":
    import tempfile
    bus = AuditBus(os.path.join(tempfile.mkdtemp(), "audit.jsonl"))
    organs = {
        "switch_family": [
            {"switch": "matrix_social", "on": True, "actor": "platform:root"},
            {"switch": "matrix_social", "kill": True, "actor": "platform"},
            {"key_ref": "u1", "fp": "fp-abc123"},
        ],
        "matrix_switch": [
            {"seq": 1, "action": "platform_switch", "actor": "platform:root",
             "detail": "True"},
        ],
        "ban_appeal": [
            {"seq": 1, "actor": "system:patrol", "action": "warn",
             "account": "u9", "detail": "spam", "hash": "a" * 16},
            {"seq": 2, "actor": "human:owner", "action": "ban_final",
             "account": "u9", "detail": "confirmed", "hash": "b" * 16},
        ],
        "vendor_onboard": [
            {"ts": 1, "action": "apply", "actor": "vendor:v1",
             "detail": "docs ok"},
        ],
        "consent_gate": [
            {"ts": 1, "action": "accept_terms", "detail": "v1",
             "prev": "GENESIS", "hash": "c" * 64, "user_id": "u1"},
        ],
    }
    print(bus.drain_all(organs))
    print("重放:", bus.drain("ban_appeal", organs["ban_appeal"],
                              from_cursor=False))
    print(bus.summary())
    print("verify:", bus.verify(), "checkpoint:", bus.checkpoint())
