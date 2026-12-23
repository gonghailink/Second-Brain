"""收费生存九样机:运营收口与外部回执面。
承 pricing8(班次/催办/双签/复核回滚/年度/日报,import 真器官不重写,
共享同一 ops/gov 账本),补第九层收口 pricing8 待补的节律与回执面:
班次交接包与换班双人批(只登记不自动排班)、催办 SLA 看门狗与通知账
(首见计龄/预警超时各报一次/真人回执/重试封顶升级)、月结就绪闸
(归档+双签+新鲜度三门齐才过,缺一待补)、回滚外部执行回执登记
(批准后才可登记/执行人异于申请与批准人/只登记回执不改在跑价目,
真执行属施工保留域)、年度双人签核(年报齐备才可签)、容量预算
(假设显式传入才估算,对处置一档读3.5M/写70k判定)、透明月报一包、
检查点/审计排水。
口径:生存第一;金额建议值非定案(团队定案报掌舵人,收费施工时点保留域);
钱永不 AI 终裁;S/C/费率与三指标无真值判待补不编造。
未部署,未接生产总线,未接真支付,未挂真 cron。"""
import copy
import hashlib
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "batch48", "pricing8"))
import pricing8  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalCloseout:
    """第九层:交接/换班/SLA/就绪闸/回执/年签/预算,共享 pricing8 同一账本。"""

    def __init__(self, gov8=None):
        self.g = gov8 or pricing8.SurvivalGovernance()
        self.ops = self.g.ops
        self.swaps = {}            # sid -> 换班申请
        self._swap_seq = 0
        self.chase_seen = {}       # cid -> 首见日期(本层计龄,承前代无 opened_at 接缝)
        self.notices = {}          # nid -> 催办通知账
        self._notice_seq = 0
        self.receipts = {}         # rid -> 回滚外部执行回执
        self.annual_signs = {}     # year -> {signers,status}
        self.audit = []

    def _log(self, kind, detail):
        prev = self.audit[-1]["hash"] if self.audit else "0" * 16
        row = {"seq": len(self.audit) + 1, "kind": kind, "detail": detail, "prev": prev}
        row["hash"] = _h(row)
        self.audit.append(row)
        return row

    # ---- 班次交接与换班双人批 ----
    def handover_pack(self, today, at=None):
        """交接包:未结计数+在班+覆盖缺口,哈希封存,正文不入包。"""
        body = {"date": today, "at": at,
                "on_duty": self.g.on_duty(at) if at else [],
                "coverage": self.g.coverage_gaps(today),
                "chase_open": sum(1 for c in self.g.chase.values() if c["status"] == "open"),
                "alerts_open": len(self.ops.gov.open_alerts()),
                "swap_pending": sorted(s for s, v in self.swaps.items()
                                       if v["status"] == "pending"),
                "ai_final_money": False, "auto_scheduled": False}
        body["pack_hash"] = _h(body)
        return body

    def request_swap(self, person, replacement, start, end, reason_hash,
                     actor_kind="human"):
        """换班只登记申请:双方须值班表真人,批准前班次不变。"""
        if actor_kind != "human":
            raise ValueError("AI 申请换班拒绝")
        if not reason_hash:
            raise ValueError("换班须理由哈希")
        for p in (person, replacement):
            if p not in self.ops.roster:
                raise ValueError("换班双方须已入值班表")
        if person == replacement:
            raise ValueError("同人换班无意义拒绝")
        match = [s for s in self.g.shifts if s["person"] == person
                 and s["start"] == start and s["end"] == end]
        if not match:
            raise ValueError("原班次不存在")
        self._swap_seq += 1
        sid = f"swap-{self._swap_seq}"
        self.swaps[sid] = {"sid": sid, "person": person, "replacement": replacement,
                           "start": start, "end": end, "reason_hash": reason_hash,
                           "status": "pending", "approved_by": None}
        self._log("swap_request", {"sid": sid, "person": person,
                                   "replacement": replacement})
        return self.swaps[sid]

    def approve_swap(self, sid, actor, actor_kind="human"):
        """第三真人批准才生效;生效走 pricing8 add_shift 护栏(重叠拒)。"""
        if actor_kind != "human":
            raise ValueError("AI 批准换班拒绝")
        s = self.swaps.get(sid)
        if s is None:
            raise ValueError(f"未知换班申请:{sid}")
        if s["status"] != "pending":
            raise ValueError("换班已裁")
        if actor in (s["person"], s["replacement"]):
            raise ValueError("换班双方自批拒绝,须第三真人")
        # 先试加替班(重叠在此拒绝),成功后才移除原班,失败原班不动
        self.g.add_shift(s["replacement"], s["start"], s["end"])
        self.g.shifts = [x for x in self.g.shifts
                         if not (x["person"] == s["person"]
                                 and x["start"] == s["start"] and x["end"] == s["end"])]
        s["status"] = "approved"
        s["approved_by"] = actor
        self._log("swap_approve", {"sid": sid, "actor": actor})
        return s

    # ---- 催办 SLA 看门狗与通知账 ----
    def sync_chase_sla(self, today, warn_days=3, breach_days=7):
        """同步催办并计龄:预警/超时各开一条通知,同案同档去重。"""
        self.g.sync_chase(today)
        t = date.fromisoformat(today)
        opened = []
        for cid, c in self.g.chase.items():
            if c["status"] != "open":
                continue
            self.chase_seen.setdefault(cid, today)
            age = (t - date.fromisoformat(self.chase_seen[cid])).days
            level = "breach" if age >= breach_days else "warn" if age >= warn_days else None
            if not level:
                continue
            key = (cid, level)
            if any((n["cid"], n["level"]) == key and n["status"] != "closed"
                   for n in self.notices.values()):
                continue
            self._notice_seq += 1
            nid = f"p9notice-{self._notice_seq}"
            self.notices[nid] = {"nid": nid, "cid": cid, "item": c["item"],
                                 "level": level, "age_days": age,
                                 "status": "pending", "retries": 0, "acked_by": None}
            opened.append(nid)
            self._log("chase_sla_notice", {"nid": nid, "cid": cid, "level": level})
        return opened

    def ack_notice(self, nid, actor, actor_kind="human"):
        if actor_kind != "human":
            raise ValueError("AI 回执拒绝")
        n = self._notice(nid)
        if n["status"] not in ("pending", "escalated"):
            raise ValueError("通知已回执或已结")
        n["status"] = "acked"
        n["acked_by"] = actor
        self._log("notice_ack", {"nid": nid, "actor": actor})
        return n

    def fail_notice(self, nid):
        """投递失败重试封顶 3 次,封顶升级人工,不无限重试。"""
        n = self._notice(nid)
        if n["status"] not in ("pending", "escalated"):
            raise ValueError("通知已回执或已结")
        n["retries"] += 1
        if n["retries"] >= 3:
            n["status"] = "escalated"
        self._log("notice_fail", {"nid": nid, "retries": n["retries"],
                                  "status": n["status"]})
        return n

    def _notice(self, nid):
        if nid not in self.notices:
            raise ValueError(f"未知通知:{nid}")
        return self.notices[nid]

    # ---- 月结就绪闸 ----
    def close_readiness(self, month, today):
        """归档+双签+输入新鲜三门齐才过;缺一待补逐项给因,不冒充就绪。"""
        archived = self.ops.gov.latest(month) is not None
        signed = self.g.signoffs.get(month, {}).get("status") == "signed"
        pending = self.ops.freshness_board(today)["pending"]
        gates = {"archived": archived, "dual_signed": signed,
                 "inputs_fresh": not pending}
        return {"month": month, "gates": gates, "freshness_pending": pending,
                "verdict": "过" if all(gates.values()) else "待补",
                "ai_final_money": False}

    # ---- 回滚外部执行回执登记 ----
    def register_rollback_receipt(self, rid, actor, receipt_hash, actor_kind="human"):
        """批准后才可登记外部执行回执;只登记不改在跑价目,真执行保留域。"""
        if actor_kind != "human":
            raise ValueError("AI 登记回执拒绝:钱永不 AI 终裁")
        if not receipt_hash:
            raise ValueError("回执须证据哈希")
        r = self.g.rollbacks.get(rid)
        if r is None:
            raise ValueError(f"未知回滚登记:{rid}")
        if r["status"] != "approved":
            raise ValueError("回滚未批准不可登记执行回执")
        if rid in self.receipts:
            raise ValueError("回执已登记")
        if actor in (r["requested_by"], r["approved_by"]):
            raise ValueError("执行登记人须异于申请与批准人")
        rec = {"rid": rid, "executor": actor, "receipt_hash": receipt_hash,
               "running_price_changed_by_prototype": False,
               "external_execution_claimed": True}
        self.receipts[rid] = rec
        self._log("rollback_receipt", {"rid": rid, "actor": actor})
        return rec

    # ---- 年度双人签核 ----
    def sign_annual(self, year, actor, actor_kind="human"):
        if actor_kind != "human":
            raise ValueError("AI 年签拒绝")
        roll = self.g.annual_rollup(year)
        if roll["verdict"] != "过":
            raise ValueError("年度汇总未齐备不可签核")
        rec = self.annual_signs.setdefault(year, {"year": year, "signers": [],
                                                  "status": "pending"})
        if rec["status"] == "signed":
            raise ValueError("年报已双签")
        if actor in rec["signers"]:
            raise ValueError("同一真人不可双签年报")
        rec["signers"].append(actor)
        if len(rec["signers"]) >= 2:
            rec["status"] = "signed"
        self._log("annual_sign", {"year": year, "actor": actor,
                                  "status": rec["status"]})
        return rec

    # ---- 容量预算 ----
    def capacity_budget(self, assumptions=None):
        """假设显式传入才估算;缺失判待补不编造。对处置一档判定。"""
        if not assumptions:
            return {"verdict": "待补", "reason": "容量假设未传入", "rows": None}
        for k in ("alerts_per_day", "notices_per_day", "chase_per_day",
                  "reads_per_case", "writes_per_case"):
            if k not in assumptions:
                return {"verdict": "待补", "reason": f"假设缺:{k}", "rows": None}
        cases = (assumptions["alerts_per_day"] + assumptions["notices_per_day"]
                 + assumptions["chase_per_day"])
        reads = cases * assumptions["reads_per_case"]
        writes = cases * assumptions["writes_per_case"]
        verdict = "过" if reads <= 3_500_000 and writes <= 70_000 else "不过"
        return {"verdict": verdict, "cases_per_day": cases,
                "reads_per_day": reads, "writes_per_day": writes,
                "read_cap": 3_500_000, "write_cap": 70_000,
                "assumptions": dict(assumptions)}

    # ---- 透明月报一包 ----
    def transparency_pack(self, month, today):
        pack = self.ops.gov.latest(month)
        body = {"month": month,
                "archived": pack is not None,
                "operating": pack["operating"] if pack else None,
                "team": pack["team"] if pack else None,
                "readiness": self.close_readiness(month, today),
                "chase_open": sum(1 for c in self.g.chase.values()
                                  if c["status"] == "open"),
                "notices_escalated": sum(1 for n in self.notices.values()
                                         if n["status"] == "escalated"),
                "receipts": sorted(self.receipts),
                "amounts_are_suggestions": True, "ai_final_money": False}
        body["pack_hash"] = _h(body)
        return body

    # ---- 检查点 / 审计 ----
    def checkpoint(self):
        body = {"gov8": self.g.checkpoint(), "swaps": self.swaps,
                "swap_seq": self._swap_seq, "chase_seen": self.chase_seen,
                "notices": self.notices, "notice_seq": self._notice_seq,
                "receipts": self.receipts, "annual_signs": self.annual_signs,
                "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.g.restore(b["gov8"])
        self.ops = self.g.ops
        self.swaps, self._swap_seq = b["swaps"], b["swap_seq"]
        self.chase_seen, self.notices = b["chase_seen"], b["notices"]
        self._notice_seq, self.receipts = b["notice_seq"], b["receipts"]
        self.annual_signs, self.audit = b["annual_signs"], b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing9:{r['seq']}", "kind": r["kind"],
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
    c = SurvivalCloseout()
    p = c.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    c.ops.gov.raise_alerts(p)
    print(p["operating"], p["team"], c.close_readiness("2026-12", "2026-12-20")["verdict"],
          len(c.sync_chase_sla("2026-12-20")),
          c.transparency_pack("2026-12", "2026-12-20")["pack_hash"])
