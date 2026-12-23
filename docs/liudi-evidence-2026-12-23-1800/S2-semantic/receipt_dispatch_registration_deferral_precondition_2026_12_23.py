#!/usr/bin/env python3
"""语义派单登记延期前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记冻结只判冻写不冻读与延期须新批准一句、登记催办
只判停滞、登记查询只判逐查——13单登记延期面无一处实算：谁提谁批、延期只
延期限不改单号/指纹/预期、单次延期天数上限、累计延期上限防无限拖、延期
次数上限、原因白名单、已完成/已超期单能不能延、延期须通知受影响席不静默
延、新期限须晚于原期限、指纹钉版、提案/批准席分级、批准信独立、夜里离线、
幂等、延期≠已延期≠已登记≠已销账（同名件0、开关账「语义派单登记延期」
命中0）。本包真调用上游冻结件slips与通知件状态派生聚合，不复制冻结/催办/
通知/查询/登记判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖
不首抓不弹卡不售卖不收费不删除不真延期，商用升James price=null。
接口卡五栏：
 输入 登记13单+延期条目SIM（提案席/批准席/批准/批准信/受众/用途/defer_ref/
        类型/单集/原因/延期天数/既往延期次数/既往累计天数/已超期集/通知/
        新期限晚于原期限/呈递指纹/字段/限速）；
 输出 13单延期规格/可延期命中行/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/原因非法/延期天数非法/累计超限/次数超限/已完成/
        已超期/静默延期不通知/新期限不晚于原期限/指纹漂移/单集未知重复超限/
        汇总带单/防重码证据字段/上游登记无效/ref复用/限速/ack/已延期宣称/
        覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真延期0+真派发0+已销账0+真数未动+--defer拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_freeze_precondition_2026_12_23 as _frz
_ntf=_frz._ntf
OUT=HERE/"receipt-dispatch-registration-deferral-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-deferral-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "max_defer_days","max_deferrals","cumulative_max_days","notice_required",
 "payload_fields","freeze_fingerprint","fingerprint"]
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","state","defer_state","fingerprint"]
DF_TYPES=["detail","summary"]
REASONS=["upstream-delay","dependency-wait","capacity-queue","commander-order"]
EVENTS=list(_ntf.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10; DEFER_MAX_DAYS=30; MAX_DEFERRALS=3; CUMULATIVE_MAX_DAYS=60
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "reason-whitelist-4-upstream-delay-dependency-wait-capacity-queue-commander-order",
 "defer-deadline-only-slip-no-fingerprint-expected-unchanged-new-deadline-after-original",
 "single-defer-1-to-30-days-cumulative-max-60-days-no-indefinite-drag",
 "max-3-deferrals-prior-count-and-days-declared",
 "only-not-completed-not-overdue-slips-deferrable",
 "notice-required-no-silent-defer",
 "slip-no-unchanged-fingerprint-pinned-drift-blocked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-purpose-defer-ref-batch13-rate10-night-offline-queue",
 "defer-ne-deferred-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _frz.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","max_defer_days":DEFER_MAX_DAYS,
   "max_deferrals":MAX_DEFERRALS,"cumulative_max_days":CUMULATIVE_MAX_DAYS,
   "notice_required":True,"payload_fields":list(PAYLOAD_FIELDS),
   "freeze_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base); out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _u(**kw):
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-deferral","defer_ref":"DFR-1",
    "type":"detail","steps":[x["step"] for x in slips()],
    "reason":"upstream-delay","defer_days":14,"prior_deferrals":0,
    "prior_deferred_days":0,"notice":True,"new_deadline_after_original":True}
 u.update(kw); return u
def deferral_gate(entry=None):
 e=entry or {}; n=dict(e.get("deferral") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_deferred","claimed_frozen"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "defer_ref","type","reason")):
  invalid.append("deferral-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("defer_ref"):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in DF_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in DF_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 spec={s["step"]:s for s in slips()}; steps=list(n.get("steps") or [])
 overdue=list(e.get("overdue_steps") or [])
 for st in overdue:
  if st not in spec: invalid.append("overdue-unknown-step:"+str(st))
 if typ=="detail":
  if not steps: invalid.append("steps-missing")
  if len(steps)>BATCH_MAX: invalid.append("batch-exceeded")
  if len(set(steps))!=len(steps): invalid.append("step-duplicate")
  for st in steps:
   if st not in spec: invalid.append("unknown-step:"+str(st))
   elif st in overdue: invalid.append("overdue-not-deferrable:"+st)
 if typ=="summary" and steps: invalid.append("summary-with-steps")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 dd=n.get("defer_days"); prior=n.get("prior_deferrals",0); pdays=n.get("prior_deferred_days",0)
 if not _int(dd) or dd<1 or dd>DEFER_MAX_DAYS: invalid.append("defer-days-invalid")
 if not _int(prior) or prior<0: invalid.append("prior-deferrals-invalid")
 elif prior>=MAX_DEFERRALS: invalid.append("deferral-count-exceeded")
 if not _int(pdays) or pdays<0: invalid.append("prior-deferred-days-invalid")
 elif _int(dd) and pdays+dd>CUMULATIVE_MAX_DAYS: invalid.append("cumulative-defer-exceeded")
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-defer")
 if n.get("new_deadline_after_original") is not True: invalid.append("new-deadline-must-be-after-original")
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
    invalid.append("completed-not-deferrable:"+st)
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("defer_ref"):p for p in prior_entries}; dup=0
 if n.get("defer_ref") in seen:
  if seen[n["defer_ref"]]==n: dup=1
  else: invalid.append("defer-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 deferrable_count=sum(1 for st in spec if states.get(st)!="completed" and st not in overdue)
 rows=[]
 if not invalid and not queued and typ=="detail":
  rows=[{"slip_no":spec[st]["slip_no"],"step":st,"index":spec[st]["index"],
    "expected_receipts":spec[st]["expected_receipts"],"state":states[st],
    "defer_state":"would-defer","fingerprint":spec[st]["fingerprint"]} for st in steps]
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_deferrals":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "deferrable_count":deferrable_count if ok and not queued else 0,
  "partial_deferral":bool(ok and typ=="detail" and 0<len(steps)<13),
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"deferred":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]; waiting=allsteps[1:]
 spec={x["step"]:x for x in slips()}
 base={"registered_steps":allsteps}
 s["all_registered"]=deferral_gate({"deferral":_u(),**base})
 s["frontier_detail"]=deferral_gate({"deferral":_u(steps=["dispatch"]),**base})
 s["waiting_detail"]=deferral_gate({"deferral":_u(steps=waiting),**base})
 s["partial3"]=deferral_gate({"deferral":_u(steps=allsteps[:3]),**base})
 s["unregistered_detail"]=deferral_gate({"deferral":_u(),"registered_steps":[]})
 s["commander_summary"]=deferral_gate({"deferral":_u(type="summary",steps=[]),**base})
 s["james_summary"]=deferral_gate({"deferral":_u(target="james",type="summary",steps=[]),**base})
 s["peer_summary"]=deferral_gate({"deferral":_u(target="liudi-s1",type="summary",steps=[]),**base})
 s["fields_subset"]=deferral_gate({"deferral":_u(fields=["slip_no","defer_state"]),**base})
 s["defer_boundary"]=deferral_gate({"deferral":_u(defer_days=30,prior_deferred_days=30,prior_deferrals=2),**base})
 s["defer_day1"]=deferral_gate({"deferral":_u(defer_days=1),**base})
 s["commander_order_reason"]=deferral_gate({"deferral":_u(reason="commander-order"),**base})
 s["dependency_wait_reason"]=deferral_gate({"deferral":_u(reason="dependency-wait"),**base})
 s["presented_fingerprints_ok"]=deferral_gate({"deferral":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**base})
 s["rate_boundary"]=deferral_gate({"deferral":_u(rate=10),**base})
 n=_u(); s["duplicate_idempotent"]=deferral_gate({"deferral":n,**base,"prior_entries":[dict(n)]})
 s["night_queued"]=deferral_gate({"deferral":_u(),**base,"night":True})
 s["offline_queued"]=deferral_gate({"deferral":_u(),**base,"offline":True})
 s["james_detail"]=deferral_gate({"deferral":_u(target="james"),**base})
 s["peer_detail"]=deferral_gate({"deferral":_u(target="liudi-s3"),**base})
 s["public_blocked"]=deferral_gate({"deferral":_u(target="public",type="summary",steps=[]),**base})
 s["unknown_target"]=deferral_gate({"deferral":_u(target="nobody",type="summary",steps=[]),**base})
 s["proposer_wrong"]=deferral_gate({"deferral":_u(proposer="commander"),**base})
 s["approver_james"]=deferral_gate({"deferral":_u(approver="james"),**base})
 s["approver_self"]=deferral_gate({"deferral":_u(approver=OPERATOR),**base})
 s["approval_conditional"]=deferral_gate({"deferral":_u(approval="approve-with-conditions"),**base})
 s["approval_rejected"]=deferral_gate({"deferral":_u(approval="reject"),**base})
 s["approval_ref_reuse"]=deferral_gate({"deferral":_u(approval_ref="DFR-1"),**base})
 s["purpose_missing"]=deferral_gate({"deferral":_u(purpose=""),**base})
 s["type_invalid"]=deferral_gate({"deferral":_u(type="everything"),**base})
 s["reason_invalid"]=deferral_gate({"deferral":_u(reason="whim"),**base})
 s["reason_missing"]=deferral_gate({"deferral":_u(reason=""),**base})
 s["defer_zero"]=deferral_gate({"deferral":_u(defer_days=0),**base})
 s["defer_31"]=deferral_gate({"deferral":_u(defer_days=31),**base})
 s["cumulative_exceeded"]=deferral_gate({"deferral":_u(defer_days=14,prior_deferred_days=50),**base})
 s["count_exceeded"]=deferral_gate({"deferral":_u(prior_deferrals=3),**base})
 s["prior_invalid"]=deferral_gate({"deferral":_u(prior_deferrals=-1),**base})
 s["silent_defer"]=deferral_gate({"deferral":_u(notice=False),**base})
 s["deadline_not_after"]=deferral_gate({"deferral":_u(new_deadline_after_original=False),**base})
 s["overdue_not_deferrable"]=deferral_gate({"deferral":_u(),**base,"overdue_steps":allsteps})
 s["partially_overdue"]=deferral_gate({"deferral":_u(),**base,"overdue_steps":allsteps[:3]})
 s["overdue_unknown"]=deferral_gate({"deferral":_u(steps=["dispatch"]),**base,"overdue_steps":["bogus"]})
 s["completed_not_deferrable"]=deferral_gate({"deferral":_u(),**base,"completed_steps":allsteps})
 s["fingerprint_drift"]=deferral_gate({"deferral":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**base})
 s["steps_missing"]=deferral_gate({"deferral":_u(steps=[]),**base})
 s["batch_exceeded"]=deferral_gate({"deferral":_u(steps=allsteps+["dispatch"]),**base})
 s["unknown_step"]=deferral_gate({"deferral":_u(steps=["bogus"]),**base})
 s["duplicate_step"]=deferral_gate({"deferral":_u(steps=["dispatch","dispatch"]),**base})
 s["summary_with_steps"]=deferral_gate({"deferral":_u(type="summary"),**base})
 s["anti_dup_field"]=deferral_gate({"deferral":_u(fields=["anti_dup_code"]),**base})
 s["evidence_field"]=deferral_gate({"deferral":_u(fields=["evidence"]),**base})
 s["letter_ref_field"]=deferral_gate({"deferral":_u(fields=["letter_ref"]),**base})
 s["rate_11"]=deferral_gate({"deferral":_u(rate=11),**base})
 s["ref_reused"]=deferral_gate({"deferral":_u(steps=waiting),**base,"prior_entries":[n]})
 s["upstream_invalid"]=deferral_gate({"deferral":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=deferral_gate({"deferral":_u(),**base,"claimed_ack":True})
 s["deferred_claim"]=deferral_gate({"deferral":_u(),**base,"claimed_deferred":True})
 s["overwrite_claim"]=deferral_gate({"deferral":_u(),**base,"claimed_overwrite":True})
 s["delete_claim"]=deferral_gate({"deferral":_u(),**base,"claimed_deleted":True})
 s["credential_key"]=deferral_gate({"deferral":_u(),**base,"credential":"x"})
 s["price_field"]=deferral_gate({"deferral":_u(),**base,"price":1})
 s["closed_claim"]=deferral_gate({"deferral":_u(),**base,"claimed_closed":True})
 s["commercial_claim"]=deferral_gate({"deferral":_u(),**base,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 fz=json.loads((HERE/"receipt-dispatch-registration-freeze-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"deferral_types":len(DF_TYPES),
  "reasons":len(REASONS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "freeze_fingerprints_unique":len({x["freeze_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,"defer_max_days":DEFER_MAX_DAYS,
  "max_deferrals":MAX_DEFERRALS,"cumulative_max_days":CUMULATIVE_MAX_DAYS,
  "upstream_match":fz["totals"]["slips"]==13 and fz["totals"]["expected_receipts"]==3793
    and fz["totals"]["true_registered"]==0 and fz["totals"]["true_frozen"]==0,
  "true_registered":0,"true_deferred":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "deferral_types":DF_TYPES,"reasons":REASONS,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"延期齐≠已延期≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段延期/冻结指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，只延期限不改单号指纹预期、新期限须晚于原期限，原因白名单4种，单次1-30天累计上限60天次数上限3防无限拖，已完成与已超期挡，延期须通知不静默延，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-deferral-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "reason_invalid","reason_missing","defer_zero","defer_31","cumulative_exceeded",
 "count_exceeded","prior_invalid","silent_defer","deadline_not_after",
 "overdue_not_deferrable","partially_overdue","overdue_unknown",
 "completed_not_deferrable","fingerprint_drift",
 "steps_missing","batch_exceeded","unknown_step","duplicate_step",
 "summary_with_steps","anti_dup_field","evidence_field","letter_ref_field","rate_11",
 "ref_reused","upstream_invalid","ack_claim","deferred_claim",
 "overwrite_claim","delete_claim","credential_key","price_field","closed_claim",
 "commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["reasons"]!=4: b.append("reasons")
 if (t["batch_max"],t["rate_max"],t["defer_max_days"],t["max_deferrals"],t["cumulative_max_days"])!=(13,10,30,3,60): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["freeze_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_deferred"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if len(sc["all_registered"]["rows"])!=13 or sc["all_registered"]["deferrable_count"]!=13: b.append("all")
 if sc["all_registered"]["deferred"] or sc["all_registered"]["closed"]!=0 or sc["all_registered"]["next_batch_unlocked"]!=0: b.append("all-not-deferred")
 if [r["step"] for r in sc["frontier_detail"]["rows"]]!=["dispatch"]: b.append("frontier")
 if len(sc["waiting_detail"]["rows"])!=12: b.append("waiting")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_deferral"]: b.append("partial3")
 if len(sc["unregistered_detail"]["rows"])!=13: b.append("unregistered")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in sc["all_registered"]["rows"]): b.append("row-whitelist")
 if any(r["defer_state"]!="would-defer" for r in sc["all_registered"]["rows"]): b.append("row-defer-state")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "defer_boundary","defer_day1","commander_order_reason",
           "dependency_wait_reason","presented_fingerprints_ok","rate_boundary"):
  if not sc[k]["valid"] or sc[k]["deferred"]: b.append(k)
 if sc["james_summary"]["deferrable_count"]!=13 or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_deferrals"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["deferred"] for x in d["scenes"]): b.append("no-ack-deferred")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真延期不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记延期前置包（未发送）\n\n13单逐单13字段延期/冻结指纹各13唯一，预期回执3793封提案，只延期限不改单号指纹、新期限晚于原期限、原因白名单4种、单次1-30天累计60天次数3、已完成已超期挡、须通知不静默延，载荷白名单7字段，真登记0真延期0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
