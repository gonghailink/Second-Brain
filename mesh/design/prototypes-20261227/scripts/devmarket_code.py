#!/usr/bin/env python3
"""开发者市场代码:开发者产品市场,发达国家用户,会员管开关总线验票,
商品佣金配置化默认10%开发者留其余,军师API永不卖,sellable=0未收费.
图纸行:开发者市场(虚拟世界市场改开发者产品市场).本地准备明标."""
DEVELOPED={"US","GB","DE","FR","JP","KR","AU","CA","NL","SE","CH","SG"}
def can_list(tier,country,config):
    if not config.get("devmarket_enabled"): return {"ok":False,"reason":"switch_off"}
    if tier in ("free","entry"): return {"ok":False,"reason":"tier_gate"}
    if country not in DEVELOPED: return {"ok":False,"reason":"region_gate"}
    return {"ok":True,"content_store":"user_warehouse","sellable":0}
def list_product(tier,country,kind,config):
    g=can_list(tier,country,config)
    if not g["ok"]: return g
    if kind=="strategist_api": return {"ok":False,"reason":"strategist_never_sold"}
    if kind not in ("product","data","skill"): return {"ok":False,"reason":"unknown_kind"}
    return {"ok":True,"kind":kind,"review":"pending","sellable":0,"charging":False}
def split(amount_cents,config):
    pct=config.get("product_commission_pct",10)
    if not (0<=pct<=100): return None
    platform=amount_cents*pct//100
    return {"platform":platform,"developer":amount_cents-platform}
def selftest():
    c={"devmarket_enabled":True,"product_commission_pct":10}
    t=[can_list("advanced","US",c)["ok"],
       not can_list("free","US",c)["ok"],
       not can_list("advanced","XX",c)["ok"],
       not can_list("advanced","US",{})["ok"],
       list_product("medium","DE","product",c)["ok"],
       not list_product("advanced","US","strategist_api",c)["ok"],
       not list_product("advanced","US","unknown",c)["ok"],
       split(10000,c)=={"platform":1000,"developer":9000},
       split(10000,{"product_commission_pct":20})["developer"]==8000,
       list_product("medium","JP","data",c)["sellable"]==0,
       list_product("medium","JP","data",c)["charging"]==False,
       can_list("medium","GB",c)["content_store"]=="user_warehouse"]
    print(f"selftest {sum(t)}/{len(t)} sellable=0")
    return all(t)
if __name__=="__main__":
    import sys; sys.exit(0 if selftest() else 1)
