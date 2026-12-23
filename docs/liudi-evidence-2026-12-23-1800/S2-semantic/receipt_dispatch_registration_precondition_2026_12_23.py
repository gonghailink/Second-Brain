#!/usr/bin/env python3
"""语义回执派单登记前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。92单派单登记只判施工全链、回执全链总序只判13步谁先
谁后——13步逐单登记什么（单号/防重码/指纹钉步指纹/逐单预期回执/真前沿/
全登记几单ready/跳前沿与同信复用与指纹漂移怎样挡）此前无实算（同名件0、
开关账「语义回执派单登记」命中0）。本包真调用总序steps/frontier聚合，不复制
判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖不首抓不弹卡
不售卖不收费不删除，商用升James price=null。
接口卡五栏：
 输入 总序13步+登记条目SIM（登记席/用途/letter_ref/已登记步/已完成步/宣称）；
 输出 13单规格/预期回执/真前沿/ready数/逐景判定/真状态；
 字段 slips/fields/gates/totals/scenes/plan/operator；
 错误态 跳前沿/同信复用/指纹单号防重码裁席漂移/登记席=裁席/未知单/缺信/
        用途缺/公开未知席/多余字段/凭证键/价格字段/宣称；
 验收 verify全绿+真登记0+真派发0+真计入0+已销账0+真数未动+--dispatch拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_full_chain_total_order_precondition_2026_12_23 as _ord
OUT=HERE/"receipt-dispatch-registration-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted"]
FIELDS=["slip_no","step","index","depends_on","payload_specs","expected_receipts",
 "registrar","ruler","channel","letter_ref_required","step_fingerprint",
 "anti_dup_code","fingerprint"]
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "slip-no-anti-dup-fingerprint-unique-pinned-step-fingerprint",
 "layer-slip-expected379-dispatch-recon-close-expected1-proposal",
 "frontier-dispatch-only-ready-registered-and-deps-complete",
 "skip-frontier-registration-ready0","same-letter-reuse-whole-reject",
 "registrar-liudi-s2-ne-ruler-commander","channel-mesh-repo-events-proposal",
 "public-and-unknown-seat-blocked","purpose-required-no-credential-no-evidence-content",
 "duplicate-registration-idempotent",
 "registration-ne-dispatched-ne-counted-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
def slips():
 out=[]
 for s in _ord.steps():
  layer=s["specs"]==379
  base={"slip_no":f"S2-ORD-R{s['index']:02d}","step":s["step"],"index":s["index"],
   "depends_on":s["depends_on"],"payload_specs":s["specs"],
   "expected_receipts":379 if layer else 1,"registrar":OPERATOR,"ruler":"commander",
   "channel":"mesh-repo-events","letter_ref_required":True,
   "step_fingerprint":s["fingerprint"]}
  base["anti_dup_code"]=_fp(["anti-dup",base["slip_no"],base["step"]])
  base["fingerprint"]=_fp(base); out.append(base)
 return out
def _q(**kw):
 q={"registrar":OPERATOR,"purpose":"receipt-dispatch-registration",
    "letter_ref":"REG-1"}; q.update(kw); return q
def register_gate(entry=None):
 e=entry or {}; q=dict(e.get("registration") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(q.get(f) is None or q.get(f)=="" for f in ("registrar","purpose","letter_ref")):
  invalid.append("registration-field-missing")
 if q.get("registrar")=="commander": invalid.append("registrar-equals-ruler")
 elif q.get("registrar")!=OPERATOR: invalid.append("registrar-not-allowed")
 spec={s["step"]:s for s in slips()}
 reg=list(e.get("registered_steps") or []); done=set(e.get("completed_steps") or [])
 for s in reg+list(done):
  if s not in spec: invalid.append("unknown-step:"+str(s))
 if len(reg)!=len(set(reg)): invalid.append("step-duplicate")
 # 规格漂移核验（SIM传入spec_overrides）
 for step,ov in (e.get("spec_overrides") or {}).items():
  if step not in spec: invalid.append("unknown-step:"+str(step)); continue
  for f,v in ov.items():
   if spec[step].get(f)!=v: invalid.append(f"spec-drift:{step}:{f}")
 seen={p.get("letter_ref"):p for p in e.get("prior_registrations") or []}; dup=0
 if q.get("letter_ref") in seen:
  if seen[q["letter_ref"]]==q: dup=1
  else: invalid.append("letter-ref-reused-different-registration")
 ready=[s for s in reg if s in spec and all(d in done for d in spec[s]["depends_on"])]
 ok=not invalid
 return {"registered_steps":len(set(reg)&set(spec)),"ready":len(ready) if ok else 0,
  "ready_steps":ready if ok else [],"frontier":_ord.frontier(),
  "expected_receipts":sum(spec[s]["expected_receipts"] for s in set(reg)&set(spec)),
  "valid":bool(ok),"dup_registrations":dup,"dispatched":0,"counted":0,"closed":0,
  "next_batch_unlocked":0,"invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=_ord.STEPS
 s["none_registered"]=register_gate({"registration":_q()})
 s["all_registered"]=register_gate({"registration":_q(),"registered_steps":allsteps})
 s["frontier_only"]=register_gate({"registration":_q(),"registered_steps":["dispatch"]})
 s["skip_frontier"]=register_gate({"registration":_q(),"registered_steps":["archive"]})
 s["frontier_complete"]=register_gate({"registration":_q(),"registered_steps":allsteps,"completed_steps":["dispatch"]})
 s["archive_deps_complete"]=register_gate({"registration":_q(),"registered_steps":allsteps,
   "completed_steps":["dispatch","delivery","arrival","confirmation","return"]})
 s["all_complete"]=register_gate({"registration":_q(),"registered_steps":allsteps,"completed_steps":allsteps})
 q=_q(); s["duplicate_idempotent"]=register_gate({"registration":q,"registered_steps":["dispatch"],"prior_registrations":[dict(q)]})
 s["letter_reused"]=register_gate({"registration":_q(purpose="other"),"prior_registrations":[q]})
 s["fingerprint_drift"]=register_gate({"registration":_q(),"registered_steps":["dispatch"],
   "spec_overrides":{"dispatch":{"fingerprint":"deadbeef0000"}}})
 s["slip_no_drift"]=register_gate({"registration":_q(),"registered_steps":["dispatch"],
   "spec_overrides":{"dispatch":{"slip_no":"S2-ORD-R99"}}})
 s["anti_dup_drift"]=register_gate({"registration":_q(),"registered_steps":["dispatch"],
   "spec_overrides":{"dispatch":{"anti_dup_code":"deadbeef0000"}}})
 s["ruler_drift"]=register_gate({"registration":_q(),"registered_steps":["dispatch"],
   "spec_overrides":{"dispatch":{"ruler":"james"}}})
 s["registrar_equals_ruler"]=register_gate({"registration":_q(registrar="commander")})
 s["public_blocked"]=register_gate({"registration":_q(registrar="public")})
 s["unknown_seat"]=register_gate({"registration":_q(registrar="nobody")})
 s["unknown_step"]=register_gate({"registration":_q(),"registered_steps":["bogus"]})
 s["purpose_missing"]=register_gate({"registration":_q(purpose="")})
 s["letter_missing"]=register_gate({"registration":_q(letter_ref="")})
 s["credential_key"]=register_gate({"registration":_q(),"credential":"x"})
 s["price_field"]=register_gate({"registration":_q(),"price":1})
 s["dispatched_claim"]=register_gate({"registration":_q(),"claimed_dispatched":True})
 s["closed_claim"]=register_gate({"registration":_q(),"claimed_closed":True})
 s["commercial_claim"]=register_gate({"registration":_q(),"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 up=json.loads((HERE/"receipt-full-chain-total-order-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_specs":sum(x["payload_specs"] for x in sl),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "anti_dup_unique":len({x["anti_dup_code"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "frontier":_ord.frontier(),
  "upstream_match":up["totals"]["steps"]==13 and up["totals"]["total_specs"]==3790
    and up["totals"]["true_dispatched"]==0,
  "true_registered":0,"true_dispatched":0,"true_receipts":0,
  "counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"登记规格齐≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段单号防重码指纹13唯一钉步指纹，层单预期379封、派发/总对账/关闭核各1封共3793封提案不与台账379封混计，真前沿仅dispatch，全登记ready只1，跳前沿ready0，同信复用整拒，登记席liudi-s2≠裁席指挥官，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_specs"]!=3790 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["slip_nos_unique"]!=13 or t["anti_dup_unique"]!=13 or t["fingerprints_unique"]!=13: b.append("unique")
 if t["frontier"]!=["dispatch"] or not t["upstream_match"]: b.append("frontier-upstream")
 if t["true_registered"] or t["true_dispatched"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["all_registered"]["ready"]!=1 or sc["all_registered"]["dispatched"]!=0: b.append("all-registered")
 if sc["skip_frontier"]["ready"]!=0: b.append("skip")
 if sc["frontier_complete"]["ready"]!=2: b.append("frontier-complete")
 if sc["all_complete"]["ready"]!=13 or sc["all_complete"]["closed"]!=0: b.append("all-complete")
 if sc["duplicate_idempotent"]["dup_registrations"]!=1: b.append("dup")
 for k in ("letter_reused","fingerprint_drift","slip_no_drift","anti_dup_drift","ruler_drift",
           "registrar_equals_ruler","public_blocked","unknown_seat","unknown_step",
           "purpose_missing","letter_missing","credential_key","price_field",
           "dispatched_claim","closed_claim","commercial_claim"):
  if not sc[k]["invalid"] or sc[k]["valid"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--query","--export","--import","--audit","--assess","--reconcile","--order")):
  print("拒绝：只读本地不派发不真登记不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执派单登记前置包（未发送）\n\n13单（派发+十层+总对账+关闭核）逐单13字段，单号/防重码/指纹13唯一钉步指纹，载荷3790、预期回执3793封提案，真前沿仅dispatch、全登记ready只1、跳前沿ready0，真登记0真派发0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
