#!/usr/bin/env python3
"""语义派单登记回滚前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。派单登记升级只判v1升v2（回滚计划只作必填字段）、
登记查询只判逐查、登记催办只判停滞——13单登记回滚面无一处实算：v2回v1
只认已升级单还是任一单可回、触发因白名单、回滚窗与过窗挡、v2期新登记
保留双读还是丢弃、指纹逆映射钉版、已完成/未升级挡、提案/批准席分级、
批准信独立、夜里离线、幂等、回滚≠已回滚≠已迁移≠已销账（同名件0、
开关账「语义派单登记回滚」命中0）。本包真调用上游升级件slips与通知件
状态派生聚合，不复制升级/催办/通知/查询/登记判定、不改上游本体；只读
本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费不删除
不真回滚不真迁移，商用升James price=null。
接口卡五栏：
 输入 登记13单+回滚条目SIM（提案席/批准席/批准/批准信/受众/用途/rollback_ref/
        类型/源版/目标版/单集/已升级集/触发因/回滚窗天数/升级后天数/
        保留v2登记/丢弃v2/双读/改单号/呈递逆指纹/字段/限速）；
 输出 13单回滚规格/可回滚命中行/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/再升同版跳版未知版本/未升级/已完成/触发因非法/
        回滚窗非法过窗/丢弃v2/不保留v2/双读关/改单号/逆指纹漂移/单集未知
        重复超限/汇总带单/防重码证据字段/上游登记无效/ref复用/限速/ack/
        已回滚已迁移宣称/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真回滚0+真迁移0+真派发0+已销账0+真数未动+--rollback拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_upgrade_precondition_2026_12_23 as _upg
_ntf=_upg._ntf
OUT=HERE/"receipt-dispatch-registration-rollback-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-rollback-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "from_version","to_version","dual_read_required","window_max_days",
 "payload_fields","upgrade_fingerprint","fingerprint"]
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","state","to_version","fingerprint"]
RB_TYPES=["detail","summary"]
TRIGGERS=["upgrade-defect","fingerprint-mismatch","intake-regression","commander-order"]
EVENTS=list(_ntf.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10; WINDOW_MAX=30
FROM_VERSION="v2"; TO_VERSION="v1"
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "version-v2-to-v1-only-reupgrade-same-skip-unknown-blocked",
 "only-already-upgraded-slips-rollbackable-not-upgraded-completed-blocked",
 "trigger-whitelist-4-upgrade-defect-fingerprint-mismatch-intake-regression-commander-order",
 "window-1-to-30-days-after-window-blocked",
 "v2-registrations-retained-dual-read-discard-v2-blocked",
 "slip-no-unchanged-inverse-fingerprint-mapping-pinned-drift-blocked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence",
 "purpose-rollback-ref-batch13-rate10-proposal-night-offline-queue-no-rollback",
 "rollback-ne-rolled-back-ne-migrated-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _upg.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","from_version":FROM_VERSION,"to_version":TO_VERSION,
   "dual_read_required":True,"window_max_days":WINDOW_MAX,
   "payload_fields":list(PAYLOAD_FIELDS),
   "upgrade_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base); out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _u(**kw):
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-rollback","rollback_ref":"RBK-1",
    "type":"detail","from_version":FROM_VERSION,"to_version":TO_VERSION,
    "steps":[x["step"] for x in slips()],"trigger":"upgrade-defect",
    "window_days":30,"days_since_upgrade":0,"retain_v2":True,
    "discard_v2":False,"dual_read":True,"rename_slips":False}
 u.update(kw); return u
def rollback_gate(entry=None):
 e=entry or {}; n=dict(e.get("rollback") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_rolled_back","claimed_migrated","claimed_upgraded"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "rollback_ref","type","from_version","to_version","trigger")):
  invalid.append("rollback-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref") in (n.get("rollback_ref"),e.get("upgrade_ref")):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in RB_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in RB_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 fv,tv=n.get("from_version"),n.get("to_version")
 if (fv,tv)!=(FROM_VERSION,TO_VERSION):
  if fv==tv: invalid.append("same-version-blocked")
  elif (fv,tv)==(TO_VERSION,FROM_VERSION): invalid.append("reupgrade-blocked")
  elif fv==FROM_VERSION and tv not in (FROM_VERSION,TO_VERSION): invalid.append("skip-or-unknown-version-blocked")
  else: invalid.append("version-pair-invalid:"+str(fv)+"->"+str(tv))
 if n.get("trigger") not in (None,"") and n.get("trigger") not in TRIGGERS:
  invalid.append("trigger-not-whitelisted:"+str(n.get("trigger")))
 spec={s["step"]:s for s in slips()}; steps=list(n.get("steps") or [])
 upgraded=list(e.get("upgraded_steps") or [])
 for st in upgraded:
  if st not in spec: invalid.append("upgraded-unknown-step:"+str(st))
 if typ=="detail":
  if not steps: invalid.append("steps-missing")
  if len(steps)>BATCH_MAX: invalid.append("batch-exceeded")
  if len(set(steps))!=len(steps): invalid.append("step-duplicate")
  for st in steps:
   if st not in spec: invalid.append("unknown-step:"+str(st))
   elif st not in upgraded: invalid.append("not-upgraded:"+st)
 if typ=="summary" and steps: invalid.append("summary-with-steps")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 win=n.get("window_days"); since=n.get("days_since_upgrade",0)
 if not _int(win) or win<1 or win>WINDOW_MAX: invalid.append("window-invalid")
 if not _int(since) or since<0: invalid.append("days-since-upgrade-invalid")
 elif _int(win) and since>win: invalid.append("after-window-blocked")
 if n.get("retain_v2") is not True: invalid.append("v2-registrations-must-retain")
 if n.get("discard_v2"): invalid.append("discard-v2-blocked")
 if n.get("dual_read") is not True: invalid.append("dual-read-required")
 if n.get("rename_slips"): invalid.append("slip-no-must-not-change")
 presented=n.get("presented_fingerprints") or {}
 if not isinstance(presented,dict): invalid.append("presented-fingerprints-invalid")
 else:
  for st,fp in presented.items():
   if st not in spec: invalid.append("presented-unknown-step:"+str(st))
   elif fp!=spec[st]["fingerprint"]: invalid.append("inverse-fingerprint-drift:"+str(st))
 rate=n.get("rate",1)
 if not _int(rate) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in n.get("fields") or []:
  if f not in PAYLOAD_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 states,upstream_ok=_ntf._states(e)
 if not upstream_ok or len(states)!=13: invalid.append("upstream-registration-invalid")
 elif typ=="detail":
  for st in steps:
   if st in spec and states.get(st)=="completed":
    invalid.append("completed-not-rollbackable:"+st)
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("rollback_ref"):p for p in prior_entries}; dup=0
 if n.get("rollback_ref") in seen:
  if seen[n["rollback_ref"]]==n: dup=1
  else: invalid.append("rollback-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 rollbackable_count=sum(1 for st in upgraded if st in spec and states.get(st)!="completed")
 rows=[]
 if not invalid and not queued and typ=="detail":
  rows=[{"slip_no":spec[st]["slip_no"],"step":st,"index":spec[st]["index"],
    "expected_receipts":spec[st]["expected_receipts"],"state":states[st],
    "to_version":TO_VERSION,"fingerprint":spec[st]["fingerprint"]} for st in steps]
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_rollbacks":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "rollbackable_count":rollbackable_count if ok and not queued else 0,
  "partial_rollback":bool(ok and typ=="detail" and 0<len(steps)<13),
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"rolled_back":False,"migrated":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]; waiting=allsteps[1:]
 spec={x["step"]:x for x in slips()}
 base={"registered_steps":allsteps,"upgraded_steps":allsteps}
 s["all_upgraded"]=rollback_gate({"rollback":_u(),**base})
 s["frontier_detail"]=rollback_gate({"rollback":_u(steps=["dispatch"]),**base})
 s["waiting_detail"]=rollback_gate({"rollback":_u(steps=waiting),**base})
 s["partial3"]=rollback_gate({"rollback":_u(steps=allsteps[:3]),**base})
 s["commander_summary"]=rollback_gate({"rollback":_u(type="summary",steps=[]),**base})
 s["james_summary"]=rollback_gate({"rollback":_u(target="james",type="summary",steps=[]),**base})
 s["peer_summary"]=rollback_gate({"rollback":_u(target="liudi-s1",type="summary",steps=[]),**base})
 s["fields_subset"]=rollback_gate({"rollback":_u(fields=["slip_no","to_version"]),**base})
 s["window_boundary"]=rollback_gate({"rollback":_u(window_days=30,days_since_upgrade=30),**base})
 s["window_day0"]=rollback_gate({"rollback":_u(days_since_upgrade=0),**base})
 s["commander_order_trigger"]=rollback_gate({"rollback":_u(trigger="commander-order"),**base})
 s["presented_fingerprints_ok"]=rollback_gate({"rollback":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**base})
 s["rate_boundary"]=rollback_gate({"rollback":_u(rate=10),**base})
 n=_u(); s["duplicate_idempotent"]=rollback_gate({"rollback":n,**base,"prior_entries":[dict(n)]})
 s["night_queued"]=rollback_gate({"rollback":_u(),**base,"night":True})
 s["offline_queued"]=rollback_gate({"rollback":_u(),**base,"offline":True})
 s["james_detail"]=rollback_gate({"rollback":_u(target="james"),**base})
 s["peer_detail"]=rollback_gate({"rollback":_u(target="liudi-s3"),**base})
 s["public_blocked"]=rollback_gate({"rollback":_u(target="public",type="summary",steps=[]),**base})
 s["unknown_target"]=rollback_gate({"rollback":_u(target="nobody",type="summary",steps=[]),**base})
 s["proposer_wrong"]=rollback_gate({"rollback":_u(proposer="commander"),**base})
 s["approver_james"]=rollback_gate({"rollback":_u(approver="james"),**base})
 s["approver_self"]=rollback_gate({"rollback":_u(approver=OPERATOR),**base})
 s["approval_conditional"]=rollback_gate({"rollback":_u(approval="approve-with-conditions"),**base})
 s["approval_rejected"]=rollback_gate({"rollback":_u(approval="reject"),**base})
 s["approval_ref_reuse"]=rollback_gate({"rollback":_u(approval_ref="RBK-1"),**base})
 s["purpose_missing"]=rollback_gate({"rollback":_u(purpose=""),**base})
 s["type_invalid"]=rollback_gate({"rollback":_u(type="everything"),**base})
 s["reupgrade"]=rollback_gate({"rollback":_u(from_version="v1",to_version="v2"),**base})
 s["same_version"]=rollback_gate({"rollback":_u(to_version="v2"),**base})
 s["skip_version"]=rollback_gate({"rollback":_u(to_version="v0"),**base})
 s["unknown_version"]=rollback_gate({"rollback":_u(from_version="v9"),**base})
 s["trigger_invalid"]=rollback_gate({"rollback":_u(trigger="whim"),**base})
 s["trigger_missing"]=rollback_gate({"rollback":_u(trigger=""),**base})
 s["not_upgraded"]=rollback_gate({"rollback":_u(),"registered_steps":allsteps,"upgraded_steps":[]})
 s["partially_not_upgraded"]=rollback_gate({"rollback":_u(),"registered_steps":allsteps,"upgraded_steps":allsteps[:3]})
 s["upgraded_unknown"]=rollback_gate({"rollback":_u(steps=["dispatch"]),"registered_steps":allsteps,"upgraded_steps":allsteps+["bogus"]})
 s["completed_not_rollbackable"]=rollback_gate({"rollback":_u(),**base,"completed_steps":allsteps})
 s["window_zero"]=rollback_gate({"rollback":_u(window_days=0),**base})
 s["window_31"]=rollback_gate({"rollback":_u(window_days=31),**base})
 s["after_window"]=rollback_gate({"rollback":_u(days_since_upgrade=31),**base})
 s["days_invalid"]=rollback_gate({"rollback":_u(days_since_upgrade=-1),**base})
 s["retain_v2_off"]=rollback_gate({"rollback":_u(retain_v2=False),**base})
 s["discard_v2"]=rollback_gate({"rollback":_u(discard_v2=True),**base})
 s["dual_read_off"]=rollback_gate({"rollback":_u(dual_read=False),**base})
 s["rename_slips"]=rollback_gate({"rollback":_u(rename_slips=True),**base})
 s["fingerprint_drift"]=rollback_gate({"rollback":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**base})
 s["steps_missing"]=rollback_gate({"rollback":_u(steps=[]),**base})
 s["batch_exceeded"]=rollback_gate({"rollback":_u(steps=allsteps+["dispatch"]),**base})
 s["unknown_step"]=rollback_gate({"rollback":_u(steps=["bogus"]),**base})
 s["duplicate_step"]=rollback_gate({"rollback":_u(steps=["dispatch","dispatch"]),**base})
 s["summary_with_steps"]=rollback_gate({"rollback":_u(type="summary"),**base})
 s["anti_dup_field"]=rollback_gate({"rollback":_u(fields=["anti_dup_code"]),**base})
 s["evidence_field"]=rollback_gate({"rollback":_u(fields=["evidence"]),**base})
 s["letter_ref_field"]=rollback_gate({"rollback":_u(fields=["letter_ref"]),**base})
 s["rate_11"]=rollback_gate({"rollback":_u(rate=11),**base})
 s["ref_reused"]=rollback_gate({"rollback":_u(steps=waiting),**base,"prior_entries":[n]})
 s["upstream_invalid"]=rollback_gate({"rollback":_u(),"registered_steps":["bogus"],"upgraded_steps":allsteps})
 s["ack_claim"]=rollback_gate({"rollback":_u(),**base,"claimed_ack":True})
 s["rolled_back_claim"]=rollback_gate({"rollback":_u(),**base,"claimed_rolled_back":True})
 s["migrated_claim"]=rollback_gate({"rollback":_u(),**base,"claimed_migrated":True})
 s["overwrite_claim"]=rollback_gate({"rollback":_u(),**base,"claimed_overwrite":True})
 s["delete_claim"]=rollback_gate({"rollback":_u(),**base,"claimed_deleted":True})
 s["credential_key"]=rollback_gate({"rollback":_u(),**base,"credential":"x"})
 s["price_field"]=rollback_gate({"rollback":_u(),**base,"price":1})
 s["closed_claim"]=rollback_gate({"rollback":_u(),**base,"claimed_closed":True})
 s["commercial_claim"]=rollback_gate({"rollback":_u(),**base,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 up=json.loads((HERE/"receipt-dispatch-registration-upgrade-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"rollback_types":len(RB_TYPES),
  "triggers":len(TRIGGERS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "upgrade_fingerprints_unique":len({x["upgrade_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,"window_max_days":WINDOW_MAX,
  "from_version":FROM_VERSION,"to_version":TO_VERSION,
  "upstream_match":up["totals"]["slips"]==13 and up["totals"]["expected_receipts"]==3793
    and up["totals"]["true_registered"]==0 and up["totals"]["true_upgraded"]==0,
  "true_registered":0,"true_rolled_back":0,"true_migrated":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "rollback_types":RB_TYPES,"triggers":TRIGGERS,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"回滚齐≠已回滚≠已迁移≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段回滚/升级指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，只认v2回v1、再升同版跳版挡，只认已升级单、未升级与已完成挡，触发因白名单4种，回滚窗1-30天过窗挡，v2期登记保留双读、丢弃整拒，单号不变逆指纹映射钉版，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-rollback-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "reupgrade","same_version","skip_version","unknown_version","trigger_invalid",
 "trigger_missing","not_upgraded","partially_not_upgraded","upgraded_unknown",
 "completed_not_rollbackable","window_zero","window_31","after_window",
 "days_invalid","retain_v2_off","discard_v2","dual_read_off","rename_slips",
 "fingerprint_drift","steps_missing","batch_exceeded","unknown_step","duplicate_step",
 "summary_with_steps","anti_dup_field","evidence_field","letter_ref_field","rate_11",
 "ref_reused","upstream_invalid","ack_claim","rolled_back_claim","migrated_claim",
 "overwrite_claim","delete_claim","credential_key","price_field","closed_claim",
 "commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["triggers"]!=4: b.append("triggers")
 if (t["batch_max"],t["rate_max"],t["window_max_days"])!=(13,10,30): b.append("limits")
 if (t["from_version"],t["to_version"])!=("v2","v1"): b.append("versions")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["upgrade_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_rolled_back"] or t["true_migrated"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if len(sc["all_upgraded"]["rows"])!=13 or sc["all_upgraded"]["rollbackable_count"]!=13: b.append("all")
 if sc["all_upgraded"]["rolled_back"] or sc["all_upgraded"]["migrated"] or sc["all_upgraded"]["closed"]!=0 or sc["all_upgraded"]["next_batch_unlocked"]!=0: b.append("all-not-rolled-back")
 if [r["step"] for r in sc["frontier_detail"]["rows"]]!=["dispatch"]: b.append("frontier")
 if len(sc["waiting_detail"]["rows"])!=12: b.append("waiting")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_rollback"]: b.append("partial3")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in sc["all_upgraded"]["rows"]): b.append("row-whitelist")
 if any(r["to_version"]!="v1" for r in sc["all_upgraded"]["rows"]): b.append("row-version")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "window_boundary","window_day0","commander_order_trigger",
           "presented_fingerprints_ok","rate_boundary"):
  if not sc[k]["valid"] or sc[k]["rolled_back"]: b.append(k)
 if sc["james_summary"]["rollbackable_count"]!=13 or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_rollbacks"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["rolled_back"] or x["migrated"] for x in d["scenes"]): b.append("no-ack-rolled-back")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真回滚不真迁移不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记回滚前置包（未发送）\n\n13单逐单13字段回滚/升级指纹各13唯一，预期回执3793封提案，只认v2回v1、只认已升级单、触发因白名单4种、回滚窗1-30天、v2登记保留双读，载荷白名单7字段，真登记0真回滚0真迁移0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
