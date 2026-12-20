"""客服风控六 · 排班节律/模板扩充/渠道健康/评审会/容量预算样机（本地未部署）

承 batch32/service1 风控闸 + batch34/service2 处置队列 +
batch36/service3 运营面 + batch38/service4 用户面 +
batch40/service5 治理面，本件补第六层运营收口面，不重写前五代，
收口 service5 待补：
- 排班节律：班次只登记 human 值班人（须先入值班表），起止
  合法、同一人班次不重叠；按时刻算在班名单做分派建议，无人
  在班诚实回待补；未来窗口覆盖缺口逐段列出，只出计划不自动
  排班、不自动认领。
- 模板扩充治理：新语言模板须 human 提案 + 另一 human 批准才
  生效（AI 提案/自批拒绝），模板文本入库前过护栏词扫描（承诺
  退款/解封、索凭证、索他人数据命中拒收）；生效后该语言草稿
  可出，仍叠加 service5 生效禁语扫描，high/critical 永不自动发。
- 投递渠道健康：按渠道汇总投递账成/败/升级，样本不足判待补
  不给假健康分；失败率超线只报偏差建议换渠道，不自动切换、
  不自动重发。
- 质量评审会：quality_report 样本齐才可开评审，决议须两位不同
  human 登记（只存决议哈希），决议只建议升版/维持，永不自动
  改权重/阈值/词表；样本不足开会回待补。
- 容量预算面：按假设标签估算日工单量对应的审计/投递/查询
  行数，对处置一档读 3.5M/写 70k 给判定；输入缺失判待补
  不编造，假设必须显式传入。
- 运营日报：一包出齐在班/未结案/SLA 超时/投递健康/语言缺口/
  质量判定，正文与信号细节不入日报。
- 本层审计哈希链 + 排水行（service6:<seq>、游标幂等）；
  检查点包 gov 快照 + 本层状态，篡改或链断拒恢复。
口径不变：钱/处罚永不 AI 终裁，正文不入账，未部署未接生产总线。
"""
from __future__ import annotations

import hashlib
import json
import os
import sys

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch32/service1", "../../batch34/service2",
           "../../batch36/service3", "../../batch38/service4",
           "../../batch40/service5"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from service_risk import TicketEvent, summary_hash  # noqa: E402,F401
from service_gov5 import ServiceGov, TEMPLATE_LANGS  # noqa: E402

POLICY_VERSION = "service-ops6-v1"
MIN_CHANNEL_SAMPLES = 5      # 渠道健康最小样本（样机参数）
CHANNEL_FAIL_LINE = 0.5      # 渠道失败率偏差线（样机参数）
READ_BUDGET = 3_500_000      # D1 处置一档读预算（batch27 口径）
WRITE_BUDGET = 70_000        # D1 处置一档写预算（batch27 口径）

# 模板入库护栏：命中任一拒收（与 service4 草稿护栏同口径）
_TEMPLATE_FORBIDDEN = (
    "保证退款", "一定退款", "已退款", "保证解封", "已解封", "已封号",
    "guarantee a refund", "refund guaranteed", "already refunded",
    "把密码发", "发送您的密码", "验证码发给我", "send your password",
    "send me the code", "他的账号", "她的账号", "other user's account",
)


def _hash(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()


class ServiceOps6:
    """运营收口面编排。生产须换真排班/真渠道/真鉴权并算预算。"""

    def __init__(self, gov=None):
        self.gov = gov or ServiceGov()
        self._shifts: list = []        # {operator,start,end}
        self._templates: dict = {}     # lang -> {received,human_review}
        self._template_proposals: dict = {}
        self._reviews: list = []       # 评审决议（只存哈希）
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
            raise PermissionError("ops6 actions: human only")

    # ---------- 排班节律 ----------
    def add_shift(self, operator, start, end, *, actor_kind="human"):
        self._require_human(operator, actor_kind)
        if operator not in self.gov._roster:
            raise KeyError(f"operator not on roster: {operator}")
        if not end > start:
            raise ValueError("shift end must be after start")
        for s in self._shifts:
            if (s["operator"] == operator
                    and start < s["end"] and s["start"] < end):
                raise ValueError("shift overlaps existing shift")
        self._shifts.append({"operator": operator, "start": start,
                             "end": end})
        self._log("shift_add", "", operator,
                  _hash({"start": start, "end": end}))
        return {"operator": operator, "start": start, "end": end}

    def on_duty_at(self, now):
        return sorted({s["operator"] for s in self._shifts
                       if s["start"] <= now < s["end"]})

    def suggest_at(self, case_id, now):
        """按排班时刻分派建议：只建议不认领，无人在班回待补。"""
        case = self.gov.face.ops.queue.cases.get(case_id)
        if case is None:
            return {"found": False, "reason": "not_found"}
        if case.status == "claimed":
            return {"found": True, "case_id": case_id,
                    "suggested": case.assignee,
                    "reason": "already_claimed"}
        if case.status == "closed":
            return {"found": True, "case_id": case_id,
                    "suggested": None, "reason": "closed"}
        on_duty = self.on_duty_at(now)
        if not on_duty:
            return {"found": True, "case_id": case_id, "verdict": "待补",
                    "suggested": None, "reason": "nobody on shift"}
        load = {op: 0 for op in on_duty}
        for c in self.gov.face.ops.queue.cases.values():
            if c.status == "claimed" and c.assignee in load:
                load[c.assignee] += 1
        best = min(on_duty, key=lambda op: (load[op], op))
        return {"found": True, "case_id": case_id, "suggested": best,
                "load": load[best], "auto_claim": False,
                "ai_final_money": False, "ai_final_penalty": False}

    def coverage_gaps(self, window_start, window_end):
        """窗口内无人值班时段逐段列出；只出计划不自动排班。"""
        if not window_end > window_start:
            raise ValueError("window end must be after start")
        spans = sorted((max(s["start"], window_start),
                        min(s["end"], window_end))
                       for s in self._shifts
                       if s["start"] < window_end
                       and window_start < s["end"])
        gaps, cursor = [], window_start
        for a, b in spans:
            if a > cursor:
                gaps.append({"start": cursor, "end": a})
            cursor = max(cursor, b)
        if cursor < window_end:
            gaps.append({"start": cursor, "end": window_end})
        return {"window": [window_start, window_end], "gaps": gaps,
                "verdict": "待补" if gaps else "过",
                "auto_schedule": False}

    # ---------- 模板扩充治理 ----------
    def propose_template(self, lang, received_text, human_review_text,
                         proposer, *, actor_kind="human"):
        self._require_human(proposer, actor_kind)
        if not lang or lang in TEMPLATE_LANGS or lang in self._templates:
            raise ValueError("lang empty or template already ready")
        for text in (received_text, human_review_text):
            if not text.strip():
                raise ValueError("template text required")
            low = text.lower()
            hits = [p for p in _TEMPLATE_FORBIDDEN if p.lower() in low]
            if hits:
                raise ValueError(f"template hits guardrail: {hits}")
        key = summary_hash(lang + received_text + human_review_text)
        if key in self._template_proposals:
            raise ValueError("proposal already pending")
        self._template_proposals[key] = {
            "lang": lang, "received": received_text,
            "human_review": human_review_text, "proposer": proposer,
            "status": "pending"}
        self._log("template_propose", "", proposer, key)
        return {"proposal": key, "lang": lang, "status": "pending"}

    def approve_template(self, proposal_key, approver, *,
                         actor_kind="human"):
        self._require_human(approver, actor_kind)
        prop = self._template_proposals.get(proposal_key)
        if prop is None or prop["status"] != "pending":
            raise ValueError("no pending template proposal")
        if approver == prop["proposer"]:
            raise PermissionError("proposer cannot self-approve")
        prop["status"] = "approved"
        self._templates[prop["lang"]] = {
            "received": prop["received"],
            "human_review": prop["human_review"]}
        self._log("template_approve", "", approver, proposal_key)
        return {"status": "approved", "lang": prop["lang"],
                "ready_langs": self.ready_langs()}

    def ready_langs(self):
        return sorted(set(TEMPLATE_LANGS) | set(self._templates))

    def draft_for_user(self, receipt, user_id, extra_text=""):
        lang = self.gov._lang_pref.get(user_id)
        if lang is None:
            return {"verdict": "待补", "reason": "no lang coordinate",
                    "sendable": False, "auto_send": False}
        if lang in TEMPLATE_LANGS:
            return self.gov.draft_for_user(receipt, user_id,
                                           extra_text=extra_text)
        tpl = self._templates.get(lang)
        if tpl is None:
            return {"verdict": "待补",
                    "reason": f"no template for {lang}",
                    "sendable": False, "auto_send": False}
        text = tpl[receipt["band"]] + (
            (" " + extra_text) if extra_text else "")
        low = text.lower()
        hits = [p for p in _TEMPLATE_FORBIDDEN if p.lower() in low]
        hits += [p for p in self.gov._extra_forbidden
                 if p.lower() in low]
        if hits:
            self._log("draft_blocked", receipt.get("case_id") or "",
                      "system", summary_hash(text))
            return {"verdict": "不过", "blocked_phrases": hits,
                    "sendable": False, "auto_send": False,
                    "text_hash": summary_hash(text)}
        auto = bool(receipt["auto_reply_allowed"]
                    and receipt["band"] == "received")
        return {"verdict": "过", "text": text, "sendable": True,
                "auto_send": auto, "needs_human_send": not auto,
                "lang": lang,
                "lexicon_version": self.gov._lexicon_version,
                "ai_final_money": False, "ai_final_penalty": False}

    def lang_coverage(self):
        cov = self.gov.lang_coverage()
        ready = set(self.ready_langs())
        gaps = sorted(l for l in cov["by_lang"] if l not in ready)
        return {"registered_users": cov["registered_users"],
                "by_lang": cov["by_lang"], "ready_langs": self.ready_langs(),
                "gaps": gaps, "verdict": "待补" if gaps else "过"}

    # ---------- 投递渠道健康 ----------
    def channel_health(self):
        by_channel: dict = {}
        for d in self.gov._deliveries.values():
            row = by_channel.setdefault(
                d["channel"], {"channel": d["channel"], "total": 0,
                               "delivered": 0, "escalated": 0,
                               "pending": 0})
            row["total"] += 1
            if d["status"] == "delivered":
                row["delivered"] += 1
            elif d["status"] == "escalated":
                row["escalated"] += 1
            else:
                row["pending"] += 1
        channels = []
        for row in sorted(by_channel.values(),
                          key=lambda r: r["channel"]):
            done = row["delivered"] + row["escalated"]
            if done < MIN_CHANNEL_SAMPLES:
                row.update({"verdict": "待补", "fail_rate": None,
                            "reason": "samples below minimum"})
            else:
                rate = round(row["escalated"] / done, 3)
                row.update({
                    "fail_rate": rate,
                    "verdict": "不过" if rate > CHANNEL_FAIL_LINE else "过",
                    "advice": ("失败率超线，建议人工评估换渠道，"
                               "不自动切换" if rate > CHANNEL_FAIL_LINE
                               else "渠道健康")})
            row["auto_switch"] = False
            channels.append(row)
        verdict = ("待补" if not channels or
                   any(c["verdict"] == "待补" for c in channels)
                   else "不过" if any(c["verdict"] == "不过"
                                      for c in channels) else "过")
        return {"channels": channels, "verdict": verdict}

    # ---------- 质量评审会 ----------
    def hold_review(self, decision, chair, second, *, ts,
                    actor_kind="human", second_kind="human"):
        self._require_human(chair, actor_kind)
        self._require_human(second, second_kind)
        if chair == second:
            raise PermissionError("review needs two different humans")
        if decision not in ("维持", "建议升版"):
            raise ValueError("decision must be 维持 or 建议升版")
        quality = self.gov.quality_report()
        if quality["verdict"] != "过":
            return {"verdict": "待补", "reason": "quality samples "
                    "insufficient", "auto_policy_change": False}
        row = {"decision": decision, "chair": chair, "second": second,
               "ts": ts, "quality_hash": _hash({
                   "csat": quality["csat"],
                   "calibration": quality["calibration"]})}
        self._reviews.append(row)
        self._log("quality_review", "", chair, _hash(row))
        return {"verdict": "过", "decision": decision,
                "reviews": len(self._reviews),
                "auto_policy_change": False,
                "advice": "决议只建议，升版施工另行登记验收"}

    # ---------- 容量预算面 ----------
    def capacity_budget(self, *, daily_tickets=None,
                        audit_rows_per_ticket=None,
                        deliveries_per_ticket=None,
                        status_queries_per_ticket=None):
        inputs = {"daily_tickets": daily_tickets,
                  "audit_rows_per_ticket": audit_rows_per_ticket,
                  "deliveries_per_ticket": deliveries_per_ticket,
                  "status_queries_per_ticket": status_queries_per_ticket}
        if any(v is None or v < 0 for v in inputs.values()):
            return {"verdict": "待补", "assumptions": inputs,
                    "reason": "assumptions must be explicit, "
                              "no invented numbers"}
        writes = int(daily_tickets * (audit_rows_per_ticket
                                      + deliveries_per_ticket))
        reads = int(daily_tickets * status_queries_per_ticket)
        verdict = ("过" if writes <= WRITE_BUDGET
                   and reads <= READ_BUDGET else "不过")
        return {"verdict": verdict, "assumptions": inputs,
                "est_daily_writes": writes, "write_budget": WRITE_BUDGET,
                "est_daily_reads": reads, "read_budget": READ_BUDGET,
                "note": "假设带标签估算，生产前按实测校准"}

    # ---------- 运营日报 ----------
    def daily_report(self, now):
        pack = self.gov.handover_pack(now)
        open_cases = pack["open_cases"]
        return {
            "on_shift": self.on_duty_at(now),
            "on_duty_roster": pack["on_duty"],
            "open_cases": len(open_cases),
            "sla_breached": sum(1 for c in open_cases
                                if c["sla_breached"]),
            "pending_deliveries": pack["pending_deliveries"],
            "channel_health": self.channel_health()["verdict"],
            "lang_gaps": self.lang_coverage()["gaps"],
            "quality_verdict": pack["quality_verdict"],
            "reviews": len(self._reviews),
            "lexicon_version": pack["lexicon_version"],
            "ready_langs": self.ready_langs(),
            "policy_version": POLICY_VERSION,
            "ai_final_money": False, "ai_final_penalty": False}

    # ---------- 审计排水 / 检查点 ----------
    def drain_audit(self) -> list:
        rows = [{"event_id": f"service6:{r['seq']}", "organ": "service",
                 "action": r["action"], "case_id": r["case_id"],
                 "actor": r["actor"], "summary_hash": r["detail_hash"],
                 "hash": r["hash"], "prev": r["prev"]}
                for r in self._audit[self._drain_cursor:]]
        self._drain_cursor = len(self._audit)
        return rows

    def checkpoint(self) -> str:
        body = {"policy_version": POLICY_VERSION,
                "gov": self.gov.checkpoint(),
                "shifts": self._shifts, "templates": self._templates,
                "template_proposals": self._template_proposals,
                "reviews": self._reviews,
                "audit": self._audit, "seq": self._seq,
                "drain_cursor": self._drain_cursor}
        return json.dumps({"body": body, "sha256": _hash(body)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob: str) -> "ServiceOps6":
        pack = json.loads(blob)
        if _hash(pack["body"]) != pack["sha256"]:
            raise ValueError("checkpoint hash mismatch; refuse restore")
        body = pack["body"]
        ops6 = cls(gov=ServiceGov.restore(body["gov"]))
        ops6._shifts = body["shifts"]
        ops6._templates = body["templates"]
        ops6._template_proposals = body["template_proposals"]
        ops6._reviews = body["reviews"]
        ops6._audit = body["audit"]
        ops6._seq = body["seq"]
        ops6._drain_cursor = body["drain_cursor"]
        if not ops6.verify_audit():
            raise ValueError("audit chain broken; refuse restore")
        return ops6

    def metrics(self, now: float) -> dict:
        m = self.gov.metrics(now)
        m.update({"shifts": len(self._shifts),
                  "on_shift": len(self.on_duty_at(now)),
                  "ready_langs": self.ready_langs(),
                  "reviews": len(self._reviews),
                  "ops6_audit_rows": len(self._audit),
                  "ops6_policy_version": POLICY_VERSION})
        return m


if __name__ == "__main__":
    ops6 = ServiceOps6()
    ops6.gov.register_operator("agent-a")
    ops6.add_shift("agent-a", 0.0, 8 * 3600.0)
    ops6.gov.register_lang("u1", "fr")
    rc = ops6.gov.face.submit(TicketEvent(
        "demo-1", "u1", "a@b.com", "你好，我的线图打不开了", ts=1000.0))
    print(ops6.draft_for_user(rc, "u1"))
    p = ops6.propose_template(
        "fr", "Votre ticket est bien recu, nous le traitons.",
        "Votre ticket est en verification humaine.", "agent-a")
    ops6.gov.register_operator("agent-b")
    print(ops6.approve_template(p["proposal"], "agent-b"))
    print(ops6.draft_for_user(rc, "u1")["verdict"],
          ops6.daily_report(1000.0))
