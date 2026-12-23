#!/usr/bin/env python3
"""语义派单登记签名校验前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。登记校验只判候选记录8字段逐字段对版，比对只判两切点
差分，查询只判逐查——13单登记签名校验面无一处实算：谁签谁批、签名席钉版、
keyRef只记名混钥匙值整拒、算法白名单与明文弱算法降级、密钥版本1-2、
nonce不重用、规范载荷绑定篡改调包逐单具名、签名记录白名单、缺单部分验签、
原因白名单、须通知、夜里离线、幂等、签名校验≠已验签≠已签名≠已登记≠已销账
（同名件0、开关账「语义派单登记签名」命中0）。
本包真调用上游校验件slips与通知件状态派生聚合，签名为本地模拟摘要
（sha256截32hex）非真签名非HMAC，不持有不读取任何凭证值，不复制校验/比对/
查询/登记判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖不首抓
不弹卡不售卖不收费不删除不真签名不真验签落库，商用升James price=null。
接口卡五栏：
 输入 登记13单+签名校验条目SIM（提案席/批准席/批准/批准信/受众/用途/
        signature_ref/类型/单集/签名记录/原因/通知/呈递指纹/呈递错误计数/
        字段/限速）；
 输出 13单签名校验规格/验签行/错误清单/错误计数/汇总/逐景判定/真状态；
 字段 slips/fields/gates/payload_fields/totals/scenes/plan/operator；
 错误态 James明细/公开未知受众/提案席错/批准席错自批/批准附条件驳回/批准信
        复用/用途缺/类型非法/原因非法/单集空未知重复超限/记录缺失重复未知/
        字段缺失多余/签名席漂移/算法降级弱算法/keyRef漂移/版本未来/nonce重用
        缺失/摘要格式篡改调包/错误计数漂移/汇总带单/静默验签/防重码证据摘要
        字段/上游登记无效/ref复用/限速/ack/已验签已签名宣称/覆盖/删原件/
        凭证钥匙材料键/价格/宣称；
 验收 verify全绿+真登记0+真签名0+真验签0+真派发0+已销账0+真数未动+
        --verify-signature拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_validation_precondition_2026_12_23 as _val
_ntf=_val._ntf
OUT=HERE/"receipt-dispatch-registration-signature-verification-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-dispatch-registration-signature-verification-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; NAMESPACE="semantic-receipt-registration"
KEY_REF="semantic-reg-sig-key-ref-v1"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted","queried","notified","delivered","read","subscribed","subscription_active","reminded","acknowledged","upgraded","migrated","rolled_back","frozen","unfrozen","deferred","transferred","merged","split","cloned","archived","recovered","restored","snapshotted","captured","compared","diffed","validated","signed","verified"]
FIELDS=["slip_no","step","index","expected_receipts","proposer","approver",
 "signature_modes","record_fields","algorithms","payload_fields",
 "validation_fingerprint","fingerprint","signature_fingerprint"]
RECORD_FIELDS=["slip_no","step","signer","algorithm","key_ref","key_version","nonce_ref","digest"]
PAYLOAD_FIELDS=["slip_no","step","index","verdict","error_count","algorithm","fingerprint"]
SV_TYPES=["detail","summary"]; MODES=["signature-verification"]
ALGORITHMS=["ed25519-v1","hmac-sha256-v1"]
REASONS=["pre-registration-verify","audit-verification","tamper-check","commander-order"]
DETAIL_TARGETS=["commander"]
SUMMARY_TARGETS=["commander","james","liudi-s1","liudi-s3","liudi-s4","liudi-s5","liudi-s6"]
BATCH_MAX=13; RATE_MAX=10
GATES=["thirteen-slips-dispatch-ten-layers-reconciliation-close",
 "proposer-liudi-s2-approver-commander-self-approve-james-peer-detail-public-unknown-blocked",
 "types-detail-summary-approval-approve-only-conditional-rejected-approval-ref-independent",
 "signer-pinned-liudi-s2-key-ref-name-only-key-material-rejected",
 "algorithm-whitelist-ed25519-v1-hmac-sha256-v1-none-weak-downgrade-rejected",
 "key-version-1-2-old-readable-future-blocked",
 "nonce-ref-required-unique-per-slip-replay-blocked",
 "canonical-payload-bound-slip-step-index-expected-validation-fingerprint-signer-algorithm-key-ref-version-nonce-digest-recomputed-tamper-swap-named",
 "signature-record-8-fields-exact-errors-aggregated-per-slip-presented-error-count-pinned",
 "reason-whitelist-4-pre-registration-verify-audit-verification-tamper-check-commander-order",
 "notice-required-no-silent-verification-partial-verification-marked-payload-whitelist-7-fields-no-anti-dup-no-letter-ref-no-evidence-no-digest-purpose-signature-ref-batch13-rate10-night-offline-queue",
 "signature-verification-ne-verified-ne-signed-ne-validated-ne-registered-ne-dispatched-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
_SLIPS=None
def slips():
 global _SLIPS
 if _SLIPS is not None: return [dict(x) for x in _SLIPS]
 out=[]
 for s in _val.slips():
  base={"slip_no":s["slip_no"],"step":s["step"],"index":s["index"],
   "expected_receipts":s["expected_receipts"],"proposer":OPERATOR,
   "approver":"commander","signature_modes":list(MODES),
   "record_fields":list(RECORD_FIELDS),"algorithms":list(ALGORITHMS),
   "payload_fields":list(PAYLOAD_FIELDS),
   "validation_fingerprint":s["validation_fingerprint"]}
  base["fingerprint"]=_fp(base)
  base["signature_fingerprint"]=_fp({"step":s["step"],"fp":base["fingerprint"],"mode":"signature-verification"})
  out.append(base)
 _SLIPS=out; return [dict(x) for x in out]
def _digest(spec,signer,algorithm,key_ref,key_version,nonce_ref):
 payload={"slip_no":spec["slip_no"],"step":spec["step"],"index":spec["index"],
  "expected_receipts":spec["expected_receipts"],
  "validation_fingerprint":spec["validation_fingerprint"],
  "signer":signer,"algorithm":algorithm,"key_ref":key_ref,
  "key_version":key_version,"nonce_ref":nonce_ref}
 return hashlib.sha256(json.dumps(payload,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:32]
def _record(spec,step,algorithm="ed25519-v1",key_version=1,signer=OPERATOR):
 s=spec[step]; nonce="NONCE-"+step
 return {"slip_no":s["slip_no"],"step":step,"signer":signer,
  "algorithm":algorithm,"key_ref":KEY_REF,"key_version":key_version,
  "nonce_ref":nonce,
  "digest":_digest(s,signer,algorithm,KEY_REF,key_version,nonce)}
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
  if "signer" in r and r["signer"]!=OPERATOR: errors.append(st+":signer-drift")
  alg=r.get("algorithm")
  if "algorithm" in r and alg not in ALGORITHMS:
   errors.append(st+":algorithm-downgrade-or-weak:"+str(alg))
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
  dg=r.get("digest")
  if "digest" in r:
   if not isinstance(dg,str) or len(dg)!=32 or any(c not in "0123456789abcdef" for c in dg):
    errors.append(st+":digest-format-invalid")
   elif alg in ALGORITHMS and isinstance(kv,int) and not isinstance(kv,bool) and nonce:
    want=_digest(s,r.get("signer"),alg,r.get("key_ref"),kv,nonce)
    if dg!=want: errors.append(st+":digest-tamper-or-swap")
 return sorted(set(errors)),by
def _u(**kw):
 steps=[x["step"] for x in slips()]
 u={"proposer":OPERATOR,"approver":"commander","approval":"approve",
    "approval_ref":"APR-1","target":"commander",
    "purpose":"receipt-dispatch-registration-signature-verification",
    "signature_ref":"SIG-1","type":"detail","steps":steps,
    "mode":"signature-verification","records":_records(),
    "reason":"pre-registration-verify","notice":True}
 u.update(kw); return u
def signature_gate(entry=None):
 e=entry or {}; n=dict(e.get("signature") or {}); invalid=[]
 for k in ("credential","token","price","key_material","private_key","key_value",
           "claimed_dispatched","claimed_closed","claimed_commercial",
           "claimed_deleted","claimed_registered","claimed_ack",
           "claimed_overwrite","claimed_validated","claimed_signed","claimed_verified"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(n.get(f) is None or n.get(f)=="" for f in
        ("proposer","approver","approval","approval_ref","target","purpose",
         "signature_ref","type","mode","reason")):
  invalid.append("signature-field-missing")
 if n.get("proposer") not in (None,"",OPERATOR): invalid.append("proposer-not-allowed")
 if n.get("approver")=="commander" and n.get("proposer")=="commander":
  invalid.append("self-approve-blocked")
 elif n.get("approver") not in (None,"","commander"): invalid.append("approver-not-allowed")
 if n.get("approval") not in (None,"","approve"): invalid.append("approval-not-approve:"+str(n.get("approval")))
 if n.get("approval_ref") and n.get("approval_ref")==n.get("signature_ref"):
  invalid.append("approval-ref-reused")
 tgt=n.get("target"); typ=n.get("type")
 if tgt==OPERATOR: invalid.append("self-target-blocked")
 elif typ=="detail" and tgt not in DETAIL_TARGETS: invalid.append("detail-target-not-allowed")
 elif typ=="summary" and tgt not in SUMMARY_TARGETS: invalid.append("summary-target-not-allowed")
 elif typ not in SV_TYPES and tgt not in SUMMARY_TARGETS: invalid.append("target-not-allowed")
 if typ not in SV_TYPES: invalid.append("type-invalid")
 if tgt=="james" and typ!="summary": invalid.append("james-detail-blocked")
 if n.get("reason") not in (None,"") and n.get("reason") not in REASONS:
  invalid.append("reason-not-whitelisted:"+str(n.get("reason")))
 if n.get("mode") not in (None,"") and n.get("mode") not in MODES:
  invalid.append("mode-not-allowed:"+str(n.get("mode")))
 if n.get("notice") is not True: invalid.append("notice-required-no-silent-verification")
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
 seen={p.get("signature_ref"):p for p in prior_entries}; dup=0
 if n.get("signature_ref") in seen:
  if seen[n["signature_ref"]]==n: dup=1
  else: invalid.append("signature-ref-reused-different-params")
 queued=bool(e.get("night") or e.get("offline"))
 ok=not invalid and not errors
 rows=[]
 if ok and not queued and typ=="detail":
  for st in sorted(scope,key=lambda x:spec[x]["index"]):
   s=spec[st]
   rows.append({"slip_no":s["slip_no"],"step":st,"index":s["index"],
    "verdict":"valid","error_count":0,"algorithm":by[st]["algorithm"],
    "fingerprint":s["signature_fingerprint"]})
 return {"valid":bool(ok),"queued":queued and ok,"dup_verifications":dup,
  "errors":errors,"error_count":len(errors),
  "rows":rows,"matched_count":len(rows),
  "verify_now":len(rows),
  "partial_verification":bool(ok and typ=="detail" and 0<len(scope)<13),
  "ack":False,"state_changed":False,"verification_done":False,
  "signed":False,"verified":False,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def _mut(step,**kw):
 recs=_records()
 for r in recs:
  if r["step"]==step: r.update(kw)
 return recs
def scenes():
 s={}; allsteps=[x["step"] for x in slips()]
 spec={x["step"]:x for x in slips()}
 done={"registered_steps":allsteps,"completed_steps":allsteps}
 s["all_valid"]=signature_gate({"signature":_u(),**done})
 s["hmac_algorithm"]=signature_gate({"signature":_u(records=_records(algorithm="hmac-sha256-v1")),**done})
 s["key_version2"]=signature_gate({"signature":_u(records=_records(key_version=2)),**done})
 s["frontier2"]=signature_gate({"signature":_u(steps=allsteps[:2],records=_records(steps=allsteps[:2])),**done})
 s["partial3"]=signature_gate({"signature":_u(steps=allsteps[:3],records=_records(steps=allsteps[:3])),**done})
 s["commander_summary"]=signature_gate({"signature":_u(type="summary",steps=[]),**done})
 s["james_summary"]=signature_gate({"signature":_u(target="james",type="summary",steps=[]),**done})
 s["peer_summary"]=signature_gate({"signature":_u(target="liudi-s1",type="summary",steps=[]),**done})
 s["fields_subset"]=signature_gate({"signature":_u(fields=["step","verdict"]),**done})
 s["audit_reason"]=signature_gate({"signature":_u(reason="audit-verification"),**done})
 s["tamper_reason"]=signature_gate({"signature":_u(reason="tamper-check"),**done})
 s["commander_order_reason"]=signature_gate({"signature":_u(reason="commander-order"),**done})
 s["presented_fingerprints_ok"]=signature_gate({"signature":_u(presented_fingerprints={st:spec[st]["fingerprint"] for st in allsteps}),**done})
 s["presented_error_count_ok"]=signature_gate({"signature":_u(presented_error_count=0),**done})
 s["rate_boundary"]=signature_gate({"signature":_u(rate=10),**done})
 n=_u(); s["duplicate_idempotent"]=signature_gate({"signature":n,**done,"prior_entries":[dict(n)]})
 s["night_queued"]=signature_gate({"signature":_u(),**done,"night":True})
 s["offline_queued"]=signature_gate({"signature":_u(),**done,"offline":True})
 # record errors: aggregated, named, whole batch invalid, rows empty
 recs=_records()
 for r in recs:
  if r["step"]=="dispatch": r["digest"]="0"*32
 s["digest_tamper"]=signature_gate({"signature":_u(records=recs),**done})
 recs=_records(); a=[r for r in recs if r["step"]=="dispatch"][0]
 b=[r for r in recs if r["step"]=="delivery"][0]
 a["digest"],b["digest"]=b["digest"],a["digest"]
 s["digest_swap"]=signature_gate({"signature":_u(records=recs,presented_error_count=2),**done})
 s["signer_drift"]=signature_gate({"signature":_u(records=_mut("query",signer="commander")),**done})
 s["algorithm_none"]=signature_gate({"signature":_u(records=_mut("query",algorithm="none")),**done})
 s["algorithm_weak"]=signature_gate({"signature":_u(records=_mut("query",algorithm="md5")),**done})
 s["key_ref_drift"]=signature_gate({"signature":_u(records=_mut("query",key_ref="other-key")),**done})
 s["key_version_future"]=signature_gate({"signature":_u(records=_mut("query",key_version=3)),**done})
 s["key_version_zero"]=signature_gate({"signature":_u(records=_mut("query",key_version=0)),**done})
 recs=_records()
 for r in recs:
  if r["step"]=="delivery": r["nonce_ref"]="NONCE-dispatch"
 s["nonce_reused"]=signature_gate({"signature":_u(records=recs),**done})
 s["nonce_missing"]=signature_gate({"signature":_u(records=_mut("query",nonce_ref="")),**done})
 s["digest_format"]=signature_gate({"signature":_u(records=_mut("audit",digest="xyz")),**done})
 recs=_records(); del recs[0]["digest"]
 s["field_missing"]=signature_gate({"signature":_u(records=recs),**done})
 recs=_records(); recs[0]["key_material"]="x"
 s["key_material_field"]=signature_gate({"signature":_u(records=recs),**done})
 recs=_records(); recs[0]["anti_dup_code"]="x"
 s["field_extra"]=signature_gate({"signature":_u(records=recs),**done})
 s["record_missing"]=signature_gate({"signature":_u(records=_records(steps=allsteps[1:])),**done})
 s["record_duplicate"]=signature_gate({"signature":_u(records=_records()+[_record(spec,"dispatch")]),**done})
 s["record_unknown"]=signature_gate({"signature":_u(records=_records()+[{"step":"bogus"}]),**done})
 s["slip_no_drift"]=signature_gate({"signature":_u(records=_mut("dispatch",slip_no="S2-ORD-R99")),**done})
 recs=_records()
 for r in recs:
  if r["step"]=="dispatch": r["digest"]="0"*32
  if r["step"]=="query": r["signer"]="commander"
  if r["step"]=="audit": r["algorithm"]="none"
 s["multi_error_aggregated"]=signature_gate({"signature":_u(records=recs,presented_error_count=4),**done})
 s["error_count_drift"]=signature_gate({"signature":_u(records=_mut("dispatch",digest="0"*32),presented_error_count=0),**done})
 # gate blocks
 s["james_detail"]=signature_gate({"signature":_u(target="james"),**done})
 s["peer_detail"]=signature_gate({"signature":_u(target="liudi-s3"),**done})
 s["public_blocked"]=signature_gate({"signature":_u(target="public",type="summary",steps=[]),**done})
 s["unknown_target"]=signature_gate({"signature":_u(target="nobody",type="summary",steps=[]),**done})
 s["proposer_wrong"]=signature_gate({"signature":_u(proposer="commander"),**done})
 s["approver_james"]=signature_gate({"signature":_u(approver="james"),**done})
 s["approver_self"]=signature_gate({"signature":_u(approver=OPERATOR),**done})
 s["approval_conditional"]=signature_gate({"signature":_u(approval="approve-with-conditions"),**done})
 s["approval_rejected"]=signature_gate({"signature":_u(approval="reject"),**done})
 s["approval_ref_reuse"]=signature_gate({"signature":_u(approval_ref="SIG-1"),**done})
 s["purpose_missing"]=signature_gate({"signature":_u(purpose=""),**done})
 s["type_invalid"]=signature_gate({"signature":_u(type="everything"),**done})
 s["mode_invalid"]=signature_gate({"signature":_u(mode="fuzzy"),**done})
 s["reason_invalid"]=signature_gate({"signature":_u(reason="whim"),**done})
 s["reason_missing"]=signature_gate({"signature":_u(reason=""),**done})
 s["steps_empty"]=signature_gate({"signature":_u(steps=[]),**done})
 s["step_unknown"]=signature_gate({"signature":_u(steps=["bogus"]),**done})
 s["step_duplicate"]=signature_gate({"signature":_u(steps=allsteps+["dispatch"]),**done})
 s["batch_exceeded"]=signature_gate({"signature":_u(steps=allsteps*2),**done})
 s["summary_with_steps"]=signature_gate({"signature":_u(type="summary"),**done})
 s["fingerprint_drift"]=signature_gate({"signature":_u(presented_fingerprints={"dispatch":"deadbeef0000"}),**done})
 s["silent_verification"]=signature_gate({"signature":_u(notice=False),**done})
 s["anti_dup_field"]=signature_gate({"signature":_u(fields=["anti_dup_code"]),**done})
 s["evidence_field"]=signature_gate({"signature":_u(fields=["evidence"]),**done})
 s["digest_field"]=signature_gate({"signature":_u(fields=["digest"]),**done})
 s["rate_11"]=signature_gate({"signature":_u(rate=11),**done})
 s["ref_reused"]=signature_gate({"signature":_u(steps=allsteps[:3],records=_records(steps=allsteps[:3])),**done,"prior_entries":[n]})
 s["upstream_invalid"]=signature_gate({"signature":_u(),"registered_steps":["bogus"]})
 s["ack_claim"]=signature_gate({"signature":_u(),**done,"claimed_ack":True})
 s["verified_claim"]=signature_gate({"signature":_u(),**done,"claimed_verified":True})
 s["signed_claim"]=signature_gate({"signature":_u(),**done,"claimed_signed":True})
 s["overwrite_claim"]=signature_gate({"signature":_u(),**done,"claimed_overwrite":True})
 s["delete_claim"]=signature_gate({"signature":_u(),**done,"claimed_deleted":True})
 s["credential_key"]=signature_gate({"signature":_u(),**done,"credential":"x"})
 s["private_key"]=signature_gate({"signature":_u(),**done,"private_key":"x"})
 s["price_field"]=signature_gate({"signature":_u(),**done,"price":1})
 s["closed_claim"]=signature_gate({"signature":_u(),**done,"claimed_closed":True})
 s["commercial_claim"]=signature_gate({"signature":_u(),**done,"claimed_commercial":True})
 return s
def build():
 sl=slips(); sc=scenes()
 va=json.loads((HERE/"receipt-dispatch-registration-validation-precondition-status-2026-12-23.json").read_text())
 totals={"slips":len(sl),"fields":len(FIELDS),"gates":len(GATES),
  "payload_fields":len(PAYLOAD_FIELDS),"record_fields":len(RECORD_FIELDS),
  "signature_types":len(SV_TYPES),"modes":len(MODES),"algorithms":len(ALGORITHMS),
  "reasons":len(REASONS),
  "expected_receipts":sum(x["expected_receipts"] for x in sl),
  "slip_nos_unique":len({x["slip_no"] for x in sl}),
  "fingerprints_unique":len({x["fingerprint"] for x in sl}),
  "validation_fingerprints_unique":len({x["validation_fingerprint"] for x in sl}),
  "signature_fingerprints_unique":len({x["signature_fingerprint"] for x in sl}),
  "batch_max":BATCH_MAX,"rate_max":RATE_MAX,
  "upstream_match":va["totals"]["slips"]==13 and va["totals"]["expected_receipts"]==3793
    and va["totals"]["true_registered"]==0 and va["totals"]["true_validated"]==0,
  "true_registered":0,"true_signed":0,"true_verified":0,"true_dispatched":0,
  "true_receipts":0,"counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([x["fingerprint"] for x in sl]+GATES)
 d={"slips":sl,"fields":FIELDS,"gates":GATES,"payload_fields":PAYLOAD_FIELDS,
    "record_fields":RECORD_FIELDS,"signature_types":SV_TYPES,"modes":MODES,
    "algorithms":ALGORITHMS,"reasons":REASONS,"namespace":NAMESPACE,
    "key_ref":KEY_REF,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"签名校验齐≠已验签≠已签名≠已校验≠已登记≠已派发≠已计入≠已销账≠下批解锁；13单逐单13字段签名校验/校验指纹各13唯一，预期回执3793封提案不与台账379封混计、台账外2封待裁，签名席钉版liudi-s2、keyRef只记名、算法白名单两套降级挡、密钥版本1-2、nonce不重用、规范载荷绑定篡改调包逐单具名，签名记录8字段、错误逐单聚合、呈递错误计数对版，原因白名单4种，须通知不静默验签，缺单partialVerification，提案席liudi-s2批准指挥官自批挡、James与同席只汇总，载荷白名单7字段不带防重码证据摘要，单次13限速10提案，模拟摘要非真签名非HMAC不持有凭证值，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-dispatch-registration-signature-verification-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
BLOCKED=("james_detail","peer_detail","public_blocked","unknown_target",
 "proposer_wrong","approver_james","approver_self","approval_conditional",
 "approval_rejected","approval_ref_reuse","purpose_missing","type_invalid",
 "mode_invalid","reason_invalid","reason_missing","steps_empty","step_unknown",
 "step_duplicate","batch_exceeded","summary_with_steps","fingerprint_drift",
 "silent_verification","anti_dup_field","evidence_field","digest_field",
 "rate_11","ref_reused","upstream_invalid","ack_claim","verified_claim",
 "signed_claim","overwrite_claim","delete_claim","credential_key","private_key",
 "price_field","closed_claim","commercial_claim")
ERRORED=("digest_tamper","digest_swap","signer_drift","algorithm_none",
 "algorithm_weak","key_ref_drift","key_version_future","key_version_zero",
 "nonce_reused","nonce_missing","digest_format","field_missing",
 "key_material_field","field_extra","record_missing","record_duplicate",
 "record_unknown","slip_no_drift","multi_error_aggregated","error_count_drift")
def validate(d):
 b=[]; t=d["totals"]
 if t["slips"]!=13 or t["fields"]!=13 or t["gates"]!=12: b.append("shape")
 if t["payload_fields"]!=7 or t["record_fields"]!=8 or t["expected_receipts"]!=3793: b.append("payload-record-expected")
 if t["modes"]!=1 or t["algorithms"]!=2 or t["reasons"]!=4: b.append("modes-algorithms-reasons")
 if (t["batch_max"],t["rate_max"])!=(13,10): b.append("limits")
 if t["slip_nos_unique"]!=13 or t["fingerprints_unique"]!=13 or t["validation_fingerprints_unique"]!=13 or t["signature_fingerprints_unique"]!=13: b.append("unique")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_registered"] or t["true_signed"] or t["true_verified"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 a=sc["all_valid"]
 if len(a["rows"])!=13 or a["error_count"]!=0 or a["verify_now"]!=13: b.append("all-valid")
 if any(r["verdict"]!="valid" or r["error_count"]!=0 for r in a["rows"]): b.append("verdict")
 if len({r["fingerprint"] for r in a["rows"]})!=13: b.append("signature-fp-unique")
 if a["verification_done"] or a["signed"] or a["verified"] or a["closed"]!=0 or a["next_batch_unlocked"]!=0: b.append("all-not-verified")
 if len(sc["hmac_algorithm"]["rows"])!=13: b.append("hmac")
 if len(sc["key_version2"]["rows"])!=13: b.append("key-version2")
 if len(sc["frontier2"]["rows"])!=2 or not sc["frontier2"]["partial_verification"]: b.append("frontier2")
 if len(sc["partial3"]["rows"])!=3 or not sc["partial3"]["partial_verification"]: b.append("partial3")
 if any(set(r)!=set(PAYLOAD_FIELDS) for r in a["rows"]): b.append("row-whitelist")
 for k in ("commander_summary","james_summary","peer_summary","fields_subset",
           "audit_reason","tamper_reason","commander_order_reason",
           "presented_fingerprints_ok","presented_error_count_ok","rate_boundary"):
  if not sc[k]["valid"] or sc[k]["verification_done"]: b.append(k)
 if sc["james_summary"]["rows"] or sc["james_summary"]["error_count"]!=0: b.append("james-summary")
 if sc["duplicate_idempotent"]["dup_verifications"]!=1: b.append("dup")
 if not sc["night_queued"]["queued"] or sc["night_queued"]["rows"]: b.append("night")
 if not sc["offline_queued"]["queued"] or sc["offline_queued"]["rows"]: b.append("offline")
 if sc["digest_swap"]["error_count"]!=2: b.append("digest-swap")
 if sc["multi_error_aggregated"]["error_count"]!=4: b.append("multi-error")
 if any(x["ack"] or x["state_changed"] or x["verification_done"] or x["signed"] or x["verified"] for x in d["scenes"]): b.append("no-ack-verified")
 for k in ERRORED:
  if sc[k]["valid"] or sc[k]["rows"] or sc[k]["error_count"]<1: b.append(k)
 for k in BLOCKED:
  if not sc[k]["invalid"] or sc[k]["valid"] or sc[k]["rows"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--verify-signature","--sign","--validate","--verify","--compare","--diff","--snapshot","--capture","--recover","--restore","--archive","--clone","--split","--merge","--transfer","--defer","--freeze","--unfreeze","--rollback","--upgrade","--migrate","--remind","--subscribe","--unsubscribe","--renew","--notify","--send","--dispatch","--register","--close","--accept","--supply","--capture-lake","--lake","--show-card","--confirm","--deliver","--return","--delete","--export","--import","--audit","--assess","--reconcile","--order","--unlock","--query")):
  print("拒绝：只读本地不真签名不真验签落库不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单登记签名校验前置包（未发送）\n\n13单逐单13字段签名校验/校验指纹各13唯一，预期回执3793封提案，签名席钉版、keyRef只记名、算法白名单两套、密钥版本1-2、nonce不重用、规范载荷绑定篡改调包逐单具名，载荷白名单7字段，真登记0真签名0真验签0真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
