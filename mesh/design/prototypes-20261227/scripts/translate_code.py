#!/usr/bin/env python3
"""全球语言翻译网关原型:原词译词并行,原文证据带语言标签,权重按使用人数配置。"""
REGISTERED={"en":1500,"zh":1100,"es":560,"de":130,"fr":310,"ja":125,"ko":82,"pt":260,"ru":255,"ar":380,"hi":600,"it":65,"nl":30,"pl":45}
MEASURED={"en","zh","es","de","fr","ja","ko"}
def expand_query(q,src,targets=None,enabled=True):
    if not enabled: return {"ok":False,"reason":"switch_off","queries":[]}
    if src not in REGISTERED: return {"ok":False,"reason":"unknown_language","queries":[]}
    targets=targets or [l for l in REGISTERED if l!=src]
    out=[{"text":q,"lang":src,"kind":"original","weight":REGISTERED[src]}]
    for t in targets:
        if t in REGISTERED and t!=src:
            out.append({"text":f"[{src}->{t}] {q}","lang":t,"kind":"translated","weight":REGISTERED[t],"measured":t in MEASURED})
    out.sort(key=lambda x:-x["weight"])
    return {"ok":True,"queries":out,"full_coverage":False,"registered":len(REGISTERED),"measured":len(MEASURED)}
def evidence(text,lang):
    if lang not in REGISTERED: return {"ok":False,"reason":"unknown_language"}
    return {"ok":True,"text":text,"lang":lang,"label":f"[{lang}]","original_preserved":True}
def selftest():
    t=[]
    r=expand_query("会员系统","zh",["en","ja"]); t.append(r["ok"] and len(r["queries"])==3)
    t.append(any(q["kind"]=="original" and q["lang"]=="zh" for q in r["queries"]))
    t.append(r["queries"][0]["weight"]>=r["queries"][-1]["weight"])
    t.append(expand_query("x","xx")["ok"] is False)
    t.append(expand_query("x","en",enabled=False)["reason"]=="switch_off")
    t.append(evidence("hello","en")["label"]=="[en]")
    t.append(evidence("x","xx")["ok"] is False)
    t.append(r["full_coverage"] is False and r["registered"]==14 and r["measured"]==7)
    t.append(all(q.get("measured",True) for q in expand_query("x","zh",["en"])["queries"]))
    print(f"selftest {sum(t)}/{len(t)}"); return 0 if all(t) else 1
if __name__=="__main__":
    import sys; sys.exit(selftest() if "--selftest" in sys.argv else 0)
