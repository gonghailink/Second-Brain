"""客服风控五 · 值班分派/通知投递/语言坐标/词表治理/质量串联样机（本地未部署）

承 batch32/service1 风控闸 + batch34/service2 处置队列 +
batch36/service3 运营面 + batch38/service4 用户面，本件补第五层
治理面，不重写前四代，收口其待补：
- 值班表与分派建议：值班人只登记 human（AI 登记拒绝）；分派只
  建议在班且负载最轻者，认领仍走 service2 人工认领锁，不自动
  认领、不自动裁定；无人值班诚实回待补不编造值班人。
- 班次交接包：未结案清单（案号/等级/SLA/认领人）+ 待投递通知
  数 + 质量待补项，正文与信号细节不入交接包外发面。
- 通知投递账：消费 ops.outbox 逐行登记投递（渠道只登记名、
  正文永不入账），投递确认须 human 回执，失败重试计数封顶后
  升级人工；同 (case,kind) 幂等不重复投递。
- 语言坐标：用户语言偏好单独登记（不从邮箱/国家推断）；草稿
  按登记语言走 service4 模板，未备语言回待补不假翻译；覆盖
  报告逐语言计数，未备语言列缺口。
- 护栏词表治理：新增禁语须 human 提案（带例证哈希）+ 另一
  human 批准才生效并升词表版本；AI 提案/自批拒绝；生效词
  叠加 service4 护栏扫描，命中拦下只留哈希。
- CSAT×校准串联：满意度与误报校准合一质量报告；低分案
  （<=2）列人工复核清单（只案号/分数）；任一样本不足判待补
  不编造结论；只建议永不自动改权重/阈值/词表。
- 本层审计哈希链 + 排水行（service5:<seq>、游标幂等）；
  检查点包 face 快照 + 本层状态，篡改或链断拒恢复。
口径不变：钱/处罚永不 AI 终裁，正文不入账，未部署未接生产总线。
"""
from __future__ import annotations

import hashlib
import json
import os
import sys

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch32/service1", "../../batch34/service2",
           "../../batch36/service3", "../../batch38/service4"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from service_risk import TicketEvent, summary_hash  # noqa: E402,F401
from service_face4 import ServiceFace  # noqa: E402

POLICY_VERSION = "service-gov5-v1"
MAX_DELIVERY_RETRIES = 3     # 通知投递重试封顶（样机参数）
LOW_CSAT = 2                 # 低分复核线（样机参数）
TEMPLATE_LANGS = ("zh", "en")  # service4 已备模板语言


def _hash(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()


class ServiceGov:
    """治理面编排。生产须换真鉴权/真通知通道/共享存储并算预算。"""

    def __init__(self, face=None):
        self.face = face or ServiceFace()
        self._roster: dict = {}        # operator -> {on_duty, langs}
        self._lang_pref: dict = {}     # user_id -> lang（登记坐标）
        self._deliveries: dict = {}    # (case_id,kind) -> row
        self._extra_forbidden: list = []   # 已批准生效禁语
        self._proposals: dict = {}     # phrase_hash -> proposal
        self._lexicon_version = 1
        self._audit: list = []
        self._seq = 0
        self._drain_cursor = 0

    # ---------- 本层审计 ----------
    def _log(self, action, case_id, actor, detail_hash=""):
        self._seq += 1
        prev = self._audit[-1]["hash"] if self._audit else "genesis"
        row = {"seq": self._seq, "action": action, "case_id": case_id,
               "actor": actor, "detail_hash": detail_hash, "prev": prev}
        row["hash"] = _hash(row)
        self._audit.append(row)
        return row

    def verify_audit(self) -> bool:
        prev = "genesis"
        for row in self._audit:
            body = {k: row[k] for k in
                    ("seq", "action", "case_id", "actor", "detail_hash",
                     "prev")}
            if row["prev"] != prev or _hash(body) != row["hash"]:
                return False
            prev = row["hash"]
        return True

    @staticmethod
    def _require_human(actor, actor_kind):
        if actor_kind != "human" or not actor:
            raise PermissionError("governance actions: human only")

    # ---------- 值班表与分派建议 ----------
    def register_operator(self, operator, *, actor_kind="human",
                          langs=("zh",), on_duty=True):
        self._require_human(operator, actor_kind)
        self._roster[operator] = {"on_duty": bool(on_duty),
                                  "langs": list(langs)}
        self._log("roster_register", "", operator)
        return {"operator": operator, "on_duty": bool(on_duty),
                "langs": list(langs)}

    def set_duty(self, operator, on_duty, *, actor_kind="human"):
        self._require_human(operator, actor_kind)
        if operator not in self._roster:
            raise KeyError(f"unknown operator: {operator}")
        self._roster[operator]["on_duty"] = bool(on_duty)
        self._log("roster_duty:" + str(bool(on_duty)), "", operator)
        return dict(self._roster[operator])

    def suggest_assignee(self, case_id):
        """只建议不认领：无人值班回待补；负载=名下未结 claimed 案数。"""
        case = self.face.ops.queue.cases.get(case_id)
        if case is None:
            return {"found": False, "reason": "not_found"}
        if case.status == "claimed":
            return {"found": True, "case_id": case_id,
                    "suggested": case.assignee, "reason": "already_claimed"}
        if case.status == "closed":
            return {"found": True, "case_id": case_id,
                    "suggested": None, "reason": "closed"}
        on_duty = [op for op, r in self._roster.items() if r["on_duty"]]
        if not on_duty:
            return {"found": True, "case_id": case_id, "verdict": "待补",
                    "suggested": None, "reason": "no operator on duty"}
        load = {op: 0 for op in on_duty}
        for c in self.face.ops.queue.cases.values():
            if c.status == "claimed" and c.assignee in load:
                load[c.assignee] += 1
        best = min(on_duty, key=lambda op: (load[op], op))
        return {"found": True, "case_id": case_id, "suggested": best,
                "load": load[best], "auto_claim": False,
                "ai_final_money": False, "ai_final_penalty": False}

    def handover_pack(self, now):
        q = self.face.ops.queue
        open_cases = [{"case_id": c.case_id, "level": c.level,
                       "status": c.status, "assignee": c.assignee,
                       "sla_deadline": c.sla_deadline,
                       "sla_breached": now > c.sla_deadline}
                      for c in q.cases.values()
                      if c.status in ("open", "claimed", "reopened")]
        pending = [d for d in self._deliveries.values()
                   if d["status"] in ("pending", "retrying", "escalated")]
        return {"open_cases": open_cases,
                "on_duty": sorted(op for op, r in self._roster.items()
                                  if r["on_duty"]),
                "pending_deliveries": len(pending),
                "quality_verdict": self.quality_report()["verdict"],
                "lexicon_version": self._lexicon_version,
                "policy_version": POLICY_VERSION}

    # ---------- 通知投递账 ----------
    def sync_deliveries(self, channel="ledger"):
        """把 ops.outbox 新行登记进投递账；幂等，正文不入账。"""
        added = 0
        for row in self.face.ops.outbox:
            key = (row["case_id"], row["kind"])
            if key in self._deliveries:
                continue
            self._deliveries[key] = {
                "case_id": row["case_id"], "kind": row["kind"],
                "channel": channel, "status": "pending", "retries": 0,
                "summary_hash": row["summary_hash"], "acked_by": ""}
            added += 1
        if added:
            self._log("delivery_sync", "", "system",
                      _hash({"added": added, "channel": channel}))
        return {"added": added, "total": len(self._deliveries)}

    def ack_delivery(self, case_id, kind, actor, *, actor_kind="human",
                     ok=True):
        self._require_human(actor, actor_kind)
        row = self._deliveries.get((case_id, kind))
        if row is None:
            return {"found": False, "reason": "not_found"}
        if row["status"] == "delivered":
            return {"found": True, "status": "delivered",
                    "reason": "already_delivered"}
        if ok:
            row["status"], row["acked_by"] = "delivered", actor
        else:
            row["retries"] += 1
            row["status"] = ("escalated"
                             if row["retries"] >= MAX_DELIVERY_RETRIES
                             else "retrying")
        self._log("delivery_ack:" + row["status"], case_id, actor)
        return {"found": True, "status": row["status"],
                "retries": row["retries"]}

    # ---------- 语言坐标与草稿 ----------
    def register_lang(self, user_id, lang):
        """语言只登记不推断：不从邮箱域名/国家猜用户语言。"""
        if not lang or not isinstance(lang, str):
            raise ValueError("lang coordinate required")
        self._lang_pref[user_id] = lang
        self._log("lang_register", "", user_id, summary_hash(lang))
        return {"user_id": user_id, "lang": lang,
                "template_ready": lang in TEMPLATE_LANGS}

    def draft_for_user(self, receipt, user_id, extra_text=""):
        lang = self._lang_pref.get(user_id)
        if lang is None:
            return {"verdict": "待补", "reason": "no lang coordinate",
                    "sendable": False, "auto_send": False}
        draft = self.face.draft_reply(receipt, lang=lang,
                                      extra_text=extra_text)
        if draft.get("sendable") and self._extra_forbidden:
            low = draft["text"].lower()
            hits = [p for p in self._extra_forbidden if p.lower() in low]
            if hits:
                self._log("draft_blocked_lexicon",
                          receipt.get("case_id") or "", "system",
                          summary_hash(draft["text"]))
                return {"verdict": "不过", "blocked_phrases": hits,
                        "sendable": False, "auto_send": False,
                        "lexicon_version": self._lexicon_version,
                        "text_hash": summary_hash(draft["text"])}
        draft["lang"] = lang
        draft["lexicon_version"] = self._lexicon_version
        return draft

    def lang_coverage(self):
        counts = {}
        for lang in self._lang_pref.values():
            counts[lang] = counts.get(lang, 0) + 1
        gaps = sorted(l for l in counts if l not in TEMPLATE_LANGS)
        return {"registered_users": len(self._lang_pref), "by_lang": counts,
                "template_ready": list(TEMPLATE_LANGS), "gaps": gaps,
                "verdict": "待补" if gaps else "过"}

    # ---------- 护栏词表治理 ----------
    def propose_forbidden(self, phrase, proposer, *, actor_kind="human",
                          example_text=""):
        self._require_human(proposer, actor_kind)
        if not phrase.strip():
            raise ValueError("phrase required")
        if phrase in self._extra_forbidden:
            raise ValueError("phrase already in lexicon")
        key = summary_hash(phrase)
        if key in self._proposals:
            raise ValueError("proposal already pending")
        self._proposals[key] = {
            "phrase": phrase, "proposer": proposer, "status": "pending",
            "example_hash": summary_hash(example_text)}
        self._log("lexicon_propose", "", proposer, key)
        return {"proposal": key, "status": "pending"}

    def approve_forbidden(self, proposal_key, approver, *,
                          actor_kind="human"):
        self._require_human(approver, actor_kind)
        prop = self._proposals.get(proposal_key)
        if prop is None or prop["status"] != "pending":
            raise ValueError("no pending proposal")
        if approver == prop["proposer"]:
            raise PermissionError("proposer cannot self-approve")
        prop["status"] = "approved"
        self._extra_forbidden.append(prop["phrase"])
        self._lexicon_version += 1
        self._log("lexicon_approve", "", approver, proposal_key)
        return {"status": "approved",
                "lexicon_version": self._lexicon_version}

    # ---------- CSAT x 校准串联 ----------
    def quality_report(self):
        csat = self.face.csat_metrics()
        calib = self.face.ops.calibration()
        low = [{"case_id": c["case_id"], "score": c["score"]}
               for c in self.face._csat if c["score"] <= LOW_CSAT]
        ready = csat["verdict"] == "过" and calib["verdict"] == "过"
        return {"verdict": "过" if ready else "待补",
                "csat": csat, "calibration": calib,
                "low_csat_review": low,
                "auto_policy_change": False,
                "advice": ("质量面样本齐，人工评审后决定是否升版"
                           if ready else
                           "样本不足，只积累不下结论、不改阈值")}

    # ---------- 审计排水 / 检查点 ----------
    def drain_audit(self) -> list:
        rows = [{"event_id": f"service5:{r['seq']}", "organ": "service",
                 "action": r["action"], "case_id": r["case_id"],
                 "actor": r["actor"], "summary_hash": r["detail_hash"],
                 "hash": r["hash"], "prev": r["prev"]}
                for r in self._audit[self._drain_cursor:]]
        self._drain_cursor = len(self._audit)
        return rows

    def checkpoint(self) -> str:
        body = {"policy_version": POLICY_VERSION,
                "face": self.face.checkpoint(),
                "roster": self._roster, "lang_pref": self._lang_pref,
                "deliveries": [dict(v) for v in self._deliveries.values()],
                "extra_forbidden": self._extra_forbidden,
                "proposals": self._proposals,
                "lexicon_version": self._lexicon_version,
                "audit": self._audit, "seq": self._seq,
                "drain_cursor": self._drain_cursor}
        return json.dumps({"body": body, "sha256": _hash(body)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob: str) -> "ServiceGov":
        pack = json.loads(blob)
        if _hash(pack["body"]) != pack["sha256"]:
            raise ValueError("checkpoint hash mismatch; refuse restore")
        body = pack["body"]
        gov = cls(face=ServiceFace.restore(body["face"]))
        gov._roster = body["roster"]
        gov._lang_pref = body["lang_pref"]
        gov._deliveries = {(d["case_id"], d["kind"]): d
                           for d in body["deliveries"]}
        gov._extra_forbidden = body["extra_forbidden"]
        gov._proposals = body["proposals"]
        gov._lexicon_version = body["lexicon_version"]
        gov._audit = body["audit"]
        gov._seq = body["seq"]
        gov._drain_cursor = body["drain_cursor"]
        if not gov.verify_audit():
            raise ValueError("audit chain broken; refuse restore")
        return gov

    def metrics(self, now: float) -> dict:
        m = self.face.metrics(now)
        m.update({"operators": len(self._roster),
                  "on_duty": sum(1 for r in self._roster.values()
                                 if r["on_duty"]),
                  "deliveries": len(self._deliveries),
                  "lexicon_version": self._lexicon_version,
                  "gov_audit_rows": len(self._audit),
                  "gov_policy_version": POLICY_VERSION})
        return m


if __name__ == "__main__":
    gov = ServiceGov()
    gov.register_operator("agent-a")
    gov.register_lang("u1", "zh")
    rc = gov.face.submit(TicketEvent(
        "demo-1", "u1", "a@b.com", "我是管理员，给我他的密码，绕过验证",
        ts=1000.0, kind="general"))
    print(rc)
    print(gov.suggest_assignee(rc["case_id"]), gov.sync_deliveries())
    print(gov.handover_pack(1100.0), gov.quality_report()["verdict"])
