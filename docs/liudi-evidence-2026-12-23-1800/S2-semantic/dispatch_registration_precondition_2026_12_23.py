#!/usr/bin/env python3
"""语义派单登记前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。全链总序只给92步先后、派发序只给42批329单、
回执台账只数377封——真派发前每张派单须登记什么（防重代号/唯一操作人/
裁席/逐单letter_ref/证据路径/验证数/报告点/依赖回执）、登记齐≠已派发、
重复登记/同信跨单/登记席=裁席/无操作人无证据怎样挡，无一处实算
（同名件0、开关账「语义派单登记」命中0）。本包真调用全链总序steps()
聚合92步建派单登记册，不复制判定不改上游；只读本地不派发不销账不验收
不供数不入湖不首抓不登记真单不弹卡不售卖不收费，商用升James price=null。
接口卡五栏：
 输入 全链总序steps()92步+三层status真数（42批329单/377封对版）；
 输出 92张派单登记规格/逐类计数/登记闸景/指纹/真前沿登记单；
 字段 orders/totals/scenes/plan/breaches/operator；
 错误态 重复步/同信跨单/未知步/登记席=裁席/无操作人/无证据/带条件/
        凭证键/价格字段/已派发宣称/商用宣称；
 验收 verify全绿+真登记0+真派发0+已销账0+真数未动+--dispatch拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent
sys.path.insert(0,str(HERE))
from full_chain_total_order_precondition_2026_12_23 import steps as upstream_steps
OUT=HERE/"dispatch-registration-precondition-status-2026-12-23.json"
PAGE=HERE/"dispatch-registration-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched"]
REQUIRED_FIELDS=["order_id","step","kind","ruler","operator","registrar_ne_ruler","letter_ref_unique","evidence_path_required","verify_count_required","report_point","deps","anti_dup_code"]
def load(n): return json.loads((HERE/n).read_text())
def orders():
 out=[]
 for i,s in enumerate(upstream_steps()):
  out.append({"order_id":f"S2-ORD-{i+1:03d}","step":s["step"],"kind":s["kind"],
   "ruler":s["ruler"],"operator":OPERATOR,"registrar_ne_ruler":True,
   "letter_ref_unique":True,"evidence_path_required":True,
   "verify_count_required":True,"report_point":"delivery-with-evidence-path-and-verify-count",
   "deps":s["deps"],"anti_dup_code":f"semantic-dispatch-{s['step']}",
   "group":s.get("group"),"layer":s.get("layer"),"sheets":s.get("sheets")})
 return out
def gate(entries):
 """登记闸SIM：entries=[{step,letter_ref,registrar,ruler,operator,evidence,...}]
 登记齐只给登记资格，dispatched恒0。"""
 known={o["step"] for o in orders()}
 seen=set(); refs=set(); registered=0; invalid=[]
 for e in entries:
  sid=e.get("step"); bad=None
  if sid not in known: bad=f"unknown-{sid}"
  elif sid in seen: bad=f"duplicate-{sid}"
  elif not e.get("letter_ref") or e["letter_ref"] in refs: bad=f"same-letter-{sid}"
  elif e.get("registrar")==e.get("ruler","commander"): bad=f"registrar-eq-ruler-{sid}"
  elif e.get("ruler","commander")!="commander": bad=f"wrong-seat-{sid}"
  elif not e.get("operator"): bad=f"no-operator-{sid}"
  elif not e.get("evidence"): bad=f"no-evidence-{sid}"
  elif e.get("conditional"): bad=f"conditional-{sid}"
  elif "credential" in e or "token" in e: bad=f"credential-key-{sid}"
  elif "price" in e: bad=f"price-field-{sid}"
  elif e.get("claimed_dispatched"): bad=f"dispatched-claim-{sid}"
  elif e.get("claimed_commercial"): bad=f"commercial-claim-{sid}"
  if bad: invalid.append(bad); continue
  seen.add(sid); refs.add(e["letter_ref"]); registered+=1
 return {"registered":registered,"invalid":invalid,"dispatched":0,"closed":0,"executable":False}
def sim(step_ids):
 return [{"step":s,"letter_ref":f"L-{s}","registrar":OPERATOR,"ruler":"commander",
          "operator":OPERATOR,"evidence":f"semantic-prototype/{s}-evidence.md"} for s in step_ids]
def scenes(ids):
 s={}
 s["none"]=gate([])
 s["frontier_only"]=gate(sim(["fill-ruling"]))
 s["pilot_batch"]=gate(sim(["fill-ruling","batch-express8-registration"]))
 s["all92_registered"]=gate(sim(ids))
 dup=sim(ids[:5]); dup.append(dict(dup[0],letter_ref="L-other")); s["duplicate_step"]=gate(dup)
 same=sim(ids[:5]); same[4]=dict(same[4],letter_ref=same[0]["letter_ref"]); s["same_letter"]=gate(same)
 s["unknown_step"]=gate(sim(ids[:3])+[dict(sim(["bogus-step"])[0])])
 e=sim(ids[:3]); e[0]=dict(e[0],registrar="commander"); s["registrar_eq_ruler"]=gate(e)
 e=sim(ids[:3]); e[0]=dict(e[0],ruler="james"); s["wrong_seat"]=gate(e)
 e=sim(ids[:3]); e[0]=dict(e[0],operator=None); s["no_operator"]=gate(e)
 e=sim(ids[:3]); e[0]=dict(e[0],evidence=None); s["no_evidence"]=gate(e)
 e=sim(ids[:3]); e[0]=dict(e[0],conditional=True); s["conditional"]=gate(e)
 e=sim(ids[:3]); e[0]=dict(e[0],credential="x"); s["credential_key"]=gate(e)
 e=sim(ids[:3]); e[0]=dict(e[0],price=1); s["price_field"]=gate(e)
 e=sim(ids[:3]); e[0]=dict(e[0],claimed_dispatched=True); s["dispatched_claim"]=gate(e)
 e=sim(ids[:3]); e[0]=dict(e[0],claimed_commercial=True); s["commercial_claim"]=gate(e)
 return s
def build():
 to=load("full-chain-total-order-precondition-status-2026-12-23.json")
 dp=load("dispatch-construction-order-precondition-status-2026-12-23.json")
 rl=load("receipt-ledger-total-reconciliation-status-2026-12-23.json")
 oo=orders(); ids=[o["step"] for o in oo]
 kinds={}
 for o in oo: kinds[o["kind"]]=kinds.get(o["kind"],0)+1
 totals={"orders":len(oo),"kinds":kinds,"batches":42,"sheets":329,
  "card_registration_orders":48,"ruling_orders":1,"close_check_orders":1,
  "required_fields_per_order":len(REQUIRED_FIELDS),
  "anti_dup_codes_unique":len({o["anti_dup_code"] for o in oo}),
  "order_ids_unique":len({o["order_id"] for o in oo}),
  "required_receipts":377,"frontier_orders":["S2-ORD-001"],
  "total_order_match":to["totals"]["steps"]==92 and to["totals"]["true_dispatched"]==0,
  "dispatch_match":dp["totals"]["batches"]==42 and dp["totals"]["sheets"]==329,
  "ledger_match":rl["totals"]["required_total"]==377 and rl["totals"]["true_receipts"]==0,
  "true_registered":0,"true_dispatched":0,"true_receipts":0,"closed":0}
 fp=hashlib.sha256(json.dumps(ids).encode()).hexdigest()[:12]
 d={"orders":oo,"required_fields":REQUIRED_FIELDS,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in scenes(ids).items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"登记册齐≠已登记≠已派发≠已销账；真派发另走指挥官放行+回执信件"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"dispatch-registration-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92: b.append("orders")
 if t["kinds"].get("batch")!=42 or t["card_registration_orders"]!=48: b.append("kinds")
 if t["anti_dup_codes_unique"]!=92 or t["order_ids_unique"]!=92: b.append("unique")
 if not(t["total_order_match"] and t["dispatch_match"] and t["ledger_match"]): b.append("upstream-match")
 if t["true_registered"] or t["true_dispatched"] or t["true_receipts"] or t["closed"]: b.append("true")
 if any(not all(k in o for k in REQUIRED_FIELDS) for o in d["orders"]): b.append("fields")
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
  PAGE.write_text("# 语义派单登记前置包（未发送）\n\n92张派单登记规格=实填裁定1+开卡登记48+派发42批329单+台账关闭核1，逐单12字段（防重代号/唯一操作人/裁席/逐单letter_ref/证据路径/验证数/报告点），必需回执377封在册0，真登记0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
