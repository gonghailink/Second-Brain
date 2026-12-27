#!/usr/bin/env python3
"""AB2H群聊代码（图纸行：AB2H多AI/真人账号群聊增强粘性）。
用户群与内部两群分开；matrix_social reservedOff锁显不冒充已开；
开关默认关fail-closed；外部桥只作入口不露内部；群数上限读会员配置不写死。
本地代码未入本体未部署 sellable=0 charging=false。"""
import json,sys
CONFIG={"group_limit_by_tier":{"free":0,"entry":0,"medium":1,"advanced":10},"matrix_social":"OFF_RESERVED"}
class AB2H:
    def __init__(self,config=None):
        self.cfg=config or CONFIG;self.groups={}
    def create(self,gid,owner,tier,members,switch_on=False):
        if not switch_on: return {"ok":False,"reason":"switch_off"}
        limit=self.cfg["group_limit_by_tier"].get(tier,0)
        owned=sum(1 for g in self.groups.values() if g["owner"]==owner)
        if owned>=limit: return {"ok":False,"reason":"tier_group_limit"}
        if gid in self.groups: return {"ok":False,"reason":"exists"}
        ms=[]
        for m in members:
            if m.get("kind") not in ("human","ai"): return {"ok":False,"reason":"bad_member_kind"}
            ms.append({"id":m["id"],"kind":m["kind"]})
        self.groups[gid]={"owner":owner,"tier":tier,"members":ms,"internal_exposed":False}
        return {"ok":True,"gid":gid}
    def should_reply(self,gid,member,text,switch_on=False):
        if not switch_on: return False
        g=self.groups.get(gid)
        if not g or member not in [m["id"] for m in g["members"]]: return False
        return f"@{member}" in (text or "")
    def matrix_social_open(self): return False  # OFF_RESERVED含管理员全关
    def external_bridge(self,channel):
        return {"channel":channel,"entry_only":True,"internal_exposed":False}
def selftest():
    a=AB2H();c=[]
    c.append(("default_off",a.create("g1","u1","advanced",[{"id":"u1","kind":"human"}])["ok"]==False))
    c.append(("create_mixed",a.create("g1","u1","advanced",[{"id":"u1","kind":"human"},{"id":"ai1","kind":"ai"}],True)["ok"]))
    c.append(("bad_kind_reject",a.create("g2","u1","advanced",[{"id":"x","kind":"bot"}],True)["ok"]==False))
    c.append(("free_no_group",a.create("g3","u2","free",[{"id":"u2","kind":"human"}],True)["ok"]==False))
    c.append(("at_reply",a.should_reply("g1","ai1","@ai1 hi",True)==True))
    c.append(("no_at_silent",a.should_reply("g1","ai1","hi",True)==False))
    c.append(("off_silent",a.should_reply("g1","ai1","@ai1 hi")==False))
    c.append(("matrix_locked",a.matrix_social_open()==False))
    c.append(("bridge_entry_only",a.external_bridge("wechat")["internal_exposed"]==False))
    b=AB2H({"group_limit_by_tier":{"advanced":1},"matrix_social":"OFF_RESERVED"})
    b.create("a","u","advanced",[{"id":"u","kind":"human"}],True)
    c.append(("config_limit",b.create("b","u","advanced",[{"id":"u","kind":"human"}],True)["ok"]==False))
    ok=sum(v for _,v in c)
    for n,v in c: print(n,"PASS" if v else "FAIL")
    print(f"{ok}/{len(c)} sellable=0 deployed=False")
    return 0 if ok==len(c) else 1
if __name__=="__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else print(json.dumps(CONFIG,ensure_ascii=False)) or 0)
