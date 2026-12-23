#!/usr/bin/env python3
"""语义派单登记归档前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记克隆只判规格复制、登记拆分只判分片划分、登记查询
只判逐查——13单登记归档面无一处实算：谁提谁批、只归已完成未完成提前归档
怎样挡、归档层与目的地白名单、清单行数预期校验和钉版、原件保留不删、恢复
路径必填、缺单部分归档、不缩短留存、WORM/不可变未实证宣称、原因白名单、
须通知不静默归档、指纹钉版、提案/批准席分级、批准信独立、夜里离线、幂等、
归档≠已归档≠已登记≠已销账（同名件0、开关账「语义派单登记归档」命中0）。
本包真调用上游克隆件slips与通知件状态派生聚合，不复制克隆/拆分/查询/登记
判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖不首抓不弹卡
不售卖不收费不删除不真归档，商用升James price=null。
接口卡五栏：
 输入 登记13单+归档条目SIM（提案席/批准席/批准/批准信/受众/用途/archive_ref/
        类型/单集/归档层/目的地/原因/恢复引用/留存天数/原件保留/通知/
        呈递指纹/呈递清单/字段/限速）；
 输出 13单归档规格/归档命中行/清单/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/原因非法/单集空未知重复超限/未完成提前归档/
        归档层hot未知/目的地外部/恢复路径缺复用/留存缩短/清单漂移/汇总带单/
        原件不保留/静默归档/指纹漂移/防重码证据字段/上游登记无效/ref复用/
        限速/ack/已归档宣称/WORM不可变宣称/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真归档0+真派发0+已销账0+真数未动+--archive拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_clone_precondition_2026_12_23 as _cln
_ntf=_cln._ntf
OUT=HERE/"receipt-dispatch-registration-archive-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-archive-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred","transferred","merged","split","cloned","archived"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "archive_tiers","destination","retention_days_min","payload_fields",
 "clone_fingerprint","fingerprint","archive_fingerprint"]
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","archive_state","tier","fingerprint"]
AR_TYPES=["detail","summary"]
TIERS=["warm","cold"]
REASONS=["retention-policy","namespace-consolidation","completed-batch-close","commander-order"]
DESTINATION="local-evidence-archive"
EVENTS=list(_ntf.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10; RETENTION_MIN=30
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "only-completed-archivable-unregistered-ready-waiting-named-blocked",
 "tier-warm-cold-hot-blocked-destination-local-evidence-archive-only",
 "reason-whitelist-4-retention-policy-namespace-consolidation-completed-batch-close-commander-order",
 "manifest-rows-expected-checksum-pinned-drift-rejected",
 "original-retained-not-deleted-not-overwritten-restore-ref-required",
 "retention-at-least-30-days-no-shortening-worm-immutable-unproven-claim-blocked",
 "notice-required-no-silent-archive-partial-archive-marked",
 "payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-purpose-archive-ref-batch13-rate10-night-offline-queue",
 "archive-ne-archived-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _cln.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","archive_tiers":list(TIERS),
   "destination":DESTINATION,"retention_days_min":RETENTION_MIN,
   "payload_fields":list(PAYLOAD_FIELDS),
   "clone_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base)
  base["archive_fingerprint"]=_fp({"step":s["step"],"fp":base["fingerprint"],"dest":DESTINATION})
  out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _manifest(spec,steps):
 known=[st for st in steps if st in spec]
 return {"rows":len(known),"expected_receipts":sum(spec[st]["expected_receipts"] for st in known),
  "checksum":_fp(sorted(spec[st]["fingerprint"] for st in known))}
def _u(**kw):
 steps=[x["step"] for x in slips()]
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-archive","archive_ref":"ARC-1",
    "type":"detail","steps":steps,"tier":"cold","destination":DESTINATION,
    "reason":"completed-batch-close","restore_ref":"RST-1","retention_days":90,
    "original_retained":True,"notice":True}
 u.update(kw); return u
def archive_gate(entry=None):
 e=entry or {}; n=dict(e.get("archive") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_cloned","claimed_archived","claimed_worm",
           "claimed_immutable"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "archive_ref","type","tier","destination","reason","restore_ref")):
  invalid.append("archive-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("archive_ref"):
  invalid.append("approval-ref-reused")
 if n.get("restore_ref") and n.get("restore_ref")==n.get("archive_ref"):
  invalid.append("restore-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in AR_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in AR_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 if n.get("tier") not in (None,"") and n.get("tier") not in TIERS:
  invalid.append("tier-not-allowed:"+str(n.get("tier")))
 if n.get("destination") not in (None,"") and n.get("destination")!=DESTINATION:
  invalid.append("destination-not-allowed:"+str(n.get("destination")))
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 ret=n.get("retention_days")
 if not _int(ret) or ret<RETENTION_MIN: invalid.append("retention-below-minimum")
 if n.get("original_retained") is not True: invalid.append("original-must-be-retained")
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-archive")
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
   elif states.get(st)!="completed": invalid.append("not-completed-not-archivable:"+st)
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
 seen={p.get("archive_ref"):p for p in prior_entries}; dup=0
 if n.get("archive_ref") in seen:
  if seen[n["archive_ref"]]==n: dup=1
  else: invalid.append("archive-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 archivable=sum(1 for v in states.values() if v=="completed")
 known=[st for st in steps if st in spec]
 rows=[]
 if not invalid and not queued and typ=="detail":
  for st in sorted(known,key=lambda x:spec[x]["index"]):
   rows.append({"slip_no":spec[st]["slip_no"],"step":st,
    "index":spec[st]["index"],"expected_receipts":spec[st]["expected_receipts"],
    "archive_state":"archive-pending","tier":n.get("tier"),
    "fingerprint":spec[st]["archive_fingerprint"]})
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_archives":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "archivable_count":archivable if ok and not queued else 0,
  "archived_count":len(rows),
  "manifest":man if ok and typ=="detail" else None,
  "partial_archive":bool(ok and typ=="detail" and 0<len(known)<13),
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"archive_done":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]
 spec={x["step"]:x for x in slips()}
 done={"registered_steps":allsteps,"completed_steps":allsteps}
 s["all_archive"]=archive_gate({"archive":_u(),**done})
 s["warm_tier"]=archive_gate({"archive":_u(tier="warm"),**done})
 s["frontier2"]=archive_gate({"archive":_u(steps=allsteps[:2]),**done})
 s["partial3"]=archive_gate({"archive":_u(steps=allsteps[:3]),**done})
 s["commander_summary"]=archive_gate({"archive":_u(type="summary",steps=[]),**done})
 s["james_summary"]=archive_gate({"archive":_u(target="james",type="summary",steps=[]),**done})
 s["peer_summary"]=archive_gate({"archive":_u(target="liudi-s1",type="summary",steps=[]),**done})
 s["fields_subset"]=archive_gate({"archive":_u(fields=["slip_no","tier"]),**done})
 s["commander_order_reason"]=archive_gate({"archive":_u(reason="commander-order"),**done})
 s["retention_reason"]=archive_gate({"archive":_u(reason="retention-policy"),**done})
 s["presented_fingerprints_ok"]=archive_gate({"archive":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**done})
 s["manifest_ok"]=archive_gate({"archive":_u(presented_manifest=_manifest(spec,allsteps)),**done})
 s["retention_boundary"]=archive_gate({"archive":_u(retention_days=30),**done})
 s["rate_boundary"]=archive_gate({"archive":_u(rate=10),**done})
 n=_u(); s["duplicate_idempotent"]=archive_gate({"archive":n,**done,"prior_entries":[dict(n)]})
 s["night_queued"]=archive_gate({"archive":_u(),**done,"night":True})
 s["offline_queued"]=archive_gate({"archive":_u(),**done,"offline":True})
 s["james_detail"]=archive_gate({"archive":_u(target="james"),**done})
 s["peer_detail"]=archive_gate({"archive":_u(target="liudi-s3"),**done})
 s["public_blocked"]=archive_gate({"archive":_u(target="public",type="summary",steps=[]),**done})
 s["unknown_target"]=archive_gate({"archive":_u(target="nobody",type="summary",steps=[]),**done})
 s["proposer_wrong"]=archive_gate({"archive":_u(proposer="commander"),**done})
 s["approver_james"]=archive_gate({"archive":_u(approver="james"),**done})
 s["approver_self"]=archive_gate({"archive":_u(approver=OPERATOR),**done})
 s["approval_conditional"]=archive_gate({"archive":_u(approval="approve-with-conditions"),**done})
 s["approval_rejected"]=archive_gate({"archive":_u(approval="reject"),**done})
 s["approval_ref_reuse"]=archive_gate({"archive":_u(approval_ref="ARC-1"),**done})
 s["restore_ref_reuse"]=archive_gate({"archive":_u(restore_ref="ARC-1"),**done})
 s["restore_missing"]=archive_gate({"archive":_u(restore_ref=""),**done})
 s["purpose_missing"]=archive_gate({"archive":_u(purpose=""),**done})
 s["type_invalid"]=archive_gate({"archive":_u(type="everything"),**done})
 s["reason_invalid"]=archive_gate({"archive":_u(reason="whim"),**done})
 s["reason_missing"]=archive_gate({"archive":_u(reason=""),**done})
 s["tier_hot"]=archive_gate({"archive":_u(tier="hot"),**done})
 s["tier_unknown"]=archive_gate({"archive":_u(tier="glacier"),**done})
 s["destination_external"]=archive_gate({"archive":_u(destination="external-drive"),**done})
 s["retention_short"]=archive_gate({"archive":_u(retention_days=29),**done})
 s["retention_fraction"]=archive_gate({"archive":_u(retention_days=30.5),**done})
 s["steps_empty"]=archive_gate({"archive":_u(steps=[]),**done})
 s["step_unknown"]=archive_gate({"archive":_u(steps=["bogus"]),**done})
 s["step_duplicate"]=archive_gate({"archive":_u(steps=allsteps+["dispatch"]),**done})
 s["batch_exceeded"]=archive_gate({"archive":_u(steps=allsteps*2),**done})
 s["summary_with_steps"]=archive_gate({"archive":_u(type="summary"),**done})
 s["registered_not_completed"]=archive_gate({"archive":_u(),"registered_steps":allsteps})
 s["unregistered_archive"]=archive_gate({"archive":_u(),"registered_steps":[]})
 s["partially_completed"]=archive_gate({"archive":_u(),"registered_steps":allsteps,"completed_steps":allsteps[:2]})
 s["manifest_rows_drift"]=archive_gate({"archive":_u(presented_manifest={**_manifest(spec,allsteps),"rows":12}),**done})
 s["manifest_expected_drift"]=archive_gate({"archive":_u(presented_manifest={**_manifest(spec,allsteps),"expected_receipts":379}),**done})
 s["manifest_checksum_drift"]=archive_gate({"archive":_u(presented_manifest={**_manifest(spec,allsteps),"checksum":"deadbeef0000"}),**done})
 s["fingerprint_drift"]=archive_gate({"archive":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**done})
 s["original_not_retained"]=archive_gate({"archive":_u(original_retained=False),**done})
 s["silent_archive"]=archive_gate({"archive":_u(notice=False),**done})
 s["anti_dup_field"]=archive_gate({"archive":_u(fields=["anti_dup_code"]),**done})
 s["evidence_field"]=archive_gate({"archive":_u(fields=["evidence"]),**done})
 s["letter_ref_field"]=archive_gate({"archive":_u(fields=["letter_ref"]),**done})
 s["rate_11"]=archive_gate({"archive":_u(rate=11),**done})
 s["ref_reused"]=archive_gate({"archive":_u(steps=allsteps[:3]),**done,"prior_entries":[n]})
 s["upstream_invalid"]=archive_gate({"archive":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=archive_gate({"archive":_u(),**done,"claimed_ack":True})
 s["archived_claim"]=archive_gate({"archive":_u(),**done,"claimed_archived":True})
 s["worm_claim"]=archive_gate({"archive":_u(),**done,"claimed_worm":True})
 s["immutable_claim"]=archive_gate({"archive":_u(),**done,"claimed_immutable":True})
 s["overwrite_claim"]=archive_gate({"archive":_u(),**done,"claimed_overwrite":True})
 s["delete_claim"]=archive_gate({"archive":_u(),**done,"claimed_deleted":True})
 s["credential_key"]=archive_gate({"archive":_u(),**done,"credential":"x"})
 s["price_field"]=archive_gate({"archive":_u(),**done,"price":1})
 s["closed_claim"]=archive_gate({"archive":_u(),**done,"claimed_closed":True})
 s["commercial_claim"]=archive_gate({"archive":_u(),**done,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 cp=json.loads((HERE/"receipt-dispatch-registration-clone-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"archive_types":len(AR_TYPES),
  "tiers":len(TIERS),"reasons":len(REASONS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "clone_fingerprints_unique":len({x["clone_fingerprint"] for x in sl}),
  "archive_fingerprints_unique":len({x["archive_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,"retention_min":RETENTION_MIN,
  "upstream_match":cp["totals"]["slips"]==13 and cp["totals"]["expected_receipts"]==3793
    and cp["totals"]["true_registered"]==0 and cp["totals"]["true_cloned"]==0,
  "true_registered":0,"true_archived":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "archive_types":AR_TYPES,"tiers":TIERS,"reasons":REASONS,"destination":DESTINATION,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"归档齐≠已归档≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段归档/克隆指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，只归completed未完成逐单具名挡，层warm/cold、目的地local-evidence-archive，清单行数预期校验和钉版，原件保留不删、恢复引用必填，留存>=30天不缩短，WORM/不可变未实证宣称整拒，原因白名单4种，须通知不静默归档，缺单partialArchive，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-archive-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","restore_ref_reuse","restore_missing",
 "purpose_missing","type_invalid","reason_invalid","reason_missing","tier_hot",
 "tier_unknown","destination_external","retention_short","retention_fraction",
 "steps_empty","step_unknown","step_duplicate","batch_exceeded","summary_with_steps",
 "registered_not_completed","unregistered_archive","partially_completed",
 "manifest_rows_drift","manifest_expected_drift","manifest_checksum_drift",
 "fingerprint_drift","original_not_retained","silent_archive","anti_dup_field",
 "evidence_field","letter_ref_field","rate_11","ref_reused","upstream_invalid",
 "ack_claim","archived_claim","worm_claim","immutable_claim","overwrite_claim",
 "delete_claim","credential_key","price_field","closed_claim","commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if t["tiers"]!=2 or t["reasons"]!=4: b.append("tiers-reasons")
 if (t["batch_max"],t["rate_max"],t["retention_min"])!=(13,10,30): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["clone_fingerprints_unique"]!=13 or t["archive_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_archived"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 a=sc["all_archive"]
 if len(a["rows"])!=13 or a["archived_count"]!=13: b.append("all-archive")
 if a["manifest"]["rows"]!=13 or a["manifest"]["expected_receipts"]!=3793: b.append("manifest")
 if any(r["archive_state"]!="archive-pending" for r in a["rows"]): b.append("archive-pending")
 if len({r["fingerprint"] for r in a["rows"]})!=13: b.append("archive-fp-unique")
 if a["archive_done"] or a["closed"]!=0 or a["next_batch_unlocked"]!=0: b.append("all-not-archived")
 if len(sc["warm_tier"]["rows"])!=13 or {r["tier"] for r in sc["warm_tier"]["rows"]}!={"warm"}: b.append("warm")
 if len(sc["frontier2"]["rows"])!=2 or not sc["frontier2"]["partial_archive"]: b.append("frontier2")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_archive"]: b.append("partial3")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in a["rows"]): b.append("row-whitelist")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "commander_order_reason","retention_reason","presented_fingerprints_ok",
           "manifest_ok","retention_boundary","rate_boundary"):
  if not sc[k]["valid"] or sc[k]["archive_done"]: b.append(k)
 if sc["james_summary"]["archivable_count"]!=13 or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_archives"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["archive_done"] for x in d["scenes"]): b.append("no-ack-archive")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--archive","--clone","--split","--merge","--transfer","--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真归档不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记归档前置包（未发送）\n\n13单逐单13字段归档/克隆指纹各13唯一，预期回执3793封提案，只归completed、层warm/cold、目的地local-evidence-archive、清单钉版、原件保留、恢复引用必填、留存>=30天、WORM宣称挡、原因白名单4种、须通知，载荷白名单7字段，真登记0真归档0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
