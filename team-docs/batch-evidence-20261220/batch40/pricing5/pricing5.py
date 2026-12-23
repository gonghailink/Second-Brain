"""收费生存五样机:月度生存结账包 + 实测指标登记 + 预警闸。
承 pricing4(S/C/费率登记面,import 真器官不重写)与 pricing3(流失预测)。
本层补运营闭环:转化率/退款率/流失率三实测指标同登记纪律(来源标签+日期+过期降待补,
样本量不足判待补不给假精度);月结包一包出齐 MRR/三档判定/退款准备金/现金跑道/
试用漏斗/算力报价,任一输入待补对应项诚实标待补不编造;预警闸只报偏差不自动改价/
不自动停服(钱与处罚永不 AI 终裁);结账包哈希封存+审计排水游标幂等。
口径:生存第一;金额建议值非定案(团队定案报掌舵人,施工时点保留域);管理员直通不计付费。
未部署,未接生产总线,未接真支付。"""
import hashlib
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "batch38", "pricing4"))
import pricing4  # noqa: E402
pricing3 = pricing4.pricing3

METRICS = ("conversion", "refund_rate", "churn")
METRIC_STALE_DAYS = 45          # 样机暂定,生产团队定版
MIN_SAMPLE = 30                 # 样本不足判待补,防假精度


class MetricLedger:
    """三实测指标登记面:值+样本量+来源+日期;无来源/样本不足/过期一律待补。"""

    def __init__(self):
        self.current = {}
        self.history = []

    def register(self, name, value, sample, source, on, by):
        if name not in METRICS:
            raise ValueError(f"未知指标:{name}")
        if not source or not str(source).strip():
            raise ValueError("无来源标签拒绝:无标签按幻觉")
        if value is None or not 0 <= value < 1:
            raise ValueError("指标值超界")
        if sample is None or sample < 0:
            raise ValueError("样本量为空或为负")
        d = date.fromisoformat(on)
        prev = self.history[-1]["hash"] if self.history else "0" * 16
        row = {"name": name, "value": value, "sample": sample, "source": source,
               "on": d.isoformat(), "by": by, "prev": prev}
        row["hash"] = hashlib.sha256(
            json.dumps(row, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
        self.history.append(row)
        self.current[name] = row
        return row

    def get(self, name, today):
        row = self.current.get(name)
        if row is None or row["sample"] < MIN_SAMPLE:
            return None
        age = (date.fromisoformat(today) - date.fromisoformat(row["on"])).days
        if age < 0 or age > METRIC_STALE_DAYS:
            return None
        return row["value"]

    def status(self, today):
        return {n: ("过" if self.get(n, today) is not None else "待补") for n in METRICS}

    def verify(self):
        prev = "0" * 16
        for row in self.history:
            if row["prev"] != prev:
                return False
            body = {k: row[k] for k in ("name", "value", "sample", "source", "on", "by", "prev")}
            h = hashlib.sha256(json.dumps(body, sort_keys=True,
                                          ensure_ascii=False).encode()).hexdigest()[:16]
            if h != row["hash"]:
                return False
            prev = row["hash"]
        return True


class SurvivalClose:
    """月度生存结账:输入登记面+指标登记面+订阅数 -> 一包判定,哈希封存,审计排水。"""

    def __init__(self, inputs=None, metrics=None):
        self.inputs = inputs or pricing4.InputLedger()
        self.metrics = metrics or MetricLedger()
        self.audit = []

    def _log(self, kind, detail):
        prev = self.audit[-1]["hash"] if self.audit else "0" * 16
        row = {"seq": len(self.audit) + 1, "kind": kind, "detail": detail, "prev": prev}
        row["hash"] = hashlib.sha256(
            json.dumps(row, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
        self.audit.append(row)
        return row

    def close_month(self, subs, today, cash=None, monthly_new=None):
        """一包出齐;待补项标 None/待补,不编造。cash/monthly_new 未给对应项待补。"""
        fee = self.inputs.get("fee_rate", today)
        verdict = pricing4.team_verdict(self.inputs, subs, today)
        mrr_net = verdict["mrr_net"]
        refund = pricing4.refund_reserve(mrr_net, self.metrics.get("refund_rate", today))
        conv = self.metrics.get("conversion", today)
        funnel = pricing4.trials_needed(pricing3.SURVIVAL["operating"], 29.0, conv,
                                        fee_rate=fee or 0.0)
        churn = self.metrics.get("churn", today)
        months = None
        if monthly_new is not None:
            months = pricing3.months_to_line(verdict["paying"], monthly_new, churn,
                                             fee_rate=fee or 0.0)
        monthly_net = None
        runway = None
        if cash is not None:
            S = self.inputs.get("S", today)
            if S is not None:
                monthly_net = round(mrr_net - pricing3.SURVIVAL["operating"] - S, 2)
                runway = pricing4.cash_runway(cash, monthly_net)
        pack = {
            "today": today, "subs": dict(subs), "paying": verdict["paying"],
            "mrr_net": mrr_net, "bare": verdict["bare"],
            "operating": verdict["operating"], "team": verdict["team"],
            "inputs": verdict["inputs"], "metrics": self.metrics.status(today),
            "compute_quote": pricing4.compute_quote(self.inputs, today),
            "refund_reserve": refund, "funnel_operating": funnel,
            "months_to_operating": months, "monthly_net_team": monthly_net,
            "cash_runway_months": runway, "ai_final_money": False,
        }
        pack["pack_hash"] = hashlib.sha256(
            json.dumps(pack, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
        self._log("close_month", {"today": today, "pack_hash": pack["pack_hash"],
                                  "team": pack["team"], "operating": pack["operating"]})
        return pack

    def alerts(self, pack):
        """预警闸:只报偏差清单,不自动改价/停服/扣款(终裁归人)。"""
        out = []
        if pack["operating"] == "不过":
            out.append({"level": "偏差", "item": "operating_line",
                        "detail": f"MRR净 {pack['mrr_net']} 未过运营线 300"})
        if pack["team"] == "待补":
            out.append({"level": "待补", "item": "team_line",
                        "detail": "S 或费率未登记/已过期,团队线不可判"})
        for name, st in pack["inputs"].items():
            if st == "待补":
                out.append({"level": "待补", "item": f"input:{name}", "detail": "未登记或过期"})
        for name, st in pack["metrics"].items():
            if st == "待补":
                out.append({"level": "待补", "item": f"metric:{name}",
                            "detail": "未实测/样本不足/过期"})
        if pack["cash_runway_months"] is not None and pack["cash_runway_months"] < 3:
            out.append({"level": "偏差", "item": "cash_runway",
                        "detail": f"跑道 {pack['cash_runway_months']} 月 <3"})
        return out

    def audit_drain(self, cursor=0):
        """审计增量排水:确定性 event_id,游标幂等,重排零新增。"""
        rows = [{"event_id": f"pricing5:{r['seq']}", "kind": r["kind"],
                 "detail": r["detail"], "hash": r["hash"]}
                for r in self.audit if r["seq"] > cursor]
        return {"rows": rows, "cursor": self.audit[-1]["seq"] if self.audit else cursor}

    def verify_audit(self):
        prev = "0" * 16
        for row in self.audit:
            if row["prev"] != prev:
                return False
            body = {k: row[k] for k in ("seq", "kind", "detail", "prev")}
            h = hashlib.sha256(json.dumps(body, sort_keys=True,
                                          ensure_ascii=False).encode()).hexdigest()[:16]
            if h != row["hash"]:
                return False
            prev = row["hash"]
        return True


if __name__ == "__main__":
    sc = SurvivalClose()
    pack = sc.close_month({"member": 11}, "2026-12-20")
    print(pack["operating"], pack["team"], pack["pack_hash"], sc.alerts(pack))
