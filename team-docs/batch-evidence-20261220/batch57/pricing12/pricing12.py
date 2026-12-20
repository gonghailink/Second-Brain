"""收费生存十二样机:保障复核层。
承 pricing11(节律完成登记/发布回执/年度双签/渠道切换治理/
SLA 复核节律/评审行动项/生存保障包,import 真器官不重写,
共享同一 ops/gov 账本),补第十二层:
节律完成复核(逾期完成须异于登记人真人复核+证据,未复核逐项
报偏差,只登记不改完成记录)、发布回执争议处置(confirmed 不开
案,disputed 开跟踪案,处置须异于登记/复核人+证据,争议未清
不许关案冒充已确认)、渠道切换后复测(执行登记后异于执行人
登记复测,渠道健康实账判定,仍不过如实报不冒充已修复)、
SLA 复核完成登记(到期后异于周期登记人登记复核完成才推进
last_reviewed,未到期不冒充复核)、行动项延期治理(提案+异于
提案人与负责人批准才改期限,was_overdue 留痕不洗白,已验收
不可延期)、年度双签复核节律(确认后复核周期登记/到期清单,
只出计划不挂 cron)、保障复核包(复核面一包哈希封存,不过
优先待补次之)、检查点/审计排水。
口径:生存第一;金额建议值非定案(团队定案报掌舵人,收费施工
时点保留域);钱永不 AI 终裁;S/C/费率与三指标无真值判待补
不编造。未部署,未接生产总线,未接真支付,未挂真 cron。"""
import copy
import hashlib
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "batch55", "pricing11"))
import pricing11  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalAssuranceReview:
    """第十二层:完成复核/争议处置/切换复测/延期治理,共享 pricing11 账本。"""

    def __init__(self, assurance=None):
        self.a = assurance or pricing11.SurvivalAssurance()
        self.r = self.a.r
        self.c = self.a.c
        self.g = self.a.g
        self.ops = self.a.ops
        self.completion_reviews = {}  # key -> 复核登记
        self.dispute_cases = {}       # month -> 争议案
        self.switch_retests = {}      # pid -> 复测登记
        self.sla_review_done = []     # 复核完成登记列表
        self.extensions = {}          # eid -> 延期提案
        self._ext_seq = 0
        self.annual_review = None     # {period_days,last_reviewed,year}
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

    # ---- 节律完成复核(逾期须复核,只登记不改记录) ----
    def review_completion(self, month, task, actor, evidence_hash,
                          actor_kind="human"):
        self._human(actor_kind, "复核节律完成")
        key = f"{month}:{task}"
        rec = self.a.completions.get(key)
        if rec is None:
            raise ValueError("节律完成未登记不可复核")
        if not evidence_hash:
            raise ValueError("完成复核须证据哈希")
        if actor == rec["registered_by"]:
            raise ValueError("复核人须异于完成登记人")
        if key in self.completion_reviews:
            raise ValueError("节律完成已复核")
        out = {"key": key, "reviewed_by": actor,
               "evidence_hash": evidence_hash, "late": rec["late"],
               "record_changed": False}
        self.completion_reviews[key] = out
        self._log("completion_review", {"key": key, "actor": actor,
                                        "late": rec["late"]})
        return out

    def completion_review_status(self, month):
        late = [k for k, v in self.a.completions.items()
                if v["month"] == month and v["late"]]
        unreviewed = [k for k in late if k not in self.completion_reviews]
        return {"late_done": late, "unreviewed_late": unreviewed,
                "verdict": "不过" if unreviewed else "过",
                "auto_reviewed": False}

    # ---- 发布回执争议处置 ----
    def open_dispute_case(self, month, actor, actor_kind="human"):
        self._human(actor_kind, "开回执争议案")
        rec = self.a.publish_receipts.get(month)
        if rec is None or rec["status"] != "disputed":
            raise ValueError("回执未 disputed 不开争议案")
        if month in self.dispute_cases:
            raise ValueError("争议案已开")
        case = {"month": month, "opened_by": actor, "status": "open",
                "registered_by": rec["registered_by"],
                "reviewed_by": rec["reviewed_by"],
                "receipt_confirmed": False}
        self.dispute_cases[month] = case
        self._log("dispute_open", {"month": month, "actor": actor})
        return case

    def resolve_dispute_case(self, month, actor, outcome, evidence_hash,
                             actor_kind="human"):
        self._human(actor_kind, "处置回执争议")
        case = self.dispute_cases.get(month)
        if case is None:
            raise ValueError("争议案未开不可处置")
        if case["status"] != "open":
            raise ValueError("争议案已处置")
        if outcome not in ("upheld", "rejected") or not evidence_hash:
            raise ValueError("处置须 upheld/rejected+证据哈希")
        if actor in (case["registered_by"], case["reviewed_by"]):
            raise ValueError("处置人须异于回执登记人与复核人")
        case.update({"status": "resolved", "outcome": outcome,
                     "resolved_by": actor, "evidence_hash": evidence_hash,
                     # 处置登记不等于回执转 confirmed,原账不动
                     "receipt_confirmed": False})
        self._log("dispute_resolve", {"month": month, "actor": actor,
                                      "outcome": outcome})
        return case

    def dispute_status(self):
        open_cases = [m for m, c in self.dispute_cases.items()
                      if c["status"] == "open"]
        return {"open": open_cases,
                "verdict": "不过" if open_cases else "过",
                "auto_resolved": False}

    # ---- 渠道切换后复测(实账判定,仍不过如实报) ----
    def register_switch_retest(self, pid, actor, evidence_hash,
                               actor_kind="human", fail_line=0.3):
        self._human(actor_kind, "登记切换复测")
        p = self.a.switch_proposals.get(pid)
        if p is None:
            raise ValueError(f"未知切换提案:{pid}")
        if p["status"] != "executed_registered":
            raise ValueError("切换未登记执行不可复测")
        if not evidence_hash:
            raise ValueError("切换复测须证据哈希")
        if actor == p["executed_by"]:
            raise ValueError("复测人须异于切换执行登记人")
        if pid in self.switch_retests:
            raise ValueError("切换已复测")
        health = self.r.notice_channel_health(fail_line=fail_line)
        out = {"pid": pid, "retested_by": actor,
               "evidence_hash": evidence_hash, "health": health,
               "verdict": health["verdict"],
               "fixed_claimed": health["verdict"] == "过"}
        self.switch_retests[pid] = out
        self._log("switch_retest", {"pid": pid, "actor": actor,
                                    "verdict": health["verdict"]})
        return out

    # ---- SLA 复核完成登记(到期才可登记,推进 last_reviewed) ----
    def register_sla_review_done(self, today, actor, evidence_hash,
                                 actor_kind="human"):
        self._human(actor_kind, "登记 SLA 复核完成")
        st = self.a.sla_review_status(today)
        if st["verdict"] == "待补":
            raise ValueError("SLA 复核周期未登记不可登记复核完成")
        if not st["review_due"]:
            raise ValueError("SLA 复核未到期,不冒充已复核")
        if not evidence_hash:
            raise ValueError("复核完成须证据哈希")
        if actor == self.a.sla_review["registered_by"]:
            raise ValueError("复核完成登记人须异于周期登记人")
        self.a.sla_review = dict(self.a.sla_review, last_reviewed=today,
                                 sla_version=self.r.sla["version"])
        rec = {"done_on": today, "registered_by": actor,
               "evidence_hash": evidence_hash,
               "sla_version": self.r.sla["version"],
               "auto_reviewed": False}
        self.sla_review_done.append(rec)
        self._log("sla_review_done", {"actor": actor, "done_on": today})
        return rec

    # ---- 行动项延期治理(was_overdue 留痕) ----
    def propose_extension(self, aid, new_due, reason_hash, actor, today,
                          actor_kind="human"):
        self._human(actor_kind, "提案行动项延期")
        item = self.a.action_items.get(aid)
        if item is None:
            raise ValueError(f"未知行动项:{aid}")
        if item["status"] != "open":
            raise ValueError("已验收行动项不可延期")
        if not reason_hash or new_due <= item["due"]:
            raise ValueError("延期须理由哈希且新期限晚于原期限")
        self._ext_seq += 1
        eid = f"ext-{self._ext_seq}"
        self.extensions[eid] = {
            "eid": eid, "aid": aid, "old_due": item["due"],
            "new_due": new_due, "reason_hash": reason_hash,
            "proposed_by": actor, "approved_by": None, "status": "pending",
            "was_overdue": today > item["due"]}
        self._log("extension_propose", {"eid": eid, "aid": aid, "actor": actor})
        return self.extensions[eid]

    def approve_extension(self, eid, actor, actor_kind="human"):
        self._human(actor_kind, "批准行动项延期")
        ext = self.extensions.get(eid)
        if ext is None:
            raise ValueError(f"未知延期提案:{eid}")
        if ext["status"] != "pending":
            raise ValueError("延期提案已裁")
        item = self.a.action_items[ext["aid"]]
        if actor in (ext["proposed_by"], item["owner"]):
            raise ValueError("批准人须异于延期提案人与行动项负责人")
        item["due"] = ext["new_due"]
        item["was_overdue"] = ext["was_overdue"]  # 留痕不洗白
        ext.update({"status": "approved", "approved_by": actor})
        self._log("extension_approve", {"eid": eid, "actor": actor,
                                        "was_overdue": ext["was_overdue"]})
        return ext

    # ---- 年度双签复核节律(只出计划) ----
    def register_annual_review_cycle(self, year, period_days, last_reviewed,
                                     actor, actor_kind="human"):
        self._human(actor_kind, "登记年度复核周期")
        conf = self.a.annual_confirms.get(year)
        if not conf or conf["status"] != "confirmed":
            raise ValueError("年度发布未双签确认不可登记复核周期")
        if period_days <= 0:
            raise ValueError("复核周期须为正")
        self.annual_review = {"year": year, "period_days": period_days,
                              "last_reviewed": last_reviewed,
                              "registered_by": actor}
        self._log("annual_review_cycle", {"year": year, "actor": actor})
        return dict(self.annual_review)

    def annual_review_status(self, today):
        if not self.annual_review:
            return {"verdict": "待补", "reason": "年度复核周期未登记",
                    "cron_mounted": False}
        elapsed = (date.fromisoformat(today)
                   - date.fromisoformat(self.annual_review["last_reviewed"])).days
        due = elapsed >= self.annual_review["period_days"]
        return {"verdict": "不过" if due else "过", "elapsed_days": elapsed,
                "period_days": self.annual_review["period_days"],
                "review_due": due, "cron_mounted": False,
                "auto_reviewed": False}

    # ---- 保障复核包 / 日报 ----
    def review_pack(self, today, month, runway_assumptions=None):
        body = {"date": today, "month": month,
                "assurance": self.a.assurance_pack(today, month,
                                                   runway_assumptions),
                "completion_review": self.completion_review_status(month),
                "disputes": self.dispute_status(),
                "switch_retests": {k: v["verdict"]
                                   for k, v in self.switch_retests.items()},
                "annual_review": self.annual_review_status(today),
                "amounts_are_suggestions": True, "ai_final_money": False,
                "cron_mounted": False}
        pending = []
        if body["assurance"]["verdict"] == "待补":
            pending.append("assurance")
        if body["annual_review"]["verdict"] == "待补":
            pending.append("annual_review")
        bad = [k for k in ("completion_review", "disputes", "annual_review")
               if body[k].get("verdict") == "不过"]
        if body["assurance"]["verdict"] == "不过":
            bad.append("assurance")
        if any(v == "不过" for v in body["switch_retests"].values()):
            bad.append("switch_retests")
        body["pending"] = pending
        body["verdict"] = "不过" if bad else ("待补" if pending else "过")
        body["pack_hash"] = _h(body)
        return body

    def daily_pack12(self, today, month):
        return self.review_pack(today, month)

    # ---- 检查点 / 审计 ----
    def checkpoint(self):
        body = {"assurance": self.a.checkpoint(),
                "completion_reviews": self.completion_reviews,
                "dispute_cases": self.dispute_cases,
                "switch_retests": self.switch_retests,
                "sla_review_done": self.sla_review_done,
                "extensions": self.extensions, "ext_seq": self._ext_seq,
                "annual_review": self.annual_review, "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.a.restore(b["assurance"])
        self.r, self.c, self.g, self.ops = self.a.r, self.a.c, self.a.g, self.a.ops
        self.completion_reviews = b["completion_reviews"]
        self.dispute_cases = b["dispute_cases"]
        self.switch_retests = b["switch_retests"]
        self.sla_review_done = b["sla_review_done"]
        self.extensions, self._ext_seq = b["extensions"], b["ext_seq"]
        self.annual_review = b["annual_review"]
        self.audit = b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing12:{r['seq']}", "kind": r["kind"],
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
    x = SurvivalAssuranceReview()
    p = x.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    x.ops.gov.raise_alerts(p)
    pack = x.review_pack("2026-12-20", "2026-12")
    print(p["operating"], p["team"], pack["verdict"], pack["pending"],
          pack["pack_hash"])
