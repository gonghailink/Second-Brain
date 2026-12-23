// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记查询规格(querySpecs真导入)+查询闸(registrationQueryGate真调用两页聚合派生逐单状态)+候选登记记录集(逐单stepId/slipId/payload/state/fingerprint/letterRef)+校验请求(校验席/批准席/类型/validateRef) ③输出 13单登记校验规格(11字段)+校验闸判定(校验/批准席分级/必填逐单具名/单号载荷指纹对版/状态与派生对版/letterRef不重/整批一错全拒/载荷白名单) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真校验落库不登记不删原件,军师API不外卖,终裁James,校验齐≠已校验落库≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:派单登记只判13单规格ready1、查询只判逐查返回、对比只判双时点差异、导入只判入包对版、审计只判13事件覆盖——13单登记候选记录逐字段校验面无一处实算:谁能校验谁批准(James只汇总)、必填缺失逐单具名、单号/载荷/指纹与规格对版、呈递状态与查询闸派生状态对版(陈旧冒充ready/completed怎样挡)、letterRef必填不重且不复用批准信、多余字段混入(防重码/证据/价格)、整批一错全拒还是逐单放行、缺单部分校验怎样标、载荷白名单、限速、重复幂等validateRef异参复用、夜里离线挂队、校验改不改状态产生不产生ack能不能宣称已校验已登记已销账。同名件施工前文件0、开关账「军师回执派单登记校验」命中0(ERP同名校验件判ERP13单非军师13单,不混)。本包真调用上游querySpecs/registrationQueryGate,不复制查询/登记判定、不改上游本体。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS} from './junshi-receipt-dispatch-registration-precondition-core.mjs';
import {RESULT_FIELDS,QUERY_STATES,querySpecs,registrationQueryGate} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,RESULT_FIELDS,QUERY_STATES,RETENTION_DAYS};
export const REQUIRED_FIELDS=['stepId','slipId','payload','state','fingerprint','letterRef'];
export const RECORD_FIELDS=['stepId','slipId','layer','seq','payload','state','fingerprint','letterRef'];
export const STEP_CAP=13,RATE_CAP=10;
export const VALIDATION_GATES=['校验席只认登记席liudi-s1,他人代验挡','批准席只认指挥官approve非附条件独立信,自批挡,James只汇总计数明细与批准挡,批准信不复用候选letterRef','用途+validateRef+批准信必填,类型detail/summary','候选记录必填6字段stepId/slipId/payload/state/fingerprint/letterRef,缺失逐单具名','单号/载荷/登记指纹逐单与规格对版,漂移逐单具名','呈递状态须与查询闸真调用两页聚合派生状态对版,陈旧冒充ready/completed挡','letterRef逐单必填且全批不重','记录白名单8字段不带防重码/证据/价格,多余字段混入挡','整批一错全拒不逐单放行,合集13单为全量校验缺单标partialValidate','单次上限13单/限速10次提案,未知单重复单挡','载荷白名单7字段,校验只读不落库不登记不改状态不产生ack不宣称已校验已登记已销账','夜里离线挂队不验,重复幂等validateRef异参复用挡'];
export function validationSpecs(){return querySpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,ruler:s.ruler,registrar:s.registrar,queryFingerprint:s.fingerprint,slipFingerprint:s.slipFingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-validation:'+s.stepId+':'+s.fingerprint)}));}
export function registrationValidationGate(input={}){
 const invalid=[];const sp=validationSpecs();const byStep=Object.fromEntries(sp.map(s=>[s.stepId,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.validate||{};
 if(!u.validateSeat||!u.approver||!u.purpose||!u.validateRef||!u.approvalRef)invalid.push('validate-field-missing');
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 if(u.validateSeat&&u.validateSeat!==REGISTRAR)invalid.push('validate-seat-blocked:'+u.validateSeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
 if(u.approvalDecision&&u.approvalDecision!=='approve')invalid.push('approval-not-approve:'+u.approvalDecision);
 if(u.approvalConditional)invalid.push('approval-conditional');
 if(u.type&&!['detail','summary'].includes(u.type))invalid.push('type-invalid:'+u.type);
 if(u.detailForJames)invalid.push('james-detail-blocked');
 if(u.fields){for(const f of u.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!u.fields.length)invalid.push('fields-empty');}
 if((u.validateCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.validateCount);
 if(u.ack)invalid.push('validate-produces-ack');
 if(u.trueValidate)invalid.push('true-validate-blocked');
 if(u.registerNow)invalid.push('register-now-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 // 上游查询闸真调用两页聚合派生逐单状态,不自算
 const pages=[1,2].map(page=>registrationQueryGate({query:{seat:REGISTRAR,purpose:'reg-validation-derive',
  queryRef:'SIM-VALIDATE-'+page,type:'detail',page,pageSize:10},
  registrations:input.registrations||[],completed:input.completed||[]}));
 for(const p of pages)for(const e of p.invalid)invalid.push(e.startsWith('upstream:')?e:'query:'+e);
 const derived=Object.fromEntries(pages.flatMap(p=>p.rows).map(r=>[r.stepId,r.state]));
 const queued=!!(u.night||u.offline);
 const seen=new Set(),letterRefs=new Set();let records=[];
 if(u.type==='detail'){
  if(!Array.isArray(u.records))invalid.push('records-missing');
  else{if(!u.records.length)invalid.push('records-empty');
   if(u.records.length>STEP_CAP)invalid.push('records-over-cap:'+u.records.length);
   records=u.records;
   for(const r of records){
    const tag=r.stepId||'(no-step)';
    for(const f of REQUIRED_FIELDS)if(r[f]===undefined||r[f]===null||r[f]==='')invalid.push('required-missing:'+tag+':'+f);
    for(const k of Object.keys(r))if(!RECORD_FIELDS.includes(k))invalid.push('record-field-not-whitelisted:'+tag+':'+k);
    for(const k of CRED)if(k in r)invalid.push('credential-key:'+tag+':'+k);
    if(r.stepId&&!byStep[r.stepId]){invalid.push('step-unknown:'+r.stepId);continue;}
    if(r.stepId){if(seen.has(r.stepId))invalid.push('step-duplicate:'+r.stepId);else seen.add(r.stepId);}
    const s=r.stepId?byStep[r.stepId]:null;
    if(s){
     if(r.slipId!==undefined&&r.slipId!==s.slipId)invalid.push('slip-id-mismatch:'+r.stepId);
     if(r.payload!==undefined&&r.payload!==s.payload)invalid.push('payload-mismatch:'+r.stepId);
     if(r.fingerprint!==undefined&&r.fingerprint!==s.slipFingerprint)invalid.push('fingerprint-mismatch:'+r.stepId);
     if(r.layer!==undefined&&r.layer!==s.layer)invalid.push('layer-mismatch:'+r.stepId);
     if(r.seq!==undefined&&r.seq!==s.seq)invalid.push('seq-mismatch:'+r.stepId);
     if(r.state!==undefined&&!QUERY_STATES.includes(r.state))invalid.push('state-invalid:'+r.stepId+':'+r.state);
     else if(r.state!==undefined&&derived[r.stepId]&&r.state!==derived[r.stepId])invalid.push('state-stale:'+r.stepId+':'+r.state+'!='+derived[r.stepId]);}
    if(r.letterRef){if(letterRefs.has(r.letterRef))invalid.push('letter-ref-duplicate:'+r.letterRef);else letterRefs.add(r.letterRef);
     if(u.approvalRef&&r.letterRef===u.approvalRef)invalid.push('approval-ref-reuse-record:'+r.letterRef);}}}}
 else if(u.type==='summary'&&u.records?.length)invalid.push('summary-with-records');
 const rows=(u.type==='detail'?sp.filter(s=>seen.has(s.stepId)):[]).map(s=>({slipId:s.slipId,stepId:s.stepId,layer:s.layer,seq:s.seq,
  payload:s.payload,state:derived[s.stepId]||'unregistered',fingerprint:s.fingerprint}));
 const payloadSum=rows.reduce((a,r)=>a+r.payload,0);
 let duplicateValidations=0;const seenU=input.seenValidations||{};
 const sig=JSON.stringify([u.validateSeat,u.approver,[...seen].sort().join(','),[...letterRefs].sort().join(',')]);
 if(u.validateRef&&seenU[u.validateRef]){if(seenU[u.validateRef]===sig)duplicateValidations=1;else invalid.push('validate-ref-reuse:'+u.validateRef);}
 const valid=invalid.length===0;
 return {valid,invalid:[...new Set(invalid)],validateSeat:u.validateSeat||null,
  summary:valid&&u.type==='summary'?{slips:13,payloadReceipts:410,expectedReceipts:41}:null,
  rows:valid&&!queued?rows:[],rowCount:valid&&!queued?rows.length:0,
  matchedSteps:valid?seen.size:0,payloadSum:valid?payloadSum:0,
  partialValidate:valid&&u.type==='detail'&&seen.size<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateValidations,validated:false,registered:false,originalRetained:true,
  ackProduced:false,stateMutated:false,dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,executable:false};}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
function deriveStates(registrations,completed){
 const pages=[1,2].map(page=>registrationQueryGate({query:{seat:REGISTRAR,purpose:'reg-validation-scenario',
  queryRef:'SIM-VSC-'+page,type:'detail',page,pageSize:10},registrations,completed}));
 return Object.fromEntries(pages.flatMap(p=>p.rows).map(r=>[r.stepId,r.state]));}
function recordsFor(list,registrations,completed){
 const st=deriveStates(registrations,completed);
 return list.map(s=>({stepId:s.stepId,slipId:s.slipId,payload:s.payload,state:st[s.stepId],
  fingerprint:s.slipFingerprint,letterRef:'SIM-REC-'+s.slipId}));}
const FULLREGS=regs(ALL);
const FULLRECS=recordsFor(ALL,FULLREGS,[]);
const BASE={registrations:FULLREGS,completed:[]};
const U=(extra={})=>({validate:{validateSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-VL1',
 purpose:'reg-validation',validateRef:'vl1',type:'detail',records:FULLRECS.map(r=>({...r})),...extra}});
const SIG=JSON.stringify([REGISTRAR,RULER,[...ALLSTEPS].sort().join(','),FULLRECS.map(r=>r.letterRef).sort().join(',')]);
const mut=(i,fn)=>{const recs=FULLRECS.map(r=>({...r}));fn(recs[i],recs);return recs;};
export function scenarios(){
 const S=(name,input)=>{const r=registrationValidationGate(input);
  return {name,valid:r.valid,invalid:r.invalid,rowCount:r.rowCount,matchedSteps:r.matchedSteps,
   payloadSum:r.payloadSum,partialValidate:r.partialValidate,queued:r.queued,
   duplicateValidations:r.duplicateValidations,originalRetained:r.originalRetained,
   validated:r.validated,registered:r.registered,closed:r.closed,nextBatchUnlocked:r.nextBatchUnlocked};};
 return [S('full-validate',{...U(),...BASE}),
  S('unregistered-records',{...U({records:recordsFor(ALL,[],[])}),registrations:[],completed:[]}),
  S('completed-records',{...U({records:recordsFor(ALL,FULLREGS,ALLSTEPS)}),registrations:FULLREGS,completed:ALLSTEPS}),
  S('frontier-completed',{...U({records:recordsFor(ALL,FULLREGS,['dispatch'])}),registrations:FULLREGS,completed:['dispatch']}),
  S('partial-validate',{...U({records:FULLRECS.slice(0,3)}),...BASE}),
  S('summary-valid',{...U({type:'summary',records:undefined}),...BASE}),
  S('fields-subset',{...U({fields:['slipId','state']}),...BASE}),
  S('optional-layer-seq',{...U({records:FULLRECS.map((r,i)=>({...r,layer:ALL[i].layer,seq:ALL[i].seq}))}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenValidations:{vl1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('validate-seat-blocked',{...U({validateSeat:'liudi-s2'}),...BASE}),
  S('self-approve-blocked',{...U({approver:REGISTRAR}),...BASE}),
  S('approver-james-blocked',{...U({approver:'james'}),...BASE}),
  S('approver-public-blocked',{...U({approver:'public'}),...BASE}),
  S('approval-conditional',{...U({approvalConditional:true}),...BASE}),
  S('approval-reject',{...U({approvalDecision:'reject'}),...BASE}),
  S('records-missing',{...U({records:undefined}),...BASE}),
  S('records-empty',{...U({records:[]}),...BASE}),
  S('required-step-missing',{...U({records:mut(0,r=>delete r.stepId)}),...BASE}),
  S('required-slip-missing',{...U({records:mut(0,r=>delete r.slipId)}),...BASE}),
  S('required-payload-missing',{...U({records:mut(0,r=>delete r.payload)}),...BASE}),
  S('required-state-missing',{...U({records:mut(0,r=>delete r.state)}),...BASE}),
  S('required-fingerprint-missing',{...U({records:mut(0,r=>delete r.fingerprint)}),...BASE}),
  S('required-letter-missing',{...U({records:mut(0,r=>delete r.letterRef)}),...BASE}),
  S('slip-id-mismatch',{...U({records:mut(0,r=>r.slipId='SLIP-FAKE')}),...BASE}),
  S('payload-mismatch',{...U({records:mut(0,r=>r.payload=r.payload+1)}),...BASE}),
  S('fingerprint-mismatch',{...U({records:mut(0,r=>r.fingerprint='deadbeefdead')}),...BASE}),
  S('state-stale-completed',{...U({records:mut(1,r=>r.state='completed')}),...BASE}),
  S('state-stale-ready',{...U({records:mut(1,r=>r.state='ready')}),...BASE}),
  S('state-invalid',{...U({records:mut(0,r=>r.state='flying')}),...BASE}),
  S('letter-ref-duplicate',{...U({records:mut(1,(r,all)=>r.letterRef=all[0].letterRef)}),...BASE}),
  S('approval-ref-reuse-record',{...U({approvalRef:FULLRECS[0].letterRef}),...BASE}),
  S('dedupe-field-blocked',{...U({records:mut(0,r=>r.dedupeCode='x')}),...BASE}),
  S('evidence-field-blocked',{...U({records:mut(0,r=>r.evidence='x')}),...BASE}),
  S('price-field-blocked',{...U({records:mut(0,r=>r.price=1)}),...BASE}),
  S('step-unknown',{...U({records:mut(0,r=>r.stepId='teleport')}),...BASE}),
  S('step-duplicate',{...U({records:mut(1,(r,all)=>{r.stepId=all[0].stepId;r.slipId=all[0].slipId;r.payload=all[0].payload;r.state=all[0].state;r.fingerprint=all[0].fingerprint;})}),...BASE}),
  S('summary-with-records',{...U({type:'summary'}),...BASE}),
  S('purpose-missing',{...U({purpose:undefined}),...BASE}),
  S('type-invalid',{...U({type:'broadcast'}),...BASE}),
  S('james-detail-blocked',{...U({detailForJames:true}),...BASE}),
  S('field-not-whitelisted',{...U({fields:['slipId','dedupeCode']}),...BASE}),
  S('rate-over',{...U({validateCount:11}),...BASE}),
  S('ref-reuse',{...U({records:FULLRECS.slice(0,3)}),...BASE,seenValidations:{vl1:'other-sig'}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-validate-blocked',{...U({trueValidate:true}),...BASE}),
  S('register-now-blocked',{...U({registerNow:true}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-validated',{...U(),...BASE,claim:'validated'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationValidation(){
 const specs=validationSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-validation-precondition-awaiting-validation',
  validationGates:VALIDATION_GATES,requiredFields:REQUIRED_FIELDS,recordFields:RECORD_FIELDS,
  resultFields:RESULT_FIELDS,queryStates:QUERY_STATES,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   specFields:12,retentionDays:RETENTION_DAYS,
   stepCap:STEP_CAP,rateCap:RATE_CAP,
   trueRegistered:0,trueValidations:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationValidation(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.bodyBytes!==7522363)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.queryFingerprint)).size!==13)e.push('query-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.queryFingerprint))e.push('validation-eq-query');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.validationGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(JSON.stringify(s.requiredFields)!==JSON.stringify(REQUIRED_FIELDS))e.push('required-fields');
 if(JSON.stringify(s.recordFields)!==JSON.stringify(RECORD_FIELDS))e.push('record-fields');
 if(t.trueRegistered!==0||t.trueValidations!==0||t.litDesks!==0||t.closed!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==56)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-validate');
  if(!f.valid||f.matchedSteps!==13||f.rowCount!==13||f.payloadSum!==410||f.partialValidate!==false||f.validated!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  for(const n of ['unregistered-records','completed-records','frontier-completed','summary-valid','fields-subset','optional-layer-seq'])
   if(!g(n).valid)e.push('valid-'+n);
  if(g('unregistered-records').payloadSum!==410||g('completed-records').matchedSteps!==13)e.push('state-sets');
  if(!g('partial-validate').valid||g('partial-validate').partialValidate!==true||g('partial-validate').matchedSteps!==3)e.push('partial');
  if(g('summary-valid').rowCount!==0)e.push('summary-rows');
  if(g('duplicate-idempotent').duplicateValidations!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').rowCount!==0||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['validate-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','records-missing','records-empty','required-step-missing','required-slip-missing','required-payload-missing','required-state-missing','required-fingerprint-missing','required-letter-missing','slip-id-mismatch','payload-mismatch','fingerprint-mismatch','state-stale-completed','state-stale-ready','state-invalid','letter-ref-duplicate','approval-ref-reuse-record','dedupe-field-blocked','evidence-field-blocked','price-field-blocked','step-unknown','step-duplicate','summary-with-records','purpose-missing','type-invalid','james-detail-blocked','field-not-whitelisted','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-validate-blocked','register-now-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-validated','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--send','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--execute','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationValidation();const errs=validateRegistrationValidation(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-validation-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
