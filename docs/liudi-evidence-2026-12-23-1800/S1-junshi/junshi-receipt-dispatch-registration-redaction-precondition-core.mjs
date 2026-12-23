// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记解密规格(decryptionSpecs真导入)+登记查询闸(registrationQueryGate真调用两页派生逐单状态)+脱敏请求(脱敏席/批准席/受众/级别/用途/saltRef名/k/单集/redactRef) ③输出 13单登记脱敏规格(12字段)+脱敏闸判定(受众级别对版full只指挥官masked只其余五席James只summary/假名按saltRef名+用途+受众派生跨用途跨受众不可串联/saltRef只记名混盐值映射表整拒/脱敏行白名单3字段/状态+载荷分桶小组合k抑制/James汇总小格抑制/重复分享差分与跨受众串联挡/匿名可逆反查宣称挡) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真脱敏不外发不登记不删原件不碰凭证值不持有盐值不产映射表,军师API不外卖,终裁James,脱敏齐≠已脱敏≠已匿名≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:登记查询只判逐查返回与结果白名单7字段、导出只判整批出包、加密解密只判信封面——13单登记脱敏面无一处实算:谁看全量/脱敏明细/汇总、脱敏行留哪些字段不被准标识符(单号/节点/序号/指纹/载荷精确值)反推、假名同用途稳定跨用途跨受众不可串联、saltRef只记名混盐值映射表整拒、状态+载荷分桶小组合与James汇总小格抑制、匿名/可逆/反查宣称挡、重复分享差分挡。同名件施工前文件0、开关账「军师回执派单登记脱敏」命中0(ERP/备份同名件判各自13/14单非军师13单,不混)。本包真调用上游registrationQueryGate两页聚合派生逐单状态+解密指纹基底,不复制查询/登记判定、不改上游本体、不持有盐值不产映射表。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS} from './junshi-receipt-dispatch-registration-precondition-core.mjs';
import {RESULT_FIELDS,QUERY_STATES,querySpecs,registrationQueryGate} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
import {decryptionSpecs,STEP_CAP,RATE_CAP} from './junshi-receipt-dispatch-registration-decryption-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','keyValue','privateKey','saltValue','salt','mappingTable','pseudonymMap'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,RESULT_FIELDS,QUERY_STATES,RETENTION_DAYS,STEP_CAP,RATE_CAP};
export const SALT_REF='saltref:liudi-s1-reg-redact-v1';
export const MASKED_FIELDS=['pseudonym','state','payloadBucket'];
export const PEER_SEATS=['liudi-s2','liudi-s3','liudi-s4','liudi-s5','liudi-s6'];
export const K_DEFAULT=3,K_MIN=2,K_MAX=5;
export const REDACTION_GATES=['脱敏席只认登记席liudi-s1,他人代脱敏挡','批准席只认指挥官approve非附条件独立信,自批挡,James批准挡','受众只认指挥官/其余五席liudi-s2..s6/James,公开未知本席自分享挡','级别对版:full只指挥官,masked只其余五席,summary只James与指挥官,James明细挡','假名按saltRef名+用途+受众+单派生,同用途同受众稳定,跨用途跨受众不可串联','saltRef只记名saltref:liudi-s1-reg-redact-v1,混盐值/映射表字段整拒,不持有盐值不产映射表','脱敏行白名单3字段(假名+状态+载荷分桶),单号/节点/序号/指纹/载荷精确值/防重码/letterRef/证据混入整拒','状态+载荷分桶组合小于k整组抑制,k2-5默认3提案','James汇总小格1至k-1只露<k不露精确数,指挥官汇总精确','缺单标partialRedact,单次上限13单/限速10次提案,汇总不带单集','重复分享差分挡(同受众同用途异单集重叠),跨受众同salt同用途串联挡','夜里离线挂队不脱敏,重复幂等redactRef异参复用挡,脱敏只读不改状态不产生ack不宣称已脱敏已匿名可逆,不外发不覆盖不删原件'];
export const bucketOf=payload=>payload===0?'low':'high';
export function pseudonymFor({saltRef=SALT_REF,purpose,audience,stepId}){return 'ps-'+sha('junshi-reg-redact:'+saltRef+':'+purpose+':'+audience+':'+stepId);}
export function redactionSpecs(){return decryptionSpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,payloadBucket:bucketOf(s.payload),ruler:s.ruler,registrar:s.registrar,decryptionFingerprint:s.fingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-redaction:'+s.stepId+':'+s.fingerprint)}));}
function deriveStates(registrations,completed){
 const pages=[1,2].map(page=>registrationQueryGate({query:{seat:REGISTRAR,purpose:'reg-redaction',queryRef:'SIM-REDACT-'+page,type:'detail',page,pageSize:10},registrations,completed}));
 const invalid=pages.flatMap(p=>p.invalid);
 return {states:Object.fromEntries(pages.flatMap(p=>p.rows).map(r=>[r.stepId,r.state])),invalid};}
export function registrationRedactionGate(input={}){
 const invalid=[];const sp=redactionSpecs();const byStep=Object.fromEntries(sp.map(s=>[s.stepId,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.redact||{};
 if(!u.redactSeat||!u.approver||!u.audience||!u.level||!u.purpose||!u.redactRef||!u.saltRef)invalid.push('redact-field-missing');
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 if(u.redactSeat&&u.redactSeat!==REGISTRAR)invalid.push('redact-seat-blocked:'+u.redactSeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===u.redactSeat||u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
 if(u.approvalDecision&&u.approvalDecision!=='approve')invalid.push('approval-not-approve:'+u.approvalDecision);
 if(u.approvalConditional)invalid.push('approval-conditional');
 const isCmd=u.audience===RULER,isJames=u.audience==='james',isPeer=PEER_SEATS.includes(u.audience);
 if(u.audience&&!isCmd&&!isJames&&!isPeer)invalid.push(u.audience===REGISTRAR?'self-share-blocked':'audience-blocked:'+u.audience);
 if(u.level&&!['full','masked','summary'].includes(u.level))invalid.push('level-invalid:'+u.level);
 if(u.level==='full'&&u.audience&&!isCmd)invalid.push('full-audience-blocked:'+u.audience);
 if(u.level==='masked'&&u.audience&&!isPeer)invalid.push('masked-audience-blocked:'+u.audience);
 if(u.level==='summary'&&u.audience&&!isJames&&!isCmd)invalid.push('summary-audience-blocked:'+u.audience);
 if(isJames&&u.level&&u.level!=='summary')invalid.push('james-detail-blocked');
 if(u.saltRef&&u.saltRef!==SALT_REF)invalid.push('salt-ref-not-name:'+u.saltRef);
 const k=u.k??K_DEFAULT;
 if(!Number.isInteger(k)||k<K_MIN||k>K_MAX)invalid.push('k-blocked:'+u.k);
 if(u.fields){const wl=u.level==='masked'?MASKED_FIELDS:RESULT_FIELDS;
  for(const f of u.fields)if(!wl.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!u.fields.length)invalid.push('fields-empty');}
 if((u.redactCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.redactCount);
 if(u.ack)invalid.push('redact-produces-ack');
 if(u.trueRedact)invalid.push('true-redact-blocked');
 if(u.anonymousClaim)invalid.push('anonymous-claim-blocked');
 if(u.reversible)invalid.push('reversible-blocked');
 if(u.reverseLookup)invalid.push('reverse-lookup-blocked');
 if(u.externalDestination)invalid.push('external-destination-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 if(u.exactSmallCell)invalid.push('exact-small-cell-blocked');
 const queued=!!(u.night||u.offline);
 let steps=[];
 if(u.level==='summary'){if(u.steps?.length)invalid.push('summary-with-steps');}
 else if(u.level){if(!Array.isArray(u.steps))invalid.push('steps-missing');
  else{if(!u.steps.length)invalid.push('steps-empty');
   if(u.steps.length>STEP_CAP)invalid.push('steps-over-cap:'+u.steps.length);
   steps=u.steps;
   const seenS=new Set();
   for(const st of steps){if(!byStep[st])invalid.push('step-unknown:'+st);
    if(seenS.has(st))invalid.push('step-duplicate:'+st);seenS.add(st);}}}
 for(const p of input.priorShares||[]){
  if(p.audience===u.audience&&p.purpose===u.purpose&&p.saltRef===(u.saltRef||SALT_REF)){
   const a=new Set(p.steps||[]),b=new Set(steps);
   const same=a.size===b.size&&[...a].every(x=>b.has(x));
   const overlap=[...a].some(x=>b.has(x));
   if(!same&&overlap)invalid.push('repeat-share-differencing');}
  if(p.audience!==u.audience&&p.purpose===u.purpose&&p.saltRef===(u.saltRef||SALT_REF)&&PEER_SEATS.includes(p.audience)&&isPeer)
   invalid.push('cross-audience-linkage-blocked');}
 const {states,invalid:upInvalid}=deriveStates(input.registrations||[],input.completed||[]);
 for(const e of upInvalid)invalid.push(e.startsWith('upstream:')?e:'query:'+e);
 const sel=(u.level==='summary'?sp:sp.filter(s=>steps.includes(s.stepId)));
 const groups={};
 for(const s of sel){const g=states[s.stepId]+'+'+s.payloadBucket;groups[g]=(groups[g]||0)+1;}
 let rows=[],exposed=0,suppressed=0;
 if(u.level==='full')rows=sel.map(s=>({slipId:s.slipId,stepId:s.stepId,layer:s.layer,seq:s.seq,payload:s.payload,state:states[s.stepId],fingerprint:s.fingerprint}));
 if(u.level==='masked'){for(const s of sel){const g=states[s.stepId]+'+'+s.payloadBucket;
   if(groups[g]<k)suppressed++;
   else{exposed++;rows.push({pseudonym:pseudonymFor({saltRef:u.saltRef,purpose:u.purpose,audience:u.audience,stepId:s.stepId}),state:states[s.stepId],payloadBucket:s.payloadBucket});}}}
 let summary=null,suppressedCells=0;
 if(u.level==='summary'){summary={};const counts={};
  for(const s of sp)counts[states[s.stepId]]=(counts[states[s.stepId]]||0)+1;
  for(const st of QUERY_STATES){const c=counts[st]||0;
   if(isJames&&c>0&&c<k){summary[st]='<'+k;suppressedCells++;}
   else summary[st]=c;}}
 let duplicateRedactions=0;const seenU=input.seenRedactions||{};
 const sig=JSON.stringify([u.audience,u.level,u.purpose,u.saltRef,k,[...steps].sort().join(',')]);
 if(u.redactRef&&seenU[u.redactRef]){if(seenU[u.redactRef]===sig)duplicateRedactions=1;else invalid.push('redact-ref-reuse:'+u.redactRef);}
 const valid=invalid.length===0;
 return {valid,invalid:[...new Set(invalid)],audience:u.audience||null,level:u.level||null,k,
  summary:valid&&!queued?summary:null,suppressedCells:valid?suppressedCells:0,
  rows:valid&&!queued?rows:[],rowCount:valid&&!queued?rows.length:0,
  exposed:valid?exposed:0,suppressed:valid?suppressed:0,
  matchedSteps:valid?(u.level==='summary'?13:steps.length):0,
  partialRedact:valid&&u.level!=='summary'&&steps.length<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateRedactions,redacted:false,anonymous:false,registered:false,originalRetained:true,
  ackProduced:false,stateMutated:false,dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,credentialTouched:false,executable:false};}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
const FULLREGS=regs(ALL);const BASE={registrations:FULLREGS,completed:[]};
const U=(extra={})=>({redact:{redactSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-REDACT1',
 audience:'liudi-s2',level:'masked',purpose:'reg-redaction',redactRef:'redact1',saltRef:SALT_REF,k:3,
 steps:[...ALLSTEPS],...extra}});
const SIG=JSON.stringify(['liudi-s2','masked','reg-redaction',SALT_REF,3,[...ALLSTEPS].sort().join(',')]);
export function scenarios(){
 const S=(name,input)=>{const r=registrationRedactionGate(input);
  return {name,valid:r.valid,invalid:r.invalid,rowCount:r.rowCount,exposed:r.exposed,suppressed:r.suppressed,
   matchedSteps:r.matchedSteps,partialRedact:r.partialRedact,summary:r.summary,suppressedCells:r.suppressedCells,
   queued:r.queued,duplicateRedactions:r.duplicateRedactions,originalRetained:r.originalRetained,
   redacted:r.redacted,anonymous:r.anonymous,registered:r.registered,closed:r.closed,nextBatchUnlocked:r.nextBatchUnlocked};};
 return [S('full-registered-masked',{...U(),...BASE}),
  S('unregistered-masked',{...U(),registrations:[],completed:[]}),
  S('completed-masked',{...U(),registrations:FULLREGS,completed:ALLSTEPS}),
  S('frontier-masked',{...U(),registrations:FULLREGS,completed:['dispatch']}),
  S('commander-full',{...U({audience:RULER,level:'full'}),...BASE}),
  S('commander-summary',{...U({audience:RULER,level:'summary',steps:undefined}),...BASE}),
  S('james-summary',{...U({audience:'james',level:'summary',steps:undefined}),...BASE}),
  S('peer-s6-masked',{...U({audience:'liudi-s6'}),...BASE}),
  S('k2-masked',{...U({k:2}),...BASE}),
  S('k5-masked',{...U({k:5}),...BASE}),
  S('partial-masked',{...U({steps:ALLSTEPS.slice(0,3)}),...BASE}),
  S('partial-high-masked',{...U({steps:['delivery','arrival','confirmation']}),...BASE}),
  S('fields-subset',{...U({fields:['pseudonym','state']}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenRedactions:{redact1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('redact-seat-blocked',{...U({redactSeat:'liudi-s2'}),...BASE}),
  S('self-approve-blocked',{...U({approver:REGISTRAR}),...BASE}),
  S('approver-james-blocked',{...U({approver:'james'}),...BASE}),
  S('approver-public-blocked',{...U({approver:'public'}),...BASE}),
  S('approval-conditional',{...U({approvalConditional:true}),...BASE}),
  S('approval-reject',{...U({approvalDecision:'reject'}),...BASE}),
  S('audience-public-blocked',{...U({audience:'public'}),...BASE}),
  S('audience-unknown-blocked',{...U({audience:'nobody'}),...BASE}),
  S('self-share-blocked',{...U({audience:REGISTRAR}),...BASE}),
  S('full-to-peer-blocked',{...U({level:'full'}),...BASE}),
  S('full-to-james-blocked',{...U({audience:'james',level:'full'}),...BASE}),
  S('masked-to-james-blocked',{...U({audience:'james',level:'masked'}),...BASE}),
  S('masked-to-commander-blocked',{...U({audience:RULER,level:'masked'}),...BASE}),
  S('summary-to-peer-blocked',{...U({level:'summary',steps:undefined}),...BASE}),
  S('level-invalid',{...U({level:'raw'}),...BASE}),
  S('purpose-missing',{...U({purpose:undefined}),...BASE}),
  S('redact-ref-missing',{...U({redactRef:undefined}),...BASE}),
  S('salt-ref-missing',{...U({saltRef:undefined}),...BASE}),
  S('salt-ref-not-name',{...U({saltRef:'raw-salt'}),...BASE}),
  S('salt-value-blocked',{...U({saltValue:'x'}),...BASE}),
  S('mapping-table-blocked',{...U({mappingTable:{}}),...BASE}),
  S('k-too-small',{...U({k:1}),...BASE}),
  S('k-too-large',{...U({k:6}),...BASE}),
  S('k-non-integer',{...U({k:2.5}),...BASE}),
  S('field-slip-blocked',{...U({fields:['slipId']}),...BASE}),
  S('field-step-blocked',{...U({fields:['stepId']}),...BASE}),
  S('field-seq-blocked',{...U({fields:['seq']}),...BASE}),
  S('field-fingerprint-blocked',{...U({fields:['fingerprint']}),...BASE}),
  S('field-payload-blocked',{...U({fields:['payload']}),...BASE}),
  S('field-dedupe-blocked',{...U({fields:['dedupeCode']}),...BASE}),
  S('field-evidence-blocked',{...U({fields:['evidence']}),...BASE}),
  S('fields-empty',{...U({fields:[]}),...BASE}),
  S('steps-missing',{...U({steps:undefined}),...BASE}),
  S('steps-empty',{...U({steps:[]}),...BASE}),
  S('steps-over-cap',{...U({steps:[...ALLSTEPS,'dispatch']}),...BASE}),
  S('step-unknown',{...U({steps:['nope']}),...BASE}),
  S('step-duplicate',{...U({steps:['delivery','delivery','arrival']}),...BASE}),
  S('summary-with-steps',{...U({audience:'james',level:'summary'}),...BASE}),
  S('exact-small-cell-blocked',{...U({audience:'james',level:'summary',steps:undefined,exactSmallCell:true}),...BASE}),
  S('repeat-share-differencing',{...U(),...BASE,priorShares:[{audience:'liudi-s2',purpose:'reg-redaction',saltRef:SALT_REF,steps:ALLSTEPS.slice(0,10)}]}),
  S('cross-audience-linkage',{...U(),...BASE,priorShares:[{audience:'liudi-s3',purpose:'reg-redaction',saltRef:SALT_REF,steps:ALLSTEPS}]}),
  S('rate-over',{...U({redactCount:11}),...BASE}),
  S('ref-reuse',{...U({k:2}),...BASE,seenRedactions:{redact1:SIG}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch',slipFingerprint:'bad',registrar:REGISTRAR,letterRef:'SIM-X',purpose:'receipt-chain'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-redact-blocked',{...U({trueRedact:true}),...BASE}),
  S('anonymous-claim-blocked',{...U({anonymousClaim:true}),...BASE}),
  S('reversible-blocked',{...U({reversible:true}),...BASE}),
  S('reverse-lookup-blocked',{...U({reverseLookup:true}),...BASE}),
  S('external-destination-blocked',{...U({externalDestination:'https://example.invalid'}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-redacted',{...U(),...BASE,claim:'redacted'}),
  S('claim-anonymous',{...U(),...BASE,claim:'anonymous'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationRedaction(){
 const specs=redactionSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-redaction-precondition-awaiting-validation',
  redactionGates:REDACTION_GATES,saltRef:SALT_REF,maskedFields:MASKED_FIELDS,peerSeats:PEER_SEATS,
  kDefault:K_DEFAULT,kMin:K_MIN,kMax:K_MAX,resultFields:RESULT_FIELDS,queryStates:QUERY_STATES,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   lowBucketSlips:specs.filter(s=>s.payloadBucket==='low').length,highBucketSlips:specs.filter(s=>s.payloadBucket==='high').length,
   specFields:12,retentionDays:RETENTION_DAYS,stepCap:STEP_CAP,rateCap:RATE_CAP,
   trueRegistered:0,trueRedactions:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,credentialTouched:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationRedaction(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.lowBucketSlips!==3||t.highBucketSlips!==10||t.bodyBytes!==7522363)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.decryptionFingerprint)).size!==13)e.push('decryption-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.decryptionFingerprint))e.push('redaction-eq-decryption');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.redactionGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(s.saltRef!==SALT_REF)e.push('salt-ref');
 if(JSON.stringify(s.maskedFields)!==JSON.stringify(MASKED_FIELDS))e.push('masked-fields');
 if(JSON.stringify(s.peerSeats)!==JSON.stringify(PEER_SEATS))e.push('peer-seats');
 if(s.kDefault!==3||s.kMin!==2||s.kMax!==5)e.push('k-range');
 if(t.trueRegistered!==0||t.trueRedactions!==0||t.litDesks!==0||t.closed!==false||t.credentialTouched!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==74)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-registered-masked');
  if(!f.valid||f.matchedSteps!==13||f.exposed!==10||f.suppressed!==3||f.rowCount!==10||f.partialRedact!==false||f.redacted!==false||f.anonymous!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  if(!g('unregistered-masked').valid||g('unregistered-masked').exposed!==13||g('unregistered-masked').suppressed!==0)e.push('unregistered');
  if(!g('completed-masked').valid||g('completed-masked').exposed!==13||g('completed-masked').suppressed!==0)e.push('completed');
  if(!g('frontier-masked').valid||g('frontier-masked').exposed!==9||g('frontier-masked').suppressed!==4)e.push('frontier');
  if(!g('commander-full').valid||g('commander-full').rowCount!==13)e.push('commander-full');
  if(!g('commander-summary').valid||g('commander-summary').summary?.ready!==1||g('commander-summary').summary?.['registered-waiting-deps']!==12)e.push('commander-summary');
  if(!g('james-summary').valid||g('james-summary').summary?.ready!=='<3'||g('james-summary').summary?.['registered-waiting-deps']!==12||g('james-summary').suppressedCells!==1)e.push('james-summary');
  if(!g('peer-s6-masked').valid||g('peer-s6-masked').exposed!==10)e.push('peer-s6');
  if(!g('k2-masked').valid||g('k2-masked').exposed!==12||g('k2-masked').suppressed!==1)e.push('k2');
  if(!g('k5-masked').valid||g('k5-masked').exposed!==10||g('k5-masked').suppressed!==3)e.push('k5');
  if(!g('partial-masked').valid||g('partial-masked').partialRedact!==true||g('partial-masked').exposed!==0||g('partial-masked').suppressed!==3)e.push('partial');
  if(!g('partial-high-masked').valid||g('partial-high-masked').exposed!==3||g('partial-high-masked').suppressed!==0)e.push('partial-high');
  if(!g('fields-subset').valid)e.push('fields-subset');
  if(g('duplicate-idempotent').duplicateRedactions!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').rowCount!==0||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['redact-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','audience-public-blocked','audience-unknown-blocked','self-share-blocked','full-to-peer-blocked','full-to-james-blocked','masked-to-james-blocked','masked-to-commander-blocked','summary-to-peer-blocked','level-invalid','purpose-missing','redact-ref-missing','salt-ref-missing','salt-ref-not-name','salt-value-blocked','mapping-table-blocked','k-too-small','k-too-large','k-non-integer','field-slip-blocked','field-step-blocked','field-seq-blocked','field-fingerprint-blocked','field-payload-blocked','field-dedupe-blocked','field-evidence-blocked','fields-empty','steps-missing','steps-empty','steps-over-cap','step-unknown','step-duplicate','summary-with-steps','exact-small-cell-blocked','repeat-share-differencing','cross-audience-linkage','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-redact-blocked','anonymous-claim-blocked','reversible-blocked','reverse-lookup-blocked','external-destination-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-redacted','claim-anonymous','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--redact','--decrypt','--encrypt','--verify-signature','--sign','--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--send','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--execute','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationRedaction();const errs=validateRegistrationRedaction(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-redaction-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
