#!/usr/bin/env python3
"""驾驶舱两群代码（图纸行：驾驶舱两群）。
日常群(office,掌舵人主持看全局)+开发群(dev,专走开发通讯)分开；
默认只看、有情况才报、@成员才回话、成员列表；内部专有不外露；
会议模式绑office、开发模式绑dev；ERP仅内部群可见；开关默认关fail-closed。
本地代码未入本体未部署 sellable=0。"""
import json,sys
GROUPS={
 "office":{"name":"日常群","host":"掌舵人","purpose":"看全局","internal_only":True,"public_visible":False,
   "members":["掌舵人","指挥官","六弟","军师引擎"],"rules":"默认只看，有情况才报，@成员才回话"},
 "dev":{"name":"开发群","host":"指挥官","purpose":"开发通讯","internal_only":True,"public_visible":False,
   "members":["指挥官","六弟","军师引擎"],"rules":"默认只看，有情况才报，@成员才回话"},
}
MODE_GROUP={"meeting":"office","development":"dev"}
def group_for_mode(mode): return MODE_GROUP.get(mode)
def should_reply(group_id,member,text,switch_on=False):
    if not switch_on: return False  # fail-closed 默认关
    g=GROUPS.get(group_id)
    if not g or member not in g["members"]: return False
    return f"@{member}" in (text or "")
def should_report(group_id,has_incident,switch_on=False):
    return bool(switch_on and group_id in GROUPS and has_incident)
def erp_visible(group_id,switch_on=False):
    return bool(switch_on and group_id in GROUPS and GROUPS[group_id]["internal_only"])
def public_surface(): return []  # 内部群零外露
def member_list(group_id): return list(GROUPS.get(group_id,{}).get("members",[]))
def selftest():
    c=[]
    c.append(("two_groups_separate",set(GROUPS)=={"office","dev"}))
    c.append(("office_host_steersman",GROUPS["office"]["host"]=="掌舵人"))
    c.append(("dev_purpose",GROUPS["dev"]["purpose"]=="开发通讯"))
    c.append(("internal_only",all(g["internal_only"] and not g["public_visible"] for g in GROUPS.values())))
    c.append(("public_zero",public_surface()==[]))
    c.append(("mode_binding",group_for_mode("meeting")=="office" and group_for_mode("development")=="dev"))
    c.append(("default_off_failclosed",should_reply("dev","六弟","@六弟 在吗")==False))
    c.append(("at_reply_when_on",should_reply("dev","六弟","@六弟 在吗",True)==True))
    c.append(("no_at_silent",should_reply("dev","六弟","大家好",True)==False))
    c.append(("nonmember_silent",should_reply("dev","外人","@外人 hi",True)==False))
    c.append(("report_only_incident",should_report("office",True,True) and not should_report("office",False,True)))
    c.append(("erp_internal",erp_visible("office",True) and not erp_visible("office")))
    c.append(("member_list", "掌舵人" in member_list("office") and "掌舵人" not in member_list("dev")))
    ok=sum(v for _,v in c)
    for n,v in c: print(n,"PASS" if v else "FAIL")
    print(f"{ok}/{len(c)} sellable=0 deployed=False")
    return 0 if ok==len(c) else 1
if __name__=="__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else print(json.dumps(GROUPS,ensure_ascii=False)) or 0)
