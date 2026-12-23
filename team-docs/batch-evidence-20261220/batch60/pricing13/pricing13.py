"""收费生存十三样机:保障监督与复核闭环层。
承 pricing12(完成复核/争议处置/切换复测/SLA 复核完成/延期治理/
年度复核节律/保障复核包,import 真器官不重写,共享同一 ops/gov
账本),补第十三层:
完成复核监督(已复核逾期完成须第三真人监督复核+证据,未监督逐项
报偏差,只登记不改记录)、争议处置复核(已处置须异于登记/复核/
开案/处置人复核,复核不等于回执转 confirmed)、切换复测跟踪
(复测仍不过才开跟踪,关闭须渠道健康实账转过+异于认领人+证据,
未转过不许关)、SLA 复核完成监督(已登记完成须第三人监督)、
延期批准复核(已批准延期须异于提案/批准/负责人复核,was_overdue
留痕)、年度复核完成登记(到期后异于周期登记人登记才推进
last_reviewed,未到期不冒充)、监督包(不过优先待补次之)、
检查点(深拷贝防活引用污染)/审计排水。
口径:生存第一;金额建议值非定案;钱永不 AI 终裁;S/C/费率与
三指标无真值判待补不编造。未部署,未接生产总线,未挂真 cron。"""
import copy
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..",
                                "batch57", "pricing12"))
import pricing12  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(
        obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalOversight:
    """第十三层:监督复核/复测跟踪/年度完成,共享 pricing12 账本。"""

    def __init__(self, review=None):
        self.v = review or pricing12.SurvivalAssuranceReview()
        self.a = self.v.a
        self.r, self.c, self.g, self.ops = self.v.r, self.v.c, self.v.g, self.v.ops
        self.completion_oversight = {}
        self.dispute_oversight = {}
        self.retest_tracking = {}
        self.sla_oversight = []
        self.extension_oversight = {}
        self.annual_done = []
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

    # ---- 完成复核监督(第三人,只登记不改记录) ----
    def oversee_completion(self, month, task, actor, evidence_hash,
                           actor_kind="human"):
        self._human(actor_kind, "监督节律完成复核")
        key = f"{month}:{task}"
        rev = self.v.completion_reviews.get(key)
        if rev is None:
            raise ValueError("节律完成未复核不可监督")
        if not evidence_hash:
            raise ValueError("完成监督须证据哈希")
        rec = self.a.completions[key]
        if actor in (rec["registered_by"], rev["reviewed_by"]):
            raise ValueError("监督人须异于完成登记人与复核人")
        if key in self.completion_oversight:
            raise ValueError("节律完成已监督")
        out = {"key": key, "oversight_by": actor,
               "evidence_hash": evidence_hash, "late": rec["late"],
               "record_changed": False}
        self.completion_oversight[key] = out
        self._log("completion_oversight", {"key": key, "actor": actor,
                                           "late": rec["late"]})
        return out

    def completion_oversight_status(self, month):
        reviewed_late = [k for k, v in self.v.completion_reviews.items()
                         if k.startswith(month + ":") and v["late"]]
        unoversighted = [k for k in reviewed_late
                         if k not in self.completion_oversight]
        return {"reviewed_late": reviewed_late,
                "unoversighted": unoversighted,
                "verdict": "不过" if unoversighted else "过",
                "auto_oversighted": False}

    # ---- 争议处置复核(复核不转 confirmed) ----
    def oversee_dispute(self, month, actor, evidence_hash,
                        actor_kind="human"):
        self._human(actor_kind, "复核争议处置")
        case = self.v.dispute_cases.get(month)
        if case is None or case["status"] != "resolved":
            raise ValueError("争议未处置不可复核")
        if not evidence_hash:
            raise ValueError("争议复核须证据哈希")
        if actor in (case["registered_by"], case["reviewed_by"],
                     case["opened_by"], case["resolved_by"]):
            raise ValueError("复核人须异于登记/回执复核/开案/处置人")
        if month in self.dispute_oversight:
            raise ValueError("争议处置已复核")
        out = {"month": month, "oversight_by": actor,
               "evidence_hash": evidence_hash, "outcome": case["outcome"],
               "receipt_confirmed": False}
        self.dispute_oversight[month] = out
        self._log("dispute_oversight", {"month": month, "actor": actor})
        return out

    # ---- 切换复测跟踪(实账转过才可关) ----
    def open_retest_tracking(self, pid, actor, actor_kind="human"):
        self._human(actor_kind, "开复测跟踪")
        rt = self.v.switch_retests.get(pid)
        if rt is None or rt["verdict"] != "不过":
            raise ValueError("复测未判不过不开跟踪")
        if pid in self.retest_tracking and \
                self.retest_tracking[pid]["status"] == "open":
            raise ValueError("复测跟踪已开")
        out = {"pid": pid, "claimed_by": actor, "status": "open",
               "auto_switched": False}
        self.retest_tracking[pid] = out
        self._log("retest_tracking_open", {"pid": pid, "actor": actor})
        return out

    def close_retest_tracking(self, pid, actor, evidence_hash,
                              actor_kind="human", fail_line=0.3):
        self._human(actor_kind, "关闭复测跟踪")
        tr = self.retest_tracking.get(pid)
        if tr is None or tr["status"] != "open":
            raise ValueError("复测跟踪未开或已关")
        if not evidence_hash:
            raise ValueError("关闭跟踪须证据哈希")
        if actor == tr["claimed_by"]:
            raise ValueError("关闭人须异于跟踪认领人")
        health = self.r.notice_channel_health(fail_line=fail_line)
        if health["verdict"] != "过":
            raise ValueError("渠道健康实账未转过,不许关跟踪冒充已修复")
        tr.update({"status": "closed", "closed_by": actor,
                   "evidence_hash": evidence_hash, "health": health})
        self._log("retest_tracking_close", {"pid": pid, "actor": actor})
        return tr

    # ---- SLA 复核完成监督 ----
    def oversee_sla_done(self, actor, evidence_hash, actor_kind="human"):
        self._human(actor_kind, "监督 SLA 复核完成")
        if not self.v.sla_review_done:
            raise ValueError("SLA 复核完成未登记不可监督")
        if not evidence_hash:
            raise ValueError("SLA 监督须证据哈希")
        last = self.v.sla_review_done[-1]
        if actor in (last["registered_by"],
                     self.a.sla_review["registered_by"]):
            raise ValueError("监督人须异于复核完成登记人与周期登记人")
        if any(o["done_on"] == last["done_on"] for o in self.sla_oversight):
            raise ValueError("该次 SLA 复核已监督")
        out = {"done_on": last["done_on"], "oversight_by": actor,
               "evidence_hash": evidence_hash, "auto_reviewed": False}
        self.sla_oversight.append(out)
        self._log("sla_oversight", {"actor": actor,
                                    "done_on": last["done_on"]})
        return out

    # ---- 延期批准复核(was_overdue 留痕) ----
    def oversee_extension(self, eid, actor, evidence_hash,
                          actor_kind="human"):
        self._human(actor_kind, "复核延期批准")
        ext = self.v.extensions.get(eid)
        if ext is None or ext["status"] != "approved":
            raise ValueError("延期未批准不可复核")
        if not evidence_hash:
            raise ValueError("延期复核须证据哈希")
        item = self.a.action_items[ext["aid"]]
        if actor in (ext["proposed_by"], ext["approved_by"], item["owner"]):
            raise ValueError("复核人须异于提案/批准/负责人")
        if eid in self.extension_oversight:
            raise ValueError("延期批准已复核")
        out = {"eid": eid, "oversight_by": actor,
               "evidence_hash": evidence_hash,
               "was_overdue": ext["was_overdue"], "due_changed": False}
        self.extension_oversight[eid] = out
        self._log("extension_oversight", {"eid": eid, "actor": actor,
                                          "was_overdue": ext["was_overdue"]})
        return out

    # ---- 年度复核完成登记(到期才推进) ----
    def register_annual_review_done(self, today, actor, evidence_hash,
                                    actor_kind="human"):
        self._human(actor_kind, "登记年度复核完成")
        st = self.v.annual_review_status(today)
        if st["verdict"] == "待补":
            raise ValueError("年度复核周期未登记不可登记完成")
        if not st["review_due"]:
            raise ValueError("年度复核未到期,不冒充已复核")
        if not evidence_hash:
            raise ValueError("年度复核完成须证据哈希")
        if actor == self.v.annual_review["registered_by"]:
            raise ValueError("完成登记人须异于周期登记人")
        self.v.annual_review = dict(self.v.annual_review,
                                    last_reviewed=today)
        rec = {"done_on": today, "registered_by": actor,
               "evidence_hash": evidence_hash, "auto_reviewed": False,
               "cron_mounted": False}
        self.annual_done.append(rec)
        self._log("annual_review_done", {"actor": actor, "done_on": today})
        return rec

    # ---- 监督包 / 日报 ----
    def oversight_pack(self, today, month, runway_assumptions=None):
        body = {"date": today, "month": month,
                "review": self.v.review_pack(today, month,
                                             runway_assumptions),
                "completion_oversight":
                    self.completion_oversight_status(month),
                "dispute_oversight": sorted(self.dispute_oversight),
                "retest_open": [p for p, t in self.retest_tracking.items()
                                if t["status"] == "open"],
                "annual_review": self.v.annual_review_status(today),
                "amounts_are_suggestions": True, "ai_final_money": False,
                "cron_mounted": False}
        pending = []
        if body["review"]["verdict"] == "待补":
            pending.append("review")
        bad = []
        if body["review"]["verdict"] == "不过":
            bad.append("review")
        if body["completion_oversight"]["verdict"] == "不过":
            bad.append("completion_oversight")
        if body["retest_open"]:
            bad.append("retest_tracking")
        body["pending"] = pending
        body["verdict"] = "不过" if bad else ("待补" if pending else "过")
        body["pack_hash"] = _h(body)
        return body

    def daily_pack13(self, today, month):
        return self.oversight_pack(today, month)

    # ---- 检查点 / 审计 ----
    def checkpoint(self):
        body = {"review": self.v.checkpoint(),
                "completion_oversight": self.completion_oversight,
                "dispute_oversight": self.dispute_oversight,
                "retest_tracking": self.retest_tracking,
                "sla_oversight": self.sla_oversight,
                "extension_oversight": self.extension_oversight,
                "annual_done": self.annual_done, "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.v.restore(b["review"])
        self.a = self.v.a
        self.r, self.c, self.g, self.ops = self.v.r, self.v.c, self.v.g, self.v.ops
        self.completion_oversight = b["completion_oversight"]
        self.dispute_oversight = b["dispute_oversight"]
        self.retest_tracking = b["retest_tracking"]
        self.sla_oversight = b["sla_oversight"]
        self.extension_oversight = b["extension_oversight"]
        self.annual_done = b["annual_done"]
        self.audit = b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing13:{r['seq']}", "kind": r["kind"],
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
    x = SurvivalOversight()
    p = x.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    x.ops.gov.raise_alerts(p)
    pack = x.oversight_pack("2026-12-20", "2026-12")
    print(p["operating"], p["team"], pack["verdict"], pack["pending"],
          pack["pack_hash"])
