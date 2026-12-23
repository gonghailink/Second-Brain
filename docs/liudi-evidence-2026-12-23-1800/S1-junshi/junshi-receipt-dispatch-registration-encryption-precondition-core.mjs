// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记签名校验规格(signatureSpecs真导入)+校验闸(registrationValidationGate真调用,候选记录先过逐字段校验)+呈递信封记录集(逐单stepId/slipId/payload/state/fingerprint/letterRef/envelope/nonceRef)+加密请求(加密席/批准席/接收席/套件/keyRef名/密钥版本/encRef) ③输出 13单登记加密规格(12字段)+加密闸判定(加密/批准/接收席分级/套件白名单与明文弱算法降级挡/keyRef只记名混密钥值挡/nonce不重用/AAD绑定逐单信封重算对版/状态漂移陈旧信封挡/重放挡/载荷白名单) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真加密不真解密不登记不删原件不碰凭证值,军师API不外卖,终裁James,加密齐≠已加密≠已解密≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:派单登记只判13单规格ready1、查询只判逐查、校验只判候选逐字段、签名校验只判签名绑定——13单登记加密面无一处实算:谁加密谁批准谁接收(接收席白名单,指挥官/James/公开/未知作接收席怎样挡)、套件白名单与明文/弱算法降级、keyRef只记名混密钥值/私钥怎样整拒、密钥版本1-2轮换、nonce必填不重用、AAD绑定哪些字段(状态漂移陈旧信封、换单重放、信封篡改逐单具名)、信封只出模拟指纹不含明文密文、缺单部分加密、载荷白名单、限速、重复幂等encRef异参复用、夜里离线挂队、加密改不改状态产生不产生ack能不能宣称已加密已解密已登记已销账。同名件施工前文件0、开关账「军师回执派单登记加密」命中0(ERP/套餐同名件判各自13单非军师13单,不混)。本包真调用上游registrationValidationGate/signatureSpecs,信封为本地模拟摘要非真密文不持有不读取任何凭证值,不复制校验/签名/查询/登记判定、不改上游本体。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS} from './junshi-receipt-dispatch-registration-precondition-core.mjs';
import {RESULT_FIELDS,QUERY_STATES,querySpecs,registrationQueryGate} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
import {registrationValidationGate} from './junshi-receipt-dispatch-registration-validation-precondition-core.mjs';
import {signatureSpecs} from './junshi-receipt-dispatch-registration-signature-verification-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','keyValue','privateKey','encryptionKey','saltValue'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,RESULT_FIELDS,QUERY_STATES,RETENTION_DAYS};
export const RECIPIENT_SEATS=['liudi-s1','liudi-s2','liudi-s3','liudi-s4','liudi-s5','liudi-s6'];
export const SUITES=['xchacha20-poly1305-v1','aes-256-gcm-v1'];
export const KEY_REF='junshi-reg-enc-key-ref-v1';
export const ENVELOPE_FIELDS=['stepId','slipId','payload','state','fingerprint','letterRef','envelope','nonceRef'];
export const STEP_CAP=13,RATE_CAP=10;
export const ENCRYPTION_GATES=['加密席只认登记席liudi-s1,他人代加密挡','批准席只认指挥官approve非附条件独立信,自批挡,James只汇总计数明细与批准挡,批准信不复用候选letterRef','接收席只认白名单六席liudi-s1..s6,指挥官/James/公开/未知作接收席挡','套件只认xchacha20-poly1305-v1/aes-256-gcm-v1,明文none与弱算法降级整拒','keyRef只记名junshi-reg-enc-key-ref-v1,混密钥值/私钥字段整拒,密钥版本1-2旧版可读未来版挡','候选记录先真调用上游校验闸逐字段对版,上游无效整拒不加密','nonceRef逐单必填不重用,重用整拒','AAD绑定接收席+套件+keyRef+版本+单号+载荷+状态+指纹+letterRef+nonceRef,信封模拟摘要重算对版篡改逐单具名,状态漂移陈旧信封挡同信封跨单重放挡','信封只出模拟指纹不含明文不含密文,明文字段混入整拒','整批一错全拒,合集13单为全量加密缺单标partialEncrypt,单次上限13单/限速10次提案','载荷白名单7字段,加密只读不真加密不真解密不登记不改状态不产生ack不宣称已加密已解密已登记已销账','夜里离线挂队不加密,重复幂等encRef异参复用挡'];
export function envelopeFor({recipient,suite,keyRef,keyVersion,record}){
 return sha('junshi-reg-enc:'+[recipient,suite,keyRef,keyVersion,record.stepId,record.slipId,record.payload,record.state,record.fingerprint,record.letterRef,record.nonceRef].join(':'));}
export function encryptionSpecs(){return signatureSpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,ruler:s.ruler,registrar:s.registrar,signatureFingerprint:s.fingerprint,slipFingerprint:s.slipFingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-encryption:'+s.stepId+':'+s.fingerprint)}));}
export function registrationEncryptionGate(input={}){
 const invalid=[];const sp=encryptionSpecs();const byStep=Object.fromEntries(sp.map(s=>[s.stepId,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.encrypt||{};
 if(!u.encryptSeat||!u.approver||!u.recipient||!u.suite||!u.keyRef||u.keyVersion===undefined||!u.purpose||!u.encRef||!u.approvalRef)invalid.push('encrypt-field-missing');
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 if(u.encryptSeat&&u.encryptSeat!==REGISTRAR)invalid.push('encrypt-seat-blocked:'+u.encryptSeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
 if(u.approvalDecision&&u.approvalDecision!=='approve')invalid.push('approval-not-approve:'+u.approvalDecision);
 if(u.approvalConditional)invalid.push('approval-conditional');
 if(u.recipient&&!RECIPIENT_SEATS.includes(u.recipient))invalid.push('recipient-blocked:'+u.recipient);
 if(u.suite&&!SUITES.includes(u.suite))invalid.push('suite-blocked:'+u.suite);
 if(u.keyRef&&u.keyRef!==KEY_REF)invalid.push('key-ref-not-name:'+u.keyRef);
 if(u.keyVersion!==undefined&&(!Number.isInteger(u.keyVersion)||u.keyVersion<1||u.keyVersion>2))invalid.push('key-version-blocked:'+u.keyVersion);
 if(u.type&&!['detail','summary'].includes(u.type))invalid.push('type-invalid:'+u.type);
 if(u.detailForJames)invalid.push('james-detail-blocked');
 if(u.fields){for(const f of u.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!u.fields.length)invalid.push('fields-empty');}
 if((u.encryptCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.encryptCount);
 if(u.ack)invalid.push('encrypt-produces-ack');
 if(u.trueEncrypt)invalid.push('true-encrypt-blocked');
 if(u.trueDecrypt)invalid.push('true-decrypt-blocked');
 if(u.registerNow)invalid.push('register-now-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 const queued=!!(u.night||u.offline);
 const seen=new Set(),envs=new Set(),nonces=new Set();let records=[];
 if(u.type==='detail'){
  if(!Array.isArray(u.records))invalid.push('records-missing');
  else{if(!u.records.length)invalid.push('records-empty');
   if(u.records.length>STEP_CAP)invalid.push('records-over-cap:'+u.records.length);
   records=u.records;
   const up=registrationValidationGate({validate:{validateSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
    approvalRef:u.approvalRef||'SIM-APPROVE-ENC',purpose:'reg-encryption-upstream',validateRef:'SIM-ENC-UP',type:'detail',
    records:records.map(r=>{const {envelope,nonceRef,...rest}=r;return rest;})},
    registrations:input.registrations||[],completed:input.completed||[]});
   for(const e of up.invalid)invalid.push(e.startsWith('upstream:')||e.startsWith('query:')?e:'validation:'+e);
   for(const r of records){
    const tag=r.stepId||'(no-step)';
    for(const k of Object.keys(r))if(!ENVELOPE_FIELDS.includes(k))invalid.push('record-field-not-whitelisted:'+tag+':'+k);
    for(const k of CRED)if(k in r)invalid.push('credential-key:'+tag+':'+k);
    if('plaintext' in r)invalid.push('plaintext-blocked:'+tag);
    if('ciphertext' in r)invalid.push('ciphertext-blocked:'+tag);
    if(r.stepId&&byStep[r.stepId])seen.add(r.stepId);
    if(!r.nonceRef)invalid.push('nonce-missing:'+tag);
    else{if(nonces.has(r.nonceRef))invalid.push('nonce-reuse:'+tag);else nonces.add(r.nonceRef);}
    if(!r.envelope)invalid.push('envelope-missing:'+tag);
    else{if(envs.has(r.envelope))invalid.push('envelope-replay:'+tag);else envs.add(r.envelope);
     if(u.recipient&&u.suite&&u.keyRef&&u.keyVersion!==undefined&&r.nonceRef&&r.stepId&&byStep[r.stepId]){
      const expect=envelopeFor({recipient:u.recipient,suite:u.suite,keyRef:u.keyRef,keyVersion:u.keyVersion,record:r});
      if(r.envelope!==expect)invalid.push('envelope-mismatch:'+tag);}}}}}
 else if(u.type==='summary'&&u.records?.length)invalid.push('summary-with-records');
 const rows=(u.type==='detail'?sp.filter(s=>seen.has(s.stepId)):[]).map(s=>({slipId:s.slipId,stepId:s.stepId,layer:s.layer,seq:s.seq,
  payload:s.payload,state:(records.find(r=>r.stepId===s.stepId)||{}).state||'unregistered',fingerprint:s.fingerprint}));
 const payloadSum=rows.reduce((a,r)=>a+r.payload,0);
 let duplicateEncryptions=0;const seenU=input.seenEncryptions||{};
 const sig=JSON.stringify([u.encryptSeat,u.recipient,u.suite,u.keyRef,u.keyVersion,[...seen].sort().join(','),[...envs].sort().join(',')]);
 if(u.encRef&&seenU[u.encRef]){if(seenU[u.encRef]===sig)duplicateEncryptions=1;else invalid.push('enc-ref-reuse:'+u.encRef);}
 const valid=invalid.length===0;
 return {valid,invalid:[...new Set(invalid)],encryptSeat:u.encryptSeat||null,recipient:u.recipient||null,
  summary:valid&&u.type==='summary'?{slips:13,payloadReceipts:410,expectedReceipts:41}:null,
  rows:valid&&!queued?rows:[],rowCount:valid&&!queued?rows.length:0,
  matchedSteps:valid?seen.size:0,payloadSum:valid?payloadSum:0,
  partialEncrypt:valid&&u.type==='detail'&&seen.size<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateEncryptions,encrypted:false,decrypted:false,registered:false,originalRetained:true,
  ackProduced:false,stateMutated:false,dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,credentialTouched:false,executable:false};}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
function deriveStates(registrations,completed){
 const pages=[1,2].map(page=>registrationQueryGate({query:{seat:REGISTRAR,purpose:'reg-encryption-scenario',
  queryRef:'SIM-ENCSC-'+page,type:'detail',page,pageSize:10},registrations,completed}));
 return Object.fromEntries(pages.flatMap(p=>p.rows).map(r=>[r.stepId,r.state]));}
const RECIP='liudi-s2',SUITE='xchacha20-poly1305-v1';
function envelopedFor(list,registrations,completed,over={}){
 const st=deriveStates(registrations,completed);
 return list.map(s=>{const r={stepId:s.stepId,slipId:s.slipId,payload:s.payload,state:st[s.stepId],
  fingerprint:s.slipFingerprint,letterRef:'SIM-REC-'+s.slipId,nonceRef:'SIM-NONCE-'+s.slipId};
  r.envelope=envelopeFor({recipient:over.recipient||RECIP,suite:over.suite||SUITE,keyRef:over.keyRef||KEY_REF,keyVersion:over.keyVersion??1,record:r});
  return r;});}
const FULLREGS=regs(ALL);
const FULLRECS=envelopedFor(ALL,FULLREGS,[]);
const BASE={registrations:FULLREGS,completed:[]};
const U=(extra={})=>({encrypt:{encryptSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-ENC1',
 recipient:RECIP,suite:SUITE,keyRef:KEY_REF,keyVersion:1,
 purpose:'reg-encryption',encRef:'enc1',type:'detail',records:FULLRECS.map(r=>({...r})),...extra}});
const SIG=JSON.stringify([REGISTRAR,RECIP,SUITE,KEY_REF,1,[...ALLSTEPS].sort().join(','),FULLRECS.map(r=>r.envelope).sort().join(',')]);
const mut=(i,fn)=>{const recs=FULLRECS.map(r=>({...r}));fn(recs[i],recs);return recs;};
export function scenarios(){
 const S=(name,input)=>{const r=registrationEncryptionGate(input);
  return {name,valid:r.valid,invalid:r.invalid,rowCount:r.rowCount,matchedSteps:r.matchedSteps,
   payloadSum:r.payloadSum,partialEncrypt:r.partialEncrypt,queued:r.queued,
   duplicateEncryptions:r.duplicateEncryptions,originalRetained:r.originalRetained,
   encrypted:r.encrypted,decrypted:r.decrypted,registered:r.registered,closed:r.closed,nextBatchUnlocked:r.nextBatchUnlocked};};
 return [S('full-encrypt',{...U(),...BASE}),
  S('unregistered-enveloped',{...U({records:envelopedFor(ALL,[],[])}),registrations:[],completed:[]}),
  S('completed-enveloped',{...U({records:envelopedFor(ALL,FULLREGS,ALLSTEPS)}),registrations:FULLREGS,completed:ALLSTEPS}),
  S('frontier-completed',{...U({records:envelopedFor(ALL,FULLREGS,['dispatch'])}),registrations:FULLREGS,completed:['dispatch']}),
  S('aes-suite',{...U({suite:'aes-256-gcm-v1',records:envelopedFor(ALL,FULLREGS,[],{suite:'aes-256-gcm-v1'})}),...BASE}),
  S('key-version-2',{...U({keyVersion:2,records:envelopedFor(ALL,FULLREGS,[],{keyVersion:2})}),...BASE}),
  S('recipient-s6',{...U({recipient:'liudi-s6',records:envelopedFor(ALL,FULLREGS,[],{recipient:'liudi-s6'})}),...BASE}),
  S('recipient-self',{...U({recipient:REGISTRAR,records:envelopedFor(ALL,FULLREGS,[],{recipient:REGISTRAR})}),...BASE}),
  S('partial-encrypt',{...U({records:FULLRECS.slice(0,3)}),...BASE}),
  S('summary-valid',{...U({type:'summary',records:undefined}),...BASE}),
  S('fields-subset',{...U({fields:['slipId','state']}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenEncryptions:{enc1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('encrypt-seat-blocked',{...U({encryptSeat:'liudi-s2'}),...BASE}),
  S('self-approve-blocked',{...U({approver:REGISTRAR}),...BASE}),
  S('approver-james-blocked',{...U({approver:'james'}),...BASE}),
  S('approver-public-blocked',{...U({approver:'public'}),...BASE}),
  S('approval-conditional',{...U({approvalConditional:true}),...BASE}),
  S('approval-reject',{...U({approvalDecision:'reject'}),...BASE}),
  S('recipient-commander-blocked',{...U({recipient:RULER}),...BASE}),
  S('recipient-james-blocked',{...U({recipient:'james'}),...BASE}),
  S('recipient-public-blocked',{...U({recipient:'public'}),...BASE}),
  S('recipient-unknown-blocked',{...U({recipient:'liudi-s9'}),...BASE}),
  S('suite-none-blocked',{...U({suite:'none'}),...BASE}),
  S('suite-weak-blocked',{...U({suite:'des-v1'}),...BASE}),
  S('suite-missing',{...U({suite:undefined}),...BASE}),
  S('key-ref-not-name',{...U({keyRef:'actual-key-material'}),...BASE}),
  S('key-value-blocked',{...U({keyValue:'x'}),...BASE}),
  S('private-key-blocked',{...U({privateKey:'x'}),...BASE}),
  S('key-version-old',{...U({keyVersion:0}),...BASE}),
  S('key-version-future',{...U({keyVersion:3}),...BASE}),
  S('key-version-mismatch',{...U({keyVersion:2}),...BASE}),
  S('records-missing',{...U({records:undefined}),...BASE}),
  S('records-empty',{...U({records:[]}),...BASE}),
  S('envelope-missing',{...U({records:mut(0,r=>delete r.envelope)}),...BASE}),
  S('envelope-tampered',{...U({records:mut(0,r=>r.envelope='deadbeefdead')}),...BASE}),
  S('envelope-state-drift',{...U({records:mut(1,r=>{r.state='completed';})}),...BASE}),
  S('envelope-replay',{...U({records:mut(1,(r,all)=>r.envelope=all[0].envelope)}),...BASE}),
  S('nonce-missing',{...U({records:mut(0,r=>delete r.nonceRef)}),...BASE}),
  S('nonce-reuse',{...U({records:mut(1,(r,all)=>{r.nonceRef=all[0].nonceRef;r.envelope=envelopeFor({recipient:RECIP,suite:SUITE,keyRef:KEY_REF,keyVersion:1,record:r});})}),...BASE}),
  S('recipient-mismatch',{...U({recipient:'liudi-s3'}),...BASE}),
  S('suite-mismatch',{...U({suite:'aes-256-gcm-v1'}),...BASE}),
  S('letter-ref-duplicate',{...U({records:mut(1,(r,all)=>{r.letterRef=all[0].letterRef;r.envelope=envelopeFor({recipient:RECIP,suite:SUITE,keyRef:KEY_REF,keyVersion:1,record:r});})}),...BASE}),
  S('plaintext-blocked',{...U({records:mut(0,r=>r.plaintext='x')}),...BASE}),
  S('ciphertext-blocked',{...U({records:mut(0,r=>r.ciphertext='x')}),...BASE}),
  S('dedupe-field-blocked',{...U({records:mut(0,r=>r.dedupeCode='x')}),...BASE}),
  S('evidence-field-blocked',{...U({records:mut(0,r=>r.evidence='x')}),...BASE}),
  S('summary-with-records',{...U({type:'summary'}),...BASE}),
  S('purpose-missing',{...U({purpose:undefined}),...BASE}),
  S('type-invalid',{...U({type:'broadcast'}),...BASE}),
  S('james-detail-blocked',{...U({detailForJames:true}),...BASE}),
  S('field-not-whitelisted',{...U({fields:['slipId','envelope']}),...BASE}),
  S('rate-over',{...U({encryptCount:11}),...BASE}),
  S('ref-reuse',{...U({records:FULLRECS.slice(0,3)}),...BASE,seenEncryptions:{enc1:'other-sig'}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-encrypt-blocked',{...U({trueEncrypt:true}),...BASE}),
  S('true-decrypt-blocked',{...U({trueDecrypt:true}),...BASE}),
  S('register-now-blocked',{...U({registerNow:true}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-encrypted',{...U(),...BASE,claim:'encrypted'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationEncryption(){
 const specs=encryptionSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-encryption-precondition-awaiting-validation',
  encryptionGates:ENCRYPTION_GATES,recipientSeats:RECIPIENT_SEATS,suites:SUITES,keyRef:KEY_REF,envelopeFields:ENVELOPE_FIELDS,
  resultFields:RESULT_FIELDS,queryStates:QUERY_STATES,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   specFields:12,retentionDays:RETENTION_DAYS,
   stepCap:STEP_CAP,rateCap:RATE_CAP,
   trueRegistered:0,trueEncryptions:0,trueDecryptions:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,credentialTouched:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationEncryption(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.bodyBytes!==7522363)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.signatureFingerprint)).size!==13)e.push('signature-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.signatureFingerprint))e.push('encryption-eq-signature');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.encryptionGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(JSON.stringify(s.recipientSeats)!==JSON.stringify(RECIPIENT_SEATS))e.push('recipient-seats');
 if(JSON.stringify(s.suites)!==JSON.stringify(SUITES))e.push('suites');
 if(s.keyRef!==KEY_REF)e.push('key-ref');
 if(JSON.stringify(s.envelopeFields)!==JSON.stringify(ENVELOPE_FIELDS))e.push('envelope-fields');
 if(t.trueRegistered!==0||t.trueEncryptions!==0||t.trueDecryptions!==0||t.litDesks!==0||t.closed!==false||t.credentialTouched!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==67)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-encrypt');
  if(!f.valid||f.matchedSteps!==13||f.rowCount!==13||f.payloadSum!==410||f.partialEncrypt!==false||f.encrypted!==false||f.decrypted!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  for(const n of ['unregistered-enveloped','completed-enveloped','frontier-completed','aes-suite','key-version-2','recipient-s6','recipient-self','summary-valid','fields-subset'])
   if(!g(n).valid)e.push('valid-'+n);
  if(g('unregistered-enveloped').payloadSum!==410||g('completed-enveloped').matchedSteps!==13)e.push('state-sets');
  if(!g('partial-encrypt').valid||g('partial-encrypt').partialEncrypt!==true||g('partial-encrypt').matchedSteps!==3)e.push('partial');
  if(g('summary-valid').rowCount!==0)e.push('summary-rows');
  if(g('duplicate-idempotent').duplicateEncryptions!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').rowCount!==0||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['encrypt-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','recipient-commander-blocked','recipient-james-blocked','recipient-public-blocked','recipient-unknown-blocked','suite-none-blocked','suite-weak-blocked','suite-missing','key-ref-not-name','key-value-blocked','private-key-blocked','key-version-old','key-version-future','key-version-mismatch','records-missing','records-empty','envelope-missing','envelope-tampered','envelope-state-drift','envelope-replay','nonce-missing','nonce-reuse','recipient-mismatch','suite-mismatch','letter-ref-duplicate','plaintext-blocked','ciphertext-blocked','dedupe-field-blocked','evidence-field-blocked','summary-with-records','purpose-missing','type-invalid','james-detail-blocked','field-not-whitelisted','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-encrypt-blocked','true-decrypt-blocked','register-now-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-encrypted','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--encrypt','--decrypt','--verify-signature','--sign','--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--send','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--execute','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationEncryption();const errs=validateRegistrationEncryption(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-encryption-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
