"""收费生存十样机:节律/发布闸/阈值治理收口。
承 pricing9(交接换班/催办SLA/月结就绪闸/回滚回执/年签/透明月报,
import 真器官不重写,共享同一 ops/gov 账本),补第十层:
月结节律计划(只出计划不挂 cron,逾期只报偏差)、班次交接双签确认
(哈希对账/两位不同真人)、催办 SLA 阈值提案治理(双人批+显式 apply
版本对账,登记不偷改在跑值)、通知渠道健康(样本不足待补/超线只报
不自动切换)、透明月报发布闸(就绪三门不过只登记 blocked 不冒充
发布,双人签才 published)、回滚回执复核(异于执行人/只登记)、
年度发布登记(年签齐才可)、质量评审会(样本不足待补不开会)、
跑道估算(假设显式才算,缺失待补不填零)、运营日报一包、
检查点/审计排水。
口径:生存第一;金额建议值非定案(团队定案报掌舵人,收费施工时点
保留域);钱永不 AI 终裁;S/C/费率与三指标无真值判待补不编造。
未部署,未接生产总线,未接真支付,未挂真 cron。"""
import calendar
import copy
import hashlib
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "batch51", "pricing9"))
import pricing9  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalRhythm:
    """第十层:节律/双签/阈值/发布闸/复核,共享 pricing9 同一账本。"""

    def __init__(self, closeout=None):
        self.c = closeout or pricing9.SurvivalCloseout()
        self.g = self.c.g
        self.ops = self.c.ops
        self.handovers = {}       # hid -> 交接双签登记
        self._handover_seq = 0
        self.sla = {"warn_days": 3, "breach_days": 7, "version": 1}  # 样机参数
        self.sla_proposals = {}   # pid -> 阈值提案
        self._sla_seq = 0
        self.publications = {}    # month -> 发布登记
        self.receipt_reviews = {}  # rid -> 回执复核
        self.annual_publications = {}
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

    # ---- 月结节律计划(只出计划,不挂 cron) ----
    def rhythm_plan(self, month):
        """month=YYYY-MM;次月 3 日归档/5 日双签/7 日发布判定,样机节律。"""
        y, m = (int(x) for x in month.split("-"))
        ny, nm = (y + 1, 1) if m == 12 else (y, m + 1)
        last = calendar.monthrange(ny, nm)[1]
        tasks = [{"task": "close_archive", "due": f"{ny:04d}-{nm:02d}-03"},
                 {"task": "dual_sign", "due": f"{ny:04d}-{nm:02d}-05"},
                 {"task": "freshness_check", "due": f"{ny:04d}-{nm:02d}-06"},
                 {"task": "publish_gate", "due": f"{ny:04d}-{nm:02d}-07"},
                 {"task": "transparency_pack",
                  "due": f"{ny:04d}-{nm:02d}-{min(10, last):02d}"}]
        return {"month": month, "tasks": tasks, "cron_mounted": False,
                "auto_executed": False, "verdict": "计划"}

    def rhythm_status(self, month, today, completed=()):
        plan = self.rhythm_plan(month)
        done = set(completed)
        rows = []
        for t in plan["tasks"]:
            overdue = t["task"] not in done and today > t["due"]
            rows.append({**t, "done": t["task"] in done, "overdue": overdue,
                         "overdue_days": (date.fromisoformat(today)
                                          - date.fromisoformat(t["due"])).days
                         if overdue else 0})
        return {"month": month, "today": today, "rows": rows,
                "overdue": [r["task"] for r in rows if r["overdue"]],
                "verdict": "不过" if any(r["overdue"] for r in rows) else "过",
                "cron_mounted": False}

    # ---- 班次交接双签确认 ----
    def register_handover(self, pack, actor, actor_kind="human"):
        self._human(actor_kind, "登记交接")
        if not pack.get("pack_hash"):
            raise ValueError("交接包须带 pack_hash")
        body = {k: v for k, v in pack.items() if k != "pack_hash"}
        if _h(body) != pack["pack_hash"]:
            raise ValueError("交接包哈希不符,拒绝登记")
        self._handover_seq += 1
        hid = f"handover-{self._handover_seq}"
        self.handovers[hid] = {"hid": hid, "pack_hash": pack["pack_hash"],
                               "date": pack.get("date"), "registered_by": actor,
                               "signers": [], "status": "pending"}
        self._log("handover_register", {"hid": hid, "actor": actor})
        return self.handovers[hid]

    def sign_handover(self, hid, actor, actor_kind="human"):
        self._human(actor_kind, "交接签核")
        h = self.handovers.get(hid)
        if h is None:
            raise ValueError(f"未知交接登记:{hid}")
        if h["status"] == "signed":
            raise ValueError("交接已双签")
        if actor in h["signers"]:
            raise ValueError("同一真人不可双签交接")
        h["signers"].append(actor)
        if len(h["signers"]) >= 2:
            h["status"] = "signed"
        self._log("handover_sign", {"hid": hid, "actor": actor, "status": h["status"]})
        return h

    # ---- 催办 SLA 阈值提案治理 ----
    def propose_sla(self, warn_days, breach_days, reason_hash, actor,
                    actor_kind="human"):
        self._human(actor_kind, "提案 SLA 阈值")
        if not reason_hash:
            raise ValueError("阈值提案须理由哈希")
        if not (0 < warn_days < breach_days):
            raise ValueError("阈值须 0<warn<breach")
        self._sla_seq += 1
        pid = f"sla-{self._sla_seq}"
        self.sla_proposals[pid] = {
            "pid": pid, "warn_days": warn_days, "breach_days": breach_days,
            "reason_hash": reason_hash, "proposed_by": actor,
            "approved_by": None, "status": "pending",
            "base_version": self.sla["version"]}
        self._log("sla_propose", {"pid": pid, "actor": actor})
        return self.sla_proposals[pid]

    def approve_sla(self, pid, actor, actor_kind="human"):
        self._human(actor_kind, "批准 SLA 阈值")
        p = self._sla_proposal(pid)
        if p["status"] != "pending":
            raise ValueError("阈值提案已裁")
        if actor == p["proposed_by"]:
            raise ValueError("阈值自批拒绝,须另一真人")
        p["status"] = "approved"
        p["approved_by"] = actor
        self._log("sla_approve", {"pid": pid, "actor": actor})
        return p  # 登记不偷改在跑值,生效须显式 apply

    def apply_sla(self, pid, actor, actor_kind="human"):
        self._human(actor_kind, "生效 SLA 阈值")
        p = self._sla_proposal(pid)
        if p["status"] != "approved":
            raise ValueError("未批准阈值不可生效")
        if p["base_version"] != self.sla["version"]:
            raise ValueError("阈值版本对账不符,旧提案不可冒充生效")
        self.sla = {"warn_days": p["warn_days"], "breach_days": p["breach_days"],
                    "version": self.sla["version"] + 1}
        p["status"] = "applied"
        self._log("sla_apply", {"pid": pid, "actor": actor,
                                "version": self.sla["version"]})
        return dict(self.sla)

    def _sla_proposal(self, pid):
        if pid not in self.sla_proposals:
            raise ValueError(f"未知阈值提案:{pid}")
        return self.sla_proposals[pid]

    def sync_chase_sla10(self, today):
        """按本层生效阈值同步催办 SLA(承 pricing9 通知账)。"""
        return self.c.sync_chase_sla(today, warn_days=self.sla["warn_days"],
                                     breach_days=self.sla["breach_days"])

    # ---- 通知渠道健康 ----
    def notice_channel_health(self, fail_line=0.3):
        acked = sum(1 for n in self.c.notices.values() if n["status"] == "acked")
        escalated = sum(1 for n in self.c.notices.values()
                        if n["status"] == "escalated")
        sample = acked + escalated
        if sample < 5:
            return {"verdict": "待补", "sample": sample, "acked": acked,
                    "escalated": escalated, "failure_rate": None,
                    "auto_switched": False}
        rate = escalated / sample
        return {"verdict": "不过" if rate > fail_line else "过",
                "sample": sample, "acked": acked, "escalated": escalated,
                "failure_rate": rate, "fail_line": fail_line,
                "auto_switched": False}  # 超线只报偏差,不自动切换

    # ---- 透明月报发布闸 ----
    def request_publish(self, month, today, actor, actor_kind="human"):
        """就绪三门不过只登记 blocked,不冒充已发布。"""
        self._human(actor_kind, "申请发布月报")
        if month in self.publications and \
                self.publications[month]["status"] == "published":
            raise ValueError("月报已发布")
        readiness = self.c.close_readiness(month, today)
        rec = {"month": month, "requested_by": actor, "signers": [],
               "readiness": readiness,
               "status": "pending" if readiness["verdict"] == "过" else "blocked",
               "amounts_are_suggestions": True, "ai_final_money": False}
        self.publications[month] = rec
        self._log("publish_request", {"month": month, "actor": actor,
                                      "status": rec["status"]})
        return rec

    def sign_publish(self, month, today, actor, actor_kind="human"):
        self._human(actor_kind, "签核发布月报")
        rec = self.publications.get(month)
        if rec is None:
            raise ValueError("月报未申请发布")
        readiness = self.c.close_readiness(month, today)  # 签时复核三门
        rec["readiness"] = readiness
        if readiness["verdict"] != "过":
            rec["status"] = "blocked"
            raise ValueError("月结就绪三门未齐,发布闸拒绝")
        if rec["status"] == "published":
            raise ValueError("月报已发布")
        if actor in rec["signers"]:
            raise ValueError("同一真人不可双签发布")
        rec["signers"].append(actor)
        rec["status"] = "published" if len(rec["signers"]) >= 2 else "pending"
        self._log("publish_sign", {"month": month, "actor": actor,
                                   "status": rec["status"]})
        return rec

    # ---- 回滚回执复核 ----
    def review_receipt(self, rid, actor, outcome, evidence_hash,
                       actor_kind="human"):
        self._human(actor_kind, "复核回滚回执")
        if outcome not in ("confirmed", "disputed"):
            raise ValueError("复核结论须 confirmed/disputed")
        if not evidence_hash:
            raise ValueError("复核须证据哈希")
        rec = self.c.receipts.get(rid)
        if rec is None:
            raise ValueError("回执未登记不可复核")
        if rid in self.receipt_reviews:
            raise ValueError("回执已复核")
        if actor == rec["executor"]:
            raise ValueError("复核人须异于回执执行登记人")
        out = {"rid": rid, "reviewer": actor, "outcome": outcome,
               "evidence_hash": evidence_hash,
               "running_price_changed_by_prototype": False}
        self.receipt_reviews[rid] = out
        self._log("receipt_review", {"rid": rid, "actor": actor,
                                     "outcome": outcome})
        return out

    # ---- 年度发布登记 ----
    def register_annual_publication(self, year, actor, actor_kind="human"):
        self._human(actor_kind, "登记年度发布")
        sign = self.c.annual_signs.get(year, {})
        if sign.get("status") != "signed":
            raise ValueError("年报未双签不可登记发布")
        if year in self.annual_publications:
            raise ValueError("年报发布已登记")
        rec = {"year": year, "registered_by": actor, "status": "registered",
               "amounts_are_suggestions": True, "ai_final_money": False}
        self.annual_publications[year] = rec
        self._log("annual_publish", {"year": year, "actor": actor})
        return rec

    # ---- 质量评审会 ----
    def quality_review(self, actors, decision_hash, actor_kind="human"):
        self._human(actor_kind, "质量评审")
        sample = sum(1 for n in self.c.notices.values()
                     if n["status"] in ("acked", "escalated"))
        if sample < 10:
            return {"verdict": "待补", "sample": sample, "held": False,
                    "auto_changed": False}
        if len(set(actors)) < 2 or not decision_hash:
            raise ValueError("评审会须两位不同真人+决议哈希")
        self._log("quality_review", {"actors": sorted(set(actors)),
                                     "sample": sample})
        return {"verdict": "过", "sample": sample, "held": True,
                "decision_hash": decision_hash, "auto_changed": False}

    # ---- 跑道估算(假设显式才算) ----
    def runway_estimate(self, assumptions=None):
        if not assumptions:
            return {"verdict": "待补", "reason": "跑道假设未传入",
                    "runway_months": None}
        for k in ("cash_yuan", "monthly_burn_yuan"):
            if k not in assumptions:
                return {"verdict": "待补", "reason": f"假设缺:{k}",
                        "runway_months": None}
        burn = assumptions["monthly_burn_yuan"]
        if burn <= 0:
            return {"verdict": "待补", "reason": "月燃耗非正,不可估算",
                    "runway_months": None}
        months = assumptions["cash_yuan"] / burn
        return {"verdict": "过" if months >= 6 else "不过",
                "runway_months": months, "assumptions": dict(assumptions),
                "amounts_are_suggestions": True}

    # ---- 运营日报一包 ----
    def daily_pack10(self, today, month):
        body = {"date": today, "month": month,
                "rhythm": self.rhythm_status(month, today),
                "sla": dict(self.sla),
                "channel": self.notice_channel_health(),
                "publication": (self.publications.get(month) or {}).get("status"),
                "handovers_signed": sum(1 for h in self.handovers.values()
                                        if h["status"] == "signed"),
                "receipt_reviews": len(self.receipt_reviews),
                "amounts_are_suggestions": True, "ai_final_money": False,
                "cron_mounted": False}
        body["pack_hash"] = _h(body)
        return body

    # ---- 检查点 / 审计 ----
    def checkpoint(self):
        body = {"closeout": self.c.checkpoint(), "handovers": self.handovers,
                "handover_seq": self._handover_seq, "sla": self.sla,
                "sla_proposals": self.sla_proposals, "sla_seq": self._sla_seq,
                "publications": self.publications,
                "receipt_reviews": self.receipt_reviews,
                "annual_publications": self.annual_publications,
                "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.c.restore(b["closeout"])
        self.g, self.ops = self.c.g, self.c.ops
        self.handovers, self._handover_seq = b["handovers"], b["handover_seq"]
        self.sla, self.sla_proposals = b["sla"], b["sla_proposals"]
        self._sla_seq, self.publications = b["sla_seq"], b["publications"]
        self.receipt_reviews = b["receipt_reviews"]
        self.annual_publications, self.audit = b["annual_publications"], b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing10:{r['seq']}", "kind": r["kind"],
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
    r = SurvivalRhythm()
    p = r.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    r.ops.gov.raise_alerts(p)
    print(p["operating"], p["team"],
          r.request_publish("2026-12", "2026-12-20", "alice")["status"],
          r.rhythm_status("2026-12", "2026-12-20")["verdict"],
          r.daily_pack10("2026-12-20", "2026-12")["pack_hash"])
