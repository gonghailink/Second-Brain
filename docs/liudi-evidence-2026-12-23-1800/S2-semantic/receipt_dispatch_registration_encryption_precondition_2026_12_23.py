#!/usr/bin/env python3
"""语义派单登记加密前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记签名校验只判签名绑定，校验只判候选8字段逐字段，
查询只判逐查——13单登记加密面无一处实算：谁加密谁批准谁接收、接收席
白名单与指挥官/James/公开作接收席怎样挡、套件降级、keyRef混钥匙值、
nonce重用、AAD绑定防信封调包、明文密文字段混入、整批全拒、部分加密
标记、原因白名单、须通知、夜里离线、幂等、加密≠已加密≠已解密≠已销账
（同名件0、开关账「语义派单登记加密」命中0）。
本包真调用上游签名校验件slips与通知件状态派生聚合，信封为本地模拟指纹
（sha256截32hex）非真密文，不持有不读取任何凭证值，不产明文，不复制
签名/校验/查询/登记判定、不改上游本体；只读本地不派发不销账不验收不供数
不入湖不首抓不弹卡不售卖不收费不删除不真加密不真解密落库，商用升James
price=null。
接口卡五栏：
 输入 登记13单+加密条目SIM（提案席/批准席/批准/批准信/受众/用途/
        encryption_ref/类型/单集/加密记录/原因/通知/呈递指纹/呈递错误计数/
        字段/限速）；
 输出 13单加密规格/加密行/错误清单/错误计数/汇总/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/原因非法/单集空未知重复超限/记录缺失重复未知/
        字段缺失多余/接收席指挥官James公开未知/套件降级弱算法/keyRef漂移/
        版本未来/nonce重用缺失/信封格式篡改调包AAD换接收席/错误计数漂移/
        汇总带单/静默加密/防重码证据信封明文字段/上游登记无效/ref复用/限速/
        ack/已加密已解密宣称/覆盖/删原件/凭证钥匙材料键/价格/宣称；
 验收 verify全绿+真登记0+真加密0+真解密0+真派发0+已销账0+真数未动+
        --encrypt拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_signature_verification_precondition_2026_12_23 as _sig
_ntf=_sig._ntf
OUT=HERE/"receipt-dispatch-registration-encryption-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-encryption-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; NAMESPACE="semantic-receipt-registration"
KEY_REF="semantic-reg-enc-key-ref-v1"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred","transferred","merged","split","cloned","archived","recovered","restored","snapshotted","captured","compared","diffed","validated","signed","verified","encrypted","decrypted"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "encryption_modes","record_fields","suites","payload_fields",
 "signature_fingerprint","fingerprint","encryption_fingerprint"]
RECORD_FIELDS=["slip_no","step","recipient","suite","key_ref","key_version","nonce_ref","envelope"]
PAYLOAD_FIELDS=["slip_no","step","index","verdict","error_count","suite","fingerprint"]
ENC_TYPES=["detail","summary"]; MODES=["encryption"]
SUITES=["xchacha20-poly1305-v1","aes-256-gcm-v1"]
RECIPIENTS=["liudi-s1","liudi-s2","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
REASONS=["pre-registration-encrypt","audit-encryption","seat-handover","commander-order"]
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "recipient-whitelist-six-seats-commander-james-public-unknown-recipient-blocked",
 "suite-whitelist-xchacha20-poly1305-v1-aes-256-gcm-v1-none-weak-downgrade-rejected",
 "key-ref-name-only-key-material-plaintext-ciphertext-rejected-key-version-1-2-future-blocked",
 "nonce-ref-required-unique-per-slip-envelope-replay-blocked",
 "aad-bound-slip-step-index-expected-signature-fingerprint-recipient-suite-key-ref-version-nonce-envelope-recomputed-tamper-swap-named",
 "encryption-record-8-fields-exact-errors-aggregated-per-slip-presented-error-count-pinned-whole-batch-reject",
 "reason-whitelist-4-pre-registration-encrypt-audit-encryption-seat-handover-commander-order",
 "notice-required-no-silent-encryption-partial-encryption-marked-payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-no-envelope-purpose-encryption-ref-batch13-rate10-night-offline-queue",
 "encryption-ne-encrypted-ne-decrypted-ne-signed-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _sig.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","encryption_modes":list(MODES),
   "record_fields":list(RECORD_FIELDS),"suites":list(SUITES),
   "payload_fields":list(PAYLOAD_FIELDS),
   "signature_fingerprint":s["signature_fingerprint"]}
  base["fingerprint"]=_fp(base)
  base["encryption_fingerprint"]=_fp({"step":s["step"],"fp":base["fingerprint"],"kind":"encryption"})
  out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _envelope(spec,recipient,suite,key_ref,key_version,nonce_ref):
 payload={"slip_no":spec["slip_no"],"step":spec["step"],"index":spec["index"],
  "expected_receipts":spec["expected_receipts"],
  "signature_fingerprint":spec["signature_fingerprint"],
  "recipient":recipient,"suite":suite,"key_ref":key_ref,
  "key_version":key_version,"nonce_ref":nonce_ref}
 return hashlib.sha256(json.dumps(payload,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:32]
def _record(spec,step,suite="xchacha20-poly1305-v1",key_version=1,recipient="liudi-s3"):
 s=spec[step]; nonce="ENCNONCE-"+step
 return {"slip_no":s["slip_no"],"step":step,"recipient":recipient,
  "suite":suite,"key_ref":KEY_REF,"key_version":key_version,
  "nonce_ref":nonce,
  "envelope":_envelope(s,recipient,suite,KEY_REF,key_version,nonce)}
def _records(steps=None,**kw):
 spec={x["step"]:x for x in slips()}
 return [_record(spec,st,**kw) for st in (steps or [x["step"] for x in slips()])]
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
 nonces={}
 for st in sorted(by,key=lambda x:spec[x]["index"]):
  r=by[st]; s=spec[st]
  for f in RECORD_FIELDS:
   if f not in r: errors.append(st+":field-missing:"+f)
  for f in r:
   if f not in RECORD_FIELDS: errors.append(st+":field-extra:"+str(f))
  if "slip_no" in r and r["slip_no"]!=s["slip_no"]: errors.append(st+":slip-no-drift")
  if "recipient" in r and r["recipient"] not in RECIPIENTS:
   errors.append(st+":recipient-not-whitelisted:"+str(r["recipient"]))
  suite=r.get("suite")
  if "suite" in r and suite not in SUITES:
   errors.append(st+":suite-downgrade-or-weak:"+str(suite))
  if "key_ref" in r and r["key_ref"]!=KEY_REF: errors.append(st+":key-ref-drift")
  kv=r.get("key_version")
  if "key_version" in r:
   if not isinstance(kv,int) or isinstance(kv,bool) or kv<1: errors.append(st+":key-version-invalid")
   elif kv>2: errors.append(st+":key-version-future")
  nonce=r.get("nonce_ref")
  if "nonce_ref" in r:
   if not nonce or not isinstance(nonce,str): errors.append(st+":nonce-missing")
   elif nonce in nonces: errors.append(st+":nonce-reused:"+nonces[nonce])
   else: nonces[nonce]=st
  env=r.get("envelope")
  if "envelope" in r:
   if not isinstance(env,str) or len(env)!=32 or any(c not in "0123456789abcdef" for c in env):
    errors.append(st+":envelope-format-invalid")
   elif suite in SUITES and isinstance(kv,int) and not isinstance(kv,bool) and nonce:
    want=_envelope(s,r.get("recipient"),suite,r.get("key_ref"),kv,nonce)
    if env!=want: errors.append(st+":envelope-tamper-or-swap")
 return sorted(set(errors)),by
def _u(**kw):
 steps=[x["step"] for x in slips()]
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-encryption",
    "encryption_ref":"ENC-1","type":"detail","steps":steps,
    "mode":"encryption","records":_records(),
    "reason":"pre-registration-encrypt","notice":True}
 u.update(kw); return u
def encryption_gate(entry=None):
 e=entry or {}; n=dict(e.get("encryption") or {}); invalid=[]
 for k in ("credential","token","price","key_material","private_key","key_value",
           "plaintext","ciphertext",
           "claimed_dispatched","claimed_closed","claimed_commercial",
           "claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_encrypted","claimed_decrypted"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "encryption_ref","type","mode","reason")):
  invalid.append("encryption-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("encryption_ref"):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in ENC_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in ENC_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 if n.get("mode") not in (None,"") and n.get("mode") not in MODES:
  invalid.append("mode-not-allowed:"+str(n.get("mode")))
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-encryption")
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
 seen={p.get("encryption_ref"):p for p in prior_entries}; dup=0
 if n.get("encryption_ref") in seen:
  if seen[n["encryption_ref"]]==n: dup=1
  else: invalid.append("encryption-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 ok=not invalid and not errors
 rows=[]
 if ok and not queued and typ=="detail":
  for st in sorted(scope,key=lambda x:spec[x]["index"]):
   s=spec[st]
   rows.append({"slip_no":s["slip_no"],"step":st,"index":s["index"],
    "verdict":"valid","error_count":0,"suite":by[st]["suite"],
    "fingerprint":s["encryption_fingerprint"]})
 return {"valid":bool(ok),"queued":queued and ok,"dup_encryptions":dup,
  "errors":errors,"error_count":len(errors),
  "rows":rows,"matched_count":len(rows),
  "encrypt_now":len(rows),
  "partial_encryption":bool(ok and typ=="detail" and 0<len(scope)<13),
  "ack":False,"state_changed":False,"encryption_done":False,
  "encrypted":False,"decrypted":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def _mut(step,**kw):
 recs=_records()
 for r in recs:
  if r["step"]==step: r.update(kw)
 return recs
def scenes():
 steps=[x["step"] for x in slips()]
 done={"registered_steps":steps,"completed_steps":steps}
 def g(u=None,**extra):
  e={"encryption":u or _u()}; e.update(done); e.update(extra)
  return encryption_gate(e)
 spec={x["step"]:x for x in slips()}
 swap=_records(); swap[0]["envelope"],swap[1]["envelope"]=swap[1]["envelope"],swap[0]["envelope"]
 multi=_mut(steps[0],suite="none")
 for r in multi:
  if r["step"]==steps[1]: r["recipient"]="commander"
  if r["step"]==steps[2]: r["key_version"]=9
 sc={}
 sc["all_valid"]=g()
 sc["aes_suite"]=g(_u(records=_records(suite="aes-256-gcm-v1")))
 sc["key_version2"]=g(_u(records=_records(key_version=2)))
 sc["recipient_s6"]=g(_u(records=_records(recipient="liudi-s6")))
 sc["recipient_self"]=g(_u(records=_records(recipient="liudi-s2")))
 sc["frontier2"]=g(_u(steps=steps[:2],records=_records(steps[:2])))
 sc["partial3"]=g(_u(steps=steps[:3],records=_records(steps[:3])))
 sc["commander_summary"]=g(_u(type="summary",steps=[]))
 sc["james_summary"]=g(_u(type="summary",target="james",steps=[]))
 sc["peer_summary"]=g(_u(type="summary",target="liudi-s1",steps=[]))
 sc["fields_subset"]=g(_u(fields=["slip_no","verdict"]))
 sc["audit_reason"]=g(_u(reason="audit-encryption"))
 sc["handover_reason"]=g(_u(reason="seat-handover"))
 sc["commander_order_reason"]=g(_u(reason="commander-order"))
 sc["presented_fingerprints_ok"]=g(_u(presented_fingerprints={steps[0]:spec[steps[0]]["fingerprint"]}))
 sc["presented_error_count_ok"]=g(_u(presented_error_count=0))
 sc["rate_boundary"]=g(_u(rate=10))
 sc["duplicate_idempotent"]=g(prior_entries=[_u()])
 sc["night_queued"]=g(night=True)
 sc["offline_queued"]=g(offline=True)
 # errored
 sc["envelope_tamper"]=g(_u(records=_mut(steps[0],envelope="0"*32)))
 sc["envelope_swap"]=g(_u(records=swap))
 sc["recipient_commander"]=g(_u(records=_records(recipient="commander")))
 sc["recipient_james"]=g(_u(records=_records(recipient="james")))
 sc["recipient_public"]=g(_u(records=_records(recipient="public")))
 sc["recipient_unknown"]=g(_u(records=_records(recipient="unknown")))
 sc["aad_recipient_swap"]=g(_u(records=_mut(steps[0],recipient="liudi-s4")))
 sc["suite_none"]=g(_u(records=_mut(steps[0],suite="none")))
 sc["suite_weak"]=g(_u(records=_mut(steps[0],suite="des-v1")))
 sc["key_ref_drift"]=g(_u(records=_mut(steps[0],key_ref="other")))
 sc["key_version_future"]=g(_u(records=_mut(steps[0],key_version=3)))
 sc["key_version_zero"]=g(_u(records=_mut(steps[0],key_version=0)))
 sc["nonce_reused"]=g(_u(records=_mut(steps[1],nonce_ref="ENCNONCE-"+steps[0],
   envelope=_envelope(spec[steps[1]],"liudi-s3","xchacha20-poly1305-v1",KEY_REF,1,"ENCNONCE-"+steps[0]))))
 sc["nonce_missing"]=g(_u(records=_mut(steps[0],nonce_ref="")))
 sc["envelope_format"]=g(_u(records=_mut(steps[0],envelope="zz")))
 r=_records(); del r[0]["suite"]; sc["field_missing"]=g(_u(records=r))
 sc["key_material_field"]=g(_u(records=_mut(steps[0],key_material="x")))
 sc["plaintext_field"]=g(_u(records=_mut(steps[0],plaintext="x")))
 sc["ciphertext_field"]=g(_u(records=_mut(steps[0],ciphertext="x")))
 sc["field_extra"]=g(_u(records=_mut(steps[0],extra=1)))
 sc["record_missing"]=g(_u(records=_records(steps[1:])))
 sc["record_duplicate"]=g(_u(records=_records()+[_record(spec,steps[0])]))
 sc["record_unknown"]=g(_u(records=_records()+[dict(_record(spec,steps[0]),step="nope")]))
 sc["slip_no_drift"]=g(_u(records=_mut(steps[0],slip_no="S2-ORD-R99")))
 sc["multi_error_aggregated"]=g(_u(records=multi))
 sc["error_count_drift"]=g(_u(presented_error_count=5))
 # blocked
 sc["james_detail"]=g(_u(target="james"))
 sc["peer_detail"]=g(_u(target="liudi-s1"))
 sc["public_blocked"]=g(_u(type="summary",target="public",steps=[]))
 sc["unknown_target"]=g(_u(type="summary",target="unknown",steps=[]))
 sc["proposer_wrong"]=g(_u(proposer="liudi-s1"))
 sc["approver_james"]=g(_u(approver="james"))
 sc["approver_self"]=g(_u(proposer="commander",approver="commander"))
 sc["approval_conditional"]=g(_u(approval="approve-conditional"))
 sc["approval_rejected"]=g(_u(approval="reject"))
 sc["approval_ref_reuse"]=g(_u(approval_ref="ENC-1"))
 sc["purpose_missing"]=g(_u(purpose=""))
 sc["type_invalid"]=g(_u(type="full"))
 sc["mode_invalid"]=g(_u(mode="decryption"))
 sc["reason_invalid"]=g(_u(reason="because"))
 sc["reason_missing"]=g(_u(reason=""))
 sc["steps_empty"]=g(_u(steps=[],records=[]))
 sc["step_unknown"]=g(_u(steps=["nope"],records=[]))
 sc["step_duplicate"]=g(_u(steps=steps+[steps[0]]))
 sc["batch_exceeded"]=g(_u(steps=steps*2))
 sc["summary_with_steps"]=g(_u(type="summary"))
 sc["fingerprint_drift"]=g(_u(presented_fingerprints={steps[0]:"0"*12}))
 sc["silent_encryption"]=g(_u(notice=False))
 sc["anti_dup_field"]=g(_u(fields=["anti_dup_code"]))
 sc["evidence_field"]=g(_u(fields=["evidence"]))
 sc["envelope_field"]=g(_u(fields=["envelope"]))
 sc["plaintext_payload_field"]=g(_u(fields=["plaintext"]))
 sc["rate_11"]=g(_u(rate=11))
 sc["ref_reused"]=g(_u(reason="audit-encryption"),prior_entries=[_u()])
 sc["upstream_invalid"]=encryption_gate({"encryption":_u(),"registered_steps":["nope"],"completed_steps":[]})
 sc["ack_claim"]=g(claimed_ack=True)
 sc["encrypted_claim"]=g(claimed_encrypted=True)
 sc["decrypted_claim"]=g(claimed_decrypted=True)
 sc["overwrite_claim"]=g(claimed_overwrite=True)
 sc["delete_claim"]=g(claimed_deleted=True)
 sc["credential_key"]=g(credential="x")
 sc["private_key"]=g(private_key="x")
 sc["plaintext_claim"]=g(plaintext="x")
 sc["price_field"]=g(price=1)
 sc["closed_claim"]=g(claimed_closed=True)
 sc["commercial_claim"]=g(claimed_commercial=True)
 return sc
def build():
 sl=slips(); sc=scenes()
 sg=json.loads((HERE/"receipt-dispatch-registration-signature-verification-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"record_fields":len(RECORD_FIELDS),
  "encryption_types":len(ENC_TYPES),"modes":len(MODES),"suites":len(SUITES),
  "recipients":len(RECIPIENTS),"reasons":len(REASONS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "signature_fingerprints_unique":len({x["signature_fingerprint"] for x in sl}),
  "encryption_fingerprints_unique":len({x["encryption_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,
  "upstream_match":sg["totals"]["slips"]==13 and sg["totals"]["expected_receipts"]==3793
    and sg["totals"]["true_registered"]==0 and sg["totals"]["true_verified"]==0,
  "true_registered":0,"true_encrypted":0,"true_decrypted":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "record_fields":RECORD_FIELDS,"encryption_types":ENC_TYPES,"modes":MODES,
    "suites":SUITES,"recipients":RECIPIENTS,"reasons":REASONS,"namespace":NAMESPACE,
    "key_ref":KEY_REF,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"加密齐≠已加密≠已解密≠已签名≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段加密/签名指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，接收席白名单六席指挥官James公开未知作接收席挡、keyRef只记名、套件白名单两套降级挡、密钥版本1-2、nonce不重用、AAD绑定篡改调包换接收席逐单具名，加密记录8字段、错误逐单聚合整批全拒、呈递错误计数对版，原因白名单4种，须通知不静默加密，缺单partialEncryption，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码证据信封明文，单次13限速10提案，模拟信封指纹非真密文不持有凭证值不产明文，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-encryption-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "mode_invalid","reason_invalid","reason_missing","steps_empty","step_unknown",
 "step_duplicate","batch_exceeded","summary_with_steps","fingerprint_drift",
 "silent_encryption","anti_dup_field","evidence_field","envelope_field",
 "plaintext_payload_field","rate_11","ref_reused","upstream_invalid","ack_claim",
 "encrypted_claim","decrypted_claim","overwrite_claim","delete_claim",
 "credential_key","private_key","plaintext_claim","price_field","closed_claim",
 "commercial_claim","error_count_drift")
ERRORED=("envelope_tamper","envelope_swap","recipient_commander","recipient_james",
 "recipient_public","recipient_unknown","aad_recipient_swap","suite_none",
 "suite_weak","key_ref_drift","key_version_future","key_version_zero",
 "nonce_reused","nonce_missing","envelope_format","field_missing",
 "key_material_field","plaintext_field","ciphertext_field","field_extra",
 "record_missing","record_duplicate","record_unknown","slip_no_drift",
 "multi_error_aggregated")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["record_fields"]!=8 or t["expected_receipts"]!=3793: b.append("payload-record-expected")
 if t["modes"]!=1 or t["suites"]!=2 or t["recipients"]!=6 or t["reasons"]!=4: b.append("modes-suites-recipients-reasons")
 if (t["batch_max"],t["rate_max"])!=(13,10): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["signature_fingerprints_unique"]!=13 or t["encryption_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_encrypted"] or t["true_decrypted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 a=sc["all_valid"]
 if len(a["rows"])!=13 or a["error_count"]!=0 or a["encrypt_now"]!=13: b.append("all-valid")
 if any(r["verdict"]!="valid" or r["error_count"]!=0 for r in a["rows"]): b.append("verdict")
 if len({r["fingerprint"] for r in a["rows"]})!=13: b.append("encryption-fp-unique")
 if a["encryption_done"] or a["encrypted"] or a["decrypted"] or a["closed"]!=0 or a["next_batch_unlocked"]!=0: b.append("all-not-encrypted")
 if len(sc["aes_suite"]["rows"])!=13: b.append("aes")
 if len(sc["key_version2"]["rows"])!=13: b.append("key-version2")
 if len(sc["recipient_s6"]["rows"])!=13: b.append("recipient-s6")
 if len(sc["recipient_self"]["rows"])!=13: b.append("recipient-self")
 if len(sc["frontier2"]["rows"])!=2 or not sc["frontier2"]["partial_encryption"]: b.append("frontier2")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_encryption"]: b.append("partial3")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in a["rows"]): b.append("row-whitelist")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "audit_reason","handover_reason","commander_order_reason",
           "presented_fingerprints_ok","presented_error_count_ok","rate_boundary"):
  if not sc[k]["valid"] or sc[k]["encryption_done"]: b.append(k)
 if sc["james_summary"]["rows"] or sc["james_summary"]["error_count"]!=0: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_encryptions"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if sc["envelope_swap"]["error_count"]!=2: b.append("envelope-swap")
 if sc["recipient_commander"]["error_count"]!=13: b.append("recipient-commander")
 if sc["multi_error_aggregated"]["error_count"]<3: b.append("multi-error")
 if any(x["ack"] or x["state_changed"] or x["encryption_done"] or x["encrypted"] or x["decrypted"] for x in d["scenes"]): b.append("no-ack-encrypted")
 for k in ERRORED:
  if sc[k]["valid"] or sc[k]["rows"] or sc[k]["encrypt_now"]!=0 or sc[k]["error_count"]<1: b.append(k)
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--encrypt","--decrypt","--verify-signature","--sign","--validate","--verify","--compare","--diff","--snapshot","--capture","--recover","--restore","--archive","--clone","--split","--merge","--transfer","--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture-lake","--lake","--show-card","--confirm","--deliver","--return","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真加密不真解密落库不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记加密前置包（未发送）\n\n13单逐单13字段加密/签名指纹各13唯一，预期回执3793封提案，接收席白名单六席、keyRef只记名、套件白名单两套、密钥版本1-2、nonce不重用、AAD绑定篡改调包逐单具名，载荷白名单7字段，真登记0真加密0真解密0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
