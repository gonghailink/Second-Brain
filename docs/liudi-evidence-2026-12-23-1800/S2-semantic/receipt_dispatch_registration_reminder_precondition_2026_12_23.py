#!/usr/bin/env python3
"""语义派单登记催办前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。派单登记通知只判一次性推送、登记订阅只判常驻订事件
——13单登记停滞催办面无一处实算：谁能催谁、停滞几天才可催、哪些状态可催
（未登记/已完成催了算什么）、升级级别与前置催办、两次催办冷却、每单催办
上限、暂缓期内催办、载荷白名单、限速、夜里离线挂队、催办≠已发送≠已确认
（同名件0、开关账「语义派单登记催办」命中0）。本包真调用上游订阅件slips与
通知件状态派生聚合，不复制订阅/通知/查询/登记判定、不改上游本体；只读本地
不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费不删除不真催办
不真发送，商用升James price=null。
接口卡五栏：
 输入 登记13单+催办条目SIM（催办席/被催席/用途/reminder_ref/类型/渠道/单集/
        字段/停滞天数/阈值/级别/既往催办次数/距上次天数/冷却/暂缓/限速）；
 输出 13单催办规格/可催命中行/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知被催席/自催/催办席错/用途缺/类型渠道非法/单集未知
        重复超限/汇总带单/阈值非法/未停滞/级别非法升级无前置/超每单上限/冷却
        未满或缺失/暂缓中/未登记已完成不可催/防重码证据字段/上游登记无效/
        ref复用/限速/ack/已催办已发送已送达宣称/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真催办0+真发送0+真派发0+已销账0+真数未动+--remind拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_subscription_precondition_2026_12_23 as _sub
_ntf=_sub._ntf
OUT=HERE/"receipt-dispatch-registration-reminder-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-reminder-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged"]
FIELDS=["slip_no","step","index","expected_receipts","issuer","target_roles","channel",
 "reminder_types","remindable_states","payload_fields","threshold_max_days",
 "subscription_fingerprint","fingerprint"]
# 13字段逐单（fields计数以FIELDS为准）
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","state","stall_days","fingerprint"]
REM_TYPES=["detail","summary"]
REMINDABLE=["ready","registered-waiting-deps"]
EVENTS=list(_ntf.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10; THRESHOLD_MAX=30; MAX_REMINDERS=5; COOLDOWN_MAX=7; LEVEL_MAX=3
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "issuer-registrar-liudi-s2-only-commander-detail-james-peer-summary-self-public-unknown-blocked",
 "types-detail-summary-channel-mesh-repo-events-only-chat-external-blocked",
 "stall-threshold-1-to-30-days-not-stalled-yet-blocked",
 "remindable-states-ready-waiting-only-unregistered-completed-blocked",
 "escalation-level-1-to-3-level2-needs-prior-level3-needs-two-priors",
 "max-5-reminders-per-slip-cooldown-1-to-7-days-snooze-blocked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence",
 "purpose-and-reminder-ref-required-batch13-rate10-proposal",
 "read-only-no-state-change-no-ack-no-delivered-no-read-claim",
 "night-offline-queue-no-send-duplicate-idempotent-ref-reuse-rejected",
 "remind-ne-sent-ne-acknowledged-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _sub.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"issuer":OPERATOR,
   "target_roles":list(dict.fromkeys(DETAIL_TARGETS+SUMMARY_TARGETS)),
   "channel":"mesh-repo-events","reminder_types":list(REM_TYPES),
   "remindable_states":list(REMINDABLE),"payload_fields":list(PAYLOAD_FIELDS),
   "threshold_max_days":THRESHOLD_MAX,
   "subscription_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base); out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _r(**kw):
 r={"issuer":OPERATOR,"target":"commander",
    "purpose":"receipt-dispatch-registration-reminder","reminder_ref":"REM-1",
    "type":"detail","channel":"mesh-repo-events","steps":["dispatch"],
    "stall_days":7,"threshold_days":3,"level":1,"prior_reminders":0,
    "days_since_last":None,"cooldown_days":2,"snooze_days":0}
 r.update(kw); return r
def reminder_gate(entry=None):
 e=entry or {}; n=dict(e.get("reminder") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_delivered","claimed_read","claimed_sent",
           "claimed_reminded","claimed_acknowledged","claimed_notified"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("issuer","target","purpose","reminder_ref","type","channel")):
  invalid.append("reminder-field-missing")
 if n.get("issuer") not in (None,"",OPERATOR): invalid.append("issuer-not-allowed")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-remind-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in REM_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in REM_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("channel")!="mesh-repo-events": invalid.append("channel-invalid:"+str(n.get("channel")))
 spec={s["step"]:s for s in slips()}; steps=list(n.get("steps") or [])
 if typ=="detail":
  if not steps: invalid.append("steps-missing")
  if len(steps)>BATCH_MAX: invalid.append("batch-exceeded")
  if len(set(steps))!=len(steps): invalid.append("step-duplicate")
  for st in steps:
   if st not in spec: invalid.append("unknown-step:"+str(st))
 if typ=="summary" and steps: invalid.append("summary-with-steps")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 thr=n.get("threshold_days"); stall=n.get("stall_days")
 if not _int(thr) or thr<1 or thr>THRESHOLD_MAX: invalid.append("threshold-invalid")
 if not _int(stall) or stall<0: invalid.append("stall-invalid")
 elif _int(thr) and stall<thr and typ=="detail": invalid.append("not-stalled-yet")
 level=n.get("level"); prior=n.get("prior_reminders",0)
 if not _int(level) or level<1 or level>LEVEL_MAX: invalid.append("level-invalid")
 if not _int(prior) or prior<0: invalid.append("prior-invalid")
 else:
  if _int(level) and level>=2 and prior<1: invalid.append("escalation-without-prior")
  if _int(level) and level>=3 and prior<2: invalid.append("level3-needs-two-priors")
  if prior>=MAX_REMINDERS: invalid.append("max-reminders-exceeded")
 cd=n.get("cooldown_days",2); since=n.get("days_since_last")
 if not _int(cd) or cd<1 or cd>COOLDOWN_MAX: invalid.append("cooldown-invalid")
 if _int(prior) and prior>0:
  if not _int(since) or since<0: invalid.append("days-since-last-missing")
  elif _int(cd) and since<cd: invalid.append("cooldown-not-elapsed")
 snooze=n.get("snooze_days",0)
 if not _int(snooze) or snooze<0: invalid.append("snooze-invalid")
 elif snooze>0 and typ=="detail": invalid.append("snoozed-blocked")
 rate=n.get("rate",1)
 if not _int(rate) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in n.get("fields") or []:
  if f not in PAYLOAD_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 states,upstream_ok=_ntf._states(e)
 if not upstream_ok or len(states)!=13: invalid.append("upstream-registration-invalid")
 elif typ=="detail":
  for st in steps:
   if st in spec and states.get(st) not in REMINDABLE:
    invalid.append("not-remindable:"+st+":"+str(states.get(st)))
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("reminder_ref"):p for p in prior_entries}; dup=0
 if n.get("reminder_ref") in seen:
  if seen[n["reminder_ref"]]==n: dup=1
  else: invalid.append("reminder-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 stalled_count=sum(1 for v in states.values() if v in REMINDABLE) \
  if (_int(stall) and _int(thr) and stall>=thr) else 0
 rows=[]
 if not invalid and not queued and typ=="detail":
  rows=[{"slip_no":spec[st]["slip_no"],"step":st,"index":spec[st]["index"],
    "expected_receipts":spec[st]["expected_receipts"],"state":states[st],
    "stall_days":stall,"fingerprint":spec[st]["fingerprint"]} for st in steps]
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_reminders":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "stalled_count":stalled_count if ok and not queued else 0,
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"reminded":False,"acknowledged":False,
  "sent":False,"delivered":False,"read":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]; waiting=allsteps[1:]
 s["ready_detail"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps})
 s["waiting_detail"]=reminder_gate({"reminder":_r(steps=waiting),"registered_steps":allsteps})
 s["all_registered"]=reminder_gate({"reminder":_r(steps=allsteps),"registered_steps":allsteps})
 s["commander_summary"]=reminder_gate({"reminder":_r(type="summary",steps=[]),"registered_steps":allsteps})
 s["james_summary"]=reminder_gate({"reminder":_r(target="james",type="summary",steps=[]),"registered_steps":allsteps})
 s["peer_summary"]=reminder_gate({"reminder":_r(target="liudi-s1",type="summary",steps=[]),"registered_steps":allsteps})
 s["fields_subset"]=reminder_gate({"reminder":_r(fields=["slip_no","state"]),"registered_steps":allsteps})
 s["threshold_boundary"]=reminder_gate({"reminder":_r(stall_days=3,threshold_days=3),"registered_steps":allsteps})
 s["level2_prior"]=reminder_gate({"reminder":_r(level=2,prior_reminders=1,days_since_last=2),"registered_steps":allsteps})
 s["level3_prior2"]=reminder_gate({"reminder":_r(level=3,prior_reminders=2,days_since_last=5),"registered_steps":allsteps})
 s["cooldown_boundary"]=reminder_gate({"reminder":_r(prior_reminders=1,days_since_last=2,cooldown_days=2),"registered_steps":allsteps})
 s["rate_boundary"]=reminder_gate({"reminder":_r(rate=10),"registered_steps":allsteps})
 n=_r(); s["duplicate_idempotent"]=reminder_gate({"reminder":n,"registered_steps":allsteps,"prior_entries":[dict(n)]})
 s["night_queued"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"night":True})
 s["offline_queued"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"offline":True})
 s["james_detail"]=reminder_gate({"reminder":_r(target="james"),"registered_steps":allsteps})
 s["peer_detail"]=reminder_gate({"reminder":_r(target="liudi-s3"),"registered_steps":allsteps})
 s["public_blocked"]=reminder_gate({"reminder":_r(target="public",type="summary",steps=[]),"registered_steps":allsteps})
 s["unknown_target"]=reminder_gate({"reminder":_r(target="nobody",type="summary",steps=[]),"registered_steps":allsteps})
 s["self_remind"]=reminder_gate({"reminder":_r(target=OPERATOR,type="summary",steps=[]),"registered_steps":allsteps})
 s["issuer_wrong"]=reminder_gate({"reminder":_r(issuer="commander"),"registered_steps":allsteps})
 s["purpose_missing"]=reminder_gate({"reminder":_r(purpose=""),"registered_steps":allsteps})
 s["type_invalid"]=reminder_gate({"reminder":_r(type="everything"),"registered_steps":allsteps})
 s["chat_channel"]=reminder_gate({"reminder":_r(channel="chat"),"registered_steps":allsteps})
 s["external_channel"]=reminder_gate({"reminder":_r(channel="external-webhook"),"registered_steps":allsteps})
 s["steps_missing"]=reminder_gate({"reminder":_r(steps=[]),"registered_steps":allsteps})
 s["batch_exceeded"]=reminder_gate({"reminder":_r(steps=allsteps+["dispatch"]),"registered_steps":allsteps})
 s["unknown_step"]=reminder_gate({"reminder":_r(steps=["bogus"]),"registered_steps":allsteps})
 s["duplicate_step"]=reminder_gate({"reminder":_r(steps=["dispatch","dispatch"]),"registered_steps":allsteps})
 s["summary_with_steps"]=reminder_gate({"reminder":_r(type="summary"),"registered_steps":allsteps})
 s["threshold_zero"]=reminder_gate({"reminder":_r(threshold_days=0),"registered_steps":allsteps})
 s["threshold_31"]=reminder_gate({"reminder":_r(threshold_days=31,stall_days=40),"registered_steps":allsteps})
 s["not_stalled"]=reminder_gate({"reminder":_r(stall_days=2,threshold_days=3),"registered_steps":allsteps})
 s["level_zero"]=reminder_gate({"reminder":_r(level=0),"registered_steps":allsteps})
 s["level_4"]=reminder_gate({"reminder":_r(level=4,prior_reminders=3,days_since_last=9),"registered_steps":allsteps})
 s["escalation_no_prior"]=reminder_gate({"reminder":_r(level=2),"registered_steps":allsteps})
 s["level3_prior1"]=reminder_gate({"reminder":_r(level=3,prior_reminders=1,days_since_last=9),"registered_steps":allsteps})
 s["max_reminders"]=reminder_gate({"reminder":_r(prior_reminders=5,days_since_last=9),"registered_steps":allsteps})
 s["cooldown_not_elapsed"]=reminder_gate({"reminder":_r(prior_reminders=1,days_since_last=1,cooldown_days=2),"registered_steps":allsteps})
 s["cooldown_missing"]=reminder_gate({"reminder":_r(prior_reminders=1),"registered_steps":allsteps})
 s["cooldown_invalid"]=reminder_gate({"reminder":_r(prior_reminders=1,days_since_last=9,cooldown_days=8),"registered_steps":allsteps})
 s["snoozed"]=reminder_gate({"reminder":_r(snooze_days=3),"registered_steps":allsteps})
 s["completed_not_remindable"]=reminder_gate({"reminder":_r(steps=allsteps),"registered_steps":allsteps,"completed_steps":allsteps})
 s["unregistered_not_remindable"]=reminder_gate({"reminder":_r(steps=allsteps)})
 s["anti_dup_field"]=reminder_gate({"reminder":_r(fields=["anti_dup_code"]),"registered_steps":allsteps})
 s["evidence_field"]=reminder_gate({"reminder":_r(fields=["evidence"]),"registered_steps":allsteps})
 s["letter_ref_field"]=reminder_gate({"reminder":_r(fields=["letter_ref"]),"registered_steps":allsteps})
 s["rate_11"]=reminder_gate({"reminder":_r(rate=11),"registered_steps":allsteps})
 s["ref_reused"]=reminder_gate({"reminder":_r(steps=waiting),"registered_steps":allsteps,"prior_entries":[n]})
 s["upstream_invalid"]=reminder_gate({"reminder":_r(),"registered_steps":["bogus"]})
 s["ack_claim"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"claimed_ack":True})
 s["reminded_claim"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"claimed_reminded":True})
 s["sent_claim"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"claimed_sent":True})
 s["delivered_claim"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"claimed_delivered":True})
 s["overwrite_claim"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"claimed_overwrite":True})
 s["delete_claim"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"claimed_deleted":True})
 s["credential_key"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"credential":"x"})
 s["price_field"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"price":1})
 s["closed_claim"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"claimed_closed":True})
 s["commercial_claim"]=reminder_gate({"reminder":_r(),"registered_steps":allsteps,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 up=json.loads((HERE/"receipt-dispatch-registration-subscription-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"reminder_types":len(REM_TYPES),
  "remindable_states":len(REMINDABLE),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "subscription_fingerprints_unique":len({x["subscription_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,"threshold_max_days":THRESHOLD_MAX,
  "max_reminders":MAX_REMINDERS,"cooldown_max_days":COOLDOWN_MAX,"level_max":LEVEL_MAX,
  "upstream_match":up["totals"]["slips"]==13 and up["totals"]["expected_receipts"]==3793
    and up["totals"]["true_registered"]==0 and up["totals"]["true_subscribed"]==0,
  "true_registered":0,"true_reminded":0,"true_sent":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "reminder_types":REM_TYPES,"remindable_states":REMINDABLE,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"催办齐≠已催办≠已发送≠已确认≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段催办/订阅指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，催办席liudi-s2、指挥官明细、James与同席只汇总、自催公开未知挡，停滞阈值1-30天未停滞挡，只催ready/waiting、未登记已完成挡，升级1-3级须前置催办，每单上限5次、冷却1-7天、暂缓中挡，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-reminder-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target","self_remind",
 "issuer_wrong","purpose_missing","type_invalid","chat_channel","external_channel",
 "steps_missing","batch_exceeded","unknown_step","duplicate_step","summary_with_steps",
 "threshold_zero","threshold_31","not_stalled","level_zero","level_4",
 "escalation_no_prior","level3_prior1","max_reminders","cooldown_not_elapsed",
 "cooldown_missing","cooldown_invalid","snoozed","completed_not_remindable",
 "unregistered_not_remindable","anti_dup_field","evidence_field","letter_ref_field",
 "rate_11","ref_reused","upstream_invalid","ack_claim","reminded_claim","sent_claim",
 "delivered_claim","overwrite_claim","delete_claim","credential_key","price_field",
 "closed_claim","commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if (t["batch_max"],t["rate_max"],t["threshold_max_days"],t["max_reminders"],
     t["cooldown_max_days"],t["level_max"])!=(13,10,30,5,7,3): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["subscription_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_reminded"] or t["true_sent"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if [r["step"] for r in sc["ready_detail"]["rows"]]!=["dispatch"] or sc["ready_detail"]["matched_count"]!=1: b.append("ready")
 if sc["ready_detail"]["reminded"] or sc["ready_detail"]["closed"]!=0 or sc["ready_detail"]["next_batch_unlocked"]!=0: b.append("ready-not-reminded")
 if len(sc["waiting_detail"]["rows"])!=12: b.append("waiting")
 if len(sc["all_registered"]["rows"])!=13 or sc["all_registered"]["stalled_count"]!=13: b.append("all")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in sc["all_registered"]["rows"]): b.append("row-whitelist")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "threshold_boundary","level2_prior","level3_prior2","cooldown_boundary","rate_boundary"):
  if not sc[k]["valid"] or sc[k]["reminded"]: b.append(k)
 if sc["james_summary"]["stalled_count"]!=13 or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_reminders"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["reminded"] or x["acknowledged"] or x["sent"] or x["delivered"] or x["read"] for x in d["scenes"]): b.append("no-ack-reminded")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真催办不真发送不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记催办前置包（未发送）\n\n13单逐单13字段催办/订阅指纹各13唯一，预期回执3793封提案，载荷白名单7字段，停滞阈值1-30天、升级1-3级、每单上限5次冷却1-7天，真登记0真催办0真发送0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
