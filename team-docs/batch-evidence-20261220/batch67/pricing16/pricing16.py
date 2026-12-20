"""收费生存十六样机:监督复核收口监督层。
承 pricing15(完成复核的复核/争议复核的复核/复测升级监督/SLA
复核的复核/延期复核的复核/年度监督复核/监督复核收口包,import
真器官不重写,共享同一 ops/gov 账本),补第十六层:
完成收口监督(已收口逾期完成须第六真人监督+证据,未监督逐项报
偏差,只登记不改记录)、争议收口监督(异于登记/回执复核/开案/
处置/监督/再复核/收口复核人,监督不等于回执转 confirmed)、
升级监督复核(已监督升级须异于升级/确认/认领/监督人复核,未监督
不可复核冒充,复核不关闭跟踪不冒充已修复)、SLA 收口监督、
延期收口监督(was_overdue 留痕)、年度收口监督(异于周期登记/
完成登记/监督/收口复核人,监督不推进 last_reviewed)、收口监督
包(不过优先待补次之)、检查点(深拷贝防活引用污染)/审计排水。
口径:生存第一;金额建议值非定案;钱永不 AI 终裁;S/C/费率与
三指标无真值判待补不编造。未部署,未接生产总线,未挂真 cron。"""
import copy
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..",
                                "batch65", "pricing15"))
import pricing15  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(
        obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalClosureOversight:
    """第十六层:收口监督/升级监督复核,共享 pricing15 账本。"""

    def __init__(self, closure=None):
        self.x = closure or pricing15.SurvivalOversightClosure()
        self.w = self.x.w
        self.o, self.v, self.a = self.x.o, self.x.v, self.x.a
        self.r, self.c = self.x.r, self.x.c
        self.g, self.ops = self.x.g, self.x.ops
        self.completion_oversight = {}
        self.dispute_oversight = {}
        self.escalation_review = {}
        self.sla_oversight = []
        self.extension_oversight = {}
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

    # ---- 完成收口监督(第六人,只登记不改记录) ----
    def oversee_completion_closure(self, month, task, actor,
                                   evidence_hash, actor_kind="human"):
        self._human(actor_kind, "监督完成收口复核")
        key = f"{month}:{task}"
        clo = self.x.completion_closure.get(key)
        if clo is None:
            raise ValueError("完成监督复核未收口不可监督")
        if not evidence_hash:
            raise ValueError("完成收口监督须证据哈希")
        rec = self.a.completions[key]
        first = self.v.completion_reviews[key]
        ov = self.o.completion_oversight[key]
        rev = self.w.completion_reviews[key]
        if actor in (rec["registered_by"], first["reviewed_by"],
                     ov["oversight_by"], rev["reviewed_by"],
                     clo["reviewed_by"]):
            raise ValueError("监督人须异于登记/复核/监督/再复核/收口复核人")
        if key in self.completion_oversight:
            raise ValueError("完成收口已监督")
        out = {"key": key, "oversight_by": actor,
               "evidence_hash": evidence_hash, "late": rec["late"],
               "record_changed": False}
        self.completion_oversight[key] = out
        self._log("completion_closure_oversight",
                  {"key": key, "actor": actor, "late": rec["late"]})
        return out

    def completion_oversight_status(self, month):
        closed = [k for k in self.x.completion_closure
                  if k.startswith(month + ":")]
        unoverseen = [k for k in closed
                       if k not in self.completion_oversight]
        return {"closed": closed, "unoverseen": unoverseen,
                "verdict": "不过" if unoverseen else "过",
                "auto_overseen": False}

    # ---- 争议收口监督(监督不转 confirmed) ----
    def oversee_dispute_closure(self, month, actor, evidence_hash,
                                actor_kind="human"):
        self._human(actor_kind, "监督争议收口复核")
        clo = self.x.dispute_closure.get(month)
        if clo is None:
            raise ValueError("争议监督复核未收口不可监督")
        if not evidence_hash:
            raise ValueError("争议收口监督须证据哈希")
        case = self.v.dispute_cases[month]
        ov = self.o.dispute_oversight[month]
        rev = self.w.dispute_reviews[month]
        if actor in (case["registered_by"], case["reviewed_by"],
                     case["opened_by"], case["resolved_by"],
                     ov["oversight_by"], rev["reviewed_by"],
                     clo["reviewed_by"]):
            raise ValueError(
                "监督人须异于登记/回执复核/开案/处置/监督/再复核/收口复核人")
        if month in self.dispute_oversight:
            raise ValueError("争议收口已监督")
        out = {"month": month, "oversight_by": actor,
               "evidence_hash": evidence_hash, "outcome": case["outcome"],
               "receipt_confirmed": False}
        self.dispute_oversight[month] = out
        self._log("dispute_closure_oversight",
                  {"month": month, "actor": actor})
        return out

    # ---- 升级监督复核(未监督不可复核冒充) ----
    def review_escalation_oversight(self, pid, actor, evidence_hash,
                                    actor_kind="human"):
        self._human(actor_kind, "复核复测升级监督")
        ov = self.x.escalation_oversight.get(pid)
        if ov is None:
            raise ValueError("复测升级未监督不可复核")
        if not evidence_hash:
            raise ValueError("升级监督复核须证据哈希")
        esc = self.w.retest_escalations[pid]
        tr = self.o.retest_tracking[pid]
        if actor in (esc["escalated_by"], esc["confirmed_by"],
                     tr["claimed_by"], ov["oversight_by"]):
            raise ValueError("复核人须异于升级/确认/跟踪认领/监督人")
        if pid in self.escalation_review:
            raise ValueError("复测升级监督已复核")
        out = {"pid": pid, "reviewed_by": actor,
               "evidence_hash": evidence_hash,
               "tracking_closed": tr["status"] != "open",
               "auto_switched": False, "fixed_claimed": False}
        self.escalation_review[pid] = out
        self._log("retest_escalation_oversight_review",
                  {"pid": pid, "actor": actor})
        return out

    def escalation_review_status(self):
        overseen = list(self.x.escalation_oversight)
        unreviewed = [p for p in overseen
                      if p not in self.escalation_review]
        return {"overseen": overseen, "unreviewed": unreviewed,
                "verdict": "不过" if unreviewed else "过",
                "auto_reviewed": False}

    # ---- SLA 收口监督 ----
    def oversee_sla_closure(self, actor, evidence_hash,
                            actor_kind="human"):
        self._human(actor_kind, "监督 SLA 收口复核")
        if not self.x.sla_closure:
            raise ValueError("SLA 监督复核未收口不可监督")
        if not evidence_hash:
            raise ValueError("SLA 收口监督须证据哈希")
        last_clo = self.x.sla_closure[-1]
        last_rev = self.w.sla_reviews[-1]
        last_ov = self.o.sla_oversight[-1]
        last_done = self.v.sla_review_done[-1]
        if actor in (last_done["registered_by"],
                     self.a.sla_review["registered_by"],
                     last_ov["oversight_by"], last_rev["reviewed_by"],
                     last_clo["reviewed_by"]):
            raise ValueError(
                "监督人须异于完成登记/周期登记/监督/再复核/收口复核人")
        if any(r["done_on"] == last_clo["done_on"]
               for r in self.sla_oversight):
            raise ValueError("该次 SLA 收口已监督")
        out = {"done_on": last_clo["done_on"], "oversight_by": actor,
               "evidence_hash": evidence_hash, "auto_overseen": False}
        self.sla_oversight.append(out)
        self._log("sla_closure_oversight",
                  {"actor": actor, "done_on": last_clo["done_on"]})
        return out

    # ---- 延期收口监督(was_overdue 留痕) ----
    def oversee_extension_closure(self, eid, actor, evidence_hash,
                                  actor_kind="human"):
        self._human(actor_kind, "监督延期收口复核")
        clo = self.x.extension_closure.get(eid)
        if clo is None:
            raise ValueError("延期监督复核未收口不可监督")
        if not evidence_hash:
            raise ValueError("延期收口监督须证据哈希")
        ext = self.v.extensions[eid]
        item = self.a.action_items[ext["aid"]]
        ov = self.o.extension_oversight[eid]
        rev = self.w.extension_reviews[eid]
        if actor in (ext["proposed_by"], ext["approved_by"], item["owner"],
                     ov["oversight_by"], rev["reviewed_by"],
                     clo["reviewed_by"]):
            raise ValueError(
                "监督人须异于提案/批准/负责人/监督/再复核/收口复核人")
        if eid in self.extension_oversight:
            raise ValueError("延期收口已监督")
        out = {"eid": eid, "oversight_by": actor,
               "evidence_hash": evidence_hash,
               "was_overdue": ext["was_overdue"], "due_changed": False}
        self.extension_oversight[eid] = out
        self._log("extension_closure_oversight",
                  {"eid": eid, "actor": actor,
                   "was_overdue": ext["was_overdue"]})
        return out

    # ---- 年度收口监督(不推进 last_reviewed) ----
    def oversee_annual_closure(self, actor, evidence_hash,
                               actor_kind="human"):
        self._human(actor_kind, "监督年度收口复核")
        if not self.x.annual_closure:
            raise ValueError("年度监督复核未收口不可监督")
        if not evidence_hash:
            raise ValueError("年度收口监督须证据哈希")
        last_clo = self.x.annual_closure[-1]
        last_ov = self.w.annual_oversight[-1]
        last_done = self.o.annual_done[-1]
        if actor in (last_done["registered_by"],
                     self.v.annual_review["registered_by"],
                     last_ov["oversight_by"], last_clo["reviewed_by"]):
            raise ValueError("监督人须异于完成登记/周期登记/监督/收口复核人")
        if any(r["done_on"] == last_clo["done_on"]
               for r in self.annual_oversight):
            raise ValueError("该次年度收口已监督")
        out = {"done_on": last_clo["done_on"], "oversight_by": actor,
               "evidence_hash": evidence_hash, "auto_overseen": False,
               "last_reviewed_changed": False, "cron_mounted": False}
        self.annual_oversight.append(out)
        self._log("annual_closure_oversight",
                  {"actor": actor, "done_on": last_clo["done_on"]})
        return out

    # ---- 收口监督包 / 日报 ----
    def closure_oversight_pack(self, today, month,
                               runway_assumptions=None):
        body = {"date": today, "month": month,
                "closure": self.x.closure_pack(
                    today, month, runway_assumptions),
                "completion_oversight":
                    self.completion_oversight_status(month),
                "dispute_overseen": sorted(self.dispute_oversight),
                "escalation_review": self.escalation_review_status(),
                "annual_oversight": len(self.annual_oversight),
                "amounts_are_suggestions": True, "ai_final_money": False,
                "cron_mounted": False}
        pending = []
        if body["closure"]["verdict"] == "待补":
            pending.append("closure")
        bad = []
        if body["closure"]["verdict"] == "不过":
            bad.append("closure")
        if body["completion_oversight"]["verdict"] == "不过":
            bad.append("completion_oversight")
        if body["escalation_review"]["verdict"] == "不过":
            bad.append("escalation_review")
        body["pending"] = pending
        body["verdict"] = "不过" if bad else ("待补" if pending else "过")
        body["pack_hash"] = _h(body)
        return body

    def daily_pack16(self, today, month):
        return self.closure_oversight_pack(today, month)

    # ---- 检查点 / 审计 ----
    def checkpoint(self):
        body = {"closure": self.x.checkpoint(),
                "completion_oversight": self.completion_oversight,
                "dispute_oversight": self.dispute_oversight,
                "escalation_review": self.escalation_review,
                "sla_oversight": self.sla_oversight,
                "extension_oversight": self.extension_oversight,
                "annual_oversight": self.annual_oversight,
                "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.x.restore(b["closure"])
        self.w = self.x.w
        self.o, self.v, self.a = self.x.o, self.x.v, self.x.a
        self.r, self.c = self.x.r, self.x.c
        self.g, self.ops = self.x.g, self.x.ops
        self.completion_oversight = b["completion_oversight"]
        self.dispute_oversight = b["dispute_oversight"]
        self.escalation_review = b["escalation_review"]
        self.sla_oversight = b["sla_oversight"]
        self.extension_oversight = b["extension_oversight"]
        self.annual_oversight = b["annual_oversight"]
        self.audit = b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing16:{r['seq']}", "kind": r["kind"],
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
    x = SurvivalClosureOversight()
    p = x.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    x.ops.gov.raise_alerts(p)
    pack = x.closure_oversight_pack("2026-12-20", "2026-12")
    print(p["operating"], p["team"], pack["verdict"], pack["pending"],
          pack["pack_hash"])
