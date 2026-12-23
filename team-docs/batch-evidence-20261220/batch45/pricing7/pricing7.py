"""收费生存七样机:运营收口面。
承 pricing6(月结归档/趋势/预警队列/改价治理,import 真器官不重写),
补第七层收口 pricing6 待补:值班表与分派建议(只真人/只建议不自动认领)、
预警通知投递账(消费 pricing6 未结案幂等登记/真人回执/重试封顶升级/正文不入账)、
改价生效登记(已批准提案才可排生效月,老用户保护须队列哈希,执行须另一真人凭
证据哈希确认,只登记不自动改在跑价目——施工时点保留域)、月结节律计划
(应结月份/宽限/逾期判定,只出计划不挂 cron)、季度汇总(归档月<3 判待补,
待补项不填零)、输入指标新鲜度看板、检查点/审计排水。
口径:生存第一;金额建议值非定案;钱永不 AI 终裁;管理员直通不计付费。
未部署,未接生产总线,未接真支付。"""
import copy
import hashlib
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "batch42", "pricing6"))
import pricing6  # noqa: E402

CLOSE_GRACE_DAY = 5        # 样机暂定:次月 5 日前结上月账,生产团队定版
MAX_NOTIFY_RETRY = 3


def _h(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalOps:
    """第七层:值班/通知/改价生效/节律/汇总,共享 pricing6 同一治理账本。"""

    def __init__(self, gov=None):
        self.gov = gov or pricing6.SurvivalGov()
        self.roster = []           # 值班真人名单
        self.notices = {}          # nid -> 投递账(只存哈希,正文不入)
        self._notice_seq = 0
        self.effects = {}          # eid -> 改价生效登记
        self._effect_seq = 0
        self.audit = []

    def _log(self, kind, detail):
        prev = self.audit[-1]["hash"] if self.audit else "0" * 16
        row = {"seq": len(self.audit) + 1, "kind": kind, "detail": detail, "prev": prev}
        row["hash"] = _h(row)
        self.audit.append(row)
        return row

    # ---- 值班表与分派建议 ----
    def register_duty(self, person, kind="human"):
        if kind != "human":
            raise ValueError("值班表只登记真人")
        if person not in self.roster:
            self.roster.append(person)
            self._log("duty_register", {"person": person})
        return list(self.roster)

    def suggest_assignee(self):
        """在班负载最轻者只建议不自动认领;无人值班诚实待补。"""
        if not self.roster:
            return {"verdict": "待补", "person": None, "reason": "无人值班"}
        load = {p: 0 for p in self.roster}
        for c in self.gov.open_alerts():
            if c["assignee"] in load:
                load[c["assignee"]] += 1
        person = min(self.roster, key=lambda p: load[p])
        return {"verdict": "过", "person": person, "open_claimed": load[person],
                "auto_claimed": False}

    # ---- 预警通知投递账 ----
    def sync_notices(self):
        """未结预警案逐案一条通知,同案去重;正文不入账只存案详情哈希。"""
        opened = []
        known = {n["case_id"] for n in self.notices.values()}
        for c in self.gov.open_alerts():
            if c["case_id"] in known:
                continue
            self._notice_seq += 1
            nid = f"notice-{self._notice_seq}"
            self.notices[nid] = {"nid": nid, "case_id": c["case_id"], "item": c["item"],
                                 "detail_hash": c["detail_hash"], "status": "pending",
                                 "retries": 0, "acked_by": None}
            opened.append(nid)
            self._log("notice_open", {"nid": nid, "case_id": c["case_id"]})
        return opened

    def ack_notice(self, nid, actor, actor_kind="human"):
        if actor_kind != "human":
            raise ValueError("AI 回执拒绝")
        n = self._notice(nid)
        if n["status"] == "acked":
            raise ValueError("已回执")
        n["status"] = "acked"
        n["acked_by"] = actor
        self._log("notice_ack", {"nid": nid, "actor": actor})
        return n

    def fail_notice(self, nid):
        """投递失败重试计数,封顶升级人工,不自动切换渠道。"""
        n = self._notice(nid)
        if n["status"] == "acked":
            raise ValueError("已回执不可失败")
        n["retries"] += 1
        if n["retries"] >= MAX_NOTIFY_RETRY:
            n["status"] = "escalated"
        self._log("notice_fail", {"nid": nid, "retries": n["retries"], "status": n["status"]})
        return n

    def _notice(self, nid):
        if nid not in self.notices:
            raise ValueError(f"未知通知:{nid}")
        return self.notices[nid]

    # ---- 改价生效登记 ----
    def plan_price_effect(self, pid, effective_month, cohort_hash, by, by_kind="human"):
        """已批准提案才可排生效;老用户保护提案须队列哈希;只登记不改在跑价目。"""
        if by_kind != "human":
            raise ValueError("AI 排生效拒绝")
        p = self.gov.proposals.get(pid)
        if p is None:
            raise ValueError(f"未知提案:{pid}")
        if p["status"] != "approved":
            raise ValueError("未批准提案不可排生效")
        if len(effective_month) != 7 or effective_month[4] != "-":
            raise ValueError("effective_month 须 YYYY-MM")
        if p["grandfather"] and not cohort_hash:
            raise ValueError("老用户保护须队列哈希")
        self._effect_seq += 1
        eid = f"effect-{self._effect_seq}"
        self.effects[eid] = {"eid": eid, "pid": pid, "plan": p["plan"],
                             "new_price": p["new_price"],
                             "registered_version": p.get("registered_version"),
                             "effective_month": effective_month,
                             "grandfather": p["grandfather"],
                             "cohort_hash": cohort_hash or None,
                             "planned_by": by, "status": "planned",
                             "executed_by": None, "evidence_hash": None,
                             "running_price_changed": False}
        self._log("effect_plan", {"eid": eid, "pid": pid, "month": effective_month})
        return self.effects[eid]

    def execute_price_effect(self, eid, actor, evidence_hash, today, actor_kind="human"):
        """另一真人凭证据哈希确认生效登记;未到生效月拒绝;不自动改在跑价目。"""
        if actor_kind != "human":
            raise ValueError("AI 执行拒绝:钱永不 AI 终裁")
        if not evidence_hash:
            raise ValueError("执行须证据哈希")
        e = self.effects.get(eid)
        if e is None:
            raise ValueError(f"未知生效登记:{eid}")
        if e["status"] != "planned":
            raise ValueError("已执行")
        if today[:7] < e["effective_month"]:
            raise ValueError("未到生效月")
        proposer = self.gov.proposals[e["pid"]]["by"]
        if actor == proposer:
            raise ValueError("提案人不可自执行")
        e["status"] = "executed"
        e["executed_by"] = actor
        e["evidence_hash"] = evidence_hash
        self._log("effect_execute", {"eid": eid, "actor": actor})
        return e

    # ---- 月结节律计划 ----
    def close_schedule(self, today):
        """应结上月账:已归档过/宽限内待补/逾宽限不过;只出计划不挂 cron。"""
        d = date.fromisoformat(today)
        y, m = (d.year - 1, 12) if d.month == 1 else (d.year, d.month - 1)
        due = f"{y:04d}-{m:02d}"
        if self.gov.latest(due) is not None:
            verdict = "过"
        elif d.day <= CLOSE_GRACE_DAY:
            verdict = "待补"
        else:
            verdict = "不过"
        return {"due_month": due, "verdict": verdict, "grace_day": CLOSE_GRACE_DAY,
                "archived_months": sorted(self.gov.archive), "cron_mounted": False}

    # ---- 季度汇总 ----
    def quarter_rollup(self, months):
        """归档月<3 或有月未归档判待补;待补项均值标待补不填零。"""
        packs = [self.gov.latest(m) for m in months]
        if len(months) < 3 or any(p is None for p in packs):
            return {"verdict": "待补", "months": list(months), "rows": []}
        runways = [p["cash_runway_months"] for p in packs]
        return {"verdict": "过", "months": list(months),
                "paying_avg": round(sum(p["paying"] for p in packs) / len(packs), 2),
                "mrr_net_sum": round(sum(p["mrr_net"] for p in packs), 2),
                "operating": [p["operating"] for p in packs],
                "team": [p["team"] for p in packs],
                "runway_avg": (round(sum(runways) / len(runways), 2)
                               if all(r is not None for r in runways) else None)}

    # ---- 新鲜度看板 ----
    def freshness_board(self, today):
        inputs = self.gov.close.inputs.status(today)
        metrics = self.gov.close.metrics.status(today)
        pending = [f"input:{k}" for k, v in inputs.items() if v == "待补"]
        pending += [f"metric:{k}" for k, v in metrics.items() if v == "待补"]
        return {"inputs": inputs, "metrics": metrics, "pending": pending,
                "verdict": "过" if not pending else "待补"}

    # ---- 检查点 / 审计 ----
    def checkpoint(self):
        body = {"gov": self.gov.checkpoint(), "roster": self.roster,
                "notices": self.notices, "notice_seq": self._notice_seq,
                "effects": self.effects, "effect_seq": self._effect_seq,
                "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.gov.restore(b["gov"])
        self.roster, self.notices = b["roster"], b["notices"]
        self._notice_seq, self.effects = b["notice_seq"], b["effects"]
        self._effect_seq, self.audit = b["effect_seq"], b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing7:{r['seq']}", "kind": r["kind"],
                 "detail": r["detail"], "hash": r["hash"]}
                for r in self.audit if r["seq"] > cursor]
        return {"rows": rows, "cursor": self.audit[-1]["seq"] if self.audit else cursor}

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
    ops = SurvivalOps()
    p = ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    ops.gov.raise_alerts(p)
    print(ops.suggest_assignee()["verdict"], len(ops.sync_notices()),
          ops.close_schedule("2027-01-03"), ops.freshness_board("2026-12-20")["verdict"])
