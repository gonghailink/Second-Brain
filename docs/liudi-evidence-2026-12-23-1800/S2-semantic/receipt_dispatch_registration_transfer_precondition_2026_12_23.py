#!/usr/bin/env python3
"""语义派单登记转让前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记延期只判期限、登记冻结只判冻写不冻读、登记查询
只判逐查、登记催办只判停滞——13单登记保管权转让面无一处实算：谁提谁批、
转出席只认现保管席、接收席白名单与James/公开/未知作接收席怎样挡、自转
怎样挡、接收席须确认接收不静默转、转让只转保管不改单号/指纹/预期/状态、
原因白名单、已完成/已冻结单能不能转、转让次数上限防来回倒手、指纹钉版、
提案/批准席分级、批准信独立、夜里离线、幂等、转让≠已转让≠已登记≠已销账
（同名件0、开关账「语义派单登记转让」命中0）。本包真调用上游延期件slips与
通知件状态派生聚合，不复制延期/冻结/催办/通知/查询/登记判定、不改上游本体；
只读本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费不删除
不真转让，商用升James price=null。
接口卡五栏：
 输入 登记13单+转让条目SIM（提案席/批准席/批准/批准信/受众/用途/transfer_ref/
        类型/单集/转出席/接收席/原因/既往转让次数/已冻结集/接收确认/通知/
        呈递指纹/字段/限速）；
 输出 13单转让规格/可转让命中行/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/转出席错/接收席非法自转/原因非法/次数超限/已完成/
        已冻结/接收未确认/静默转让不通知/指纹漂移/单集未知重复超限/
        汇总带单/防重码证据字段/上游登记无效/ref复用/限速/ack/已转让宣称/
        覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真转让0+真派发0+已销账0+真数未动+--transfer拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_deferral_precondition_2026_12_23 as _dfr
_ntf=_dfr._ntf
OUT=HERE/"receipt-dispatch-registration-transfer-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-transfer-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred","transferred"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "from_seat","allowed_to_seats","max_transfers","receiver_accept_required",
 "payload_fields","deferral_fingerprint","fingerprint"]
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","state","transfer_state","fingerprint"]
TR_TYPES=["detail","summary"]
REASONS=["capacity-balance","seat-specialization","incident-handover","commander-order"]
TO_SEATS=["liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6","commander"]
EVENTS=list(_ntf.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10; MAX_TRANSFERS=3
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "from-seat-current-custodian-liudi-s2-only-to-seat-whitelist-peer-commander-james-public-unknown-self-transfer-blocked",
 "reason-whitelist-4-capacity-balance-seat-specialization-incident-handover-commander-order",
 "transfer-custody-only-slip-no-fingerprint-expected-state-unchanged",
 "receiver-accept-required-no-silent-transfer-notice-required",
 "max-3-transfers-prior-count-declared-no-ping-pong",
 "only-not-completed-not-frozen-slips-transferrable",
 "slip-no-unchanged-fingerprint-pinned-drift-blocked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-purpose-transfer-ref-batch13-rate10-night-offline-queue",
 "transfer-ne-transferred-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _dfr.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","from_seat":OPERATOR,
   "allowed_to_seats":list(TO_SEATS),"max_transfers":MAX_TRANSFERS,
   "receiver_accept_required":True,"payload_fields":list(PAYLOAD_FIELDS),
   "deferral_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base); out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _u(**kw):
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-transfer","transfer_ref":"TRF-1",
    "type":"detail","steps":[x["step"] for x in slips()],
    "from_seat":OPERATOR,"to_seat":"liudi-s3",
    "reason":"capacity-balance","prior_transfers":0,
    "receiver_accept":True,"notice":True}
 u.update(kw); return u
def transfer_gate(entry=None):
 e=entry or {}; n=dict(e.get("transfer") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_transferred","claimed_deferred"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "transfer_ref","type","from_seat","to_seat","reason")):
  invalid.append("transfer-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("transfer_ref"):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in TR_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in TR_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("from_seat") not in (None,"",OPERATOR): invalid.append("from-seat-not-custodian")
 if n.get("to_seat")==OPERATOR and n.get("from_seat")==OPERATOR:
  invalid.append("self-transfer-blocked")
 elif n.get("to_seat") not in (None,"") and n.get("to_seat") not in TO_SEATS:
  invalid.append("to-seat-not-whitelisted:"+str(n.get("to_seat")))
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 spec={s["step"]:s for s in slips()}; steps=list(n.get("steps") or [])
 frozen=list(e.get("frozen_steps") or [])
 for st in frozen:
  if st not in spec: invalid.append("frozen-unknown-step:"+str(st))
 if typ=="detail":
  if not steps: invalid.append("steps-missing")
  if len(steps)>BATCH_MAX: invalid.append("batch-exceeded")
  if len(set(steps))!=len(steps): invalid.append("step-duplicate")
  for st in steps:
   if st not in spec: invalid.append("unknown-step:"+str(st))
   elif st in frozen: invalid.append("frozen-not-transferrable:"+st)
 if typ=="summary" and steps: invalid.append("summary-with-steps")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 prior=n.get("prior_transfers",0)
 if not _int(prior) or prior<0: invalid.append("prior-transfers-invalid")
 elif prior>=MAX_TRANSFERS: invalid.append("transfer-count-exceeded")
 if n.get("receiver_accept") is not True: invalid.append("receiver-accept-required")
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-transfer")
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
    invalid.append("completed-not-transferrable:"+st)
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("transfer_ref"):p for p in prior_entries}; dup=0
 if n.get("transfer_ref") in seen:
  if seen[n["transfer_ref"]]==n: dup=1
  else: invalid.append("transfer-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 transferrable_count=sum(1 for st in spec if states.get(st)!="completed" and st not in frozen)
 rows=[]
 if not invalid and not queued and typ=="detail":
  rows=[{"slip_no":spec[st]["slip_no"],"step":st,"index":spec[st]["index"],
    "expected_receipts":spec[st]["expected_receipts"],"state":states[st],
    "transfer_state":"would-transfer","fingerprint":spec[st]["fingerprint"]} for st in steps]
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_transfers":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "transferrable_count":transferrable_count if ok and not queued else 0,
  "partial_transfer":bool(ok and typ=="detail" and 0<len(steps)<13),
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"transferred":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]; waiting=allsteps[1:]
 spec={x["step"]:x for x in slips()}
 base={"registered_steps":allsteps}
 s["all_registered"]=transfer_gate({"transfer":_u(),**base})
 s["frontier_detail"]=transfer_gate({"transfer":_u(steps=["dispatch"]),**base})
 s["waiting_detail"]=transfer_gate({"transfer":_u(steps=waiting),**base})
 s["partial3"]=transfer_gate({"transfer":_u(steps=allsteps[:3]),**base})
 s["unregistered_detail"]=transfer_gate({"transfer":_u(),"registered_steps":[]})
 s["commander_summary"]=transfer_gate({"transfer":_u(type="summary",steps=[]),**base})
 s["james_summary"]=transfer_gate({"transfer":_u(target="james",type="summary",steps=[]),**base})
 s["peer_summary"]=transfer_gate({"transfer":_u(target="liudi-s1",type="summary",steps=[]),**base})
 s["fields_subset"]=transfer_gate({"transfer":_u(fields=["slip_no","transfer_state"]),**base})
 s["to_commander"]=transfer_gate({"transfer":_u(to_seat="commander"),**base})
 s["to_peer_s6"]=transfer_gate({"transfer":_u(to_seat="liudi-s6"),**base})
 s["commander_order_reason"]=transfer_gate({"transfer":_u(reason="commander-order"),**base})
 s["incident_handover_reason"]=transfer_gate({"transfer":_u(reason="incident-handover"),**base})
 s["presented_fingerprints_ok"]=transfer_gate({"transfer":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**base})
 s["rate_boundary"]=transfer_gate({"transfer":_u(rate=10),**base})
 s["prior_boundary"]=transfer_gate({"transfer":_u(prior_transfers=2),**base})
 n=_u(); s["duplicate_idempotent"]=transfer_gate({"transfer":n,**base,"prior_entries":[dict(n)]})
 s["night_queued"]=transfer_gate({"transfer":_u(),**base,"night":True})
 s["offline_queued"]=transfer_gate({"transfer":_u(),**base,"offline":True})
 s["james_detail"]=transfer_gate({"transfer":_u(target="james"),**base})
 s["peer_detail"]=transfer_gate({"transfer":_u(target="liudi-s3"),**base})
 s["public_blocked"]=transfer_gate({"transfer":_u(target="public",type="summary",steps=[]),**base})
 s["unknown_target"]=transfer_gate({"transfer":_u(target="nobody",type="summary",steps=[]),**base})
 s["proposer_wrong"]=transfer_gate({"transfer":_u(proposer="commander"),**base})
 s["approver_james"]=transfer_gate({"transfer":_u(approver="james"),**base})
 s["approver_self"]=transfer_gate({"transfer":_u(approver=OPERATOR),**base})
 s["approval_conditional"]=transfer_gate({"transfer":_u(approval="approve-with-conditions"),**base})
 s["approval_rejected"]=transfer_gate({"transfer":_u(approval="reject"),**base})
 s["approval_ref_reuse"]=transfer_gate({"transfer":_u(approval_ref="TRF-1"),**base})
 s["purpose_missing"]=transfer_gate({"transfer":_u(purpose=""),**base})
 s["type_invalid"]=transfer_gate({"transfer":_u(type="everything"),**base})
 s["from_seat_wrong"]=transfer_gate({"transfer":_u(from_seat="liudi-s3"),**base})
 s["self_transfer"]=transfer_gate({"transfer":_u(to_seat=OPERATOR),**base})
 s["to_james"]=transfer_gate({"transfer":_u(to_seat="james"),**base})
 s["to_public"]=transfer_gate({"transfer":_u(to_seat="public"),**base})
 s["to_unknown"]=transfer_gate({"transfer":_u(to_seat="nobody"),**base})
 s["reason_invalid"]=transfer_gate({"transfer":_u(reason="whim"),**base})
 s["reason_missing"]=transfer_gate({"transfer":_u(reason=""),**base})
 s["count_exceeded"]=transfer_gate({"transfer":_u(prior_transfers=3),**base})
 s["prior_invalid"]=transfer_gate({"transfer":_u(prior_transfers=-1),**base})
 s["receiver_not_accept"]=transfer_gate({"transfer":_u(receiver_accept=False),**base})
 s["silent_transfer"]=transfer_gate({"transfer":_u(notice=False),**base})
 s["frozen_not_transferrable"]=transfer_gate({"transfer":_u(),**base,"frozen_steps":allsteps})
 s["partially_frozen"]=transfer_gate({"transfer":_u(),**base,"frozen_steps":allsteps[:3]})
 s["frozen_unknown"]=transfer_gate({"transfer":_u(steps=["dispatch"]),**base,"frozen_steps":["bogus"]})
 s["completed_not_transferrable"]=transfer_gate({"transfer":_u(),**base,"completed_steps":allsteps})
 s["fingerprint_drift"]=transfer_gate({"transfer":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**base})
 s["steps_missing"]=transfer_gate({"transfer":_u(steps=[]),**base})
 s["batch_exceeded"]=transfer_gate({"transfer":_u(steps=allsteps+["dispatch"]),**base})
 s["unknown_step"]=transfer_gate({"transfer":_u(steps=["bogus"]),**base})
 s["duplicate_step"]=transfer_gate({"transfer":_u(steps=["dispatch","dispatch"]),**base})
 s["summary_with_steps"]=transfer_gate({"transfer":_u(type="summary"),**base})
 s["anti_dup_field"]=transfer_gate({"transfer":_u(fields=["anti_dup_code"]),**base})
 s["evidence_field"]=transfer_gate({"transfer":_u(fields=["evidence"]),**base})
 s["letter_ref_field"]=transfer_gate({"transfer":_u(fields=["letter_ref"]),**base})
 s["rate_11"]=transfer_gate({"transfer":_u(rate=11),**base})
 s["ref_reused"]=transfer_gate({"transfer":_u(steps=waiting),**base,"prior_entries":[n]})
 s["upstream_invalid"]=transfer_gate({"transfer":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=transfer_gate({"transfer":_u(),**base,"claimed_ack":True})
 s["transferred_claim"]=transfer_gate({"transfer":_u(),**base,"claimed_transferred":True})
 s["overwrite_claim"]=transfer_gate({"transfer":_u(),**base,"claimed_overwrite":True})
 s["delete_claim"]=transfer_gate({"transfer":_u(),**base,"claimed_deleted":True})
 s["credential_key"]=transfer_gate({"transfer":_u(),**base,"credential":"x"})
 s["price_field"]=transfer_gate({"transfer":_u(),**base,"price":1})
 s["closed_claim"]=transfer_gate({"transfer":_u(),**base,"claimed_closed":True})
 s["commercial_claim"]=transfer_gate({"transfer":_u(),**base,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 df=json.loads((HERE/"receipt-dispatch-registration-deferral-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"transfer_types":len(TR_TYPES),
  "reasons":len(REASONS),"to_seats":len(TO_SEATS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "deferral_fingerprints_unique":len({x["deferral_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,"max_transfers":MAX_TRANSFERS,
  "upstream_match":df["totals"]["slips"]==13 and df["totals"]["expected_receipts"]==3793
    and df["totals"]["true_registered"]==0 and df["totals"]["true_deferred"]==0,
  "true_registered":0,"true_transferred":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "transfer_types":TR_TYPES,"reasons":REASONS,"to_seats":TO_SEATS,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"转让齐≠已转让≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段转让/延期指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，只转保管不改单号指纹预期状态、转出席只认现保管liudi-s2、接收席白名单五席加指挥官自转与James公开未知挡、接收须确认须通知不静默转，原因白名单4种，次数上限3防来回倒手，已完成与已冻结挡，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-transfer-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "from_seat_wrong","self_transfer","to_james","to_public","to_unknown",
 "reason_invalid","reason_missing","count_exceeded","prior_invalid",
 "receiver_not_accept","silent_transfer","frozen_not_transferrable",
 "partially_frozen","frozen_unknown","completed_not_transferrable",
 "fingerprint_drift","steps_missing","batch_exceeded","unknown_step",
 "duplicate_step","summary_with_steps","anti_dup_field","evidence_field",
 "letter_ref_field","rate_11","ref_reused","upstream_invalid","ack_claim",
 "transferred_claim","overwrite_claim","delete_claim","credential_key",
 "price_field","closed_claim","commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["reasons"]!=4 or t["to_seats"]!=6: b.append("reasons-to-seats")
 if (t["batch_max"],t["rate_max"],t["max_transfers"])!=(13,10,3): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["deferral_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_transferred"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if len(sc["all_registered"]["rows"])!=13 or sc["all_registered"]["transferrable_count"]!=13: b.append("all")
 if sc["all_registered"]["transferred"] or sc["all_registered"]["closed"]!=0 or sc["all_registered"]["next_batch_unlocked"]!=0: b.append("all-not-transferred")
 if [r["step"] for r in sc["frontier_detail"]["rows"]]!=["dispatch"]: b.append("frontier")
 if len(sc["waiting_detail"]["rows"])!=12: b.append("waiting")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_transfer"]: b.append("partial3")
 if len(sc["unregistered_detail"]["rows"])!=13: b.append("unregistered")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in sc["all_registered"]["rows"]): b.append("row-whitelist")
 if any(r["transfer_state"]!="would-transfer" for r in sc["all_registered"]["rows"]): b.append("row-transfer-state")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "to_commander","to_peer_s6","commander_order_reason",
           "incident_handover_reason","presented_fingerprints_ok","rate_boundary",
           "prior_boundary"):
  if not sc[k]["valid"] or sc[k]["transferred"]: b.append(k)
 if sc["james_summary"]["transferrable_count"]!=13 or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_transfers"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["transferred"] for x in d["scenes"]): b.append("no-ack-transferred")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--transfer","--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真转让不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记转让前置包（未发送）\n\n13单逐单13字段转让/延期指纹各13唯一，预期回执3793封提案，只转保管不改单号指纹状态、转出席只认现保管、接收席白名单五席加指挥官自转挡、接收须确认须通知、原因白名单4种、次数上限3、已完成已冻结挡，载荷白名单7字段，真登记0真转让0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
