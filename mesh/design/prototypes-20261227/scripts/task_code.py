#!/usr/bin/env python3
"""五中心·任务中心代码（图纸行：五中心任务中心）。
驾驶舱用户AI五中心之一；开关式会员决定能用什么，档位待裁pending_ruling明标；
任务归用户所有不跨用户，状态机待办→进行→待验收→完成，交付须带证据不自销账；
开关默认关fail-closed。本地代码未入本体未部署 sellable=0 charging=false。"""
import json,sys
CENTERS=["skill","data","creation","task","membership"]
TASK_TIER="pending_ruling"  # 五中心档位待指挥官裁，不写死
STATES=["todo","doing","review","done"]
TRANSITIONS={"todo":{"doing"},"doing":{"review","todo"},"review":{"done","doing"},"done":set()}
class TaskCenter:
    def __init__(self,switch_on=False):
        self.switch_on=switch_on; self.tasks={}
    def create(self,task_id,owner,title):
        if not self.switch_on: return {"ok":False,"reason":"switch_off_fail_closed"}
        if not owner or not title or task_id in self.tasks: return {"ok":False,"reason":"invalid_or_duplicate"}
        self.tasks[task_id]={"owner":owner,"title":title,"state":"todo","evidence":None}
        return {"ok":True,"state":"todo"}
    def move(self,task_id,owner,to,evidence=None):
        t=self.tasks.get(task_id)
        if not self.switch_on or not t or t["owner"]!=owner: return {"ok":False,"reason":"denied"}
        if to not in TRANSITIONS[t["state"]]: return {"ok":False,"reason":"bad_transition"}
        if to=="review" and not evidence: return {"ok":False,"reason":"evidence_required"}
        if to=="done" and not t["evidence"]: return {"ok":False,"reason":"evidence_required"}
        t["state"]=to
        if evidence: t["evidence"]=evidence
        return {"ok":True,"state":to}
    def list_for(self,owner):
        if not self.switch_on: return []
        return [k for k,v in self.tasks.items() if v["owner"]==owner]
def selftest():
    c=[]; tc=TaskCenter(switch_on=True); off=TaskCenter()
    c.append(("five_centers_task_in", "task" in CENTERS and len(CENTERS)==5))
    c.append(("tier_pending_ruling", TASK_TIER=="pending_ruling"))
    c.append(("default_off_failclosed", off.create("t1","u1","x")["ok"]==False))
    c.append(("create_todo", tc.create("t1","u1","写报告")=={"ok":True,"state":"todo"}))
    c.append(("duplicate_rejected", tc.create("t1","u1","x")["ok"]==False))
    c.append(("skip_state_rejected", tc.move("t1","u1","done")["ok"]==False))
    c.append(("doing_ok", tc.move("t1","u1","doing")["ok"]==True))
    c.append(("review_needs_evidence", tc.move("t1","u1","review")["ok"]==False))
    c.append(("review_with_evidence", tc.move("t1","u1","review","artifact.py 8/8")["ok"]==True))
    c.append(("cross_user_denied", tc.move("t1","u2","done")["ok"]==False))
    c.append(("done_after_review", tc.move("t1","u1","done")["ok"]==True))
    c.append(("list_owner_only", tc.list_for("u1")==["t1"] and tc.list_for("u2")==[]))
    ok=sum(v for _,v in c)
    for n,v in c: print(n,"PASS" if v else "FAIL")
    print(f"{ok}/{len(c)} sellable=0 charging=false deployed=False")
    return 0 if ok==len(c) else 1
if __name__=="__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else print(json.dumps({"centers":CENTERS,"task_tier":TASK_TIER},ensure_ascii=False)) or 0)
