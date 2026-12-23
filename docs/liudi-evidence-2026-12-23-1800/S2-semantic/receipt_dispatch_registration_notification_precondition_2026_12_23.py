#!/usr/bin/env python3
"""语义派单登记通知前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。派单登记只判13单规格ready1、登记审计只判13登记事件
覆盖、登记留存只判保留时钟、登记查询只判逐查返回、登记导出只判整批出包、
登记导入只判入包对版——13单登记通知面无一处实算：谁能发给谁、渠道、事件
与当前派生状态对版、载荷白名单防防重码与letter_ref与证据外泄、防重限速、
夜里离线挂队、通知≠送达≠已读（同名件0、开关账「语义派单登记通知」命中0）。
本包真调用上游query_gate/slips聚合，状态由查询闸by-state分页派生，不复制
登记/查询判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖不首抓
不弹卡不售卖不收费不删除不真通知不真发送，商用升James price=null。
接口卡五栏：
 输入 登记13单+通知条目SIM（发席/收席/用途/notify_ref/类型/渠道/事件/单/字段/限速）；
 输出 13单通知规格/事件计数/载荷白名单行/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知收席/发席错/自发自收/用途缺/类型渠道事件非法/
        事件陈旧/未知重复单/超限/防重码证据字段/上游登记无效/ref复用/限速/
        ack/送达已读已发送宣称/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真通知0+真发送0+真派发0+已销账0+真数未动+--notify拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_query_precondition_2026_12_23 as _qry
OUT=HERE/"receipt-dispatch-registration-notification-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-notification-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read"]
FIELDS=["slip_no","step","index","expected_receipts","sender","receiver_roles","channel",
 "notify_types","event_types","payload_fields","query_fingerprint","fingerprint"]
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","event","state","fingerprint"]
NOTIFY_TYPES=["detail","summary"]
EVENTS=list(_qry.STATES)
BATCH_MAX=13; RATE_MAX=10
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "sender-registrar-liudi-s2-only-self-send-blocked",
 "commander-detail-summary-james-summary-only-public-unknown-blocked",
 "types-detail-summary","channel-mesh-repo-events-only-chat-external-blocked",
 "event-matches-current-derived-state-stale-blocked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence",
 "purpose-and-notify-ref-required","batch-max13-rate10-proposal",
 "read-only-no-state-change-no-ack-no-delivered-no-read-claim",
 "night-offline-queue-no-send-duplicate-idempotent-ref-reuse-rejected",
 "notify-ne-sent-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None; _STATES_CACHE={}
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _qry.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"sender":OPERATOR,
   "receiver_roles":["commander","james"],"channel":"mesh-repo-events",
   "notify_types":list(NOTIFY_TYPES),"event_types":list(EVENTS),
   "payload_fields":list(PAYLOAD_FIELDS),"query_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base); out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _states(entry):
 # 真调用上游查询闸by-state分页聚合派生逐单状态，不复制登记/查询判定；
 # 同参缓存真调用结果（上游闸单次重、44景多同参），不改变判定
 key=(tuple(entry.get("registered_steps") or []),tuple(entry.get("completed_steps") or []))
 if key in _STATES_CACHE:
  cached,ok=_STATES_CACHE[key]; return dict(cached),ok
 out={}; upstream_ok=True
 for st in EVENTS:
  page=1
  while True:
   r=_qry.query_gate({"query":_qry._q(type="by-state",state=st,page=page),
     "registered_steps":entry.get("registered_steps") or [],
     "completed_steps":entry.get("completed_steps") or []})
   if not r["valid"]: upstream_ok=False; break
   for row in r["rows"]: out[row["step"]]=st
   if page*_qry.PAGE_MAX>=r["total"]: break
   page+=1
 _STATES_CACHE[key]=(dict(out),upstream_ok)
 return out,upstream_ok
def _n(**kw):
 n={"sender":OPERATOR,"receiver":"commander","purpose":"receipt-dispatch-registration-notification",
    "notify_ref":"NTF-1","type":"detail","channel":"mesh-repo-events",
    "event":"ready","steps":["dispatch"]}; n.update(kw); return n
def notification_gate(entry=None):
 e=entry or {}; n=dict(e.get("notification") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_delivered","claimed_read","claimed_sent",
           "claimed_notified"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("sender","receiver","purpose","notify_ref","type","channel","event")):
  invalid.append("notification-field-missing")
 if n.get("sender")!=OPERATOR: invalid.append("sender-not-registrar")
 recv=n.get("receiver"); typ=n.get("type")
 if recv==OPERATOR: invalid.append("self-send-blocked")
 elif recv not in ("commander","james"): invalid.append("receiver-not-allowed")
 if typ not in NOTIFY_TYPES: invalid.append("type-invalid")
 if recv=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("channel")!="mesh-repo-events": invalid.append("channel-invalid:"+str(n.get("channel")))
 if n.get("event") not in EVENTS: invalid.append("event-invalid:"+str(n.get("event")))
 spec={s["step"]:s for s in slips()}; steps=list(n.get("steps") or [])
 if typ=="detail":
  if not steps: invalid.append("steps-missing")
  if len(steps)>BATCH_MAX: invalid.append("batch-exceeded")
  if len(set(steps))!=len(steps): invalid.append("step-duplicate")
  for st in steps:
   if st not in spec: invalid.append("unknown-step:"+str(st))
 if typ=="summary" and steps: invalid.append("summary-with-steps")
 rate=n.get("rate",1)
 if not isinstance(rate,int) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in n.get("fields") or []:
  if f not in PAYLOAD_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 states,upstream_ok=_states(e)
 if not upstream_ok or len(states)!=13: invalid.append("upstream-registration-invalid")
 if typ=="detail" and n.get("event") in EVENTS and upstream_ok:
  for st in steps:
   if st in spec and states.get(st)!=n.get("event"):
    invalid.append("event-stale:"+st+":"+str(states.get(st)))
 seen={p.get("notify_ref"):p for p in e.get("prior_notifications") or []}; dup=0
 if n.get("notify_ref") in seen:
  if seen[n["notify_ref"]]==n: dup=1
  else: invalid.append("notify-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 rows=[]
 if not invalid and not queued and typ=="detail":
  rows=[{"slip_no":spec[st]["slip_no"],"step":st,"index":spec[st]["index"],
    "expected_receipts":spec[st]["expected_receipts"],"event":n["event"],
    "state":states[st],"fingerprint":spec[st]["fingerprint"]} for st in steps]
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_notifications":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "rows":rows,"event_count":len(rows),
  "ack":False,"state_changed":False,"sent":False,"delivered":False,"read":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]; waiting=allsteps[1:]
 s["ready_frontier"]=notification_gate({"notification":_n(),"registered_steps":allsteps})
 s["waiting_deps"]=notification_gate({"notification":_n(event="registered-waiting-deps",steps=waiting),"registered_steps":allsteps})
 s["completed_all"]=notification_gate({"notification":_n(event="completed",steps=allsteps),"registered_steps":allsteps,"completed_steps":allsteps})
 s["unregistered_all"]=notification_gate({"notification":_n(event="unregistered",steps=allsteps)})
 s["commander_summary"]=notification_gate({"notification":_n(type="summary",steps=[]),"registered_steps":allsteps})
 s["james_summary"]=notification_gate({"notification":_n(receiver="james",type="summary",steps=[]),"registered_steps":allsteps})
 s["fields_subset"]=notification_gate({"notification":_n(fields=["slip_no","event"]),"registered_steps":allsteps})
 s["rate_boundary"]=notification_gate({"notification":_n(rate=10),"registered_steps":allsteps})
 n=_n(); s["duplicate_idempotent"]=notification_gate({"notification":n,"registered_steps":allsteps,"prior_notifications":[dict(n)]})
 s["night_queued"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"night":True})
 s["offline_queued"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"offline":True})
 s["james_detail"]=notification_gate({"notification":_n(receiver="james"),"registered_steps":allsteps})
 s["public_blocked"]=notification_gate({"notification":_n(receiver="public"),"registered_steps":allsteps})
 s["unknown_receiver"]=notification_gate({"notification":_n(receiver="nobody"),"registered_steps":allsteps})
 s["sender_wrong"]=notification_gate({"notification":_n(sender="commander"),"registered_steps":allsteps})
 s["self_send"]=notification_gate({"notification":_n(receiver=OPERATOR),"registered_steps":allsteps})
 s["purpose_missing"]=notification_gate({"notification":_n(purpose=""),"registered_steps":allsteps})
 s["type_invalid"]=notification_gate({"notification":_n(type="everything"),"registered_steps":allsteps})
 s["chat_channel"]=notification_gate({"notification":_n(channel="chat"),"registered_steps":allsteps})
 s["external_channel"]=notification_gate({"notification":_n(channel="external-webhook"),"registered_steps":allsteps})
 s["event_invalid"]=notification_gate({"notification":_n(event="bogus"),"registered_steps":allsteps})
 s["event_missing"]=notification_gate({"notification":_n(event=""),"registered_steps":allsteps})
 s["event_stale_ready"]=notification_gate({"notification":_n(steps=["delivery"]),"registered_steps":allsteps})
 s["event_stale_completed"]=notification_gate({"notification":_n(event="completed"),"registered_steps":allsteps})
 s["steps_missing"]=notification_gate({"notification":_n(steps=[]),"registered_steps":allsteps})
 s["batch_exceeded"]=notification_gate({"notification":_n(event="unregistered",steps=allsteps+["dispatch"]),"registered_steps":[]})
 s["unknown_step"]=notification_gate({"notification":_n(steps=["bogus"]),"registered_steps":allsteps})
 s["duplicate_step"]=notification_gate({"notification":_n(steps=["dispatch","dispatch"]),"registered_steps":allsteps})
 s["summary_with_steps"]=notification_gate({"notification":_n(type="summary"),"registered_steps":allsteps})
 s["anti_dup_field"]=notification_gate({"notification":_n(fields=["anti_dup_code"]),"registered_steps":allsteps})
 s["evidence_field"]=notification_gate({"notification":_n(fields=["evidence"]),"registered_steps":allsteps})
 s["letter_ref_field"]=notification_gate({"notification":_n(fields=["letter_ref"]),"registered_steps":allsteps})
 s["rate_11"]=notification_gate({"notification":_n(rate=11),"registered_steps":allsteps})
 s["ref_reused"]=notification_gate({"notification":_n(event="registered-waiting-deps",steps=waiting),"registered_steps":allsteps,"prior_notifications":[n]})
 s["upstream_invalid"]=notification_gate({"notification":_n(),"registered_steps":["bogus"]})
 s["ack_claim"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"claimed_ack":True})
 s["delivered_claim"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"claimed_delivered":True})
 s["read_claim"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"claimed_read":True})
 s["sent_claim"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"claimed_sent":True})
 s["overwrite_claim"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"claimed_overwrite":True})
 s["delete_claim"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"claimed_deleted":True})
 s["credential_key"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"credential":"x"})
 s["price_field"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"price":1})
 s["closed_claim"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"claimed_closed":True})
 s["commercial_claim"]=notification_gate({"notification":_n(),"registered_steps":allsteps,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 up=json.loads((HERE/"receipt-dispatch-registration-query-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"notify_types":len(NOTIFY_TYPES),"events":len(EVENTS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "query_fingerprints_unique":len({x["query_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,
  "upstream_match":up["totals"]["slips"]==13 and up["totals"]["expected_receipts"]==3793
    and up["totals"]["true_registered"]==0 and up["totals"]["true_queried"]==0,
  "true_registered":0,"true_notified":0,"true_sent":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "notify_types":NOTIFY_TYPES,"events":EVENTS,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"通知齐≠已发送≠已送达≠已读≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单12字段通知/查询指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，发席只认liudi-s2自发自收挡、指挥官明细+汇总/James只汇总，渠道只认mesh-repo-events，事件与当前派生状态对版陈旧挡，载荷白名单7字段不带防重码与证据，单次13限速10提案，只读不改状态不产生ack，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-notification-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=12 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["query_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_notified"] or t["true_sent"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if [r["step"] for r in sc["ready_frontier"]["rows"]]!=["dispatch"] or sc["ready_frontier"]["event_count"]!=1: b.append("ready-frontier")
 if sc["ready_frontier"]["sent"] or sc["ready_frontier"]["closed"]!=0 or sc["ready_frontier"]["next_batch_unlocked"]!=0: b.append("ready-not-sent")
 if len(sc["waiting_deps"]["rows"])!=12: b.append("waiting")
 if len(sc["completed_all"]["rows"])!=13 or sc["completed_all"]["closed"]!=0: b.append("completed")
 if len(sc["unregistered_all"]["rows"])!=13: b.append("unregistered")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in sc["completed_all"]["rows"]): b.append("row-whitelist")
 if not sc["james_summary"]["valid"] or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_notifications"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["sent"] or x["delivered"] or x["read"] for x in d["scenes"]): b.append("no-ack-sent")
 for k in ("james_detail","public_blocked","unknown_receiver","sender_wrong","self_send",
           "purpose_missing","type_invalid","chat_channel","external_channel","event_invalid",
           "event_missing","event_stale_ready","event_stale_completed","steps_missing",
           "batch_exceeded","unknown_step","duplicate_step","summary_with_steps",
           "anti_dup_field","evidence_field","letter_ref_field","rate_11","ref_reused",
           "upstream_invalid","ack_claim","delivered_claim","read_claim","sent_claim",
           "overwrite_claim","delete_claim","credential_key","price_field","closed_claim",
           "commercial_claim"):
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真通知不真发送不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记通知前置包（未发送）\n\n13单逐单12字段通知/查询指纹各13唯一，预期回执3793封提案，载荷白名单7字段，单次13限速10，真登记0真通知0真发送0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
