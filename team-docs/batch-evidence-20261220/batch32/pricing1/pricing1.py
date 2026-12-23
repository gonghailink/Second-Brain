"""收费生存一:生存线测算引擎(样机,未部署)。

口径(2026-12-19/20定版):团队拿数据定案报掌舵人知晓,施工时点保留域;
单买+套餐双模式用户自选;开关三档免费/会员/平台,管理员直通不设会员门;
算力双轨(自带Key免费轨+平台会员Token轨,先交费后用电);
生存第一。金额为建议值,未知变量S(两席Token月实账)/C(算力采购价)
未填实数时判定待补,禁止先卖后算、禁止编造。
"""
import math

# 成本实数(带来源标签,见 pricing-survival-2026-12-20.md)
CF_PAID_USD = 5.0            # Cloudflare官方定价页 2026-12-20查
FX_CNY_PER_USD = 7.2         # 测算假设,待实账替换
R2_MONTHLY_CNY = 0.1         # CF官方价目,当前包<1GB约US$0.02
DOMAIN_RESERVE_CNY = 10.0    # 预留值,非实数
OPERATING_MULTIPLE = 6       # 运营线=裸奔线x6缓冲(超量/备份/支付费/试错)

# 定价建议(只建议,团队合议定案)
PRICE_SINGLE = {"matrix_social": 9.9, "kb_group": 9.9, "industry_aggregate": 19.0}
PRICE_MEMBER_MONTH = 29.0
PRICE_MEMBER_YEAR = 238.0
PRICE_DATA_PACKAGE = 49.0
PRICE_VENDOR_FROM = 99.0


def bare_line_cny():
    """裸奔线:只保母舰活着,不含Token。"""
    return round(CF_PAID_USD * FX_CNY_PER_USD + R2_MONTHLY_CNY + DOMAIN_RESERVE_CNY, 2)


def operating_line_cny():
    """运营线:母体对外开放前最低收入目标。"""
    return round(bare_line_cny() * OPERATING_MULTIPLE, 2)


def team_line_cny(token_monthly_cny=None):
    """团队线=运营线+S。S未取实账返回None(待补),不编造。"""
    if token_monthly_cny is None:
        return None
    if token_monthly_cny < 0:
        raise ValueError("S不能为负")
    return round(operating_line_cny() + token_monthly_cny, 2)


def breakeven_members(line_cny, price_cny=PRICE_MEMBER_MONTH, payment_fee_rate=0.0):
    """过线所需付费人数(向上取整,扣支付费率)。"""
    if line_cny is None:
        return None
    if price_cny <= 0:
        raise ValueError("价格须为正")
    if not 0 <= payment_fee_rate < 1:
        raise ValueError("支付费率须在[0,1)")
    net = price_cny * (1 - payment_fee_rate)
    return math.ceil(line_cny / net)


def monthly_revenue_cny(members=0, singles=None, data_packages=0, vendors=0,
                        payment_fee_rate=0.0):
    """月收入(扣支付费率)。singles为{单项名:人数},未知单项拒绝。"""
    singles = singles or {}
    unknown = set(singles) - set(PRICE_SINGLE)
    if unknown:
        raise ValueError(f"未知单项:{sorted(unknown)}")
    gross = (members * PRICE_MEMBER_MONTH
             + sum(PRICE_SINGLE[k] * v for k, v in singles.items())
             + data_packages * PRICE_DATA_PACKAGE
             + vendors * PRICE_VENDOR_FROM)
    return round(gross * (1 - payment_fee_rate), 2)


def survival_verdict(revenue_cny, token_monthly_cny=None):
    """生存判定:过/不过/待补。S未知时团队线待补,不冒充过线。"""
    if revenue_cny < bare_line_cny():
        return "不过:未过裸奔线,母舰生存受威胁"
    if revenue_cny < operating_line_cny():
        return "不过:过裸奔线未过运营线"
    team = team_line_cny(token_monthly_cny)
    if team is None:
        return "待补:过运营线,团队线等S实账"
    if revenue_cny < team:
        return "不过:过运营线未过团队线"
    return "过:过团队线"


def compute_token_price_cny(cost_cny=None, payment_fee_rate=0.0, markup=1.5):
    """平台Token轨售价=C x 1.5 /(1-费率)。C未询价返回None,禁止先卖后算。"""
    if cost_cny is None:
        return None
    if cost_cny < 0 or not 0 <= payment_fee_rate < 1:
        raise ValueError("C/费率非法")
    return round(cost_cny * markup / (1 - payment_fee_rate), 4)


def access(actor, feature, paid_features=()):
    """开关三档:基础免费;高级单买或会员;管理员超集直通不设会员门。"""
    free = {"mother_basic_charts", "basic_switches", "byo_key"}
    if actor == "admin":
        return True
    if feature in free:
        return True
    return feature in set(paid_features)


def conversion_needed(registered_users, line_cny, price_cny=PRICE_MEMBER_MONTH):
    """过线所需转化率。注册数为0返回None。"""
    if registered_users <= 0:
        return None
    return round(breakeven_members(line_cny, price_cny) / registered_users, 4)
