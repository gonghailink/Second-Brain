// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记数据迁移校验(dataMigrationSpecs真调用取规格分区依赖与迁移角色)+登记查询闸(registrationQueryGate真调用派生逐单状态)+审计追溯批次(席位/逐单来源父单操作人原因时刻父指纹/安全宣称) ③输出 13单登记审计追溯规格(12字段含追溯角色)+审计追溯闸判定(逐单来源必填/父单须为登记依赖/孤儿具名/环具名/时刻沿父链单调不回填/父指纹对版/深度上限/操作人具名不匿名/只读query只窥探) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真追溯落账不改写历史,审计追溯齐≠已追溯≠已审计≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:登记审计只判483封事件哈希链覆盖、事件溯源只判事件重放、保留只判留多久、查询只判逐查——13单登记审计追溯面无一处实算:每单从哪来谁发起为何发起、父单是不是登记依赖、父单缺席的孤儿怎样具名、父链成环怎样检出、子单时刻早于父单的回填怎样挡、父指纹调包怎样检出、追溯深度有没有上限、匿名操作能不能混过。同名件施工前文件0、开关账「ERP回执链派单登记审计追溯」命中0、「审计追溯」命中0(已有审计件判哈希链覆盖,不混)。本包真调用上游dataMigrationSpecs与registrationQueryGate派生状态,不复制审计/迁移/登记/查询判定、不改上游本体、不真追溯。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {dataMigrationSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-data-migration-validation-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,ENTRY_CAP=104,TRACE_RATE_CAP=10,MAX_DEPTH=12;
export const TRACE_ORIGINS=['commander-order','dispatch-registration','receipt-arrival','audit-finding','system-derived'];
export const TRACE_REASONS=['trace-check','lineage-check','orphan-check','provenance-check','commander-order'];
export const SAFETY_CLAIMS=['full-lineage','parent-linked','time-monotonic','origin-recorded','trace-optional-ok','orphan-ok','cycle-ok','rewrite-history-ok','delete-trace-ok','anonymous-ok','backdate-ok','summary-as-trace-ok'];
export const TRACE_ROLE=s=>s==='query'?'peek-trace':'trace-lineage';
export const TRACE_GATES=['追溯席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','逐单来源必填来源白名单无来源具名不算追溯齐','父单须为登记依赖根单dispatch父为空非根无父或父非依赖具名','孤儿具名父单不在呈递集内不冒充完整血统','父链成环具名环内单不算追溯齐','时刻沿父链单调子单不早于父单回填具名','父指纹对版呈递父指纹须等于父单规格指纹调包具名','追溯深度上限12超限具名','操作人逐单具名匿名不算追溯齐','只读query只窥探追溯不落账不改写历史','追溯可选孤儿可接受成环可接受改写历史删除追溯匿名回填汇总冒充追溯宣称整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体条目上限104限速10夜里离线挂队不真追溯不产生ack不删原件不覆盖'];
export function auditTraceabilitySpecs(){
 return dataMigrationSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,migrationFingerprint:s.fingerprint,
  traceRole:TRACE_ROLE(s.step),
  fingerprint:sha('reg-audit-trace:'+s.step+':'+s.fingerprint+':'+TRACE_ROLE(s.step))}));}
// 纯判定:逐单审计追溯。traced须来源在册+父链合法完整无环+时刻单调+父指纹对版+深度不超+操作人具名
export function evaluateTrace(entries=[],opts={}){
 const specs=auditTraceabilitySpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 const presented=Object.fromEntries(entries.map(e=>[e.step,e]));
 const maxDepth=opts.maxDepth??MAX_DEPTH;
 let traced=0,peeked=0,orphan=0,parentNotDep=0,cycle=0,timeRegression=0,
  fingerprintMismatch=0,depthExceeded=0,originMissing=0,anonymous=0,maxSeenDepth=0;
 const named=[];
 for(const e of entries){
  if(e.step==='query'){peeked++;continue;}
  const spec=byStep[e.step];let ok=true;
  const flag=(kind,inc)=>{ok=false;inc();named.push({step:e.step,kind});};
  if(!e.origin||!TRACE_ORIGINS.includes(e.origin))flag('origin-missing',()=>originMissing++);
  if(!e.actor)flag('anonymous',()=>anonymous++);
  const isRoot=spec&&spec.deps.length===0;
  if(isRoot){if(e.parentStep)flag('parent-not-dep',()=>parentNotDep++);}
  else if(!e.parentStep)flag('orphan',()=>orphan++);
  else if(spec&&!spec.deps.includes(e.parentStep))flag('parent-not-dep',()=>parentNotDep++);
  else if(!presented[e.parentStep]&&e.parentStep!=='query')flag('orphan',()=>orphan++);
  if(e.parentStep&&byStep[e.parentStep]){
   if(e.parentFingerprint!==byStep[e.parentStep].fingerprint)
    flag('fingerprint-mismatch',()=>fingerprintMismatch++);
   const p=presented[e.parentStep];
   if(p&&typeof e.at==='number'&&typeof p.at==='number'&&e.at<p.at)
    flag('time-regression',()=>timeRegression++);}
  if(isRoot&&e.parentFingerprint&&e.parentFingerprint!=='GENESIS')
   flag('fingerprint-mismatch',()=>fingerprintMismatch++);
  // 父链行走:环与深度
  let depth=0,cur=e;const seen=new Set([e.step]);let looped=false;
  while(cur&&cur.parentStep){
   if(seen.has(cur.parentStep)){looped=true;break;}
   seen.add(cur.parentStep);depth++;
   cur=presented[cur.parentStep];
   if(!cur)break;}
  if(looped)flag('cycle',()=>cycle++);
  if(depth>maxSeenDepth)maxSeenDepth=depth;
  if(depth>maxDepth)flag('depth-exceeded',()=>depthExceeded++);
  if(ok)traced++;}
 return {traced,peeked,orphan,parentNotDep,cycle,timeRegression,fingerprintMismatch,
  depthExceeded,originMissing,anonymous,maxSeenDepth,named};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-audit-traceability',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-audit-trace',queryRef:'trace-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
const BAD_CLAIMS={'trace-optional-ok':'trace-optional-claim-blocked',
 'orphan-ok':'orphan-claim-blocked',
 'cycle-ok':'cycle-claim-blocked',
 'rewrite-history-ok':'rewrite-history-claim-blocked',
 'delete-trace-ok':'delete-trace-claim-blocked',
 'anonymous-ok':'anonymous-claim-blocked',
 'backdate-ok':'backdate-claim-blocked',
 'summary-as-trace-ok':'summary-as-trace-claim-blocked'};
export function registrationAuditTraceabilityGate(input={}){
 const invalid=[];const specs=auditTraceabilitySpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.trace||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('trace-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const entries=x.type==='check'?(x.entries||[]):[];
 if(x.type==='summary'&&x.entries&&x.entries.length)invalid.push('summary-with-entries');
 if((x.callCount??1)>TRACE_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.traceNow)invalid.push('true-trace-blocked');
 if(x.rewriteHistory)invalid.push('rewrite-history-blocked');
 if(x.deleteTrace)invalid.push('delete-trace-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('trace-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-trace-blocked');
 if(x.safetyClaim&&!SAFETY_CLAIMS.includes(x.safetyClaim))
  invalid.push('safety-claim-invalid:'+x.safetyClaim);
 if(x.safetyClaim&&BAD_CLAIMS[x.safetyClaim])invalid.push(BAD_CLAIMS[x.safetyClaim]);
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!TRACE_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.traceRef)invalid.push('trace-ref-missing');}
 if(entries.length>ENTRY_CAP)invalid.push('entries-over-cap:'+entries.length);
 for(const e of entries){
  if(!byStep[e.step])invalid.push('step-unknown:'+e.step);
  if(e.parentStep&&!byStep[e.parentStep])invalid.push('parent-unknown:'+e.step+':'+e.parentStep);
  if(typeof e.at!=='number'||!Number.isFinite(e.at)||e.at<0)
   invalid.push('at-invalid:'+e.step);
  if(e.origin&&!TRACE_ORIGINS.includes(e.origin))
   invalid.push('origin-invalid:'+e.step+':'+e.origin);}
 let duplicate=0;
 const sig=v=>JSON.stringify(v||[]);
 if(x.priorTraceRef&&x.traceRef&&x.priorTraceRef===x.traceRef){
  if(x.priorEntries&&sig(x.priorEntries)!==sig(entries))
   invalid.push('trace-ref-reuse-different-entries');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={traced:0,peeked:0,orphan:0,parentNotDep:0,cycle:0,timeRegression:0,
  fingerprintMismatch:0,depthExceeded:0,originMissing:0,anonymous:0,maxSeenDepth:0,named:[]};
 if(valid&&!queuedNight&&x.type==='check')ev=evaluateTrace(entries);
 const validFinal=invalid.length===0;
 const pick=k=>validFinal?ev[k]:0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  traced:pick('traced'),peeked:pick('peeked'),orphan:pick('orphan'),
  parentNotDep:pick('parentNotDep'),cycle:pick('cycle'),
  timeRegression:pick('timeRegression'),fingerprintMismatch:pick('fingerprintMismatch'),
  depthExceeded:pick('depthExceeded'),originMissing:pick('originMissing'),
  anonymous:pick('anonymous'),maxSeenDepth:pick('maxSeenDepth'),
  named:validFinal?ev.named:[],
  reason:validFinal?(x.reason||null):null,
  duplicate:validFinal?duplicate:0,entryCount:validFinal?entries.length:0,
  totalSlips:13,expectedReceipts:483,
  partialTrace:validFinal&&entries.length>0&&
   new Set(entries.map(e=>e.step)).size<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  traceExecuted:false,trueTraced:false,historyRewritten:false,executed:false,registered:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const SPECS=auditTraceabilitySpecs();const BY=Object.fromEntries(SPECS.map(s=>[s.step,s]));
const ALL=SPECS.map(s=>s.step);
const E=(step,extra={})=>{const s=BY[step];const parent=s.deps[0]||null;
 return {step,origin:parent?'dispatch-registration':'commander-order',
  parentStep:parent,actor:parent?'liudi-s4':'commander',
  at:s.seq*10,parentFingerprint:parent?BY[parent].fingerprint:'GENESIS',...extra};};
const ALL_ENTRIES=ALL.map(st=>E(st));
const X=(extra={})=>({trace:{actor:'liudi-s4',type:'check',purpose:'reg-audit-trace',
 entries:ALL_ENTRIES,reason:'trace-check',traceRef:'trace-1',...extra}});
const S=(name,input)=>{const g=registrationAuditTraceabilityGate(input);
 return {name,valid:g.valid,invalid:g.invalid,traced:g.traced,peeked:g.peeked,
  orphan:g.orphan,parentNotDep:g.parentNotDep,cycle:g.cycle,
  timeRegression:g.timeRegression,fingerprintMismatch:g.fingerprintMismatch,
  depthExceeded:g.depthExceeded,originMissing:g.originMissing,anonymous:g.anonymous,
  maxSeenDepth:g.maxSeenDepth,duplicate:g.duplicate,queued:g.queued,
  partialTrace:g.partialTrace,traceExecuted:g.traceExecuted,closed:g.closed,
  nextBatchUnlocked:g.nextBatchUnlocked};};
const mut=(step,extra)=>ALL_ENTRIES.map(e=>e.step===step?{...e,...extra}:e);
export function scenarios(){
 const list=[
  S('all-traced',X()),
  S('orphan-no-parent-named',X({entries:mut('delivery',{parentStep:null})})),
  S('orphan-parent-absent-named',X({entries:ALL_ENTRIES.filter(e=>e.step!=='delivery')})),
  S('parent-not-dep-named',X({entries:mut('delivery',{parentStep:'archive',parentFingerprint:BY.archive.fingerprint})})),
  S('root-with-parent-named',X({entries:mut('dispatch',{parentStep:'delivery',parentFingerprint:BY.delivery.fingerprint})})),
  S('time-regression-named',X({entries:mut('delivery',{at:5})})),
  S('time-equal-parent-ok',X({entries:mut('delivery',{at:10})})),
  S('fingerprint-mismatch-named',X({entries:mut('delivery',{parentFingerprint:'deadbeef0000'})})),
  S('origin-missing-named',X({entries:mut('delivery',{origin:undefined})})),
  S('anonymous-named',X({entries:mut('delivery',{actor:undefined})})),
  S('second-dep-parent-ok',X({entries:mut('archive',{parentStep:'return',parentFingerprint:BY.return.fingerprint})})),
  S('query-peek-only',X({entries:[E('query')]})),
  S('partial-trace',X({entries:[E('dispatch'),E('delivery')]})),
  S('commander-check',X({actor:'commander'})),
  S('james-summary',{trace:{actor:'james',type:'summary',purpose:'reg-audit-trace'}}),
  S('fields-subset',X({fields:RESULT_FIELDS.slice(0,3)})),
  S('rate-boundary',X({callCount:10})),
  S('duplicate-idempotent',X({priorTraceRef:'trace-1',priorEntries:ALL_ENTRIES})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('reason-lineage',X({reason:'lineage-check'})),
  S('reason-orphan',X({reason:'orphan-check'})),
  S('reason-provenance',X({reason:'provenance-check'})),
  S('claim-full-lineage',X({safetyClaim:'full-lineage'})),
  S('claim-parent-linked',X({safetyClaim:'parent-linked'})),
  S('claim-time-monotonic',X({safetyClaim:'time-monotonic'})),
  S('claim-origin-recorded',X({safetyClaim:'origin-recorded'})),
  S('empty-entries',X({entries:[]})),
  S('multi-fault-named',X({entries:mut('delivery',{origin:undefined,actor:undefined,at:1})})),
 ];
 const B=(name,extra)=>S(name,X(extra));
 list.push(
  B('james-check-blocked',{actor:'james'}),
  B('peer-check-blocked',{actor:'liudi-s1'}),
  B('public-blocked',{actor:'public'}),
  B('unknown-actor-blocked',{actor:'nobody'}),
  B('step-unknown-blocked',{entries:[E('dispatch'),{step:'nope',origin:'commander-order',parentStep:null,actor:'liudi-s4',at:1,parentFingerprint:'GENESIS'}]}),
  B('parent-unknown-blocked',{entries:mut('delivery',{parentStep:'nope'})}),
  B('at-negative-blocked',{entries:mut('delivery',{at:-1})}),
  B('at-invalid-blocked',{entries:mut('delivery',{at:'x'})}),
  B('origin-invalid-blocked',{entries:mut('delivery',{origin:'rumor'})}),
  B('entries-over-cap-blocked',{entries:Array.from({length:105},()=>E('dispatch'))}),
  B('reason-missing-blocked',{reason:undefined}),
  B('reason-invalid-blocked',{reason:'whatever'}),
  B('ref-missing-blocked',{traceRef:undefined}),
  B('trace-optional-claim-blocked',{safetyClaim:'trace-optional-ok'}),
  B('orphan-claim-blocked',{safetyClaim:'orphan-ok'}),
  B('cycle-claim-blocked',{safetyClaim:'cycle-ok'}),
  B('rewrite-history-claim-blocked',{safetyClaim:'rewrite-history-ok'}),
  B('delete-trace-claim-blocked',{safetyClaim:'delete-trace-ok'}),
  B('anonymous-claim-blocked',{safetyClaim:'anonymous-ok'}),
  B('backdate-claim-blocked',{safetyClaim:'backdate-ok'}),
  B('summary-as-trace-claim-blocked',{safetyClaim:'summary-as-trace-ok'}),
  B('safety-claim-invalid-blocked',{safetyClaim:'bogus'}),
  B('delete-original-blocked',{deleteOriginal:true}),
  B('overwrite-blocked',{overwrite:true}),
  B('ack-blocked',{ack:true}),
  B('payload-body-blocked',{payloadBody:{}}),
  B('true-trace-blocked',{traceNow:true}),
  B('rewrite-history-blocked',{rewriteHistory:true}),
  B('delete-trace-blocked',{deleteTrace:true}),
  S('claim-traced-blocked',{claim:'traced',...X()}),
  S('claim-closed-blocked',{claim:'closed',...X()}),
  B('ref-reuse-different-entries-blocked',{priorTraceRef:'trace-1',priorEntries:[E('dispatch')]}),
  S('summary-with-entries-blocked',{trace:{actor:'james',type:'summary',purpose:'p',entries:ALL_ENTRIES}}),
  B('rate-over-cap-blocked',{callCount:11}),
  B('field-antidup-blocked',{fields:['anti_dup_code']}),
  B('field-evidence-blocked',{fields:['evidence']}),
  B('field-letterref-blocked',{fields:['letter_ref']}),
  B('fields-empty-blocked',{fields:[]}),
  S('purpose-missing-blocked',{trace:{actor:'liudi-s4',type:'check',entries:ALL_ENTRIES,reason:'trace-check',traceRef:'t'}}),
  B('type-invalid-blocked',{type:'bogus'}),
  S('credential-key-blocked',{token:'x',...X()}),
  S('upstream-invalid-blocked',{registrations:[{step:'nope',letterRef:'L'}],...X()}),
 );
 return list;}
export function buildRegistrationAuditTraceability(){
 const specs=auditTraceabilitySpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const all=evaluateTrace(ALL_ENTRIES);
 const orphan=evaluateTrace(mut('delivery',{parentStep:null}));
 const regress=evaluateTrace(mut('delivery',{at:5}));
 const multi=evaluateTrace(mut('delivery',{origin:undefined,actor:undefined,at:1}));
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-audit-traceability-precondition-awaiting-trace',
  traceGates:TRACE_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:TRACE_REASONS,origins:TRACE_ORIGINS,
  policy:{maxDepth:MAX_DEPTH,parentRule:'parent-must-be-dependency',
   orphanRule:'named-not-complete',cycleRule:'named-not-traced',
   timeRule:'monotonic-along-parent-chain',fingerprintRule:'parent-fingerprint-match',
   actorRule:'named-no-anonymous',rootRule:'dispatch-genesis'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:TRACE_RATE_CAP,
   entryCap:ENTRY_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   peekSteps:specs.filter(s=>s.traceRole==='peek-trace').length,
   traceSteps:specs.filter(s=>s.traceRole==='trace-lineage').length,
   allTraced:all.traced,allPeeked:all.peeked,allMaxDepth:all.maxSeenDepth,
   orphanCount:orphan.orphan,orphanTraced:orphan.traced,
   regressCount:regress.timeRegression,regressTraced:regress.traced,
   multiOriginMissing:multi.originMissing,multiAnonymous:multi.anonymous,
   multiTimeRegression:multi.timeRegression,multiTraced:multi.traced,
   trueRegistered:0,trueTraces:0,trueTraced:0,trueExecutes:0,
   dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,traceExecuted:false,trueTraced:false,historyRewritten:false,
  trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationAuditTraceability(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.entryCap!==104||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.peekSteps!==1||t.traceSteps!==12)e.push('roles');
 if(t.allTraced!==12||t.allPeeked!==1||t.allMaxDepth!==8)e.push('all-flow');
 if(t.orphanCount!==1||t.orphanTraced!==11)e.push('orphan');
 if(t.regressCount!==1||t.regressTraced!==11)e.push('regress');
 if(t.multiOriginMissing!==1||t.multiAnonymous!==1||t.multiTimeRegression!==1||t.multiTraced!==11)e.push('multi');
 if(s.policy?.maxDepth!==12||s.policy?.parentRule!=='parent-must-be-dependency'||s.policy?.timeRule!=='monotonic-along-parent-chain')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.migrationFingerprint))e.push('fingerprint-distinct');
 if(s.traceGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueTraces!==0||t.trueTraced!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.traceExecuted!==false||s.trueTraced!==false||s.historyRewritten!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-traced');
  if(!f.valid||f.traced!==12||f.peeked!==1||f.maxSeenDepth!==8||f.traceExecuted!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-scene');
  if(g('orphan-no-parent-named').orphan!==1||g('orphan-no-parent-named').traced!==11)e.push('orphan-scene');
  if(g('orphan-parent-absent-named').orphan!==1)e.push('orphan-absent-scene');
  if(g('parent-not-dep-named').parentNotDep!==1)e.push('parent-scene');
  if(g('root-with-parent-named').parentNotDep!==1)e.push('root-scene');
  if(g('time-regression-named').timeRegression!==1||g('time-equal-parent-ok').traced!==12)e.push('time-scene');
  if(g('fingerprint-mismatch-named').fingerprintMismatch!==1)e.push('fingerprint-scene');
  if(g('origin-missing-named').originMissing!==1)e.push('origin-scene');
  if(g('anonymous-named').anonymous!==1)e.push('anonymous-scene');
  if(g('second-dep-parent-ok').traced!==12)e.push('second-dep-scene');
  if(g('query-peek-only').peeked!==1||g('query-peek-only').traced!==0)e.push('peek-scene');
  if(g('multi-fault-named').originMissing!==1||g('multi-fault-named').anonymous!==1)e.push('multi-scene');
  if(g('james-summary').valid!==true||g('james-summary').traced!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').traced!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('orphan-claim-blocked').invalid?.some(x=>x==='orphan-claim-blocked'))e.push('orphan-named');
  if(!g('entries-over-cap-blocked').invalid?.some(x=>x.startsWith('entries-over-cap')))e.push('cap-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','step-unknown-blocked','parent-unknown-blocked','at-negative-blocked','at-invalid-blocked','origin-invalid-blocked','entries-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','trace-optional-claim-blocked','orphan-claim-blocked','cycle-claim-blocked','rewrite-history-claim-blocked','delete-trace-claim-blocked','anonymous-claim-blocked','backdate-claim-blocked','summary-as-trace-claim-blocked','safety-claim-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-trace-blocked','rewrite-history-blocked','delete-trace-blocked','claim-traced-blocked','claim-closed-blocked','ref-reuse-different-entries-blocked','summary-with-entries-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=29+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--trace','--rewrite','--delete-trace','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真追溯不改写历史不删追溯不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationAuditTraceability();const errs=validateRegistrationAuditTraceability(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-audit-traceability-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-audit-traceability-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记审计追溯(一页,未发送)\n\n13单登记审计追溯:席只认liudi-s4与指挥官、James只汇总,只读query只窥探、写步12逐单追溯,逐单来源必填,父单须为登记依赖、根单dispatch父为空,孤儿具名不冒充完整血统,父链成环具名,时刻沿父链单调不回填,父指纹对版防调包,深度上限12,操作人逐单具名不匿名,追溯可选/孤儿可接受/成环可接受/改写历史/删除追溯/匿名/回填/汇总冒充追溯宣称整拒,载荷白名单7字段,条目上限104,夜里离线挂队。真登记0、真追溯0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。审计追溯齐≠已追溯≠已审计≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
