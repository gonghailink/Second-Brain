"""收费生存十一样机:保障收口层。
承 pricing10(节律计划/交接双签/SLA 阈值治理/渠道健康/发布闸/
回执复核/年发布登记/评审会/跑道,import 真器官不重写,共享同一
ops/gov 账本),补第十一层:
节律完成登记(真人+证据哈希,逾期完成如实记 late 不洗白,只登记
不自动执行)、月报发布回执(已 published 才可登记外部通道回执,
复核异于登记人,只登记不冒充真通道已通)、年度发布双签确认
(登记后两位不同真人签才 confirmed)、通知渠道切换提案治理
(健康判不过才可提案,双人批只登记不自动切换,执行回执异于
提案/批准人)、SLA 阈值复核节律(周期登记/到期清单,只出计划
不挂 cron)、质量评审行动项(负责人真人+期限,验收异人+证据,
逾期只报)、生存保障包(节律/渠道/发布/跑道一包哈希封存,
缺真值判待补)、运营日报/检查点/审计排水。
口径:生存第一;金额建议值非定案(团队定案报掌舵人,收费施工
时点保留域);钱永不 AI 终裁;S/C/费率与三指标无真值判待补
不编造。未部署,未接生产总线,未接真支付,未挂真 cron。"""
import copy
import hashlib
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "batch53", "pricing10"))
import pricing10  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalAssurance:
    """第十一层:完成登记/发布回执/切换治理/保障包,共享 pricing10 账本。"""

    def __init__(self, rhythm=None):
        self.r = rhythm or pricing10.SurvivalRhythm()
        self.c = self.r.c
        self.g = self.r.g
        self.ops = self.r.ops
        self.completions = {}       # (month,task) -> 完成登记
        self.publish_receipts = {}  # month -> 发布回执
        self.annual_confirms = {}   # year -> 双签确认
        self.switch_proposals = {}  # pid -> 渠道切换提案
        self._switch_seq = 0
        self.sla_review = None      # {period_days,last_reviewed}
        self.action_items = {}      # aid -> 评审行动项
        self._action_seq = 0
        self.audit = []

    def _log(self, kind, detail):
        prev = self.audit[-1]["hash"] if self.audit else "0" * 16
        row = {"seq": len(self.audit) + 1, "kind": kind, "detail": detail, "prev": prev}
        row["hash"] = _h(row)
        self.audit.append(row)
        return row

    @staticmethod
    def _human(actor_kind, what):
        if actor_kind != "human":
            raise ValueError(f"AI {what}拒绝:钱永不 AI 终裁")

    # ---- 节律完成登记(只登记,不自动执行;逾期不洗白) ----
    def register_completion(self, month, task, today, evidence_hash, actor,
                            actor_kind="human"):
        self._human(actor_kind, "登记节律完成")
        if not evidence_hash:
            raise ValueError("完成登记须证据哈希")
        plan = {t["task"]: t["due"] for t in self.r.rhythm_plan(month)["tasks"]}
        if task not in plan:
            raise ValueError(f"未知节律任务:{task}")
        key = f"{month}:{task}"
        if key in self.completions:
            raise ValueError("节律任务已登记完成")
        late = today > plan[task]
        rec = {"month": month, "task": task, "due": plan[task], "done_on": today,
               "late": late,
               "late_days": (date.fromisoformat(today)
                             - date.fromisoformat(plan[task])).days if late else 0,
               "evidence_hash": evidence_hash, "registered_by": actor,
               "auto_executed": False}
        self.completions[key] = rec
        self._log("rhythm_complete", {"key": key, "actor": actor, "late": late})
        return rec

    def rhythm_status11(self, month, today):
        done = [v["task"] for v in self.completions.values() if v["month"] == month]
        st = self.r.rhythm_status(month, today, completed=done)
        st["late_done"] = [v["task"] for v in self.completions.values()
                           if v["month"] == month and v["late"]]
        st["cron_mounted"] = False
        return st

    # ---- 月报发布回执(只登记,不冒充真通道) ----
    def register_publish_receipt(self, month, channel, receipt_hash, actor,
                                 actor_kind="human"):
        self._human(actor_kind, "登记发布回执")
        pub = self.r.publications.get(month)
        if not pub or pub["status"] != "published":
            raise ValueError("月报未 published 不可登记发布回执")
        if not channel or not receipt_hash:
            raise ValueError("发布回执须通道名+回执哈希")
        if month in self.publish_receipts:
            raise ValueError("发布回执已登记")
        rec = {"month": month, "channel": channel, "receipt_hash": receipt_hash,
               "registered_by": actor, "reviewed_by": None, "status": "pending",
               "channel_verified_by_prototype": False,
               "amounts_are_suggestions": True}
        self.publish_receipts[month] = rec
        self._log("publish_receipt", {"month": month, "actor": actor})
        return rec

    def review_publish_receipt(self, month, actor, outcome, evidence_hash,
                               actor_kind="human"):
        self._human(actor_kind, "复核发布回执")
        if outcome not in ("confirmed", "disputed") or not evidence_hash:
            raise ValueError("复核须 confirmed/disputed+证据哈希")
        rec = self.publish_receipts.get(month)
        if rec is None:
            raise ValueError("发布回执未登记不可复核")
        if rec["status"] != "pending":
            raise ValueError("发布回执已复核")
        if actor == rec["registered_by"]:
            raise ValueError("复核人须异于回执登记人")
        rec.update({"reviewed_by": actor, "status": outcome,
                    "evidence_hash": evidence_hash})
        self._log("publish_receipt_review", {"month": month, "actor": actor,
                                             "outcome": outcome})
        return rec

    # ---- 年度发布双签确认 ----
    def sign_annual_publication(self, year, actor, actor_kind="human"):
        self._human(actor_kind, "签核年度发布")
        if year not in self.r.annual_publications:
            raise ValueError("年报发布未登记不可双签确认")
        rec = self.annual_confirms.setdefault(
            year, {"year": year, "signers": [], "status": "pending"})
        if rec["status"] == "confirmed":
            raise ValueError("年度发布已双签确认")
        if actor in rec["signers"]:
            raise ValueError("同一真人不可双签年度发布")
        rec["signers"].append(actor)
        if len(rec["signers"]) >= 2:
            rec["status"] = "confirmed"
        self._log("annual_confirm_sign", {"year": year, "actor": actor,
                                          "status": rec["status"]})
        return rec

    # ---- 通知渠道切换提案治理(只登记,不自动切换) ----
    def propose_channel_switch(self, to_channel, reason_hash, actor,
                               actor_kind="human", fail_line=0.3):
        self._human(actor_kind, "提案渠道切换")
        if not to_channel or not reason_hash:
            raise ValueError("切换提案须目标通道+理由哈希")
        health = self.r.notice_channel_health(fail_line=fail_line)
        if health["verdict"] != "不过":
            raise ValueError(f"渠道健康未判不过({health['verdict']}),不提案切换")
        self._switch_seq += 1
        pid = f"switch-{self._switch_seq}"
        self.switch_proposals[pid] = {
            "pid": pid, "to_channel": to_channel, "reason_hash": reason_hash,
            "proposed_by": actor, "approved_by": None, "status": "pending",
            "health": health, "auto_switched": False}
        self._log("switch_propose", {"pid": pid, "actor": actor})
        return self.switch_proposals[pid]

    def approve_channel_switch(self, pid, actor, actor_kind="human"):
        self._human(actor_kind, "批准渠道切换")
        p = self._switch(pid)
        if p["status"] != "pending":
            raise ValueError("切换提案已裁")
        if actor == p["proposed_by"]:
            raise ValueError("切换自批拒绝,须另一真人")
        p.update({"status": "approved", "approved_by": actor})
        self._log("switch_approve", {"pid": pid, "actor": actor})
        return p  # 批准只登记,不自动切换

    def register_switch_execution(self, pid, actor, receipt_hash,
                                  actor_kind="human"):
        self._human(actor_kind, "登记渠道切换执行")
        p = self._switch(pid)
        if p["status"] != "approved":
            raise ValueError("未批准切换不可登记执行")
        if not receipt_hash:
            raise ValueError("切换执行须回执哈希")
        if actor in (p["proposed_by"], p["approved_by"]):
            raise ValueError("执行登记人须异于提案人与批准人")
        p.update({"status": "executed_registered", "executed_by": actor,
                  "receipt_hash": receipt_hash, "auto_switched": False})
        self._log("switch_execution", {"pid": pid, "actor": actor})
        return p

    def _switch(self, pid):
        if pid not in self.switch_proposals:
            raise ValueError(f"未知切换提案:{pid}")
        return self.switch_proposals[pid]

    # ---- SLA 阈值复核节律(只出计划) ----
    def register_sla_review_cycle(self, period_days, last_reviewed, actor,
                                  actor_kind="human"):
        self._human(actor_kind, "登记 SLA 复核周期")
        if period_days <= 0:
            raise ValueError("复核周期须为正")
        self.sla_review = {"period_days": period_days,
                           "last_reviewed": last_reviewed,
                           "registered_by": actor,
                           "sla_version": self.r.sla["version"]}
        self._log("sla_review_cycle", {"actor": actor, "period_days": period_days})
        return dict(self.sla_review)

    def sla_review_status(self, today):
        if not self.sla_review:
            return {"verdict": "待补", "reason": "SLA 复核周期未登记",
                    "cron_mounted": False}
        elapsed = (date.fromisoformat(today)
                   - date.fromisoformat(self.sla_review["last_reviewed"])).days
        due = elapsed >= self.sla_review["period_days"]
        return {"verdict": "不过" if due else "过", "elapsed_days": elapsed,
                "period_days": self.sla_review["period_days"],
                "review_due": due, "sla": dict(self.r.sla),
                "cron_mounted": False, "auto_reviewed": False}

    # ---- 质量评审行动项 ----
    def add_action_item(self, owner, due, title_hash, actor, actor_kind="human"):
        self._human(actor_kind, "登记评审行动项")
        if not owner or not title_hash:
            raise ValueError("行动项须负责人+标题哈希")
        self._action_seq += 1
        aid = f"action-{self._action_seq}"
        self.action_items[aid] = {"aid": aid, "owner": owner, "due": due,
                                  "title_hash": title_hash,
                                  "created_by": actor, "status": "open",
                                  "accepted_by": None}
        self._log("action_add", {"aid": aid, "actor": actor, "owner": owner})
        return self.action_items[aid]

    def accept_action_item(self, aid, actor, evidence_hash, actor_kind="human"):
        self._human(actor_kind, "验收评审行动项")
        item = self.action_items.get(aid)
        if item is None:
            raise ValueError(f"未知行动项:{aid}")
        if item["status"] != "open":
            raise ValueError("行动项已验收")
        if not evidence_hash:
            raise ValueError("验收须证据哈希")
        if actor == item["owner"]:
            raise ValueError("验收人须异于行动项负责人")
        item.update({"status": "accepted", "accepted_by": actor,
                     "evidence_hash": evidence_hash})
        self._log("action_accept", {"aid": aid, "actor": actor})
        return item

    def action_status(self, today):
        overdue = [a["aid"] for a in self.action_items.values()
                   if a["status"] == "open" and today > a["due"]]
        return {"open": sum(1 for a in self.action_items.values()
                            if a["status"] == "open"),
                "accepted": sum(1 for a in self.action_items.values()
                                if a["status"] == "accepted"),
                "overdue": overdue,
                "verdict": "不过" if overdue else "过",
                "auto_accepted": False}

    # ---- 生存保障包 / 日报 ----
    def assurance_pack(self, today, month, runway_assumptions=None):
        body = {"date": today, "month": month,
                "rhythm": self.rhythm_status11(month, today),
                "channel": self.r.notice_channel_health(),
                "publication": (self.r.publications.get(month) or {}).get("status"),
                "publish_receipt": (self.publish_receipts.get(month) or {}).get("status"),
                "sla_review": self.sla_review_status(today),
                "actions": self.action_status(today),
                "runway": self.r.runway_estimate(runway_assumptions),
                "amounts_are_suggestions": True, "ai_final_money": False,
                "cron_mounted": False}
        pending = [k for k in ("channel", "sla_review", "runway")
                   if body[k].get("verdict") == "待补"]
        bad = [k for k in ("rhythm", "channel", "sla_review", "actions", "runway")
               if body[k].get("verdict") == "不过"]
        body["pending"] = pending
        body["verdict"] = "不过" if bad else ("待补" if pending else "过")
        body["pack_hash"] = _h(body)
        return body

    def daily_pack11(self, today, month):
        return self.assurance_pack(today, month)

    # ---- 检查点 / 审计 ----
    def checkpoint(self):
        body = {"rhythm": self.r.checkpoint(), "completions": self.completions,
                "publish_receipts": self.publish_receipts,
                "annual_confirms": self.annual_confirms,
                "switch_proposals": self.switch_proposals,
                "switch_seq": self._switch_seq, "sla_review": self.sla_review,
                "action_items": self.action_items,
                "action_seq": self._action_seq, "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.r.restore(b["rhythm"])
        self.c, self.g, self.ops = self.r.c, self.r.g, self.r.ops
        self.completions = b["completions"]
        self.publish_receipts = b["publish_receipts"]
        self.annual_confirms = b["annual_confirms"]
        self.switch_proposals, self._switch_seq = b["switch_proposals"], b["switch_seq"]
        self.sla_review = b["sla_review"]
        self.action_items, self._action_seq = b["action_items"], b["action_seq"]
        self.audit = b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing11:{r['seq']}", "kind": r["kind"],
                 "detail": r["detail"], "hash": r["hash"]}
                for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": self.audit[-1]["seq"] if self.audit else cursor}

    def verify_audit(self):
        prev = "0" * 16
        for row in self.audit:
            if row["prev"] != prev:
                return False
            body = {k: row[k] for k in ("seq", "kind", "detail", "prev")}
            if _h(body) != row["hash"]:
                return False
            prev = row["hash"]
        return True


if __name__ == "__main__":
    a = SurvivalAssurance()
    p = a.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    a.ops.gov.raise_alerts(p)
    pack = a.assurance_pack("2026-12-20", "2026-12")
    print(p["operating"], p["team"], pack["verdict"], pack["pending"],
          pack["pack_hash"])
