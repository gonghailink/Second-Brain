#!/usr/bin/env python3
"""语义派单登记水印前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记脱敏只判谁看哪级与掩码令牌，解密只判信封
绑定，查询只判逐查——13单登记水印面无一处实算：逐行水印绑谁（受众/
级别/单号/步/脱敏指纹）、markRef只记名混标记值盐值怎样挡、可见/不可见
标记与级别对版（summary须可见留审计痕/masked须不可见不露痕/full皆可）、
重复次数1-5默认3布尔冒充怎样挡、水印篡改调包重放跨受众复用逐单具名、
整批全拒、部分水印标记、原因白名单、须通知、夜里离线、幂等、
水印≠已打水印≠已溯源≠已查出泄漏≠已脱敏≠已销账
（同名件0、开关账「语义派单登记水印」命中0）。
本包真调用上游脱敏件slips与通知件状态派生聚合，水印标记为本地模拟
摘要（sha256截32hex）非真水印，不持有不读取任何凭证值/盐值/标记值，
不产原值，不复制脱敏/解密/加密/签名/校验/查询/登记判定、不改上游本体；
只读本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费不删除
不真打水印不真溯源落库，商用升James price=null。
接口卡五栏：
 输入 登记13单+水印条目SIM（提案席/批准席/批准/批准信/受众/用途/
        watermark_ref/类型/单集/水印记录/原因/通知/呈递指纹/呈递错误计数/
        字段/限速）；
 输出 13单水印规格/水印行/错误清单/错误计数/汇总/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/原因非法/单集空未知重复超限/记录缺失重复未知/
        字段缺失多余/级别受众不对版full给同席James公开masked给指挥官James
        公开summary带明细/markRef漂移标记值盐值原值字段/标记种类非法
        summary不可见masked可见/重复次数越界布尔冒充/水印格式篡改调包重放
        跨受众复用/错误计数漂移/汇总带单/静默水印/防重码证据原值标记值字段/
        上游登记无效/ref复用/限速/ack/已打水印已溯源已查出泄漏宣称/覆盖/
        删原件/凭证钥匙材料键/价格/宣称；
 验收 verify全绿+真登记0+真水印0+真溯源0+真派发0+已销账0+真数未动+
        --watermark拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_redaction_precondition_2026_12_23 as _red
_ntf=_red._ntf
OUT=HERE/"receipt-dispatch-registration-watermark-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-watermark-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; NAMESPACE="semantic-receipt-registration"
MARK_REF="semantic-reg-watermark-ref-v1"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred","transferred","merged","split","cloned","archived","recovered","restored","snapshotted","captured","compared","diffed","validated","signed","verified","encrypted","decrypted","redacted","watermarked","traced"]
FIELDS=["slip_no","step","index","expected_receipts","approver",
 "watermark_modes","record_fields","levels","payload_fields",
 "decryption_fingerprint","redaction_fingerprint","fingerprint","watermark_fingerprint"]
RECORD_FIELDS=["slip_no","step","audience","level","mark_ref","mark_kind","repeat","watermark_mark"]
PAYLOAD_FIELDS=["slip_no","step","index","verdict","error_count","level","fingerprint"]
VIEW_FIELDS={"full":list(PAYLOAD_FIELDS),
 "masked":["step","verdict","error_count","level"],
 "summary":["verdict","error_count","level"]}
RED_TYPES=["detail","summary"]; MODES=["watermark"]
LEVELS=["full","masked","summary"]
PEERS=["liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
AUDIENCES=["commander","james"]+PEERS
REASONS=["pre-registration-watermark","audit-watermark","leak-trace","commander-order"]
DETAIL_TARGETS=["commander"]+PEERS
SUMMARY_TARGETS=["commander","james"]+PEERS
REPEAT_MIN=1; REPEAT_MAX=5; REPEAT_DEFAULT=3
MARK_KINDS=["visible","invisible"]
BATCH_MAX=13; RATE_MAX=10
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "level-audience-full-commander-only-masked-five-peers-only-summary-james-commander-peers-mismatch-blocked",
 "view-fields-pinned-full7-masked4-summary3-original-value-raw-unmasked-fields-rejected",
 "mark-ref-name-only-salt-value-salt-material-original-rejected",
 "k-anonymity-2-5-default3-cell-below-k-suppressed-named-bool-not-int",
 "masked-token-bound-mark-ref-audience-level-slip-step-decryption-fingerprint-cross-audience-unlinkable-same-audience-stable-tamper-swap-replay-named",
 "watermark-record-8-fields-exact-errors-aggregated-per-slip-presented-error-count-pinned-whole-batch-reject",
 "reason-whitelist-4-pre-registration-watermark-audit-watermark-audience-share-commander-order",
 "notice-required-no-silent-watermark-partial-watermark-marked-payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-no-original-no-salt-purpose-watermark-ref-batch13-rate10-night-offline-queue",
 "watermark-ne-watermarked-ne-shared-ne-decrypted-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _red.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","watermark_modes":list(MODES),
   "record_fields":list(RECORD_FIELDS),"levels":list(LEVELS),
   "payload_fields":list(PAYLOAD_FIELDS),
   "decryption_fingerprint":s["decryption_fingerprint"],
   "redaction_fingerprint":s["redaction_fingerprint"]}
  base["fingerprint"]=_fp(base)
  base["watermark_fingerprint"]=_fp({"step":s["step"],"fp":base["fingerprint"],"kind":"watermark"})
  out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _mark(spec,audience,level,mark_ref,mark_kind="visible",repeat=REPEAT_DEFAULT):
 raw="|".join([str(mark_ref),str(audience),str(level),spec["slip_no"],spec["step"],spec["redaction_fingerprint"],str(mark_kind),str(repeat)])
 return hashlib.sha256(raw.encode()).hexdigest()[:32]
def _record(spec,step,audience="commander",level="full",mark_kind=None,repeat=REPEAT_DEFAULT):
 s=spec[step]
 kind=mark_kind or ("invisible" if level=="masked" else "visible")
 return {"slip_no":s["slip_no"],"step":step,"audience":audience,"level":level,
  "mark_ref":MARK_REF,"mark_kind":kind,"repeat":repeat,
  "watermark_mark":_mark(s,audience,level,MARK_REF,kind,repeat)}
def _records(steps=None,**kw):
 spec={x["step"]:x for x in slips()}
 return [_record(spec,st,**kw) for st in (steps or [x["step"] for x in slips()])]
def _level_ok(audience,level):
 if level=="full": return audience=="commander"
 if level=="masked": return audience in PEERS
 if level=="summary": return audience in SUMMARY_TARGETS
 return False
def _check(spec,scope,records):
 errors=[]; by={}
 if not isinstance(records,list): return ["records-invalid"],by
 for r in records:
  if not isinstance(r,dict): errors.append("record-not-object"); continue
  st=r.get("step")
  if st not in spec: errors.append("record-unknown-step:"+str(st)); continue
  if st in by: errors.append("record-duplicate:"+st)
  by[st]=r
 for st in scope:
  if st not in by: errors.append("record-missing:"+st)
 for st in by:
  if st not in scope: errors.append("record-out-of-scope:"+st)
 tokens={}
 for st in sorted(by,key=lambda x:spec[x]["index"]):
  r=by[st]; s=spec[st]
  for f in RECORD_FIELDS:
   if f not in r: errors.append(st+":field-missing:"+f)
  for f in r:
   if f not in RECORD_FIELDS: errors.append(st+":field-extra:"+str(f))
  if "slip_no" in r and r["slip_no"]!=s["slip_no"]: errors.append(st+":slip-no-drift")
  aud=r.get("audience"); level=r.get("level")
  if "audience" in r and aud not in AUDIENCES:
   errors.append(st+":audience-not-whitelisted:"+str(aud))
  if "level" in r and level not in LEVELS:
   errors.append(st+":level-invalid:"+str(level))
  elif aud in AUDIENCES and level in LEVELS and not _level_ok(aud,level):
   errors.append(st+":level-audience-mismatch:"+str(level)+":"+str(aud))
  if "mark_ref" in r and r["mark_ref"]!=MARK_REF: errors.append(st+":mark-ref-drift")
  kind=r.get("mark_kind")
  if "mark_kind" in r:
   if kind not in MARK_KINDS: errors.append(st+":mark-kind-invalid:"+str(kind))
   elif level=="summary" and kind!="visible": errors.append(st+":summary-mark-must-visible")
   elif level=="masked" and kind!="invisible": errors.append(st+":masked-mark-must-invisible")
  rp=r.get("repeat")
  if "repeat" in r:
   if not isinstance(rp,int) or isinstance(rp,bool): errors.append(st+":repeat-not-int")
   elif rp<REPEAT_MIN or rp>REPEAT_MAX: errors.append(st+":repeat-out-of-range")
  tok=r.get("watermark_mark")
  if "watermark_mark" in r:
   if not isinstance(tok,str) or len(tok)!=32 or any(c not in "0123456789abcdef" for c in tok):
    errors.append(st+":masked-token-format-invalid")
   else:
    if tok in tokens: errors.append(st+":masked-token-replayed:"+tokens[tok])
    else: tokens[tok]=st
    want=_mark(s,aud,level,r.get("mark_ref"),r.get("mark_kind"),r.get("repeat"))
    if tok!=want: errors.append(st+":masked-token-tamper-or-swap")
 return sorted(set(errors)),by
def _u(**kw):
 steps=[x["step"] for x in slips()]
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-watermark",
    "watermark_ref":"WM-1","type":"detail","steps":steps,
    "mode":"watermark","records":_records(),
    "reason":"pre-registration-watermark","notice":True}
 u.update(kw); return u
def watermark_gate(entry=None):
 e=entry or {}; n=dict(e.get("watermark") or {}); invalid=[]
 for k in ("credential","token","price","key_material","private_key","key_value",
           "plaintext","ciphertext","mark_value","mark_material","mark_value","salt_material","original_value",
           "raw_value","unmasked",
           "claimed_dispatched","claimed_closed","claimed_commercial",
           "claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_decrypted","claimed_watermarked","claimed_traced",
           "claimed_leak_identified"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "watermark_ref","type","mode","reason")):
  invalid.append("watermark-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("watermark_ref"):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in RED_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in RED_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 if n.get("mode") not in (None,"") and n.get("mode") not in MODES:
  invalid.append("mode-not-allowed:"+str(n.get("mode")))
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-watermark")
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
 if typ=="summary" and steps: invalid.append("summary-with-steps")
 scope=[st for st in (steps if typ=="detail" else list(spec)) if st in spec]
 errors,by=_check(spec,scope,n.get("records"))
 # record audience must equal target; summary type only summary level
 for st,r in by.items():
  if r.get("audience")!=tgt: errors.append(st+":audience-target-mismatch")
  if typ=="summary" and r.get("level")!="summary": errors.append(st+":summary-level-required")
  if typ=="detail" and r.get("level")=="summary": errors.append(st+":detail-level-not-summary")
 errors=sorted(set(errors))
 presented=n.get("presented_fingerprints") or {}
 if not isinstance(presented,dict): invalid.append("presented-fingerprints-invalid")
 else:
  for st,fp in presented.items():
   if st not in spec: invalid.append("presented-unknown-step:"+str(st))
   elif fp!=spec[st]["fingerprint"]: invalid.append("fingerprint-drift:"+str(st))
 pec=n.get("presented_error_count")
 if pec is not None and pec!=len(errors): invalid.append("error-count-drift")
 def _int(v): return isinstance(v,int) and not isinstance(v,bool)
 rate=n.get("rate",1)
 if not _int(rate) or rate<1 or rate>RATE_MAX: invalid.append("rate-exceeded")
 for f in n.get("fields") or []:
  if f not in PAYLOAD_FIELDS: invalid.append("field-not-whitelisted:"+str(f))
 prior_entries=list(e.get("prior_entries") or [])
 seen={p.get("watermark_ref"):p for p in prior_entries}; dup=0
 if n.get("watermark_ref") in seen:
  if seen[n["watermark_ref"]]==n: dup=1
  else: invalid.append("watermark-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 ok=not invalid and not errors
 rows=[]; repeat_total=0
 if ok and not queued and typ=="detail":
  for st in sorted(scope,key=lambda x:spec[x]["index"]):
   s=spec[st]; r=by[st]
   repeat_total+=r["repeat"]
   masked=r["level"]=="masked"
   rows.append({"slip_no":("WM-"+r["watermark_mark"][:8]) if masked else s["slip_no"],
    "step":st,"index":(-1 if masked else s["index"]),
    "verdict":"valid","error_count":0,
    "level":r["level"],"fingerprint":s["watermark_fingerprint"]})
 return {"valid":bool(ok),"queued":queued and ok,"dup_watermarks":dup,
  "errors":errors,"error_count":len(errors),
  "rows":rows,"matched_count":len(rows),"repeat_total":repeat_total,
  "watermark_now":len(rows),
  "partial_watermark":bool(ok and typ=="detail" and 0<len(scope)<13),
  "ack":False,"state_changed":False,"watermark_done":False,
  "watermarked":False,"traced":False,"decrypted":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def _mut(step,**kw):
 recs=_records()
 for r in recs:
  if r["step"]==step: r.update(kw)
 return recs
def _masked_records(audience="liudi-s1",**kw):
 return _records(audience=audience,level="masked",**kw)
def scenes():
 steps=[x["step"] for x in slips()]
 done={"registered_steps":steps,"completed_steps":steps}
 def g(u=None,**extra):
  e={"watermark":u or _u()}; e.update(done); e.update(extra)
  return watermark_gate(e)
 spec={x["step"]:x for x in slips()}
 swap=_records(); swap[0]["watermark_mark"],swap[1]["watermark_mark"]=swap[1]["watermark_mark"],swap[0]["watermark_mark"]
 multi=_mut(steps[0],level="masked")
 for r in multi:
  if r["step"]==steps[1]: r["audience"]="public"
  if r["step"]==steps[2]: r["repeat"]=9
 sc={}
 sc["all_valid"]=g()
 sc["masked_peer"]=g(_u(target="liudi-s1",records=_masked_records()))
 sc["masked_peer_s6"]=g(_u(target="liudi-s6",records=_masked_records("liudi-s6")))
 sc["repeat1_boundary"]=g(_u(records=_records(repeat=1)))
 sc["repeat5_boundary"]=g(_u(records=_records(repeat=5)))
 sc["invisible_full"]=g(_u(records=_records(mark_kind="invisible")))
 sc["visible_full_repeat5"]=g(_u(records=_records(mark_kind="visible",repeat=5)))
 sc["frontier2"]=g(_u(steps=steps[:2],records=_records(steps[:2])))
 sc["partial3"]=g(_u(steps=steps[:3],records=_records(steps[:3])))
 sc["commander_summary"]=g(_u(type="summary",steps=[],records=_records(level="summary")))
 sc["james_summary"]=g(_u(type="summary",target="james",steps=[],records=_records(audience="james",level="summary")))
 sc["peer_summary"]=g(_u(type="summary",target="liudi-s1",steps=[],records=_records(audience="liudi-s1",level="summary")))
 sc["fields_subset"]=g(_u(fields=["slip_no","verdict"]))
 sc["audit_reason"]=g(_u(reason="audit-watermark"))
 sc["leak_trace_reason"]=g(_u(reason="leak-trace"))
 sc["commander_order_reason"]=g(_u(reason="commander-order"))
 sc["presented_fingerprints_ok"]=g(_u(presented_fingerprints={steps[0]:spec[steps[0]]["fingerprint"]}))
 sc["presented_error_count_ok"]=g(_u(presented_error_count=0))
 sc["rate_boundary"]=g(_u(rate=10))
 sc["duplicate_idempotent"]=g(prior_entries=[_u()])
 sc["night_queued"]=g(night=True)
 sc["offline_queued"]=g(offline=True)
 # errored
 sc["mark_tamper"]=g(_u(records=_mut(steps[0],watermark_mark="0"*32)))
 sc["mark_swap"]=g(_u(records=swap))
 replay=_records(); replay[1]["watermark_mark"]=replay[0]["watermark_mark"]
 sc["mark_replay"]=g(_u(records=replay))
 sc["full_to_peer"]=g(_u(target="liudi-s1",records=_records(audience="liudi-s1",level="full")))
 sc["full_to_james"]=g(_u(type="summary",target="james",steps=[],records=_records(audience="james",level="full")))
 sc["masked_to_commander"]=g(_u(records=_records(level="masked")))
 sc["masked_to_james"]=g(_u(type="summary",target="james",steps=[],records=_records(audience="james",level="masked")))
 sc["audience_public"]=g(_u(records=_records(audience="public")))
 sc["audience_unknown"]=g(_u(records=_records(audience="unknown")))
 sc["audience_target_mismatch"]=g(_u(records=_mut(steps[0],audience="liudi-s1",level="masked",
   watermark_mark=_mark(spec[steps[0]],"liudi-s1","masked",MARK_REF,"invisible",REPEAT_DEFAULT))))
 sc["level_invalid"]=g(_u(records=_mut(steps[0],level="raw")))
 sc["mark_ref_drift"]=g(_u(records=_mut(steps[0],mark_ref="other")))
 sc["repeat_zero"]=g(_u(records=_mut(steps[0],repeat=0)))
 sc["repeat_too_big"]=g(_u(records=_mut(steps[0],repeat=6)))
 sc["repeat_bool"]=g(_u(records=_mut(steps[0],repeat=True)))
 sc["mark_kind_invalid"]=g(_u(records=_mut(steps[0],mark_kind="hidden")))
 sc["summary_invisible_mark"]=g(_u(type="summary",steps=[],records=_records(level="summary",mark_kind="invisible")))
 sc["masked_visible_mark"]=g(_u(target="liudi-s1",records=_masked_records(mark_kind="visible")))
 sc["mark_format"]=g(_u(records=_mut(steps[0],watermark_mark="zz")))
 r=_records(); del r[0]["level"]; sc["field_missing"]=g(_u(records=r))
 sc["mark_value_field"]=g(_u(records=_mut(steps[0],mark_value="x")))
 sc["original_value_field"]=g(_u(records=_mut(steps[0],original_value="x")))
 sc["raw_value_field"]=g(_u(records=_mut(steps[0],raw_value="x")))
 sc["field_extra"]=g(_u(records=_mut(steps[0],extra=1)))
 sc["record_missing"]=g(_u(records=_records(steps[1:])))
 sc["record_duplicate"]=g(_u(records=_records()+[_record(spec,steps[0])]))
 sc["record_unknown"]=g(_u(records=_records()+[dict(_record(spec,steps[0]),step="nope")]))
 sc["slip_no_drift"]=g(_u(records=_mut(steps[0],slip_no="S2-ORD-R99")))
 sc["multi_error_aggregated"]=g(_u(records=multi))
 sc["summary_level_required"]=g(_u(type="summary",steps=[],records=_records()))
 sc["detail_summary_level"]=g(_u(records=_records(level="summary")))
 # blocked
 sc["error_count_drift"]=g(_u(presented_error_count=5))
 sc["james_detail"]=g(_u(target="james"))
 sc["public_blocked"]=g(_u(type="summary",target="public",steps=[],records=_records(audience="public",level="summary")))
 sc["unknown_target"]=g(_u(type="summary",target="unknown",steps=[],records=_records(audience="unknown",level="summary")))
 sc["self_target"]=g(_u(target="liudi-s2"))
 sc["proposer_wrong"]=g(_u(proposer="liudi-s1"))
 sc["approver_james"]=g(_u(approver="james"))
 sc["approver_self"]=g(_u(proposer="commander",approver="commander"))
 sc["approval_conditional"]=g(_u(approval="approve-conditional"))
 sc["approval_rejected"]=g(_u(approval="reject"))
 sc["approval_ref_reuse"]=g(_u(approval_ref="WM-1"))
 sc["purpose_missing"]=g(_u(purpose=""))
 sc["type_invalid"]=g(_u(type="full"))
 sc["mode_invalid"]=g(_u(mode="watermarking"))
 sc["reason_invalid"]=g(_u(reason="because"))
 sc["reason_missing"]=g(_u(reason=""))
 sc["steps_empty"]=g(_u(steps=[],records=[]))
 sc["step_unknown"]=g(_u(steps=["nope"],records=[]))
 sc["step_duplicate"]=g(_u(steps=steps+[steps[0]]))
 sc["batch_exceeded"]=g(_u(steps=steps*2))
 sc["summary_with_steps"]=g(_u(type="summary",records=_records(level="summary")))
 sc["fingerprint_drift"]=g(_u(presented_fingerprints={steps[0]:"0"*12}))
 sc["silent_watermark"]=g(_u(notice=False))
 sc["anti_dup_field"]=g(_u(fields=["anti_dup_code"]))
 sc["evidence_field"]=g(_u(fields=["evidence"]))
 sc["original_field"]=g(_u(fields=["original_value"]))
 sc["mark_field"]=g(_u(fields=["mark_value"]))
 sc["rate_11"]=g(_u(rate=11))
 sc["ref_reused"]=g(_u(reason="audit-watermark"),prior_entries=[_u()])
 sc["upstream_invalid"]=watermark_gate({"watermark":_u(),"registered_steps":["nope"],"completed_steps":[]})
 sc["ack_claim"]=g(claimed_ack=True)
 sc["watermarked_claim"]=g(claimed_watermarked=True)
 sc["traced_claim"]=g(claimed_traced=True)
 sc["leak_identified_claim"]=g(claimed_leak_identified=True)
 sc["overwrite_claim"]=g(claimed_overwrite=True)
 sc["delete_claim"]=g(claimed_deleted=True)
 sc["credential_key"]=g(credential="x")
 sc["mark_value_claim"]=g(mark_value="x")
 sc["original_claim"]=g(original_value="x")
 sc["price_field"]=g(price=1)
 sc["closed_claim"]=g(claimed_closed=True)
 sc["commercial_claim"]=g(claimed_commercial=True)
 return sc
def build():
 sl=slips(); sc=scenes()
 sg=json.loads((HERE/"receipt-dispatch-registration-redaction-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"record_fields":len(RECORD_FIELDS),
  "watermark_types":len(RED_TYPES),"modes":len(MODES),"levels":len(LEVELS),
  "peers":len(PEERS),"reasons":len(REASONS),
  "view_full":len(VIEW_FIELDS["full"]),"view_masked":len(VIEW_FIELDS["masked"]),
  "view_summary":len(VIEW_FIELDS["summary"]),
  "repeat_min":REPEAT_MIN,"repeat_max":REPEAT_MAX,"repeat_default":REPEAT_DEFAULT,"mark_kinds":len(MARK_KINDS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "decryption_fingerprints_unique":len({x["decryption_fingerprint"] for x in sl}),
  "redaction_fingerprints_unique":len({x["redaction_fingerprint"] for x in sl}),
  "watermark_fingerprints_unique":len({x["watermark_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,
  "upstream_match":sg["totals"]["slips"]==13 and sg["totals"]["expected_receipts"]==3793
    and sg["totals"]["true_registered"]==0 and sg["totals"]["true_redacted"]==0,
  "true_registered":0,"true_watermarked":0,"true_traced":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "record_fields":RECORD_FIELDS,"watermark_types":RED_TYPES,"modes":MODES,
    "levels":LEVELS,"peers":PEERS,"reasons":REASONS,"namespace":NAMESPACE,
    "mark_ref":MARK_REF,"view_fields":VIEW_FIELDS,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"水印齐≠已打水印≠已溯源≠已查出泄漏≠已脱敏≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段水印/脱敏/解密指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，级别受众full只指挥官masked只其余五席summary只James指挥官同席不对版挡、可见字段full7masked4summary3钉版原值挡、markRef只记名标记值盐值挡、标记种类summary须可见masked须不可见、重复1-5默认3、水印标记绑受众级别脱敏指纹种类重复跨受众不可关联篡改调包重放逐单具名，水印记录8字段、错误逐单聚合整批全拒、呈递错误计数对版，原因白名单4种，须通知不静默水印，缺单partialWatermark，提案席liudi-s2批准指挥官自批挡，载荷白名单7字段不带防重码证据原值标记值，单次13限速10提案，模拟水印标记非真水印不持有凭证值盐值标记值不产原值，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-watermark-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("error_count_drift","james_detail","public_blocked","unknown_target",
 "self_target","proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "mode_invalid","reason_invalid","reason_missing","steps_empty","step_unknown",
 "step_duplicate","batch_exceeded","summary_with_steps","fingerprint_drift",
 "silent_watermark","anti_dup_field","evidence_field","original_field",
 "mark_field","rate_11","ref_reused","upstream_invalid","ack_claim",
 "watermarked_claim","traced_claim","leak_identified_claim","overwrite_claim","delete_claim",
 "credential_key","mark_value_claim","original_claim","price_field","closed_claim",
 "commercial_claim")
ERRORED=("mark_tamper","mark_swap","mark_replay","full_to_peer","full_to_james",
 "masked_to_commander","masked_to_james","audience_public","audience_unknown",
 "audience_target_mismatch","level_invalid","mark_ref_drift","repeat_zero",
 "repeat_too_big","repeat_bool","mark_kind_invalid","summary_invisible_mark","masked_visible_mark","mark_format",
 "field_missing","mark_value_field","original_value_field","raw_value_field",
 "field_extra","record_missing","record_duplicate","record_unknown","slip_no_drift",
 "multi_error_aggregated","summary_level_required","detail_summary_level")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["record_fields"]!=8 or t["expected_receipts"]!=3793: b.append("payload-record-expected")
 if t["modes"]!=1 or t["levels"]!=3 or t["peers"]!=5 or t["reasons"]!=4: b.append("modes-levels-peers-reasons")
 if (t["view_full"],t["view_masked"],t["view_summary"])!=(7,4,3): b.append("view-fields")
 if (t["repeat_min"],t["repeat_max"],t["repeat_default"])!=(1,5,3) or t["mark_kinds"]!=2: b.append("repeat-range")
 if (t["batch_max"],t["rate_max"])!=(13,10): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["redaction_fingerprints_unique"]!=13 or t["decryption_fingerprints_unique"]!=13 or t["watermark_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_watermarked"] or t["true_traced"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 a=sc["all_valid"]
 if len(a["rows"])!=13 or a["error_count"]!=0 or a["watermark_now"]!=13: b.append("all-valid")
 if any(r["verdict"]!="valid" or r["error_count"]!=0 or r["level"]!="full" for r in a["rows"]): b.append("verdict")
 if len({r["fingerprint"] for r in a["rows"]})!=13: b.append("watermark-fp-unique")
 if a["watermark_done"] or a["watermarked"] or a["traced"] or a["closed"]!=0 or a["next_batch_unlocked"]!=0: b.append("all-not-watermarked")
 mp=sc["masked_peer"]
 if len(mp["rows"])!=13 or any(not r["slip_no"].startswith("WM-") or r["index"]!=-1 or r["level"]!="masked" for r in mp["rows"]): b.append("masked-peer")
 if len(sc["masked_peer_s6"]["rows"])!=13: b.append("masked-s6")
 if a["repeat_total"]!=39: b.append("repeat-total")
 if sc["repeat5_boundary"]["repeat_total"]!=65: b.append("repeat5-total")
 if len(sc["frontier2"]["rows"])!=2 or not sc["frontier2"]["partial_watermark"]: b.append("frontier2")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_watermark"]: b.append("partial3")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in a["rows"]): b.append("row-whitelist")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "audit_reason","leak_trace_reason","commander_order_reason",
           "presented_fingerprints_ok","presented_error_count_ok","rate_boundary",
           "repeat1_boundary","repeat5_boundary","invisible_full"):
  if not sc[k]["valid"] or sc[k]["watermark_done"]: b.append(k)
 if sc["james_summary"]["rows"] or sc["james_summary"]["error_count"]!=0: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_watermarks"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if sc["mark_swap"]["error_count"]!=2: b.append("token-swap")
 if sc["full_to_peer"]["error_count"]!=13: b.append("full-to-peer")
 if sc["multi_error_aggregated"]["error_count"]<3: b.append("multi-error")
 if any(x["ack"] or x["state_changed"] or x["watermark_done"] or x["watermarked"] or x["traced"] for x in d["scenes"]): b.append("no-ack-watermarked")
 for k in ERRORED:
  if sc[k]["valid"] or sc[k]["rows"] or sc[k]["watermark_now"]!=0 or sc[k]["error_count"]<1: b.append(k)
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--watermark","--trace","--identify-leak","--redact","--share","--decrypt","--encrypt","--verify-signature","--sign","--validate","--verify","--compare","--diff","--snapshot","--capture","--recover","--restore","--archive","--clone","--split","--merge","--transfer","--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture-lake","--lake","--show-card","--confirm","--deliver","--return","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真打水印不真溯源落库不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记水印前置包（未发送）\n\n13单逐单13字段水印/脱敏/解密指纹各13唯一，预期回执3793封提案，级别受众full只指挥官masked只其余五席summary只James指挥官同席、markRef只记名、标记summary须可见masked须不可见、重复1-5默认3、水印标记绑受众跨席不可关联篡改调包逐单具名，载荷白名单7字段，真登记0真水印0真溯源0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
