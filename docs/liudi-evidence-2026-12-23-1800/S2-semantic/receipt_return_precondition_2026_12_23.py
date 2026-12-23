#!/usr/bin/env python3
"""语义回执回送前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。回执投递前置只判发送侧、到场只判逐封格式/决定、
确认只判ack层——带条件/驳回/缓办/改批pending封、投递invalid隔离封、超窗封
怎样回送裁席重裁，谁回送/回送至谁/字段指纹/通道/已计入与未确认能不能回送/
回送环上限/重发新信旧封作废/重复幂等/夜里离线挂队，无一处实算（同名件0、
开关账「语义回执回送」命中0）。本包真调用投递delivery_gate()逐封判可回送集
（pending/invalid/expired）与全链计入，不复制上游判定、不改上游本体；只读
本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费，商用升James
price=null。
接口卡五栏：
 输入 379封回送规格+回执/投递/确认条目SIM+回送条目SIM（return_ref/回送席/
      回送至/通道/回送因/回送环/指纹/重发新信声明/夜里离线）；
 输出 逐封回送规格/已回送-挂队-无效分类/逐景判定/真状态；
 字段 specs/return_fields/reasons/gates/totals/scenes/plan/operator；
 错误态 已计入封回送/未确认抢先回送/缺席封回送/裁席自退自收/回送至非裁席/
        聊天转述通道/回送因非法或与决定不符/回送环超限/指纹不钉本体/
        重发新信未声明/return_ref跨封复用/未知封/凭证键/价格字段/宣称；
 验收 verify全绿+真回执0+真回送0+计入0+已销账0+真数未动+--return拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
from dispatch_receipt_full_chain_precondition_2026_12_23 import order_rows
from receipt_arrival_precondition_2026_12_23 import sim_arrivals
from receipt_confirmation_precondition_2026_12_23 import sim_acks,receipt_fp
from receipt_delivery_precondition_2026_12_23 import (
    specs as delivery_specs,sim_deliveries,delivery_gate,full as delivery_full,
    one as delivery_one)
OUT=HERE/"receipt-return-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-return-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; CHANNEL="mesh-repo-events"; MAX_LOOP=2
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched"]
RETURN_FIELDS=["order_id","sheet_index","letter_ref","return_ref","returner",
 "return_to","channel","reason","loop","receipt_fingerprint","resend_new_letter"]
REASONS=["conditional","rejected","deferred","amended","invalid-delivery",
 "expired","attempt-over-max"]
DECISION_REASON={"conditional":"conditional","reject":"rejected",
 "deferred":"deferred","amended":"amended"}
GATES=["return-eleven-fields-complete","returner-eq-registrar-ne-ruler",
 "return-to-eq-ruler","channel-mesh-repo-events-only",
 "returnable-pending-invalid-expired-only","counted-unacked-absent-not-returnable",
 "reason-matches-decision-or-delivery-state","return-loop-cap-2-then-manual-hold",
 "resend-new-letter-old-void","return-ne-reruling-ne-closed"]
def specs():
 return [{**s,"return_fields":len(RETURN_FIELDS),"return_channel":CHANNEL,
          "max_loop":MAX_LOOP} for s in delivery_specs()]
def sim_returns(receipts,reason="rejected"):
 return [{"order_id":r["order_id"],"sheet_index":r["sheet_index"],
  "letter_ref":r["letter_ref"],"return_ref":f"RTN-{r['letter_ref']}",
  "returner":OPERATOR,"return_to":r["ruler"],"channel":CHANNEL,
  "reason":reason,"loop":1,"receipt_fingerprint":receipt_fp(r),
  "resend_new_letter":True} for r in receipts]
def _key(x): return (x.get("order_id"),x.get("sheet_index"),x.get("letter_ref"))
def return_gate(entry=None):
 """回送闸SIM：逐封真调用上游delivery_gate单封子集判可回送集
    （pending/invalid/expired），已计入/未确认/缺席挡；全链计入真调用
    delivery_gate聚合，夜里/离线挂队不回送，closed恒0。"""
 e=entry or {}; rs=list(e.get("receipts") or [])
 dlvs=list(e.get("deliveries") or []); acks=list(e.get("acks") or [])
 rets=list(e.get("returns") or [])
 dispatched=list(e.get("dispatched_orders") or [])
 by_key={_key(r):r for r in rs}
 invalid=[]; returned=0; queued=0; dup=0; seen_ref={}
 for rt in rets:
  if any(rt.get(f) is None or rt.get(f)=="" for f in RETURN_FIELDS):
   invalid.append("return-field-missing"); continue
  key=_key(rt); r=by_key.get(key)
  if r is None:
   invalid.append("return-unknown-receipt"); continue
  if rt["return_ref"] in seen_ref:
   if seen_ref[rt["return_ref"]]==key: dup+=1; continue
   invalid.append("return-ref-reused-across-receipts"); continue
  bad=[]
  if rt["returner"]!=OPERATOR: bad.append("returner-not-registrar")
  if rt["returner"]==r.get("ruler"): bad.append("ruler-self-return")
  if rt["return_to"]!=r.get("ruler"): bad.append("return-to-not-ruler")
  if rt["channel"]!=CHANNEL: bad.append("channel-not-mesh-repo-events")
  if rt["reason"] not in REASONS: bad.append("reason-illegal")
  if not isinstance(rt["loop"],int) or rt["loop"]<1: bad.append("loop-illegal")
  elif rt["loop"]>MAX_LOOP: bad.append("return-loop-over-cap-manual-hold")
  if rt["receipt_fingerprint"]!=receipt_fp(r): bad.append("fingerprint-mismatch")
  if rt["resend_new_letter"] is not True: bad.append("resend-new-letter-undeclared")
  if bad: invalid+=bad; continue
  sub=delivery_gate({"dispatched_orders":dispatched,"receipts":[r],
   "deliveries":[d for d in dlvs if _key(d)==key],
   "acks":[a for a in acks if _key(a)==key]})
  reason=rt["reason"]; want=DECISION_REASON.get(r.get("decision"))
  if r.get("conditional") and r.get("decision")=="approve": want="conditional"
  if sub["counted"]>=1:
   invalid.append("counted-not-returnable"); continue
  if sub["waiting_ack"]>=1:
   invalid.append("unacked-not-returnable"); continue
  if sub["pending"]>=1:
   if reason!=want: invalid.append("reason-decision-mismatch"); continue
  elif sub["expired"]>=1:
   if reason!="expired": invalid.append("reason-decision-mismatch"); continue
  elif sub["invalid"]:
   if reason not in ("invalid-delivery","attempt-over-max"):
    invalid.append("reason-decision-mismatch"); continue
   if reason=="attempt-over-max" and "retry-over-cap-manual-hold" not in sub["invalid"]:
    invalid.append("reason-decision-mismatch"); continue
  else:
   invalid.append("absent-not-returnable"); continue
  seen_ref[rt["return_ref"]]=key
  if e.get("night") or e.get("offline"):
   queued+=1; continue
  returned+=1
 up=delivery_gate({"dispatched_orders":dispatched,"receipts":rs,
  "deliveries":dlvs,"acks":acks,
  **{k:e[k] for k in ("credential","token","price","claimed_closed","claimed_commercial") if k in e}})
 return {"returned":returned,"queued":queued,"dup_returns":dup,
  "counted":up["counted"],"complete_orders":up["complete_orders"],
  "delivered":up["delivered"],"pending":up["pending"],
  "waiting_ack":up["waiting_ack"],"expired":up["expired"],
  "invalid":sorted(set(invalid+up["invalid"] if not rets else invalid)),
  "closed":0,"next_batch_unlocked":0,"executable":False}
def one(rkw=None,dkw=None,rtkw=None,reason="rejected",acks=True,deliveries=True):
 e=delivery_one(rkw=rkw,dkw=dkw)
 r=e["receipts"][0]
 rt=sim_returns([r],reason=reason)[0]; rt.update(rtkw or {})
 e["returns"]=[rt]
 if not acks: e["acks"]=[]
 if not deliveries: e["deliveries"]=[]
 return e
def scenes():
 s={}; s["none"]=return_gate({})
 s["full379_no_return"]=return_gate(delivery_full())
 s["conditional_returned"]=return_gate(one(rkw={"conditional":True},reason="conditional"))
 s["rejected_returned"]=return_gate(one(rkw={"decision":"reject"}))
 s["deferred_returned"]=return_gate(one(rkw={"decision":"deferred"},reason="deferred"))
 s["amended_returned"]=return_gate(one(rkw={"decision":"amended"},reason="amended"))
 s["invalid_delivery_returned"]=return_gate(
   one(dkw={"deliverer":"liudi-s2"},reason="invalid-delivery"))
 s["attempt_over_max_returned"]=return_gate(
   one(dkw={"attempt":4},reason="attempt-over-max"))
 s["expired_returned"]=return_gate(one(rkw={"arrived_day_offset":31},
   dkw={"delivered_day_offset":31},reason="expired"))
 s["counted_not_returnable"]=return_gate(one())
 s["unacked_not_returnable"]=return_gate(one(rkw={"decision":"reject"},acks=False))
 s["absent_not_returnable"]=return_gate(one(rkw={"decision":"reject"},deliveries=False))
 e=one(rkw={"decision":"reject"}); rt=e["returns"][0]
 s["duplicate_return_idempotent"]=return_gate({**e,"returns":[rt,dict(rt)]})
 rs2=[dict(sim_arrivals()[0],decision="reject"),dict(sim_arrivals()[1],decision="reject")]
 rr=sim_returns(rs2); rr[1]=dict(rr[1],return_ref=rr[0]["return_ref"])
 s["return_ref_reused"]=return_gate(
   {"dispatched_orders":[r["order_id"] for r in rs2],"receipts":rs2,
    "deliveries":sim_deliveries(rs2),"acks":sim_acks(rs2),"returns":rr})
 s["chat_channel"]=return_gate(one(rkw={"decision":"reject"},rtkw={"channel":"chat-relay"}))
 s["ruler_self_return"]=return_gate(one(rkw={"decision":"reject"},rtkw={"returner":"commander"}))
 s["return_to_wrong"]=return_gate(one(rkw={"decision":"reject"},rtkw={"return_to":"james"}))
 s["reason_illegal"]=return_gate(one(rkw={"decision":"reject"},reason="lost"))
 s["reason_mismatch"]=return_gate(one(rkw={"decision":"reject"},reason="conditional"))
 s["loop_second"]=return_gate(one(rkw={"decision":"reject"},rtkw={"loop":2}))
 s["loop_over_cap"]=return_gate(one(rkw={"decision":"reject"},rtkw={"loop":3}))
 s["fingerprint_mismatch"]=return_gate(
   one(rkw={"decision":"reject"},rtkw={"receipt_fingerprint":"000000000000"}))
 s["resend_undeclared"]=return_gate(
   one(rkw={"decision":"reject"},rtkw={"resend_new_letter":False}))
 s["return_field_missing"]=return_gate(one(rkw={"decision":"reject"},rtkw={"return_ref":""}))
 s["unknown_receipt"]=return_gate({"dispatched_orders":[],"receipts":[],
   "deliveries":[],"acks":[],"returns":[rt]})
 s["night_queued"]=return_gate({**one(rkw={"decision":"reject"}),"night":True})
 s["offline_queued"]=return_gate({**one(rkw={"decision":"reject"}),"offline":True})
 s["credential_key"]=return_gate({**delivery_full(),"credential":"x"})
 s["price_field"]=return_gate({**delivery_full(),"price":1})
 s["closed_claim"]=return_gate({**delivery_full(),"claimed_closed":True})
 s["commercial_claim"]=return_gate({**delivery_full(),"claimed_commercial":True})
 return s
def build():
 sp=specs(); sc=scenes()
 dv=json.loads((HERE/"receipt-delivery-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"specs":len(sp),"return_fields":len(RETURN_FIELDS),
  "reasons":len(REASONS),"gates":len(GATES),"channel":CHANNEL,"max_loop":MAX_LOOP,
  "ledger377_specs":sum(1 for x in sp if x["in_ledger377"]),
  "outside_ledger_specs":sum(1 for x in sp if not x["in_ledger377"]),
  "upstream_match":dv["totals"]["specs"]==379 and dv["totals"]["true_receipts"]==0
    and dv["totals"]["counted"]==0,
  "true_dispatched":0,"true_receipts":0,"true_returned":0,"counted":0,
  "queued":0,"pending":0,"closed":0,"next_batch_unlocked":0}
 fp=hashlib.sha256(json.dumps([sp,RETURN_FIELDS,REASONS,GATES],sort_keys=True).encode()).hexdigest()[:12]
 d={"specs":sp,"return_fields":RETURN_FIELDS,"reasons":REASONS,"gates":GATES,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"回送≠终裁≠已计入≠已验收≠已销账≠下批解锁；回送席=登记席退回裁席裁席自退不算，通道信即门铃仓内信件聊天转述不算，已计入/未确认/缺席不回送，回送环上限2超限挂人工，重发须新letterRef旧封作废，夜里离线挂队，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-return-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["specs"]!=379 or t["return_fields"]!=11: b.append("shape")
 if t["reasons"]!=7 or t["gates"]!=10 or t["channel"]!=CHANNEL or t["max_loop"]!=2: b.append("gates")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_receipts"] or t["true_returned"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["full379_no_return"]["counted"]!=379 or sc["full379_no_return"]["complete_orders"]!=92: b.append("full")
 if sc["full379_no_return"]["returned"]!=0 or sc["full379_no_return"]["closed"]!=0: b.append("full-return")
 for k in ("conditional_returned","rejected_returned","deferred_returned",
           "amended_returned","invalid_delivery_returned","attempt_over_max_returned",
           "expired_returned","loop_second"):
  if sc[k]["returned"]!=1 or sc[k]["counted"]!=0 or sc[k]["closed"]!=0: b.append(k)
 if sc["duplicate_return_idempotent"]["returned"]!=1 or sc["duplicate_return_idempotent"]["dup_returns"]!=1: b.append("dup")
 for k in ("night_queued","offline_queued"):
  if sc[k]["queued"]!=1 or sc[k]["returned"]!=0: b.append(k)
 for k in ("counted_not_returnable","unacked_not_returnable","absent_not_returnable",
           "chat_channel","ruler_self_return","return_to_wrong",
           "reason_illegal","reason_mismatch","loop_over_cap","fingerprint_mismatch",
           "resend_undeclared","return_field_missing","unknown_receipt",
           "credential_key","price_field","closed_claim","commercial_claim"):
  if not sc[k]["invalid"]: b.append(k)
 if not sc["return_ref_reused"]["invalid"] or sc["return_ref_reused"]["returned"]!=1: b.append("return_ref_reused")
 if sc["counted_not_returnable"]["counted"]!=1 or sc["counted_not_returnable"]["returned"]!=0: b.append("counted-stays")
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return")):
  print("拒绝：只读本地不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执回送前置包（未发送）\n\n379封逐封回送规格11字段、回送因7种、回送席=登记席退回裁席、通道信即门铃仓内信件、已计入/未确认/缺席不回送、回送环上限2、重发须新letterRef，真回执0真回送0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
