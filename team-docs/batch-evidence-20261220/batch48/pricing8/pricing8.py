"""收费生存八样机:治理收口面。
承 pricing7(值班名单/通知投递/改价生效登记/月结节律/季度汇总/新鲜度看板,
import 真器官不重写,共享同一 ops/gov 账本),补第八层收口 pricing7 待补:
排班班次与覆盖缺口(只真人/同人重叠拒/在班分派只建议)、输入指标待补催办案
(新鲜度看板 pending 自动开案去重/真人认领/关闭须证据且该项已真转新鲜,
未补齐不许关案冒充)、月结双人签核(归档存在才可签/两位不同真人/AI 拒绝)、
改价生效后复核与回滚登记(复核人异于提案与执行人/回滚只登记须另一真人批,
不自动改在跑价目)、年度汇总(12 月缺一判待补不画假年报)、运营日报一包
(计数+哈希封存,正文不入包)、检查点/审计排水。
口径:生存第一;金额建议值非定案(团队定案报掌舵人,收费施工时点保留域);
钱永不 AI 终裁;管理员直通不计付费;S/C/费率与三指标无真值判待补不编造。
未部署,未接生产总线,未接真支付。"""
import copy
import hashlib
import json
import os
import sys
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "batch45", "pricing7"))
import pricing7  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalGovernance:
    """第八层:班次/催办/双签/复核回滚/年度/日报,共享 pricing7 同一账本。"""

    def __init__(self, ops=None):
        self.ops = ops or pricing7.SurvivalOps()
        self.shifts = []           # {person,start,end} ISO 时刻
        self.chase = {}            # cid -> 输入催办案
        self._chase_seq = 0
        self.signoffs = {}         # month -> {signers:[],status}
        self.reviews = {}          # eid -> 复核登记
        self.rollbacks = {}        # rid -> 回滚登记
        self._rollback_seq = 0
        self.audit = []

    def _log(self, kind, detail):
        prev = self.audit[-1]["hash"] if self.audit else "0" * 16
        row = {"seq": len(self.audit) + 1, "kind": kind, "detail": detail, "prev": prev}
        row["hash"] = _h(row)
        self.audit.append(row)
        return row

    # ---- 排班班次与覆盖 ----
    def add_shift(self, person, start, end, kind="human"):
        if kind != "human":
            raise ValueError("班次只登记真人")
        if person not in self.ops.roster:
            raise ValueError("未入值班表不可排班")
        s, e = datetime.fromisoformat(start), datetime.fromisoformat(end)
        if e <= s:
            raise ValueError("班次结束须晚于开始")
        for sh in self.shifts:
            if sh["person"] == person and s < datetime.fromisoformat(sh["end"]) \
                    and datetime.fromisoformat(sh["start"]) < e:
                raise ValueError("同人班次重叠拒绝")
        row = {"person": person, "start": start, "end": end}
        self.shifts.append(row)
        self._log("shift_add", row)
        return row

    def on_duty(self, at):
        t = datetime.fromisoformat(at)
        return sorted({sh["person"] for sh in self.shifts
                       if datetime.fromisoformat(sh["start"]) <= t < datetime.fromisoformat(sh["end"])})

    def suggest_on_duty(self, at):
        """在班者中负载最轻只建议不自动认领;无人值班诚实待补。"""
        duty = self.on_duty(at)
        if not duty:
            return {"verdict": "待补", "person": None, "reason": "该时刻无人值班",
                    "auto_claimed": False}
        load = {p: 0 for p in duty}
        for c in self.ops.gov.open_alerts():
            if c["assignee"] in load:
                load[c["assignee"]] += 1
        person = min(duty, key=lambda p: load[p])
        return {"verdict": "过", "person": person, "on_duty": duty,
                "open_claimed": load[person], "auto_claimed": False}

    def coverage_gaps(self, day):
        """当日 00:00-24:00 无人覆盖时段清单;只出计划不自动排班。"""
        base = datetime.fromisoformat(day + "T00:00:00")
        spans = []
        for sh in self.shifts:
            s = max(datetime.fromisoformat(sh["start"]), base)
            e = min(datetime.fromisoformat(sh["end"]),
                    datetime.fromisoformat(day + "T23:59:59"))
            if s < e:
                spans.append((s, e))
        spans.sort()
        gaps, cur = [], base
        for s, e in spans:
            if s > cur:
                gaps.append({"from": cur.isoformat(), "to": s.isoformat()})
            cur = max(cur, e)
        end = datetime.fromisoformat(day + "T23:59:59")
        if cur < end:
            gaps.append({"from": cur.isoformat(), "to": end.isoformat()})
        return {"day": day, "gaps": gaps,
                "verdict": "过" if not gaps else "待补", "auto_scheduled": False}

    # ---- 输入指标待补催办案 ----
    def sync_chase(self, today):
        """新鲜度 pending 逐项开催办案,同项未结去重。"""
        opened = []
        known = {c["item"] for c in self.chase.values() if c["status"] == "open"}
        for item in self.ops.freshness_board(today)["pending"]:
            if item in known:
                continue
            self._chase_seq += 1
            cid = f"chase-{self._chase_seq}"
            self.chase[cid] = {"cid": cid, "item": item, "status": "open",
                               "assignee": None, "evidence_hash": None}
            opened.append(cid)
            self._log("chase_open", {"cid": cid, "item": item})
        return opened

    def claim_chase(self, cid, actor, actor_kind="human"):
        if actor_kind != "human":
            raise ValueError("AI 认领拒绝")
        c = self._chase(cid)
        if c["status"] != "open" or c["assignee"] is not None:
            raise ValueError("案已认领或已结")
        c["assignee"] = actor
        self._log("chase_claim", {"cid": cid, "actor": actor})
        return c

    def close_chase(self, cid, actor, evidence_hash, today, actor_kind="human"):
        """关闭须认领人+证据,且该项已真转新鲜;仍待补不许关案冒充补齐。"""
        if actor_kind != "human":
            raise ValueError("AI 关闭拒绝:钱永不 AI 终裁")
        if not evidence_hash:
            raise ValueError("关闭须证据哈希")
        c = self._chase(cid)
        if c["status"] != "open":
            raise ValueError("案已结")
        if c["assignee"] != actor:
            raise ValueError("只有认领人可关闭")
        if c["item"] in self.ops.freshness_board(today)["pending"]:
            raise ValueError("该项仍待补,未补齐不可关案")
        c["status"] = "closed"
        c["evidence_hash"] = evidence_hash
        self._log("chase_close", {"cid": cid, "actor": actor})
        return c

    def _chase(self, cid):
        if cid not in self.chase:
            raise ValueError(f"未知催办案:{cid}")
        return self.chase[cid]

    # ---- 月结双人签核 ----
    def sign_close(self, month, actor, actor_kind="human"):
        if actor_kind != "human":
            raise ValueError("AI 签核拒绝")
        if self.ops.gov.latest(month) is None:
            raise ValueError("该月未归档不可签核")
        rec = self.signoffs.setdefault(month, {"month": month, "signers": [],
                                               "status": "pending"})
        if rec["status"] == "signed":
            raise ValueError("已双签完成")
        if actor in rec["signers"]:
            raise ValueError("同一真人不可双签")
        rec["signers"].append(actor)
        if len(rec["signers"]) >= 2:
            rec["status"] = "signed"
        self._log("close_sign", {"month": month, "actor": actor,
                                 "status": rec["status"]})
        return rec

    # ---- 改价生效后复核与回滚登记 ----
    def review_effect(self, eid, actor, evidence_hash, outcome, actor_kind="human"):
        """复核人异于提案人与执行人;outcome=ok/rollback,回滚只登记不执行。"""
        if actor_kind != "human":
            raise ValueError("AI 复核拒绝:钱永不 AI 终裁")
        if not evidence_hash:
            raise ValueError("复核须证据哈希")
        if outcome not in ("ok", "rollback"):
            raise ValueError("outcome 须 ok/rollback")
        e = self.ops.effects.get(eid)
        if e is None:
            raise ValueError(f"未知生效登记:{eid}")
        if e["status"] != "executed":
            raise ValueError("未执行生效不可复核")
        if eid in self.reviews:
            raise ValueError("已复核")
        proposer = self.ops.gov.proposals[e["pid"]]["by"]
        if actor in (proposer, e["executed_by"]):
            raise ValueError("复核人须异于提案人与执行人")
        rec = {"eid": eid, "reviewer": actor, "evidence_hash": evidence_hash,
               "outcome": outcome, "running_price_changed": False}
        self.reviews[eid] = rec
        self._log("effect_review", {"eid": eid, "actor": actor, "outcome": outcome})
        if outcome == "rollback":
            self._rollback_seq += 1
            rid = f"rollback-{self._rollback_seq}"
            self.rollbacks[rid] = {"rid": rid, "eid": eid, "plan": e["plan"],
                                   "requested_by": actor, "status": "pending",
                                   "approved_by": None,
                                   "running_price_changed": False}
            rec["rollback_id"] = rid
            self._log("rollback_open", {"rid": rid, "eid": eid})
        return rec

    def approve_rollback(self, rid, actor, actor_kind="human"):
        """另一真人批准回滚登记;只登记不自动改在跑价目,施工时点保留域。"""
        if actor_kind != "human":
            raise ValueError("AI 批准拒绝")
        r = self.rollbacks.get(rid)
        if r is None:
            raise ValueError(f"未知回滚登记:{rid}")
        if r["status"] != "pending":
            raise ValueError("回滚已裁")
        if actor == r["requested_by"]:
            raise ValueError("申请人自批拒绝")
        r["status"] = "approved"
        r["approved_by"] = actor
        self._log("rollback_approve", {"rid": rid, "actor": actor})
        return r

    # ---- 年度汇总 ----
    def annual_rollup(self, year):
        months = [f"{year:04d}-{m:02d}" for m in range(1, 13)]
        packs = [self.ops.gov.latest(m) for m in months]
        missing = [m for m, p in zip(months, packs) if p is None]
        if missing:
            return {"verdict": "待补", "year": year, "missing": missing, "rows": []}
        runways = [p["cash_runway_months"] for p in packs]
        return {"verdict": "过", "year": year, "months": months,
                "paying_avg": round(sum(p["paying"] for p in packs) / 12, 2),
                "mrr_net_sum": round(sum(p["mrr_net"] for p in packs), 2),
                "operating_pass_months": sum(1 for p in packs if p["operating"] == "过"),
                "team_pass_months": sum(1 for p in packs if p["team"] == "过"),
                "runway_avg": (round(sum(runways) / 12, 2)
                               if all(r is not None for r in runways) else None)}

    # ---- 运营日报一包 ----
    def daily_pack(self, today, at=None):
        board = self.ops.freshness_board(today)
        body = {"date": today,
                "open_alerts": len(self.ops.gov.open_alerts()),
                "notices_pending": sum(1 for n in self.ops.notices.values()
                                       if n["status"] == "pending"),
                "notices_escalated": sum(1 for n in self.ops.notices.values()
                                         if n["status"] == "escalated"),
                "chase_open": sum(1 for c in self.chase.values()
                                  if c["status"] == "open"),
                "freshness_pending": board["pending"],
                "close_schedule": self.ops.close_schedule(today),
                "signoff_pending": sorted(m for m, r in self.signoffs.items()
                                          if r["status"] != "signed"),
                "rollback_pending": sorted(r for r, v in self.rollbacks.items()
                                           if v["status"] == "pending"),
                "on_duty": self.on_duty(at) if at else [],
                "ai_final_money": False}
        body["pack_hash"] = _h(body)
        return body

    # ---- 检查点 / 审计 ----
    def checkpoint(self):
        body = {"ops": self.ops.checkpoint(), "shifts": self.shifts,
                "chase": self.chase, "chase_seq": self._chase_seq,
                "signoffs": self.signoffs, "reviews": self.reviews,
                "rollbacks": self.rollbacks, "rollback_seq": self._rollback_seq,
                "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.ops.restore(b["ops"])
        self.shifts, self.chase = b["shifts"], b["chase"]
        self._chase_seq, self.signoffs = b["chase_seq"], b["signoffs"]
        self.reviews, self.rollbacks = b["reviews"], b["rollbacks"]
        self._rollback_seq, self.audit = b["rollback_seq"], b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing8:{r['seq']}", "kind": r["kind"],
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
    g = SurvivalGovernance()
    p = g.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    g.ops.gov.raise_alerts(p)
    print(p["operating"], p["team"], len(g.sync_chase("2026-12-20")),
          g.suggest_on_duty("2026-12-20T12:00:00")["verdict"],
          g.daily_pack("2026-12-20")["pack_hash"])
