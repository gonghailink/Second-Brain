#!/usr/bin/env python3
"""语义派单登记比对前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记快照只判单一切点状态钉版，登记恢复只判从已完成
归档恢复，登记查询只判逐查——13单登记两切点比对面无一处实算：谁提谁批、
基线与候选逐单状态差分怎样分类（进展/回退/不变）、回退（已完成退回未登记）
怎样具名不静默、完成预期增量怎样算不双计、呈递差分计数与实算漂移怎样检出、
同一切点自比冒充进展怎样挡、基线候选引用复用、缺状态/未知单/非法状态、
原因白名单、须通知不静默比对、指纹钉版、缺单部分比对、夜里离线、幂等、
比对≠已比对落账≠已登记≠已销账（同名件0、开关账「语义派单登记比对」命中0；
semantic-result-compare-bench判结果比对台，不混）。
本包真调用上游快照件slips与通知件状态派生聚合，不复制快照/恢复/查询/登记
判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖不首抓不弹卡
不售卖不收费不删除不真比对落账，商用升James price=null。
接口卡五栏：
 输入 登记13单+比对条目SIM（提案席/批准席/批准/批准信/受众/用途/compare_ref/
        类型/单集/基线状态/候选状态/基线引用/候选引用/原因/通知/
        呈递指纹/呈递差分/字段/限速）；
 输出 13单比对规格/差分行/差分计数/完成预期增量/汇总/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/原因非法/单集空未知重复超限/基线候选同引用/
        状态缺失未知非法/差分漂移/汇总带单/静默比对/指纹漂移/防重码证据字段/
        上游登记无效/ref复用/限速/ack/已比对宣称/进展宣称无变化/无回退宣称
        有回退/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真比对0+真派发0+已销账0+真数未动+--compare拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_snapshot_precondition_2026_12_23 as _snp
_ntf=_snp._ntf
OUT=HERE/"receipt-dispatch-registration-compare-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-compare-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred","transferred","merged","split","cloned","archived","recovered","restored","snapshotted","captured","compared","diffed"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "compare_modes","transitions","cut_states","payload_fields",
 "snapshot_fingerprint","fingerprint","compare_fingerprint"]
PAYLOAD_FIELDS=["slip_no","step","index","baseline_state","candidate_state","transition","fingerprint"]
CM_TYPES=["detail","summary"]
MODES=["state-diff"]
TRANSITIONS=["progress","regression","unchanged"]
REASONS=["progress-check","regression-check","audit-compare","commander-order"]
EVENTS=list(_ntf.EVENTS)
RANK={s:i for i,s in enumerate(EVENTS)}
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "baseline-candidate-refs-distinct-same-cut-self-compare-blocked",
 "per-slip-state-diff-progress-regression-unchanged-by-rank-regression-named-not-silent",
 "completed-expected-delta-candidate-minus-baseline-no-double-count",
 "presented-diff-counts-pinned-drift-rejected-before-compare",
 "missing-unknown-invalid-state-named-per-slip",
 "reason-whitelist-4-progress-check-regression-check-audit-compare-commander-order",
 "notice-required-no-silent-compare-partial-compare-marked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-purpose-compare-ref-batch13-rate10-night-offline-queue",
 "compare-ne-compared-ne-snapshotted-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _snp.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","compare_modes":list(MODES),
   "transitions":list(TRANSITIONS),"cut_states":list(EVENTS),
   "payload_fields":list(PAYLOAD_FIELDS),
   "snapshot_fingerprint":s["snapshot_fingerprint"]}
  base["fingerprint"]=_fp(base)
  base["compare_fingerprint"]=_fp({"step":s["step"],"fp":base["fingerprint"],"mode":"state-diff"})
  out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _diff(spec,steps,base,cand):
 rows=[]; counts={"progress":0,"regression":0,"unchanged":0}
 be=ce=0
 for st in sorted(steps,key=lambda x:spec[x]["index"]):
  b,c=base.get(st),cand.get(st)
  tr="progress" if RANK[c]>RANK[b] else "regression" if RANK[c]<RANK[b] else "unchanged"
  counts[tr]+=1
  if b=="completed": be+=spec[st]["expected_receipts"]
  if c=="completed": ce+=spec[st]["expected_receipts"]
  rows.append({"slip_no":spec[st]["slip_no"],"step":st,"index":spec[st]["index"],
   "baseline_state":b,"candidate_state":c,"transition":tr,
   "fingerprint":spec[st]["compare_fingerprint"]})
 return rows,{**counts,"changed":counts["progress"]+counts["regression"],
  "baseline_completed_expected":be,"candidate_completed_expected":ce,
  "completed_expected_delta":ce-be}
def _all(state): return {x["step"]:state for x in slips()}
def _u(**kw):
 steps=[x["step"] for x in slips()]
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-compare","compare_ref":"CMP-1",
    "type":"detail","steps":steps,"mode":"state-diff",
    "baseline_ref":"CUT-BASE","candidate_ref":"CUT-CAND",
    "baseline_states":_all("unregistered"),"candidate_states":_all("completed"),
    "reason":"progress-check","notice":True}
 u.update(kw); return u
def compare_gate(entry=None):
 e=entry or {}; n=dict(e.get("compare") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_snapshotted","claimed_compared","claimed_diffed"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "compare_ref","type","mode","baseline_ref","candidate_ref","reason")):
  invalid.append("compare-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("compare_ref"):
  invalid.append("approval-ref-reused")
 if n.get("baseline_ref") and n.get("baseline_ref")==n.get("candidate_ref"):
  invalid.append("same-cut-self-compare")
 if n.get("baseline_ref")==n.get("compare_ref") or n.get("candidate_ref")==n.get("compare_ref"):
  invalid.append("cut-ref-reused-compare-ref")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in CM_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in CM_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 if n.get("mode") not in (None,"") and n.get("mode") not in MODES:
  invalid.append("mode-not-allowed:"+str(n.get("mode")))
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-compare")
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
 base=n.get("baseline_states"); cand=n.get("candidate_states")
 for label,d in (("baseline",base),("candidate",cand)):
  if not isinstance(d,dict): invalid.append(label+"-states-invalid"); continue
  for st,v in d.items():
   if st not in spec: invalid.append(label+"-unknown-step:"+str(st))
   elif v not in EVENTS: invalid.append(label+"-state-invalid:"+str(st))
  for st in scope:
   if st not in d: invalid.append(label+"-state-missing:"+str(st))
 presented=n.get("presented_fingerprints") or {}
 if not isinstance(presented,dict): invalid.append("presented-fingerprints-invalid")
 else:
  for st,fp in presented.items():
   if st not in spec: invalid.append("presented-unknown-step:"+str(st))
   elif fp!=spec[st]["fingerprint"]: invalid.append("fingerprint-drift:"+str(st))
 rows=[]; diff=None
 if isinstance(base,dict) and isinstance(cand,dict) and all(
     base.get(st) in EVENTS and cand.get(st) in EVENTS for st in scope):
  rows,diff=_diff(spec,scope,base,cand)
 pd=n.get("presented_diff")
 if pd is not None:
  if not isinstance(pd,dict) or diff is None: invalid.append("presented-diff-invalid")
  else:
   for k in ("progress","regression","unchanged","changed","completed_expected_delta"):
    if pd.get(k)!=diff[k]: invalid.append("diff-drift:"+k)
 if diff is not None:
  if e.get("claimed_progress") and diff["progress"]==0: invalid.append("claimed-progress-no-change")
  if e.get("claimed_no_regression") and diff["regression"]>0: invalid.append("claimed-no-regression-but-regression")
  if e.get("claimed_identical") and diff["changed"]>0: invalid.append("claimed-identical-but-changed")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 rate=n.get("rate",1)
 if not _int(rate) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in n.get("fields") or []:
  if f not in PAYLOAD_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("compare_ref"):p for p in prior_entries}; dup=0
 if n.get("compare_ref") in seen:
  if seen[n["compare_ref"]]==n: dup=1
  else: invalid.append("compare-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 ok=not invalid
 if not ok or queued or typ!="detail": rows=[]
 return {"valid":bool(ok),"queued":queued and ok,"dup_compares":dup,
  "diff":diff if ok and not queued else None,
  "rows":rows,"matched_count":len(rows),
  "partial_compare":bool(ok and typ=="detail" and 0<len(scope)<13),
  "ack":False,"state_changed":False,"compare_done":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]
 spec={x["step"]:x for x in slips()}
 done={"registered_steps":allsteps,"completed_steps":allsteps}
 reg=_all("registered-waiting-deps"); reg["dispatch"]="ready"
 s["all_progress"]=compare_gate({"compare":_u(),**done})
 s["identical"]=compare_gate({"compare":_u(candidate_states=_all("unregistered")),**done})
 s["all_regression"]=compare_gate({"compare":_u(baseline_states=_all("completed"),candidate_states=_all("unregistered"),reason="regression-check"),**done})
 mixed=_all("completed"); mixed["dispatch"]="unregistered"; mixed["delivery"]="ready"
 s["mixed"]=compare_gate({"compare":_u(baseline_states=reg,candidate_states=mixed),**done})
 s["frontier2"]=compare_gate({"compare":_u(steps=allsteps[:2]),**done})
 s["partial3"]=compare_gate({"compare":_u(steps=allsteps[:3]),**done})
 s["commander_summary"]=compare_gate({"compare":_u(type="summary",steps=[]),**done})
 s["james_summary"]=compare_gate({"compare":_u(target="james",type="summary",steps=[]),**done})
 s["peer_summary"]=compare_gate({"compare":_u(target="liudi-s1",type="summary",steps=[]),**done})
 s["fields_subset"]=compare_gate({"compare":_u(fields=["step","transition"]),**done})
 s["commander_order_reason"]=compare_gate({"compare":_u(reason="commander-order"),**done})
 s["audit_reason"]=compare_gate({"compare":_u(reason="audit-compare"),**done})
 s["presented_fingerprints_ok"]=compare_gate({"compare":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**done})
 _,d=_diff(spec,allsteps,_all("unregistered"),_all("completed"))
 s["presented_diff_ok"]=compare_gate({"compare":_u(presented_diff={k:d[k] for k in ("progress","regression","unchanged","changed","completed_expected_delta")}),**done})
 s["rate_boundary"]=compare_gate({"compare":_u(rate=10),**done})
 s["claimed_progress_true"]=compare_gate({"compare":_u(),**done,"claimed_progress":True})
 s["claimed_no_regression_true"]=compare_gate({"compare":_u(),**done,"claimed_no_regression":True})
 n=_u(); s["duplicate_idempotent"]=compare_gate({"compare":n,**done,"prior_entries":[dict(n)]})
 s["night_queued"]=compare_gate({"compare":_u(),**done,"night":True})
 s["offline_queued"]=compare_gate({"compare":_u(),**done,"offline":True})
 s["james_detail"]=compare_gate({"compare":_u(target="james"),**done})
 s["peer_detail"]=compare_gate({"compare":_u(target="liudi-s3"),**done})
 s["public_blocked"]=compare_gate({"compare":_u(target="public",type="summary",steps=[]),**done})
 s["unknown_target"]=compare_gate({"compare":_u(target="nobody",type="summary",steps=[]),**done})
 s["proposer_wrong"]=compare_gate({"compare":_u(proposer="commander"),**done})
 s["approver_james"]=compare_gate({"compare":_u(approver="james"),**done})
 s["approver_self"]=compare_gate({"compare":_u(approver=OPERATOR),**done})
 s["approval_conditional"]=compare_gate({"compare":_u(approval="approve-with-conditions"),**done})
 s["approval_rejected"]=compare_gate({"compare":_u(approval="reject"),**done})
 s["approval_ref_reuse"]=compare_gate({"compare":_u(approval_ref="CMP-1"),**done})
 s["same_cut"]=compare_gate({"compare":_u(candidate_ref="CUT-BASE"),**done})
 s["cut_ref_reuse"]=compare_gate({"compare":_u(baseline_ref="CMP-1"),**done})
 s["purpose_missing"]=compare_gate({"compare":_u(purpose=""),**done})
 s["type_invalid"]=compare_gate({"compare":_u(type="everything"),**done})
 s["mode_invalid"]=compare_gate({"compare":_u(mode="fuzzy"),**done})
 s["reason_invalid"]=compare_gate({"compare":_u(reason="whim"),**done})
 s["reason_missing"]=compare_gate({"compare":_u(reason=""),**done})
 s["steps_empty"]=compare_gate({"compare":_u(steps=[]),**done})
 s["step_unknown"]=compare_gate({"compare":_u(steps=["bogus"]),**done})
 s["step_duplicate"]=compare_gate({"compare":_u(steps=allsteps+["dispatch"]),**done})
 s["batch_exceeded"]=compare_gate({"compare":_u(steps=allsteps*2),**done})
 s["summary_with_steps"]=compare_gate({"compare":_u(type="summary"),**done})
 b=_all("unregistered"); del b["dispatch"]
 s["baseline_missing"]=compare_gate({"compare":_u(baseline_states=b),**done})
 c=_all("completed"); del c["query"]
 s["candidate_missing"]=compare_gate({"compare":_u(candidate_states=c),**done})
 b2=_all("unregistered"); b2["bogus"]="ready"
 s["baseline_unknown"]=compare_gate({"compare":_u(baseline_states=b2),**done})
 c2=_all("completed"); c2["dispatch"]="done-ish"
 s["candidate_invalid_state"]=compare_gate({"compare":_u(candidate_states=c2),**done})
 s["diff_progress_drift"]=compare_gate({"compare":_u(presented_diff={"progress":12,"regression":0,"unchanged":0,"changed":13,"completed_expected_delta":3793}),**done})
 s["diff_delta_drift"]=compare_gate({"compare":_u(presented_diff={"progress":13,"regression":0,"unchanged":0,"changed":13,"completed_expected_delta":379}),**done})
 s["fingerprint_drift"]=compare_gate({"compare":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**done})
 s["silent_compare"]=compare_gate({"compare":_u(notice=False),**done})
 s["anti_dup_field"]=compare_gate({"compare":_u(fields=["anti_dup_code"]),**done})
 s["evidence_field"]=compare_gate({"compare":_u(fields=["evidence"]),**done})
 s["letter_ref_field"]=compare_gate({"compare":_u(fields=["letter_ref"]),**done})
 s["rate_11"]=compare_gate({"compare":_u(rate=11),**done})
 s["ref_reused"]=compare_gate({"compare":_u(steps=allsteps[:3]),**done,"prior_entries":[n]})
 s["upstream_invalid"]=compare_gate({"compare":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=compare_gate({"compare":_u(),**done,"claimed_ack":True})
 s["compared_claim"]=compare_gate({"compare":_u(),**done,"claimed_compared":True})
 s["claimed_progress_false"]=compare_gate({"compare":_u(candidate_states=_all("unregistered")),**done,"claimed_progress":True})
 s["claimed_no_regression_false"]=compare_gate({"compare":_u(baseline_states=_all("completed"),candidate_states=_all("unregistered")),**done,"claimed_no_regression":True})
 s["claimed_identical_false"]=compare_gate({"compare":_u(),**done,"claimed_identical":True})
 s["overwrite_claim"]=compare_gate({"compare":_u(),**done,"claimed_overwrite":True})
 s["delete_claim"]=compare_gate({"compare":_u(),**done,"claimed_deleted":True})
 s["credential_key"]=compare_gate({"compare":_u(),**done,"credential":"x"})
 s["price_field"]=compare_gate({"compare":_u(),**done,"price":1})
 s["closed_claim"]=compare_gate({"compare":_u(),**done,"claimed_closed":True})
 s["commercial_claim"]=compare_gate({"compare":_u(),**done,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 cp=json.loads((HERE/"receipt-dispatch-registration-snapshot-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"compare_types":len(CM_TYPES),
  "modes":len(MODES),"transitions":len(TRANSITIONS),"reasons":len(REASONS),
  "cut_states":len(EVENTS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "snapshot_fingerprints_unique":len({x["snapshot_fingerprint"] for x in sl}),
  "compare_fingerprints_unique":len({x["compare_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,
  "upstream_match":cp["totals"]["slips"]==13 and cp["totals"]["expected_receipts"]==3793
    and cp["totals"]["true_registered"]==0 and cp["totals"]["true_snapshotted"]==0,
  "true_registered":0,"true_compared":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "compare_types":CM_TYPES,"modes":MODES,"transitions":TRANSITIONS,
    "reasons":REASONS,"cut_states":EVENTS,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"比对齐≠已比对落账≠已快照≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段比对/快照指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，基线候选逐单状态差分按秩分进展/回退/不变、回退具名不静默，完成预期增量候选减基线不双计，呈递差分计数对版漂移整拒，同一切点自比挡、基线候选引用须异，缺状态未知非法逐单具名，原因白名单4种，须通知不静默比对，缺单partialCompare，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-compare-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","same_cut","cut_ref_reuse",
 "purpose_missing","type_invalid","mode_invalid","reason_invalid","reason_missing",
 "steps_empty","step_unknown","step_duplicate","batch_exceeded","summary_with_steps",
 "baseline_missing","candidate_missing","baseline_unknown","candidate_invalid_state",
 "diff_progress_drift","diff_delta_drift","fingerprint_drift","silent_compare",
 "anti_dup_field","evidence_field","letter_ref_field","rate_11","ref_reused",
 "upstream_invalid","ack_claim","compared_claim","claimed_progress_false",
 "claimed_no_regression_false","claimed_identical_false","overwrite_claim",
 "delete_claim","credential_key","price_field","closed_claim","commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["modes"]!=1 or t["transitions"]!=3 or t["reasons"]!=4 or t["cut_states"]!=4: b.append("modes-transitions-reasons-states")
 if (t["batch_max"],t["rate_max"])!=(13,10): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["snapshot_fingerprints_unique"]!=13 or t["compare_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_compared"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 a=sc["all_progress"]
 if len(a["rows"])!=13 or a["diff"]["progress"]!=13 or a["diff"]["regression"]!=0: b.append("all-progress")
 if a["diff"]["completed_expected_delta"]!=3793 or a["diff"]["candidate_completed_expected"]!=3793: b.append("delta")
 if any(r["transition"]!="progress" for r in a["rows"]): b.append("transition-progress")
 if len({r["fingerprint"] for r in a["rows"]})!=13: b.append("compare-fp-unique")
 if a["compare_done"] or a["closed"]!=0 or a["next_batch_unlocked"]!=0: b.append("all-not-compared")
 i=sc["identical"]
 if i["diff"]["unchanged"]!=13 or i["diff"]["changed"]!=0 or i["diff"]["completed_expected_delta"]!=0: b.append("identical")
 r=sc["all_regression"]
 if r["diff"]["regression"]!=13 or r["diff"]["completed_expected_delta"]!=-3793: b.append("regression")
 m=sc["mixed"]["diff"]
 if (m["progress"],m["regression"],m["unchanged"])!=(11,2,0): b.append("mixed")
 if len(sc["frontier2"]["rows"])!=2 or not sc["frontier2"]["partial_compare"]: b.append("frontier2")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_compare"]: b.append("partial3")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in a["rows"]): b.append("row-whitelist")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "commander_order_reason","audit_reason","presented_fingerprints_ok",
           "presented_diff_ok","rate_boundary","claimed_progress_true",
           "claimed_no_regression_true"):
  if not sc[k]["valid"] or sc[k]["compare_done"]: b.append(k)
 if sc["james_summary"]["rows"] or sc["james_summary"]["diff"]["progress"]!=13: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_compares"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["compare_done"] for x in d["scenes"]): b.append("no-ack-compare")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--compare","--diff","--snapshot","--capture","--recover","--restore","--archive","--clone","--split","--merge","--transfer","--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture-lake","--lake","--show-card","--confirm","--deliver","--return","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真比对落账不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记比对前置包（未发送）\n\n13单逐单13字段比对/快照指纹各13唯一，预期回执3793封提案，基线候选逐单差分分进展/回退/不变、回退具名、完成预期增量不双计、呈递差分对版、同一切点自比挡、原因白名单4种、须通知，载荷白名单7字段，真登记0真比对0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
