"""Semantic column skeleton: interface+function+permission, no UI.
Deterministic local scoring; rerank is a single optional gw hop (model-chain cap).
Embedding degraded -> keyword fallback flagged, never silent."""
LEGIT_DOORS={"official_api","mcp","rss","sitemap","open_data","archive","authorized_browser"}
SWITCH={"team":True,"public":False}  # public off until deployed+accepted
def search(query, scope, docs, user_lang="zh", country=None):
    if not query or not query.strip():
        return {"error":"EMPTY_QUERY","results":[]}
    if scope not in SWITCH or not SWITCH[scope]:
        return {"error":"PERMISSION_DENIED","results":[],"scope":scope}
    out=[]; trace=[]
    for d in docs:
        if d.get("door") not in LEGIT_DOORS:
            trace.append({"url":d.get("url"),"rejected":"DOOR_NOT_REGISTERED"}); continue
        if scope=="public" and d.get("scope")!="public":
            trace.append({"url":d.get("url"),"rejected":"PERMISSION_DENIED"}); continue
        text=(d.get("title","")+" "+d.get("body","")).lower()
        score=sum(text.count(t.lower()) for t in query.split())
        if score>0:
            out.append({"title":d["title"],"url":d["url"],"source_door":d["door"],
                        "original_lang":d.get("original_lang"),"user_lang":user_lang,
                        "country":country,"freshness":d.get("freshness"),
                        "score":score,"scope":d.get("scope")})
    out.sort(key=lambda r:-r["score"])
    return {"results":out,"degraded_flag":True,"degraded_reason":"EMBEDDING_DEGRADED_FALLBACK",
            "door_trace":trace,"model_hops":0}
