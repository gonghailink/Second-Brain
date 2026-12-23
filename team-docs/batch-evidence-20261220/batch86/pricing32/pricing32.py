"""收费生存三十二样机:复核监督再监督层。
承 pricing31(完成监督复核/争议监督复核/升级复核监督/SLA
监督复核/延期监督复核/年度监督复核/监督复核包,import
真器官不重写,共享同一 ops/gov 账本),补第三十二层:
完成复核监督(已监督复核完成须第二十二真人监督+证据,未监督逐项报
偏差,只登记不改记录 late 不洗白)、争议复核监督(异于登记/
回执复核/开案/处置及历代监督复核二十二方,监督不等于回执转
confirmed)、升级监督复核(已复核监督升级须异人复核,未监督不可
复核冒充,复核不关闭跟踪不冒充已修复不自动切换)、SLA 复核监督、
延期复核监督(was_overdue 留痕)、年度复核监督(监督不推进
last_reviewed、不挂 cron)、复核监督包(不过优先待补次之)、
检查点(深拷贝)/审计排水。口径:生存第一;金额建议非定案;
钱永不 AI 终裁;S/C/费率与三指标无真值判待补不编造。
未部署未接生产总线未挂真 cron。"""
import copy
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..",
                                "batch85", "pricing31"))
import pricing31  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(
        obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalReviewOversight32:
    """第三十二层:复核监督再监督,共享 pricing31 账本。"""

    def __init__(self, oversight=None):
        self.p = oversight or pricing31.SurvivalOversightReview31()
        self.p30 = self.p.p
        self.p29 = self.p.p29
        self.p28 = self.p.p28
        self.p27 = self.p.p27
        self.p26 = self.p.p26
        self.p25 = self.p.p25
        self.p24 = self.p.p24
        self.p23 = self.p.p23
        self.p22 = self.p.p22
        self.p21 = self.p.p21
        self.p20 = self.p.p20
        self.p19 = self.p.p19
        self.p18 = self.p.p18
        self.z, self.y, self.x, self.w = (self.p.z, self.p.y,
                                          self.p.x, self.p.w)
        self.o, self.v, self.a = self.p.o, self.p.v, self.p.a
        self.r, self.c = self.p.r, self.p.c
        self.g, self.ops = self.p.g, self.p.ops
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

    def oversee_completion_review(self, month, task, actor,
                                    evidence_hash, actor_kind="human"):
        self._human(actor_kind, "监督完成监督复核")
        key = f"{month}:{task}"
        ov = self.p.completion_reviews.get(key)
        if ov is None:
            raise ValueError("完成监督复核未复核不可监督")
        if not evidence_hash:
            raise ValueError("完成复核监督须证据哈希")
        rec = self.a.completions[key]
        first = self.v.completion_reviews[key]
        o1 = self.o.completion_oversight[key]
        r1 = self.w.completion_reviews[key]
        clo = self.x.completion_closure[key]
        ov1 = self.y.completion_oversight[key]
        rev1 = self.z.completion_reviews[key]
        ov2 = self.p18.completion_oversight[key]
        rev2 = self.p19.completion_reviews[key]
        ov3 = self.p20.completion_oversight[key]
        rev3 = self.p21.completion_reviews[key]
        ov4 = self.p22.completion_oversight[key]
        rev4 = self.p23.completion_reviews[key]
        ov5 = self.p24.completion_oversight[key]
        rev5 = self.p25.completion_reviews[key]
        ov6 = self.p26.completion_oversight[key]
        rev6 = self.p27.completion_reviews[key]
        if actor in (rec["registered_by"], first["reviewed_by"],
                     o1["oversight_by"], r1["reviewed_by"],
                     clo["reviewed_by"], ov1["oversight_by"],
                     rev1["reviewed_by"], ov2["oversight_by"],
                     rev2["reviewed_by"], ov3["oversight_by"],
                     rev3["reviewed_by"], ov4["oversight_by"],
                     rev4["reviewed_by"], ov5["oversight_by"],
                     rev5["reviewed_by"], ov6["oversight_by"],
                     rev6["reviewed_by"],
                     self.p28.completion_oversight[key]["oversight_by"],
                     self.p29.completion_reviews[key]["reviewed_by"],
                     self.p30.completion_oversight[key]["oversight_by"],
                     ov["reviewed_by"]):
            raise ValueError("监督人须异于登记/监督/复核及历代"
                             "复核监督人")
        if key in self.completion_oversight:
            raise ValueError("完成监督复核已监督")
        out = {"key": key, "oversight_by": actor,
               "evidence_hash": evidence_hash, "late": rec["late"],
               "record_changed": False}
        self.completion_oversight[key] = out
        self._log("completion_review_oversight",
                  {"key": key, "actor": actor, "late": rec["late"]})
        return out

    def completion_oversight_status(self, month):
        reviewed = [k for k in self.p.completion_reviews
                    if k.startswith(month + ":")]
        unoverseen = [k for k in reviewed
                      if k not in self.completion_oversight]
        return {"reviewed": reviewed, "unoverseen": unoverseen,
                "verdict": "不过" if unoverseen else "过",
                "auto_overseen": False}

    def oversee_dispute_review(self, month, actor, evidence_hash,
                                 actor_kind="human"):
        self._human(actor_kind, "监督争议监督复核")
        ov = self.p.dispute_reviews.get(month)
        if ov is None:
            raise ValueError("争议监督复核未复核不可监督")
        if not evidence_hash:
            raise ValueError("争议复核监督须证据哈希")
        case = self.v.dispute_cases[month]
        o1 = self.o.dispute_oversight[month]
        r1 = self.w.dispute_reviews[month]
        clo = self.x.dispute_closure[month]
        ov1 = self.y.dispute_oversight[month]
        rev1 = self.z.dispute_reviews[month]
        ov2 = self.p18.dispute_oversight[month]
        rev2 = self.p19.dispute_reviews[month]
        ov3 = self.p20.dispute_oversight[month]
        rev3 = self.p21.dispute_reviews[month]
        ov4 = self.p22.dispute_oversight[month]
        rev4 = self.p23.dispute_reviews[month]
        ov5 = self.p24.dispute_oversight[month]
        rev5 = self.p25.dispute_reviews[month]
        ov6 = self.p26.dispute_oversight[month]
        rev6 = self.p27.dispute_reviews[month]
        if actor in (case["registered_by"], case["reviewed_by"],
                     case["opened_by"], case["resolved_by"],
                     o1["oversight_by"], r1["reviewed_by"],
                     clo["reviewed_by"], ov1["oversight_by"],
                     rev1["reviewed_by"], ov2["oversight_by"],
                     rev2["reviewed_by"], ov3["oversight_by"],
                     rev3["reviewed_by"], ov4["oversight_by"],
                     rev4["reviewed_by"], ov5["oversight_by"],
                     rev5["reviewed_by"], ov6["oversight_by"],
                     rev6["reviewed_by"],
                     self.p28.dispute_oversight[month]["oversight_by"],
                     self.p29.dispute_reviews[month]["reviewed_by"],
                     self.p30.dispute_oversight[month]["oversight_by"],
                     ov["reviewed_by"]):
            raise ValueError("监督人须异于登记/回执复核/开案/处置"
                             "及历代监督复核人")
        if month in self.dispute_oversight:
            raise ValueError("争议监督复核已监督")
        out = {"month": month, "oversight_by": actor,
               "evidence_hash": evidence_hash, "outcome": case["outcome"],
               "receipt_confirmed": False}
        self.dispute_oversight[month] = out
        self._log("dispute_review_oversight",
                  {"month": month, "actor": actor})
        return out

    def review_escalation_oversight(self, pid, actor, evidence_hash,
                                  actor_kind="human"):
        self._human(actor_kind, "复核复测升级复核监督")
        rev = self.p.escalation_oversight.get(pid)
        if rev is None:
            raise ValueError("复测升级复核监督未监督不可复核")
        if not evidence_hash:
            raise ValueError("升级监督复核须证据哈希")
        esc = self.w.retest_escalations[pid]
        tr = self.o.retest_tracking[pid]
        o1 = self.x.escalation_oversight[pid]
        r1 = self.y.escalation_review[pid]
        ov1 = self.z.escalation_oversight[pid]
        rev1 = self.p18.escalation_review[pid]
        ov2 = self.p19.escalation_oversight[pid]
        rev2 = self.p20.escalation_review[pid]
        ov3 = self.p21.escalation_oversight[pid]
        rev4 = self.p22.escalation_review[pid]
        ov4 = self.p23.escalation_oversight[pid]
        rev5 = self.p24.escalation_review[pid]
        ov5 = self.p25.escalation_oversight[pid]
        rev6 = self.p26.escalation_review[pid]
        ov6 = self.p27.escalation_oversight[pid]
        if actor in (esc["escalated_by"], esc["confirmed_by"],
                     tr["claimed_by"], o1["oversight_by"],
                     r1["reviewed_by"], ov1["oversight_by"],
                     rev1["reviewed_by"], ov2["oversight_by"],
                     rev2["reviewed_by"], ov3["oversight_by"], rev4["reviewed_by"],
                     ov4["oversight_by"], rev5["reviewed_by"],
                     ov5["oversight_by"], rev6["reviewed_by"],
                     ov6["oversight_by"],
                     self.p28.escalation_review[pid]["reviewed_by"],
                     self.p29.escalation_oversight[pid]["oversight_by"],
                     self.p30.escalation_review[pid]["reviewed_by"],
                     rev["oversight_by"]):
            raise ValueError("复核人须异于升级/确认/跟踪认领"
                             "及历代监督复核人")
        if pid in self.escalation_review:
            raise ValueError("复测升级复核监督已复核")
        out = {"pid": pid, "reviewed_by": actor,
               "evidence_hash": evidence_hash,
               "tracking_closed": tr["status"] != "open",
               "auto_switched": False, "fixed_claimed": False}
        self.escalation_review[pid] = out
        self._log("retest_escalation_oversight_review",
                  {"pid": pid, "actor": actor})
        return out

    def escalation_review_status(self):
        overseen = list(self.p.escalation_oversight)
        unreviewed = [p for p in overseen
                      if p not in self.escalation_review]
        return {"overseen": overseen, "unreviewed": unreviewed,
                "verdict": "不过" if unreviewed else "过",
                "auto_reviewed": False}

    def oversee_sla_review(self, actor, evidence_hash,
                             actor_kind="human"):
        self._human(actor_kind, "监督 SLA 监督复核")
        if not self.p.sla_reviews:
            raise ValueError("SLA 监督复核未复核不可监督")
        if not evidence_hash:
            raise ValueError("SLA 复核监督须证据哈希")
        last_ov = self.p.sla_reviews[-1]
        rev6 = self.p27.sla_reviews[-1]
        rev3 = self.p21.sla_reviews[-1]
        ov4 = self.p22.sla_oversight[-1]
        rev4 = self.p23.sla_reviews[-1]
        ov5 = self.p24.sla_oversight[-1]
        rev5 = self.p25.sla_reviews[-1]
        ov6 = self.p26.sla_oversight[-1]
        ov3 = self.p20.sla_oversight[-1]
        rev2 = self.p19.sla_reviews[-1]
        ov2 = self.p18.sla_oversight[-1]
        rev1 = self.z.sla_reviews[-1]
        ov1 = self.y.sla_oversight[-1]
        clo = self.x.sla_closure[-1]
        r1 = self.w.sla_reviews[-1]
        o1 = self.o.sla_oversight[-1]
        last_done = self.v.sla_review_done[-1]
        if actor in (last_done["registered_by"],
                     self.a.sla_review["registered_by"],
                     o1["oversight_by"], r1["reviewed_by"],
                     clo["reviewed_by"], ov1["oversight_by"],
                     rev1["reviewed_by"], ov2["oversight_by"],
                     rev2["reviewed_by"], ov3["oversight_by"],
                     rev3["reviewed_by"], ov4["oversight_by"],
                     rev4["reviewed_by"], ov5["oversight_by"],
                     rev5["reviewed_by"], ov6["oversight_by"],
                     rev6["reviewed_by"],
                     self.p28.sla_oversight[-1]["oversight_by"],
                     self.p29.sla_reviews[-1]["reviewed_by"],
                     self.p30.sla_oversight[-1]["oversight_by"],
                     last_ov["reviewed_by"]):
            raise ValueError("监督人须异于完成登记/周期登记"
                             "及历代监督复核人")
        if any(r["done_on"] == last_ov["done_on"]
               for r in self.sla_oversight):
            raise ValueError("该次 SLA 监督复核已监督")
        out = {"done_on": last_ov["done_on"], "oversight_by": actor,
               "evidence_hash": evidence_hash, "auto_overseen": False}
        self.sla_oversight.append(out)
        self._log("sla_review_oversight",
                  {"actor": actor, "done_on": last_ov["done_on"]})
        return out

    def oversee_extension_review(self, eid, actor, evidence_hash,
                                   actor_kind="human"):
        self._human(actor_kind, "监督延期监督复核")
        ov = self.p.extension_reviews.get(eid)
        if ov is None:
            raise ValueError("延期监督复核未复核不可监督")
        if not evidence_hash:
            raise ValueError("延期复核监督须证据哈希")
        ext = self.v.extensions[eid]
        item = self.a.action_items[ext["aid"]]
        o1 = self.o.extension_oversight[eid]
        r1 = self.w.extension_reviews[eid]
        clo = self.x.extension_closure[eid]
        ov1 = self.y.extension_oversight[eid]
        rev1 = self.z.extension_reviews[eid]
        ov2 = self.p18.extension_oversight[eid]
        rev2 = self.p19.extension_reviews[eid]
        ov3 = self.p20.extension_oversight[eid]
        rev3 = self.p21.extension_reviews[eid]
        ov4 = self.p22.extension_oversight[eid]
        rev4 = self.p23.extension_reviews[eid]
        ov5 = self.p24.extension_oversight[eid]
        rev5 = self.p25.extension_reviews[eid]
        ov6 = self.p26.extension_oversight[eid]
        rev6 = self.p27.extension_reviews[eid]
        if actor in (ext["proposed_by"], ext["approved_by"], item["owner"],
                     o1["oversight_by"], r1["reviewed_by"],
                     clo["reviewed_by"], ov1["oversight_by"],
                     rev1["reviewed_by"], ov2["oversight_by"],
                     rev2["reviewed_by"], ov3["oversight_by"],
                     rev3["reviewed_by"], ov4["oversight_by"],
                     rev4["reviewed_by"], ov5["oversight_by"],
                     rev5["reviewed_by"], ov6["oversight_by"],
                     rev6["reviewed_by"],
                     self.p28.extension_oversight[eid]["oversight_by"],
                     self.p29.extension_reviews[eid]["reviewed_by"],
                     self.p30.extension_oversight[eid]["oversight_by"],
                     ov["reviewed_by"]):
            raise ValueError("监督人须异于提案/批准/负责人"
                             "及历代监督复核人")
        if eid in self.extension_oversight:
            raise ValueError("延期监督复核已监督")
        out = {"eid": eid, "oversight_by": actor,
               "evidence_hash": evidence_hash,
               "was_overdue": ext["was_overdue"], "due_changed": False}
        self.extension_oversight[eid] = out
        self._log("extension_review_oversight",
                  {"eid": eid, "actor": actor,
                   "was_overdue": ext["was_overdue"]})
        return out

    def oversee_annual_review(self, actor, evidence_hash,
                                actor_kind="human"):
        self._human(actor_kind, "监督年度监督复核")
        if not self.p.annual_reviews:
            raise ValueError("年度监督复核未复核不可监督")
        if not evidence_hash:
            raise ValueError("年度复核监督须证据哈希")
        last_ov = self.p.annual_reviews[-1]
        rev6 = self.p27.annual_reviews[-1]
        rev3 = self.p21.annual_reviews[-1]
        ov4 = self.p22.annual_oversight[-1]
        rev4 = self.p23.annual_reviews[-1]
        ov5 = self.p24.annual_oversight[-1]
        rev5 = self.p25.annual_reviews[-1]
        ov6 = self.p26.annual_oversight[-1]
        ov3 = self.p20.annual_oversight[-1]
        rev2 = self.p19.annual_reviews[-1]
        ov2 = self.p18.annual_oversight[-1]
        rev1 = self.z.annual_reviews[-1]
        ov1 = self.y.annual_oversight[-1]
        clo = self.x.annual_closure[-1]
        o1 = self.w.annual_oversight[-1]
        last_done = self.o.annual_done[-1]
        if actor in (last_done["registered_by"],
                     self.v.annual_review["registered_by"],
                     o1["oversight_by"], clo["reviewed_by"],
                     ov1["oversight_by"], rev1["reviewed_by"],
                     ov2["oversight_by"], rev2["reviewed_by"],
                     ov3["oversight_by"], rev3["reviewed_by"],
                     ov4["reviewed_by"], rev4["reviewed_by"],
                     ov5["oversight_by"], rev5["reviewed_by"],
                     ov6["oversight_by"], rev6["reviewed_by"],
                     self.p28.annual_oversight[-1]["oversight_by"],
                     self.p29.annual_reviews[-1]["reviewed_by"],
                     self.p30.annual_oversight[-1]["oversight_by"],
                     last_ov["reviewed_by"]):  # p22 年度监督键名 reviewed_by
            raise ValueError("监督人须异于完成登记/周期登记"
                             "及历代监督复核人")
        if any(r["done_on"] == last_ov["done_on"]
               for r in self.annual_oversight):
            raise ValueError("该次年度监督复核已监督")
        out = {"done_on": last_ov["done_on"], "oversight_by": actor,
               "evidence_hash": evidence_hash, "auto_overseen": False,
               "last_reviewed_changed": False, "cron_mounted": False}
        self.annual_oversight.append(out)
        self._log("annual_review_oversight",
                  {"actor": actor, "done_on": last_ov["done_on"]})
        return out

    def review_oversight_pack32(self, today, month,
                                runway_assumptions=None):
        body = {"date": today, "month": month,
                "oversight_review": self.p.oversight_review_pack31(
                    today, month, runway_assumptions),
                "completion_oversight":
                    self.completion_oversight_status(month),
                "dispute_overseen": sorted(self.dispute_oversight),
                "escalation_review":
                    self.escalation_review_status(),
                "annual_oversight": len(self.annual_oversight),
                "amounts_are_suggestions": True, "ai_final_money": False,
                "cron_mounted": False}
        pending = []
        if body["oversight_review"]["verdict"] == "待补":
            pending.append("oversight_review")
        bad = []
        if body["oversight_review"]["verdict"] == "不过":
            bad.append("oversight_review")
        if body["completion_oversight"]["verdict"] == "不过":
            bad.append("completion_oversight")
        if body["escalation_review"]["verdict"] == "不过":
            bad.append("escalation_review")
        body["pending"] = pending
        body["verdict"] = "不过" if bad else ("待补" if pending else "过")
        body["pack_hash"] = _h(body)
        return body

    def daily_pack32(self, today, month):
        return self.review_oversight_pack32(today, month)

    def checkpoint(self):
        body = {"oversight_review": self.p.checkpoint(),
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
        self.p.restore(b["oversight_review"])
        self.p30 = self.p.p
        self.p29 = self.p.p29
        self.p28 = self.p.p28
        self.p27 = self.p.p27
        self.p26 = self.p.p26
        self.p25 = self.p.p25
        self.p24 = self.p.p24
        self.p23 = self.p.p23
        self.p22 = self.p.p22
        self.p21 = self.p.p21
        self.p20 = self.p.p20
        self.p19 = self.p.p19
        self.p18 = self.p.p18
        self.z, self.y, self.x, self.w = (self.p.z, self.p.y,
                                          self.p.x, self.p.w)
        self.o, self.v, self.a = self.p.o, self.p.v, self.p.a
        self.r, self.c = self.p.r, self.p.c
        self.g, self.ops = self.p.g, self.p.ops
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
        rows = [{"event_id": f"pricing32:{r['seq']}", "kind": r["kind"],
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
    q = SurvivalReviewOversight32()
    p = q.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    q.ops.gov.raise_alerts(p)
    pack = q.review_oversight_pack32("2026-12-20", "2026-12")
    print(p["operating"], p["team"], pack["verdict"], pack["pending"],
          pack["pack_hash"])
