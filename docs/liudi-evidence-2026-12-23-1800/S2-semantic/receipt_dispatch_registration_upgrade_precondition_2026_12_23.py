#!/usr/bin/env python3
"""语义派单登记升级前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。派单登记只判13单规格ready1、登记审计只判13事件、
登记留存只判时钟、登记查询只判逐查、登记导出只判出包、登记导入只判入包、
登记通知只判一次性推送、登记订阅只判常驻订事件、登记催办只判停滞
——13单登记规格升级面无一处实算：v1升v2单号/防重码变不变、指纹映射钉版、
双读兼容、宽限期混版与过宽限v1新登记挡而旧登记仍可读、已完成单能不能升、
跳版/降级/同版重升、提案/批准席分级、回滚计划、载荷白名单、限速、夜里
离线挂队、升级≠已升级≠已迁移≠已销账（同名件0、开关账「语义派单登记升级」
命中0）。本包真调用上游催办件slips与通知件状态派生聚合，不复制催办/订阅/
通知/查询/登记判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖
不首抓不弹卡不售卖不收费不删除不真升级不真迁移，商用升James price=null。
接口卡五栏：
 输入 登记13单+升级条目SIM（提案席/批准席/批准/批准信/受众/用途/upgrade_ref/
        类型/源版/目标版/单集/字段/双读/宽限天数/升级后天数/宽限内收v1/
        v1可读/回滚计划/改单号/呈递指纹/限速）；
 输出 13单升级规格/可升级命中行/汇总计数/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/降级同版跳版未知版本/双读关/宽限非法/过宽限仍收
        v1/v1不可读/回滚计划缺/改单号/指纹漂移/已完成不可升/单集未知重复超限/
        汇总带单/防重码证据字段/上游登记无效/ref复用/限速/ack/已升级已迁移
        宣称/覆盖/删原件/凭证键/价格/宣称；
 验收 verify全绿+真登记0+真升级0+真迁移0+真派发0+已销账0+真数未动+--upgrade拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_reminder_precondition_2026_12_23 as _rem
_ntf=_rem._ntf
OUT=HERE/"receipt-dispatch-registration-upgrade-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-upgrade-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "from_version","to_version","dual_read_required","grace_max_days",
 "payload_fields","reminder_fingerprint","fingerprint"]
# 13字段逐单（fields计数以FIELDS为准）
PAYLOAD_FIELDS=["slip_no","step","index","expected_receipts","state","to_version","fingerprint"]
UPG_TYPES=["detail","summary"]
UPGRADEABLE=["unregistered","ready","registered-waiting-deps"]
EVENTS=list(_ntf.EVENTS)
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10; GRACE_MAX=30
FROM_VERSION="v1"; TO_VERSION="v2"
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-blocked",
 "version-v1-to-v2-only-downgrade-same-skip-unknown-blocked",
 "dual-read-required-v1-old-registrations-stay-readable",
 "grace-1-to-30-days-after-grace-v1-new-registration-blocked",
 "upgradeable-unregistered-ready-waiting-completed-blocked",
 "slip-no-unchanged-fingerprint-mapping-pinned-drift-blocked",
 "rollback-plan-required-payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence",
 "purpose-upgrade-ref-approval-ref-independent-batch13-rate10-proposal",
 "night-offline-queue-no-upgrade-duplicate-idempotent-ref-reuse-rejected",
 "upgrade-ne-upgraded-ne-migrated-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _rem.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","from_version":FROM_VERSION,"to_version":TO_VERSION,
   "dual_read_required":True,"grace_max_days":GRACE_MAX,
   "payload_fields":list(PAYLOAD_FIELDS),
   "reminder_fingerprint":s["fingerprint"]}
  base["fingerprint"]=_fp(base); out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _u(**kw):
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-upgrade","upgrade_ref":"UPG-1",
    "type":"detail","from_version":FROM_VERSION,"to_version":TO_VERSION,
    "steps":[x["step"] for x in slips()],"dual_read":True,"grace_days":30,
    "days_since_upgrade":0,"accept_v1_new":True,"v1_readable":True,
    "rollback_plan":"restore-v1-spec-keep-registrations","rename_slips":False}
 u.update(kw); return u
def upgrade_gate(entry=None):
 e=entry or {}; n=dict(e.get("upgrade") or {}); invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_upgraded","claimed_migrated"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "upgrade_ref","type","from_version","to_version")):
  invalid.append("upgrade-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("upgrade_ref"):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in UPG_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in UPG_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 fv,tv=n.get("from_version"),n.get("to_version")
 if (fv,tv)!=(FROM_VERSION,TO_VERSION):
  if fv==tv: invalid.append("same-version-blocked")
  elif (fv,tv)==(TO_VERSION,FROM_VERSION): invalid.append("downgrade-blocked")
  elif fv==FROM_VERSION and tv not in (FROM_VERSION,TO_VERSION): invalid.append("skip-or-unknown-version-blocked")
  else: invalid.append("version-pair-invalid:"+str(fv)+"->"+str(tv))
 spec={s["step"]:s for s in slips()}; steps=list(n.get("steps") or [])
 if typ=="detail":
  if not steps: invalid.append("steps-missing")
  if len(steps)>BATCH_MAX: invalid.append("batch-exceeded")
  if len(set(steps))!=len(steps): invalid.append("step-duplicate")
  for st in steps:
   if st not in spec: invalid.append("unknown-step:"+str(st))
 if typ=="summary" and steps: invalid.append("summary-with-steps")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 if n.get("dual_read") is not True: invalid.append("dual-read-required")
 grace=n.get("grace_days"); since=n.get("days_since_upgrade",0)
 if not _int(grace) or grace<1 or grace>GRACE_MAX: invalid.append("grace-invalid")
 if not _int(since) or since<0: invalid.append("days-since-upgrade-invalid")
 elif _int(grace) and since>grace and n.get("accept_v1_new") is True:
  invalid.append("after-grace-v1-new-blocked")
 if n.get("v1_readable") is not True: invalid.append("v1-must-stay-readable")
 if not n.get("rollback_plan"): invalid.append("rollback-plan-missing")
 if n.get("rename_slips"): invalid.append("slip-no-must-not-change")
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
   if st in spec and states.get(st) not in UPGRADEABLE:
    invalid.append("not-upgradeable:"+st+":"+str(states.get(st)))
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("upgrade_ref"):p for p in prior_entries}; dup=0
 if n.get("upgrade_ref") in seen:
  if seen[n["upgrade_ref"]]==n: dup=1
  else: invalid.append("upgrade-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 summary={st:sum(1 for v in states.values() if v==st) for st in EVENTS}
 upgradeable_count=sum(1 for v in states.values() if v in UPGRADEABLE)
 rows=[]
 if not invalid and not queued and typ=="detail":
  rows=[{"slip_no":spec[st]["slip_no"],"step":st,"index":spec[st]["index"],
    "expected_receipts":spec[st]["expected_receipts"],"state":states[st],
    "to_version":TO_VERSION,"fingerprint":spec[st]["fingerprint"]} for st in steps]
 ok=not invalid
 return {"valid":bool(ok),"queued":queued and ok,"dup_upgrades":dup,
  "summary":summary if ok and not queued else {st:0 for st in EVENTS},
  "upgradeable_count":upgradeable_count if ok and not queued else 0,
  "partial_upgrade":bool(ok and typ=="detail" and 0<len(steps)<13),
  "rows":rows,"matched_count":len(rows),
  "ack":False,"state_changed":False,"upgraded":False,"migrated":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]; waiting=allsteps[1:]
 spec={x["step"]:x for x in slips()}
 s["all_registered"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps})
 s["frontier_detail"]=upgrade_gate({"upgrade":_u(steps=["dispatch"]),"registered_steps":allsteps})
 s["waiting_detail"]=upgrade_gate({"upgrade":_u(steps=waiting),"registered_steps":allsteps})
 s["unregistered_all"]=upgrade_gate({"upgrade":_u()})
 s["partial3"]=upgrade_gate({"upgrade":_u(steps=allsteps[:3]),"registered_steps":allsteps})
 s["commander_summary"]=upgrade_gate({"upgrade":_u(type="summary",steps=[]),"registered_steps":allsteps})
 s["james_summary"]=upgrade_gate({"upgrade":_u(target="james",type="summary",steps=[]),"registered_steps":allsteps})
 s["peer_summary"]=upgrade_gate({"upgrade":_u(target="liudi-s1",type="summary",steps=[]),"registered_steps":allsteps})
 s["fields_subset"]=upgrade_gate({"upgrade":_u(fields=["slip_no","to_version"]),"registered_steps":allsteps})
 s["grace_boundary"]=upgrade_gate({"upgrade":_u(grace_days=30,days_since_upgrade=30),"registered_steps":allsteps})
 s["after_grace_v2_only"]=upgrade_gate({"upgrade":_u(days_since_upgrade=31,accept_v1_new=False),"registered_steps":allsteps})
 s["presented_fingerprints_ok"]=upgrade_gate({"upgrade":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),"registered_steps":allsteps})
 s["rate_boundary"]=upgrade_gate({"upgrade":_u(rate=10),"registered_steps":allsteps})
 n=_u(); s["duplicate_idempotent"]=upgrade_gate({"upgrade":n,"registered_steps":allsteps,"prior_entries":[dict(n)]})
 s["night_queued"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"night":True})
 s["offline_queued"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"offline":True})
 s["james_detail"]=upgrade_gate({"upgrade":_u(target="james"),"registered_steps":allsteps})
 s["peer_detail"]=upgrade_gate({"upgrade":_u(target="liudi-s3"),"registered_steps":allsteps})
 s["public_blocked"]=upgrade_gate({"upgrade":_u(target="public",type="summary",steps=[]),"registered_steps":allsteps})
 s["unknown_target"]=upgrade_gate({"upgrade":_u(target="nobody",type="summary",steps=[]),"registered_steps":allsteps})
 s["proposer_wrong"]=upgrade_gate({"upgrade":_u(proposer="commander"),"registered_steps":allsteps})
 s["approver_james"]=upgrade_gate({"upgrade":_u(approver="james"),"registered_steps":allsteps})
 s["approver_self"]=upgrade_gate({"upgrade":_u(approver=OPERATOR),"registered_steps":allsteps})
 s["approval_conditional"]=upgrade_gate({"upgrade":_u(approval="approve-with-conditions"),"registered_steps":allsteps})
 s["approval_rejected"]=upgrade_gate({"upgrade":_u(approval="reject"),"registered_steps":allsteps})
 s["approval_ref_reuse"]=upgrade_gate({"upgrade":_u(approval_ref="UPG-1"),"registered_steps":allsteps})
 s["purpose_missing"]=upgrade_gate({"upgrade":_u(purpose=""),"registered_steps":allsteps})
 s["type_invalid"]=upgrade_gate({"upgrade":_u(type="everything"),"registered_steps":allsteps})
 s["downgrade"]=upgrade_gate({"upgrade":_u(from_version="v2",to_version="v1"),"registered_steps":allsteps})
 s["same_version"]=upgrade_gate({"upgrade":_u(to_version="v1"),"registered_steps":allsteps})
 s["skip_version"]=upgrade_gate({"upgrade":_u(to_version="v3"),"registered_steps":allsteps})
 s["unknown_version"]=upgrade_gate({"upgrade":_u(from_version="v9"),"registered_steps":allsteps})
 s["dual_read_off"]=upgrade_gate({"upgrade":_u(dual_read=False),"registered_steps":allsteps})
 s["grace_zero"]=upgrade_gate({"upgrade":_u(grace_days=0),"registered_steps":allsteps})
 s["grace_31"]=upgrade_gate({"upgrade":_u(grace_days=31),"registered_steps":allsteps})
 s["after_grace_v1_accepted"]=upgrade_gate({"upgrade":_u(days_since_upgrade=31,accept_v1_new=True),"registered_steps":allsteps})
 s["v1_not_readable"]=upgrade_gate({"upgrade":_u(v1_readable=False),"registered_steps":allsteps})
 s["rollback_missing"]=upgrade_gate({"upgrade":_u(rollback_plan=""),"registered_steps":allsteps})
 s["rename_slips"]=upgrade_gate({"upgrade":_u(rename_slips=True),"registered_steps":allsteps})
 s["fingerprint_drift"]=upgrade_gate({"upgrade":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),"registered_steps":allsteps})
 s["completed_not_upgradeable"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"completed_steps":allsteps})
 s["steps_missing"]=upgrade_gate({"upgrade":_u(steps=[]),"registered_steps":allsteps})
 s["batch_exceeded"]=upgrade_gate({"upgrade":_u(steps=allsteps+["dispatch"]),"registered_steps":allsteps})
 s["unknown_step"]=upgrade_gate({"upgrade":_u(steps=["bogus"]),"registered_steps":allsteps})
 s["duplicate_step"]=upgrade_gate({"upgrade":_u(steps=["dispatch","dispatch"]),"registered_steps":allsteps})
 s["summary_with_steps"]=upgrade_gate({"upgrade":_u(type="summary"),"registered_steps":allsteps})
 s["anti_dup_field"]=upgrade_gate({"upgrade":_u(fields=["anti_dup_code"]),"registered_steps":allsteps})
 s["evidence_field"]=upgrade_gate({"upgrade":_u(fields=["evidence"]),"registered_steps":allsteps})
 s["letter_ref_field"]=upgrade_gate({"upgrade":_u(fields=["letter_ref"]),"registered_steps":allsteps})
 s["rate_11"]=upgrade_gate({"upgrade":_u(rate=11),"registered_steps":allsteps})
 s["ref_reused"]=upgrade_gate({"upgrade":_u(steps=waiting),"registered_steps":allsteps,"prior_entries":[n]})
 s["upstream_invalid"]=upgrade_gate({"upgrade":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"claimed_ack":True})
 s["upgraded_claim"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"claimed_upgraded":True})
 s["migrated_claim"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"claimed_migrated":True})
 s["overwrite_claim"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"claimed_overwrite":True})
 s["delete_claim"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"claimed_deleted":True})
 s["credential_key"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"credential":"x"})
 s["price_field"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"price":1})
 s["closed_claim"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"claimed_closed":True})
 s["commercial_claim"]=upgrade_gate({"upgrade":_u(),"registered_steps":allsteps,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 up=json.loads((HERE/"receipt-dispatch-registration-reminder-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"upgrade_types":len(UPG_TYPES),
  "upgradeable_states":len(UPGRADEABLE),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "reminder_fingerprints_unique":len({x["reminder_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,"grace_max_days":GRACE_MAX,
  "from_version":FROM_VERSION,"to_version":TO_VERSION,
  "upstream_match":up["totals"]["slips"]==13 and up["totals"]["expected_receipts"]==3793
    and up["totals"]["true_registered"]==0 and up["totals"]["true_reminded"]==0,
  "true_registered":0,"true_upgraded":0,"true_migrated":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "upgrade_types":UPG_TYPES,"upgradeable_states":UPGRADEABLE,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"升级齐≠已升级≠已迁移≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段升级/催办指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，只认v1升v2、降级同版跳版挡，单号不变指纹映射钉版，双读必填、宽限1-30天、过宽限v1新登记挡而旧登记仍可读，已完成不可升、回滚计划必填，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码与证据，单次13限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-upgrade-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "downgrade","same_version","skip_version","unknown_version","dual_read_off",
 "grace_zero","grace_31","after_grace_v1_accepted","v1_not_readable",
 "rollback_missing","rename_slips","fingerprint_drift","completed_not_upgradeable",
 "steps_missing","batch_exceeded","unknown_step","duplicate_step","summary_with_steps",
 "anti_dup_field","evidence_field","letter_ref_field","rate_11","ref_reused",
 "upstream_invalid","ack_claim","upgraded_claim","migrated_claim","overwrite_claim",
 "delete_claim","credential_key","price_field","closed_claim","commercial_claim")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["expected_receipts"]!=3793: b.append("payload-expected")
 if (t["batch_max"],t["rate_max"],t["grace_max_days"])!=(13,10,30): b.append("limits")
 if (t["from_version"],t["to_version"])!=("v1","v2"): b.append("versions")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["reminder_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_upgraded"] or t["true_migrated"] or t["true_dispatched"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if len(sc["all_registered"]["rows"])!=13 or sc["all_registered"]["upgradeable_count"]!=13: b.append("all")
 if sc["all_registered"]["upgraded"] or sc["all_registered"]["migrated"] or sc["all_registered"]["closed"]!=0 or sc["all_registered"]["next_batch_unlocked"]!=0: b.append("all-not-upgraded")
 if [r["step"] for r in sc["frontier_detail"]["rows"]]!=["dispatch"]: b.append("frontier")
 if len(sc["waiting_detail"]["rows"])!=12: b.append("waiting")
 if len(sc["unregistered_all"]["rows"])!=13: b.append("unregistered")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_upgrade"]: b.append("partial3")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in sc["all_registered"]["rows"]): b.append("row-whitelist")
 if any(r["to_version"]!="v2" for r in sc["all_registered"]["rows"]): b.append("row-version")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "grace_boundary","after_grace_v2_only","presented_fingerprints_ok","rate_boundary"):
  if not sc[k]["valid"] or sc[k]["upgraded"]: b.append(k)
 if sc["james_summary"]["upgradeable_count"]!=13 or sc["james_summary"]["rows"]: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_upgrades"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if any(x["ack"] or x["state_changed"] or x["upgraded"] or x["migrated"] for x in d["scenes"]): b.append("no-ack-upgraded")
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query","--rollback")):
  print("拒绝：只读本地不真升级不真迁移不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记升级前置包（未发送）\n\n13单逐单13字段升级/催办指纹各13唯一，预期回执3793封提案，只认v1升v2、双读必填、宽限1-30天、已完成不可升、回滚计划必填，载荷白名单7字段，真登记0真升级0真迁移0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
