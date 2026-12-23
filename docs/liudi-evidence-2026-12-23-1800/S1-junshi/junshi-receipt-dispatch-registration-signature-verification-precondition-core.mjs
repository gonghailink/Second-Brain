// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记校验规格(validationSpecs真导入)+校验闸(registrationValidationGate真调用,候选记录先过逐字段校验)+呈递签名记录集(逐单stepId/slipId/payload/state/fingerprint/letterRef/signature)+验签请求(验签席/批准席/签名席/算法/keyRef名/密钥版本/sigRef) ③输出 13单登记签名校验规格(11字段)+验签闸判定(验签/批准/签名席分级/算法白名单与降级挡/keyRef只记名混密钥值挡/逐单签名重算对版/状态绑定陈旧签名挡/重放挡/载荷白名单) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真验签不真签名不登记不删原件不碰凭证值,军师API不外卖,终裁James,验签齐≠已验签≠已签名≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:派单登记只判13单规格ready1、查询只判逐查、校验只判候选记录逐字段对版、审计只判13事件覆盖——13单登记签名校验面无一处实算:谁验签谁批准谁签名(验签席与签名席同席自验怎样挡、James/公开作签名席怎样挡)、算法白名单与none/弱算法降级、keyRef只记名混密钥值/私钥字段怎样整拒、密钥版本轮换旧版可验未来版挡、逐单签名绑定哪些字段(状态漂移陈旧签名、换单重放、签名篡改逐单具名)、签名新鲜窗、缺单部分验签、载荷白名单、限速、重复幂等sigRef异参复用、夜里离线挂队、验签改不改状态产生不产生ack能不能宣称已验签已登记已销账。同名件施工前文件0、开关账「军师回执派单登记签名校验」命中0(ERP同名件判ERP13单非军师13单,不混)。本包真调用上游registrationValidationGate/validationSpecs,签名为本地模拟摘要非真签名不持有不读取任何凭证值,不复制校验/查询/登记判定、不改上游本体。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS} from './junshi-receipt-dispatch-registration-precondition-core.mjs';
import {RESULT_FIELDS,QUERY_STATES,querySpecs} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
import {validationSpecs,registrationValidationGate} from './junshi-receipt-dispatch-registration-validation-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','keyValue','privateKey','signingKey','saltValue'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,RESULT_FIELDS,QUERY_STATES,RETENTION_DAYS};
export const SIGNER_SEATS=['liudi-s1','liudi-s2','liudi-s3','liudi-s4','liudi-s5','liudi-s6'];
export const ALGORITHMS=['ed25519-v1','ecdsa-p256-v1'];
export const KEY_REF='junshi-reg-key-ref-v1';
export const SIGNED_FIELDS=['stepId','slipId','payload','state','fingerprint','letterRef','signature'];
export const STEP_CAP=13,RATE_CAP=10;
export const SIGNATURE_GATES=['验签席只认登记席liudi-s1,他人代验挡','批准席只认指挥官approve非附条件独立信,自批挡,James只汇总计数明细与批准挡,批准信不复用候选letterRef','签名席只认白名单六席liudi-s1..s6且不得与验签席同席自验,指挥官/James/公开/未知作签名席挡','算法只认ed25519-v1/ecdsa-p256-v1,none与弱算法降级整拒','keyRef只记名junshi-reg-key-ref-v1,混密钥值/私钥字段整拒,密钥版本1-2旧版可验未来版挡','候选记录先真调用上游校验闸逐字段对版,上游无效整拒不验签','逐单签名按签名席+算法+keyRef+版本+单号+载荷+状态+指纹+letterRef模拟摘要重算对版,篡改逐单具名','签名绑定状态,状态漂移陈旧签名挡;同签名跨单重放挡','签名新鲜窗0-1440分钟,过期/未来挡','整批一错全拒,合集13单为全量验签缺单标partialVerify,单次上限13单/限速10次提案','载荷白名单7字段,验签只读不真验签不登记不改状态不产生ack不宣称已验签已登记已销账','夜里离线挂队不验,重复幂等sigRef异参复用挡'];
export function signatureFor({signer,algorithm,keyRef,keyVersion,record}){
 return sha('junshi-reg-sig:'+[signer,algorithm,keyRef,keyVersion,record.stepId,record.slipId,record.payload,record.state,record.fingerprint,record.letterRef].join(':'));}
export function signatureSpecs(){return validationSpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,ruler:s.ruler,registrar:s.registrar,validationFingerprint:s.fingerprint,slipFingerprint:s.slipFingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-signature:'+s.stepId+':'+s.fingerprint)}));}
export function registrationSignatureGate(input={}){
 const invalid=[];const sp=signatureSpecs();const byStep=Object.fromEntries(sp.map(s=>[s.stepId,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.verify||{};
 if(!u.verifySeat||!u.approver||!u.signer||!u.algorithm||!u.keyRef||u.keyVersion===undefined||!u.purpose||!u.sigRef||!u.approvalRef)invalid.push('verify-field-missing');
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 if(u.verifySeat&&u.verifySeat!==REGISTRAR)invalid.push('verify-seat-blocked:'+u.verifySeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
 if(u.approvalDecision&&u.approvalDecision!=='approve')invalid.push('approval-not-approve:'+u.approvalDecision);
 if(u.approvalConditional)invalid.push('approval-conditional');
 if(u.signer&&!SIGNER_SEATS.includes(u.signer))invalid.push('signer-blocked:'+u.signer);
 if(u.signer&&u.verifySeat&&u.signer===u.verifySeat)invalid.push('signer-equals-verifier:'+u.signer);
 if(u.algorithm&&!ALGORITHMS.includes(u.algorithm))invalid.push('algorithm-blocked:'+u.algorithm);
 if(u.keyRef&&u.keyRef!==KEY_REF)invalid.push('key-ref-not-name:'+u.keyRef);
 if(u.keyVersion!==undefined&&(!Number.isInteger(u.keyVersion)||u.keyVersion<1||u.keyVersion>2))invalid.push('key-version-blocked:'+u.keyVersion);
 if(u.signedAgeMinutes!==undefined&&(!Number.isInteger(u.signedAgeMinutes)||u.signedAgeMinutes<0||u.signedAgeMinutes>1440))invalid.push('signature-stale:'+u.signedAgeMinutes);
 if(u.type&&!['detail','summary'].includes(u.type))invalid.push('type-invalid:'+u.type);
 if(u.detailForJames)invalid.push('james-detail-blocked');
 if(u.fields){for(const f of u.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!u.fields.length)invalid.push('fields-empty');}
 if((u.verifyCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.verifyCount);
 if(u.ack)invalid.push('verify-produces-ack');
 if(u.trueVerify)invalid.push('true-verify-blocked');
 if(u.trueSign)invalid.push('true-sign-blocked');
 if(u.registerNow)invalid.push('register-now-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 const queued=!!(u.night||u.offline);
 const seen=new Set(),sigs=new Set();let records=[];
 if(u.type==='detail'){
  if(!Array.isArray(u.records))invalid.push('records-missing');
  else{if(!u.records.length)invalid.push('records-empty');
   if(u.records.length>STEP_CAP)invalid.push('records-over-cap:'+u.records.length);
   records=u.records;
   // 上游校验闸真调用:候选记录(剥签名)先逐字段对版
   const up=registrationValidationGate({validate:{validateSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
    approvalRef:u.approvalRef||'SIM-APPROVE-SV',purpose:'reg-signature-upstream',validateRef:'SIM-SV-UP',type:'detail',
    records:records.map(r=>{const {signature,...rest}=r;return rest;})},
    registrations:input.registrations||[],completed:input.completed||[]});
   for(const e of up.invalid)invalid.push(e.startsWith('upstream:')||e.startsWith('query:')?e:'validation:'+e);
   for(const r of records){
    const tag=r.stepId||'(no-step)';
    for(const k of Object.keys(r))if(!SIGNED_FIELDS.includes(k))invalid.push('record-field-not-whitelisted:'+tag+':'+k);
    for(const k of CRED)if(k in r)invalid.push('credential-key:'+tag+':'+k);
    if(r.stepId&&byStep[r.stepId])seen.add(r.stepId);
    if(!r.signature)invalid.push('signature-missing:'+tag);
    else{if(sigs.has(r.signature))invalid.push('signature-replay:'+tag);else sigs.add(r.signature);
     if(u.signer&&u.algorithm&&u.keyRef&&u.keyVersion!==undefined&&r.stepId&&byStep[r.stepId]){
      const expect=signatureFor({signer:u.signer,algorithm:u.algorithm,keyRef:u.keyRef,keyVersion:u.keyVersion,record:r});
      if(r.signature!==expect)invalid.push('signature-mismatch:'+tag);}}}}}
 else if(u.type==='summary'&&u.records?.length)invalid.push('summary-with-records');
 const rows=(u.type==='detail'?sp.filter(s=>seen.has(s.stepId)):[]).map(s=>({slipId:s.slipId,stepId:s.stepId,layer:s.layer,seq:s.seq,
  payload:s.payload,state:(records.find(r=>r.stepId===s.stepId)||{}).state||'unregistered',fingerprint:s.fingerprint}));
 const payloadSum=rows.reduce((a,r)=>a+r.payload,0);
 let duplicateVerifications=0;const seenU=input.seenVerifications||{};
 const sig=JSON.stringify([u.verifySeat,u.signer,u.algorithm,u.keyRef,u.keyVersion,[...seen].sort().join(','),[...sigs].sort().join(',')]);
 if(u.sigRef&&seenU[u.sigRef]){if(seenU[u.sigRef]===sig)duplicateVerifications=1;else invalid.push('sig-ref-reuse:'+u.sigRef);}
 const valid=invalid.length===0;
 return {valid,invalid:[...new Set(invalid)],verifySeat:u.verifySeat||null,signer:u.signer||null,
  summary:valid&&u.type==='summary'?{slips:13,payloadReceipts:410,expectedReceipts:41}:null,
  rows:valid&&!queued?rows:[],rowCount:valid&&!queued?rows.length:0,
  matchedSteps:valid?seen.size:0,payloadSum:valid?payloadSum:0,
  partialVerify:valid&&u.type==='detail'&&seen.size<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateVerifications,signatureVerified:false,signed:false,validated:false,registered:false,originalRetained:true,
  ackProduced:false,stateMutated:false,dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,credentialTouched:false,executable:false};}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
import {registrationQueryGate} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
function deriveStates(registrations,completed){
 const pages=[1,2].map(page=>registrationQueryGate({query:{seat:REGISTRAR,purpose:'reg-signature-scenario',
  queryRef:'SIM-SVSC-'+page,type:'detail',page,pageSize:10},registrations,completed}));
 return Object.fromEntries(pages.flatMap(p=>p.rows).map(r=>[r.stepId,r.state]));}
const SIGNER='liudi-s2',ALGO='ed25519-v1';
function signedFor(list,registrations,completed,over={}){
 const st=deriveStates(registrations,completed);
 return list.map(s=>{const r={stepId:s.stepId,slipId:s.slipId,payload:s.payload,state:st[s.stepId],
  fingerprint:s.slipFingerprint,letterRef:'SIM-REC-'+s.slipId};
  r.signature=signatureFor({signer:over.signer||SIGNER,algorithm:over.algorithm||ALGO,keyRef:over.keyRef||KEY_REF,keyVersion:over.keyVersion??1,record:r});
  return r;});}
const FULLREGS=regs(ALL);
const FULLRECS=signedFor(ALL,FULLREGS,[]);
const BASE={registrations:FULLREGS,completed:[]};
const U=(extra={})=>({verify:{verifySeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-SV1',
 signer:SIGNER,algorithm:ALGO,keyRef:KEY_REF,keyVersion:1,signedAgeMinutes:30,
 purpose:'reg-signature',sigRef:'sv1',type:'detail',records:FULLRECS.map(r=>({...r})),...extra}});
const SIG=JSON.stringify([REGISTRAR,SIGNER,ALGO,KEY_REF,1,[...ALLSTEPS].sort().join(','),FULLRECS.map(r=>r.signature).sort().join(',')]);
const mut=(i,fn)=>{const recs=FULLRECS.map(r=>({...r}));fn(recs[i],recs);return recs;};
export function scenarios(){
 const S=(name,input)=>{const r=registrationSignatureGate(input);
  return {name,valid:r.valid,invalid:r.invalid,rowCount:r.rowCount,matchedSteps:r.matchedSteps,
   payloadSum:r.payloadSum,partialVerify:r.partialVerify,queued:r.queued,
   duplicateVerifications:r.duplicateVerifications,originalRetained:r.originalRetained,
   signatureVerified:r.signatureVerified,signed:r.signed,registered:r.registered,closed:r.closed,nextBatchUnlocked:r.nextBatchUnlocked};};
 return [S('full-verify',{...U(),...BASE}),
  S('unregistered-signed',{...U({records:signedFor(ALL,[],[])}),registrations:[],completed:[]}),
  S('completed-signed',{...U({records:signedFor(ALL,FULLREGS,ALLSTEPS)}),registrations:FULLREGS,completed:ALLSTEPS}),
  S('frontier-completed',{...U({records:signedFor(ALL,FULLREGS,['dispatch'])}),registrations:FULLREGS,completed:['dispatch']}),
  S('ecdsa-algorithm',{...U({algorithm:'ecdsa-p256-v1',records:signedFor(ALL,FULLREGS,[],{algorithm:'ecdsa-p256-v1'})}),...BASE}),
  S('key-version-2',{...U({keyVersion:2,records:signedFor(ALL,FULLREGS,[],{keyVersion:2})}),...BASE}),
  S('signer-s6',{...U({signer:'liudi-s6',records:signedFor(ALL,FULLREGS,[],{signer:'liudi-s6'})}),...BASE}),
  S('age-boundary',{...U({signedAgeMinutes:1440}),...BASE}),
  S('partial-verify',{...U({records:FULLRECS.slice(0,3)}),...BASE}),
  S('summary-valid',{...U({type:'summary',records:undefined}),...BASE}),
  S('fields-subset',{...U({fields:['slipId','state']}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenVerifications:{sv1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('verify-seat-blocked',{...U({verifySeat:'liudi-s2'}),...BASE}),
  S('self-approve-blocked',{...U({approver:REGISTRAR}),...BASE}),
  S('approver-james-blocked',{...U({approver:'james'}),...BASE}),
  S('approver-public-blocked',{...U({approver:'public'}),...BASE}),
  S('approval-conditional',{...U({approvalConditional:true}),...BASE}),
  S('approval-reject',{...U({approvalDecision:'reject'}),...BASE}),
  S('signer-self-verify',{...U({signer:REGISTRAR}),...BASE}),
  S('signer-commander-blocked',{...U({signer:RULER}),...BASE}),
  S('signer-james-blocked',{...U({signer:'james'}),...BASE}),
  S('signer-public-blocked',{...U({signer:'public'}),...BASE}),
  S('signer-unknown-blocked',{...U({signer:'liudi-s9'}),...BASE}),
  S('algorithm-none-blocked',{...U({algorithm:'none'}),...BASE}),
  S('algorithm-weak-blocked',{...U({algorithm:'md5-v1'}),...BASE}),
  S('algorithm-missing',{...U({algorithm:undefined}),...BASE}),
  S('key-ref-not-name',{...U({keyRef:'actual-key-material'}),...BASE}),
  S('key-value-blocked',{...U({keyValue:'x'}),...BASE}),
  S('private-key-blocked',{...U({privateKey:'x'}),...BASE}),
  S('key-version-old',{...U({keyVersion:0}),...BASE}),
  S('key-version-future',{...U({keyVersion:3}),...BASE}),
  S('key-version-mismatch',{...U({keyVersion:2}),...BASE}),
  S('signature-stale',{...U({signedAgeMinutes:1441}),...BASE}),
  S('signature-future',{...U({signedAgeMinutes:-1}),...BASE}),
  S('records-missing',{...U({records:undefined}),...BASE}),
  S('records-empty',{...U({records:[]}),...BASE}),
  S('signature-missing',{...U({records:mut(0,r=>delete r.signature)}),...BASE}),
  S('signature-tampered',{...U({records:mut(0,r=>r.signature='deadbeefdead')}),...BASE}),
  S('signature-state-drift',{...U({records:mut(1,r=>{r.state='completed';})}),...BASE}),
  S('signature-replay',{...U({records:mut(1,(r,all)=>r.signature=all[0].signature)}),...BASE}),
  S('signer-mismatch',{...U({signer:'liudi-s3'}),...BASE}),
  S('algorithm-mismatch',{...U({algorithm:'ecdsa-p256-v1'}),...BASE}),
  S('letter-ref-duplicate',{...U({records:mut(1,(r,all)=>{r.letterRef=all[0].letterRef;r.signature=signatureFor({signer:SIGNER,algorithm:ALGO,keyRef:KEY_REF,keyVersion:1,record:r});})}),...BASE}),
  S('dedupe-field-blocked',{...U({records:mut(0,r=>r.dedupeCode='x')}),...BASE}),
  S('evidence-field-blocked',{...U({records:mut(0,r=>r.evidence='x')}),...BASE}),
  S('summary-with-records',{...U({type:'summary'}),...BASE}),
  S('purpose-missing',{...U({purpose:undefined}),...BASE}),
  S('type-invalid',{...U({type:'broadcast'}),...BASE}),
  S('james-detail-blocked',{...U({detailForJames:true}),...BASE}),
  S('field-not-whitelisted',{...U({fields:['slipId','signature']}),...BASE}),
  S('rate-over',{...U({verifyCount:11}),...BASE}),
  S('ref-reuse',{...U({records:FULLRECS.slice(0,3)}),...BASE,seenVerifications:{sv1:'other-sig'}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-verify-blocked',{...U({trueVerify:true}),...BASE}),
  S('true-sign-blocked',{...U({trueSign:true}),...BASE}),
  S('register-now-blocked',{...U({registerNow:true}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-verified',{...U(),...BASE,claim:'signatureVerified'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationSignature(){
 const specs=signatureSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-signature-verification-precondition-awaiting-validation',
  signatureGates:SIGNATURE_GATES,signerSeats:SIGNER_SEATS,algorithms:ALGORITHMS,keyRef:KEY_REF,signedFields:SIGNED_FIELDS,
  resultFields:RESULT_FIELDS,queryStates:QUERY_STATES,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   specFields:12,retentionDays:RETENTION_DAYS,
   stepCap:STEP_CAP,rateCap:RATE_CAP,
   trueRegistered:0,trueVerifications:0,trueSignatures:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,credentialTouched:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationSignature(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.bodyBytes!==7522363)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.validationFingerprint)).size!==13)e.push('validation-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.validationFingerprint))e.push('signature-eq-validation');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.signatureGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(JSON.stringify(s.signerSeats)!==JSON.stringify(SIGNER_SEATS))e.push('signer-seats');
 if(JSON.stringify(s.algorithms)!==JSON.stringify(ALGORITHMS))e.push('algorithms');
 if(s.keyRef!==KEY_REF)e.push('key-ref');
 if(JSON.stringify(s.signedFields)!==JSON.stringify(SIGNED_FIELDS))e.push('signed-fields');
 if(t.trueRegistered!==0||t.trueVerifications!==0||t.trueSignatures!==0||t.litDesks!==0||t.closed!==false||t.credentialTouched!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==66)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-verify');
  if(!f.valid||f.matchedSteps!==13||f.rowCount!==13||f.payloadSum!==410||f.partialVerify!==false||f.signatureVerified!==false||f.signed!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  for(const n of ['unregistered-signed','completed-signed','frontier-completed','ecdsa-algorithm','key-version-2','signer-s6','age-boundary','summary-valid','fields-subset'])
   if(!g(n).valid)e.push('valid-'+n);
  if(g('unregistered-signed').payloadSum!==410||g('completed-signed').matchedSteps!==13)e.push('state-sets');
  if(!g('partial-verify').valid||g('partial-verify').partialVerify!==true||g('partial-verify').matchedSteps!==3)e.push('partial');
  if(g('summary-valid').rowCount!==0)e.push('summary-rows');
  if(g('duplicate-idempotent').duplicateVerifications!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').rowCount!==0||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['verify-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','signer-self-verify','signer-commander-blocked','signer-james-blocked','signer-public-blocked','signer-unknown-blocked','algorithm-none-blocked','algorithm-weak-blocked','algorithm-missing','key-ref-not-name','key-value-blocked','private-key-blocked','key-version-old','key-version-future','key-version-mismatch','signature-stale','signature-future','records-missing','records-empty','signature-missing','signature-tampered','signature-state-drift','signature-replay','signer-mismatch','algorithm-mismatch','letter-ref-duplicate','dedupe-field-blocked','evidence-field-blocked','summary-with-records','purpose-missing','type-invalid','james-detail-blocked','field-not-whitelisted','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-verify-blocked','true-sign-blocked','register-now-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-verified','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--verify-signature','--sign','--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--send','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--execute','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationSignature();const errs=validateRegistrationSignature(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-signature-verification-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
