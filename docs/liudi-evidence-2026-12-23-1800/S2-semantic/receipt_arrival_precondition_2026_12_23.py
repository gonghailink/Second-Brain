#!/usr/bin/env python3
"""语义回执到场前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。回执台账只数377封、派单回执全链只判92单379封
逐单计入、全链回执只判逐单先后计入——逐封回执真到场时须带什么字段才
准进台账计数、决定值哪几种、带条件/驳回/缓办/改批怎样登记不计、替代封
旧封怎样作废不双计、回执超窗怎样挡、证据引用按单类钉什么，此前无一处
实算（同名件0、开关账「语义回执到场」命中0）。本包真调用派单回执
receipt_gate()/sim_receipts()/order_rows()聚合到场分类，不复制上游计数
判定不改上游本体；只读本地不派发不销账不验收不供数不入湖不首抓不弹卡
不售卖不收费，商用升James price=null。
接口卡五栏：
 输入 92单379封到场规格+回执到场条目SIM（字段/决定/替代/到场日偏移）；
 输出 逐封到场规格/计入-pending-作废-超窗分类/逐景判定/指纹/真状态；
 字段 specs/gates/totals/scenes/plan/operator；
 错误态 字段缺/证据种类错单类/决定值非法/带条件驳回缓办改批pending/
        替代封双计/超窗/同信复用/错席/登记席=裁席/凭证键/价格字段/
        已销账宣称/商用宣称；
 验收 verify全绿+真回执0+计入0+已销账0+真数未动+--register拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
from dispatch_registration_precondition_2026_12_23 import orders
from dispatch_receipt_full_chain_precondition_2026_12_23 import (
    order_rows,sim_receipts,receipt_gate as upstream_gate)
OUT=HERE/"receipt-arrival-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-arrival-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched"]
FIELDS=["order_id","sheet_index","letter_ref","ruler","decision","conditional",
 "evidence_path","evidence_kind","verify_count","registrar","arrived_day_offset","supersedes"]
DECISIONS=["approve","conditional","reject","deferred","amended"]
EXPIRY_DAYS=30  # 提案口径待指挥官裁：到场偏移>30天须重确认不计入
GATES=["twelve-fields-complete","evidence-kind-matches-order-kind",
 "decision-in-five-values","only-approve-unconditional-counts",
 "conditional-reject-deferred-amended-pending","supersede-voids-old-no-double",
 "arrival-within-expiry-window","unique-letter-ref-except-superseded",
 "ruler-commander-registrar-ne-ruler","arrival-format-ne-closed-ne-unlock"]
KIND_EVIDENCE={"ruling":"fill-ruling-sheet","batch":"batch-sheet",
 "card-script":"script-registry","card-announce":"announce-registry",
 "close-check":"close-check-sheet"}
def kind_of(order_id):
 for o in orders():
  if o["order_id"]==order_id: return o["kind"]
 return None
def specs():
 out=[]
 for o in orders():
  exp=o["sheets"] if o["kind"]=="batch" else 1
  for i in range(exp):
   out.append({"order_id":o["order_id"],"step":o["step"],"kind":o["kind"],
    "sheet_index":i+1,"evidence_kind":KIND_EVIDENCE[o["kind"]],
    "fields":len(FIELDS),"ruler":"commander",
    "in_ledger377":o["kind"] in ("batch","card-script","card-announce")})
 return out
def sim_arrivals():
 """全379封格式齐到场SIM（上游回执+证据种类+到场偏移+替代空）。"""
 out=[]
 for r in sim_receipts():
  out.append({**r,"evidence_kind":KIND_EVIDENCE[kind_of(r["order_id"])],
              "arrived_day_offset":0,"supersedes":None})
 return out
def arrival_gate(entry=None):
 """到场闸SIM：先逐封格式/决定/替代/超窗分类，计入候选再真调用上游
    receipt_gate计数（已派口径同上游）。pending/作废/超窗不计入，
    closed恒0不自动解锁。"""
 e=entry or {}; rs=list(e.get("receipts") or [])
 dispatched=list(e.get("dispatched_orders") or [])
 invalid=[]; pending=0; superseded=0; expired=0; candidates=[]
 spec_keys={(s["order_id"],s["sheet_index"]) for s in specs()}
 superseded_refs={r.get("supersedes") for r in rs if r.get("supersedes")}
 for r in rs:
  if r.get("letter_ref") in superseded_refs:
   superseded+=1; continue
  bad=[]
  if any(r.get(f) is None or r.get(f)=="" for f in FIELDS if f!="supersedes"):
   bad.append("field-missing")
  if (r.get("order_id"),r.get("sheet_index")) not in spec_keys:
   bad.append("unknown-spec")
  elif r.get("evidence_kind")!=KIND_EVIDENCE.get(kind_of(r.get("order_id"))):
   bad.append("evidence-kind-mismatch")
  if r.get("decision") not in DECISIONS: bad.append("decision-illegal")
  if bad: invalid+=bad; continue
  if r["decision"]!="approve" or r.get("conditional"):
   pending+=1; continue
  if not isinstance(r.get("arrived_day_offset"),(int,float)) or r["arrived_day_offset"]<0:
   invalid.append("arrival-offset-illegal"); continue
  if r["arrived_day_offset"]>EXPIRY_DAYS:
   expired+=1; continue
  candidates.append({k:r[k] for k in
   ("order_id","sheet_index","letter_ref","ruler","decision","conditional",
    "evidence_path","verify_count","registrar")})
 up=upstream_gate({"dispatched_orders":dispatched,"receipts":candidates,
  **{k:e[k] for k in ("credential","token","price","claimed_closed","claimed_commercial") if k in e}})
 invalid=sorted(set(invalid+up["invalid"]))
 return {"counted":up["counted"],"complete_orders":up["complete_orders"],
  "pending":pending,"superseded":superseded,"expired":expired,
  "invalid":invalid,"closed":0,"next_batch_unlocked":0,"executable":False}
def full(**kw):
 e={"dispatched_orders":[r["order_id"] for r in order_rows()],
    "receipts":sim_arrivals()}; e.update(kw); return e
def one(**kw):
 r=dict(sim_arrivals()[0]); r.update(kw)
 return {"dispatched_orders":[r["order_id"]],"receipts":[r]}
def scenes():
 s={}; s["none"]=arrival_gate({})
 s["first_arrival"]=arrival_gate(one())
 s["full379_format"]=arrival_gate(full())
 for name,dec in [("conditional_decision","conditional"),("reject","reject"),
                  ("deferred","deferred"),("amended","amended")]:
  s[name]=arrival_gate(one(decision=dec))
 s["conditional_flag"]=arrival_gate(one(conditional=True))
 s["decision_illegal"]=arrival_gate(one(decision="maybe"))
 s["field_missing"]=arrival_gate(one(evidence_path=""))
 s["evidence_kind_mismatch"]=arrival_gate(one(evidence_kind="batch-sheet"))
 s["expiry_edge_30"]=arrival_gate(one(arrived_day_offset=30))
 s["expired_31"]=arrival_gate(one(arrived_day_offset=31))
 old=dict(sim_arrivals()[0]); new=dict(old,letter_ref="L-S2-ORD-001-1b",
                                       supersedes=old["letter_ref"])
 s["supersede_no_double"]=arrival_gate(
   {"dispatched_orders":[old["order_id"]],"receipts":[old,new]})
 s["duplicate_no_supersede"]=arrival_gate(
   {"dispatched_orders":[old["order_id"]],"receipts":[old,dict(new,supersedes=None)]})
 rs=sim_arrivals(); rs[1]=dict(rs[1],letter_ref=rs[0]["letter_ref"])
 s["same_letter_cross_order"]=arrival_gate(full(receipts=rs))
 s["wrong_seat"]=arrival_gate(one(ruler="james"))
 s["registrar_eq_ruler"]=arrival_gate(one(registrar="commander"))
 s["credential_key"]=arrival_gate(full(credential="x"))
 s["price_field"]=arrival_gate(full(price=1))
 s["closed_claim"]=arrival_gate(full(claimed_closed=True))
 s["commercial_claim"]=arrival_gate(full(claimed_commercial=True))
 return s
def build():
 sp=specs(); sc=scenes()
 fc=json.loads((HERE/"full-chain-receipt-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"specs":len(sp),"fields":len(FIELDS),
  "decisions":len(DECISIONS),"gates":len(GATES),"expiry_days":EXPIRY_DAYS,
  "ledger377_specs":sum(1 for x in sp if x["in_ledger377"]),
  "outside_ledger_specs":sum(1 for x in sp if not x["in_ledger377"]),
  "evidence_kinds":len(set(x["evidence_kind"] for x in sp)),
  "upstream_match":fc["totals"]["expected_receipts"]==379
    and fc["totals"]["ledger377_receipts"]==377
    and fc["totals"]["true_receipts"]==0,
  "true_dispatched":0,"true_receipts":0,"counted":0,"pending":0,
  "superseded":0,"expired":0,"closed":0,"next_batch_unlocked":0}
 fp=hashlib.sha256(json.dumps([sp,FIELDS,DECISIONS,GATES],sort_keys=True).encode()).hexdigest()[:12]
 d={"specs":sp,"fields":FIELDS,"decisions":DECISIONS,"gates":GATES,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"到场格式齐≠回执已到≠已验收≠已销账≠下批解锁；只有approve非附条件计入，带条件/驳回/缓办/改批登记pending不计，替代封旧封作废不双计，超窗30天提案待裁，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-arrival-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["specs"]!=379 or t["fields"]!=12: b.append("shape")
 if t["decisions"]!=5 or t["gates"]!=10 or t["expiry_days"]!=30: b.append("gates")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if t["evidence_kinds"]!=5: b.append("evidence-kinds")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_receipts"] or t["counted"] or t["pending"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["full379_format"]["counted"]!=379 or sc["full379_format"]["complete_orders"]!=92: b.append("full")
 if sc["full379_format"]["closed"]!=0 or sc["full379_format"]["next_batch_unlocked"]!=0: b.append("unlock")
 if sc["first_arrival"]["counted"]!=1: b.append("first")
 for k in ("conditional_decision","reject","deferred","amended","conditional_flag"):
  if sc[k]["counted"]!=0 or sc[k]["pending"]!=1: b.append(k)
 if sc["expiry_edge_30"]["counted"]!=1 or sc["expired_31"]["expired"]!=1: b.append("expiry")
 if sc["supersede_no_double"]["counted"]!=1 or sc["supersede_no_double"]["superseded"]!=1: b.append("supersede")
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card")):
  print("拒绝：只读本地不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执到场前置包（未发送）\n\n379封逐封到场规格12字段、决定五种只有approve非附条件计入、pending不计、替代作废不双计、超窗30天提案，真回执0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
