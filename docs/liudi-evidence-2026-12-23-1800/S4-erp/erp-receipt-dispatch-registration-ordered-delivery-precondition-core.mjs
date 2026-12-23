// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记重试退避(retrySpecs真调用取规格层与依赖)+登记查询闸(registrationQueryGate真调用派生逐单状态)+有序交付请求(席位/到达条目单号分区序号/各分区水位声明/缓冲上限/跳缺口批准) ③输出 13单登记有序交付规格(12字段含分区名)+有序闸判定(只保分区内有序不宣称全局序/水位后连续序号才交付/乱序进缓冲缺口阻塞后续/重复投递去重/迟到水位后拒绝/缓冲溢出整拒/跳缺口只认指挥官批准) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加不点亮不删除不真交付不真缓冲不真执行,有序齐≠已交付≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:死信只判耗尽毒消息落点与重投、重试退避只判单请求节奏、幂等键只判同键重放、取消传播只判闭包阻止启动——13单登记有序交付面无一处实算:同分区消息乱序到达谁先交付、序号缺口时后续是阻塞还是跳过交付、水位怎样推进、重复投递怎样去重不重复交付、迟到消息水位已过还能不能补交付、乱序缓冲装多少溢出怎样挡、一分区缺口会不会拖死其他分区、跳过缺口谁批准、能不能宣称全局有序。同名件施工前文件0、开关账「ERP回执链派单登记有序」命中0。本包真调用上游retrySpecs与registrationQueryGate派生状态,不复制重试/登记/查询判定、不改上游本体、不真交付不真缓冲。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {retrySpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-retry-backoff-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,ARRIVAL_CAP=26,ORDER_RATE_CAP=10;
export const BUFFER_CAP_DEFAULT=8,BUFFER_CAP_MAX=16,GAP_ALERT=3;
export const ORDER_REASONS=['in-order-delivery','gap-check','watermark-advance','commander-order','replay-check'];
export const partitionOf=s=>s.layer||'control';
export const ORDER_GATES=['有序席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','只保分区内有序宣称全局有序整拒分区由层派生控制单归control分区','水位后连续序号才交付乱序到达进缓冲不越缺口交付','序号缺口阻塞本分区后续不拖其他分区缺口达3告警','重复投递同分区同序号去重不重复交付同序号异单冲突整拒','迟到序号不大于水位拒绝补交付计数不冒充已交付','乱序缓冲上限默认8最大16溢出整拒不静默丢弃','跳过缺口只认指挥官批准附独立信跳后水位推进具名','水位声明只认已知分区非负整数未知分区整拒','有序载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体','单次到达上限26条限速10次提案夜里离线挂队不交付不缓冲','不真交付不真缓冲不真执行不产生ack不删原件不覆盖'];
export function orderedDeliverySpecs(){
 return retrySpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:partitionOf(s),retryFingerprint:s.fingerprint,
  bufferCap:BUFFER_CAP_DEFAULT,
  fingerprint:sha('reg-ordered:'+s.step+':'+s.fingerprint)}));}
// 纯判定:逐分区按水位推进连续序号,乱序缓冲,重复去重,迟到拒绝,缺口计数
export function evaluateOrdered({arrivals=[],watermarks={},bufferCap=BUFFER_CAP_DEFAULT,skipGap=false}={}){
 const specs=orderedDeliverySpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 const parts={};
 for(const a of arrivals){const s=byStep[a.step];if(!s)continue;const p=s.partition;
  parts[p]=parts[p]||{partition:p,watermark:watermarks[p]??0,seen:new Map(),duplicates:0,late:0};
  const P=parts[p];
  if(a.seqNo<=P.watermark){P.late++;continue;}
  if(P.seen.has(a.seqNo)){P.duplicates++;continue;}
  P.seen.set(a.seqNo,a.step);}
 const partitions=Object.values(parts).sort((x,y)=>x.partition<y.partition?-1:1).map(P=>{
  let next=P.watermark+1;const delivered=[];
  while(P.seen.has(next)){delivered.push({step:P.seen.get(next),seqNo:next});P.seen.delete(next);next++;}
  let skipped=0;
  if(skipGap&&P.seen.size){const min=Math.min(...P.seen.keys());
   if(min>next){skipped=min-next;next=min;
    while(P.seen.has(next)){delivered.push({step:P.seen.get(next),seqNo:next});P.seen.delete(next);next++;}}}
  const buffered=[...P.seen.entries()].sort((a,b)=>a[0]-b[0]).map(([seqNo,step])=>({step,seqNo}));
  const gap=buffered.length?buffered[0].seqNo-next:0;
  return {partition:P.partition,watermarkBefore:P.watermark,watermarkAfter:next-1,
   delivered,buffered,gap,skipped,duplicates:P.duplicates,late:P.late,
   overflow:buffered.length>bufferCap};});
 const sum=f=>partitions.reduce((a,p)=>a+f(p),0);
 return {partitions,plan:partitions.flatMap(p=>p.delivered.map(d=>p.partition+':'+d.seqNo+':'+d.step)),
  planSize:sum(p=>p.delivered.length),buffered:sum(p=>p.buffered.length),
  duplicates:sum(p=>p.duplicates),late:sum(p=>p.late),skipped:sum(p=>p.skipped),
  maxGap:partitions.reduce((a,p)=>Math.max(a,p.gap),0),
  overflowPartitions:partitions.filter(p=>p.overflow).map(p=>p.partition),
  alert:partitions.some(p=>p.gap>=GAP_ALERT)};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-ordered-delivery',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-ordered',queryRef:'ordered-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationOrderedDeliveryGate(input={}){
 const invalid=[];const specs=orderedDeliverySpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 const knownPartitions=new Set(specs.map(s=>s.partition));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.ordered||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('ordered-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const arrivals=x.type==='check'?(x.arrivals||[]):[];
 if(x.type==='summary'&&x.arrivals&&x.arrivals.length)invalid.push('summary-with-arrivals');
 if((x.callCount??1)>ORDER_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.deliverNow)invalid.push('true-deliver-blocked');
 if(x.bufferNow)invalid.push('true-buffer-blocked');
 if(x.execute)invalid.push('true-execute-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('ordered-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-ordered-blocked');
 if(x.orderScope&&x.orderScope!=='per-partition')invalid.push('global-order-not-guaranteed:'+x.orderScope);
 const bufferCap=x.bufferCap??BUFFER_CAP_DEFAULT;
 if(!Number.isInteger(bufferCap)||bufferCap<1||bufferCap>BUFFER_CAP_MAX)
  invalid.push('buffer-cap-invalid:'+x.bufferCap);
 const watermarks=x.watermarks||{};
 for(const [p,w] of Object.entries(watermarks)){
  if(!knownPartitions.has(p))invalid.push('watermark-partition-unknown:'+p);
  else if(!Number.isInteger(w)||w<0)invalid.push('watermark-invalid:'+p+':'+w);}
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!ORDER_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.orderedRef)invalid.push('ordered-ref-missing');
  if(!arrivals.length)invalid.push('arrivals-empty');}
 if(arrivals.length>ARRIVAL_CAP)invalid.push('arrival-over-cap:'+arrivals.length);
 let matched=0;const seqOwner=new Map();
 for(const a of arrivals){
  if(!a||typeof a!=='object'){invalid.push('arrival-not-object');continue;}
  for(const k of CRED)if(k in a)invalid.push('credential-key:'+k);
  if(!byStep[a.step]){invalid.push('arrival-step-unknown:'+a.step);continue;}
  matched++;
  if(!Number.isInteger(a.seqNo)||a.seqNo<1)invalid.push('seq-no-invalid:'+a.step+':'+a.seqNo);
  else{const key=byStep[a.step].partition+':'+a.seqNo;
   if(seqOwner.has(key)&&seqOwner.get(key)!==a.step)
    invalid.push('seq-collision:'+key+':'+seqOwner.get(key)+'-vs-'+a.step);
   seqOwner.set(key,a.step);}}
 // 跳缺口:只认指挥官批准附独立信
 if(x.type==='check'&&x.skipGap){
  if(x.actor!=='commander')invalid.push('skip-gap-commander-only:'+x.actor);
  if(x.approval!=='approve')invalid.push('skip-gap-approval-missing');
  if(!x.approvalRef)invalid.push('skip-gap-ref-missing');
  if(x.approvalRef&&x.approvalRef===x.orderedRef)invalid.push('skip-gap-ref-reuse');}
 // 重复判定:同引用同到达集幂等,异参复用整拒
 let duplicate=0;
 const sig=es=>JSON.stringify((es||[]).map(a=>a.step+':'+a.seqNo).sort());
 if(x.priorOrderedRef&&x.orderedRef&&x.priorOrderedRef===x.orderedRef){
  if(x.priorArrivals&&sig(x.priorArrivals)!==sig(arrivals))
   invalid.push('ordered-ref-reuse-different-arrivals');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 // 缓冲溢出:先试算,溢出分区整拒不静默丢
 let ev={partitions:[],plan:[],planSize:0,buffered:0,duplicates:0,late:0,skipped:0,
  maxGap:0,overflowPartitions:[],alert:false};
 if(!invalid.length&&x.type==='check'){
  ev=evaluateOrdered({arrivals,watermarks,bufferCap,skipGap:!!x.skipGap});
  for(const p of ev.overflowPartitions)invalid.push('buffer-overflow:'+p);}
 const valid=invalid.length===0;
 if(!valid||queuedNight||x.type!=='check')
  ev={partitions:[],plan:[],planSize:0,buffered:0,duplicates:0,late:0,skipped:0,
   maxGap:0,overflowPartitions:[],alert:false};
 return {valid,invalid:[...new Set(invalid)],actor:valid?x.actor:null,type:x.type||null,
  matched:valid?matched:0,reason:valid?(x.reason||null):null,
  partitions:valid?ev.partitions:[],plan:valid?ev.plan:[],
  duplicate:valid?duplicate:0,wouldDeliver:ev.planSize,wouldBuffer:ev.buffered,
  wouldDuplicates:ev.duplicates,wouldLate:ev.late,wouldSkip:ev.skipped,
  maxGap:ev.maxGap,alert:ev.alert,
  stepCount:ev.planSize,totalSlips:13,expectedReceipts:483,
  partialOrdered:ev.planSize>0&&ev.planSize<13,
  queued:valid&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  delivered:false,bufferedPersisted:false,executed:false,registered:false,dispatched:0,counted:0,
  closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,trueLedgerConnected:false,
  deleted:false,executable:false};}
const ALL=orderedDeliverySpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const inOrder=ids=>{const c={};const by=Object.fromEntries(orderedDeliverySpecs().map(x=>[x.step,x]));return ids.map(step=>{const p=by[step].partition;c[p]=(c[p]||0)+1;return{step,seqNo:c[p]};});};
const X=(extra={})=>({ordered:{actor:'liudi-s4',type:'check',purpose:'reg-ordered',
 arrivals:[{step:'dispatch',seqNo:1},{step:'delivery',seqNo:1}],
 reason:'in-order-delivery',orderedRef:'ordered-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationOrderedDeliveryGate(input)});
 return [S('all-partitions-first',X({arrivals:inOrder(ALL)})),
  S('first-two-in-order',X()),
  S('control-sequence-123',X({arrivals:[{step:'dispatch',seqNo:1},
   {step:'reconciliation',seqNo:2},{step:'close-check',seqNo:3}]})),
  S('control-out-of-order-buffered',X({arrivals:[{step:'reconciliation',seqNo:2}]})),
  S('gap-then-fill',X({arrivals:[{step:'dispatch',seqNo:2},{step:'dispatch',seqNo:1},
   {step:'dispatch',seqNo:3}]})),
  S('gap-blocks-later',X({arrivals:[{step:'dispatch',seqNo:1},{step:'dispatch',seqNo:3},
   {step:'dispatch',seqNo:4}]})),
  S('gap-isolated-other-partition',X({arrivals:[{step:'dispatch',seqNo:3},
   {step:'delivery',seqNo:1},{step:'arrival',seqNo:1}]})),
  S('duplicate-redelivery-deduped',X({arrivals:[{step:'dispatch',seqNo:1},
   {step:'dispatch',seqNo:1},{step:'dispatch',seqNo:2}]})),
  S('late-after-watermark',X({watermarks:{control:5},
   arrivals:[{step:'dispatch',seqNo:5},{step:'dispatch',seqNo:6}]})),
  S('watermark-advance',X({watermarks:{control:2,delivery:0},
   arrivals:[{step:'dispatch',seqNo:3},{step:'delivery',seqNo:1}]})),
  S('gap-alert-three',X({arrivals:[{step:'dispatch',seqNo:4}]})),
  S('skip-gap-commander-approved',X({actor:'commander',reason:'commander-order',
   skipGap:true,approval:'approve',approvalRef:'CMD-X',
   arrivals:[{step:'dispatch',seqNo:3},{step:'dispatch',seqNo:4}]})),
  S('buffer-cap-boundary',X({bufferCap:2,arrivals:[{step:'dispatch',seqNo:3},
   {step:'dispatch',seqNo:4}]})),
  S('commander-summary',{ordered:{actor:'commander',type:'summary',purpose:'reg-ordered'}}),
  S('james-summary',{ordered:{actor:'james',type:'summary',purpose:'reg-ordered'}}),
  S('operator-summary',{ordered:{actor:'liudi-s4',type:'summary',purpose:'reg-ordered'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorOrderedRef:'ordered-1',
   priorArrivals:[{step:'dispatch',seqNo:1},{step:'delivery',seqNo:1}]})),
  S('per-partition-scope',X({orderScope:'per-partition'})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('partial-three',X({arrivals:inOrder(['archive','query','export'])})),
  S('replay-check-reason',X({reason:'replay-check'})),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('arrivals-empty-blocked',X({arrivals:[]})),
  S('arrival-unknown-blocked',X({arrivals:[{step:'teleport',seqNo:1}]})),
  S('seq-zero-blocked',X({arrivals:[{step:'dispatch',seqNo:0}]})),
  S('seq-negative-blocked',X({arrivals:[{step:'dispatch',seqNo:-1}]})),
  S('seq-fraction-blocked',X({arrivals:[{step:'dispatch',seqNo:1.5}]})),
  S('seq-collision-blocked',X({arrivals:[{step:'dispatch',seqNo:1},
   {step:'reconciliation',seqNo:1}]})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({orderedRef:undefined})),
  S('global-order-blocked',X({orderScope:'global'})),
  S('buffer-cap-zero-blocked',X({bufferCap:0})),
  S('buffer-cap-over-blocked',X({bufferCap:17})),
  S('buffer-cap-fraction-blocked',X({bufferCap:2.5})),
  S('buffer-overflow-blocked',X({bufferCap:2,arrivals:[{step:'dispatch',seqNo:3},
   {step:'dispatch',seqNo:4},{step:'dispatch',seqNo:5}]})),
  S('watermark-unknown-partition-blocked',X({watermarks:{teleport:1}})),
  S('watermark-negative-blocked',X({watermarks:{control:-1}})),
  S('watermark-fraction-blocked',X({watermarks:{control:1.5}})),
  S('skip-gap-operator-blocked',X({skipGap:true,approval:'approve',approvalRef:'CMD-X',
   arrivals:[{step:'dispatch',seqNo:3}]})),
  S('skip-gap-no-approval-blocked',X({actor:'commander',skipGap:true,
   arrivals:[{step:'dispatch',seqNo:3}]})),
  S('skip-gap-ref-reuse-blocked',X({actor:'commander',skipGap:true,approval:'approve',
   approvalRef:'ordered-1',arrivals:[{step:'dispatch',seqNo:3}]})),
  S('arrival-over-cap-blocked',X({arrivals:Array.from({length:27},
   (_,i)=>({step:'dispatch',seqNo:i+1}))})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-deliver-blocked',X({deliverNow:true})),
  S('true-buffer-blocked',X({bufferNow:true})),
  S('true-execute-blocked',X({execute:true})),
  S('claim-delivered-blocked',{...X(),claim:'delivered'}),
  S('claim-ordered-blocked',{...X(),claim:'ordered'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-arrivals-blocked',X({priorOrderedRef:'ordered-1',
   priorArrivals:[{step:'archive',seqNo:1}]})),
  S('summary-with-arrivals-blocked',{ordered:{actor:'james',type:'summary',
   purpose:'reg-ordered',arrivals:[{step:'dispatch',seqNo:1}]}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{ordered:{actor:'liudi-s4',type:'check',
   arrivals:[{step:'dispatch',seqNo:1}],reason:'in-order-delivery',orderedRef:'ordered-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('arrival-credential-blocked',X({arrivals:[{step:'dispatch',seqNo:1,secret:'x'}]})),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationOrderedDelivery(){
 const specs=orderedDeliverySpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const full=evaluateOrdered({arrivals:inOrder(ALL)});
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-ordered-delivery-precondition-awaiting-ordered-delivery',
  orderGates:ORDER_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:ORDER_REASONS,
  policy:{bufferCapDefault:BUFFER_CAP_DEFAULT,bufferCapMax:BUFFER_CAP_MAX,gapAlert:GAP_ALERT,
   arrivalCap:ARRIVAL_CAP},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:ORDER_RATE_CAP,
   arrivalCap:ARRIVAL_CAP,bufferCapDefault:BUFFER_CAP_DEFAULT,bufferCapMax:BUFFER_CAP_MAX,
   gapAlert:GAP_ALERT,
   dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   fullDeliver:full.planSize,fullBuffer:full.buffered,fullDuplicates:full.duplicates,
   fullLate:full.late,fullMaxGap:full.maxGap,fullAlert:full.alert,
   trueRegistered:0,trueDeliveries:0,trueBuffers:0,trueExecutes:0,dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,delivered:false,bufferedPersisted:false,trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationOrderedDelivery(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.arrivalCap!==26||t.bufferCapDefault!==8||t.bufferCapMax!==16||t.gapAlert!==3||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.fullDeliver!==13||t.fullBuffer!==0||t.fullDuplicates!==0||t.fullLate!==0||t.fullMaxGap!==0||t.fullAlert!==false)e.push('full');
 if(s.policy?.bufferCapDefault!==8||s.policy?.bufferCapMax!==16||s.policy?.gapAlert!==3||s.policy?.arrivalCap!==26)e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.retryFingerprint))e.push('fingerprint-distinct');
 if(s.orderGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueDeliveries!==0||t.trueBuffers!==0||t.trueExecutes!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.delivered!==false||s.bufferedPersisted!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==71)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-partitions-first');
  if(!f.valid||f.wouldDeliver!==13||f.wouldBuffer!==0||f.alert!==false||f.delivered!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-first');
  if(g('first-two-in-order').plan?.join()!=='control:1:dispatch,delivery:1:delivery')e.push('first-two');
  if(g('control-sequence-123').wouldDeliver!==3||g('control-sequence-123').partitions?.[0]?.watermarkAfter!==3)e.push('control-seq');
  const o=g('control-out-of-order-buffered');
  if(!o.valid||o.wouldDeliver!==0||o.wouldBuffer!==1||o.maxGap!==1)e.push('out-of-order');
  if(g('gap-then-fill').wouldDeliver!==3||g('gap-then-fill').wouldBuffer!==0)e.push('gap-fill');
  const b=g('gap-blocks-later');
  if(b.wouldDeliver!==1||b.wouldBuffer!==2||b.maxGap!==1)e.push('gap-blocks');
  const iso=g('gap-isolated-other-partition');
  if(iso.wouldDeliver!==2||iso.wouldBuffer!==1)e.push('gap-isolated');
  const d=g('duplicate-redelivery-deduped');
  if(d.wouldDeliver!==2||d.wouldDuplicates!==1)e.push('duplicate-dedup');
  const late=g('late-after-watermark');
  if(late.wouldDeliver!==1||late.wouldLate!==1)e.push('late');
  if(g('watermark-advance').wouldDeliver!==2)e.push('watermark-advance');
  if(g('gap-alert-three').alert!==true||g('gap-alert-three').maxGap!==3)e.push('gap-alert');
  const sk=g('skip-gap-commander-approved');
  if(!sk.valid||sk.wouldDeliver!==2||sk.wouldSkip!==2||sk.delivered!==false)e.push('skip-gap');
  if(g('buffer-cap-boundary').valid!==true||g('buffer-cap-boundary').wouldBuffer!==2)e.push('buffer-boundary');
  if(g('james-summary').valid!==true||g('james-summary').wouldDeliver!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').wouldDeliver!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('seq-collision-blocked').invalid?.some(x=>x==='seq-collision:control:1:dispatch-vs-reconciliation'))e.push('collision-named');
  if(!g('buffer-overflow-blocked').invalid?.some(x=>x==='buffer-overflow:control'))e.push('overflow-named');
  if(!g('global-order-blocked').invalid?.some(x=>x==='global-order-not-guaranteed:global'))e.push('global-named');
  if(!g('watermark-unknown-partition-blocked').invalid?.some(x=>x==='watermark-partition-unknown:teleport'))e.push('watermark-named');
  for(const n of ['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','arrivals-empty-blocked','arrival-unknown-blocked','seq-zero-blocked','seq-negative-blocked','seq-fraction-blocked','seq-collision-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','global-order-blocked','buffer-cap-zero-blocked','buffer-cap-over-blocked','buffer-cap-fraction-blocked','buffer-overflow-blocked','watermark-unknown-partition-blocked','watermark-negative-blocked','watermark-fraction-blocked','skip-gap-operator-blocked','skip-gap-no-approval-blocked','skip-gap-ref-reuse-blocked','arrival-over-cap-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-deliver-blocked','true-buffer-blocked','true-execute-blocked','claim-delivered-blocked','claim-ordered-blocked','claim-closed-blocked','ref-reuse-different-arrivals-blocked','summary-with-arrivals-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','arrival-credential-blocked','upstream-invalid-blocked'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--deliver','--buffer','--skip-gap','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真交付不真缓冲不真跳缺口不真执行不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationOrderedDelivery();const errs=validateRegistrationOrderedDelivery(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-ordered-delivery-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-ordered-delivery-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记有序交付(一页,未发送)\n\n13单登记有序交付:有序席只认liudi-s4与指挥官、James只汇总,只保分区内有序不宣称全局序(分区由层派生,控制单归control分区共11分区),水位后连续序号才交付、乱序进缓冲不越缺口、缺口阻塞本分区不拖其他分区且缺口达3告警,重复投递去重、同序号异单冲突整拒,迟到水位后拒绝补交付,缓冲上限默认8最大16溢出整拒,跳缺口只认指挥官批准附独立信,载荷白名单7字段不带凭证与载荷本体,单次到达上限26条,夜里离线挂队。真登记0、真交付0、真缓冲0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。有序齐≠已交付≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
