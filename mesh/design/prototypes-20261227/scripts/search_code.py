#!/usr/bin/env python3
"""聚合搜索代码:国际搜索 only,国内引擎剔除,多源聚合去重,来源标签,开关默认关 fail-closed,sellable=0.
图纸行:国际搜索(James 2026-12-13 取消国内搜索引擎及国内相关,nexus-search 只用国际引擎与国际站点)."""
DOMESTIC={"baidu","sogou","360search","sm_cn","toutiao_search"}
INTERNATIONAL={"google","bing","duckduckgo","brave","yandex","ecosia","startpage"}
def allowed_engines(config):
    if not config.get("search_enabled"): return []
    req=config.get("engines",sorted(INTERNATIONAL))
    return [e for e in req if e in INTERNATIONAL and e not in DOMESTIC]
def aggregate(results,config):
    """results: [{engine,url,title,lang}] -> 去重(同url留首个)+来源标签+国内剔除."""
    if not config.get("search_enabled"):
        return {"ok":False,"reason":"switch_off","items":[],"sellable":0}
    seen=set(); items=[]; dropped=0
    for r in results:
        if r.get("engine") in DOMESTIC or r.get("engine") not in INTERNATIONAL:
            dropped+=1; continue
        url=(r.get("url") or "").strip().lower().rstrip("/")
        if not url or url in seen: dropped+=1; continue
        seen.add(url)
        items.append({"url":r["url"],"title":r.get("title",""),
                      "source":r["engine"],"lang":r.get("lang","en"),
                      "evidence_tag":f"search:{r['engine']}"})
    return {"ok":True,"items":items,"dropped":dropped,"sellable":0,"charging":False}
def query_plan(query,config):
    if not config.get("search_enabled"): return {"ok":False,"reason":"switch_off","plan":[]}
    if not (query or "").strip(): return {"ok":False,"reason":"empty_query","plan":[]}
    return {"ok":True,"plan":[{"engine":e,"query":query} for e in allowed_engines(config)]}
def selftest():
    c={"search_enabled":True,"engines":["google","bing","baidu","duckduckgo"]}
    off={"search_enabled":False}
    rs=[{"engine":"google","url":"https://example.com/a","title":"A","lang":"en"},
        {"engine":"bing","url":"https://example.com/a/","title":"A dup"},
        {"engine":"baidu","url":"https://example.cn/b","title":"domestic"},
        {"engine":"duckduckgo","url":"https://example.org/c","title":"C","lang":"de"}]
    a=aggregate(rs,c)
    t=[allowed_engines(c)==["google","bing","duckduckgo"],
       "baidu" not in allowed_engines(c),
       a["ok"] and len(a["items"])==2,
       a["dropped"]==2,
       all(i["evidence_tag"].startswith("search:") for i in a["items"]),
       a["items"][1]["lang"]=="de",
       not aggregate(rs,off)["ok"],
       query_plan("nexus",c)["ok"] and len(query_plan("nexus",c)["plan"])==3,
       not query_plan("",c)["ok"],
       not query_plan("nexus",off)["ok"],
       a["sellable"]==0 and a["charging"] is False,
       aggregate([],c)["items"]==[]]
    print(f"selftest {sum(t)}/{len(t)}")
    return all(t)
if __name__=="__main__":
    import sys; sys.exit(0 if selftest() else 1)
