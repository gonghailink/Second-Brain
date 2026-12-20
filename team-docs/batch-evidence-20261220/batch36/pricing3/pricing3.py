"""收费生存三样机：续费流失与生存预测面。
承 pricing1(生存线测算)/pricing2(费率折入双模式) 与 batch25 权益/订单对账，不重做权益发放与订单核销。
本层: MRR/ARR 口径、流失与留存、LTV(无实测流失率判待补不编造)、催缴重试节律(闹钟式)、
涨价老用户保护(grandfather)、给定增长/流失情景下到达生存线的月数预测与敏感性表。
口径: 生存第一;金额建议值非定案(团队定案报掌舵人,施工时点保留域);管理员直通不计入付费人数;
退款/处罚永不 AI 终裁(本层只算数不裁定);无实数输入一律待补,不编造。未部署。"""
import math

PLANS_MONTHLY = {"single_matrix": 9.9, "single_kb": 9.9, "single_aggregate": 19.0,
                 "member": 29.0, "data_pack": 49.0, "vendor": 99.0}
MEMBER_YEAR = 238.0  # 年付折月 19.83
SURVIVAL = {"bare": 50.0, "operating": 300.0}  # 团队线=300+S,S 未实账待补


def mrr(subs, fee_rate=0.0):
    """subs: {plan: 人数}; 年付按 MEMBER_YEAR/12 折月。管理员不入 subs(直通非付费)。
    返回毛/净 MRR 与 ARR(净)。未知套餐拒绝,不静默吞。"""
    if not 0 <= fee_rate < 1:
        raise ValueError("fee_rate")
    gross = 0.0
    for plan, n in subs.items():
        if n < 0:
            raise ValueError("人数为负")
        if plan == "member_year":
            gross += n * MEMBER_YEAR / 12
        elif plan in PLANS_MONTHLY:
            gross += n * PLANS_MONTHLY[plan]
        else:
            raise ValueError(f"未知套餐:{plan}")
    net = gross * (1 - fee_rate)
    return {"mrr_gross": round(gross, 2), "mrr_net": round(net, 2),
            "arr_net": round(net * 12, 2), "paying": sum(subs.values())}


def churn_rate(start, churned):
    """月流失率;期初为 0 无基数判待补(None),不编造 0。"""
    if start <= 0:
        return None
    if not 0 <= churned <= start:
        raise ValueError("churned 超界")
    return round(churned / start, 4)


def ltv(price_monthly, churn, fee_rate=0.0):
    """LTV=月净价/流失率。流失率未实测(None)或为 0(无穷大不成立)判待补。"""
    if churn is None or churn <= 0:
        return None
    return round(price_monthly * (1 - fee_rate) / churn, 2)


def retention_curve(start, churn, months):
    """恒定流失率下留存人数曲线(情景模型,非实测;churn 未给判待补)。"""
    if churn is None:
        return None
    if not 0 <= churn < 1 or months < 0:
        raise ValueError("参数超界")
    return [round(start * (1 - churn) ** m, 2) for m in range(months + 1)]


def dunning_schedule(fail_day=0):
    """催缴重试节律(闹钟式磨概率): 失败后第 1/3/7/14 天重试,宽限期 14 天内权益保留,
    第 15 天降免费档(数据保留不删,删除属保留域)。只排节律,不执行扣款。"""
    retries = [fail_day + d for d in (1, 3, 7, 14)]
    return {"retry_days": retries, "grace_until_day": fail_day + 14,
            "downgrade_day": fail_day + 15, "data_deleted": False,
            "ai_final": False}  # 停服/处罚终裁归人


def grandfather(old_price, new_price, subscribed_before_change):
    """涨价老用户保护: 变更前订阅者续费保持旧价(至少一个续费周期口径由团队定案),
    新用户新价;降价则人人新价(不收老用户更高价)。"""
    if new_price <= old_price:
        return new_price
    return old_price if subscribed_before_change else new_price


def months_to_line(start_paying, monthly_new, churn, price=29.0, fee_rate=0.0,
                   line=300.0, cap_months=60):
    """情景预测: 每月净增=新付费-流失,到达生存线所需月数。
    churn 未实测(None)判待补;净增<=0 且未过线返回 None(永不到达,诚实不画饼)。
    已过线返回 0。"""
    if churn is None:
        return None
    net_price = price * (1 - fee_rate)
    if net_price <= 0:
        raise ValueError("净价<=0")
    need = math.ceil(line / net_price)
    if start_paying >= need:
        return 0
    paying = float(start_paying)
    for m in range(1, cap_months + 1):
        paying = paying * (1 - churn) + monthly_new
        if paying >= need:
            return m
    return None


def sensitivity(start_paying=0, price=29.0, fee_rate=0.0, line=300.0):
    """敏感性表: 月新付费 x 流失率 -> 到达运营线月数。情景参数带标签,非预测承诺。"""
    table = {}
    for new in (5, 11, 20, 50):
        for churn in (0.02, 0.05, 0.10):
            table[f"new{new}_churn{churn}"] = months_to_line(
                start_paying, new, churn, price, fee_rate, line)
    return table


def survival_forecast(subs, fee_rate=0.0, S=None):
    """当前订阅对三档生存线判定: 过/不过/待补(团队线 S 未实账)。"""
    r = mrr(subs, fee_rate)
    out = {"mrr_net": r["mrr_net"], "paying": r["paying"]}
    out["bare"] = "过" if r["mrr_net"] >= SURVIVAL["bare"] else "不过"
    out["operating"] = "过" if r["mrr_net"] >= SURVIVAL["operating"] else "不过"
    if S is None:
        out["team"] = "待补"
    else:
        out["team"] = "过" if r["mrr_net"] >= SURVIVAL["operating"] + S else "不过"
    return out


if __name__ == "__main__":
    print(mrr({"member": 11}), survival_forecast({"member": 11}))
    print(months_to_line(0, 11, 0.05), sensitivity())
