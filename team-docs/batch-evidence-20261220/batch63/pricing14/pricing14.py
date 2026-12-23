"""收费生存十四样机:监督复核闭环层。
承 pricing13(完成复核监督/争议处置复核/切换复测跟踪/SLA 监督/
延期批准复核/年度复核完成登记/监督包,import 真器官不重写,
共享同一 ops/gov 账本),补第十四层:
完成监督复核(已监督逾期完成须第四真人复核+证据,未复核逐项报
偏差,只登记不改记录)、争议监督复核(已复核争议须异于登记/回执
复核/开案/处置/监督人复核,复核不等于回执转 confirmed)、
复测跟踪升级(开案时刻/超龄阈值假设显式传入,缺失判待补不编造,
未超龄判过、超龄升级判不过,确认异于升级/认领人,升级不关闭
跟踪不冒充已修复)、SLA 监督复核、延期监督复核(was_overdue
留痕)、年度完成监督(异于周期登记人与完成登记人,监督不推进
last_reviewed)、监督复核包(不过优先待补次之)、检查点(深拷贝
防活引用污染)/审计排水。
口径:生存第一;金额建议值非定案;钱永不 AI 终裁;S/C/费率与
三指标无真值判待补不编造。未部署,未接生产总线,未挂真 cron。"""
import copy
import hashlib
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..",
                                "batch60", "pricing13"))
import pricing13  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(
        obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalOversightReview:
    """第十四层:监督复核/跟踪升级/年度监督,共享 pricing13 账本。"""

    def __init__(self, oversight=None):
        self.o = oversight or pricing13.SurvivalOversight()
        self.v, self.a = self.o.v, self.o.a
        self.r, self.c, self.g, self.ops = self.o.r, self.o.c, self.o.g, self.o.ops
        self.completion_reviews = {}
        self.dispute_reviews = {}
        self.retest_escalations = {}
        self.sla_reviews = []
        self.extension_reviews = {}
        self.annual_oversight = []
        self.audit = []

    def _log(self, kind, detail):
        prev = self.audit[-1]["hash"] if self.audit else "0" * 16
        row = {"seq": len(self.audit) + 1, "kind": kind,
               "detail": detail, "prev": prev}
        row["hash"] = _h(row)
        self.audit.append(row)
        return row

    @staticmethod
    def _human(actor_kind, what):
        if actor_kind != "human":
            raise ValueError(f"AI {what}拒绝:钱永不 AI 终裁")

    # ---- 完成监督复核(第四人,只登记不改记录) ----
    def review_completion_oversight(self, month, task, actor,
                                    evidence_hash, actor_kind="human"):
        self._human(actor_kind, "复核完成监督")
        key = f"{month}:{task}"
        ov = self.o.completion_oversight.get(key)
        if ov is None:
            raise ValueError("节律完成未监督不可复核")
        if not evidence_hash:
            raise ValueError("完成监督复核须证据哈希")
        rec = self.a.completions[key]
        rev = self.v.completion_reviews[key]
        if actor in (rec["registered_by"], rev["reviewed_by"],
                     ov["oversight_by"]):
            raise ValueError("复核人须异于登记/复核/监督人")
        if key in self.completion_reviews:
            raise ValueError("完成监督已复核")
        out = {"key": key, "reviewed_by": actor,
               "evidence_hash": evidence_hash, "late": rec["late"],
               "record_changed": False}
        self.completion_reviews[key] = out
        self._log("completion_oversight_review",
                  {"key": key, "actor": actor, "late": rec["late"]})
        return out

    def completion_review_status(self, month):
        overseen = [k for k in self.o.completion_oversight
                    if k.startswith(month + ":")]
        unreviewed = [k for k in overseen
                      if k not in self.completion_reviews]
        return {"overseen": overseen, "unreviewed": unreviewed,
                "verdict": "不过" if unreviewed else "过",
                "auto_reviewed": False}

    # ---- 争议监督复核(复核不转 confirmed) ----
    def review_dispute_oversight(self, month, actor, evidence_hash,
                                 actor_kind="human"):
        self._human(actor_kind, "复核争议监督")
        ov = self.o.dispute_oversight.get(month)
        if ov is None:
            raise ValueError("争议未监督不可复核")
        if not evidence_hash:
            raise ValueError("争议监督复核须证据哈希")
        case = self.v.dispute_cases[month]
        if actor in (case["registered_by"], case["reviewed_by"],
                     case["opened_by"], case["resolved_by"],
                     ov["oversight_by"]):
            raise ValueError("复核人须异于登记/回执复核/开案/处置/监督人")
        if month in self.dispute_reviews:
            raise ValueError("争议监督已复核")
        out = {"month": month, "reviewed_by": actor,
               "evidence_hash": evidence_hash, "outcome": case["outcome"],
               "receipt_confirmed": False}
        self.dispute_reviews[month] = out
        self._log("dispute_oversight_review",
                  {"month": month, "actor": actor})
        return out

    # ---- 复测跟踪升级(假设显式,缺失待补) ----
    def escalate_retest_tracking(self, pid, today, actor,
                                 opened_on=None, max_age_days=None,
                                 actor_kind="human"):
        self._human(actor_kind, "升级复测跟踪")
        tr = self.o.retest_tracking.get(pid)
        if tr is None or tr["status"] != "open":
            raise ValueError("复测跟踪未开或已关不可升级")
        if opened_on is None or max_age_days is None:
            return {"pid": pid, "verdict": "待补",
                    "reason": "开案时刻/超龄阈值假设缺失不编造",
                    "escalated": False, "auto_switched": False}
        age = (date.fromisoformat(today)
               - date.fromisoformat(opened_on)).days
        if age < 0:
            raise ValueError("开案时刻晚于今日,假设不成立")
        if age <= max_age_days:
            return {"pid": pid, "verdict": "过", "age_days": age,
                    "escalated": False, "auto_switched": False}
        if pid in self.retest_escalations:
            raise ValueError("复测跟踪已升级")
        out = {"pid": pid, "verdict": "不过", "age_days": age,
               "max_age_days": max_age_days, "escalated_by": actor,
               "escalated": True, "tracking_closed": False,
               "auto_switched": False, "fixed_claimed": False}
        self.retest_escalations[pid] = out
        self._log("retest_tracking_escalation",
                  {"pid": pid, "actor": actor, "age_days": age})
        return out

    def confirm_retest_escalation(self, pid, actor, evidence_hash,
                                  actor_kind="human"):
        self._human(actor_kind, "确认复测跟踪升级")
        esc = self.retest_escalations.get(pid)
        if esc is None:
            raise ValueError("复测跟踪未升级不可确认")
        if not evidence_hash:
            raise ValueError("升级确认须证据哈希")
        tr = self.o.retest_tracking[pid]
        if actor in (esc["escalated_by"], tr["claimed_by"]):
            raise ValueError("确认人须异于升级人与跟踪认领人")
        if "confirmed_by" in esc:
            raise ValueError("复测跟踪升级已确认")
        esc.update({"confirmed_by": actor, "evidence_hash": evidence_hash,
                    "tracking_closed": False, "fixed_claimed": False})
        self._log("retest_escalation_confirm",
                  {"pid": pid, "actor": actor})
        return esc

    # ---- SLA 监督复核 ----
    def review_sla_oversight(self, actor, evidence_hash,
                             actor_kind="human"):
        self._human(actor_kind, "复核 SLA 监督")
        if not self.o.sla_oversight:
            raise ValueError("SLA 未监督不可复核")
        if not evidence_hash:
            raise ValueError("SLA 监督复核须证据哈希")
        last_ov = self.o.sla_oversight[-1]
        last_done = self.v.sla_review_done[-1]
        if actor in (last_done["registered_by"],
                     self.a.sla_review["registered_by"],
                     last_ov["oversight_by"]):
            raise ValueError("复核人须异于完成登记/周期登记/监督人")
        if any(r["done_on"] == last_ov["done_on"]
               for r in self.sla_reviews):
            raise ValueError("该次 SLA 监督已复核")
        out = {"done_on": last_ov["done_on"], "reviewed_by": actor,
               "evidence_hash": evidence_hash, "auto_reviewed": False}
        self.sla_reviews.append(out)
        self._log("sla_oversight_review", {"actor": actor,
                                           "done_on": last_ov["done_on"]})
        return out

    # ---- 延期监督复核(was_overdue 留痕) ----
    def review_extension_oversight(self, eid, actor, evidence_hash,
                                   actor_kind="human"):
        self._human(actor_kind, "复核延期监督")
        ov = self.o.extension_oversight.get(eid)
        if ov is None:
            raise ValueError("延期未监督不可复核")
        if not evidence_hash:
            raise ValueError("延期监督复核须证据哈希")
        ext = self.v.extensions[eid]
        item = self.a.action_items[ext["aid"]]
        if actor in (ext["proposed_by"], ext["approved_by"], item["owner"],
                     ov["oversight_by"]):
            raise ValueError("复核人须异于提案/批准/负责人/监督人")
        if eid in self.extension_reviews:
            raise ValueError("延期监督已复核")
        out = {"eid": eid, "reviewed_by": actor,
               "evidence_hash": evidence_hash,
               "was_overdue": ext["was_overdue"], "due_changed": False}
        self.extension_reviews[eid] = out
        self._log("extension_oversight_review",
                  {"eid": eid, "actor": actor,
                   "was_overdue": ext["was_overdue"]})
        return out

    # ---- 年度完成监督(不推进 last_reviewed) ----
    def oversee_annual_done(self, actor, evidence_hash,
                            actor_kind="human"):
        self._human(actor_kind, "监督年度复核完成")
        if not self.o.annual_done:
            raise ValueError("年度复核完成未登记不可监督")
        if not evidence_hash:
            raise ValueError("年度监督须证据哈希")
        last = self.o.annual_done[-1]
        if actor in (last["registered_by"],
                     self.v.annual_review["registered_by"]):
            raise ValueError("监督人须异于完成登记人与周期登记人")
        if any(r["done_on"] == last["done_on"]
               for r in self.annual_oversight):
            raise ValueError("该次年度完成已监督")
        out = {"done_on": last["done_on"], "oversight_by": actor,
               "evidence_hash": evidence_hash, "auto_reviewed": False,
               "last_reviewed_changed": False, "cron_mounted": False}
        self.annual_oversight.append(out)
        self._log("annual_done_oversight",
                  {"actor": actor, "done_on": last["done_on"]})
        return out

    # ---- 监督复核包 / 日报 ----
    def oversight_review_pack(self, today, month, runway_assumptions=None):
        body = {"date": today, "month": month,
                "oversight": self.o.oversight_pack(today, month,
                                                   runway_assumptions),
                "completion_review":
                    self.completion_review_status(month),
                "dispute_reviewed": sorted(self.dispute_reviews),
                "retest_escalated": sorted(self.retest_escalations),
                "annual_oversight": len(self.annual_oversight),
                "amounts_are_suggestions": True, "ai_final_money": False,
                "cron_mounted": False}
        pending = []
        if body["oversight"]["verdict"] == "待补":
            pending.append("oversight")
        bad = []
        if body["oversight"]["verdict"] == "不过":
            bad.append("oversight")
        if body["completion_review"]["verdict"] == "不过":
            bad.append("completion_review")
        if body["retest_escalated"]:
            bad.append("retest_escalation")
        body["pending"] = pending
        body["verdict"] = "不过" if bad else ("待补" if pending else "过")
        body["pack_hash"] = _h(body)
        return body

    def daily_pack14(self, today, month):
        return self.oversight_review_pack(today, month)

    # ---- 检查点 / 审计 ----
    def checkpoint(self):
        body = {"oversight": self.o.checkpoint(),
                "completion_reviews": self.completion_reviews,
                "dispute_reviews": self.dispute_reviews,
                "retest_escalations": self.retest_escalations,
                "sla_reviews": self.sla_reviews,
                "extension_reviews": self.extension_reviews,
                "annual_oversight": self.annual_oversight,
                "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.o.restore(b["oversight"])
        self.v, self.a = self.o.v, self.o.a
        self.r, self.c, self.g, self.ops = self.o.r, self.o.c, self.o.g, self.o.ops
        self.completion_reviews = b["completion_reviews"]
        self.dispute_reviews = b["dispute_reviews"]
        self.retest_escalations = b["retest_escalations"]
        self.sla_reviews = b["sla_reviews"]
        self.extension_reviews = b["extension_reviews"]
        self.annual_oversight = b["annual_oversight"]
        self.audit = b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing14:{r['seq']}", "kind": r["kind"],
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
    x = SurvivalOversightReview()
    p = x.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    x.ops.gov.raise_alerts(p)
    pack = x.oversight_review_pack("2026-12-20", "2026-12")
    print(p["operating"], p["team"], pack["verdict"], pack["pending"],
          pack["pack_hash"])
