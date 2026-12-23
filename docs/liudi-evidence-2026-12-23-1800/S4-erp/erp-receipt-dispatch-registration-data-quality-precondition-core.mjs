// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记审计追溯(auditTraceabilitySpecs真调用取规格分区依赖与追溯角色)+登记查询闸(registrationQueryGate真调用派生逐单状态)+数据质量批次(席位/逐单六维质量量测/安全宣称) ③输出 13单登记数据质量规格(12字段含质量角色)+数据质量闸判定(完整率/有效率/唯一/一致/及时/准确六维阈值逐单具名/质量分合成/只读query只窥探) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真清洗不真修复落账,数据质量齐≠已清洗≠已修复≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:登记校验只判候选记录字段对版、批处理对账只判左右逐键配平、审计追溯只判血统来源、查询只判逐查——13单登记数据质量面无一处实算:必填字段缺多少算不合格、值域格式错多少、重复键多少、跨字段不一致多少、数据多旧算过期、与参照对不上多少、六维怎样合成质量分、一维塌方能不能被其它维平均掩盖。同名件施工前文件0、开关账「ERP回执链派单登记数据质量」命中0、「数据质量校验」命中0(erp-quality-ledger判质量台账,不混)。本包真调用上游auditTraceabilitySpecs与registrationQueryGate派生状态,不复制校验/对账/追溯/登记/查询判定、不改上游本体、不真清洗。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {auditTraceabilitySpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-audit-traceability-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,ENTRY_CAP=104,QUALITY_RATE_CAP=10;
export const THRESHOLDS={completeness:0.99,validity:0.99,uniqueness:0.999,consistency:0.99,accuracy:0.99,maxAgeSec:86400,minScore:0.99};
export const QUALITY_REASONS=['quality-check','completeness-check','freshness-check','accuracy-check','commander-order'];
export const SAFETY_CLAIMS=['six-dimensions','thresholds-pinned','collapse-named','score-composite','average-ok','sample-ok','stale-ok','duplicate-ok','auto-clean-ok','fix-in-place-ok','summary-as-quality-ok','skip-dimensions-ok'];
export const QUALITY_ROLE=s=>s==='query'?'peek-quality':'check-quality';
export const QUALITY_GATES=['质量席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','完整性必填字段完整率不低于99%缺字段逐单具名','有效性值域格式有效率不低于99%无效值逐单具名','唯一性重复键率不高于千分之一重复逐单具名','一致性跨字段一致率不低于99%不一致逐单具名','及时性数据年龄不超86400秒过期逐单具名','准确性与参照对版率不低于99%对不上逐单具名','质量分六维等权合成不低于99%一维塌方具名不被平均掩盖','只读query只窥探质量不清洗不修复不落账','平均掩盖抽样代替过期可接受重复可接受自动清洗就地修复汇总冒充质量跳过维度宣称整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体条目上限104限速10夜里离线挂队不真清洗不产生ack不删原件不覆盖','量测分母为零具名不算合格量测缺失不算合格'];
export function dataQualitySpecs(){
 return auditTraceabilitySpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,traceFingerprint:s.fingerprint,
  qualityRole:QUALITY_ROLE(s.step),
  fingerprint:sha('reg-data-quality:'+s.step+':'+s.fingerprint+':'+QUALITY_ROLE(s.step))}));}
const ratio=(num,den)=>den>0?num/den:null;
// 纯判定:逐单六维。passed须六维全达阈+质量分达阈;任一维塌方具名不被平均掩盖
export function evaluateQuality(entries=[],opts={}){
 const th={...THRESHOLDS,...opts};
 let passed=0,peeked=0,incomplete=0,invalidValues=0,duplicates=0,inconsistent=0,
  stale=0,inaccurate=0,lowScore=0,zeroDenominator=0,scoreSum=0,scored=0;
 const named=[];
 for(const e of entries){
  if(e.step==='query'){peeked++;continue;}
  let ok=true;const dims=[];
  const flag=(kind,inc)=>{ok=false;inc();named.push({step:e.step,kind});};
  const comp=ratio(e.fieldsPresent,e.fieldsRequired);
  const val=ratio(e.validValues,e.totalValues);
  const uniq=e.totalKeys>0?1-(e.duplicateKeys||0)/e.totalKeys:null;
  const cons=ratio(e.consistentPairs,e.totalPairs);
  const acc=ratio(e.referenceMatches,e.referenceTotal);
  const fresh=(typeof e.ageSec==='number'&&e.ageSec>=0)?(e.ageSec<=th.maxAgeSec?1:Math.max(0,1-(e.ageSec-th.maxAgeSec)/th.maxAgeSec)):null;
  if(comp===null||val===null||uniq===null||cons===null||acc===null||fresh===null)
   flag('zero-denominator',()=>zeroDenominator++);
  if(comp!==null&&comp<th.completeness)flag('incomplete',()=>incomplete++);
  if(val!==null&&val<th.validity)flag('invalid-values',()=>invalidValues++);
  if(uniq!==null&&uniq<th.uniqueness)flag('duplicates',()=>duplicates++);
  if(cons!==null&&cons<th.consistency)flag('inconsistent',()=>inconsistent++);
  if(typeof e.ageSec==='number'&&e.ageSec>th.maxAgeSec)flag('stale',()=>stale++);
  if(acc!==null&&acc<th.accuracy)flag('inaccurate',()=>inaccurate++);
  for(const d of [comp,val,uniq,cons,acc,fresh])if(d!==null)dims.push(d);
  const score=dims.length===6?dims.reduce((a,b)=>a+b,0)/6:null;
  if(score!==null){scoreSum+=score;scored++;
   if(score<th.minScore)flag('low-score',()=>lowScore++);}
  if(ok)passed++;}
 return {passed,peeked,incomplete,invalidValues,duplicates,inconsistent,stale,
  inaccurate,lowScore,zeroDenominator,
  avgScore:scored?Math.round(scoreSum/scored*10000)/10000:null,named};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-data-quality',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-data-quality',queryRef:'quality-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
const BAD_CLAIMS={'average-ok':'average-claim-blocked',
 'sample-ok':'sample-claim-blocked',
 'stale-ok':'stale-claim-blocked',
 'duplicate-ok':'duplicate-claim-blocked',
 'auto-clean-ok':'auto-clean-claim-blocked',
 'fix-in-place-ok':'fix-in-place-claim-blocked',
 'summary-as-quality-ok':'summary-as-quality-claim-blocked',
 'skip-dimensions-ok':'skip-dimensions-claim-blocked'};
export function registrationDataQualityGate(input={}){
 const invalid=[];const specs=dataQualitySpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.quality||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('quality-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const entries=x.type==='check'?(x.entries||[]):[];
 if(x.type==='summary'&&x.entries&&x.entries.length)invalid.push('summary-with-entries');
 if((x.callCount??1)>QUALITY_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.cleanNow)invalid.push('true-clean-blocked');
 if(x.fixInPlace)invalid.push('fix-in-place-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('quality-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-quality-blocked');
 if(x.safetyClaim&&!SAFETY_CLAIMS.includes(x.safetyClaim))
  invalid.push('safety-claim-invalid:'+x.safetyClaim);
 if(x.safetyClaim&&BAD_CLAIMS[x.safetyClaim])invalid.push(BAD_CLAIMS[x.safetyClaim]);
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!QUALITY_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.qualityRef)invalid.push('quality-ref-missing');}
 if(entries.length>ENTRY_CAP)invalid.push('entries-over-cap:'+entries.length);
 const NUMS=['fieldsPresent','fieldsRequired','validValues','totalValues','duplicateKeys','totalKeys','consistentPairs','totalPairs','ageSec','referenceMatches','referenceTotal'];
 for(const e of entries){
  if(!byStep[e.step])invalid.push('step-unknown:'+e.step);
  for(const n of NUMS)
   if(typeof e[n]!=='number'||!Number.isFinite(e[n])||e[n]<0)
    invalid.push('measure-invalid:'+e.step+':'+n);
  if(e.fieldsPresent>e.fieldsRequired)invalid.push('measure-over:'+e.step+':fields');
  if(e.validValues>e.totalValues)invalid.push('measure-over:'+e.step+':values');
  if(e.duplicateKeys>e.totalKeys)invalid.push('measure-over:'+e.step+':keys');
  if(e.consistentPairs>e.totalPairs)invalid.push('measure-over:'+e.step+':pairs');
  if(e.referenceMatches>e.referenceTotal)invalid.push('measure-over:'+e.step+':reference');}
 let duplicate=0;
 const sig=v=>JSON.stringify(v||[]);
 if(x.priorQualityRef&&x.qualityRef&&x.priorQualityRef===x.qualityRef){
  if(x.priorEntries&&sig(x.priorEntries)!==sig(entries))
   invalid.push('quality-ref-reuse-different-entries');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={passed:0,peeked:0,incomplete:0,invalidValues:0,duplicates:0,inconsistent:0,
  stale:0,inaccurate:0,lowScore:0,zeroDenominator:0,avgScore:null,named:[]};
 if(valid&&!queuedNight&&x.type==='check')ev=evaluateQuality(entries);
 const validFinal=invalid.length===0;
 const pick=k=>validFinal?ev[k]:0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  passed:pick('passed'),peeked:pick('peeked'),incomplete:pick('incomplete'),
  invalidValues:pick('invalidValues'),duplicates:pick('duplicates'),
  inconsistent:pick('inconsistent'),stale:pick('stale'),inaccurate:pick('inaccurate'),
  lowScore:pick('lowScore'),zeroDenominator:pick('zeroDenominator'),
  avgScore:validFinal?ev.avgScore:null,
  named:validFinal?ev.named:[],
  reason:validFinal?(x.reason||null):null,
  duplicate:validFinal?duplicate:0,entryCount:validFinal?entries.length:0,
  totalSlips:13,expectedReceipts:483,
  partialQuality:validFinal&&entries.length>0&&
   new Set(entries.map(e=>e.step)).size<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  qualityExecuted:false,trueCleaned:false,trueFixed:false,executed:false,registered:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const SPECS=dataQualitySpecs();const BY=Object.fromEntries(SPECS.map(s=>[s.step,s]));
const ALL=SPECS.map(s=>s.step);
const E=(step,extra={})=>({step,fieldsPresent:1000,fieldsRequired:1000,
 validValues:1000,totalValues:1000,duplicateKeys:0,totalKeys:1000,
 consistentPairs:1000,totalPairs:1000,ageSec:3600,
 referenceMatches:1000,referenceTotal:1000,...extra});
const ALL_ENTRIES=ALL.map(st=>E(st));
const X=(extra={})=>({quality:{actor:'liudi-s4',type:'check',purpose:'reg-data-quality',
 entries:ALL_ENTRIES,reason:'quality-check',qualityRef:'quality-1',...extra}});
const S=(name,input)=>{const g=registrationDataQualityGate(input);
 return {name,valid:g.valid,invalid:g.invalid,passed:g.passed,peeked:g.peeked,
  incomplete:g.incomplete,invalidValues:g.invalidValues,duplicates:g.duplicates,
  inconsistent:g.inconsistent,stale:g.stale,inaccurate:g.inaccurate,
  lowScore:g.lowScore,zeroDenominator:g.zeroDenominator,avgScore:g.avgScore,
  duplicate:g.duplicate,queued:g.queued,partialQuality:g.partialQuality,
  qualityExecuted:g.qualityExecuted,closed:g.closed,nextBatchUnlocked:g.nextBatchUnlocked};};
const mut=(step,extra)=>ALL_ENTRIES.map(e=>e.step===step?{...e,...extra}:e);
export function scenarios(){
 const list=[
  S('all-passed',X()),
  S('incomplete-named',X({entries:mut('delivery',{fieldsPresent:980})})),
  S('completeness-boundary-ok',X({entries:mut('delivery',{fieldsPresent:990})})),
  S('invalid-values-named',X({entries:mut('delivery',{validValues:985})})),
  S('duplicates-named',X({entries:mut('delivery',{duplicateKeys:2})})),
  S('duplicate-boundary-ok',X({entries:mut('delivery',{duplicateKeys:1})})),
  S('inconsistent-named',X({entries:mut('delivery',{consistentPairs:970})})),
  S('stale-named',X({entries:mut('delivery',{ageSec:90000})})),
  S('age-boundary-ok',X({entries:mut('delivery',{ageSec:86400})})),
  S('inaccurate-named',X({entries:mut('delivery',{referenceMatches:960})})),
  S('collapse-not-averaged',X({entries:mut('delivery',{fieldsPresent:500})})),
  S('zero-denominator-named',X({entries:mut('delivery',{fieldsPresent:0,fieldsRequired:0})})),
  S('query-peek-only',X({entries:[E('query')]})),
  S('partial-quality',X({entries:[E('dispatch'),E('delivery')]})),
  S('commander-check',X({actor:'commander'})),
  S('james-summary',{quality:{actor:'james',type:'summary',purpose:'reg-data-quality'}}),
  S('fields-subset',X({fields:RESULT_FIELDS.slice(0,3)})),
  S('rate-boundary',X({callCount:10})),
  S('duplicate-idempotent',X({priorQualityRef:'quality-1',priorEntries:ALL_ENTRIES})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('reason-completeness',X({reason:'completeness-check'})),
  S('reason-freshness',X({reason:'freshness-check'})),
  S('reason-accuracy',X({reason:'accuracy-check'})),
  S('claim-six-dimensions',X({safetyClaim:'six-dimensions'})),
  S('claim-thresholds-pinned',X({safetyClaim:'thresholds-pinned'})),
  S('claim-collapse-named',X({safetyClaim:'collapse-named'})),
  S('claim-score-composite',X({safetyClaim:'score-composite'})),
  S('empty-entries',X({entries:[]})),
  S('multi-fault-named',X({entries:mut('delivery',{fieldsPresent:900,duplicateKeys:5,ageSec:999999})})),
 ];
 const B=(name,extra)=>S(name,X(extra));
 list.push(
  B('james-check-blocked',{actor:'james'}),
  B('peer-check-blocked',{actor:'liudi-s1'}),
  B('public-blocked',{actor:'public'}),
  B('unknown-actor-blocked',{actor:'nobody'}),
  B('step-unknown-blocked',{entries:[E('dispatch'),E('nope')]}),
  B('measure-negative-blocked',{entries:mut('delivery',{ageSec:-1})}),
  B('measure-invalid-blocked',{entries:mut('delivery',{ageSec:'x'})}),
  B('measure-over-fields-blocked',{entries:mut('delivery',{fieldsPresent:1001})}),
  B('measure-over-keys-blocked',{entries:mut('delivery',{duplicateKeys:1001})}),
  B('entries-over-cap-blocked',{entries:Array.from({length:105},()=>E('dispatch'))}),
  B('reason-missing-blocked',{reason:undefined}),
  B('reason-invalid-blocked',{reason:'whatever'}),
  B('ref-missing-blocked',{qualityRef:undefined}),
  B('average-claim-blocked',{safetyClaim:'average-ok'}),
  B('sample-claim-blocked',{safetyClaim:'sample-ok'}),
  B('stale-claim-blocked',{safetyClaim:'stale-ok'}),
  B('duplicate-claim-blocked',{safetyClaim:'duplicate-ok'}),
  B('auto-clean-claim-blocked',{safetyClaim:'auto-clean-ok'}),
  B('fix-in-place-claim-blocked',{safetyClaim:'fix-in-place-ok'}),
  B('summary-as-quality-claim-blocked',{safetyClaim:'summary-as-quality-ok'}),
  B('skip-dimensions-claim-blocked',{safetyClaim:'skip-dimensions-ok'}),
  B('safety-claim-invalid-blocked',{safetyClaim:'bogus'}),
  B('delete-original-blocked',{deleteOriginal:true}),
  B('overwrite-blocked',{overwrite:true}),
  B('ack-blocked',{ack:true}),
  B('payload-body-blocked',{payloadBody:{}}),
  B('true-clean-blocked',{cleanNow:true}),
  B('fix-in-place-blocked',{fixInPlace:true}),
  S('claim-cleaned-blocked',{claim:'cleaned',...X()}),
  S('claim-closed-blocked',{claim:'closed',...X()}),
  B('ref-reuse-different-entries-blocked',{priorQualityRef:'quality-1',priorEntries:[E('dispatch')]}),
  S('summary-with-entries-blocked',{quality:{actor:'james',type:'summary',purpose:'p',entries:ALL_ENTRIES}}),
  B('rate-over-cap-blocked',{callCount:11}),
  B('field-antidup-blocked',{fields:['anti_dup_code']}),
  B('field-evidence-blocked',{fields:['evidence']}),
  B('field-letterref-blocked',{fields:['letter_ref']}),
  B('fields-empty-blocked',{fields:[]}),
  S('purpose-missing-blocked',{quality:{actor:'liudi-s4',type:'check',entries:ALL_ENTRIES,reason:'quality-check',qualityRef:'q'}}),
  B('type-invalid-blocked',{type:'bogus'}),
  S('credential-key-blocked',{token:'x',...X()}),
  S('upstream-invalid-blocked',{registrations:[{step:'nope',letterRef:'L'}],...X()}),
 );
 return list;}
export function buildRegistrationDataQuality(){
 const specs=dataQualitySpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const all=evaluateQuality(ALL_ENTRIES);
 const collapse=evaluateQuality(mut('delivery',{fieldsPresent:500}));
 const stale=evaluateQuality(mut('delivery',{ageSec:90000}));
 const multi=evaluateQuality(mut('delivery',{fieldsPresent:900,duplicateKeys:5,ageSec:999999}));
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-data-quality-precondition-awaiting-check',
  qualityGates:QUALITY_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:QUALITY_REASONS,thresholds:THRESHOLDS,
  policy:{dimensions:6,completeness:THRESHOLDS.completeness,validity:THRESHOLDS.validity,
   uniqueness:THRESHOLDS.uniqueness,consistency:THRESHOLDS.consistency,
   accuracy:THRESHOLDS.accuracy,maxAgeSec:THRESHOLDS.maxAgeSec,minScore:THRESHOLDS.minScore,
   collapseRule:'named-not-averaged',zeroDenominatorRule:'named-not-passed'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:QUALITY_RATE_CAP,
   entryCap:ENTRY_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   peekSteps:specs.filter(s=>s.qualityRole==='peek-quality').length,
   checkSteps:specs.filter(s=>s.qualityRole==='check-quality').length,
   allPassed:all.passed,allPeeked:all.peeked,allAvgScore:all.avgScore,
   collapseIncomplete:collapse.incomplete,collapseLowScore:collapse.lowScore,collapsePassed:collapse.passed,
   staleCount:stale.stale,stalePassed:stale.passed,
   multiIncomplete:multi.incomplete,multiDuplicates:multi.duplicates,
   multiStale:multi.stale,multiPassed:multi.passed,
   trueRegistered:0,trueChecks:0,trueCleaned:0,trueFixed:0,trueExecutes:0,
   dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,qualityExecuted:false,trueCleaned:false,trueFixed:false,
  trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationDataQuality(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.entryCap!==104||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.peekSteps!==1||t.checkSteps!==12)e.push('roles');
 if(t.allPassed!==12||t.allPeeked!==1||!(t.allAvgScore>0.99))e.push('all-flow');
 if(t.collapseIncomplete!==1||t.collapseLowScore!==1||t.collapsePassed!==11)e.push('collapse');
 if(t.staleCount!==1||t.stalePassed!==11)e.push('stale');
 if(t.multiIncomplete!==1||t.multiDuplicates!==1||t.multiStale!==1||t.multiPassed!==11)e.push('multi');
 if(s.policy?.dimensions!==6||s.policy?.maxAgeSec!==86400||s.policy?.collapseRule!=='named-not-averaged')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.traceFingerprint))e.push('fingerprint-distinct');
 if(s.qualityGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueChecks!==0||t.trueCleaned!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.qualityExecuted!==false||s.trueCleaned!==false||s.trueFixed!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-passed');
  if(!f.valid||f.passed!==12||f.peeked!==1||f.qualityExecuted!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-scene');
  if(g('incomplete-named').incomplete!==1||g('incomplete-named').passed!==11)e.push('incomplete-scene');
  if(g('completeness-boundary-ok').passed!==12)e.push('boundary-scene');
  if(g('invalid-values-named').invalidValues!==1)e.push('validity-scene');
  if(g('duplicates-named').duplicates!==1||g('duplicate-boundary-ok').passed!==12)e.push('unique-scene');
  if(g('inconsistent-named').inconsistent!==1)e.push('consistency-scene');
  if(g('stale-named').stale!==1||g('age-boundary-ok').passed!==12)e.push('stale-scene');
  if(g('inaccurate-named').inaccurate!==1)e.push('accuracy-scene');
  if(g('collapse-not-averaged').incomplete!==1||g('collapse-not-averaged').lowScore!==1)e.push('collapse-scene');
  if(g('zero-denominator-named').zeroDenominator!==1)e.push('zero-scene');
  if(g('query-peek-only').peeked!==1||g('query-peek-only').passed!==0)e.push('peek-scene');
  if(g('multi-fault-named').incomplete!==1||g('multi-fault-named').duplicates!==1)e.push('multi-scene');
  if(g('james-summary').valid!==true||g('james-summary').passed!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').passed!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('average-claim-blocked').invalid?.some(x=>x==='average-claim-blocked'))e.push('average-named');
  if(!g('entries-over-cap-blocked').invalid?.some(x=>x.startsWith('entries-over-cap')))e.push('cap-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','step-unknown-blocked','measure-negative-blocked','measure-invalid-blocked','measure-over-fields-blocked','measure-over-keys-blocked','entries-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','average-claim-blocked','sample-claim-blocked','stale-claim-blocked','duplicate-claim-blocked','auto-clean-claim-blocked','fix-in-place-claim-blocked','summary-as-quality-claim-blocked','skip-dimensions-claim-blocked','safety-claim-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-clean-blocked','fix-in-place-blocked','claim-cleaned-blocked','claim-closed-blocked','ref-reuse-different-entries-blocked','summary-with-entries-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=30+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--clean','--fix','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真清洗不就地修复不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationDataQuality();const errs=validateRegistrationDataQuality(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-data-quality-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-data-quality-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记数据质量(一页,未发送)\n\n13单登记数据质量:席只认liudi-s4与指挥官、James只汇总,只读query只窥探、写步12逐单六维校验,完整率/有效率/一致率/准确率不低于99%,重复键率不高于千分之一,数据年龄不超86400秒,质量分六维等权合成不低于99%、一维塌方具名不被平均掩盖,量测分母为零具名不算合格,平均掩盖/抽样代替/过期可接受/重复可接受/自动清洗/就地修复/汇总冒充质量/跳过维度宣称整拒,载荷白名单7字段,条目上限104,夜里离线挂队。真登记0、真清洗0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。数据质量齐≠已清洗≠已修复≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
