"""收费生存三十三样机:监督复核再复核层。
承 pricing32(完成复核监督/争议复核监督/升级监督复核/SLA
复核监督/延期复核监督/年度复核监督/复核监督包,import
真器官不重写,共享同一 ops/gov 账本),补第三十三层:
完成监督复核(已复核监督完成须第二十三真人复核+证据,未复核逐项报
偏差,只登记不改记录 late 不洗白)、争议监督复核(异于登记/
回执复核/开案/处置及历代监督复核二十三方,复核不等于回执转
confirmed)、升级复核监督(已监督复核升级须异人监督,未复核不可
监督冒充,监督不关闭跟踪不冒充已修复不自动切换)、SLA 监督复核、
延期监督复核(was_overdue 留痕)、年度监督复核(复核不推进
last_reviewed、不挂 cron)、监督复核包(不过优先待补次之)、
检查点(深拷贝)/审计排水。口径:生存第一;金额建议非定案;
钱永不 AI 终裁;S/C/费率与三指标无真值判待补不编造。
未部署未接生产总线未挂真 cron。"""
import copy
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..",
                                "batch86", "pricing32"))
import pricing32  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(
        obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalOversightReview33:
    """第三十三层:监督复核再复核,共享 pricing32 账本。"""

    def __init__(self, review=None):
        self.p = review or pricing32.SurvivalReviewOversight32()
        self.p31 = self.p.p
        self.p30 = self.p.p30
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
        self.completion_reviews = {}
        self.dispute_reviews = {}
        self.escalation_oversight = {}
        self.sla_reviews = []
        self.extension_reviews = {}
        self.annual_reviews = []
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

    def review_completion_oversight(self, month, task, actor,
                                    evidence_hash, actor_kind="human"):
        self._human(actor_kind, "复核完成复核监督")
        key = f"{month}:{task}"
        ov = self.p.completion_oversight.get(key)
        if ov is None:
            raise ValueError("完成复核监督未监督不可复核")
        if not evidence_hash:
            raise ValueError("完成监督复核须证据哈希")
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
                     self.p31.completion_reviews[key]["reviewed_by"],
                     ov["oversight_by"]):
            raise ValueError("复核人须异于登记/监督/复核及历代"
                             "监督复核人")
        if key in self.completion_reviews:
            raise ValueError("完成复核监督已复核")
        out = {"key": key, "reviewed_by": actor,
               "evidence_hash": evidence_hash, "late": rec["late"],
               "record_changed": False}
        self.completion_reviews[key] = out
        self._log("completion_oversight_review",
                  {"key": key, "actor": actor, "late": rec["late"]})
        return out

    def completion_review_status(self, month):
        overseen = [k for k in self.p.completion_oversight
                    if k.startswith(month + ":")]
        unreviewed = [k for k in overseen
                      if k not in self.completion_reviews]
        return {"overseen": overseen, "unreviewed": unreviewed,
                "verdict": "不过" if unreviewed else "过",
                "auto_reviewed": False}

    def review_dispute_oversight(self, month, actor, evidence_hash,
                                 actor_kind="human"):
        self._human(actor_kind, "复核争议复核监督")
        ov = self.p.dispute_oversight.get(month)
        if ov is None:
            raise ValueError("争议复核监督未监督不可复核")
        if not evidence_hash:
            raise ValueError("争议监督复核须证据哈希")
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
                     self.p31.dispute_reviews[month]["reviewed_by"],
                     ov["oversight_by"]):
            raise ValueError("复核人须异于登记/回执复核/开案/处置"
                             "及历代监督复核人")
        if month in self.dispute_reviews:
            raise ValueError("争议复核监督已复核")
        out = {"month": month, "reviewed_by": actor,
               "evidence_hash": evidence_hash, "outcome": case["outcome"],
               "receipt_confirmed": False}
        self.dispute_reviews[month] = out
        self._log("dispute_oversight_review",
                  {"month": month, "actor": actor})
        return out

    def oversee_escalation_review(self, pid, actor, evidence_hash,
                                  actor_kind="human"):
        self._human(actor_kind, "监督复测升级复核监督")
        rev = self.p.escalation_review.get(pid)
        if rev is None:
            raise ValueError("复测升级监督复核未复核不可监督")
        if not evidence_hash:
            raise ValueError("升级复核监督须证据哈希")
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
                     self.p31.escalation_oversight[pid]["oversight_by"],
                     rev["reviewed_by"]):
            raise ValueError("监督人须异于升级/确认/跟踪认领"
                             "及历代监督复核人")
        if pid in self.escalation_oversight:
            raise ValueError("复测升级监督复核已监督")
        out = {"pid": pid, "oversight_by": actor,
               "evidence_hash": evidence_hash,
               "tracking_closed": tr["status"] != "open",
               "auto_switched": False, "fixed_claimed": False}
        self.escalation_oversight[pid] = out
        self._log("retest_escalation_review_oversight",
                  {"pid": pid, "actor": actor})
        return out

    def escalation_oversight_status(self):
        reviewed = list(self.p.escalation_review)
        unoverseen = [p for p in reviewed
                      if p not in self.escalation_oversight]
        return {"reviewed": reviewed, "unoverseen": unoverseen,
                "verdict": "不过" if unoverseen else "过",
                "auto_overseen": False}

    def review_sla_oversight(self, actor, evidence_hash,
                             actor_kind="human"):
        self._human(actor_kind, "复核 SLA 复核监督")
        if not self.p.sla_oversight:
            raise ValueError("SLA 复核监督未监督不可复核")
        if not evidence_hash:
            raise ValueError("SLA 监督复核须证据哈希")
        last_ov = self.p.sla_oversight[-1]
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
                     self.p31.sla_reviews[-1]["reviewed_by"],
                     last_ov["oversight_by"]):
            raise ValueError("复核人须异于完成登记/周期登记"
                             "及历代监督复核人")
        if any(r["done_on"] == last_ov["done_on"]
               for r in self.sla_reviews):
            raise ValueError("该次 SLA 复核监督已复核")
        out = {"done_on": last_ov["done_on"], "reviewed_by": actor,
               "evidence_hash": evidence_hash, "auto_reviewed": False}
        self.sla_reviews.append(out)
        self._log("sla_oversight_review",
                  {"actor": actor, "done_on": last_ov["done_on"]})
        return out

    def review_extension_oversight(self, eid, actor, evidence_hash,
                                   actor_kind="human"):
        self._human(actor_kind, "复核延期复核监督")
        ov = self.p.extension_oversight.get(eid)
        if ov is None:
            raise ValueError("延期复核监督未监督不可复核")
        if not evidence_hash:
            raise ValueError("延期监督复核须证据哈希")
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
                     self.p31.extension_reviews[eid]["reviewed_by"],
                     ov["oversight_by"]):
            raise ValueError("复核人须异于提案/批准/负责人"
                             "及历代监督复核人")
        if eid in self.extension_reviews:
            raise ValueError("延期复核监督已复核")
        out = {"eid": eid, "reviewed_by": actor,
               "evidence_hash": evidence_hash,
               "was_overdue": ext["was_overdue"], "due_changed": False}
        self.extension_reviews[eid] = out
        self._log("extension_oversight_review",
                  {"eid": eid, "actor": actor,
                   "was_overdue": ext["was_overdue"]})
        return out

    def review_annual_oversight(self, actor, evidence_hash,
                                actor_kind="human"):
        self._human(actor_kind, "复核年度复核监督")
        if not self.p.annual_oversight:
            raise ValueError("年度复核监督未监督不可复核")
        if not evidence_hash:
            raise ValueError("年度监督复核须证据哈希")
        last_ov = self.p.annual_oversight[-1]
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
                     self.p31.annual_reviews[-1]["reviewed_by"],
                     last_ov["oversight_by"]):  # p22 年度监督键名 reviewed_by
            raise ValueError("复核人须异于完成登记/周期登记"
                             "及历代监督复核人")
        if any(r["done_on"] == last_ov["done_on"]
               for r in self.annual_reviews):
            raise ValueError("该次年度复核监督已复核")
        out = {"done_on": last_ov["done_on"], "reviewed_by": actor,
               "evidence_hash": evidence_hash, "auto_reviewed": False,
               "last_reviewed_changed": False, "cron_mounted": False}
        self.annual_reviews.append(out)
        self._log("annual_oversight_review",
                  {"actor": actor, "done_on": last_ov["done_on"]})
        return out

    def oversight_review_pack33(self, today, month,
                                runway_assumptions=None):
        body = {"date": today, "month": month,
                "review_oversight": self.p.review_oversight_pack32(
                    today, month, runway_assumptions),
                "completion_review":
                    self.completion_review_status(month),
                "dispute_reviewed": sorted(self.dispute_reviews),
                "escalation_oversight":
                    self.escalation_oversight_status(),
                "annual_reviews": len(self.annual_reviews),
                "amounts_are_suggestions": True, "ai_final_money": False,
                "cron_mounted": False}
        pending = []
        if body["review_oversight"]["verdict"] == "待补":
            pending.append("review_oversight")
        bad = []
        if body["review_oversight"]["verdict"] == "不过":
            bad.append("review_oversight")
        if body["completion_review"]["verdict"] == "不过":
            bad.append("completion_review")
        if body["escalation_oversight"]["verdict"] == "不过":
            bad.append("escalation_oversight")
        body["pending"] = pending
        body["verdict"] = "不过" if bad else ("待补" if pending else "过")
        body["pack_hash"] = _h(body)
        return body

    def daily_pack33(self, today, month):
        return self.oversight_review_pack33(today, month)

    def checkpoint(self):
        body = {"review_oversight": self.p.checkpoint(),
                "completion_reviews": self.completion_reviews,
                "dispute_reviews": self.dispute_reviews,
                "escalation_oversight": self.escalation_oversight,
                "sla_reviews": self.sla_reviews,
                "extension_reviews": self.extension_reviews,
                "annual_reviews": self.annual_reviews,
                "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.p.restore(b["review_oversight"])
        self.p31 = self.p.p
        self.p30 = self.p.p30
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
        self.completion_reviews = b["completion_reviews"]
        self.dispute_reviews = b["dispute_reviews"]
        self.escalation_oversight = b["escalation_oversight"]
        self.sla_reviews = b["sla_reviews"]
        self.extension_reviews = b["extension_reviews"]
        self.annual_reviews = b["annual_reviews"]
        self.audit = b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing33:{r['seq']}", "kind": r["kind"],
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
    q = SurvivalOversightReview33()
    p = q.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    q.ops.gov.raise_alerts(p)
    pack = q.oversight_review_pack33("2026-12-20", "2026-12")
    print(p["operating"], p["team"], pack["verdict"], pack["pending"],
          pack["pack_hash"])
