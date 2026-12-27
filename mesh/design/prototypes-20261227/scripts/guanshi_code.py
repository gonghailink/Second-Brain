#!/usr/bin/env python3
"""观势问答引擎原型:信号带来源标签,缺维待补不垫数,落判定过/不过/待补。
本地准备,未部署,真数未翻,sellable=0。"""
import sys
DIMS=["who","when","why","source","baseline","cross","signal","gap"]
def ask(question,signals):
    if not question: return {"ok":False,"reason":"empty_question"}
    tagged=[s for s in signals if s.get("source") and s.get("value") is not None]
    untagged=len(signals)-len(tagged)
    present={d for s in tagged for d in s.get("dims",[]) if d in DIMS}
    missing=[d for d in DIMS if d not in present]
    if not tagged: verdict="待补"
    elif missing: verdict="待补"
    else: verdict="过"
    return {"ok":True,"question":question,"signals":len(tagged),"untagged_rejected":untagged,
            "missing_dims":missing,"verdict":verdict,"trace":f"tagged={len(tagged)} missing={len(missing)}",
            "sellable":0,"deployed":False}
def selftest():
    full=[{"source":"official","value":1,"dims":DIMS}]
    cases=[
      ask("趋势?",full)["verdict"]=="过",
      ask("趋势?",[])["verdict"]=="待补",
      ask("趋势?",[{"value":1,"dims":DIMS}])["untagged_rejected"]==1,
      ask("",full)["ok"]==False,
      ask("x",[{"source":"a","value":1,"dims":["who"]}])["missing_dims"]==DIMS[1:],
      ask("x",full)["sellable"]==0,
      ask("x",full)["deployed"]==False,
      ask("x",[{"source":"a","value":None,"dims":DIMS}])["signals"]==0,
    ]
    print(f"selftest {sum(cases)}/{len(cases)}"); return all(cases)
if __name__=="__main__":
    sys.exit(0 if ("--selftest" not in sys.argv or selftest()) else 1)
