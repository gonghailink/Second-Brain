#!/usr/bin/env python3
"""语义派单登记克隆前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记拆分只判一源分片划分、登记合并只判两源并集去重、
登记查询只判逐查——13单登记克隆面无一处实算：谁提谁批、目标命名空间异源
防覆盖、克隆单号/指纹全新派生不复用源防重码、只克隆规格不带状态不带回执
克隆件unregistered起步、已完成源只克隆规格、预期不双计、代数上限防增殖、
源保留不删、原因白名单、已冻结能不能克隆、须通知不静默克隆、指纹钉版、
提案/批准席分级、批准信独立、夜里离线、幂等、克隆≠已克隆≠已登记≠已销账
（同名件0、开关账「语义派单登记克隆」命中0）。本包真调用上游拆分件slips与
通知件状态派生聚合，不复制拆分/合并/转让/查询/登记判定、不改上游本体；
只读本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费不删除
不真克隆，商用升James price=null。
接口卡五栏：
 输入 登记13单+克隆条目SIM（提案席/批准席/批准/批准信/受众/用途/clone_ref/
        类型/源单集/源命名空间/目标命名空间/原因/既往克隆代数/已冻结集/
        源保留/通知/带状态/带回执/预期不双计/呈递指纹/呈递克隆指纹/字段/限速）；
 输出 13单克隆规格/克隆命中行/克隆预期分账/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/原因非法/源单集空未知重复超限/目标命名空间同源
        或非法或缺/汇总带单/已冻结/源不保留/静默克隆/带状态/带回执/预期双计/
        代数超限/指纹漂移/克隆指纹漂移/防重码证据字段/上游登记无效/ref复用/
        限速/ack/已克隆宣称/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真克隆0+真派发0+已销账0+真数未动+--clone拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,re,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_split_precondition_2026_12_23 as _spl
_ntf=_spl._ntf
OUT=HERE/"receipt-dispatch-registration-clone-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-clone-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred","transferred","merged","split","cloned"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "max_clone_generations","source_retained","clone_state","payload_fields",
 "split_fingerprint","fingerprint","clone_fingerprint"]
PAYLOAD_FIELDS=["clone_slip_no","step","index","expected_receipts","state","target_namespace","fingerprint"]
CL_TYPES=["detail","summary"]
REASONS=["test-sandbox","seat-handover-clone","namespace-migration","commander-order"]
SOURCE_NAMESPACE="semantic-receipt-registration"
TARGET_NAMESPACE="semantic-reg-clone-a"
EVENTS=list(_ntf.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10; MAX_GENERATIONS=2
_NS=re.compile(r"^[a-z][a-z0-9-]{2,63}$")
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "target-namespace-different-from-source-format-pinned-no-overwrite",
 "reason-whitelist-4-test-sandbox-seat-handover-clone-namespace-migration-commander-order",
 "clone-spec-only-no-state-no-receipts-clone-unregistered-source-retained-not-deleted",
 "clone-slip-no-and-fingerprint-fresh-derived-no-source-anti-dup-reuse",
 "expected-receipts-not-double-counted-clone-expected-separate",
 "max-2-clone-generations-prior-declared-no-proliferation",
 "completed-source-spec-only-frozen-not-clonable",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-purpose-clone-ref-batch13-rate10-night-offline-queue",
 "clone-ne-clone-done-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _spl.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","max_clone_generations":MAX_GENERATIONS,
   "source_retained":True,"clone_state":"unregistered",
   "payload_fields":list(PAYLOAD_FIELDS),
   "split_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base)
  base["clone_fingerprint"]=_fp({"step":s["step"],"fp":base["fingerprint"],"src":SOURCE_NAMESPACE})
  out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _clone_fp(ns,st,spec): return _fp({"ns":ns,"step":st,"fp":spec[st]["fingerprint"]})
def _u(**kw):
 steps=[x["step"] for x in slips()]
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-clone","clone_ref":"CLN-1",
    "type":"detail","source_steps":steps,"source_namespace":SOURCE_NAMESPACE,
    "target_namespace":TARGET_NAMESPACE,"reason":"test-sandbox","prior_clones":0,
    "source_retained":True,"notice":True,"carry_state":False,
    "carry_receipts":False,"expected_not_double_counted":True}
 u.update(kw); return u
def clone_gate(entry=None):
 e=entry or {}; n=dict(e.get("clone") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_merged","claimed_split","claimed_cloned"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "clone_ref","type","source_namespace","target_namespace","reason")):
  invalid.append("clone-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("clone_ref"):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in CL_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in CL_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 src_ns=n.get("source_namespace"); tgt_ns=n.get("target_namespace")
 if src_ns not in (None,"") and src_ns!=SOURCE_NAMESPACE:
  invalid.append("source-namespace-mismatch")
 if tgt_ns not in (None,""):
  if not _NS.match(str(tgt_ns)): invalid.append("target-namespace-invalid:"+str(tgt_ns))
  elif tgt_ns==SOURCE_NAMESPACE: invalid.append("target-namespace-same-as-source")
 spec={s["step"]:s for s in slips()}
 source=list(n.get("source_steps") or []); frozen=list(e.get("frozen_steps") or [])
 for st in frozen:
  if st not in spec: invalid.append("frozen-unknown-step:"+str(st))
 if typ=="detail":
  if not source: invalid.append("source-empty")
  if len(source)>BATCH_MAX: invalid.append("source-batch-exceeded")
  if len(set(source))!=len(source): invalid.append("source-step-duplicate")
  for st in source:
   if st not in spec: invalid.append("source-unknown-step:"+str(st))
   elif st in frozen: invalid.append("frozen-not-clonable:"+st)
 if typ=="summary" and source: invalid.append("summary-with-steps")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 prior=n.get("prior_clones",0)
 if not _int(prior) or prior<0: invalid.append("prior-clones-invalid")
 elif prior>=MAX_GENERATIONS: invalid.append("clone-generation-exceeded")
 if n.get("source_retained") is not True: invalid.append("source-must-be-retained")
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-clone")
 if n.get("carry_state") is not False: invalid.append("carry-state-blocked-spec-only")
 if n.get("carry_receipts") is not False: invalid.append("carry-receipts-blocked-spec-only")
 if n.get("expected_not_double_counted") is not True: invalid.append("expected-double-count-blocked")
 presented=n.get("presented_fingerprints") or {}
 if not isinstance(presented,dict): invalid.append("presented-fingerprints-invalid")
 else:
  for st,fp in presented.items():
   if st not in spec: invalid.append("presented-unknown-step:"+str(st))
   elif fp!=spec[st]["fingerprint"]: invalid.append("fingerprint-drift:"+str(st))
 pcl=n.get("presented_clone_fingerprints") or {}
 if not isinstance(pcl,dict): invalid.append("presented-clone-fingerprints-invalid")
 else:
  for st,fp in pcl.items():
   if st not in spec: invalid.append("presented-clone-unknown-step:"+str(st))
   elif fp!=_clone_fp(tgt_ns,st,spec): invalid.append("clone-fingerprint-drift:"+str(st))
 rate=n.get("rate",1)
 if not _int(rate) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in n.get("fields") or []:
  if f not in PAYLOAD_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 states,upstream_ok=_ntf._states(e)
 if not upstream_ok or len(states)!=13: invalid.append("upstream-registration-invalid")
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("clone_ref"):p for p in prior_entries}; dup=0
 if n.get("clone_ref") in seen:
  if seen[n["clone_ref"]]==n: dup=1
  else: invalid.append("clone-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 clonable_count=sum(1 for st in spec if st not in frozen)
 known=[st for st in source if st in spec]
 rows=[]
 if not invalid and not queued and typ=="detail":
  for st in sorted(known,key=lambda x:spec[x]["index"]):
   rows.append({"clone_slip_no":"CLONE-"+spec[st]["slip_no"],"step":st,
    "index":spec[st]["index"],"expected_receipts":spec[st]["expected_receipts"],
    "state":"unregistered","target_namespace":tgt_ns,
    "fingerprint":_clone_fp(tgt_ns,st,spec)})
 ok=not invalid
 exp_source=sum(spec[st]["expected_receipts"] for st in known)
 return {"valid":bool(ok),"queued":queued and ok,"dup_clones":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "clonable_count":clonable_count if ok and not queued else 0,
  "cloned_count":len(rows),
  "expected_source":exp_source if ok and typ=="detail" else 0,
  "expected_clone":exp_source if ok and typ=="detail" else 0,
  "expected_counted":0,
  "partial_clone":bool(ok and typ=="detail" and 0<len(known)<13),
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"clone_done":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]
 spec={x["step"]:x for x in slips()}
 base={"registered_steps":allsteps}
 s["all_clone"]=clone_gate({"clone":_u(),**base})
 s["gen2_clone"]=clone_gate({"clone":_u(prior_clones=1,target_namespace="semantic-reg-clone-b"),**base})
 s["frontier_clone"]=clone_gate({"clone":_u(source_steps=allsteps[:2]),**base})
 s["partial3"]=clone_gate({"clone":_u(source_steps=allsteps[:3]),**base})
 s["unregistered_detail"]=clone_gate({"clone":_u(),"registered_steps":[]})
 s["completed_source_spec_only"]=clone_gate({"clone":_u(),**base,"completed_steps":allsteps})
 s["commander_summary"]=clone_gate({"clone":_u(type="summary",source_steps=[]),**base})
 s["james_summary"]=clone_gate({"clone":_u(target="james",type="summary",source_steps=[]),**base})
 s["peer_summary"]=clone_gate({"clone":_u(target="liudi-s1",type="summary",source_steps=[]),**base})
 s["fields_subset"]=clone_gate({"clone":_u(fields=["clone_slip_no","target_namespace"]),**base})
 s["commander_order_reason"]=clone_gate({"clone":_u(reason="commander-order"),**base})
 s["migration_reason"]=clone_gate({"clone":_u(reason="namespace-migration"),**base})
 s["presented_fingerprints_ok"]=clone_gate({"clone":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**base})
 s["presented_clone_fp_ok"]=clone_gate({"clone":_u(presented_clone_fingerprints={st:_clone_fp(TARGET_NAMESPACE,st,spec) for st in allsteps}),**base})
 s["rate_boundary"]=clone_gate({"clone":_u(rate=10),**base})
 s["prior_boundary"]=clone_gate({"clone":_u(prior_clones=1),**base})
 n=_u(); s["duplicate_idempotent"]=clone_gate({"clone":n,**base,"prior_entries":[dict(n)]})
 s["night_queued"]=clone_gate({"clone":_u(),**base,"night":True})
 s["offline_queued"]=clone_gate({"clone":_u(),**base,"offline":True})
 s["james_detail"]=clone_gate({"clone":_u(target="james"),**base})
 s["peer_detail"]=clone_gate({"clone":_u(target="liudi-s3"),**base})
 s["public_blocked"]=clone_gate({"clone":_u(target="public",type="summary",source_steps=[]),**base})
 s["unknown_target"]=clone_gate({"clone":_u(target="nobody",type="summary",source_steps=[]),**base})
 s["proposer_wrong"]=clone_gate({"clone":_u(proposer="commander"),**base})
 s["approver_james"]=clone_gate({"clone":_u(approver="james"),**base})
 s["approver_self"]=clone_gate({"clone":_u(approver=OPERATOR),**base})
 s["approval_conditional"]=clone_gate({"clone":_u(approval="approve-with-conditions"),**base})
 s["approval_rejected"]=clone_gate({"clone":_u(approval="reject"),**base})
 s["approval_ref_reuse"]=clone_gate({"clone":_u(approval_ref="CLN-1"),**base})
 s["purpose_missing"]=clone_gate({"clone":_u(purpose=""),**base})
 s["type_invalid"]=clone_gate({"clone":_u(type="everything"),**base})
 s["reason_invalid"]=clone_gate({"clone":_u(reason="whim"),**base})
 s["reason_missing"]=clone_gate({"clone":_u(reason=""),**base})
 s["source_namespace_mismatch"]=clone_gate({"clone":_u(source_namespace="other-source"),**base})
 s["target_same_source"]=clone_gate({"clone":_u(target_namespace=SOURCE_NAMESPACE),**base})
 s["target_invalid"]=clone_gate({"clone":_u(target_namespace="Bad_NS!"),**base})
 s["target_missing"]=clone_gate({"clone":_u(target_namespace=""),**base})
 s["source_empty"]=clone_gate({"clone":_u(source_steps=[]),**base})
 s["source_unknown"]=clone_gate({"clone":_u(source_steps=["bogus"]),**base})
 s["source_duplicate"]=clone_gate({"clone":_u(source_steps=allsteps+["dispatch"]),**base})
 s["batch_exceeded"]=clone_gate({"clone":_u(source_steps=allsteps*2),**base})
 s["summary_with_steps"]=clone_gate({"clone":_u(type="summary"),**base})
 s["frozen_not_clonable"]=clone_gate({"clone":_u(),**base,"frozen_steps":allsteps})
 s["partially_frozen"]=clone_gate({"clone":_u(),**base,"frozen_steps":allsteps[:3]})
 s["frozen_unknown"]=clone_gate({"clone":_u(),**base,"frozen_steps":["bogus"]})
 s["fingerprint_drift"]=clone_gate({"clone":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**base})
 s["clone_fingerprint_drift"]=clone_gate({"clone":_u(presented_clone_fingerprints={"dispatch":"deadbeef0000"}),**base})
 s["source_not_retained"]=clone_gate({"clone":_u(source_retained=False),**base})
 s["silent_clone"]=clone_gate({"clone":_u(notice=False),**base})
 s["carry_state"]=clone_gate({"clone":_u(carry_state=True),**base})
 s["carry_receipts"]=clone_gate({"clone":_u(carry_receipts=True),**base})
 s["expected_double_count"]=clone_gate({"clone":_u(expected_not_double_counted=False),**base})
 s["generation_exceeded"]=clone_gate({"clone":_u(prior_clones=2),**base})
 s["prior_invalid"]=clone_gate({"clone":_u(prior_clones=-1),**base})
 s["anti_dup_field"]=clone_gate({"clone":_u(fields=["anti_dup_code"]),**base})
 s["evidence_field"]=clone_gate({"clone":_u(fields=["evidence"]),**base})
 s["letter_ref_field"]=clone_gate({"clone":_u(fields=["letter_ref"]),**base})
 s["rate_11"]=clone_gate({"clone":_u(rate=11),**base})
 s["ref_reused"]=clone_gate({"clone":_u(source_steps=allsteps[:3]),**base,"prior_entries":[n]})
 s["upstream_invalid"]=clone_gate({"clone":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=clone_gate({"clone":_u(),**base,"claimed_ack":True})
 s["cloned_claim"]=clone_gate({"clone":_u(),**base,"claimed_cloned":True})
 s["split_claim"]=clone_gate({"clone":_u(),**base,"claimed_split":True})
 s["overwrite_claim"]=clone_gate({"clone":_u(),**base,"claimed_overwrite":True})
 s["delete_claim"]=clone_gate({"clone":_u(),**base,"claimed_deleted":True})
 s["credential_key"]=clone_gate({"clone":_u(),**base,"credential":"x"})
 s["price_field"]=clone_gate({"clone":_u(),**base,"price":1})
 s["closed_claim"]=clone_gate({"clone":_u(),**base,"claimed_closed":True})
 s["commercial_claim"]=clone_gate({"clone":_u(),**base,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 sp=json.loads((HERE/"receipt-dispatch-registration-split-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"clone_types":len(CL_TYPES),
  "reasons":len(REASONS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "split_fingerprints_unique":len({x["split_fingerprint"] for x in sl}),
  "clone_fingerprints_unique":len({x["clone_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,"max_generations":MAX_GENERATIONS,
  "upstream_match":sp["totals"]["slips"]==13 and sp["totals"]["expected_receipts"]==3793
    and sp["totals"]["true_registered"]==0 and sp["totals"]["true_split"]==0,
  "true_registered":0,"true_cloned":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "clone_types":CL_TYPES,"reasons":REASONS,"source_namespace":SOURCE_NAMESPACE,
    "target_namespace":TARGET_NAMESPACE,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"克隆齐≠已克隆≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段克隆/拆分指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，目标命名空间异源防覆盖、克隆单号CLONE-前缀与指纹全新派生不复用源防重码、只克隆规格不带状态不带回执克隆件unregistered起步、已完成源只克隆规格、预期不双计计入0、源保留不删，原因白名单4种，代数上限2，已冻结挡，须通知不静默克隆，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-clone-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "reason_invalid","reason_missing","source_namespace_mismatch","target_same_source",
 "target_invalid","target_missing","source_empty","source_unknown",
 "source_duplicate","batch_exceeded","summary_with_steps",
 "frozen_not_clonable","partially_frozen","frozen_unknown",
 "fingerprint_drift","clone_fingerprint_drift","source_not_retained",
 "silent_clone","carry_state","carry_receipts","expected_double_count",
 "generation_exceeded","prior_invalid","anti_dup_field","evidence_field",
 "letter_ref_field","rate_11","ref_reused","upstream_invalid","ack_claim",
 "cloned_claim","split_claim","overwrite_claim","delete_claim","credential_key",
 "price_field","closed_claim","commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["reasons"]!=4: b.append("reasons")
 if (t["batch_max"],t["rate_max"],t["max_generations"])!=(13,10,2): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["split_fingerprints_unique"]!=13 or t["clone_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_cloned"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 a=sc["all_clone"]
 if len(a["rows"])!=13 or a["cloned_count"]!=13: b.append("all-clone")
 if a["expected_source"]!=3793 or a["expected_clone"]!=3793 or a["expected_counted"]!=0: b.append("expected-no-double")
 if len({r["clone_slip_no"] for r in a["rows"]})!=13: b.append("clone-slip-unique")
 if any(not r["clone_slip_no"].startswith("CLONE-") for r in a["rows"]): b.append("clone-prefix")
 if any(r["state"]!="unregistered" for r in a["rows"]): b.append("clone-unregistered")
 if len({r["fingerprint"] for r in a["rows"]})!=13: b.append("clone-fp-unique")
 if a["clone_done"] or a["closed"]!=0 or a["next_batch_unlocked"]!=0: b.append("all-not-cloned")
 if len(sc["gen2_clone"]["rows"])!=13: b.append("gen2")
 if {r["fingerprint"] for r in sc["gen2_clone"]["rows"]}=={r["fingerprint"] for r in a["rows"]}: b.append("gen2-fp-diff")
 if len(sc["frontier_clone"]["rows"])!=2 or not sc["frontier_clone"]["partial_clone"]: b.append("frontier")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_clone"]: b.append("partial3")
 if len(sc["unregistered_detail"]["rows"])!=13: b.append("unregistered")
 if len(sc["completed_source_spec_only"]["rows"])!=13 or any(r["state"]!="unregistered" for r in sc["completed_source_spec_only"]["rows"]): b.append("completed-spec-only")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in a["rows"]): b.append("row-whitelist")
 if {r["target_namespace"] for r in a["rows"]}!={TARGET_NAMESPACE}: b.append("row-namespace")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "commander_order_reason","migration_reason","presented_fingerprints_ok",
           "presented_clone_fp_ok","rate_boundary","prior_boundary"):
  if not sc[k]["valid"] or sc[k]["clone_done"]: b.append(k)
 if sc["james_summary"]["clonable_count"]!=13 or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_clones"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["clone_done"] for x in d["scenes"]): b.append("no-ack-clone")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--clone","--split","--merge","--transfer","--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真克隆不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记克隆前置包（未发送）\n\n13单逐单13字段克隆/拆分指纹各13唯一，预期回执3793封提案，目标命名空间异源、克隆单号CLONE-前缀指纹全新派生、只克隆规格不带状态回执unregistered起步、预期不双计、源保留不删、原因白名单4种、代数上限2、已冻结挡、须通知，载荷白名单7字段，真登记0真克隆0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
