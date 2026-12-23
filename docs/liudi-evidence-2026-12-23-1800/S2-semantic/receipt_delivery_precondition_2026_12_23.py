#!/usr/bin/env python3
"""语义回执投递前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。回执到场前置只判逐封格式/决定、确认前置只判ack层
——回执投递（发送侧）无一处实算：谁能投递（裁席发信vs登记席自投自收）、
投递须带什么字段/指纹钉不钉回执本体、走哪条通道（信即门铃仓内信件vs聊天
转述）、重复投递/重试上限怎样幂等、未派发先投递怎样隔离、夜里不新投/离线
挂队不连环重试、投递序号缺口怎样检、pending封投递了计不计（同名件0、
开关账「语义回执投递」命中0）。本包真调用确认confirmation_gate()/到场
specs()/sim_arrivals()聚合：只有有效投递封才喂确认闸计数，不复制上游判定
不改上游本体；只读本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖
不收费，商用升James price=null。
接口卡五栏：
 输入 379封投递规格+回执条目SIM+投递条目SIM（delivery_ref/投递席/通道/
      指纹/重试/序号/夜里离线）+确认条目SIM；
 输出 逐封投递规格/已投递-挂队-pending-无效分类/序号缺口/逐景判定/真状态；
 字段 specs/delivery_fields/gates/totals/scenes/plan/operator；
 错误态 登记席自投自收/非裁席投递/聊天转述通道/未派先投/投递引用不存在封/
        delivery_ref跨封复用/指纹不钉本体/重试超限/夜里新投/离线连环重试/
        序号缺口/凭证键/价格字段/已销账宣称/商用宣称；
 验收 verify全绿+真回执0+真投递0+计入0+已销账0+真数未动+--deliver拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
from dispatch_receipt_full_chain_precondition_2026_12_23 import order_rows
from receipt_arrival_precondition_2026_12_23 import (
    specs as arrival_specs,sim_arrivals)
from receipt_confirmation_precondition_2026_12_23 import (
    confirmation_gate,sim_acks,receipt_fp)
OUT=HERE/"receipt-delivery-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-delivery-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; CHANNEL="mesh-repo-events"; MAX_ATTEMPT=3
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched"]
DELIVERY_FIELDS=["order_id","sheet_index","letter_ref","delivery_ref","deliverer",
 "channel","delivered_day_offset","receipt_fingerprint","attempt","delivery_seq"]
GATES=["delivery-ten-fields-complete","deliverer-eq-ruler-ne-registrar",
 "channel-mesh-repo-events-only","dispatched-before-delivery",
 "delivery-fingerprint-pins-receipt-body","duplicate-delivery-idempotent",
 "delivery-ref-unique-across-receipts","retry-cap-3-then-manual-hold",
 "night-offline-queue-no-retry-storm","delivery-ne-arrival-ne-closed"]
def specs():
 return [{**s,"delivery_fields":len(DELIVERY_FIELDS),"channel":CHANNEL,
          "max_attempt":MAX_ATTEMPT} for s in arrival_specs()]
def sim_deliveries(receipts=None):
 rs=receipts if receipts is not None else sim_arrivals()
 return [{"order_id":r["order_id"],"sheet_index":r["sheet_index"],
  "letter_ref":r["letter_ref"],"delivery_ref":f"DLV-{r['letter_ref']}",
  "deliverer":r["ruler"],"channel":CHANNEL,
  "delivered_day_offset":r["arrived_day_offset"],
  "receipt_fingerprint":receipt_fp(r),"attempt":1,"delivery_seq":i+1}
  for i,r in enumerate(rs)]
def delivery_gate(entry=None):
 """投递闸SIM：逐封投递分类，有效投递封才真调用确认闸计数；
    夜里/离线挂队不计入不连环重试，pending封投递了仍pending，closed恒0。"""
 e=entry or {}; rs=list(e.get("receipts") or [])
 dlvs=list(e.get("deliveries") or []); acks=list(e.get("acks") or [])
 dispatched=set(e.get("dispatched_orders") or [])
 by_key={(r.get("order_id"),r.get("sheet_index"),r.get("letter_ref")):r for r in rs}
 invalid=[]; delivered_keys=set(); seen_ref={}; dup=0; seqs=[]; queued=0
 for dv in dlvs:
  if any(dv.get(f) is None or dv.get(f)=="" for f in DELIVERY_FIELDS):
   invalid.append("delivery-field-missing"); continue
  key=(dv["order_id"],dv["sheet_index"],dv["letter_ref"]); r=by_key.get(key)
  if r is None:
   invalid.append("delivery-unknown-receipt"); continue
  if dv["delivery_ref"] in seen_ref:
   if seen_ref[dv["delivery_ref"]]==key: dup+=1; continue
   invalid.append("delivery-ref-reused-across-receipts"); continue
  bad=[]
  if dv["deliverer"]!=r.get("ruler"): bad.append("deliverer-not-ruler")
  if dv["deliverer"]==r.get("registrar"): bad.append("registrar-self-delivery")
  if dv["channel"]!=CHANNEL: bad.append("channel-not-mesh-repo-events")
  if dv["order_id"] not in dispatched: bad.append("delivery-before-dispatch")
  if dv["receipt_fingerprint"]!=receipt_fp(r): bad.append("fingerprint-mismatch")
  if not isinstance(dv["attempt"],int) or dv["attempt"]<1: bad.append("attempt-illegal")
  elif dv["attempt"]>MAX_ATTEMPT: bad.append("retry-over-cap-manual-hold")
  if not isinstance(dv["delivered_day_offset"],(int,float)) or dv["delivered_day_offset"]<0:
   bad.append("delivery-offset-illegal")
  if bad: invalid+=bad; continue
  seen_ref[dv["delivery_ref"]]=key; seqs.append(dv["delivery_seq"])
  if e.get("night") or e.get("offline"):
   queued+=1; continue
  delivered_keys.add(key)
 delivered=[r for r in rs
  if (r.get("order_id"),r.get("sheet_index"),r.get("letter_ref")) in delivered_keys]
 dacks=[a for a in acks
  if (a.get("order_id"),a.get("sheet_index"),a.get("letter_ref")) in delivered_keys]
 seq_gaps=[i for i in range(1,max(seqs)+1) if i not in set(seqs)] if seqs else []
 up=confirmation_gate({"dispatched_orders":sorted(dispatched),
  "receipts":delivered,"acks":dacks,
  **{k:e[k] for k in ("credential","token","price","claimed_closed","claimed_commercial") if k in e}})
 return {"counted":up["counted"],"complete_orders":up["complete_orders"],
  "delivered":len(delivered),"queued":queued,"confirmed":up["confirmed"],
  "waiting_ack":up["waiting_ack"],"pending":up["pending"],
  "superseded":up["superseded"],"expired":up["expired"],"dup_deliveries":dup,
  "seq_gaps":seq_gaps,"invalid":sorted(set(invalid+up["invalid"])),
  "closed":0,"next_batch_unlocked":0,"executable":False}
def full(**kw):
 rs=sim_arrivals()
 e={"dispatched_orders":[r["order_id"] for r in order_rows()],
    "receipts":rs,"deliveries":sim_deliveries(rs),"acks":sim_acks(rs)}
 e.update(kw); return e
def one(rkw=None,dkw=None,dispatched=True):
 r=dict(sim_arrivals()[0]); r.update(rkw or {})
 dv=sim_deliveries([r])[0]; dv.update(dkw or {})
 return {"dispatched_orders":[r["order_id"]] if dispatched else [],
  "receipts":[r],"deliveries":[dv],"acks":sim_acks([r])}
def scenes():
 s={}; s["none"]=delivery_gate({})
 s["first_delivered"]=delivery_gate(one())
 s["first_undelivered"]=delivery_gate(
   {"dispatched_orders":[sim_arrivals()[0]["order_id"]],
    "receipts":[sim_arrivals()[0]],"deliveries":[],"acks":sim_acks(sim_arrivals()[:1])})
 s["full379_delivered"]=delivery_gate(full())
 s["full379_undelivered"]=delivery_gate(full(deliveries=[]))
 rs=sim_arrivals(); s["partial_delivery_100"]=delivery_gate(
   full(deliveries=sim_deliveries(rs)[:100]))
 dv=sim_deliveries([sim_arrivals()[0]])[0]
 s["duplicate_delivery_idempotent"]=delivery_gate({**one(),"deliveries":[dv,dict(dv)]})
 s["retry_second_attempt"]=delivery_gate(one(dkw={"attempt":2}))
 s["retry_over_cap"]=delivery_gate(one(dkw={"attempt":4}))
 s["registrar_self_delivery"]=delivery_gate(one(dkw={"deliverer":"liudi-s2"}))
 s["wrong_deliverer"]=delivery_gate(one(dkw={"deliverer":"james"}))
 s["chat_channel"]=delivery_gate(one(dkw={"channel":"chat-relay"}))
 s["delivery_before_dispatch"]=delivery_gate(one(dispatched=False))
 s["delivery_unknown_receipt"]=delivery_gate(
   {"dispatched_orders":[],"receipts":[],"deliveries":[dv],"acks":[]})
 rs2=sim_arrivals()[:2]; dd=sim_deliveries(rs2); dd[1]=dict(dd[1],delivery_ref=dd[0]["delivery_ref"])
 s["delivery_ref_reused"]=delivery_gate(
   {"dispatched_orders":[r["order_id"] for r in rs2],"receipts":rs2,
    "deliveries":dd,"acks":sim_acks(rs2)})
 s["fingerprint_mismatch"]=delivery_gate(one(dkw={"receipt_fingerprint":"000000000000"}))
 s["delivery_field_missing"]=delivery_gate(one(dkw={"delivery_ref":""}))
 dd3=sim_deliveries(sim_arrivals()[:3]); dd3[2]=dict(dd3[2],delivery_seq=4)
 s["seq_gap"]=delivery_gate(
   {"dispatched_orders":[r["order_id"] for r in sim_arrivals()[:3]],
    "receipts":sim_arrivals()[:3],"deliveries":dd3,"acks":sim_acks(sim_arrivals()[:3])})
 s["night_queued"]=delivery_gate({**one(),"night":True})
 s["offline_queued"]=delivery_gate({**one(),"offline":True})
 s["pending_delivered_still_pending"]=delivery_gate(one(rkw={"decision":"reject"}))
 s["conditional_delivered_still_pending"]=delivery_gate(one(rkw={"conditional":True}))
 s["credential_key"]=delivery_gate(full(credential="x"))
 s["price_field"]=delivery_gate(full(price=1))
 s["closed_claim"]=delivery_gate(full(claimed_closed=True))
 s["commercial_claim"]=delivery_gate(full(claimed_commercial=True))
 return s
def build():
 sp=specs(); sc=scenes()
 cf=json.loads((HERE/"receipt-confirmation-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"specs":len(sp),"delivery_fields":len(DELIVERY_FIELDS),
  "gates":len(GATES),"channel":CHANNEL,"max_attempt":MAX_ATTEMPT,
  "ledger377_specs":sum(1 for x in sp if x["in_ledger377"]),
  "outside_ledger_specs":sum(1 for x in sp if not x["in_ledger377"]),
  "upstream_match":cf["totals"]["specs"]==379 and cf["totals"]["true_receipts"]==0
    and cf["totals"]["counted"]==0,
  "true_dispatched":0,"true_receipts":0,"true_delivered":0,"counted":0,
  "queued":0,"pending":0,"closed":0,"next_batch_unlocked":0}
 fp=hashlib.sha256(json.dumps([sp,DELIVERY_FIELDS,GATES],sort_keys=True).encode()).hexdigest()[:12]
 d={"specs":sp,"delivery_fields":DELIVERY_FIELDS,"gates":GATES,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"投递齐≠到场≠确认≠已验收≠已销账≠下批解锁；投递席=裁席登记席自投不算，通道信即门铃仓内信件聊天转述不算，重复投递幂等重试上限3超限挂人工，夜里离线挂队不连环重试，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-delivery-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["specs"]!=379 or t["delivery_fields"]!=10: b.append("shape")
 if t["gates"]!=10 or t["channel"]!=CHANNEL or t["max_attempt"]!=3: b.append("gates")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_receipts"] or t["true_delivered"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["full379_delivered"]["counted"]!=379 or sc["full379_delivered"]["complete_orders"]!=92: b.append("full")
 if sc["full379_delivered"]["closed"]!=0 or sc["full379_delivered"]["next_batch_unlocked"]!=0: b.append("unlock")
 if sc["full379_undelivered"]["counted"]!=0 or sc["full379_undelivered"]["delivered"]!=0: b.append("undelivered")
 if sc["first_delivered"]["counted"]!=1: b.append("first")
 if sc["first_undelivered"]["counted"]!=0: b.append("first-undelivered")
 if sc["partial_delivery_100"]["delivered"]!=100 or sc["partial_delivery_100"]["counted"]!=100: b.append("partial")
 if sc["duplicate_delivery_idempotent"]["counted"]!=1 or sc["duplicate_delivery_idempotent"]["dup_deliveries"]!=1: b.append("dup")
 if sc["retry_second_attempt"]["counted"]!=1: b.append("retry2")
 if sc["seq_gap"]["seq_gaps"]!=[3]: b.append("seq-gap")
 for k in ("night_queued","offline_queued"):
  if sc[k]["queued"]!=1 or sc[k]["counted"]!=0 or sc[k]["delivered"]!=0: b.append(k)
 for k in ("pending_delivered_still_pending","conditional_delivered_still_pending"):
  if sc[k]["counted"]!=0 or sc[k]["pending"]!=1 or sc[k]["delivered"]!=1: b.append(k)
 for k in ("retry_over_cap","registrar_self_delivery","wrong_deliverer","chat_channel",
           "delivery_before_dispatch","delivery_unknown_receipt","delivery_ref_reused",
           "fingerprint_mismatch","delivery_field_missing"):
  if not sc[k]["invalid"] or sc[k]["counted"]>=1 and k!="delivery_ref_reused": b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver")):
  print("拒绝：只读本地不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执投递前置包（未发送）\n\n379封逐封投递规格10字段、投递席=裁席登记席自投不算、通道信即门铃仓内信件、重复投递幂等重试上限3、夜里离线挂队，真回执0真投递0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
