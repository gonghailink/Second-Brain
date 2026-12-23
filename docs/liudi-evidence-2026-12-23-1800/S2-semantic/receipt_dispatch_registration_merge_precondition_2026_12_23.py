#!/usr/bin/env python3
"""语义派单登记合并前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记转让只判保管权转席、登记延期只判期限、登记冻结
只判冻写不冻读、登记查询只判逐查——13单登记两源合并面无一处实算：谁提
谁批、左右两源单集并集与重叠去重怎样算预期不双计、重叠单指纹冲突谁赢
还是整拒、幸存命名空间选左选右还是新建、源登记保留不删、合并只并登记不改
单号/指纹/预期/状态、原因白名单、已完成/已冻结单能不能并、合并代数上限
防反复并、须通知不静默并、指纹钉版、提案/批准席分级、批准信独立、夜里
离线、幂等、合并≠已合并≠已登记≠已销账（同名件0、开关账「语义派单登记
合并」命中0）。本包真调用上游转让件slips与通知件状态派生聚合，不复制转让/
延期/冻结/催办/通知/查询/登记判定、不改上游本体；只读本地不派发不销账
不验收不供数不入湖不首抓不弹卡不售卖不收费不删除不真合并，商用升James
price=null。
接口卡五栏：
 输入 登记13单+合并条目SIM（提案席/批准席/批准/批准信/受众/用途/merge_ref/
        类型/左单集/右单集/幸存方/冲突策略/原因/既往合并代数/已冻结集/
        源保留/通知/呈递指纹/左右指纹/字段/限速）；
 输出 13单合并规格/并集命中行/重叠去重计数/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/幸存方非法/冲突策略非法/冲突未决整拒/原因非法/
        左源空/右源空/单集未知重复超限/汇总带单/已完成/已冻结/源不保留/
        静默合并/代数超限/指纹漂移/防重码证据字段/上游登记无效/ref复用/
        限速/ack/已合并宣称/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真合并0+真派发0+已销账0+真数未动+--merge拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_transfer_precondition_2026_12_23 as _trf
_ntf=_trf._ntf
OUT=HERE/"receipt-dispatch-registration-merge-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-merge-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred","transferred","merged"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "survivor_options","conflict_policies","max_merge_generations","sources_retained",
 "payload_fields","transfer_fingerprint","fingerprint"]
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","state","origin","fingerprint"]
MG_TYPES=["detail","summary"]
REASONS=["duplicate-registration","namespace-consolidation","seat-handover-merge","commander-order"]
SURVIVORS=["left","right","new-namespace"]
CONFLICT_POLICIES=["reject","left-wins","right-wins"]
EVENTS=list(_ntf.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10; MAX_GENERATIONS=3
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "two-sources-required-left-right-nonempty-union-dedupe-overlap-expected-not-double-counted",
 "reason-whitelist-4-duplicate-registration-namespace-consolidation-seat-handover-merge-commander-order",
 "merge-registration-only-slip-no-fingerprint-expected-state-unchanged-sources-retained-not-deleted",
 "survivor-left-right-new-namespace-only-conflict-reject-left-wins-right-wins-declared",
 "max-3-merge-generations-prior-declared-no-repeat-merge",
 "only-not-completed-not-frozen-slips-mergeable",
 "slip-no-unchanged-fingerprint-pinned-drift-blocked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-purpose-merge-ref-batch13-rate10-night-offline-queue",
 "merge-ne-merged-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _trf.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","survivor_options":list(SURVIVORS),
   "conflict_policies":list(CONFLICT_POLICIES),
   "max_merge_generations":MAX_GENERATIONS,"sources_retained":True,
   "payload_fields":list(PAYLOAD_FIELDS),
   "transfer_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base); out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _u(**kw):
 steps=[x["step"] for x in slips()]
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-merge","merge_ref":"MRG-1",
    "type":"detail","left_steps":steps,"right_steps":steps,
    "survivor":"left","conflict_policy":"reject",
    "reason":"duplicate-registration","prior_merges":0,
    "sources_retained":True,"notice":True}
 u.update(kw); return u
def merge_gate(entry=None):
 e=entry or {}; n=dict(e.get("merge") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_merged","claimed_transferred"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "merge_ref","type","survivor","conflict_policy","reason")):
  invalid.append("merge-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("merge_ref"):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in MG_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in MG_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("survivor") not in (None,"") and n.get("survivor") not in SURVIVORS:
  invalid.append("survivor-invalid:"+str(n.get("survivor")))
 if n.get("conflict_policy") not in (None,"") and n.get("conflict_policy") not in CONFLICT_POLICIES:
  invalid.append("conflict-policy-invalid:"+str(n.get("conflict_policy")))
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 spec={s["step"]:s for s in slips()}
 left=list(n.get("left_steps") or []); right=list(n.get("right_steps") or [])
 frozen=list(e.get("frozen_steps") or [])
 for st in frozen:
  if st not in spec: invalid.append("frozen-unknown-step:"+str(st))
 union=[]
 if typ=="detail":
  if not left: invalid.append("left-source-empty")
  if not right: invalid.append("right-source-empty")
  for side,steps in (("left",left),("right",right)):
   if len(steps)>BATCH_MAX: invalid.append(side+"-batch-exceeded")
   if len(set(steps))!=len(steps): invalid.append(side+"-step-duplicate")
   for st in steps:
    if st not in spec: invalid.append(side+"-unknown-step:"+str(st))
  union=sorted({st for st in left+right if st in spec},key=lambda st:spec[st]["index"])
  for st in union:
   if st in frozen: invalid.append("frozen-not-mergeable:"+st)
 if typ=="summary" and (left or right): invalid.append("summary-with-steps")
 overlap=sorted(set(left)&set(right)&set(spec),key=lambda st:spec[st]["index"])
 lfp=n.get("left_fingerprints") or {}; rfp=n.get("right_fingerprints") or {}
 conflicts=[]
 for st in overlap:
  if st in lfp and st in rfp and lfp[st]!=rfp[st]: conflicts.append(st)
 if conflicts and n.get("conflict_policy")=="reject":
  for st in conflicts: invalid.append("conflict-unresolved:"+st)
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 prior=n.get("prior_merges",0)
 if not _int(prior) or prior<0: invalid.append("prior-merges-invalid")
 elif prior>=MAX_GENERATIONS: invalid.append("merge-generation-exceeded")
 if n.get("sources_retained") is not True: invalid.append("sources-must-be-retained")
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-merge")
 presented=n.get("presented_fingerprints") or {}
 if not isinstance(presented,dict): invalid.append("presented-fingerprints-invalid")
 else:
  for st,fp in presented.items():
   if st not in spec: invalid.append("presented-unknown-step:"+str(st))
   elif fp!=spec[st]["fingerprint"]: invalid.append("fingerprint-drift:"+str(st))
 rate=n.get("rate",1)
 if not _int(rate) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in n.get("fields") or []:
  if f not in PAYLOAD_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 states,upstream_ok=_ntf._states(e)
 if not upstream_ok or len(states)!=13: invalid.append("upstream-registration-invalid")
 elif typ=="detail":
  for st in union:
   if states.get(st)=="completed":
    invalid.append("completed-not-mergeable:"+st)
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("merge_ref"):p for p in prior_entries}; dup=0
 if n.get("merge_ref") in seen:
  if seen[n["merge_ref"]]==n: dup=1
  else: invalid.append("merge-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 mergeable_count=sum(1 for st in spec if states.get(st)!="completed" and st not in frozen)
 rows=[]
 if not invalid and not queued and typ=="detail":
  for st in union:
   origin="both" if st in overlap else ("left" if st in left else "right")
   rows.append({"slip_no":spec[st]["slip_no"],"step":st,"index":spec[st]["index"],
    "expected_receipts":spec[st]["expected_receipts"],"state":states[st],
    "origin":origin,"fingerprint":spec[st]["fingerprint"]})
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_merges":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "mergeable_count":mergeable_count if ok and not queued else 0,
  "union_count":len(union) if ok and typ=="detail" else 0,
  "overlap_count":len(overlap) if ok and typ=="detail" else 0,
  "deduped_count":len(overlap) if ok and typ=="detail" else 0,
  "conflict_count":len(conflicts) if ok else 0,
  "expected_union":sum(spec[st]["expected_receipts"] for st in union) if ok and typ=="detail" else 0,
  "partial_merge":bool(ok and typ=="detail" and 0<len(union)<13),
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"merged":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]; waiting=allsteps[1:]
 spec={x["step"]:x for x in slips()}
 base={"registered_steps":allsteps}
 s["all_overlap"]=merge_gate({"merge":_u(),**base})
 s["disjoint_union"]=merge_gate({"merge":_u(left_steps=["dispatch"],right_steps=waiting),**base})
 s["partial_overlap"]=merge_gate({"merge":_u(left_steps=allsteps[:7],right_steps=allsteps[6:]),**base})
 s["partial3"]=merge_gate({"merge":_u(left_steps=allsteps[:2],right_steps=[allsteps[2]]),**base})
 s["unregistered_detail"]=merge_gate({"merge":_u(),"registered_steps":[]})
 s["commander_summary"]=merge_gate({"merge":_u(type="summary",left_steps=[],right_steps=[]),**base})
 s["james_summary"]=merge_gate({"merge":_u(target="james",type="summary",left_steps=[],right_steps=[]),**base})
 s["peer_summary"]=merge_gate({"merge":_u(target="liudi-s1",type="summary",left_steps=[],right_steps=[]),**base})
 s["fields_subset"]=merge_gate({"merge":_u(fields=["slip_no","origin"]),**base})
 s["survivor_right"]=merge_gate({"merge":_u(survivor="right"),**base})
 s["survivor_new"]=merge_gate({"merge":_u(survivor="new-namespace"),**base})
 s["conflict_left_wins"]=merge_gate({"merge":_u(conflict_policy="left-wins",left_fingerprints={"dispatch":"aaaaaaaaaaaa"},right_fingerprints={"dispatch":"bbbbbbbbbbbb"}),**base})
 s["conflict_right_wins"]=merge_gate({"merge":_u(conflict_policy="right-wins",left_fingerprints={"dispatch":"aaaaaaaaaaaa"},right_fingerprints={"dispatch":"bbbbbbbbbbbb"}),**base})
 s["commander_order_reason"]=merge_gate({"merge":_u(reason="commander-order"),**base})
 s["namespace_reason"]=merge_gate({"merge":_u(reason="namespace-consolidation"),**base})
 s["presented_fingerprints_ok"]=merge_gate({"merge":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**base})
 s["rate_boundary"]=merge_gate({"merge":_u(rate=10),**base})
 s["prior_boundary"]=merge_gate({"merge":_u(prior_merges=2),**base})
 n=_u(); s["duplicate_idempotent"]=merge_gate({"merge":n,**base,"prior_entries":[dict(n)]})
 s["night_queued"]=merge_gate({"merge":_u(),**base,"night":True})
 s["offline_queued"]=merge_gate({"merge":_u(),**base,"offline":True})
 s["james_detail"]=merge_gate({"merge":_u(target="james"),**base})
 s["peer_detail"]=merge_gate({"merge":_u(target="liudi-s3"),**base})
 s["public_blocked"]=merge_gate({"merge":_u(target="public",type="summary",left_steps=[],right_steps=[]),**base})
 s["unknown_target"]=merge_gate({"merge":_u(target="nobody",type="summary",left_steps=[],right_steps=[]),**base})
 s["proposer_wrong"]=merge_gate({"merge":_u(proposer="commander"),**base})
 s["approver_james"]=merge_gate({"merge":_u(approver="james"),**base})
 s["approver_self"]=merge_gate({"merge":_u(approver=OPERATOR),**base})
 s["approval_conditional"]=merge_gate({"merge":_u(approval="approve-with-conditions"),**base})
 s["approval_rejected"]=merge_gate({"merge":_u(approval="reject"),**base})
 s["approval_ref_reuse"]=merge_gate({"merge":_u(approval_ref="MRG-1"),**base})
 s["purpose_missing"]=merge_gate({"merge":_u(purpose=""),**base})
 s["type_invalid"]=merge_gate({"merge":_u(type="everything"),**base})
 s["survivor_invalid"]=merge_gate({"merge":_u(survivor="delete-both"),**base})
 s["conflict_policy_invalid"]=merge_gate({"merge":_u(conflict_policy="coin-flip"),**base})
 s["conflict_unresolved"]=merge_gate({"merge":_u(left_fingerprints={"dispatch":"aaaaaaaaaaaa"},right_fingerprints={"dispatch":"bbbbbbbbbbbb"}),**base})
 s["reason_invalid"]=merge_gate({"merge":_u(reason="whim"),**base})
 s["reason_missing"]=merge_gate({"merge":_u(reason=""),**base})
 s["left_empty"]=merge_gate({"merge":_u(left_steps=[]),**base})
 s["right_empty"]=merge_gate({"merge":_u(right_steps=[]),**base})
 s["left_unknown"]=merge_gate({"merge":_u(left_steps=["bogus"]),**base})
 s["right_unknown"]=merge_gate({"merge":_u(right_steps=["bogus"]),**base})
 s["left_duplicate"]=merge_gate({"merge":_u(left_steps=["dispatch","dispatch"]),**base})
 s["right_duplicate"]=merge_gate({"merge":_u(right_steps=["dispatch","dispatch"]),**base})
 s["batch_exceeded"]=merge_gate({"merge":_u(left_steps=allsteps+["dispatch"]),**base})
 s["summary_with_steps"]=merge_gate({"merge":_u(type="summary"),**base})
 s["frozen_not_mergeable"]=merge_gate({"merge":_u(),**base,"frozen_steps":allsteps})
 s["partially_frozen"]=merge_gate({"merge":_u(),**base,"frozen_steps":allsteps[:3]})
 s["frozen_unknown"]=merge_gate({"merge":_u(left_steps=["dispatch"],right_steps=waiting),**base,"frozen_steps":["bogus"]})
 s["completed_not_mergeable"]=merge_gate({"merge":_u(),**base,"completed_steps":allsteps})
 s["fingerprint_drift"]=merge_gate({"merge":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**base})
 s["sources_not_retained"]=merge_gate({"merge":_u(sources_retained=False),**base})
 s["silent_merge"]=merge_gate({"merge":_u(notice=False),**base})
 s["generation_exceeded"]=merge_gate({"merge":_u(prior_merges=3),**base})
 s["prior_invalid"]=merge_gate({"merge":_u(prior_merges=-1),**base})
 s["anti_dup_field"]=merge_gate({"merge":_u(fields=["anti_dup_code"]),**base})
 s["evidence_field"]=merge_gate({"merge":_u(fields=["evidence"]),**base})
 s["letter_ref_field"]=merge_gate({"merge":_u(fields=["letter_ref"]),**base})
 s["rate_11"]=merge_gate({"merge":_u(rate=11),**base})
 s["ref_reused"]=merge_gate({"merge":_u(left_steps=["dispatch"],right_steps=waiting),**base,"prior_entries":[n]})
 s["upstream_invalid"]=merge_gate({"merge":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=merge_gate({"merge":_u(),**base,"claimed_ack":True})
 s["merged_claim"]=merge_gate({"merge":_u(),**base,"claimed_merged":True})
 s["overwrite_claim"]=merge_gate({"merge":_u(),**base,"claimed_overwrite":True})
 s["delete_claim"]=merge_gate({"merge":_u(),**base,"claimed_deleted":True})
 s["credential_key"]=merge_gate({"merge":_u(),**base,"credential":"x"})
 s["price_field"]=merge_gate({"merge":_u(),**base,"price":1})
 s["closed_claim"]=merge_gate({"merge":_u(),**base,"claimed_closed":True})
 s["commercial_claim"]=merge_gate({"merge":_u(),**base,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 tf=json.loads((HERE/"receipt-dispatch-registration-transfer-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"merge_types":len(MG_TYPES),
  "reasons":len(REASONS),"survivors":len(SURVIVORS),
  "conflict_policies":len(CONFLICT_POLICIES),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "transfer_fingerprints_unique":len({x["transfer_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,"max_generations":MAX_GENERATIONS,
  "upstream_match":tf["totals"]["slips"]==13 and tf["totals"]["expected_receipts"]==3793
    and tf["totals"]["true_registered"]==0 and tf["totals"]["true_transferred"]==0,
  "true_registered":0,"true_merged":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "merge_types":MG_TYPES,"reasons":REASONS,"survivors":SURVIVORS,
    "conflict_policies":CONFLICT_POLICIES,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"合并齐≠已合并≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段合并/转让指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，两源并集重叠去重预期不双计、冲突reject整拒或left/right-wins须声明、幸存left/right/new-namespace、源保留不删、只并登记不改单号指纹预期状态，原因白名单4种，代数上限3，已完成与已冻结挡，须通知不静默并，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-merge-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "survivor_invalid","conflict_policy_invalid","conflict_unresolved",
 "reason_invalid","reason_missing","left_empty","right_empty",
 "left_unknown","right_unknown","left_duplicate","right_duplicate",
 "batch_exceeded","summary_with_steps","frozen_not_mergeable",
 "partially_frozen","frozen_unknown","completed_not_mergeable",
 "fingerprint_drift","sources_not_retained","silent_merge",
 "generation_exceeded","prior_invalid","anti_dup_field","evidence_field",
 "letter_ref_field","rate_11","ref_reused","upstream_invalid","ack_claim",
 "merged_claim","overwrite_claim","delete_claim","credential_key",
 "price_field","closed_claim","commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["reasons"]!=4 or t["survivors"]!=3 or t["conflict_policies"]!=3: b.append("reasons-survivors-policies")
 if (t["batch_max"],t["rate_max"],t["max_generations"])!=(13,10,3): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["transfer_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_merged"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if len(sc["all_overlap"]["rows"])!=13 or sc["all_overlap"]["overlap_count"]!=13 or sc["all_overlap"]["expected_union"]!=3793: b.append("all-overlap")
 if sc["all_overlap"]["merged"] or sc["all_overlap"]["closed"]!=0 or sc["all_overlap"]["next_batch_unlocked"]!=0: b.append("all-not-merged")
 if sc["disjoint_union"]["union_count"]!=13 or sc["disjoint_union"]["overlap_count"]!=0: b.append("disjoint")
 if sc["partial_overlap"]["union_count"]!=13 or sc["partial_overlap"]["overlap_count"]!=1: b.append("partial-overlap")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_merge"]: b.append("partial3")
 if len(sc["unregistered_detail"]["rows"])!=13: b.append("unregistered")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in sc["all_overlap"]["rows"]): b.append("row-whitelist")
 if any(r["origin"]!="both" for r in sc["all_overlap"]["rows"]): b.append("row-origin")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "survivor_right","survivor_new","conflict_left_wins","conflict_right_wins",
           "commander_order_reason","namespace_reason","presented_fingerprints_ok",
           "rate_boundary","prior_boundary"):
  if not sc[k]["valid"] or sc[k]["merged"]: b.append(k)
 if sc["conflict_left_wins"]["conflict_count"]!=1: b.append("conflict-count")
 if sc["james_summary"]["mergeable_count"]!=13 or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_merges"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["merged"] for x in d["scenes"]): b.append("no-ack-merged")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--merge","--transfer","--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真合并不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记合并前置包（未发送）\n\n13单逐单13字段合并/转让指纹各13唯一，预期回执3793封提案，两源并集重叠去重预期不双计、冲突reject整拒或左右赢须声明、幸存左/右/新建、源保留不删、原因白名单4种、代数上限3、已完成已冻结挡、须通知，载荷白名单7字段，真登记0真合并0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
