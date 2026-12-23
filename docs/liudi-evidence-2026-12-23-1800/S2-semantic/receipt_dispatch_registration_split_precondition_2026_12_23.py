#!/usr/bin/env python3
"""语义派单登记拆分前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记合并只判两源并集去重、登记转让只判保管权转席、
登记查询只判逐查——13单登记一源拆分面无一处实算：谁提谁批、一源拆几片、
分片划分不重不漏（重叠双计/遗漏丢单怎样挡）、分片预期和等于源预期不双计
不丢数、分片命名空间互异且异于源防覆盖、分片指纹派生钉版、源登记保留不删、
拆分只拆登记不改单号/指纹/预期/状态、原因白名单、已完成/已冻结单能不能拆、
拆分代数上限防反复拆、须通知不静默拆、指纹钉版、提案/批准席分级、批准信
独立、夜里离线、幂等、拆分≠已拆分≠已登记≠已销账（同名件0、开关账
「语义派单登记拆分」命中0）。本包真调用上游合并件slips与通知件状态派生
聚合，不复制合并/转让/延期/冻结/催办/通知/查询/登记判定、不改上游本体；
只读本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费不删除
不真拆分，商用升James price=null。
接口卡五栏：
 输入 登记13单+拆分条目SIM（提案席/批准席/批准/批准信/受众/用途/split_ref/
        类型/源单集/源命名空间/分片表[命名空间+单集]/原因/既往拆分代数/
        已冻结集/源保留/通知/呈递指纹/呈递分片指纹/字段/限速）；
 输出 13单拆分规格/分片命中行/分片预期分账/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/原因非法/源单集空未知重复超限/分片数越界/
        分片空/分片重叠双计/分片遗漏丢单/分片多出源外单/命名空间同源或互重
        或非法/汇总带单/已完成/已冻结/源不保留/静默拆分/代数超限/指纹漂移/
        分片指纹漂移/防重码证据字段/上游登记无效/ref复用/限速/ack/已拆分
        宣称/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真拆分0+真派发0+已销账0+真数未动+--split拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,re,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_merge_precondition_2026_12_23 as _mrg
_ntf=_mrg._ntf
OUT=HERE/"receipt-dispatch-registration-split-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-split-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred","transferred","merged","split"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "shard_count_range","max_split_generations","source_retained",
 "payload_fields","merge_fingerprint","fingerprint","split_fingerprint"]
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","state","shard_namespace","fingerprint"]
SP_TYPES=["detail","summary"]
REASONS=["capacity-sharding","namespace-separation","seat-handover-split","commander-order"]
SOURCE_NAMESPACE="semantic-receipt-registration"
EVENTS=list(_ntf.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10; MAX_GENERATIONS=3; SHARDS_MIN=2; SHARDS_MAX=4
_NS=re.compile(r"^[a-z][a-z0-9-]{2,63}$")
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "one-source-shards-2-to-4-partition-no-overlap-no-omission-no-outside-expected-sum-equals-source",
 "reason-whitelist-4-capacity-sharding-namespace-separation-seat-handover-split-commander-order",
 "split-registration-only-slip-no-fingerprint-expected-state-unchanged-source-retained-not-deleted",
 "shard-namespaces-distinct-and-different-from-source-format-pinned",
 "max-3-split-generations-prior-declared-no-repeat-split",
 "only-not-completed-not-frozen-slips-splittable",
 "slip-no-unchanged-fingerprint-and-shard-fingerprint-pinned-drift-blocked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-purpose-split-ref-batch13-rate10-night-offline-queue",
 "split-ne-split-done-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _mrg.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","shard_count_range":[SHARDS_MIN,SHARDS_MAX],
   "max_split_generations":MAX_GENERATIONS,"source_retained":True,
   "payload_fields":list(PAYLOAD_FIELDS),
   "merge_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base)
  base["split_fingerprint"]=_fp({"step":s["step"],"fp":base["fingerprint"],"src":SOURCE_NAMESPACE})
  out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _shards_default():
 steps=[x["step"] for x in slips()]
 return [{"namespace":"semantic-reg-shard-a","steps":steps[:7]},
         {"namespace":"semantic-reg-shard-b","steps":steps[7:]}]
def _u(**kw):
 steps=[x["step"] for x in slips()]
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-split","split_ref":"SPL-1",
    "type":"detail","source_steps":steps,"source_namespace":SOURCE_NAMESPACE,
    "shards":_shards_default(),"reason":"capacity-sharding","prior_splits":0,
    "source_retained":True,"notice":True}
 u.update(kw); return u
def _shard_fp(ns,steps,spec):
 return _fp({"ns":ns,"steps":sorted(steps,key=lambda st:spec[st]["index"]),
             "fps":[spec[st]["fingerprint"] for st in sorted(steps,key=lambda st:spec[st]["index"])]})
def split_gate(entry=None):
 e=entry or {}; n=dict(e.get("split") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_merged","claimed_transferred","claimed_split"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "split_ref","type","source_namespace","reason")):
  invalid.append("split-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("split_ref"):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in SP_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in SP_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 src_ns=n.get("source_namespace")
 if src_ns not in (None,"") and src_ns!=SOURCE_NAMESPACE:
  invalid.append("source-namespace-mismatch")
 spec={s["step"]:s for s in slips()}
 source=list(n.get("source_steps") or []); shards=list(n.get("shards") or [])
 frozen=list(e.get("frozen_steps") or [])
 for st in frozen:
  if st not in spec: invalid.append("frozen-unknown-step:"+str(st))
 assigned={}; shard_rows=[]
 if typ=="detail":
  if not source: invalid.append("source-empty")
  if len(source)>BATCH_MAX: invalid.append("source-batch-exceeded")
  if len(set(source))!=len(source): invalid.append("source-step-duplicate")
  for st in source:
   if st not in spec: invalid.append("source-unknown-step:"+str(st))
  if not (SHARDS_MIN<=len(shards)<=SHARDS_MAX): invalid.append("shard-count-out-of-range")
  seen_ns=set()
  for i,sh in enumerate(shards):
   if not isinstance(sh,dict): invalid.append("shard-invalid:"+str(i)); continue
   ns=sh.get("namespace"); steps=list(sh.get("steps") or [])
   if not ns or not _NS.match(str(ns)): invalid.append("shard-namespace-invalid:"+str(ns))
   elif ns==SOURCE_NAMESPACE: invalid.append("shard-namespace-same-as-source")
   elif ns in seen_ns: invalid.append("shard-namespace-duplicate:"+ns)
   seen_ns.add(ns)
   if not steps: invalid.append("shard-empty:"+str(ns))
   if len(set(steps))!=len(steps): invalid.append("shard-step-duplicate:"+str(ns))
   for st in steps:
    if st not in spec: invalid.append("shard-unknown-step:"+str(st))
    elif st in assigned: invalid.append("shard-overlap-double-count:"+st)
    elif st not in source: invalid.append("shard-outside-source:"+st)
    else: assigned[st]=ns
   known=[st for st in steps if st in spec]
   shard_rows.append({"namespace":ns,"steps":sorted(known,key=lambda st:spec[st]["index"]),
    "count":len(known),"expected_receipts":sum(spec[st]["expected_receipts"] for st in known),
    "shard_fingerprint":_shard_fp(ns,known,spec) if known else None})
  for st in source:
   if st in spec and st not in assigned and not any(
       st in (sh.get("steps") or []) for sh in shards if isinstance(sh,dict)):
    invalid.append("shard-omission-lost:"+st)
  for st in assigned:
   if st in frozen: invalid.append("frozen-not-splittable:"+st)
 if typ=="summary" and (source or shards): invalid.append("summary-with-steps")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 prior=n.get("prior_splits",0)
 if not _int(prior) or prior<0: invalid.append("prior-splits-invalid")
 elif prior>=MAX_GENERATIONS: invalid.append("split-generation-exceeded")
 if n.get("source_retained") is not True: invalid.append("source-must-be-retained")
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-split")
 presented=n.get("presented_fingerprints") or {}
 if not isinstance(presented,dict): invalid.append("presented-fingerprints-invalid")
 else:
  for st,fp in presented.items():
   if st not in spec: invalid.append("presented-unknown-step:"+str(st))
   elif fp!=spec[st]["fingerprint"]: invalid.append("fingerprint-drift:"+str(st))
 pshard=n.get("presented_shard_fingerprints") or {}
 if not isinstance(pshard,dict): invalid.append("presented-shard-fingerprints-invalid")
 else:
  by_ns={r["namespace"]:r["shard_fingerprint"] for r in shard_rows}
  for ns,fp in pshard.items():
   if ns not in by_ns: invalid.append("presented-shard-unknown:"+str(ns))
   elif fp!=by_ns[ns]: invalid.append("shard-fingerprint-drift:"+str(ns))
 rate=n.get("rate",1)
 if not _int(rate) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in n.get("fields") or []:
  if f not in PAYLOAD_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 states,upstream_ok=_ntf._states(e)
 if not upstream_ok or len(states)!=13: invalid.append("upstream-registration-invalid")
 elif typ=="detail":
  for st in assigned:
   if states.get(st)=="completed":
    invalid.append("completed-not-splittable:"+st)
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("split_ref"):p for p in prior_entries}; dup=0
 if n.get("split_ref") in seen:
  if seen[n["split_ref"]]==n: dup=1
  else: invalid.append("split-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 splittable_count=sum(1 for st in spec if states.get(st)!="completed" and st not in frozen)
 rows=[]
 if not invalid and not queued and typ=="detail":
  for st in sorted(assigned,key=lambda x:spec[x]["index"]):
   rows.append({"slip_no":spec[st]["slip_no"],"step":st,"index":spec[st]["index"],
    "expected_receipts":spec[st]["expected_receipts"],"state":states[st],
    "shard_namespace":assigned[st],"fingerprint":spec[st]["fingerprint"]})
 ok=not invalid
 exp_source=sum(spec[st]["expected_receipts"] for st in source if st in spec)
 exp_shards=sum(r["expected_receipts"] for r in shard_rows)
 return {"valid":bool(ok),"queued":queued and ok,"dup_splits":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "splittable_count":splittable_count if ok and not queued else 0,
  "shard_count":len(shard_rows) if ok and typ=="detail" else 0,
  "shards":shard_rows if ok and typ=="detail" else [],
  "assigned_count":len(assigned) if ok and typ=="detail" else 0,
  "expected_source":exp_source if ok and typ=="detail" else 0,
  "expected_shards_sum":exp_shards if ok and typ=="detail" else 0,
  "partial_split":bool(ok and typ=="detail" and 0<len(assigned)<13),
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"split_done":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]
 spec={x["step"]:x for x in slips()}
 base={"registered_steps":allsteps}
 def sh(ns,steps): return {"namespace":ns,"steps":steps}
 s["all_split2"]=split_gate({"split":_u(),**base})
 s["all_split3"]=split_gate({"split":_u(shards=[sh("semantic-reg-shard-a",allsteps[:5]),
   sh("semantic-reg-shard-b",allsteps[5:9]),sh("semantic-reg-shard-c",allsteps[9:])]),**base})
 s["all_split4"]=split_gate({"split":_u(shards=[sh("semantic-reg-shard-a",allsteps[:4]),
   sh("semantic-reg-shard-b",allsteps[4:7]),sh("semantic-reg-shard-c",allsteps[7:10]),
   sh("semantic-reg-shard-d",allsteps[10:])]),**base})
 s["frontier_split"]=split_gate({"split":_u(source_steps=allsteps[:2],
   shards=[sh("semantic-reg-shard-a",[allsteps[0]]),sh("semantic-reg-shard-b",[allsteps[1]])]),**base})
 s["partial3"]=split_gate({"split":_u(source_steps=allsteps[:3],
   shards=[sh("semantic-reg-shard-a",allsteps[:2]),sh("semantic-reg-shard-b",[allsteps[2]])]),**base})
 s["unregistered_detail"]=split_gate({"split":_u(),"registered_steps":[]})
 s["commander_summary"]=split_gate({"split":_u(type="summary",source_steps=[],shards=[]),**base})
 s["james_summary"]=split_gate({"split":_u(target="james",type="summary",source_steps=[],shards=[]),**base})
 s["peer_summary"]=split_gate({"split":_u(target="liudi-s1",type="summary",source_steps=[],shards=[]),**base})
 s["fields_subset"]=split_gate({"split":_u(fields=["slip_no","shard_namespace"]),**base})
 s["commander_order_reason"]=split_gate({"split":_u(reason="commander-order"),**base})
 s["namespace_reason"]=split_gate({"split":_u(reason="namespace-separation"),**base})
 s["presented_fingerprints_ok"]=split_gate({"split":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**base})
 _d=_shards_default()
 s["presented_shard_fp_ok"]=split_gate({"split":_u(presented_shard_fingerprints={
   r["namespace"]:_shard_fp(r["namespace"],r["steps"],spec) for r in _d}),**base})
 s["rate_boundary"]=split_gate({"split":_u(rate=10),**base})
 s["prior_boundary"]=split_gate({"split":_u(prior_splits=2),**base})
 n=_u(); s["duplicate_idempotent"]=split_gate({"split":n,**base,"prior_entries":[dict(n)]})
 s["night_queued"]=split_gate({"split":_u(),**base,"night":True})
 s["offline_queued"]=split_gate({"split":_u(),**base,"offline":True})
 s["james_detail"]=split_gate({"split":_u(target="james"),**base})
 s["peer_detail"]=split_gate({"split":_u(target="liudi-s3"),**base})
 s["public_blocked"]=split_gate({"split":_u(target="public",type="summary",source_steps=[],shards=[]),**base})
 s["unknown_target"]=split_gate({"split":_u(target="nobody",type="summary",source_steps=[],shards=[]),**base})
 s["proposer_wrong"]=split_gate({"split":_u(proposer="commander"),**base})
 s["approver_james"]=split_gate({"split":_u(approver="james"),**base})
 s["approver_self"]=split_gate({"split":_u(approver=OPERATOR),**base})
 s["approval_conditional"]=split_gate({"split":_u(approval="approve-with-conditions"),**base})
 s["approval_rejected"]=split_gate({"split":_u(approval="reject"),**base})
 s["approval_ref_reuse"]=split_gate({"split":_u(approval_ref="SPL-1"),**base})
 s["purpose_missing"]=split_gate({"split":_u(purpose=""),**base})
 s["type_invalid"]=split_gate({"split":_u(type="everything"),**base})
 s["reason_invalid"]=split_gate({"split":_u(reason="whim"),**base})
 s["reason_missing"]=split_gate({"split":_u(reason=""),**base})
 s["source_namespace_mismatch"]=split_gate({"split":_u(source_namespace="other-source"),**base})
 s["source_empty"]=split_gate({"split":_u(source_steps=[]),**base})
 s["source_unknown"]=split_gate({"split":_u(source_steps=["bogus"]),**base})
 s["source_duplicate"]=split_gate({"split":_u(source_steps=allsteps+["dispatch"]),**base})
 s["batch_exceeded"]=split_gate({"split":_u(source_steps=allsteps*2),**base})
 s["shard_count_1"]=split_gate({"split":_u(shards=[sh("semantic-reg-shard-a",allsteps)]),**base})
 s["shard_count_5"]=split_gate({"split":_u(shards=[sh("semantic-reg-shard-"+c,allsteps[i:i+3])
   for i,c in enumerate("abcde")]),**base})
 s["shard_empty"]=split_gate({"split":_u(shards=[sh("semantic-reg-shard-a",allsteps),
   sh("semantic-reg-shard-b",[])]),**base})
 s["shard_overlap"]=split_gate({"split":_u(shards=[sh("semantic-reg-shard-a",allsteps[:7]),
   sh("semantic-reg-shard-b",allsteps[6:])]),**base})
 s["shard_omission"]=split_gate({"split":_u(shards=[sh("semantic-reg-shard-a",allsteps[:7]),
   sh("semantic-reg-shard-b",allsteps[8:])]),**base})
 s["shard_outside"]=split_gate({"split":_u(source_steps=allsteps[:3],
   shards=[sh("semantic-reg-shard-a",allsteps[:2]),
   sh("semantic-reg-shard-b",[allsteps[2],allsteps[3]])]),**base})
 s["shard_unknown"]=split_gate({"split":_u(shards=[sh("semantic-reg-shard-a",allsteps[:7]),
   sh("semantic-reg-shard-b",allsteps[7:]+["bogus"])]),**base})
 s["shard_step_duplicate"]=split_gate({"split":_u(shards=[sh("semantic-reg-shard-a",allsteps[:7]+["dispatch"]),
   sh("semantic-reg-shard-b",allsteps[7:])]),**base})
 s["namespace_same_source"]=split_gate({"split":_u(shards=[sh(SOURCE_NAMESPACE,allsteps[:7]),
   sh("semantic-reg-shard-b",allsteps[7:])]),**base})
 s["namespace_duplicate"]=split_gate({"split":_u(shards=[sh("semantic-reg-shard-a",allsteps[:7]),
   sh("semantic-reg-shard-a",allsteps[7:])]),**base})
 s["namespace_invalid"]=split_gate({"split":_u(shards=[sh("Bad_NS!",allsteps[:7]),
   sh("semantic-reg-shard-b",allsteps[7:])]),**base})
 s["summary_with_steps"]=split_gate({"split":_u(type="summary"),**base})
 s["frozen_not_splittable"]=split_gate({"split":_u(),**base,"frozen_steps":allsteps})
 s["partially_frozen"]=split_gate({"split":_u(),**base,"frozen_steps":allsteps[:3]})
 s["frozen_unknown"]=split_gate({"split":_u(),**base,"frozen_steps":["bogus"]})
 s["completed_not_splittable"]=split_gate({"split":_u(),**base,"completed_steps":allsteps})
 s["fingerprint_drift"]=split_gate({"split":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**base})
 s["shard_fingerprint_drift"]=split_gate({"split":_u(presented_shard_fingerprints={
   "semantic-reg-shard-a":"deadbeef0000"}),**base})
 s["source_not_retained"]=split_gate({"split":_u(source_retained=False),**base})
 s["silent_split"]=split_gate({"split":_u(notice=False),**base})
 s["generation_exceeded"]=split_gate({"split":_u(prior_splits=3),**base})
 s["prior_invalid"]=split_gate({"split":_u(prior_splits=-1),**base})
 s["anti_dup_field"]=split_gate({"split":_u(fields=["anti_dup_code"]),**base})
 s["evidence_field"]=split_gate({"split":_u(fields=["evidence"]),**base})
 s["letter_ref_field"]=split_gate({"split":_u(fields=["letter_ref"]),**base})
 s["rate_11"]=split_gate({"split":_u(rate=11),**base})
 s["ref_reused"]=split_gate({"split":_u(source_steps=allsteps[:3],
   shards=[sh("semantic-reg-shard-a",allsteps[:2]),sh("semantic-reg-shard-b",[allsteps[2]])]),
   **base,"prior_entries":[n]})
 s["upstream_invalid"]=split_gate({"split":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=split_gate({"split":_u(),**base,"claimed_ack":True})
 s["split_claim"]=split_gate({"split":_u(),**base,"claimed_split":True})
 s["merged_claim"]=split_gate({"split":_u(),**base,"claimed_merged":True})
 s["overwrite_claim"]=split_gate({"split":_u(),**base,"claimed_overwrite":True})
 s["delete_claim"]=split_gate({"split":_u(),**base,"claimed_deleted":True})
 s["credential_key"]=split_gate({"split":_u(),**base,"credential":"x"})
 s["price_field"]=split_gate({"split":_u(),**base,"price":1})
 s["closed_claim"]=split_gate({"split":_u(),**base,"claimed_closed":True})
 s["commercial_claim"]=split_gate({"split":_u(),**base,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 mg=json.loads((HERE/"receipt-dispatch-registration-merge-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"split_types":len(SP_TYPES),
  "reasons":len(REASONS),"shards_min":SHARDS_MIN,"shards_max":SHARDS_MAX,
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "merge_fingerprints_unique":len({x["merge_fingerprint"] for x in sl}),
  "split_fingerprints_unique":len({x["split_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,"max_generations":MAX_GENERATIONS,
  "upstream_match":mg["totals"]["slips"]==13 and mg["totals"]["expected_receipts"]==3793
    and mg["totals"]["true_registered"]==0 and mg["totals"]["true_merged"]==0,
  "true_registered":0,"true_split":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "split_types":SP_TYPES,"reasons":REASONS,"source_namespace":SOURCE_NAMESPACE,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"拆分齐≠已拆分≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段拆分/合并指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，分片2-4片划分不重不漏不源外、分片预期和等于源预期3793不双计不丢数、分片命名空间互异且异于源、源保留不删、只拆登记不改单号指纹预期状态，原因白名单4种，代数上限3，已完成与已冻结挡，须通知不静默拆，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-split-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "reason_invalid","reason_missing","source_namespace_mismatch","source_empty",
 "source_unknown","source_duplicate","batch_exceeded","shard_count_1",
 "shard_count_5","shard_empty","shard_overlap","shard_omission","shard_outside",
 "shard_unknown","shard_step_duplicate","namespace_same_source",
 "namespace_duplicate","namespace_invalid","summary_with_steps",
 "frozen_not_splittable","partially_frozen","frozen_unknown",
 "completed_not_splittable","fingerprint_drift","shard_fingerprint_drift",
 "source_not_retained","silent_split","generation_exceeded","prior_invalid",
 "anti_dup_field","evidence_field","letter_ref_field","rate_11","ref_reused",
 "upstream_invalid","ack_claim","split_claim","merged_claim","overwrite_claim",
 "delete_claim","credential_key","price_field","closed_claim","commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["reasons"]!=4 or (t["shards_min"],t["shards_max"])!=(2,4): b.append("reasons-shards")
 if (t["batch_max"],t["rate_max"],t["max_generations"])!=(13,10,3): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["merge_fingerprints_unique"]!=13 or t["split_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_split"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 a=sc["all_split2"]
 if len(a["rows"])!=13 or a["shard_count"]!=2 or a["assigned_count"]!=13: b.append("all-split2")
 if a["expected_source"]!=3793 or a["expected_shards_sum"]!=3793: b.append("expected-partition")
 if [r["expected_receipts"] for r in a["shards"]]!=[2275,1518]: b.append("shard-expected")
 if [r["count"] for r in a["shards"]]!=[7,6]: b.append("shard-counts")
 if len({r["shard_fingerprint"] for r in a["shards"]})!=2: b.append("shard-fp-unique")
 if a["split_done"] or a["closed"]!=0 or a["next_batch_unlocked"]!=0: b.append("all-not-split")
 if sc["all_split3"]["shard_count"]!=3 or sc["all_split3"]["expected_shards_sum"]!=3793: b.append("split3")
 if sc["all_split4"]["shard_count"]!=4 or sc["all_split4"]["expected_shards_sum"]!=3793: b.append("split4")
 if len(sc["frontier_split"]["rows"])!=2 or not sc["frontier_split"]["partial_split"]: b.append("frontier")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_split"]: b.append("partial3")
 if sc["partial3"]["expected_shards_sum"]!=sc["partial3"]["expected_source"]: b.append("partial3-expected")
 if len(sc["unregistered_detail"]["rows"])!=13: b.append("unregistered")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in a["rows"]): b.append("row-whitelist")
 if {r["shard_namespace"] for r in a["rows"]}!={"semantic-reg-shard-a","semantic-reg-shard-b"}: b.append("row-namespaces")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "commander_order_reason","namespace_reason","presented_fingerprints_ok",
           "presented_shard_fp_ok","rate_boundary","prior_boundary"):
  if not sc[k]["valid"] or sc[k]["split_done"]: b.append(k)
 if sc["james_summary"]["splittable_count"]!=13 or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_splits"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["split_done"] for x in d["scenes"]): b.append("no-ack-split")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--split","--merge","--transfer","--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真拆分不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记拆分前置包（未发送）\n\n13单逐单13字段拆分/合并指纹各13唯一，预期回执3793封提案，分片2-4片划分不重不漏、分片预期和等于源3793、命名空间互异异源、源保留不删、原因白名单4种、代数上限3、已完成已冻结挡、须通知，载荷白名单7字段，真登记0真拆分0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
