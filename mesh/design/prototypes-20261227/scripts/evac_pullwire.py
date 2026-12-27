#!/usr/bin/env python3
"""撤离第3步总线拉线真代码 (2026-12-27). 图纸行:撤离第3步总线拉线转调读判定.
总线只拉线:向会员系统读判定验票,fail-closed;总线不自判、不持开关/档位.
单开关 judge_source{current,membership}永不双判;切判须影子未归因=0+冻结窗
+唯一操作人+掌舵人放行(保留域),本地代码不切生产. 地址零外露:回包不带会员地址.
用法:--selftest | --input req.jsonl (行{user_tier,feature,admin?,grants?,sales_stopped?})
sellable=0 charging=false local_only."""
import argparse, json, sys
sys.path.insert(0, __file__.rsplit("/",1)[0])
from evac_shadow_real import verdict as membership_verdict

class Bus:
    """总线拉线面:只转调会员判定验票."""
    def __init__(self, judge_source="current", membership_fn=membership_verdict):
        assert judge_source in ("current","membership")
        self.judge_source=judge_source; self._fn=membership_fn; self.audit=[]
    def verify_ticket(self, req):
        # 拉线:判定永远来自会员系统,总线不自判;异常/缺失 fail-closed
        try:
            allowed, reason = self._fn(req.get("user_tier"), req.get("feature"),
                req.get("grants",()), req.get("sales_stopped",False), req.get("admin",False))
        except Exception:
            allowed, reason = False, "membership_unreachable_fail_closed"
        out={"allowed":bool(allowed),"reason":reason,"judge":"membership_system",
             "bus_role":"wiring_only","sellable":0,"charging":False}
        self.audit.append({"feature":req.get("feature"),"allowed":out["allowed"],"reason":reason})
        return out
    def cutover(self, unattributed, freeze_window, sole_operator, james_release):
        if self.judge_source!="current": return {"flipped":False,"reason":"already_membership"}
        if unattributed>0: return {"flipped":False,"reason":"diff_unattributed_blocks"}
        if not freeze_window: return {"flipped":False,"reason":"outside_freeze_window"}
        if not sole_operator: return {"flipped":False,"reason":"no_sole_operator"}
        if not james_release: return {"flipped":False,"reason":"james_release_required"}
        self.judge_source="membership"
        return {"flipped":True,"judge_source":"membership","old_face":"read_only_frozen","dual_judge":False}
    def rollback(self, post_cutover_writes=0, backflow_reconciled=False):
        if self.judge_source!="membership": return {"rolled_back":False,"reason":"not_cut_over"}
        if post_cutover_writes>0 and not backflow_reconciled:
            return {"rolled_back":False,"reason":"backflow_reconciliation_first"}
        self.judge_source="current"; return {"rolled_back":True,"judge_source":"current"}

def selftest():
    b=Bus(); checks=[]
    checks.append(b.verify_ticket({"user_tier":"free","feature":"single_chat"})["allowed"])
    checks.append(not b.verify_ticket({"user_tier":"free","feature":"data_api"})["allowed"])
    checks.append(not b.verify_ticket({"user_tier":"advanced","feature":"call","admin":True})["allowed"])  # reserved全关含admin
    checks.append(not b.verify_ticket({"user_tier":"free","feature":"nope"})["allowed"])  # 未知fail-closed
    bad=Bus(membership_fn=lambda *a: (_ for _ in ()).throw(RuntimeError()))
    checks.append(not bad.verify_ticket({"user_tier":"free","feature":"single_chat"})["allowed"])  # 断线fail-closed
    out=b.verify_ticket({"user_tier":"entry","feature":"byo_key_ai"})
    checks.append("membership" not in json.dumps({k:v for k,v in out.items() if k!="judge"}).replace("membership_system",""))
    checks.append(b.cutover(1,True,True,True)["flipped"]==False)   # 未归因挡
    checks.append(b.cutover(0,True,True,False)["reason"]=="james_release_required")  # 保留域
    checks.append(b.cutover(0,True,True,True)["flipped"] and b.judge_source=="membership")
    checks.append(b.rollback(post_cutover_writes=3)["rolled_back"]==False)  # 回流先对账
    checks.append(b.rollback(3,True)["rolled_back"] and b.judge_source=="current")
    checks.append(len(b.audit)>=4 and all("address" not in a for a in b.audit))
    print(f"selftest {sum(checks)}/{len(checks)} judge_source={b.judge_source} audit={len(b.audit)}")
    return 0 if all(checks) else 1

if __name__=="__main__":
    ap=argparse.ArgumentParser(); ap.add_argument("--selftest",action="store_true"); ap.add_argument("--input")
    a=ap.parse_args()
    if a.selftest: sys.exit(selftest())
    bus=Bus()
    for line in open(a.input) if a.input else []:
        if line.strip(): print(json.dumps(bus.verify_ticket(json.loads(line)),ensure_ascii=False))
