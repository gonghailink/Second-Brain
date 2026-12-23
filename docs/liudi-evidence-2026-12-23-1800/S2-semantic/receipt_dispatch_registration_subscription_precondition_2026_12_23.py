#!/usr/bin/env python3
"""语义派单登记订阅前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。派单登记通知只判一次性推送（发席/收席/事件对版/载荷
白名单）——13单登记常驻订阅面无一处实算：谁能订明细谁只能订汇总、订哪些
事件与单、期限与到期、续订与退订、重叠订阅与每席上限、通配事件、载荷
白名单、限速、夜里离线挂队、订阅≠已订阅≠已送达（同名件0、开关账
「语义派单登记订阅」命中0）。本包真调用上游通知件slips与状态派生聚合，
不复制通知/查询/登记判定、不改上游本体；只读本地不派发不销账不验收不供数
不入湖不首抓不弹卡不售卖不收费不删除不真订阅不真发送，商用升James price=null。
接口卡五栏：
 输入 登记13单+订阅条目SIM（订席/动作/用途/sub_ref/类型/渠道/事件集/单集/
        字段/期限/已存天数/限速/既有订阅）；
 输出 13单订阅规格/预览命中行/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知订席/自订/用途缺/动作类型渠道非法/事件集空重复通配
        非法/单集未知重复超限/汇总带单/期限非法到期/续订退订无既有或已到期/
        重叠订阅/超每席上限/防重码证据字段/上游登记无效/ref复用/限速/
        ack/已订阅已生效已送达已读宣称/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真订阅0+真发送0+真派发0+已销账0+真数未动+--subscribe拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_notification_precondition_2026_12_23 as _ntf
OUT=HERE/"receipt-dispatch-registration-subscription-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-subscription-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active"]
FIELDS=["slip_no","step","index","expected_receipts","subscriber_roles","channel",
 "subscription_types","event_types","payload_fields","ttl_max_days","max_subscriptions",
 "notification_fingerprint","fingerprint"]
# 13字段逐单（fields计数以FIELDS为准）
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","event","state","fingerprint"]
SUB_TYPES=["detail","summary"]; ACTIONS=["subscribe","renew","unsubscribe"]
EVENTS=list(_ntf.EVENTS)
DETAIL_SUBSCRIBERS=["commander"]
SUMMARY_SUBSCRIBERS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10; TTL_MAX=30; MAX_SUBS=5
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "commander-detail-james-and-peer-seats-summary-only-self-public-unknown-blocked",
 "actions-subscribe-renew-unsubscribe-types-detail-summary",
 "channel-mesh-repo-events-only-chat-external-blocked",
 "event-set-nonempty-unique-known-wildcard-blocked",
 "step-filter-known-unique-batch13-summary-no-steps",
 "ttl-1-to-30-days-expired-no-preview-renew-before-expiry-only",
 "renew-unsubscribe-require-existing-active-subscription",
 "overlap-same-subscriber-events-steps-type-blocked-max5-per-subscriber",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence",
 "purpose-and-sub-ref-required-rate10-night-offline-queue-duplicate-idempotent",
 "subscription-ne-subscribed-ne-sent-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _ntf.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],
   "subscriber_roles":list(dict.fromkeys(DETAIL_SUBSCRIBERS+SUMMARY_SUBSCRIBERS)),
   "channel":"mesh-repo-events","subscription_types":list(SUB_TYPES),
   "event_types":list(EVENTS),"payload_fields":list(PAYLOAD_FIELDS),
   "ttl_max_days":TTL_MAX,"max_subscriptions":MAX_SUBS,
   "notification_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base); out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _s(**kw):
 s={"subscriber":"commander","action":"subscribe",
    "purpose":"receipt-dispatch-registration-subscription","sub_ref":"SUB-1",
    "type":"detail","channel":"mesh-repo-events","events":["ready"],
    "steps":["dispatch"],"ttl_days":7,"age_days":0}; s.update(kw); return s
def _existing(**kw):
 x=_s(); x.update(kw); return x
def subscription_gate(entry=None):
 e=entry or {}; n=dict(e.get("subscription") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_delivered","claimed_read","claimed_sent",
           "claimed_subscribed","claimed_active","claimed_notified"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("subscriber","action","purpose","sub_ref","type","channel")):
  invalid.append("subscription-field-missing")
 sub=n.get("subscriber"); typ=n.get("type"); act=n.get("action")
 if sub==OPERATOR: invalid.append("self-subscribe-blocked")
 elif typ=="detail" and sub not in DETAIL_SUBSCRIBERS: invalid.append("detail-subscriber-not-allowed")
 elif typ=="summary" and sub not in SUMMARY_SUBSCRIBERS: invalid.append("summary-subscriber-not-allowed")
 elif typ not in SUB_TYPES and sub not in SUMMARY_SUBSCRIBERS: invalid.append("subscriber-not-allowed")
 if act not in ACTIONS: invalid.append("action-invalid:"+str(act))
 if typ not in SUB_TYPES: invalid.append("type-invalid")
 if sub=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("channel")!="mesh-repo-events": invalid.append("channel-invalid:"+str(n.get("channel")))
 events=list(n.get("events") or [])
 if not events: invalid.append("events-missing")
 if len(set(events))!=len(events): invalid.append("event-duplicate")
 for ev in events:
  if ev=="*": invalid.append("event-wildcard-blocked")
  elif ev not in EVENTS: invalid.append("event-invalid:"+str(ev))
 spec={s["step"]:s for s in slips()}; steps=list(n.get("steps") or [])
 if typ=="detail":
  if not steps: invalid.append("steps-missing")
  if len(steps)>BATCH_MAX: invalid.append("batch-exceeded")
  if len(set(steps))!=len(steps): invalid.append("step-duplicate")
  for st in steps:
   if st not in spec: invalid.append("unknown-step:"+str(st))
 if typ=="summary" and steps: invalid.append("summary-with-steps")
 ttl=n.get("ttl_days"); age=n.get("age_days",0)
 if not isinstance(ttl,int) or isinstance(ttl,bool) or ttl<1 or ttl>TTL_MAX:
  invalid.append("ttl-invalid")
 if not isinstance(age,int) or isinstance(age,bool) or age<0:
  invalid.append("age-invalid")
 expired=isinstance(ttl,int) and isinstance(age,int) and age>=ttl
 if expired and act=="subscribe": invalid.append("subscription-expired")
 rate=n.get("rate",1)
 if not isinstance(rate,int) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in n.get("fields") or []:
  if f not in PAYLOAD_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 states,upstream_ok=_ntf._states(e)
 if not upstream_ok or len(states)!=13: invalid.append("upstream-registration-invalid")
 prior=list(e.get("prior_subscriptions") or [])
 seen={p.get("sub_ref"):p for p in prior}; dup=0
 if n.get("sub_ref") in seen and act=="subscribe":
  if seen[n["sub_ref"]]==n: dup=1
  else: invalid.append("sub-ref-reused-different-params")
 def _active(p):
  return isinstance(p.get("ttl_days"),int) and p.get("age_days",0)<p["ttl_days"]
 active_prior=[p for p in prior if _active(p)]
 if act in ("renew","unsubscribe"):
  target=seen.get(n.get("target_ref") or n.get("sub_ref"))
  if target is None: invalid.append("existing-subscription-missing")
  elif not _active(target): invalid.append("existing-subscription-expired")
  elif target.get("subscriber")!=sub: invalid.append("existing-subscription-other-subscriber")
 if act=="subscribe" and not dup:
  for p in active_prior:
   if (p.get("subscriber")==sub and p.get("type")==typ
       and sorted(p.get("events") or [])==sorted(events)
       and sorted(p.get("steps") or [])==sorted(steps)
       and p.get("sub_ref")!=n.get("sub_ref")):
    invalid.append("duplicate-subscription-overlap"); break
  if sum(1 for p in active_prior if p.get("subscriber")==sub)>=MAX_SUBS:
   invalid.append("max-subscriptions-exceeded")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 rows=[]
 if not invalid and not queued and act=="subscribe" and typ=="detail":
  rows=[{"slip_no":spec[st]["slip_no"],"step":st,"index":spec[st]["index"],
    "expected_receipts":spec[st]["expected_receipts"],"event":states[st],
    "state":states[st],"fingerprint":spec[st]["fingerprint"]}
   for st in steps if states.get(st) in events]
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_subscriptions":dup,
  "expired":bool(expired),"summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"subscribed":False,"subscription_active":False,
  "sent":False,"delivered":False,"read":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]; waiting=allsteps[1:]
 s["ready_detail"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps})
 s["waiting_detail"]=subscription_gate({"subscription":_s(events=["registered-waiting-deps"],steps=waiting),"registered_steps":allsteps})
 s["multi_event"]=subscription_gate({"subscription":_s(events=["ready","registered-waiting-deps"],steps=allsteps),"registered_steps":allsteps})
 s["completed_detail"]=subscription_gate({"subscription":_s(events=["completed"],steps=allsteps),"registered_steps":allsteps,"completed_steps":allsteps})
 s["unregistered_detail"]=subscription_gate({"subscription":_s(events=["unregistered"],steps=allsteps)})
 s["commander_summary"]=subscription_gate({"subscription":_s(type="summary",steps=[]),"registered_steps":allsteps})
 s["james_summary"]=subscription_gate({"subscription":_s(subscriber="james",type="summary",steps=[]),"registered_steps":allsteps})
 s["peer_summary"]=subscription_gate({"subscription":_s(subscriber="liudi-s1",type="summary",steps=[]),"registered_steps":allsteps})
 s["fields_subset"]=subscription_gate({"subscription":_s(fields=["slip_no","event"]),"registered_steps":allsteps})
 s["ttl_boundary"]=subscription_gate({"subscription":_s(ttl_days=30,age_days=29),"registered_steps":allsteps})
 s["rate_boundary"]=subscription_gate({"subscription":_s(rate=10),"registered_steps":allsteps})
 n=_s(); s["duplicate_idempotent"]=subscription_gate({"subscription":n,"registered_steps":allsteps,"prior_subscriptions":[dict(n)]})
 s["renew_active"]=subscription_gate({"subscription":_s(action="renew",sub_ref="SUB-2",target_ref="SUB-1"),"registered_steps":allsteps,"prior_subscriptions":[_existing()]})
 s["unsubscribe_active"]=subscription_gate({"subscription":_s(action="unsubscribe",sub_ref="SUB-2",target_ref="SUB-1"),"registered_steps":allsteps,"prior_subscriptions":[_existing()]})
 s["night_queued"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"night":True})
 s["offline_queued"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"offline":True})
 s["james_detail"]=subscription_gate({"subscription":_s(subscriber="james"),"registered_steps":allsteps})
 s["peer_detail"]=subscription_gate({"subscription":_s(subscriber="liudi-s3"),"registered_steps":allsteps})
 s["public_blocked"]=subscription_gate({"subscription":_s(subscriber="public",type="summary",steps=[]),"registered_steps":allsteps})
 s["unknown_subscriber"]=subscription_gate({"subscription":_s(subscriber="nobody",type="summary",steps=[]),"registered_steps":allsteps})
 s["self_subscribe"]=subscription_gate({"subscription":_s(subscriber=OPERATOR,type="summary",steps=[]),"registered_steps":allsteps})
 s["purpose_missing"]=subscription_gate({"subscription":_s(purpose=""),"registered_steps":allsteps})
 s["action_invalid"]=subscription_gate({"subscription":_s(action="pause"),"registered_steps":allsteps})
 s["type_invalid"]=subscription_gate({"subscription":_s(type="everything"),"registered_steps":allsteps})
 s["chat_channel"]=subscription_gate({"subscription":_s(channel="chat"),"registered_steps":allsteps})
 s["external_channel"]=subscription_gate({"subscription":_s(channel="external-webhook"),"registered_steps":allsteps})
 s["events_missing"]=subscription_gate({"subscription":_s(events=[]),"registered_steps":allsteps})
 s["event_wildcard"]=subscription_gate({"subscription":_s(events=["*"]),"registered_steps":allsteps})
 s["event_invalid"]=subscription_gate({"subscription":_s(events=["bogus"]),"registered_steps":allsteps})
 s["event_duplicate"]=subscription_gate({"subscription":_s(events=["ready","ready"]),"registered_steps":allsteps})
 s["steps_missing"]=subscription_gate({"subscription":_s(steps=[]),"registered_steps":allsteps})
 s["batch_exceeded"]=subscription_gate({"subscription":_s(events=["unregistered"],steps=allsteps+["dispatch"])})
 s["unknown_step"]=subscription_gate({"subscription":_s(steps=["bogus"]),"registered_steps":allsteps})
 s["duplicate_step"]=subscription_gate({"subscription":_s(steps=["dispatch","dispatch"]),"registered_steps":allsteps})
 s["summary_with_steps"]=subscription_gate({"subscription":_s(type="summary"),"registered_steps":allsteps})
 s["ttl_zero"]=subscription_gate({"subscription":_s(ttl_days=0),"registered_steps":allsteps})
 s["ttl_31"]=subscription_gate({"subscription":_s(ttl_days=31),"registered_steps":allsteps})
 s["expired"]=subscription_gate({"subscription":_s(ttl_days=7,age_days=7),"registered_steps":allsteps})
 s["renew_missing"]=subscription_gate({"subscription":_s(action="renew",sub_ref="SUB-2",target_ref="SUB-X"),"registered_steps":allsteps})
 s["renew_expired"]=subscription_gate({"subscription":_s(action="renew",sub_ref="SUB-2",target_ref="SUB-1"),"registered_steps":allsteps,"prior_subscriptions":[_existing(age_days=7)]})
 s["unsubscribe_missing"]=subscription_gate({"subscription":_s(action="unsubscribe",sub_ref="SUB-2",target_ref="SUB-X"),"registered_steps":allsteps})
 s["unsubscribe_other"]=subscription_gate({"subscription":_s(action="unsubscribe",sub_ref="SUB-2",target_ref="SUB-1"),"registered_steps":allsteps,"prior_subscriptions":[_existing(subscriber="james",type="summary",steps=[])]})
 s["overlap"]=subscription_gate({"subscription":_s(sub_ref="SUB-2"),"registered_steps":allsteps,"prior_subscriptions":[_existing()]})
 s["max_subs"]=subscription_gate({"subscription":_s(sub_ref="SUB-9",events=["completed"],steps=["dispatch"]),"registered_steps":allsteps,
   "prior_subscriptions":[_existing(sub_ref=f"SUB-P{i}",events=[EVENTS[i%4]],steps=[allsteps[i]]) for i in range(5)]})
 s["anti_dup_field"]=subscription_gate({"subscription":_s(fields=["anti_dup_code"]),"registered_steps":allsteps})
 s["evidence_field"]=subscription_gate({"subscription":_s(fields=["evidence"]),"registered_steps":allsteps})
 s["letter_ref_field"]=subscription_gate({"subscription":_s(fields=["letter_ref"]),"registered_steps":allsteps})
 s["rate_11"]=subscription_gate({"subscription":_s(rate=11),"registered_steps":allsteps})
 s["ref_reused"]=subscription_gate({"subscription":_s(events=["completed"],steps=allsteps),"registered_steps":allsteps,"prior_subscriptions":[n]})
 s["upstream_invalid"]=subscription_gate({"subscription":_s(),"registered_steps":["bogus"]})
 s["ack_claim"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"claimed_ack":True})
 s["subscribed_claim"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"claimed_subscribed":True})
 s["active_claim"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"claimed_active":True})
 s["delivered_claim"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"claimed_delivered":True})
 s["sent_claim"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"claimed_sent":True})
 s["overwrite_claim"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"claimed_overwrite":True})
 s["delete_claim"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"claimed_deleted":True})
 s["credential_key"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"credential":"x"})
 s["price_field"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"price":1})
 s["closed_claim"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"claimed_closed":True})
 s["commercial_claim"]=subscription_gate({"subscription":_s(),"registered_steps":allsteps,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 up=json.loads((HERE/"receipt-dispatch-registration-notification-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"subscription_types":len(SUB_TYPES),
  "actions":len(ACTIONS),"events":len(EVENTS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "notification_fingerprints_unique":len({x["notification_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,"ttl_max_days":TTL_MAX,"max_subscriptions":MAX_SUBS,
  "upstream_match":up["totals"]["slips"]==13 and up["totals"]["expected_receipts"]==3793
    and up["totals"]["true_registered"]==0 and up["totals"]["true_notified"]==0,
  "true_registered":0,"true_subscribed":0,"true_sent":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "subscription_types":SUB_TYPES,"actions":ACTIONS,"events":EVENTS,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"订阅齐≠已订阅≠已生效≠已发送≠已送达≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段订阅/通知指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，指挥官明细、James与同席只汇总、自订公开未知挡，事件集非空唯一通配挡，期限1-30天到期无预览、续订退订须既有未到期订阅，重叠订阅挡、每席上限5提案，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-subscription-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_subscriber","self_subscribe",
 "purpose_missing","action_invalid","type_invalid","chat_channel","external_channel",
 "events_missing","event_wildcard","event_invalid","event_duplicate","steps_missing",
 "batch_exceeded","unknown_step","duplicate_step","summary_with_steps","ttl_zero","ttl_31",
 "expired","renew_missing","renew_expired","unsubscribe_missing","unsubscribe_other",
 "overlap","max_subs","anti_dup_field","evidence_field","letter_ref_field","rate_11",
 "ref_reused","upstream_invalid","ack_claim","subscribed_claim","active_claim",
 "delivered_claim","sent_claim","overwrite_claim","delete_claim","credential_key",
 "price_field","closed_claim","commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if (t["batch_max"],t["rate_max"],t["ttl_max_days"],t["max_subscriptions"])!=(13,10,30,5): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["notification_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_subscribed"] or t["true_sent"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if [r["step"] for r in sc["ready_detail"]["rows"]]!=["dispatch"] or sc["ready_detail"]["matched_count"]!=1: b.append("ready")
 if sc["ready_detail"]["subscribed"] or sc["ready_detail"]["closed"]!=0 or sc["ready_detail"]["next_batch_unlocked"]!=0: b.append("ready-not-subscribed")
 if len(sc["waiting_detail"]["rows"])!=12: b.append("waiting")
 if len(sc["multi_event"]["rows"])!=13: b.append("multi")
 if len(sc["completed_detail"]["rows"])!=13 or sc["completed_detail"]["closed"]!=0: b.append("completed")
 if len(sc["unregistered_detail"]["rows"])!=13: b.append("unregistered")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in sc["completed_detail"]["rows"]): b.append("row-whitelist")
 for k in ("commander_summary","james_summary","peer_summary"):
  if not sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if sc["duplicate_idempotent"]["dup_subscriptions"]!=1: b.append("dup")
 for k in ("renew_active","unsubscribe_active"):
  if not sc[k]["valid"] or sc[k]["rows"] or sc[k]["subscribed"]: b.append(k)
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["subscribed"] or x["subscription_active"] or x["sent"] or x["delivered"] or x["read"] for x in d["scenes"]): b.append("no-ack-subscribed")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真订阅不真发送不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记订阅前置包（未发送）\n\n13单逐单13字段订阅/通知指纹各13唯一，预期回执3793封提案，载荷白名单7字段，期限1-30天每席上限5，真登记0真订阅0真发送0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
