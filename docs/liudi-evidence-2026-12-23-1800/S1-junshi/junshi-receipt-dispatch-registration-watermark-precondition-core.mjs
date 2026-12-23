// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记脱敏规格(redactionSpecs真导入)+登记脱敏闸(registrationRedactionGate真调用取full/masked/summary视图行)+水印请求(水印席/批准席/受众/级别/用途/saltRef名/k/单集/watermarkRef/mode/presentedMarks) ③输出 13单登记水印规格(12字段)+水印闸判定(逐行标记绑定受众+用途+级别+行身份使泄漏副本可溯源候选/汇总单标记/标记载荷白名单4字段防防重码letterRef证据盐值混入/同受众同用途重复发新标记挡/副本呈递剥离伪造混他受众标记逐名检出/标记对版不宣称泄漏源已证实或防泄漏/去水印伪造水印挡) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真加水印不外发不登记不删原件不碰凭证值不持有盐值不产映射表,军师API不外卖,终裁James,水印齐≠已加水印≠防泄漏≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:登记查询只判逐查返回、导出只判整批出包、脱敏只判谁看哪级与假名不可串联、加密解密只判信封面——13单登记水印面无一处实算:逐行标记绑定/汇总标记落点/重复发挡/剥离伪造混受众检出。同名件施工前文件0、开关账「军师回执派单登记水印」命中0(备份同名件判备份14单非军师13单,不混)。本包真调用上游registrationRedactionGate取视图行,不复制脱敏/查询/登记判定、不改上游本体、不持有盐值。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS} from './junshi-receipt-dispatch-registration-precondition-core.mjs';
import {querySpecs} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
import {redactionSpecs,registrationRedactionGate,SALT_REF,MASKED_FIELDS,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX} from './junshi-receipt-dispatch-registration-redaction-precondition-core.mjs';
import {STEP_CAP,RATE_CAP} from './junshi-receipt-dispatch-registration-decryption-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','keyValue','privateKey','saltValue','salt','mappingTable','pseudonymMap','markKey'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,SALT_REF,MASKED_FIELDS,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,RETENTION_DAYS,STEP_CAP,RATE_CAP};
export const MODES=['embed','verify'];
export const MARK_FIELDS=['mark','recipient','purpose','level'];
export const AUDIENCES=[RULER,'james',...PEER_SEATS];
export const WATERMARK_GATES=['水印席只认登记席liudi-s1,批准只认指挥官approve非附条件独立信,自批挡,James批准挡','受众只认指挥官/其余五席liudi-s2..s6/James,公开未知本席自发挡','级别承脱敏闸:full只指挥官,masked只其余五席,summary只James与指挥官,James明细挡','用途+watermarkRef+saltRef名必填只记名saltref:liudi-s1-reg-redact-v1,混盐值/标记钥/映射表整拒,不持有盐值','逐行标记按saltRef名+用途+受众+级别+行身份(masked假名/full单号)派生,换受众换用途换salt标记全异','同受众同用途同salt重复发新标记挡,防差分去标记','标记载荷白名单4字段mark/recipient/purpose/level,防重码/letterRef/证据/盐值混入整拒','汇总无行只出单个汇总标记绑定汇总格且随受众异,汇总不带单集','验标记逐名检出剥离/伪造/混他受众,只给溯源候选attributionProven恒false','缺单标partialWatermark,单次上限13单/限速10次提案,k2-5默认3承脱敏抑制','不宣称已加水印/防泄漏/溯源已证实,标记只是溯源候选信号剥离可检出不防泄漏,去水印伪造水印挡','夜里离线挂队不加标记,重复幂等watermarkRef异参复用挡,只读不改状态不产生ack不外发不覆盖不删原件'];
export function watermarkSpecs(){return redactionSpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,payloadBucket:s.payloadBucket,ruler:s.ruler,registrar:s.registrar,redactionFingerprint:s.fingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-watermark:'+s.stepId+':'+s.fingerprint)}));}
export const markFor=({saltRef=SALT_REF,purpose,audience,level,identity})=>'wm-'+sha('junshi-reg-watermark-mark:'+saltRef+':'+purpose+':'+audience+':'+level+':'+identity);
const identityOf=(level,row)=>level==='full'?row.slipId:row.pseudonym;
export function registrationWatermarkGate(input={}){
 const invalid=[];const sp=watermarkSpecs();
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.watermark||{};
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 const mode=u.mode||'embed';
 if(!u.watermarkSeat||!u.approver||!u.audience||!u.level||!u.purpose||!u.watermarkRef||!u.saltRef)invalid.push('watermark-field-missing');
 if(!MODES.includes(mode))invalid.push('mode-invalid:'+mode);
 if(u.watermarkSeat&&u.watermarkSeat!==REGISTRAR)invalid.push('watermark-seat-blocked:'+u.watermarkSeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===u.watermarkSeat||u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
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
 const markFields=Array.isArray(u.markFields)&&u.markFields.length?u.markFields:MARK_FIELDS;
 for(const f of markFields)if(!MARK_FIELDS.includes(f))invalid.push('mark-field-not-whitelisted:'+f);
 if(u.markFields&&!u.markFields.length)invalid.push('mark-fields-empty');
 if((u.watermarkCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.watermarkCount);
 if(u.ack)invalid.push('watermark-produces-ack');
 if(u.trueWatermark)invalid.push('true-watermark-blocked');
 if(u.leakProofClaim)invalid.push('leak-proof-claim-blocked');
 if(u.attributionProvenClaim)invalid.push('attribution-proven-claim-blocked');
 if(u.removeWatermark)invalid.push('remove-watermark-blocked');
 if(u.forgeWatermark)invalid.push('forge-watermark-blocked');
 if(u.externalDestination)invalid.push('external-destination-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 const queued=!!(u.night||u.offline);
 if(u.level==='summary'&&u.steps?.length)invalid.push('summary-with-steps');
 // 上游脱敏视图真调用
 const up=registrationRedactionGate({redact:{redactSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
  audience:u.audience,level:u.level,purpose:u.purpose,redactRef:'wm-up-'+(u.watermarkRef||'x'),saltRef:u.saltRef,k,
  steps:u.level==='summary'?undefined:u.steps},
  registrations:input.registrations||[],completed:input.completed||[]});
 if(!up.valid)for(const e of up.invalid)invalid.push('upstream:'+e);
 const viewRows=up.valid?up.rows:[];
 const markedRows=viewRows.map(row=>{const identity=identityOf(u.level,row);
  return {...row,identity,mark:markFor({saltRef:u.saltRef,purpose:u.purpose,audience:u.audience,level:u.level,identity}),
   recipient:u.audience,purpose:u.purpose,level:u.level};});
 const summaryMark=u.level==='summary'&&up.valid?markFor({saltRef:u.saltRef,purpose:u.purpose,audience:u.audience,level:u.level,identity:'summary:'+JSON.stringify(up.summary)}):null;
 let verify=null;
 if(mode==='verify'){
  const presented=u.presentedMarks;
  if(!Array.isArray(presented)||!presented.length)invalid.push('presented-marks-required');
  else{const expected=new Map();
   if(u.level==='summary')expected.set('summary',summaryMark);
   else for(const r of markedRows)expected.set(r.identity,r.mark);
   let exact=0,stripped=0,forged=0,mixed=0;const seenId=new Set();
   for(const p of presented){
    if(!p||!expected.has(p.identity)){invalid.push('presented-unknown-identity');continue;}
    if(seenId.has(p.identity)){invalid.push('presented-duplicate-identity');continue;}
    seenId.add(p.identity);
    if(!p.mark){stripped++;continue;}
    if(p.mark===expected.get(p.identity)){exact++;continue;}
    const other=AUDIENCES.filter(a=>a!==u.audience).some(a=>p.mark===markFor({saltRef:u.saltRef,purpose:u.purpose,audience:a,level:u.level,
     identity:p.identity==='summary'?'summary:'+JSON.stringify(up.summary):p.identity}));
    if(other){mixed++;stripped++;}else forged++;}
   verify={exact,stripped,forged,mixed,attributionCandidate:exact>0?u.audience:null,attributionProven:false};}}
 for(const p of input.priorEmbeds||[]){
  if(p.audience===u.audience&&p.purpose===u.purpose&&p.saltRef===(u.saltRef||SALT_REF)&&p.watermarkRef!==u.watermarkRef)
   invalid.push('repeat-embed:'+p.watermarkRef);}
 let duplicateWatermarks=0;const seenU=input.seenWatermarks||{};
 const sig=JSON.stringify([mode,u.audience,u.level,u.purpose,u.saltRef,k,[...(u.steps||[])].sort().join(','),markFields.join(',')]);
 if(u.watermarkRef&&seenU[u.watermarkRef]){if(seenU[u.watermarkRef]===sig)duplicateWatermarks=1;else invalid.push('watermark-ref-reuse:'+u.watermarkRef);}
 const valid=invalid.length===0;const active=valid&&!queued;
 return {valid,invalid:[...new Set(invalid)],mode,audience:u.audience||null,level:u.level||null,k,
  rows:active?markedRows:[],rowCount:active?markedRows.length:0,
  marksUnique:active?new Set(markedRows.map(r=>r.mark)).size:0,
  exposed:valid?up.exposed:0,suppressed:valid?up.suppressed:0,
  summary:active?up.summary:null,summaryMark:active?summaryMark:null,suppressedCells:valid?up.suppressedCells:0,
  verify:active?verify:null,
  matchedSteps:valid?up.matchedSteps:0,
  partialWatermark:valid&&u.level!=='summary'&&Array.isArray(u.steps)&&u.steps.length>0&&u.steps.length<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateWatermarks,watermarked:false,leakProof:false,attributionProven:false,
  registered:false,originalRetained:true,ackProduced:false,stateMutated:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,credentialTouched:false,executable:false};}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
const FULLREGS=regs(ALL);const BASE={registrations:FULLREGS,completed:[]};
const U=(extra={})=>({watermark:{watermarkSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-WM1',
 audience:'liudi-s2',level:'masked',purpose:'reg-watermark',watermarkRef:'wm1',saltRef:SALT_REF,k:3,
 steps:[...ALLSTEPS],...extra}});
const SIG=JSON.stringify(['embed','liudi-s2','masked','reg-watermark',SALT_REF,3,[...ALLSTEPS].sort().join(','),MARK_FIELDS.join(',')]);
const embedRows=(extra={},base=BASE)=>registrationWatermarkGate({...U(extra),...base}).rows;
const presentedOf=rows=>rows.map(r=>({identity:r.identity,mark:r.mark}));
export function scenarios(){
 const S=(name,input)=>{const r=registrationWatermarkGate(input);
  return {name,valid:r.valid,invalid:r.invalid,rowCount:r.rowCount,marksUnique:r.marksUnique,exposed:r.exposed,suppressed:r.suppressed,
   matchedSteps:r.matchedSteps,partialWatermark:r.partialWatermark,summary:r.summary,summaryMark:r.summaryMark,suppressedCells:r.suppressedCells,
   verify:r.verify,queued:r.queued,duplicateWatermarks:r.duplicateWatermarks,originalRetained:r.originalRetained,
   watermarked:r.watermarked,leakProof:r.leakProof,attributionProven:r.attributionProven,registered:r.registered,closed:r.closed,nextBatchUnlocked:r.nextBatchUnlocked};};
 const baseRows=embedRows();
 const jamesSummaryMark=registrationWatermarkGate({...U({audience:'james',level:'summary',steps:undefined}),...BASE}).summaryMark;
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
  S('mark-fields-subset',{...U({markFields:['mark','recipient']}),...BASE}),
  S('rate-boundary',{...U({watermarkCount:10}),...BASE}),
  S('verify-exact',{...U({mode:'verify',presentedMarks:presentedOf(baseRows)}),...BASE}),
  S('verify-stripped-one',{...U({mode:'verify',presentedMarks:presentedOf(baseRows).map((p,i)=>i===0?{identity:p.identity}:p)}),...BASE}),
  S('verify-forged-one',{...U({mode:'verify',presentedMarks:presentedOf(baseRows).map((p,i)=>i===0?{...p,mark:'wm-deadbeef0000'}:p)}),...BASE}),
  S('verify-mixed-one',{...U({mode:'verify',presentedMarks:presentedOf(baseRows).map((p,i)=>i===0?{...p,mark:markFor({purpose:'reg-watermark',audience:'liudi-s3',level:'masked',identity:p.identity})}:p)}),...BASE}),
  S('verify-all-stripped',{...U({mode:'verify',presentedMarks:baseRows.map(r=>({identity:r.identity}))}),...BASE}),
  S('verify-summary-exact',{...U({audience:'james',level:'summary',steps:undefined,mode:'verify',presentedMarks:[{identity:'summary',mark:jamesSummaryMark}]}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenWatermarks:{wm1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('watermark-seat-blocked',{...U({watermarkSeat:'liudi-s2'}),...BASE}),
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
  S('mode-invalid',{...U({mode:'strip'}),...BASE}),
  S('purpose-missing',{...U({purpose:undefined}),...BASE}),
  S('watermark-ref-missing',{...U({watermarkRef:undefined}),...BASE}),
  S('salt-ref-missing',{...U({saltRef:undefined}),...BASE}),
  S('salt-ref-not-name',{...U({saltRef:'raw-salt'}),...BASE}),
  S('salt-value-blocked',{...U({saltValue:'x'}),...BASE}),
  S('mark-key-blocked',{...U({markKey:'x'}),...BASE}),
  S('mapping-table-blocked',{...U({mappingTable:{}}),...BASE}),
  S('k-too-small',{...U({k:1}),...BASE}),
  S('k-too-large',{...U({k:6}),...BASE}),
  S('k-non-integer',{...U({k:2.5}),...BASE}),
  S('mark-field-dedupe-blocked',{...U({markFields:['mark','dedupeCode']}),...BASE}),
  S('mark-field-letterref-blocked',{...U({markFields:['mark','letterRef']}),...BASE}),
  S('mark-field-evidence-blocked',{...U({markFields:['mark','evidence']}),...BASE}),
  S('mark-field-empty-blocked',{...U({markFields:['mark','']}),...BASE}),
  S('mark-fields-empty',{...U({markFields:[]}),...BASE}),
  S('steps-missing',{...U({steps:undefined}),...BASE}),
  S('steps-empty',{...U({steps:[]}),...BASE}),
  S('steps-over-cap',{...U({steps:[...ALLSTEPS,'dispatch']}),...BASE}),
  S('step-unknown',{...U({steps:['nope']}),...BASE}),
  S('step-duplicate',{...U({steps:['delivery','delivery','arrival']}),...BASE}),
  S('summary-with-steps',{...U({audience:'james',level:'summary'}),...BASE}),
  S('verify-presented-missing',{...U({mode:'verify'}),...BASE}),
  S('verify-presented-empty',{...U({mode:'verify',presentedMarks:[]}),...BASE}),
  S('verify-presented-unknown',{...U({mode:'verify',presentedMarks:[{identity:'nope',mark:'wm-deadbeef0000'}]}),...BASE}),
  S('verify-presented-duplicate',{...U({mode:'verify',presentedMarks:[presentedOf(baseRows)[0],presentedOf(baseRows)[0]]}),...BASE}),
  S('repeat-embed',{...U({watermarkRef:'wm2'}),...BASE,priorEmbeds:[{audience:'liudi-s2',purpose:'reg-watermark',saltRef:SALT_REF,watermarkRef:'wm1'}]}),
  S('rate-over',{...U({watermarkCount:11}),...BASE}),
  S('ref-reuse',{...U({k:2}),...BASE,seenWatermarks:{wm1:SIG}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch',slipFingerprint:'bad',registrar:REGISTRAR,letterRef:'SIM-X',purpose:'receipt-chain'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-watermark-blocked',{...U({trueWatermark:true}),...BASE}),
  S('leak-proof-claim-blocked',{...U({leakProofClaim:true}),...BASE}),
  S('attribution-proven-claim-blocked',{...U({attributionProvenClaim:true}),...BASE}),
  S('remove-watermark-blocked',{...U({removeWatermark:true}),...BASE}),
  S('forge-watermark-blocked',{...U({forgeWatermark:true}),...BASE}),
  S('external-destination-blocked',{...U({externalDestination:'https://example.invalid'}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-watermarked',{...U(),...BASE,claim:'watermarked'}),
  S('claim-leak-proof',{...U(),...BASE,claim:'leakProof'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationWatermark(){
 const specs=watermarkSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-watermark-precondition-awaiting-validation',
  watermarkGates:WATERMARK_GATES,saltRef:SALT_REF,markFields:MARK_FIELDS,modes:MODES,audiences:AUDIENCES,peerSeats:PEER_SEATS,
  kDefault:K_DEFAULT,kMin:K_MIN,kMax:K_MAX,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   lowBucketSlips:specs.filter(s=>s.payloadBucket==='low').length,highBucketSlips:specs.filter(s=>s.payloadBucket==='high').length,
   specFields:12,retentionDays:RETENTION_DAYS,stepCap:STEP_CAP,rateCap:RATE_CAP,
   trueRegistered:0,trueWatermarks:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,credentialTouched:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationWatermark(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.lowBucketSlips!==3||t.highBucketSlips!==10||t.bodyBytes!==7522363)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.redactionFingerprint)).size!==13)e.push('redaction-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.redactionFingerprint))e.push('watermark-eq-redaction');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.watermarkGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(s.saltRef!==SALT_REF)e.push('salt-ref');
 if(JSON.stringify(s.markFields)!==JSON.stringify(MARK_FIELDS))e.push('mark-fields');
 if(JSON.stringify(s.modes)!==JSON.stringify(MODES))e.push('modes');
 if(JSON.stringify(s.peerSeats)!==JSON.stringify(PEER_SEATS))e.push('peer-seats');
 if(s.kDefault!==3||s.kMin!==2||s.kMax!==5)e.push('k-range');
 if(t.trueRegistered!==0||t.trueWatermarks!==0||t.litDesks!==0||t.closed!==false||t.credentialTouched!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==83)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-registered-masked');
  if(!f.valid||f.matchedSteps!==13||f.exposed!==10||f.suppressed!==3||f.rowCount!==10||f.marksUnique!==10||f.partialWatermark!==false||f.watermarked!==false||f.leakProof!==false||f.attributionProven!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  if(!g('unregistered-masked').valid||g('unregistered-masked').exposed!==13||g('unregistered-masked').suppressed!==0||g('unregistered-masked').rowCount!==13)e.push('unregistered');
  if(!g('completed-masked').valid||g('completed-masked').exposed!==13||g('completed-masked').suppressed!==0)e.push('completed');
  if(!g('frontier-masked').valid||g('frontier-masked').exposed!==9||g('frontier-masked').suppressed!==4)e.push('frontier');
  if(!g('commander-full').valid||g('commander-full').rowCount!==13||g('commander-full').marksUnique!==13)e.push('commander-full');
  if(!g('commander-summary').valid||g('commander-summary').summary?.ready!==1||g('commander-summary').summary?.['registered-waiting-deps']!==12||!g('commander-summary').summaryMark)e.push('commander-summary');
  if(!g('james-summary').valid||g('james-summary').summary?.ready!=='<3'||g('james-summary').summary?.['registered-waiting-deps']!==12||g('james-summary').suppressedCells!==1||!g('james-summary').summaryMark)e.push('james-summary');
  if(g('james-summary').summaryMark===g('commander-summary').summaryMark)e.push('summary-mark-audience-bound');
  if(!g('peer-s6-masked').valid||g('peer-s6-masked').exposed!==10)e.push('peer-s6');
  if(!g('k2-masked').valid||g('k2-masked').exposed!==12||g('k2-masked').suppressed!==1)e.push('k2');
  if(!g('k5-masked').valid||g('k5-masked').exposed!==10||g('k5-masked').suppressed!==3)e.push('k5');
  if(!g('partial-masked').valid||g('partial-masked').partialWatermark!==true||g('partial-masked').exposed!==0||g('partial-masked').suppressed!==3||g('partial-masked').rowCount!==0)e.push('partial');
  if(!g('partial-high-masked').valid||g('partial-high-masked').partialWatermark!==true||g('partial-high-masked').exposed!==3||g('partial-high-masked').rowCount!==3)e.push('partial-high');
  if(!g('mark-fields-subset').valid||!g('rate-boundary').valid)e.push('subset-rate');
  const v=n=>g(n).verify||{};
  if(!g('verify-exact').valid||v('verify-exact').exact!==10||v('verify-exact').stripped!==0||v('verify-exact').attributionCandidate!=='liudi-s2'||v('verify-exact').attributionProven!==false)e.push('verify-exact');
  if(v('verify-stripped-one').exact!==9||v('verify-stripped-one').stripped!==1)e.push('verify-stripped');
  if(v('verify-forged-one').exact!==9||v('verify-forged-one').forged!==1||v('verify-forged-one').mixed!==0)e.push('verify-forged');
  if(v('verify-mixed-one').exact!==9||v('verify-mixed-one').mixed!==1||v('verify-mixed-one').stripped!==1)e.push('verify-mixed');
  if(v('verify-all-stripped').exact!==0||v('verify-all-stripped').stripped!==10||v('verify-all-stripped').attributionCandidate!==null)e.push('verify-all-stripped');
  if(!g('verify-summary-exact').valid||v('verify-summary-exact').exact!==1||v('verify-summary-exact').attributionCandidate!=='james')e.push('verify-summary');
  if(g('duplicate-idempotent').duplicateWatermarks!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').rowCount!==0||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['watermark-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','audience-public-blocked','audience-unknown-blocked','self-share-blocked','full-to-peer-blocked','full-to-james-blocked','masked-to-james-blocked','masked-to-commander-blocked','summary-to-peer-blocked','level-invalid','mode-invalid','purpose-missing','watermark-ref-missing','salt-ref-missing','salt-ref-not-name','salt-value-blocked','mark-key-blocked','mapping-table-blocked','k-too-small','k-too-large','k-non-integer','mark-field-dedupe-blocked','mark-field-letterref-blocked','mark-field-evidence-blocked','mark-field-empty-blocked','mark-fields-empty','steps-missing','steps-empty','steps-over-cap','step-unknown','step-duplicate','summary-with-steps','verify-presented-missing','verify-presented-empty','verify-presented-unknown','verify-presented-duplicate','repeat-embed','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-watermark-blocked','leak-proof-claim-blocked','attribution-proven-claim-blocked','remove-watermark-blocked','forge-watermark-blocked','external-destination-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-watermarked','claim-leak-proof','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--watermark','--strip','--redact','--decrypt','--encrypt','--verify-signature','--sign','--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--send','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--execute','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationWatermark();const errs=validateRegistrationWatermark(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-watermark-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
