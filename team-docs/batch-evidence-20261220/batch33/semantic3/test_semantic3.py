import sys, pathlib
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from semantic3 import DualRouteJudge, Semantic3Error
def obs(route,value,card,hard=False):
    return {"entity":"港口A","metric":"吞吐万吨","route":route,"value":value,
            "source":route+"-feed","card_id":card,"hard":hard}
def expect_err(fn):
    try: fn()
    except Semantic3Error: return
    raise AssertionError("should raise")
def main():
    j=DualRouteJudge(); now=1_800_000_000
    r=j.judge([obs("official",100,"c1"),obs("community",108,"c2")],now=now)
    assert r["verdict"]=="过" and r["cards"]==["c1","c2"]  #1 交集一致
    r=j.judge([obs("official",100,"c3"),obs("user",150,"c4")],now=now)
    assert r["verdict"]=="不过"  #2 背离
    r=j.judge([obs("official",100,"c5")],now=now)
    assert r["verdict"]=="待补" and any("官方" in x for x in r["reasons"])  #3 单官方不背书
    r=j.judge([obs("official",100,"c6"),obs("hard",140,"c7",True)],now=now)
    assert r["verdict"]=="不过" and any("c6" in x for x in r["reasons"])  #4 硬量为准标嫌疑
    r=j.judge([obs("official",100,"c8"),obs("community",105,"c9")],
              expected_routes=("official","community","hard"),now=now)
    assert r["verdict"]=="待补" and r["missing_routes"]==["hard"]  #5 缺信号降待补
    expect_err(lambda:j.judge([],now=now))  #6 空拒
    bad=obs("official",100,"c10"); bad["source"]=""
    expect_err(lambda:j.judge([bad],now=now))  #7 无标签数字拒
    bad2=obs("official",100,"c11"); bad2["source"]="sk-"+"a"*20
    expect_err(lambda:j.judge([bad2],now=now))  #8 密钥形态拒
    other=obs("user",1,"c12"); other["entity"]="港口B"
    expect_err(lambda:j.judge([obs("official",1,"c13"),other],now=now))  #9 混实体拒
    due=j.due_rechecks(now=now+8*86400)
    assert len(due)==5 and all(d["effective_verdict"]=="待补" for d in due)  #10 到期降待补
    s=j.stats(); assert s["total"]==5 and s["audit"]==5
    print("10/10 过", s)
if __name__=="__main__": main()
