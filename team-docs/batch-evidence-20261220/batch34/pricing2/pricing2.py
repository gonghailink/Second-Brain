"""收费生存二样机：三档生存线+支付费率折入+双模式盈亏+算力售价闸。
口径: 团队定案报掌舵人;施工时点保留;单买+套餐双模式;管理员直通;先交费后用电;C未询价禁先卖后算;S未实账团队线待补不编造。
金额为建议值(2026-12-20测算),非定案。"""
import math
PLANS={"single_matrix":9.9,"single_kb":9.9,"single_aggregate":19.0,"member":29.0,"member_year":238.0,"data_pack":49.0,"vendor":99.0}
def survival_lines(cf_usd=5.0,fx=7.2,r2=0.1,reserve=10.0,S=None):
    bare=round(cf_usd*fx+r2+reserve,2)  # ~46.1,测算稿约50含缓冲取整口径另标
    bare_rounded=50.0
    operating=300.0
    team=None if S is None else round(operating+S,2)
    return {"bare":bare_rounded,"bare_exact":bare,"operating":operating,"team":team,"team_pending":S is None}
def net(price,fee_rate):
    if not 0<=fee_rate<1: raise ValueError("fee_rate")
    return round(price*(1-fee_rate),4)
def breakeven_users(line,price,fee_rate=0.0):
    n=net(price,fee_rate)
    if n<=0: raise ValueError("net<=0")
    return math.ceil(line/n)
def dual_mode_choice(items):
    """items: 单项集合;返回单买合计 vs 会员/数据包最优,用户自选不强推。"""
    single=round(sum(PLANS[i] for i in items),2)
    opts={"single":single,"member":PLANS["member"],"data_pack":PLANS["data_pack"]}
    best=min(opts,key=opts.get)
    return {"options":opts,"cheapest":best,"forced":False}
def compute_price(C,fee_rate,markup=1.5):
    if C is None: raise ValueError("C未询价:禁止先卖后算")
    return round(C*markup/(1-fee_rate),4)
def access(user,plan_paid):
    if user.get("admin"): return True  # 管理员超集直通不设会员门
    return bool(plan_paid)
def scenario(users,conv,price,fee_rate=0.0):
    paying=int(users*conv)
    return {"paying":paying,"revenue_net":round(paying*net(price,fee_rate),2)}
if __name__=="__main__":
    print(survival_lines(),breakeven_users(300,29),breakeven_users(5000,29))
