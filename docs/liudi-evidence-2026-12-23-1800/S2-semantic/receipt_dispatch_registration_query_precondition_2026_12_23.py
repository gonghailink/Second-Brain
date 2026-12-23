#!/usr/bin/env python3
"""语义派单登记查询前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。派单登记只判13单规格ready1、登记总序只判登记先后、
登记审计只判13登记事件覆盖、登记留存只判保留时钟——13单登记查询面无一处
实算：谁能查明细vs只汇总、汇总/明细/按单/按状态各返回什么、结果字段白名单
防防重码与证据外泄、逐单状态怎样派生、分页限速、未知单/状态怎样回、查询
改不改状态产生不产生ack、重复幂等、夜里离线挂队（同名件0、开关账
「语义派单登记查询」命中0）。本包真调用上游slips/register_gate聚合，状态由
登记闸派生，不复制登记判定、不改上游本体；只读本地不派发不销账不验收不供数
不入湖不首抓不弹卡不售卖不收费不删除，商用升James price=null。
接口卡五栏：
 输入 登记13单+查询条目SIM（查席/用途/query_ref/类型/单/状态/分页/字段/限速）；
 输出 13单查询规格/汇总计数/白名单行/逐景判定/真状态；
 字段 slips/fields/gates/result_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知席/用途缺/类型状态非法/未知单/分页越界/限速/
        防重码证据字段/上游登记无效/ref复用/ack/覆盖/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真查询0+真派发0+已销账0+真数未动+--query拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_precondition_2026_12_23 as _reg
OUT=HERE/"receipt-dispatch-registration-query-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-query-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried"]
FIELDS=["slip_no","step","index","expected_receipts","registrar","ruler","channel",
 "query_types","result_fields","registration_fingerprint","fingerprint"]
RESULT_FIELDS=["slip_no","step","index","expected_receipts","state","depends_on","fingerprint"]
QUERY_TYPES=["summary","detail","by-step","by-state"]
STATES=["unregistered","ready","registered-waiting-deps","completed"]
PAGE_MAX=10; RATE_MAX=60
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "registrar-liudi-s2-full-detail-commander-detail-summary-james-summary-only",
 "public-and-unknown-seat-blocked","types-summary-detail-by-step-by-state",
 "result-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence",
 "state-derived-from-register-gate-four-states",
 "page-max10-rate60-proposal","purpose-and-query-ref-required",
 "read-only-no-state-change-no-ack","night-offline-queue-no-detail",
 "duplicate-query-idempotent-ref-reuse-different-params-rejected",
 "query-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
def slips():
 out=[]
 for s in _reg.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"registrar":OPERATOR,"ruler":"commander",
   "channel":"mesh-repo-events","query_types":list(QUERY_TYPES),
   "result_fields":list(RESULT_FIELDS),"registration_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base); out.append(base)
 return out
def _states(entry):
 reg=list(entry.get("registered_steps") or []); done=set(entry.get("completed_steps") or [])
 spec={s["step"]:s for s in _reg.slips()}; out={}
 for step,s in spec.items():
  if step not in reg: out[step]="unregistered"
  elif step in done: out[step]="completed"
  elif all(d in done for d in s["depends_on"]): out[step]="ready"
  else: out[step]="registered-waiting-deps"
 return out
def _q(**kw):
 q={"seat":OPERATOR,"purpose":"receipt-dispatch-registration-query",
    "query_ref":"QRY-1","type":"summary"}; q.update(kw); return q
def query_gate(entry=None):
 e=entry or {}; q=dict(e.get("query") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(q.get(f) is None or q.get(f)=="" for f in ("seat","purpose","query_ref","type")):
  invalid.append("query-field-missing")
 seat=q.get("seat"); typ=q.get("type")
 if seat not in (OPERATOR,"commander","james"): invalid.append("seat-not-allowed")
 if typ not in QUERY_TYPES: invalid.append("type-invalid")
 if seat=="james" and typ!="summary": invalid.append("james-detail-blocked")
 spec={s["step"]:s for s in slips()}
 if typ=="by-step" and q.get("step") not in spec: invalid.append("unknown-step:"+str(q.get("step")))
 if typ=="by-state" and q.get("state") not in STATES: invalid.append("state-invalid:"+str(q.get("state")))
 page=q.get("page",1); page_size=q.get("page_size",PAGE_MAX)
 if not isinstance(page,int) or page<1: invalid.append("page-invalid")
 if not isinstance(page_size,int) or page_size<1 or page_size>PAGE_MAX: invalid.append("page-size-invalid")
 rate=q.get("rate",1)
 if not isinstance(rate,int) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in q.get("fields") or []:
  if f not in RESULT_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 # 上游登记闸真调用：登记条目本身无效则查询整拒
 up=_reg.register_gate({"registration":{"registrar":OPERATOR,"purpose":"query-upstream-check",
   "letter_ref":"QRY-UPSTREAM"},"registered_steps":e.get("registered_steps") or [],
   "completed_steps":e.get("completed_steps") or []})
 if not up["valid"]: invalid.append("upstream-registration-invalid")
 seen={p.get("query_ref"):p for p in e.get("prior_queries") or []}; dup=0
 if q.get("query_ref") in seen:
  if seen[q["query_ref"]]==q: dup=1
  else: invalid.append("query-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 states=_states(e)
 summary={st:sum(1 for v in states.values() if v==st) for st in STATES}
 rows=[]
 if not invalid and not queued and typ!="summary":
  sel=[s for s in slips() if typ=="detail"
       or (typ=="by-step" and s["step"]==q.get("step"))
       or (typ=="by-state" and states[s["step"]]==q.get("state"))]
  regspec={s["step"]:s for s in _reg.slips()}
  allrows=[{"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
    "expected_receipts":s["expected_receipts"],"state":states[s["step"]],
    "depends_on":regspec[s["step"]]["depends_on"],"fingerprint":s["fingerprint"]} for s in sel]
  rows=allrows[(page-1)*page_size:page*page_size]
  total=len(allrows)
 else:
  total=0 if typ!="summary" else len(spec)
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_queries":dup,
  "summary":summary if ok and not queued else {st:0 for st in STATES},
  "rows":rows,"total":total if ok and not queued else 0,
  "page":page,"page_size":page_size,
  "upstream_ready":up["ready"],"frontier":up["frontier"],
  "ack":False,"state_changed":False,"dispatched":0,"counted":0,"closed":0,
  "next_batch_unlocked":0,"invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]
 s["empty_summary"]=query_gate({"query":_q()})
 s["all_registered_summary"]=query_gate({"query":_q(),"registered_steps":allsteps})
 s["all_registered_detail_p1"]=query_gate({"query":_q(type="detail"),"registered_steps":allsteps})
 s["all_registered_detail_p2"]=query_gate({"query":_q(type="detail",page=2),"registered_steps":allsteps})
 s["all_complete_summary"]=query_gate({"query":_q(),"registered_steps":allsteps,"completed_steps":allsteps})
 s["by_state_ready"]=query_gate({"query":_q(type="by-state",state="ready"),"registered_steps":allsteps})
 s["by_state_unregistered"]=query_gate({"query":_q(type="by-state",state="unregistered")})
 s["by_step_dispatch"]=query_gate({"query":_q(type="by-step",step="dispatch"),"registered_steps":allsteps})
 s["frontier_complete_by_state_ready"]=query_gate({"query":_q(type="by-state",state="ready"),
   "registered_steps":allsteps,"completed_steps":["dispatch"]})
 s["commander_detail"]=query_gate({"query":_q(seat="commander",type="detail"),"registered_steps":allsteps})
 s["james_summary"]=query_gate({"query":_q(seat="james"),"registered_steps":allsteps})
 q=_q(type="detail"); s["duplicate_idempotent"]=query_gate({"query":q,"registered_steps":allsteps,"prior_queries":[dict(q)]})
 s["night_queued"]=query_gate({"query":_q(type="detail"),"registered_steps":allsteps,"night":True})
 s["offline_queued"]=query_gate({"query":_q(type="detail"),"registered_steps":allsteps,"offline":True})
 s["fields_subset"]=query_gate({"query":_q(type="detail",fields=["slip_no","state"]),"registered_steps":allsteps})
 s["james_detail"]=query_gate({"query":_q(seat="james",type="detail"),"registered_steps":allsteps})
 s["public_blocked"]=query_gate({"query":_q(seat="public")})
 s["unknown_seat"]=query_gate({"query":_q(seat="nobody")})
 s["purpose_missing"]=query_gate({"query":_q(purpose="")})
 s["type_invalid"]=query_gate({"query":_q(type="everything")})
 s["state_invalid"]=query_gate({"query":_q(type="by-state",state="bogus")})
 s["unknown_step"]=query_gate({"query":_q(type="by-step",step="bogus")})
 s["page_size_11"]=query_gate({"query":_q(type="detail",page_size=11),"registered_steps":allsteps})
 s["page_0"]=query_gate({"query":_q(type="detail",page=0),"registered_steps":allsteps})
 s["rate_61"]=query_gate({"query":_q(rate=61)})
 s["anti_dup_field"]=query_gate({"query":_q(type="detail",fields=["anti_dup_code"]),"registered_steps":allsteps})
 s["evidence_field"]=query_gate({"query":_q(type="detail",fields=["evidence"]),"registered_steps":allsteps})
 s["letter_ref_field"]=query_gate({"query":_q(type="detail",fields=["letter_ref"]),"registered_steps":allsteps})
 s["ref_reused"]=query_gate({"query":_q(type="detail",page=2),"registered_steps":allsteps,"prior_queries":[q]})
 s["upstream_invalid"]=query_gate({"query":_q(),"registered_steps":["bogus"]})
 s["ack_claim"]=query_gate({"query":_q(),"claimed_ack":True})
 s["overwrite_claim"]=query_gate({"query":_q(),"claimed_overwrite":True})
 s["credential_key"]=query_gate({"query":_q(),"credential":"x"})
 s["price_field"]=query_gate({"query":_q(),"price":1})
 s["closed_claim"]=query_gate({"query":_q(),"claimed_closed":True})
 s["commercial_claim"]=query_gate({"query":_q(),"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 up=json.loads((HERE/"receipt-dispatch-registration-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "result_fields":len(RESULT_FIELDS),"query_types":len(QUERY_TYPES),"states":len(STATES),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "registration_fingerprints_unique":len({x["registration_fingerprint"] for x in sl}),
  "page_max":PAGE_MAX,"rate_max":RATE_MAX,
  "upstream_match":up["totals"]["slips"]==13 and up["totals"]["expected_receipts"]==3793
    and up["totals"]["true_registered"]==0,
  "true_registered":0,"true_queried":0,"true_dispatched":0,"true_receipts":0,
  "counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"result_fields":RESULT_FIELDS,
    "query_types":QUERY_TYPES,"states":STATES,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"查询齐≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单11字段指纹13唯一钉登记指纹，预期回执3793封提案不与台账379封混计、台账外2封待裁，查席liudi-s2全量明细/指挥官明细+汇总/James只汇总，结果白名单7字段不带防重码与证据，状态四种由登记闸派生，单页10限速60提案，只读不改状态不产生ack，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-query-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=11 or t["gates"]!=12: b.append("shape")
 if t["result_fields"]!=7 or t["expected_receipts"]!=3793: b.append("whitelist-expected")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["registration_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_queried"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["empty_summary"]["summary"]["unregistered"]!=13: b.append("empty")
 a=sc["all_registered_summary"]["summary"]
 if a["ready"]!=1 or a["registered-waiting-deps"]!=12 or sc["all_registered_summary"]["closed"]!=0: b.append("all-registered")
 if len(sc["all_registered_detail_p1"]["rows"])!=10 or len(sc["all_registered_detail_p2"]["rows"])!=3: b.append("paging")
 if any(set(r)!=set(RESULT_FIELDS) for r in sc["all_registered_detail_p1"]["rows"]): b.append("row-whitelist")
 if sc["all_complete_summary"]["summary"]["completed"]!=13 or sc["all_complete_summary"]["closed"]!=0: b.append("all-complete")
 if [r["step"] for r in sc["by_state_ready"]["rows"]]!=["dispatch"]: b.append("by-state-ready")
 if sc["by_state_unregistered"]["total"]!=13: b.append("by-state-unregistered")
 if [r["step"] for r in sc["frontier_complete_by_state_ready"]["rows"]]!=["delivery"]: b.append("frontier-complete")
 if sc["duplicate_idempotent"]["dup_queries"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if not sc["james_summary"]["valid"] or sc["james_summary"]["rows"]: b.append("james-summary")
 for k in ("james_detail","public_blocked","unknown_seat","purpose_missing","type_invalid",
           "state_invalid","unknown_step","page_size_11","page_0","rate_61","anti_dup_field",
           "evidence_field","letter_ref_field","ref_reused","upstream_invalid","ack_claim",
           "overwrite_claim","credential_key","price_field","closed_claim","commercial_claim"):
  if not sc[k]["invalid"] or sc[k]["valid"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--query","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock")):
  print("拒绝：只读本地不真查询不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记查询前置包（未发送）\n\n13单逐单11字段指纹13唯一钉登记指纹，预期回执3793封提案，白名单7字段，单页10限速60，真登记0真查询0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
