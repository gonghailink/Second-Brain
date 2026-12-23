import json,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from source_router import route,REG
def test_registry_64_unique():
    ids=[s["id"] for s in REG["sources"]]; assert len(ids)==64 and len(set(ids))==64
def test_debt_three_sources_no_mix():
    r=route("巴基斯坦债务"); assert r["sources"]==["wb-ids","imf-weo","bis-tc"] and r["calibre_gate"]=="禁混算"
def test_trade_mirror_dual():
    r=route("中美贸易差"); assert r["dual_verify"] and "un-comtrade" in r["sources"]
def test_physical_portwatch():
    assert route("苏伊士流量")["sources"][0]=="imf-portwatch"
def test_grain_dual_source():
    assert route("粮食库存")["sources"]==["usda","fao"]
def test_unknown_no_fabricate():
    assert route("火星天气")["sources"]==[]
if __name__=="__main__":
    for n,f in sorted(globals().items()):
        if n.startswith("test_"): f(); print(n,"ok")
