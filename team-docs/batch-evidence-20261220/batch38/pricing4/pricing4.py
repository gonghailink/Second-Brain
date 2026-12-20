"""收费生存四样机:待补输入实账登记面 + 试用漏斗/折扣纪律/退款准备金/现金跑道。
承 pricing1(生存线)/pricing2(费率双模式)/pricing3(流失预测),import pricing3 真器官不重写。
本层专治前三层共同待补:S(两席 Token 月实账)/C(算力采购价)/支付费率 无实数判定悬空——
给三输入建登记面:值必须带来源标签与日期,无来源拒绝,过期(stale)自动降待补,不编造不沿用旧数冒充现数。
另补:试用->付费漏斗(转化率未实测待补)、折扣纪律(折后净价击穿地板拒绝/券不叠加)、
退款准备金(退款率未实测待补,退款终裁归人本层只计提)、现金跑道(赤字月数,盈余不画饼)。
口径:生存第一;金额建议值非定案(团队定案报掌舵人,施工时点保留域);管理员直通不计付费;
钱永不 AI 终裁。未部署,未接生产总线。"""
import hashlib
import json
import math
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "batch36", "pricing3"))
import pricing3  # noqa: E402

INPUTS = ("S", "C", "fee_rate")  # S=Token月实账元,C=算力采购价元/千token,fee_rate=支付费率
STALE_DAYS = {"S": 35, "C": 90, "fee_rate": 180}  # 样机暂定,生产团队定版


class InputLedger:
    """三待补输入登记面:一输入一现行值,带来源/日期/登记人;历史留痕哈希链。"""

    def __init__(self):
        self.current = {}
        self.history = []

    def register(self, name, value, source, on, by):
        if name not in INPUTS:
            raise ValueError(f"未知输入:{name}")
        if not source or not str(source).strip():
            raise ValueError("无来源标签拒绝:无标签按幻觉")
        if value is None or value < 0:
            raise ValueError("值为空或为负")
        if name == "fee_rate" and not 0 <= value < 1:
            raise ValueError("fee_rate 超界")
        d = date.fromisoformat(on)  # 坏日期拒绝
        prev = self.history[-1]["hash"] if self.history else "0" * 16
        row = {"name": name, "value": value, "source": source, "on": d.isoformat(),
               "by": by, "prev": prev}
        row["hash"] = hashlib.sha256(
            json.dumps(row, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
        self.history.append(row)
        self.current[name] = row
        return row

    def get(self, name, today):
        """现行值;未登记或过期返回 None(待补),不沿用旧数冒充。"""
        row = self.current.get(name)
        if row is None:
            return None
        age = (date.fromisoformat(today) - date.fromisoformat(row["on"])).days
        if age < 0 or age > STALE_DAYS[name]:
            return None
        return row["value"]

    def status(self, today):
        return {n: ("过" if self.get(n, today) is not None else "待补") for n in INPUTS}

    def verify(self):
        prev = "0" * 16
        for row in self.history:
            if row["prev"] != prev:
                return False
            body = {k: row[k] for k in ("name", "value", "source", "on", "by", "prev")}
            h = hashlib.sha256(json.dumps(body, sort_keys=True,
                                          ensure_ascii=False).encode()).hexdigest()[:16]
            if h != row["hash"]:
                return False
            prev = row["hash"]
        return True


def team_verdict(ledger, subs, today):
    """登记面喂 pricing3 三档判定:S/费率齐了团队线才可判,缺一待补。"""
    S = ledger.get("S", today)
    fee = ledger.get("fee_rate", today)
    out = pricing3.survival_forecast(subs, fee_rate=fee or 0.0, S=S)
    out["fee_pending"] = fee is None
    out["inputs"] = ledger.status(today)
    return out


def compute_quote(ledger, today, markup=1.5):
    """算力售价=C*1.5/(1-费率);C 或费率任一待补返回 None,禁先卖后算。"""
    C = ledger.get("C", today)
    fee = ledger.get("fee_rate", today)
    if C is None or fee is None:
        return None
    return round(C * markup / (1 - fee), 4)


def trials_needed(line, price, conv, fee_rate=0.0):
    """到达生存线所需试用人数;转化率未实测(None)或为 0 判待补,不编造。"""
    if conv is None or conv <= 0:
        return None
    if conv > 1:
        raise ValueError("转化率超界")
    paying = math.ceil(line / (price * (1 - fee_rate)))
    return {"paying_needed": paying, "trials_needed": math.ceil(paying / conv)}


def discount_guard(price, discount, fee_rate=0.0, floor_net=19.0):
    """折扣纪律:折后净价低于地板(默认数据包价 19,样机暂定)拒绝——折扣不许击穿生存结构。
    返回判定与折后净价;券叠加不在本层放行(单券口径)。"""
    if not 0 <= discount < 1:
        raise ValueError("discount 超界")
    net_price = round(price * (1 - discount) * (1 - fee_rate), 2)
    return {"net": net_price, "verdict": "过" if net_price >= floor_net else "不过",
            "stacking": False}


def refund_reserve(mrr_net, refund_rate):
    """退款准备金计提:退款率未实测(None)判待补;只计提不裁定退款(AI 不终裁钱)。"""
    if refund_rate is None:
        return None
    if not 0 <= refund_rate < 1:
        raise ValueError("refund_rate 超界")
    reserve = round(mrr_net * refund_rate, 2)
    return {"reserve": reserve, "mrr_after_reserve": round(mrr_net - reserve, 2),
            "ai_final": False}


def cash_runway(cash, monthly_net):
    """现金跑道月数:月净流为正返回 None(不画饼称无限),为负 cash/|net|,为零待补口径返回 None。"""
    if cash < 0:
        raise ValueError("cash 为负")
    if monthly_net >= 0:
        return None
    return round(cash / abs(monthly_net), 1)


if __name__ == "__main__":
    led = InputLedger()
    led.register("S", 5000, "情景演示非实账", "2026-12-20", "demo")
    print(team_verdict(led, {"member": 11}, "2026-12-20"))
    print(trials_needed(300, 29, 0.1), discount_guard(29, 0.5), cash_runway(3000, -300))
