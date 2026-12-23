#!/usr/bin/env python3
"""语义派单登记冻结前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记升级只判v1升v2、登记回滚只判v2回v1、登记查询
只判逐查、登记催办只判停滞——13单登记冻结面无一处实算：谁提谁批、冻结
只冻写不冻读还是连读一起冻、冻结期新登记/升级/回滚/派发怎样挡而查询仍
可读、冻结原因白名单、期限上限与自动过期防无限冻、已完成/已冻结单能不能
再冻、延期要不要新批准、指纹钉版、提案/批准席分级、批准信独立、夜里离线、
幂等、冻结≠已冻结≠已解冻≠已销账（同名件0、开关账「语义派单登记冻结」
命中0）。本包真调用上游回滚件slips与通知件状态派生聚合，不复制回滚/升级/
催办/通知/查询/登记判定、不改上游本体；只读本地不派发不销账不验收不供数
不入湖不首抓不弹卡不售卖不收费不删除不真冻结不真解冻，商用升James price=null。
接口卡五栏：
 输入 登记13单+冻结条目SIM（提案席/批准席/批准/批准信/受众/用途/freeze_ref/
        类型/单集/已冻结集/原因/期限天数/已冻结天数/读放行/冻写/冻派发/
        自动过期/延期/呈递指纹/字段/限速）；
 输出 13单冻结规格/可冻结命中行/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/原因非法/期限非法过期/连读一起冻/不冻写/不冻
        派发/无限冻/延期无新批准/已冻结/已完成/指纹漂移/单集未知重复超限/
        汇总带单/防重码证据字段/上游登记无效/ref复用/限速/ack/已冻结已解冻
        宣称/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真冻结0+真解冻0+真派发0+已销账0+真数未动+--freeze拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_rollback_precondition_2026_12_23 as _rbk
_ntf=_rbk._ntf
OUT=HERE/"receipt-dispatch-registration-freeze-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-freeze-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "read_allowed","write_blocked","dispatch_blocked","max_days",
 "payload_fields","rollback_fingerprint","fingerprint"]
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","state","freeze_state","fingerprint"]
FZ_TYPES=["detail","summary"]
REASONS=["incident-hold","audit-hold","upgrade-window","commander-order"]
EVENTS=list(_ntf.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10; DURATION_MAX=30
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "reason-whitelist-4-incident-hold-audit-hold-upgrade-window-commander-order",
 "freeze-writes-and-dispatch-reads-query-still-allowed",
 "duration-1-to-30-days-auto-expire-no-indefinite-freeze-expired-blocked",
 "only-not-completed-not-already-frozen-slips-freezable",
 "extension-needs-new-approval-no-silent-extend",
 "slip-no-unchanged-fingerprint-pinned-drift-blocked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence",
 "purpose-freeze-ref-batch13-rate10-proposal-night-offline-queue-no-freeze",
 "freeze-ne-frozen-ne-unfrozen-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _rbk.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","read_allowed":True,"write_blocked":True,
   "dispatch_blocked":True,"max_days":DURATION_MAX,
   "payload_fields":list(PAYLOAD_FIELDS),
   "rollback_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base); out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _u(**kw):
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-freeze","freeze_ref":"FRZ-1",
    "type":"detail","steps":[x["step"] for x in slips()],
    "reason":"incident-hold","duration_days":30,"elapsed_days":0,
    "read_allowed":True,"block_writes":True,"block_dispatch":True,
    "auto_expire":True,"extend_existing":False}
 u.update(kw); return u
def freeze_gate(entry=None):
 e=entry or {}; n=dict(e.get("freeze") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_frozen","claimed_unfrozen","claimed_rolled_back"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "freeze_ref","type","reason")):
  invalid.append("freeze-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("freeze_ref"):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in FZ_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in FZ_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 spec={s["step"]:s for s in slips()}; steps=list(n.get("steps") or [])
 already=list(e.get("already_frozen_steps") or [])
 for st in already:
  if st not in spec: invalid.append("already-frozen-unknown-step:"+str(st))
 if typ=="detail":
  if not steps: invalid.append("steps-missing")
  if len(steps)>BATCH_MAX: invalid.append("batch-exceeded")
  if len(set(steps))!=len(steps): invalid.append("step-duplicate")
  for st in steps:
   if st not in spec: invalid.append("unknown-step:"+str(st))
   elif st in already: invalid.append("already-frozen:"+st)
 if typ=="summary" and steps: invalid.append("summary-with-steps")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 dur=n.get("duration_days"); elapsed=n.get("elapsed_days",0)
 if not _int(dur) or dur<1 or dur>DURATION_MAX: invalid.append("duration-invalid")
 if not _int(elapsed) or elapsed<0: invalid.append("elapsed-days-invalid")
 elif _int(dur) and elapsed>dur: invalid.append("freeze-expired-blocked")
 if n.get("read_allowed") is not True: invalid.append("reads-must-stay-allowed")
 if n.get("block_writes") is not True: invalid.append("writes-must-be-blocked")
 if n.get("block_dispatch") is not True: invalid.append("dispatch-must-be-blocked")
 if n.get("auto_expire") is not True: invalid.append("auto-expire-required")
 if n.get("extend_existing"): invalid.append("extension-needs-new-approval")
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
  for st in steps:
   if st in spec and states.get(st)=="completed":
    invalid.append("completed-not-freezable:"+st)
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("freeze_ref"):p for p in prior_entries}; dup=0
 if n.get("freeze_ref") in seen:
  if seen[n["freeze_ref"]]==n: dup=1
  else: invalid.append("freeze-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 freezable_count=sum(1 for st in spec if states.get(st)!="completed" and st not in already)
 rows=[]
 if not invalid and not queued and typ=="detail":
  rows=[{"slip_no":spec[st]["slip_no"],"step":st,"index":spec[st]["index"],
    "expected_receipts":spec[st]["expected_receipts"],"state":states[st],
    "freeze_state":"would-freeze","fingerprint":spec[st]["fingerprint"]} for st in steps]
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_freezes":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "freezable_count":freezable_count if ok and not queued else 0,
  "partial_freeze":bool(ok and typ=="detail" and 0<len(steps)<13),
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"frozen":False,"unfrozen":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]; waiting=allsteps[1:]
 spec={x["step"]:x for x in slips()}
 base={"registered_steps":allsteps}
 s["all_registered"]=freeze_gate({"freeze":_u(),**base})
 s["frontier_detail"]=freeze_gate({"freeze":_u(steps=["dispatch"]),**base})
 s["waiting_detail"]=freeze_gate({"freeze":_u(steps=waiting),**base})
 s["partial3"]=freeze_gate({"freeze":_u(steps=allsteps[:3]),**base})
 s["unregistered_detail"]=freeze_gate({"freeze":_u(),"registered_steps":[]})
 s["commander_summary"]=freeze_gate({"freeze":_u(type="summary",steps=[]),**base})
 s["james_summary"]=freeze_gate({"freeze":_u(target="james",type="summary",steps=[]),**base})
 s["peer_summary"]=freeze_gate({"freeze":_u(target="liudi-s1",type="summary",steps=[]),**base})
 s["fields_subset"]=freeze_gate({"freeze":_u(fields=["slip_no","freeze_state"]),**base})
 s["duration_boundary"]=freeze_gate({"freeze":_u(duration_days=30,elapsed_days=30),**base})
 s["duration_day0"]=freeze_gate({"freeze":_u(elapsed_days=0),**base})
 s["commander_order_reason"]=freeze_gate({"freeze":_u(reason="commander-order"),**base})
 s["audit_hold_reason"]=freeze_gate({"freeze":_u(reason="audit-hold"),**base})
 s["presented_fingerprints_ok"]=freeze_gate({"freeze":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**base})
 s["rate_boundary"]=freeze_gate({"freeze":_u(rate=10),**base})
 n=_u(); s["duplicate_idempotent"]=freeze_gate({"freeze":n,**base,"prior_entries":[dict(n)]})
 s["night_queued"]=freeze_gate({"freeze":_u(),**base,"night":True})
 s["offline_queued"]=freeze_gate({"freeze":_u(),**base,"offline":True})
 s["james_detail"]=freeze_gate({"freeze":_u(target="james"),**base})
 s["peer_detail"]=freeze_gate({"freeze":_u(target="liudi-s3"),**base})
 s["public_blocked"]=freeze_gate({"freeze":_u(target="public",type="summary",steps=[]),**base})
 s["unknown_target"]=freeze_gate({"freeze":_u(target="nobody",type="summary",steps=[]),**base})
 s["proposer_wrong"]=freeze_gate({"freeze":_u(proposer="commander"),**base})
 s["approver_james"]=freeze_gate({"freeze":_u(approver="james"),**base})
 s["approver_self"]=freeze_gate({"freeze":_u(approver=OPERATOR),**base})
 s["approval_conditional"]=freeze_gate({"freeze":_u(approval="approve-with-conditions"),**base})
 s["approval_rejected"]=freeze_gate({"freeze":_u(approval="reject"),**base})
 s["approval_ref_reuse"]=freeze_gate({"freeze":_u(approval_ref="FRZ-1"),**base})
 s["purpose_missing"]=freeze_gate({"freeze":_u(purpose=""),**base})
 s["type_invalid"]=freeze_gate({"freeze":_u(type="everything"),**base})
 s["reason_invalid"]=freeze_gate({"freeze":_u(reason="whim"),**base})
 s["reason_missing"]=freeze_gate({"freeze":_u(reason=""),**base})
 s["duration_zero"]=freeze_gate({"freeze":_u(duration_days=0),**base})
 s["duration_31"]=freeze_gate({"freeze":_u(duration_days=31),**base})
 s["expired"]=freeze_gate({"freeze":_u(elapsed_days=31),**base})
 s["elapsed_invalid"]=freeze_gate({"freeze":_u(elapsed_days=-1),**base})
 s["reads_blocked"]=freeze_gate({"freeze":_u(read_allowed=False),**base})
 s["writes_not_blocked"]=freeze_gate({"freeze":_u(block_writes=False),**base})
 s["dispatch_not_blocked"]=freeze_gate({"freeze":_u(block_dispatch=False),**base})
 s["no_auto_expire"]=freeze_gate({"freeze":_u(auto_expire=False),**base})
 s["silent_extend"]=freeze_gate({"freeze":_u(extend_existing=True),**base})
 s["already_frozen"]=freeze_gate({"freeze":_u(),**base,"already_frozen_steps":allsteps})
 s["partially_already_frozen"]=freeze_gate({"freeze":_u(),**base,"already_frozen_steps":allsteps[:3]})
 s["already_frozen_unknown"]=freeze_gate({"freeze":_u(steps=["dispatch"]),**base,"already_frozen_steps":["bogus"]})
 s["completed_not_freezable"]=freeze_gate({"freeze":_u(),**base,"completed_steps":allsteps})
 s["fingerprint_drift"]=freeze_gate({"freeze":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**base})
 s["steps_missing"]=freeze_gate({"freeze":_u(steps=[]),**base})
 s["batch_exceeded"]=freeze_gate({"freeze":_u(steps=allsteps+["dispatch"]),**base})
 s["unknown_step"]=freeze_gate({"freeze":_u(steps=["bogus"]),**base})
 s["duplicate_step"]=freeze_gate({"freeze":_u(steps=["dispatch","dispatch"]),**base})
 s["summary_with_steps"]=freeze_gate({"freeze":_u(type="summary"),**base})
 s["anti_dup_field"]=freeze_gate({"freeze":_u(fields=["anti_dup_code"]),**base})
 s["evidence_field"]=freeze_gate({"freeze":_u(fields=["evidence"]),**base})
 s["letter_ref_field"]=freeze_gate({"freeze":_u(fields=["letter_ref"]),**base})
 s["rate_11"]=freeze_gate({"freeze":_u(rate=11),**base})
 s["ref_reused"]=freeze_gate({"freeze":_u(steps=waiting),**base,"prior_entries":[n]})
 s["upstream_invalid"]=freeze_gate({"freeze":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=freeze_gate({"freeze":_u(),**base,"claimed_ack":True})
 s["frozen_claim"]=freeze_gate({"freeze":_u(),**base,"claimed_frozen":True})
 s["unfrozen_claim"]=freeze_gate({"freeze":_u(),**base,"claimed_unfrozen":True})
 s["overwrite_claim"]=freeze_gate({"freeze":_u(),**base,"claimed_overwrite":True})
 s["delete_claim"]=freeze_gate({"freeze":_u(),**base,"claimed_deleted":True})
 s["credential_key"]=freeze_gate({"freeze":_u(),**base,"credential":"x"})
 s["price_field"]=freeze_gate({"freeze":_u(),**base,"price":1})
 s["closed_claim"]=freeze_gate({"freeze":_u(),**base,"claimed_closed":True})
 s["commercial_claim"]=freeze_gate({"freeze":_u(),**base,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 rb=json.loads((HERE/"receipt-dispatch-registration-rollback-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"freeze_types":len(FZ_TYPES),
  "reasons":len(REASONS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "rollback_fingerprints_unique":len({x["rollback_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,"duration_max_days":DURATION_MAX,
  "upstream_match":rb["totals"]["slips"]==13 and rb["totals"]["expected_receipts"]==3793
    and rb["totals"]["true_registered"]==0 and rb["totals"]["true_rolled_back"]==0,
  "true_registered":0,"true_frozen":0,"true_unfrozen":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "freeze_types":FZ_TYPES,"reasons":REASONS,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"冻结齐≠已冻结≠已解冻≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段冻结/回滚指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，只冻写与派发、读与查询仍放行，原因白名单4种，期限1-30天自动过期防无限冻、过期挡，已完成与已冻结挡，延期须新批准不静默延，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-freeze-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "reason_invalid","reason_missing","duration_zero","duration_31","expired",
 "elapsed_invalid","reads_blocked","writes_not_blocked","dispatch_not_blocked",
 "no_auto_expire","silent_extend","already_frozen","partially_already_frozen",
 "already_frozen_unknown","completed_not_freezable","fingerprint_drift",
 "steps_missing","batch_exceeded","unknown_step","duplicate_step",
 "summary_with_steps","anti_dup_field","evidence_field","letter_ref_field","rate_11",
 "ref_reused","upstream_invalid","ack_claim","frozen_claim","unfrozen_claim",
 "overwrite_claim","delete_claim","credential_key","price_field","closed_claim",
 "commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["reasons"]!=4: b.append("reasons")
 if (t["batch_max"],t["rate_max"],t["duration_max_days"])!=(13,10,30): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["rollback_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_frozen"] or t["true_unfrozen"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if len(sc["all_registered"]["rows"])!=13 or sc["all_registered"]["freezable_count"]!=13: b.append("all")
 if sc["all_registered"]["frozen"] or sc["all_registered"]["unfrozen"] or sc["all_registered"]["closed"]!=0 or sc["all_registered"]["next_batch_unlocked"]!=0: b.append("all-not-frozen")
 if [r["step"] for r in sc["frontier_detail"]["rows"]]!=["dispatch"]: b.append("frontier")
 if len(sc["waiting_detail"]["rows"])!=12: b.append("waiting")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_freeze"]: b.append("partial3")
 if len(sc["unregistered_detail"]["rows"])!=13: b.append("unregistered")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in sc["all_registered"]["rows"]): b.append("row-whitelist")
 if any(r["freeze_state"]!="would-freeze" for r in sc["all_registered"]["rows"]): b.append("row-freeze-state")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "duration_boundary","duration_day0","commander_order_reason",
           "audit_hold_reason","presented_fingerprints_ok","rate_boundary"):
  if not sc[k]["valid"] or sc[k]["frozen"]: b.append(k)
 if sc["james_summary"]["freezable_count"]!=13 or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_freezes"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["frozen"] or x["unfrozen"] for x in d["scenes"]): b.append("no-ack-frozen")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真冻结不真解冻不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记冻结前置包（未发送）\n\n13单逐单13字段冻结/回滚指纹各13唯一，预期回执3793封提案，只冻写与派发读仍放行、原因白名单4种、期限1-30天自动过期、已完成已冻结挡、延期须新批准，载荷白名单7字段，真登记0真冻结0真解冻0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
