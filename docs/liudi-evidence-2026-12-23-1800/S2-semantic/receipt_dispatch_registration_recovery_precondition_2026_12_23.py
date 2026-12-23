#!/usr/bin/env python3
"""语义派单登记恢复前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记归档只判只归已完成/清单钉版/原件保留，登记克隆
只判规格复制，登记查询只判逐查——13单登记恢复面无一处实算：谁提谁批、只从
已完成归档恢复未完成怎样挡、来源层与目的地白名单、清单行数预期校验和对版
才恢复、恢复不覆盖原件不删归档、目标命名空间异源、干跑先行、留存未过期、
原因白名单、须通知不静默恢复、指纹钉版、缺单部分恢复、夜里离线、幂等、
恢复≠已恢复≠已登记≠已销账（同名件0、开关账「语义派单登记恢复」命中0）。
本包真调用上游归档件slips与通知件状态派生聚合，不复制归档/克隆/查询/登记
判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖不首抓不弹卡
不售卖不收费不删除不真恢复，商用升James price=null。
接口卡五栏：
 输入 登记13单+恢复条目SIM（提案席/批准席/批准/批准信/受众/用途/recovery_ref/
        类型/单集/来源层/来源地/目标命名空间/原因/归档引用/留存剩余天数/
        原件保留/归档保留/干跑/通知/呈递指纹/呈递清单/字段/限速）；
 输出 13单恢复规格/恢复命中行/清单/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/原因非法/单集空未知重复超限/未完成恢复/
        来源层hot未知/来源地外部/目标同源非法/归档引用缺复用/留存过期/
        清单漂移/汇总带单/原件不保留/归档不保留/无干跑/静默恢复/指纹漂移/
        防重码证据字段/上游登记无效/ref复用/限速/ack/已恢复宣称/覆盖/
        删原件/删归档/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真恢复0+真派发0+已销账0+真数未动+--recover拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,re,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_archive_precondition_2026_12_23 as _arc
_ntf=_arc._ntf
OUT=HERE/"receipt-dispatch-registration-recovery-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-recovery-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred","transferred","merged","split","cloned","archived","recovered","restored"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "source_tiers","source","target_namespace","payload_fields",
 "archive_fingerprint","fingerprint","recovery_fingerprint"]
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","recovery_state","source_tier","fingerprint"]
RC_TYPES=["detail","summary"]
TIERS=["warm","cold"]
REASONS=["audit-restore","namespace-rebuild","completed-batch-reopen","commander-order"]
SOURCE="local-evidence-archive"
SOURCE_NS="semantic-receipt-registration"
NS_RE=re.compile(r"^[a-z][a-z0-9-]{2,63}$")
EVENTS=list(_ntf.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "only-completed-archived-recoverable-unregistered-ready-waiting-named-blocked",
 "source-tier-warm-cold-hot-blocked-source-local-evidence-archive-only",
 "target-namespace-different-from-source-no-overwrite-original-archive-retained",
 "manifest-rows-expected-checksum-pinned-drift-rejected-before-recovery",
 "dry-run-required-first-no-direct-restore-retention-not-expired",
 "reason-whitelist-4-audit-restore-namespace-rebuild-completed-batch-reopen-commander-order",
 "notice-required-no-silent-recovery-partial-recovery-marked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-purpose-recovery-ref-batch13-rate10-night-offline-queue",
 "recovery-ne-recovered-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _arc.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","source_tiers":list(TIERS),"source":SOURCE,
   "target_namespace":"semantic-receipt-registration-recovered",
   "payload_fields":list(PAYLOAD_FIELDS),
   "archive_fingerprint":s["archive_fingerprint"]}
  base["fingerprint"]=_fp(base)
  base["recovery_fingerprint"]=_fp({"step":s["step"],"fp":base["fingerprint"],"src":SOURCE})
  out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _manifest(spec,steps):
 known=[st for st in steps if st in spec]
 return {"rows":len(known),"expected_receipts":sum(spec[st]["expected_receipts"] for st in known),
  "checksum":_fp(sorted(spec[st]["archive_fingerprint"] for st in known))}
def _u(**kw):
 steps=[x["step"] for x in slips()]
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-recovery","recovery_ref":"RCV-1",
    "type":"detail","steps":steps,"source_tier":"cold","source":SOURCE,
    "target_namespace":"semantic-receipt-registration-recovered",
    "reason":"audit-restore","archive_ref":"ARC-1","retention_days_left":60,
    "original_retained":True,"archive_retained":True,"dry_run":True,"notice":True}
 u.update(kw); return u
def recovery_gate(entry=None):
 e=entry or {}; n=dict(e.get("recovery") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_archived","claimed_recovered","claimed_restored",
           "claimed_delete_archive"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "recovery_ref","type","source_tier","source","target_namespace","reason","archive_ref")):
  invalid.append("recovery-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("recovery_ref"):
  invalid.append("approval-ref-reused")
 if n.get("archive_ref") and n.get("archive_ref")==n.get("recovery_ref"):
  invalid.append("archive-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in RC_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in RC_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 if n.get("source_tier") not in (None,"") and n.get("source_tier") not in TIERS:
  invalid.append("source-tier-not-allowed:"+str(n.get("source_tier")))
 if n.get("source") not in (None,"") and n.get("source")!=SOURCE:
  invalid.append("source-not-allowed:"+str(n.get("source")))
 tns=n.get("target_namespace")
 if tns==SOURCE_NS: invalid.append("target-namespace-same-as-source")
 elif tns and not NS_RE.match(str(tns)): invalid.append("target-namespace-invalid")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 left=n.get("retention_days_left")
 if not _int(left) or left<1: invalid.append("retention-expired-or-invalid")
 if n.get("original_retained") is not True: invalid.append("original-must-be-retained")
 if n.get("archive_retained") is not True: invalid.append("archive-must-be-retained")
 if n.get("dry_run") is not True: invalid.append("dry-run-required-first")
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-recovery")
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
   elif states.get(st)!="completed": invalid.append("not-completed-not-recoverable:"+st)
 if typ=="summary" and steps: invalid.append("summary-with-steps")
 presented=n.get("presented_fingerprints") or {}
 if not isinstance(presented,dict): invalid.append("presented-fingerprints-invalid")
 else:
  for st,fp in presented.items():
   if st not in spec: invalid.append("presented-unknown-step:"+str(st))
   elif fp!=spec[st]["fingerprint"]: invalid.append("fingerprint-drift:"+str(st))
 man=_manifest(spec,steps)
 pm=n.get("presented_manifest")
 if pm is not None:
  if not isinstance(pm,dict): invalid.append("presented-manifest-invalid")
  else:
   for k in ("rows","expected_receipts","checksum"):
    if pm.get(k)!=man[k]: invalid.append("manifest-drift:"+k)
 rate=n.get("rate",1)
 if not _int(rate) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in n.get("fields") or []:
  if f not in PAYLOAD_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("recovery_ref"):p for p in prior_entries}; dup=0
 if n.get("recovery_ref") in seen:
  if seen[n["recovery_ref"]]==n: dup=1
  else: invalid.append("recovery-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 recoverable=sum(1 for v in states.values() if v=="completed")
 known=[st for st in steps if st in spec]
 rows=[]
 if not invalid and not queued and typ=="detail":
  for st in sorted(known,key=lambda x:spec[x]["index"]):
   rows.append({"slip_no":spec[st]["slip_no"],"step":st,
    "index":spec[st]["index"],"expected_receipts":spec[st]["expected_receipts"],
    "recovery_state":"recovery-pending","source_tier":n.get("source_tier"),
    "fingerprint":spec[st]["recovery_fingerprint"]})
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_recoveries":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "recoverable_count":recoverable if ok and not queued else 0,
  "recovered_count":len(rows),
  "manifest":man if ok and typ=="detail" else None,
  "partial_recovery":bool(ok and typ=="detail" and 0<len(known)<13),
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"recovery_done":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]
 spec={x["step"]:x for x in slips()}
 done={"registered_steps":allsteps,"completed_steps":allsteps}
 s["all_recovery"]=recovery_gate({"recovery":_u(),**done})
 s["warm_tier"]=recovery_gate({"recovery":_u(source_tier="warm"),**done})
 s["frontier2"]=recovery_gate({"recovery":_u(steps=allsteps[:2]),**done})
 s["partial3"]=recovery_gate({"recovery":_u(steps=allsteps[:3]),**done})
 s["commander_summary"]=recovery_gate({"recovery":_u(type="summary",steps=[]),**done})
 s["james_summary"]=recovery_gate({"recovery":_u(target="james",type="summary",steps=[]),**done})
 s["peer_summary"]=recovery_gate({"recovery":_u(target="liudi-s1",type="summary",steps=[]),**done})
 s["fields_subset"]=recovery_gate({"recovery":_u(fields=["slip_no","source_tier"]),**done})
 s["commander_order_reason"]=recovery_gate({"recovery":_u(reason="commander-order"),**done})
 s["rebuild_reason"]=recovery_gate({"recovery":_u(reason="namespace-rebuild"),**done})
 s["presented_fingerprints_ok"]=recovery_gate({"recovery":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**done})
 s["manifest_ok"]=recovery_gate({"recovery":_u(presented_manifest=_manifest(spec,allsteps)),**done})
 s["retention_boundary"]=recovery_gate({"recovery":_u(retention_days_left=1),**done})
 s["rate_boundary"]=recovery_gate({"recovery":_u(rate=10),**done})
 n=_u(); s["duplicate_idempotent"]=recovery_gate({"recovery":n,**done,"prior_entries":[dict(n)]})
 s["night_queued"]=recovery_gate({"recovery":_u(),**done,"night":True})
 s["offline_queued"]=recovery_gate({"recovery":_u(),**done,"offline":True})
 s["james_detail"]=recovery_gate({"recovery":_u(target="james"),**done})
 s["peer_detail"]=recovery_gate({"recovery":_u(target="liudi-s3"),**done})
 s["public_blocked"]=recovery_gate({"recovery":_u(target="public",type="summary",steps=[]),**done})
 s["unknown_target"]=recovery_gate({"recovery":_u(target="nobody",type="summary",steps=[]),**done})
 s["proposer_wrong"]=recovery_gate({"recovery":_u(proposer="commander"),**done})
 s["approver_james"]=recovery_gate({"recovery":_u(approver="james"),**done})
 s["approver_self"]=recovery_gate({"recovery":_u(approver=OPERATOR),**done})
 s["approval_conditional"]=recovery_gate({"recovery":_u(approval="approve-with-conditions"),**done})
 s["approval_rejected"]=recovery_gate({"recovery":_u(approval="reject"),**done})
 s["approval_ref_reuse"]=recovery_gate({"recovery":_u(approval_ref="RCV-1"),**done})
 s["archive_ref_reuse"]=recovery_gate({"recovery":_u(archive_ref="RCV-1"),**done})
 s["archive_ref_missing"]=recovery_gate({"recovery":_u(archive_ref=""),**done})
 s["purpose_missing"]=recovery_gate({"recovery":_u(purpose=""),**done})
 s["type_invalid"]=recovery_gate({"recovery":_u(type="everything"),**done})
 s["reason_invalid"]=recovery_gate({"recovery":_u(reason="whim"),**done})
 s["reason_missing"]=recovery_gate({"recovery":_u(reason=""),**done})
 s["tier_hot"]=recovery_gate({"recovery":_u(source_tier="hot"),**done})
 s["tier_unknown"]=recovery_gate({"recovery":_u(source_tier="glacier"),**done})
 s["source_external"]=recovery_gate({"recovery":_u(source="external-drive"),**done})
 s["target_same_source"]=recovery_gate({"recovery":_u(target_namespace=SOURCE_NS),**done})
 s["target_invalid"]=recovery_gate({"recovery":_u(target_namespace="Bad_NS!"),**done})
 s["retention_expired"]=recovery_gate({"recovery":_u(retention_days_left=0),**done})
 s["retention_fraction"]=recovery_gate({"recovery":_u(retention_days_left=1.5),**done})
 s["steps_empty"]=recovery_gate({"recovery":_u(steps=[]),**done})
 s["step_unknown"]=recovery_gate({"recovery":_u(steps=["bogus"]),**done})
 s["step_duplicate"]=recovery_gate({"recovery":_u(steps=allsteps+["dispatch"]),**done})
 s["batch_exceeded"]=recovery_gate({"recovery":_u(steps=allsteps*2),**done})
 s["summary_with_steps"]=recovery_gate({"recovery":_u(type="summary"),**done})
 s["registered_not_completed"]=recovery_gate({"recovery":_u(),"registered_steps":allsteps})
 s["unregistered_recovery"]=recovery_gate({"recovery":_u(),"registered_steps":[]})
 s["partially_completed"]=recovery_gate({"recovery":_u(),"registered_steps":allsteps,"completed_steps":allsteps[:2]})
 s["manifest_rows_drift"]=recovery_gate({"recovery":_u(presented_manifest={**_manifest(spec,allsteps),"rows":12}),**done})
 s["manifest_expected_drift"]=recovery_gate({"recovery":_u(presented_manifest={**_manifest(spec,allsteps),"expected_receipts":379}),**done})
 s["manifest_checksum_drift"]=recovery_gate({"recovery":_u(presented_manifest={**_manifest(spec,allsteps),"checksum":"deadbeef0000"}),**done})
 s["fingerprint_drift"]=recovery_gate({"recovery":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**done})
 s["original_not_retained"]=recovery_gate({"recovery":_u(original_retained=False),**done})
 s["archive_not_retained"]=recovery_gate({"recovery":_u(archive_retained=False),**done})
 s["no_dry_run"]=recovery_gate({"recovery":_u(dry_run=False),**done})
 s["silent_recovery"]=recovery_gate({"recovery":_u(notice=False),**done})
 s["anti_dup_field"]=recovery_gate({"recovery":_u(fields=["anti_dup_code"]),**done})
 s["evidence_field"]=recovery_gate({"recovery":_u(fields=["evidence"]),**done})
 s["letter_ref_field"]=recovery_gate({"recovery":_u(fields=["letter_ref"]),**done})
 s["rate_11"]=recovery_gate({"recovery":_u(rate=11),**done})
 s["ref_reused"]=recovery_gate({"recovery":_u(steps=allsteps[:3]),**done,"prior_entries":[n]})
 s["upstream_invalid"]=recovery_gate({"recovery":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=recovery_gate({"recovery":_u(),**done,"claimed_ack":True})
 s["recovered_claim"]=recovery_gate({"recovery":_u(),**done,"claimed_recovered":True})
 s["restored_claim"]=recovery_gate({"recovery":_u(),**done,"claimed_restored":True})
 s["overwrite_claim"]=recovery_gate({"recovery":_u(),**done,"claimed_overwrite":True})
 s["delete_claim"]=recovery_gate({"recovery":_u(),**done,"claimed_deleted":True})
 s["delete_archive_claim"]=recovery_gate({"recovery":_u(),**done,"claimed_delete_archive":True})
 s["credential_key"]=recovery_gate({"recovery":_u(),**done,"credential":"x"})
 s["price_field"]=recovery_gate({"recovery":_u(),**done,"price":1})
 s["closed_claim"]=recovery_gate({"recovery":_u(),**done,"claimed_closed":True})
 s["commercial_claim"]=recovery_gate({"recovery":_u(),**done,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 cp=json.loads((HERE/"receipt-dispatch-registration-archive-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"recovery_types":len(RC_TYPES),
  "tiers":len(TIERS),"reasons":len(REASONS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "archive_fingerprints_unique":len({x["archive_fingerprint"] for x in sl}),
  "recovery_fingerprints_unique":len({x["recovery_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,
  "upstream_match":cp["totals"]["slips"]==13 and cp["totals"]["expected_receipts"]==3793
    and cp["totals"]["true_registered"]==0 and cp["totals"]["true_archived"]==0,
  "true_registered":0,"true_recovered":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "recovery_types":RC_TYPES,"tiers":TIERS,"reasons":REASONS,"source":SOURCE,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"恢复齐≠已恢复≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段恢复/归档指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，只从completed归档恢复未完成逐单具名挡，来源层warm/cold、来源local-evidence-archive，目标命名空间异源不覆盖原件、归档保留，清单行数预期校验和对版才恢复，干跑先行、留存未过期，原因白名单4种，须通知不静默恢复，缺单partialRecovery，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-recovery-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","archive_ref_reuse","archive_ref_missing",
 "purpose_missing","type_invalid","reason_invalid","reason_missing","tier_hot",
 "tier_unknown","source_external","target_same_source","target_invalid",
 "retention_expired","retention_fraction","steps_empty","step_unknown",
 "step_duplicate","batch_exceeded","summary_with_steps","registered_not_completed",
 "unregistered_recovery","partially_completed","manifest_rows_drift",
 "manifest_expected_drift","manifest_checksum_drift","fingerprint_drift",
 "original_not_retained","archive_not_retained","no_dry_run","silent_recovery",
 "anti_dup_field","evidence_field","letter_ref_field","rate_11","ref_reused",
 "upstream_invalid","ack_claim","recovered_claim","restored_claim","overwrite_claim",
 "delete_claim","delete_archive_claim","credential_key","price_field","closed_claim",
 "commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["tiers"]!=2 or t["reasons"]!=4: b.append("tiers-reasons")
 if (t["batch_max"],t["rate_max"])!=(13,10): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["archive_fingerprints_unique"]!=13 or t["recovery_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_recovered"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 a=sc["all_recovery"]
 if len(a["rows"])!=13 or a["recovered_count"]!=13: b.append("all-recovery")
 if a["manifest"]["rows"]!=13 or a["manifest"]["expected_receipts"]!=3793: b.append("manifest")
 if any(r["recovery_state"]!="recovery-pending" for r in a["rows"]): b.append("recovery-pending")
 if len({r["fingerprint"] for r in a["rows"]})!=13: b.append("recovery-fp-unique")
 if a["recovery_done"] or a["closed"]!=0 or a["next_batch_unlocked"]!=0: b.append("all-not-recovered")
 if len(sc["warm_tier"]["rows"])!=13 or {r["source_tier"] for r in sc["warm_tier"]["rows"]}!={"warm"}: b.append("warm")
 if len(sc["frontier2"]["rows"])!=2 or not sc["frontier2"]["partial_recovery"]: b.append("frontier2")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_recovery"]: b.append("partial3")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in a["rows"]): b.append("row-whitelist")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "commander_order_reason","rebuild_reason","presented_fingerprints_ok",
           "manifest_ok","retention_boundary","rate_boundary"):
  if not sc[k]["valid"] or sc[k]["recovery_done"]: b.append(k)
 if sc["james_summary"]["recoverable_count"]!=13 or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_recoveries"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["recovery_done"] for x in d["scenes"]): b.append("no-ack-recovery")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--recover","--restore","--archive","--clone","--split","--merge","--transfer","--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真恢复不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记恢复前置包（未发送）\n\n13单逐单13字段恢复/归档指纹各13唯一，预期回执3793封提案，只从completed归档恢复、来源层warm/cold、来源local-evidence-archive、目标异源不覆盖、清单对版、干跑先行、留存未过期、原因白名单4种、须通知，载荷白名单7字段，真登记0真恢复0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
