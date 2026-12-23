"""收费生存十五样机:监督复核闭环收口层。
承 pricing14(完成监督复核/争议监督复核/复测跟踪升级确认/SLA
监督复核/延期监督复核/年度完成监督/监督复核包,import 真器官
不重写,共享同一 ops/gov 账本),补第十五层:
完成复核的复核(已复核逾期完成须第五真人复核+证据,未复核逐项
报偏差,只登记不改记录)、争议复核的复核(异于登记/回执复核/
开案/处置/监督/复核人,复核不等于回执转 confirmed)、复测升级
监督(已确认升级须异于升级/确认/认领人监督,未确认不可监督冒充,
监督不关闭跟踪不冒充已修复)、SLA 复核的复核、延期复核的复核
(was_overdue 留痕)、年度监督复核(异于周期登记/完成登记/监督人,
复核不推进 last_reviewed)、监督复核收口包(不过优先待补次之)、
检查点(深拷贝防活引用污染)/审计排水。
口径:生存第一;金额建议值非定案;钱永不 AI 终裁;S/C/费率与
三指标无真值判待补不编造。未部署,未接生产总线,未挂真 cron。"""
import copy
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..",
                                "batch63", "pricing14"))
import pricing14  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(
        obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalOversightClosure:
    """第十五层:复核的复核/升级监督/年度监督复核,共享 pricing14 账本。"""

    def __init__(self, review=None):
        self.w = review or pricing14.SurvivalOversightReview()
        self.o, self.v, self.a = self.w.o, self.w.v, self.w.a
        self.r, self.c = self.w.r, self.w.c
        self.g, self.ops = self.w.g, self.w.ops
        self.completion_closure = {}
        self.dispute_closure = {}
        self.escalation_oversight = {}
        self.sla_closure = []
        self.extension_closure = {}
        self.annual_closure = []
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

    # ---- 完成复核的复核(第五人,只登记不改记录) ----
    def review_completion_closure(self, month, task, actor,
                                  evidence_hash, actor_kind="human"):
        self._human(actor_kind, "复核完成监督复核")
        key = f"{month}:{task}"
        rev = self.w.completion_reviews.get(key)
        if rev is None:
            raise ValueError("完成监督未复核不可再复核")
        if not evidence_hash:
            raise ValueError("完成复核的复核须证据哈希")
        rec = self.a.completions[key]
        first = self.v.completion_reviews[key]
        ov = self.o.completion_oversight[key]
        if actor in (rec["registered_by"], first["reviewed_by"],
                     ov["oversight_by"], rev["reviewed_by"]):
            raise ValueError("复核人须异于登记/复核/监督/再复核人")
        if key in self.completion_closure:
            raise ValueError("完成监督复核已再复核")
        out = {"key": key, "reviewed_by": actor,
               "evidence_hash": evidence_hash, "late": rec["late"],
               "record_changed": False}
        self.completion_closure[key] = out
        self._log("completion_closure_review",
                  {"key": key, "actor": actor, "late": rec["late"]})
        return out

    def completion_closure_status(self, month):
        reviewed = [k for k in self.w.completion_reviews
                    if k.startswith(month + ":")]
        unclosed = [k for k in reviewed
                    if k not in self.completion_closure]
        return {"reviewed": reviewed, "unclosed": unclosed,
                "verdict": "不过" if unclosed else "过",
                "auto_reviewed": False}

    # ---- 争议复核的复核(复核不转 confirmed) ----
    def review_dispute_closure(self, month, actor, evidence_hash,
                               actor_kind="human"):
        self._human(actor_kind, "复核争议监督复核")
        rev = self.w.dispute_reviews.get(month)
        if rev is None:
            raise ValueError("争议监督未复核不可再复核")
        if not evidence_hash:
            raise ValueError("争议复核的复核须证据哈希")
        case = self.v.dispute_cases[month]
        ov = self.o.dispute_oversight[month]
        if actor in (case["registered_by"], case["reviewed_by"],
                     case["opened_by"], case["resolved_by"],
                     ov["oversight_by"], rev["reviewed_by"]):
            raise ValueError("复核人须异于登记/回执复核/开案/处置/监督/再复核人")
        if month in self.dispute_closure:
            raise ValueError("争议监督复核已再复核")
        out = {"month": month, "reviewed_by": actor,
               "evidence_hash": evidence_hash, "outcome": case["outcome"],
               "receipt_confirmed": False}
        self.dispute_closure[month] = out
        self._log("dispute_closure_review",
                  {"month": month, "actor": actor})
        return out

    # ---- 复测升级监督(未确认不可监督冒充) ----
    def oversee_retest_escalation(self, pid, actor, evidence_hash,
                                  actor_kind="human"):
        self._human(actor_kind, "监督复测跟踪升级")
        esc = self.w.retest_escalations.get(pid)
        if esc is None:
            raise ValueError("复测跟踪未升级不可监督")
        if "confirmed_by" not in esc:
            raise ValueError("复测升级未确认不可监督冒充")
        if not evidence_hash:
            raise ValueError("升级监督须证据哈希")
        tr = self.o.retest_tracking[pid]
        if actor in (esc["escalated_by"], esc["confirmed_by"],
                     tr["claimed_by"]):
            raise ValueError("监督人须异于升级/确认/跟踪认领人")
        if pid in self.escalation_oversight:
            raise ValueError("复测升级已监督")
        out = {"pid": pid, "oversight_by": actor,
               "evidence_hash": evidence_hash,
               "tracking_closed": tr["status"] != "open",
               "auto_switched": False, "fixed_claimed": False}
        self.escalation_oversight[pid] = out
        self._log("retest_escalation_oversight",
                  {"pid": pid, "actor": actor})
        return out

    def escalation_oversight_status(self):
        confirmed = [p for p, e in self.w.retest_escalations.items()
                     if "confirmed_by" in e]
        unoverseen = [p for p in confirmed
                      if p not in self.escalation_oversight]
        return {"confirmed": confirmed, "unoverseen": unoverseen,
                "verdict": "不过" if unoverseen else "过",
                "auto_overseen": False}

    # ---- SLA 复核的复核 ----
    def review_sla_closure(self, actor, evidence_hash,
                           actor_kind="human"):
        self._human(actor_kind, "复核 SLA 监督复核")
        if not self.w.sla_reviews:
            raise ValueError("SLA 监督未复核不可再复核")
        if not evidence_hash:
            raise ValueError("SLA 复核的复核须证据哈希")
        last_rev = self.w.sla_reviews[-1]
        last_ov = self.o.sla_oversight[-1]
        last_done = self.v.sla_review_done[-1]
        if actor in (last_done["registered_by"],
                     self.a.sla_review["registered_by"],
                     last_ov["oversight_by"], last_rev["reviewed_by"]):
            raise ValueError("复核人须异于完成登记/周期登记/监督/再复核人")
        if any(r["done_on"] == last_rev["done_on"]
               for r in self.sla_closure):
            raise ValueError("该次 SLA 复核已再复核")
        out = {"done_on": last_rev["done_on"], "reviewed_by": actor,
               "evidence_hash": evidence_hash, "auto_reviewed": False}
        self.sla_closure.append(out)
        self._log("sla_closure_review", {"actor": actor,
                                         "done_on": last_rev["done_on"]})
        return out

    # ---- 延期复核的复核(was_overdue 留痕) ----
    def review_extension_closure(self, eid, actor, evidence_hash,
                                 actor_kind="human"):
        self._human(actor_kind, "复核延期监督复核")
        rev = self.w.extension_reviews.get(eid)
        if rev is None:
            raise ValueError("延期监督未复核不可再复核")
        if not evidence_hash:
            raise ValueError("延期复核的复核须证据哈希")
        ext = self.v.extensions[eid]
        item = self.a.action_items[ext["aid"]]
        ov = self.o.extension_oversight[eid]
        if actor in (ext["proposed_by"], ext["approved_by"], item["owner"],
                     ov["oversight_by"], rev["reviewed_by"]):
            raise ValueError("复核人须异于提案/批准/负责人/监督/再复核人")
        if eid in self.extension_closure:
            raise ValueError("延期监督复核已再复核")
        out = {"eid": eid, "reviewed_by": actor,
               "evidence_hash": evidence_hash,
               "was_overdue": ext["was_overdue"], "due_changed": False}
        self.extension_closure[eid] = out
        self._log("extension_closure_review",
                  {"eid": eid, "actor": actor,
                   "was_overdue": ext["was_overdue"]})
        return out

    # ---- 年度监督复核(不推进 last_reviewed) ----
    def review_annual_oversight(self, actor, evidence_hash,
                                actor_kind="human"):
        self._human(actor_kind, "复核年度完成监督")
        if not self.w.annual_oversight:
            raise ValueError("年度完成未监督不可复核")
        if not evidence_hash:
            raise ValueError("年度监督复核须证据哈希")
        last_ov = self.w.annual_oversight[-1]
        last_done = self.o.annual_done[-1]
        if actor in (last_done["registered_by"],
                     self.v.annual_review["registered_by"],
                     last_ov["oversight_by"]):
            raise ValueError("复核人须异于完成登记/周期登记/监督人")
        if any(r["done_on"] == last_ov["done_on"]
               for r in self.annual_closure):
            raise ValueError("该次年度监督已复核")
        out = {"done_on": last_ov["done_on"], "reviewed_by": actor,
               "evidence_hash": evidence_hash, "auto_reviewed": False,
               "last_reviewed_changed": False, "cron_mounted": False}
        self.annual_closure.append(out)
        self._log("annual_oversight_review",
                  {"actor": actor, "done_on": last_ov["done_on"]})
        return out

    # ---- 监督复核收口包 / 日报 ----
    def closure_pack(self, today, month, runway_assumptions=None):
        body = {"date": today, "month": month,
                "review": self.w.oversight_review_pack(
                    today, month, runway_assumptions),
                "completion_closure":
                    self.completion_closure_status(month),
                "dispute_closed": sorted(self.dispute_closure),
                "escalation_oversight":
                    self.escalation_oversight_status(),
                "annual_closure": len(self.annual_closure),
                "amounts_are_suggestions": True, "ai_final_money": False,
                "cron_mounted": False}
        pending = []
        if body["review"]["verdict"] == "待补":
            pending.append("review")
        bad = []
        if body["review"]["verdict"] == "不过":
            bad.append("review")
        if body["completion_closure"]["verdict"] == "不过":
            bad.append("completion_closure")
        if body["escalation_oversight"]["verdict"] == "不过":
            bad.append("escalation_oversight")
        body["pending"] = pending
        body["verdict"] = "不过" if bad else ("待补" if pending else "过")
        body["pack_hash"] = _h(body)
        return body

    def daily_pack15(self, today, month):
        return self.closure_pack(today, month)

    # ---- 检查点 / 审计 ----
    def checkpoint(self):
        body = {"review": self.w.checkpoint(),
                "completion_closure": self.completion_closure,
                "dispute_closure": self.dispute_closure,
                "escalation_oversight": self.escalation_oversight,
                "sla_closure": self.sla_closure,
                "extension_closure": self.extension_closure,
                "annual_closure": self.annual_closure,
                "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.w.restore(b["review"])
        self.o, self.v, self.a = self.w.o, self.w.v, self.w.a
        self.r, self.c = self.w.r, self.w.c
        self.g, self.ops = self.w.g, self.w.ops
        self.completion_closure = b["completion_closure"]
        self.dispute_closure = b["dispute_closure"]
        self.escalation_oversight = b["escalation_oversight"]
        self.sla_closure = b["sla_closure"]
        self.extension_closure = b["extension_closure"]
        self.annual_closure = b["annual_closure"]
        self.audit = b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing15:{r['seq']}", "kind": r["kind"],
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
    x = SurvivalOversightClosure()
    p = x.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    x.ops.gov.raise_alerts(p)
    pack = x.closure_pack("2026-12-20", "2026-12")
    print(p["operating"], p["team"], pack["verdict"], pack["pending"],
          pack["pack_hash"])
