#!/usr/bin/env python3
"""店铺广告会员代码:开店/广告=会员开通,内容存用户仓,商品佣金10%广告0,sellable=0."""
def open_shop(tier,config):
    if not config.get("shop_enabled"): return {"ok":False,"reason":"switch_off"}
    if tier in ("free",): return {"ok":False,"reason":"tier_gate"}
    return {"ok":True,"content_store":"user_warehouse","sellable":0}
def open_ads(tier,config):
    if not config.get("ads_enabled"): return {"ok":False,"reason":"switch_off"}
    if tier in ("free","entry"): return {"ok":False,"reason":"tier_gate"}
    return {"ok":True,"content_store":"user_warehouse","commission_pct":0}
def commission(amount_cents,kind,config):
    if kind=="product": return amount_cents*config.get("product_commission_pct",10)//100
    if kind=="ads": return 0
    return None
def selftest():
    c={"shop_enabled":True,"ads_enabled":True,"product_commission_pct":10}
    t=[open_shop("medium",c)["ok"],not open_shop("free",c)["ok"],
       open_shop("medium",c)["content_store"]=="user_warehouse",
       open_ads("advanced",c)["ok"],not open_ads("entry",c)["ok"],
       commission(10000,"product",c)==1000,commission(10000,"ads",c)==0,
       commission(0,"product",c)==0,not open_shop("medium",{})["ok"],
       open_ads("advanced",c)["commission_pct"]==0]
    print(f"selftest {sum(t)}/{len(t)} sellable=0")
    return all(t)
if __name__=="__main__":
    import sys; sys.exit(0 if selftest() else 1)
