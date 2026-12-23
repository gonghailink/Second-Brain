#!/usr/bin/env python3
"""语义回执确认前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。回执到场前置只判逐封格式/决定五种/pending/替代/
超窗、全链回执只判先后计入——回执到场后确认(ack)层无一处实算：谁确认
（确认席≠裁席）、确认须带什么字段、未确认计不计、重复确认幂不幂等、
先确认后到场/确认引用不存在封怎样挡、ack_ref跨封复用、确认指纹钉不钉
回执本体、确认序号缺口怎样检、pending封确认了计不计（同名件0、开关账
「语义回执确认」命中0）。本包真调用到场arrival_gate()/specs()/
sim_arrivals()聚合：只有已确认封才喂到场闸计数，不复制上游判定不改上游
本体；只读本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费，
商用升James price=null。
接口卡五栏：
 输入 379封确认规格+到场条目SIM+确认条目SIM（ack_ref/确认席/指纹/序号）；
 输出 逐封确认规格/已确认-待确认-pending-无效分类/序号缺口/逐景判定/真状态；
 字段 specs/ack_fields/gates/totals/scenes/plan/operator；
 错误态 未确认计入/先确认后到场/确认不存在封/ack_ref跨封复用/裁席自确认/
        非确认席确认/指纹不钉本体/确认早于到场/序号缺口/凭证键/价格字段/
        已销账宣称/商用宣称；
 验收 verify全绿+真回执0+真确认0+计入0+已销账0+真数未动+--register拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
from dispatch_receipt_full_chain_precondition_2026_12_23 import order_rows
from receipt_arrival_precondition_2026_12_23 import (
    specs as arrival_specs,sim_arrivals,arrival_gate)
OUT=HERE/"receipt-confirmation-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-confirmation-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; CONFIRMER="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched"]
ACK_FIELDS=["order_id","sheet_index","letter_ref","ack_ref","confirmer",
 "ack_day_offset","receipt_fingerprint","ack_seq"]
GATES=["ack-eight-fields-complete","ack-references-arrived-receipt",
 "confirmer-liudi-s2-ne-ruler","ack-fingerprint-pins-receipt-body",
 "ack-not-before-arrival","duplicate-ack-idempotent-no-double",
 "ack-ref-unique-across-receipts","unacked-not-counted-waiting-ack",
 "ack-seq-gap-detected","confirmation-ne-closed-ne-unlock"]
def receipt_fp(r):
 keys=["order_id","sheet_index","letter_ref","ruler","decision","conditional",
       "evidence_path","evidence_kind","verify_count","registrar","arrived_day_offset"]
 return hashlib.sha256(json.dumps({k:r.get(k) for k in keys},
  sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
def specs():
 return [{**s,"ack_fields":len(ACK_FIELDS),"confirmer":CONFIRMER}
         for s in arrival_specs()]
def sim_acks(receipts=None):
 rs=receipts if receipts is not None else sim_arrivals()
 return [{"order_id":r["order_id"],"sheet_index":r["sheet_index"],
  "letter_ref":r["letter_ref"],"ack_ref":f"ACK-{r['letter_ref']}",
  "confirmer":CONFIRMER,"ack_day_offset":r["arrived_day_offset"],
  "receipt_fingerprint":receipt_fp(r),"ack_seq":i+1}
  for i,r in enumerate(rs)]
def confirmation_gate(entry=None):
 """确认闸SIM：逐封确认分类，已确认封才真调用到场arrival_gate计数；
    未确认只记waiting_ack不计入，pending封确认了仍pending，closed恒0。"""
 e=entry or {}; rs=list(e.get("receipts") or []); acks=list(e.get("acks") or [])
 dispatched=list(e.get("dispatched_orders") or [])
 by_key={(r.get("order_id"),r.get("sheet_index"),r.get("letter_ref")):r for r in rs}
 invalid=[]; confirmed_keys=set(); seen_ack={}; dup_acks=0; seqs=[]
 for a in acks:
  if any(a.get(f) is None or a.get(f)=="" for f in ACK_FIELDS):
   invalid.append("ack-field-missing"); continue
  key=(a["order_id"],a["sheet_index"],a["letter_ref"]); r=by_key.get(key)
  if r is None:
   invalid.append("ack-before-arrival"); continue
  if a["ack_ref"] in seen_ack:
   if seen_ack[a["ack_ref"]]==key: dup_acks+=1; continue
   invalid.append("ack-ref-reused-across-receipts"); continue
  bad=[]
  if a["confirmer"]!=CONFIRMER: bad.append("confirmer-not-liudi-s2")
  if a["confirmer"]==r.get("ruler"): bad.append("ruler-self-confirm")
  if a["receipt_fingerprint"]!=receipt_fp(r): bad.append("fingerprint-mismatch")
  if not isinstance(a["ack_day_offset"],(int,float)) or a["ack_day_offset"]<0:
   bad.append("ack-offset-illegal")
  elif a["ack_day_offset"]<r.get("arrived_day_offset",0):
   bad.append("ack-before-arrival-time")
  if bad: invalid+=bad; continue
  seen_ack[a["ack_ref"]]=key; confirmed_keys.add(key); seqs.append(a["ack_seq"])
 confirmed=[r for r in rs
  if (r.get("order_id"),r.get("sheet_index"),r.get("letter_ref")) in confirmed_keys]
 waiting=len(rs)-len(confirmed)
 seq_gaps=[i for i in range(1,max(seqs)+1) if i not in set(seqs)] if seqs else []
 up=arrival_gate({"dispatched_orders":dispatched,"receipts":confirmed,
  **{k:e[k] for k in ("credential","token","price","claimed_closed","claimed_commercial") if k in e}})
 return {"counted":up["counted"],"complete_orders":up["complete_orders"],
  "confirmed":len(confirmed),"waiting_ack":waiting,"pending":up["pending"],
  "superseded":up["superseded"],"expired":up["expired"],"dup_acks":dup_acks,
  "seq_gaps":seq_gaps,"invalid":sorted(set(invalid+up["invalid"])),
  "closed":0,"next_batch_unlocked":0,"executable":False}
def full(**kw):
 rs=sim_arrivals()
 e={"dispatched_orders":[r["order_id"] for r in order_rows()],
    "receipts":rs,"acks":sim_acks(rs)}; e.update(kw); return e
def one(rkw=None,akw=None):
 r=dict(sim_arrivals()[0]); r.update(rkw or {})
 a=sim_acks([r])[0]; a.update(akw or {})
 return {"dispatched_orders":[r["order_id"]],"receipts":[r],"acks":[a]}
def scenes():
 s={}; s["none"]=confirmation_gate({})
 s["first_confirmed"]=confirmation_gate(one())
 s["first_unacked"]=confirmation_gate(
   {"dispatched_orders":[sim_arrivals()[0]["order_id"]],
    "receipts":[sim_arrivals()[0]],"acks":[]})
 s["full379_confirmed"]=confirmation_gate(full())
 s["full379_unacked"]=confirmation_gate(full(acks=[]))
 rs=sim_arrivals(); s["partial_ack_100"]=confirmation_gate(
   full(acks=sim_acks(rs)[:100]))
 a=sim_acks([sim_arrivals()[0]])[0]
 s["duplicate_ack_idempotent"]=confirmation_gate(
   {**one(),"acks":[a,dict(a)]})
 s["ack_before_arrival"]=confirmation_gate(
   {"dispatched_orders":[],"receipts":[],"acks":[a]})
 rs2=sim_arrivals()[:2]; ak=sim_acks(rs2); ak[1]=dict(ak[1],ack_ref=ak[0]["ack_ref"])
 s["ack_ref_reused"]=confirmation_gate(
   {"dispatched_orders":[r["order_id"] for r in rs2],"receipts":rs2,"acks":ak})
 s["ruler_self_confirm"]=confirmation_gate(one(akw={"confirmer":"commander"}))
 s["wrong_confirmer"]=confirmation_gate(one(akw={"confirmer":"james"}))
 s["fingerprint_mismatch"]=confirmation_gate(
   one(akw={"receipt_fingerprint":"000000000000"}))
 s["ack_before_arrival_time"]=confirmation_gate(
   one(rkw={"arrived_day_offset":5},akw={"ack_day_offset":2}))
 s["ack_field_missing"]=confirmation_gate(one(akw={"ack_ref":""}))
 ak3=sim_acks(sim_arrivals()[:3]); ak3[2]=dict(ak3[2],ack_seq=4)
 s["seq_gap"]=confirmation_gate(
   {"dispatched_orders":[r["order_id"] for r in sim_arrivals()[:3]],
    "receipts":sim_arrivals()[:3],"acks":ak3})
 s["pending_confirmed_still_pending"]=confirmation_gate(one(rkw={"decision":"reject"}))
 s["conditional_confirmed_still_pending"]=confirmation_gate(one(rkw={"conditional":True}))
 s["credential_key"]=confirmation_gate(full(credential="x"))
 s["price_field"]=confirmation_gate(full(price=1))
 s["closed_claim"]=confirmation_gate(full(claimed_closed=True))
 s["commercial_claim"]=confirmation_gate(full(claimed_commercial=True))
 return s
def build():
 sp=specs(); sc=scenes()
 ar=json.loads((HERE/"receipt-arrival-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"specs":len(sp),"ack_fields":len(ACK_FIELDS),
  "gates":len(GATES),"confirmer":CONFIRMER,
  "ledger377_specs":sum(1 for x in sp if x["in_ledger377"]),
  "outside_ledger_specs":sum(1 for x in sp if not x["in_ledger377"]),
  "upstream_match":ar["totals"]["specs"]==379 and ar["totals"]["true_receipts"]==0
    and ar["totals"]["counted"]==0,
  "true_dispatched":0,"true_receipts":0,"true_confirmed":0,"counted":0,
  "waiting_ack":0,"pending":0,"closed":0,"next_batch_unlocked":0}
 fp=hashlib.sha256(json.dumps([sp,ACK_FIELDS,GATES],sort_keys=True).encode()).hexdigest()[:12]
 d={"specs":sp,"ack_fields":ACK_FIELDS,"gates":GATES,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"确认齐≠回执已到≠已验收≠已销账≠下批解锁；未确认不计入只记waiting_ack，重复确认幂等不双计，先确认后到场挡，pending封确认了仍pending，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-confirmation-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["specs"]!=379 or t["ack_fields"]!=8: b.append("shape")
 if t["gates"]!=10 or t["confirmer"]!="liudi-s2": b.append("gates")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_receipts"] or t["true_confirmed"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["full379_confirmed"]["counted"]!=379 or sc["full379_confirmed"]["complete_orders"]!=92: b.append("full")
 if sc["full379_confirmed"]["closed"]!=0 or sc["full379_confirmed"]["next_batch_unlocked"]!=0: b.append("unlock")
 if sc["full379_unacked"]["counted"]!=0 or sc["full379_unacked"]["waiting_ack"]!=379: b.append("unacked")
 if sc["first_confirmed"]["counted"]!=1: b.append("first")
 if sc["first_unacked"]["counted"]!=0 or sc["first_unacked"]["waiting_ack"]!=1: b.append("first-unacked")
 if sc["partial_ack_100"]["confirmed"]!=100 or sc["partial_ack_100"]["waiting_ack"]!=279: b.append("partial")
 if sc["duplicate_ack_idempotent"]["counted"]!=1 or sc["duplicate_ack_idempotent"]["dup_acks"]!=1: b.append("dup")
 if sc["seq_gap"]["seq_gaps"]!=[3]: b.append("seq-gap")
 for k in ("pending_confirmed_still_pending","conditional_confirmed_still_pending"):
  if sc[k]["counted"]!=0 or sc[k]["pending"]!=1 or sc[k]["confirmed"]!=1: b.append(k)
 for k in ("ack_before_arrival","ack_ref_reused","ruler_self_confirm",
           "wrong_confirmer","fingerprint_mismatch","ack_before_arrival_time",
           "ack_field_missing"):
  if not sc[k]["invalid"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm")):
  print("拒绝：只读本地不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执确认前置包（未发送）\n\n379封逐封确认规格8字段、确认席liudi-s2≠裁席、未确认不计入、重复确认幂等、先确认后到场挡、pending确认仍pending，真回执0真确认0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
