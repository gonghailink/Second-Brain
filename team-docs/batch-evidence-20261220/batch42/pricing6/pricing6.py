"""收费生存六样机:月结归档趋势 + 预警处置队列 + 改价治理。
承 pricing5(月度结账包/指标登记/预警闸,import 真器官不重写)。
本层补第六层运营治理:逐月结账包归档(同月重结须新版号,旧版保留不覆盖)、
环比趋势(样本月<2 判待补不画假趋势,待补项环比标待补不填零)、
预警处置队列(预警开案去重/真人认领与关闭须证据哈希,AI 认领关闭拒绝,
钱永不 AI 终裁)、改价提案治理(真人提案+另一真人批准才升版登记,
老用户保护口径随提案登记,生效不自动改在跑价目)、检查点/恢复包哈希、
审计排水确定性 event_id 游标幂等。
口径:生存第一;金额建议值非定案(团队定案报掌舵人,施工时点保留域);
管理员直通不计付费。未部署,未接生产总线,未接真支付。"""
import copy
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "batch40", "pricing5"))
import pricing5  # noqa: E402


def _h(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalGov:
    """第六层:归档/趋势/预警队列/改价治理,共享 pricing5 同一结账器官与登记面。"""

    def __init__(self, close=None):
        self.close = close or pricing5.SurvivalClose()
        self.archive = {}          # month -> [pack v1, v2, ...] 旧版不覆盖
        self.cases = {}            # case_id -> 预警案
        self._case_seq = 0
        self.proposals = {}        # pid -> 改价提案
        self._prop_seq = 0
        self.price_version = 1     # 登记版号;批准只升登记版,不自动改在跑价目
        self.audit = []

    def _log(self, kind, detail):
        prev = self.audit[-1]["hash"] if self.audit else "0" * 16
        row = {"seq": len(self.audit) + 1, "kind": kind, "detail": detail, "prev": prev}
        row["hash"] = _h(row)
        self.audit.append(row)
        return row

    # ---- 月结归档与趋势 ----
    def close_and_archive(self, month, subs, today, cash=None, monthly_new=None):
        if len(month) != 7 or month[4] != "-":
            raise ValueError("month 须 YYYY-MM")
        pack = self.close.close_month(subs, today, cash=cash, monthly_new=monthly_new)
        versions = self.archive.setdefault(month, [])
        pack = dict(pack, month=month, version=len(versions) + 1)
        versions.append(pack)
        self._log("archive", {"month": month, "version": pack["version"],
                              "pack_hash": pack["pack_hash"]})
        return pack

    def latest(self, month):
        v = self.archive.get(month)
        return v[-1] if v else None

    def trend(self):
        """环比趋势:归档月<2 判待补;任一月待补项(None)环比标待补不填零冒充。"""
        months = sorted(self.archive)
        if len(months) < 2:
            return {"verdict": "待补", "months": months, "rows": []}
        rows = []
        for prev_m, cur_m in zip(months, months[1:]):
            p, c = self.latest(prev_m), self.latest(cur_m)
            def delta(key):
                if p.get(key) is None or c.get(key) is None:
                    return None
                return round(c[key] - p[key], 2)
            rows.append({"from": prev_m, "to": cur_m,
                         "paying_delta": delta("paying"),
                         "mrr_net_delta": delta("mrr_net"),
                         "operating": [p["operating"], c["operating"]],
                         "team": [p["team"], c["team"]],
                         "runway_delta": delta("cash_runway_months")})
        return {"verdict": "过", "months": months, "rows": rows}

    # ---- 预警处置队列 ----
    def raise_alerts(self, pack):
        """pricing5 预警闸输出开案;同 item 未结案去重不重复开。"""
        opened = []
        for a in self.close.alerts(pack):
            if any(c["item"] == a["item"] and c["status"] == "open"
                   for c in self.cases.values()):
                continue
            self._case_seq += 1
            cid = f"alert-{self._case_seq}"
            self.cases[cid] = {"case_id": cid, "item": a["item"], "level": a["level"],
                               "detail_hash": _h(a["detail"]), "status": "open",
                               "assignee": None, "evidence_hash": None}
            opened.append(cid)
            self._log("alert_open", {"case_id": cid, "item": a["item"]})
        return opened

    def claim_alert(self, case_id, actor, actor_kind="human"):
        if actor_kind != "human":
            raise ValueError("AI 认领拒绝:钱与处罚永不 AI 终裁")
        case = self._case(case_id)
        if case["status"] != "open" or case["assignee"] is not None:
            raise ValueError("案已认领或已结")
        case["assignee"] = actor
        self._log("alert_claim", {"case_id": case_id, "actor": actor})
        return case

    def close_alert(self, case_id, actor, evidence_hash, actor_kind="human"):
        if actor_kind != "human":
            raise ValueError("AI 关闭拒绝:钱与处罚永不 AI 终裁")
        if not evidence_hash:
            raise ValueError("关闭须证据哈希")
        case = self._case(case_id)
        if case["status"] != "open":
            raise ValueError("案已结")
        if case["assignee"] != actor:
            raise ValueError("只有认领人可关闭")
        case["status"] = "closed"
        case["evidence_hash"] = evidence_hash
        self._log("alert_close", {"case_id": case_id, "actor": actor})
        return case

    def _case(self, case_id):
        if case_id not in self.cases:
            raise ValueError(f"未知案:{case_id}")
        return self.cases[case_id]

    def open_alerts(self):
        return [c for c in self.cases.values() if c["status"] == "open"]

    # ---- 改价提案治理 ----
    def propose_price(self, plan, new_price, reason_hash, by, by_kind="human",
                      grandfather=True):
        if by_kind != "human":
            raise ValueError("AI 提案拒绝")
        if not reason_hash:
            raise ValueError("提案须理由哈希")
        if new_price is None or new_price <= 0:
            raise ValueError("新价为空或非正")
        self._prop_seq += 1
        pid = f"price-{self._prop_seq}"
        self.proposals[pid] = {"pid": pid, "plan": plan, "new_price": new_price,
                               "reason_hash": reason_hash, "by": by,
                               "grandfather": bool(grandfather), "status": "pending",
                               "approved_by": None}
        self._log("price_propose", {"pid": pid, "plan": plan, "by": by})
        return self.proposals[pid]

    def approve_price(self, pid, actor, actor_kind="human"):
        """另一真人批准才升登记版号;不自动改在跑价目(施工时点保留域)。"""
        if actor_kind != "human":
            raise ValueError("AI 批准拒绝")
        if pid not in self.proposals:
            raise ValueError(f"未知提案:{pid}")
        p = self.proposals[pid]
        if p["status"] != "pending":
            raise ValueError("提案已裁")
        if p["by"] == actor:
            raise ValueError("提案人自批拒绝")
        p["status"] = "approved"
        p["approved_by"] = actor
        self.price_version += 1
        p["registered_version"] = self.price_version
        self._log("price_approve", {"pid": pid, "actor": actor,
                                    "version": self.price_version})
        return p

    # ---- 检查点 / 审计 ----
    def checkpoint(self):
        body = {"archive": self.archive, "cases": self.cases,
                "case_seq": self._case_seq, "proposals": self.proposals,
                "prop_seq": self._prop_seq, "price_version": self.price_version,
                "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.archive, self.cases = b["archive"], b["cases"]
        self._case_seq, self.proposals = b["case_seq"], b["proposals"]
        self._prop_seq, self.price_version = b["prop_seq"], b["price_version"]
        self.audit = b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing6:{r['seq']}", "kind": r["kind"],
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
    g = SurvivalGov()
    p = g.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    print(p["operating"], p["team"], g.trend()["verdict"], g.raise_alerts(p))
