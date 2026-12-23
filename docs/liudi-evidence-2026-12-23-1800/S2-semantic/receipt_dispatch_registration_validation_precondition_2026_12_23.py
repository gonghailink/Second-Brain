#!/usr/bin/env python3
"""语义派单登记校验前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记比对只判两切点状态差分，登记快照只判单一切点
钉版，登记查询只判逐查——13单登记候选记录校验面无一处实算：谁提谁批、
候选记录逐字段（单号/步/序号/预期/状态/命名空间/提案席/指纹）与规格对版、
缺字段/多余字段/类型错（布尔冒充整数）/预期漂移/指纹漂移逐单具名、错误
逐单聚合不首错即停、呈递错误计数钉版、完成步须成前缀、缺单部分校验、
原因白名单、须通知不静默校验、夜里离线、幂等、校验≠已校验落账≠已登记
≠已销账（同名件0、开关账「语义派单登记校验」命中0）。
本包真调用上游比对件slips与通知件状态派生聚合，不复制比对/快照/查询/登记
判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖不首抓不弹卡
不售卖不收费不删除不真校验落账，商用升James price=null。
接口卡五栏：
 输入 登记13单+校验条目SIM（提案席/批准席/批准/批准信/受众/用途/
        validation_ref/类型/单集/候选记录/原因/通知/呈递指纹/呈递错误计数/
        字段/限速）；
 输出 13单校验规格/校验行/错误清单/错误计数/汇总/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/原因非法/单集空未知重复超限/记录缺失重复未知/
        字段缺失多余/类型错/单号序号预期状态命名空间提案席指纹漂移/完成非前缀/
        错误计数漂移/汇总带单/静默校验/防重码证据字段/上游登记无效/ref复用/
        限速/ack/已校验宣称/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真校验0+真派发0+已销账0+真数未动+--validate拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_compare_precondition_2026_12_23 as _cmp
_ntf=_cmp._ntf
OUT=HERE/"receipt-dispatch-registration-validation-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-validation-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; NAMESPACE="semantic-receipt-registration"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred","transferred","merged","split","cloned","archived","recovered","restored","snapshotted","captured","compared","diffed","validated","verified"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "validation_modes","record_fields","cut_states","payload_fields",
 "compare_fingerprint","fingerprint","validation_fingerprint"]
RECORD_FIELDS=["slip_no","step","index","expected_receipts","state","namespace","proposer","fingerprint"]
PAYLOAD_FIELDS=["slip_no","step","index","state","verdict","error_count","fingerprint"]
VA_TYPES=["detail","summary"]; MODES=["record-validation"]
REASONS=["pre-registration-check","audit-validation","drift-check","commander-order"]
EVENTS=list(_cmp.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "candidate-record-8-fields-exact-missing-extra-fields-named-per-slip",
 "per-field-match-slip-no-step-index-expected-state-namespace-proposer-fingerprint-drift-named",
 "strict-types-bool-not-int-expected-index-positive-int",
 "errors-aggregated-per-slip-not-first-error-stop-presented-error-count-pinned",
 "completed-steps-form-prefix-non-prefix-named",
 "reason-whitelist-4-pre-registration-check-audit-validation-drift-check-commander-order",
 "notice-required-no-silent-validation-partial-validation-marked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-purpose-validation-ref-batch13-rate10-night-offline-queue",
 "validation-ne-validated-ne-compared-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _cmp.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","validation_modes":list(MODES),
   "record_fields":list(RECORD_FIELDS),"cut_states":list(EVENTS),
   "payload_fields":list(PAYLOAD_FIELDS),
   "compare_fingerprint":s["compare_fingerprint"]}
  base["fingerprint"]=_fp(base)
  base["validation_fingerprint"]=_fp({"step":s["step"],"fp":base["fingerprint"],"mode":"record-validation"})
  out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _record(spec,step,state="completed"):
 s=spec[step]
 return {"slip_no":s["slip_no"],"step":step,"index":s["index"],
  "expected_receipts":s["expected_receipts"],"state":state,
  "namespace":NAMESPACE,"proposer":OPERATOR,"fingerprint":s["fingerprint"]}
def _records(state="completed",steps=None):
 spec={x["step"]:x for x in slips()}
 return [_record(spec,st,state) for st in (steps or [x["step"] for x in slips()])]
def _check(spec,scope,records):
 errors=[]; by={}
 if not isinstance(records,list): return ["records-invalid"],by
 for r in records:
  if not isinstance(r,dict): errors.append("record-not-object"); continue
  st=r.get("step")
  if st not in spec: errors.append("record-unknown-step:"+str(st)); continue
  if st in by: errors.append("record-duplicate:"+st)
  by[st]=r
 for st in scope:
  if st not in by: errors.append("record-missing:"+st)
 for st in by:
  if st not in scope: errors.append("record-out-of-scope:"+st)
 for st in sorted(by,key=lambda x:spec[x]["index"]):
  r=by[st]; s=spec[st]
  for f in RECORD_FIELDS:
   if f not in r: errors.append(st+":field-missing:"+f)
  for f in r:
   if f not in RECORD_FIELDS: errors.append(st+":field-extra:"+str(f))
  if "slip_no" in r and r["slip_no"]!=s["slip_no"]: errors.append(st+":slip-no-drift")
  for f in ("index","expected_receipts"):
   if f in r:
    if not isinstance(r[f],int) or isinstance(r[f],bool): errors.append(st+":"+f+"-type-invalid")
    elif r[f]!=s[f]: errors.append(st+":"+f+"-drift")
  if "state" in r and r["state"] not in EVENTS: errors.append(st+":state-invalid")
  if "namespace" in r and r["namespace"]!=NAMESPACE: errors.append(st+":namespace-drift")
  if "proposer" in r and r["proposer"]!=OPERATOR: errors.append(st+":proposer-drift")
  if "fingerprint" in r and r["fingerprint"]!=s["fingerprint"]: errors.append(st+":fingerprint-drift")
 done=[st for st in scope if by.get(st,{}).get("state")=="completed"]
 if done:
  idx=sorted(spec[st]["index"] for st in done)
  scope_idx=sorted(spec[st]["index"] for st in scope)
  if idx!=scope_idx[:len(idx)]:
   for st in done:
    if any(spec[o]["index"]<spec[st]["index"] and by.get(o,{}).get("state")!="completed" for o in scope):
     errors.append(st+":completed-not-prefix")
 return sorted(set(errors)),by
def _u(**kw):
 steps=[x["step"] for x in slips()]
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-validation","validation_ref":"VAL-1",
    "type":"detail","steps":steps,"mode":"record-validation",
    "records":_records(),"reason":"pre-registration-check","notice":True}
 u.update(kw); return u
def validation_gate(entry=None):
 e=entry or {}; n=dict(e.get("validation") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_compared","claimed_validated","claimed_verified"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "validation_ref","type","mode","reason")):
  invalid.append("validation-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("validation_ref"):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in VA_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in VA_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 if n.get("mode") not in (None,"") and n.get("mode") not in MODES:
  invalid.append("mode-not-allowed:"+str(n.get("mode")))
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-validation")
 spec={s["step"]:s for s in slips()}
 steps=list(n.get("steps") or [])
 states,upstream_ok=_ntf._states(e)
 if not upstream_ok or len(states)!=13: invalid.append("upstream-registration-invalid")
 if typ=="detail":
  if not steps: invalid.append("steps-empty")
  if len(steps)>BATCH_MAX: invalid.append("steps-batch-exceeded")
  if len(set(steps))!=len(steps): invalid.append("step-duplicate")
  for st in steps:
   if st not in spec: invalid.append("unknown-step:"+str(st))
 if typ=="summary" and steps: invalid.append("summary-with-steps")
 scope=[st for st in (steps if typ=="detail" else list(spec)) if st in spec]
 errors,by=_check(spec,scope,n.get("records"))
 presented=n.get("presented_fingerprints") or {}
 if not isinstance(presented,dict): invalid.append("presented-fingerprints-invalid")
 else:
  for st,fp in presented.items():
   if st not in spec: invalid.append("presented-unknown-step:"+str(st))
   elif fp!=spec[st]["fingerprint"]: invalid.append("fingerprint-drift:"+str(st))
 pec=n.get("presented_error_count")
 if pec is not None and pec!=len(errors): invalid.append("error-count-drift")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 rate=n.get("rate",1)
 if not _int(rate) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in n.get("fields") or []:
  if f not in PAYLOAD_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("validation_ref"):p for p in prior_entries}; dup=0
 if n.get("validation_ref") in seen:
  if seen[n["validation_ref"]]==n: dup=1
  else: invalid.append("validation-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 ok=not invalid and not errors
 rows=[]
 if ok and not queued and typ=="detail":
  for st in sorted(scope,key=lambda x:spec[x]["index"]):
   s=spec[st]
   rows.append({"slip_no":s["slip_no"],"step":st,"index":s["index"],
    "state":by[st]["state"],"verdict":"valid","error_count":0,
    "fingerprint":s["validation_fingerprint"]})
 return {"valid":bool(ok),"queued":queued and ok,"dup_validations":dup,
  "errors":errors,"error_count":len(errors),
  "rows":rows,"matched_count":len(rows),
  "validate_now":len(rows),
  "partial_validation":bool(ok and typ=="detail" and 0<len(scope)<13),
  "ack":False,"state_changed":False,"validation_done":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def _mut(step,**kw):
 recs=_records()
 for r in recs:
  if r["step"]==step: r.update(kw)
 return recs
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]
 spec={x["step"]:x for x in slips()}
 done={"registered_steps":allsteps,"completed_steps":allsteps}
 s["all_valid"]=validation_gate({"validation":_u(),**done})
 s["unregistered_valid"]=validation_gate({"validation":_u(records=_records("unregistered")),**done})
 s["frontier2"]=validation_gate({"validation":_u(steps=allsteps[:2],records=_records(steps=allsteps[:2])),**done})
 s["partial3"]=validation_gate({"validation":_u(steps=allsteps[:3],records=_records(steps=allsteps[:3])),**done})
 s["commander_summary"]=validation_gate({"validation":_u(type="summary",steps=[]),**done})
 s["james_summary"]=validation_gate({"validation":_u(target="james",type="summary",steps=[]),**done})
 s["peer_summary"]=validation_gate({"validation":_u(target="liudi-s1",type="summary",steps=[]),**done})
 s["fields_subset"]=validation_gate({"validation":_u(fields=["step","verdict"]),**done})
 s["audit_reason"]=validation_gate({"validation":_u(reason="audit-validation"),**done})
 s["drift_reason"]=validation_gate({"validation":_u(reason="drift-check"),**done})
 s["commander_order_reason"]=validation_gate({"validation":_u(reason="commander-order"),**done})
 s["presented_fingerprints_ok"]=validation_gate({"validation":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**done})
 s["presented_error_count_ok"]=validation_gate({"validation":_u(presented_error_count=0),**done})
 s["rate_boundary"]=validation_gate({"validation":_u(rate=10),**done})
 n=_u(); s["duplicate_idempotent"]=validation_gate({"validation":n,**done,"prior_entries":[dict(n)]})
 s["night_queued"]=validation_gate({"validation":_u(),**done,"night":True})
 s["offline_queued"]=validation_gate({"validation":_u(),**done,"offline":True})
 # record errors: aggregated, named, whole batch invalid, rows empty
 s["slip_no_drift"]=validation_gate({"validation":_u(records=_mut("dispatch",slip_no="S2-ORD-R99")),**done})
 s["index_drift"]=validation_gate({"validation":_u(records=_mut("delivery",index=9)),**done})
 s["expected_drift"]=validation_gate({"validation":_u(records=_mut("delivery",expected_receipts=378)),**done})
 s["expected_bool"]=validation_gate({"validation":_u(records=_mut("delivery",expected_receipts=True)),**done})
 s["state_invalid"]=validation_gate({"validation":_u(records=_mut("query",state="done-ish")),**done})
 s["namespace_drift"]=validation_gate({"validation":_u(records=_mut("query",namespace="other")),**done})
 s["proposer_drift"]=validation_gate({"validation":_u(records=_mut("query",proposer="commander")),**done})
 s["record_fingerprint_drift"]=validation_gate({"validation":_u(records=_mut("audit",fingerprint="deadbeef0000")),**done})
 recs=_records(); del recs[0]["state"]
 s["field_missing"]=validation_gate({"validation":_u(records=recs),**done})
 recs=_records(); recs[0]["anti_dup_code"]="x"
 s["field_extra"]=validation_gate({"validation":_u(records=recs),**done})
 s["record_missing"]=validation_gate({"validation":_u(records=_records(steps=allsteps[1:])),**done})
 s["record_duplicate"]=validation_gate({"validation":_u(records=_records()+[_record(spec,"dispatch")]),**done})
 s["record_unknown"]=validation_gate({"validation":_u(records=_records()+[{"step":"bogus"}]),**done})
 recs=_records("unregistered"); recs[5]["state"]="completed"
 s["completed_not_prefix"]=validation_gate({"validation":_u(records=recs),**done})
 recs=_records("unregistered")
 for r in recs:
  if r["step"]=="dispatch": r["slip_no"]="X"
  if r["step"]=="query": r["state"]="bad"
  if r["step"]=="audit": r["expected_receipts"]=1
 s["multi_error_aggregated"]=validation_gate({"validation":_u(records=recs,presented_error_count=3),**done})
 s["error_count_drift"]=validation_gate({"validation":_u(records=_mut("dispatch",slip_no="X"),presented_error_count=0),**done})
 # gate blocks
 s["james_detail"]=validation_gate({"validation":_u(target="james"),**done})
 s["peer_detail"]=validation_gate({"validation":_u(target="liudi-s3"),**done})
 s["public_blocked"]=validation_gate({"validation":_u(target="public",type="summary",steps=[]),**done})
 s["unknown_target"]=validation_gate({"validation":_u(target="nobody",type="summary",steps=[]),**done})
 s["proposer_wrong"]=validation_gate({"validation":_u(proposer="commander"),**done})
 s["approver_james"]=validation_gate({"validation":_u(approver="james"),**done})
 s["approver_self"]=validation_gate({"validation":_u(approver=OPERATOR),**done})
 s["approval_conditional"]=validation_gate({"validation":_u(approval="approve-with-conditions"),**done})
 s["approval_rejected"]=validation_gate({"validation":_u(approval="reject"),**done})
 s["approval_ref_reuse"]=validation_gate({"validation":_u(approval_ref="VAL-1"),**done})
 s["purpose_missing"]=validation_gate({"validation":_u(purpose=""),**done})
 s["type_invalid"]=validation_gate({"validation":_u(type="everything"),**done})
 s["mode_invalid"]=validation_gate({"validation":_u(mode="fuzzy"),**done})
 s["reason_invalid"]=validation_gate({"validation":_u(reason="whim"),**done})
 s["reason_missing"]=validation_gate({"validation":_u(reason=""),**done})
 s["steps_empty"]=validation_gate({"validation":_u(steps=[]),**done})
 s["step_unknown"]=validation_gate({"validation":_u(steps=["bogus"]),**done})
 s["step_duplicate"]=validation_gate({"validation":_u(steps=allsteps+["dispatch"]),**done})
 s["batch_exceeded"]=validation_gate({"validation":_u(steps=allsteps*2),**done})
 s["summary_with_steps"]=validation_gate({"validation":_u(type="summary"),**done})
 s["fingerprint_drift"]=validation_gate({"validation":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**done})
 s["silent_validation"]=validation_gate({"validation":_u(notice=False),**done})
 s["anti_dup_field"]=validation_gate({"validation":_u(fields=["anti_dup_code"]),**done})
 s["evidence_field"]=validation_gate({"validation":_u(fields=["evidence"]),**done})
 s["letter_ref_field"]=validation_gate({"validation":_u(fields=["letter_ref"]),**done})
 s["rate_11"]=validation_gate({"validation":_u(rate=11),**done})
 s["ref_reused"]=validation_gate({"validation":_u(steps=allsteps[:3],records=_records(steps=allsteps[:3])),**done,"prior_entries":[n]})
 s["upstream_invalid"]=validation_gate({"validation":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=validation_gate({"validation":_u(),**done,"claimed_ack":True})
 s["validated_claim"]=validation_gate({"validation":_u(),**done,"claimed_validated":True})
 s["overwrite_claim"]=validation_gate({"validation":_u(),**done,"claimed_overwrite":True})
 s["delete_claim"]=validation_gate({"validation":_u(),**done,"claimed_deleted":True})
 s["credential_key"]=validation_gate({"validation":_u(),**done,"credential":"x"})
 s["price_field"]=validation_gate({"validation":_u(),**done,"price":1})
 s["closed_claim"]=validation_gate({"validation":_u(),**done,"claimed_closed":True})
 s["commercial_claim"]=validation_gate({"validation":_u(),**done,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 cp=json.loads((HERE/"receipt-dispatch-registration-compare-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"record_fields":len(RECORD_FIELDS),
  "validation_types":len(VA_TYPES),"modes":len(MODES),"reasons":len(REASONS),
  "cut_states":len(EVENTS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "compare_fingerprints_unique":len({x["compare_fingerprint"] for x in sl}),
  "validation_fingerprints_unique":len({x["validation_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,
  "upstream_match":cp["totals"]["slips"]==13 and cp["totals"]["expected_receipts"]==3793
    and cp["totals"]["true_registered"]==0 and cp["totals"]["true_compared"]==0,
  "true_registered":0,"true_validated":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "record_fields":RECORD_FIELDS,"validation_types":VA_TYPES,"modes":MODES,
    "reasons":REASONS,"cut_states":EVENTS,"namespace":NAMESPACE,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"校验齐≠已校验落账≠已比对≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段校验/比对指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，候选记录8字段逐字段对版、缺多字段类型错预期指纹漂移逐单具名，错误逐单聚合不首错即停、呈递错误计数对版，完成步须成前缀，原因白名单4种，须通知不静默校验，缺单partialValidation，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-validation-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "mode_invalid","reason_invalid","reason_missing","steps_empty","step_unknown",
 "step_duplicate","batch_exceeded","summary_with_steps","fingerprint_drift",
 "silent_validation","anti_dup_field","evidence_field","letter_ref_field",
 "rate_11","ref_reused","upstream_invalid","ack_claim","validated_claim",
 "overwrite_claim","delete_claim","credential_key","price_field","closed_claim",
 "commercial_claim")
ERRORED=("slip_no_drift","index_drift","expected_drift","expected_bool",
 "state_invalid","namespace_drift","proposer_drift","record_fingerprint_drift",
 "field_missing","field_extra","record_missing","record_duplicate",
 "record_unknown","completed_not_prefix","multi_error_aggregated","error_count_drift")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["record_fields"]!=8 or t["expected_receipts"]!=3793: b.append("payload-record-expected")
 if t["modes"]!=1 or t["reasons"]!=4 or t["cut_states"]!=4: b.append("modes-reasons-states")
 if (t["batch_max"],t["rate_max"])!=(13,10): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["compare_fingerprints_unique"]!=13 or t["validation_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_validated"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 a=sc["all_valid"]
 if len(a["rows"])!=13 or a["error_count"]!=0 or a["validate_now"]!=13: b.append("all-valid")
 if any(r["verdict"]!="valid" or r["error_count"]!=0 for r in a["rows"]): b.append("verdict")
 if len({r["fingerprint"] for r in a["rows"]})!=13: b.append("validation-fp-unique")
 if a["validation_done"] or a["closed"]!=0 or a["next_batch_unlocked"]!=0: b.append("all-not-validated")
 if len(sc["unregistered_valid"]["rows"])!=13: b.append("unregistered-valid")
 if len(sc["frontier2"]["rows"])!=2 or not sc["frontier2"]["partial_validation"]: b.append("frontier2")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_validation"]: b.append("partial3")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in a["rows"]): b.append("row-whitelist")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "audit_reason","drift_reason","commander_order_reason",
           "presented_fingerprints_ok","presented_error_count_ok","rate_boundary"):
  if not sc[k]["valid"] or sc[k]["validation_done"]: b.append(k)
 if sc["james_summary"]["rows"] or sc["james_summary"]["error_count"]!=0: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_validations"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if sc["multi_error_aggregated"]["error_count"]!=3: b.append("multi-error")
 if any(x["ack"] or x["state_changed"] or x["validation_done"] for x in d["scenes"]): b.append("no-ack-validation")
 for k in ERRORED:
  if sc[k]["valid"] or sc[k]["rows"] or sc[k]["error_count"]<1: b.append(k)
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--validate","--verify","--compare","--diff","--snapshot","--capture","--recover","--restore","--archive","--clone","--split","--merge","--transfer","--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture-lake","--lake","--show-card","--confirm","--deliver","--return","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真校验落账不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记校验前置包（未发送）\n\n13单逐单13字段校验/比对指纹各13唯一，预期回执3793封提案，候选记录8字段逐字段对版、错误逐单聚合不首错即停、呈递错误计数对版、完成步须成前缀、原因白名单4种、须通知，载荷白名单7字段，真登记0真校验0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
