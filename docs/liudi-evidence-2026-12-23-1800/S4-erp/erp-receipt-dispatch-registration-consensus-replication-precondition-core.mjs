// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记领导选举(leaderElectionSpecs真调用取规格分区依赖与可领导角色)+登记查询闸(registrationQueryGate真调用派生逐单状态)+共识复制请求(席位/逐单追加确认应用截断快照读成员变更事件/任期与日志序号/安全宣称) ③输出 13单登记共识复制规格(12字段含复制或只读)+共识复制闸判定(五副本法定人数三确认才提交/旧任期条目不能靠数副本直接提交须本任期条目带提交/应用不超提交水位且按序/已提交条目不可截断冲突尾段才可截/落后副本快照安装追平/线性一致读须领导法定人数确认陈旧读不冒充/成员变更须新旧配置双法定人数/分区少数派不能提交) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真复制不真提交不真应用,共识复制齐≠已复制≠已提交≠已应用≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:领导选举只判谁当领导与任期栅栏、分布式锁租约只判排他共享、两阶段提交只判投票决策与入疑、恰好一次只判消费去重——13单登记共识复制面无一处实算:条目几副本确认才算提交、旧任期条目能不能靠数副本直接提交、应用能不能跑到提交水位前面、冲突日志截断能不能截已提交段、落后副本靠快照怎样追平、陈旧副本读能不能冒充线性一致、成员变更新旧配置怎样双法定人数、分区少数派能不能提交。同名件施工前文件0、开关账「ERP回执链派单登记共识」命中0。本包真调用上游leaderElectionSpecs与registrationQueryGate派生状态,不复制选举/登记/查询判定、不改上游本体、不真复制不真提交。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {leaderElectionSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-leader-election-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,EVENT_CAP=65,REPLICATION_RATE_CAP=10,REPLICAS=5,QUORUM=3;
export const REPLICATION_ACTIONS=['append','ack','apply','truncate','snapshot-install','read','membership','new-term'];
export const REPLICATION_REASONS=['replication-check','commit-check','catchup-check','read-check','commander-order'];
export const SAFETY_CLAIMS=['quorum-commit-required','minority-can-commit','commit-previous-term-by-count','apply-before-commit-ok','truncate-committed-ok','stale-read-linearizable','single-replica-durable'];
export const READ_MODES=['linearizable','stale-ok'];
// 复制角色:只读query不进复制日志,其余写步进共识复制
export const REPLICATION_ROLE=s=>s==='query'?'read-only':'replicated';
export const REPLICATION_GATES=['共识复制席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','五副本法定人数三条目含领导共三副本确认才可推进提交水位','旧任期条目不能靠数副本直接提交须本任期条目提交时一并带提交','日志序号连续追加缺口与同序号异任期冲突具名拒绝','应用水位不超提交水位且按序应用超前与跳序具名拒绝','已提交条目不可截断只有未提交冲突尾段可截断重写','落后副本快照安装追平快照序号不旧于已应用水位','线性一致读须领导加法定人数确认且读序号不超提交水位陈旧读具名不冒充','成员变更联合共识须旧配置与新配置双法定人数才生效','分区少数派凑不满法定人数条目不得提交','事件集未知单动作非法序号任期非法只读步追加时间倒退整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体单次事件上限65限速10夜里离线挂队不真复制不产生ack不删原件不覆盖'];
export function consensusReplicationSpecs(){
 return leaderElectionSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,electionFingerprint:s.fingerprint,
  replicationRole:REPLICATION_ROLE(s.step),
  fingerprint:sha('reg-consensus-replication:'+s.step+':'+s.fingerprint+':'+REPLICATION_ROLE(s.step))}));}
// 纯判定:事件序列=>逐事件结果。提交规则:条目确认副本数含领导>=3且条目任期==当前任期
// 才可直接推进提交水位,旧任期条目随本任期条目一并提交;应用<=提交;截断不碰已提交
export function evaluateReplication(events=[]){
 const state=new Map();
 const st=step=>{if(!state.has(step))state.set(step,{term:0,leader:null,entries:new Map(),
  commitIndex:0,appliedIndex:0});return state.get(step);};
 const out=[];let appends=0,acks=0,commitsAdvanced=0,applied=0,truncated=0,snapshots=0,
  readsServed=0,staleReads=0,membershipChanges=0,denied=0;
 const tryCommit=s=>{let best=s.commitIndex;
  for(const [idx,e] of [...s.entries.entries()].sort((a,b)=>a[0]-b[0])){
   if(idx<=s.commitIndex)continue;
   let contiguous=true;for(let i=s.commitIndex+1;i<=idx;i++)if(!s.entries.has(i)){contiguous=false;break;}
   if(contiguous&&e.acks.size>=QUORUM&&e.term===s.term)best=Math.max(best,idx);}
  if(best>s.commitIndex){s.commitIndex=best;commitsAdvanced++;return true;}return false;};
 for(const e of events){
  const s=st(e.step),term=e.term??s.term;
  const push=(result,extra={})=>out.push({step:e.step,node:e.node,action:e.action,
   index:e.index??null,result,commitIndex:s.commitIndex,appliedIndex:s.appliedIndex,...extra});
  if(e.action==='new-term'){
   if(term<=s.term){denied++;push('new-term-denied-not-higher');continue;}
   s.term=term;s.leader=e.node;push('new-term-recorded');continue;}
  if(e.action==='append'){
   const entryTerm=e.entryTerm??term;
   if(term<s.term){denied++;push('append-denied-stale-term');continue;}
   if(s.entries.has(e.index)){
    if(s.entries.get(e.index).term===entryTerm){push('append-duplicate-counted-once');continue;}
    denied++;push('append-denied-index-conflict');continue;}
   const maxIdx=s.entries.size?Math.max(...s.entries.keys()):0;
   if(e.index!==maxIdx+1){denied++;push('append-denied-log-gap');continue;}
   if(term>s.term)s.term=term;
   s.leader=e.node;s.entries.set(e.index,{term:entryTerm,acks:new Set([e.node])});appends++;
   push('appended');continue;}
  if(e.action==='ack'){
   const entry=s.entries.get(e.index);
   if(!entry){denied++;push('ack-denied-unknown-entry');continue;}
   if(entry.acks.has(e.node)){push('ack-duplicate-counted-once');continue;}
   entry.acks.add(e.node);acks++;
   const advanced=tryCommit(s);
   push(advanced?'ack-commit-advanced':'ack-recorded',{ackCount:entry.acks.size});continue;}
  if(e.action==='apply'){
   if(e.index>s.commitIndex){denied++;push('apply-denied-beyond-commit');continue;}
   if(e.index<=s.appliedIndex){push('apply-duplicate-counted-once');continue;}
   if(e.index!==s.appliedIndex+1){denied++;push('apply-denied-out-of-order');continue;}
   s.appliedIndex=e.index;applied++;push('applied');continue;}
  if(e.action==='truncate'){
   if(e.index<=s.commitIndex){denied++;push('truncate-denied-committed');continue;}
   let removed=0;for(const idx of [...s.entries.keys()])if(idx>=e.index){s.entries.delete(idx);removed++;}
   if(!removed){denied++;push('truncate-denied-nothing-to-truncate');continue;}
   truncated+=removed;push('truncated',{removed});continue;}
  if(e.action==='snapshot-install'){
   if(e.index<=s.appliedIndex){denied++;push('snapshot-denied-stale');continue;}
   s.commitIndex=Math.max(s.commitIndex,e.index);s.appliedIndex=e.index;snapshots++;
   push('snapshot-installed');continue;}
  if(e.action==='read'){
   const mode=e.mode||'linearizable';
   if(mode==='stale-ok'){staleReads++;push('read-served-stale');continue;}
   if(!s.leader||e.node!==s.leader){denied++;push('read-denied-not-leader');continue;}
   if(!e.quorumConfirmed){denied++;push('read-denied-no-quorum-confirm');continue;}
   if((e.index??s.commitIndex)>s.commitIndex){denied++;push('read-denied-beyond-commit');continue;}
   readsServed++;push('read-served-linearizable');continue;}
  if(e.action==='membership'){
   const oldQ=Math.floor((e.oldSize??REPLICAS)/2)+1,newQ=Math.floor((e.newSize??REPLICAS)/2)+1;
   if((e.oldAcks??0)<oldQ||(e.newAcks??0)<newQ){denied++;push('membership-denied-no-joint-quorum');continue;}
   membershipChanges++;push('membership-changed');continue;}
  denied++;push('denied-unknown-action');}
 const finals=[...state.entries()].map(([step,s])=>({step,term:s.term,leader:s.leader,
  entries:s.entries.size,commitIndex:s.commitIndex,appliedIndex:s.appliedIndex}));
 return {events:out,appends,acks,commitsAdvanced,applied,truncated,snapshots,readsServed,
  staleReads,membershipChanges,denied,finals,
  commitByStep:Object.fromEntries(finals.map(f=>[f.step,f.commitIndex])),
  appliedByStep:Object.fromEntries(finals.map(f=>[f.step,f.appliedIndex]))};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-consensus-replication',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-replication',queryRef:'replication-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationConsensusReplicationGate(input={}){
 const invalid=[];const specs=consensusReplicationSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.replication||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('replication-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const events=x.type==='check'?(x.events||[]):[];
 if(x.type==='summary'&&x.events&&x.events.length)invalid.push('summary-with-events');
 if((x.callCount??1)>REPLICATION_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.replicateNow)invalid.push('true-replicate-blocked');
 if(x.commitNow)invalid.push('true-commit-blocked');
 if(x.applyNow)invalid.push('true-apply-blocked');
 if(x.snapshotNow)invalid.push('true-snapshot-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('replication-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-replication-blocked');
 if(x.safetyClaim&&!SAFETY_CLAIMS.includes(x.safetyClaim))
  invalid.push('safety-claim-invalid:'+x.safetyClaim);
 if(x.safetyClaim==='minority-can-commit')invalid.push('minority-commit-claim-blocked');
 if(x.safetyClaim==='commit-previous-term-by-count')invalid.push('previous-term-count-claim-blocked');
 if(x.safetyClaim==='apply-before-commit-ok')invalid.push('apply-before-commit-claim-blocked');
 if(x.safetyClaim==='truncate-committed-ok')invalid.push('truncate-committed-claim-blocked');
 if(x.safetyClaim==='stale-read-linearizable')invalid.push('stale-read-linearizable-claim-blocked');
 if(x.safetyClaim==='single-replica-durable')invalid.push('single-replica-durable-claim-blocked');
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!REPLICATION_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.replicationRef)invalid.push('replication-ref-missing');}
 if(events.length>EVENT_CAP)invalid.push('event-over-cap:'+events.length);
 let prevAt=-Infinity;
 for(const e of events){
  if(!byStep[e.step]){invalid.push('event-step-unknown:'+e.step);continue;}
  if(!e.node||typeof e.node!=='string')invalid.push('event-node-missing:'+e.step);
  if(!REPLICATION_ACTIONS.includes(e.action))invalid.push('event-action-invalid:'+e.step+':'+e.action);
  if(['append','truncate','membership'].includes(e.action)&&byStep[e.step].replicationRole==='read-only')
   invalid.push('readonly-step-replication:'+e.step);
  if(['append','ack','apply','truncate','snapshot-install'].includes(e.action)
   &&(!Number.isInteger(e.index)||e.index<1))invalid.push('index-invalid:'+e.step+':'+e.index);
  if(e.term!==undefined&&(!Number.isInteger(e.term)||e.term<1))invalid.push('term-invalid:'+e.step+':'+e.term);
  if(e.entryTerm!==undefined&&(!Number.isInteger(e.entryTerm)||e.entryTerm<1))
   invalid.push('entry-term-invalid:'+e.step+':'+e.entryTerm);
  if(e.action==='read'&&e.mode!==undefined&&!READ_MODES.includes(e.mode))
   invalid.push('read-mode-invalid:'+e.step+':'+e.mode);
  for(const f of ['oldSize','newSize','oldAcks','newAcks'])
   if(e[f]!==undefined&&(!Number.isInteger(e[f])||e[f]<0))invalid.push('membership-field-invalid:'+e.step+':'+f);
  const at=e.atSec??0;
  if(typeof at!=='number'||at<0)invalid.push('event-time-invalid:'+e.step);
  else if(at<prevAt)invalid.push('event-time-regression:'+e.step);
  prevAt=Math.max(prevAt,at);}
 let duplicate=0;
 const sig=v=>JSON.stringify(v||[]);
 if(x.priorReplicationRef&&x.replicationRef&&x.priorReplicationRef===x.replicationRef){
  if(x.priorEvents&&sig(x.priorEvents)!==sig(events))invalid.push('replication-ref-reuse-different-events');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={events:[],appends:0,acks:0,commitsAdvanced:0,applied:0,truncated:0,snapshots:0,
  readsServed:0,staleReads:0,membershipChanges:0,denied:0,finals:[]};
 if(valid&&!queuedNight&&x.type==='check')ev=evaluateReplication(events);
 const validFinal=invalid.length===0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?events.length:0,reason:validFinal?(x.reason||null):null,
  results:validFinal?ev.events:[],appends:validFinal?ev.appends:0,acks:validFinal?ev.acks:0,
  commitsAdvanced:validFinal?ev.commitsAdvanced:0,appliedEntries:validFinal?ev.applied:0,
  truncated:validFinal?ev.truncated:0,snapshots:validFinal?ev.snapshots:0,
  readsServed:validFinal?ev.readsServed:0,staleReads:validFinal?ev.staleReads:0,
  membershipChanges:validFinal?ev.membershipChanges:0,denied:validFinal?ev.denied:0,
  finals:validFinal?ev.finals:[],
  duplicate:validFinal?duplicate:0,eventCount:validFinal?events.length:0,
  totalSlips:13,expectedReceipts:483,
  partialReplication:validFinal&&events.length>0&&new Set(events.map(e=>e.step)).size<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  replicationExecuted:false,trueCommitted:false,trueApplied:false,executed:false,registered:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=consensusReplicationSpecs().map(s=>s.step);
const REPLICATED=consensusReplicationSpecs().filter(s=>s.replicationRole==='replicated').map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const E=(step,node,action='append',extra={})=>({step,node,action,term:1,index:1,...extra});
const commitOne=(step,idx=1,term=1)=>[E(step,'node-a','append',{index:idx,term}),
 E(step,'v1','ack',{index:idx,term}),E(step,'v2','ack',{index:idx,term})];
const ALL_COMMIT=REPLICATED.flatMap(st=>commitOne(st));
const X=(extra={})=>({replication:{actor:'liudi-s4',type:'check',purpose:'reg-replication',
 events:ALL_COMMIT,reason:'replication-check',replicationRef:'replication-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationConsensusReplicationGate(input)});
 return [S('all-commit',X()),
  S('single-commit-apply',X({events:[...commitOne('audit'),E('audit','node-a','apply',{index:1})]})),
  S('minority-no-commit',X({events:[E('audit','node-a'),E('audit','v1','ack',{index:1})],
   reason:'commit-check',safetyClaim:'quorum-commit-required'})),
  S('previous-term-not-by-count',X({events:[E('audit','node-a','append',{index:1,term:1}),
   E('audit','node-b','new-term',{term:2,index:undefined}),
   E('audit','v1','ack',{index:1,term:2}),E('audit','v2','ack',{index:1,term:2})],
   reason:'commit-check'})),
  S('previous-term-indirect-commit',X({events:[E('audit','node-a','append',{index:1,term:1}),
   E('audit','v1','ack',{index:1,term:1}),
   E('audit','node-b','append',{index:2,term:2,entryTerm:2}),
   E('audit','v1','ack',{index:2,term:2}),E('audit','v2','ack',{index:2,term:2})],
   reason:'commit-check'})),
  S('apply-beyond-commit-denied',X({events:[E('audit','node-a'),E('audit','node-a','apply',{index:1})]})),
  S('apply-out-of-order-denied',X({events:[...commitOne('audit',1),...commitOne('audit',2),
   E('audit','node-a','apply',{index:2})]})),
  S('truncate-conflict-tail',X({events:[...commitOne('audit',1),
   E('audit','node-a','append',{index:2,term:1}),E('audit','node-a','append',{index:3,term:1}),
   E('audit','node-b','truncate',{index:2,term:2}),
   E('audit','node-b','append',{index:2,term:2,entryTerm:2})],reason:'catchup-check'})),
  S('truncate-committed-denied',X({events:[...commitOne('audit',1),
   E('audit','node-b','truncate',{index:1,term:2})],reason:'catchup-check'})),
  S('snapshot-catchup',X({events:[E('audit','v9','snapshot-install',{index:10}),
   E('audit','v9','apply',{index:11})],reason:'catchup-check'})),
  S('snapshot-stale-denied',X({events:[...commitOne('audit',1),E('audit','node-a','apply',{index:1}),
   E('audit','v9','snapshot-install',{index:1})],reason:'catchup-check'})),
  S('linearizable-read',X({events:[...commitOne('audit',1),
   E('audit','node-a','read',{index:1,mode:'linearizable',quorumConfirmed:true})],reason:'read-check'})),
  S('read-no-quorum-denied',X({events:[...commitOne('audit',1),
   E('audit','node-a','read',{index:1,mode:'linearizable'})],reason:'read-check'})),
  S('stale-read-named',X({events:[E('audit','v1','read',{index:1,mode:'stale-ok'})],reason:'read-check'})),
  S('membership-joint-quorum',X({events:[E('audit','node-a','membership',
   {index:undefined,oldSize:5,newSize:5,oldAcks:3,newAcks:3})]})),
  S('membership-no-joint-denied',X({events:[E('audit','node-a','membership',
   {index:undefined,oldSize:5,newSize:5,oldAcks:3,newAcks:2})]})),
  S('append-gap-denied',X({events:[E('audit','node-a','append',{index:3})]})),
  S('append-duplicate-once',X({events:[E('audit','node-a'),E('audit','node-a')]})),
  S('commander-summary',{replication:{actor:'commander',type:'summary',purpose:'reg-replication'}}),
  S('james-summary',{replication:{actor:'james',type:'summary',purpose:'reg-replication'}}),
  S('operator-summary',{replication:{actor:'liudi-s4',type:'summary',purpose:'reg-replication'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorReplicationRef:'replication-1',priorEvents:ALL_COMMIT})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('event-step-unknown-blocked',X({events:[E('teleport','node-a')]})),
  S('event-action-invalid-blocked',X({events:[E('audit','node-a','force-commit')]})),
  S('readonly-append-blocked',X({events:[E('query','node-a')]})),
  S('event-node-missing-blocked',X({events:[{step:'audit',action:'append',term:1,index:1}]})),
  S('index-zero-blocked',X({events:[E('audit','node-a','append',{index:0})]})),
  S('index-non-integer-blocked',X({events:[E('audit','node-a','append',{index:1.5})]})),
  S('term-zero-blocked',X({events:[E('audit','node-a','append',{term:0})]})),
  S('entry-term-invalid-blocked',X({events:[E('audit','node-a','append',{entryTerm:0})]})),
  S('read-mode-invalid-blocked',X({events:[E('audit','node-a','read',{mode:'eventual-magic'})]})),
  S('membership-field-invalid-blocked',X({events:[E('audit','node-a','membership',{oldAcks:-1})]})),
  S('time-regression-blocked',X({events:[E('audit','node-a','append',{atSec:10}),
   E('export','node-a','append',{atSec:5})]})),
  S('time-negative-blocked',X({events:[E('audit','node-a','append',{atSec:-1})]})),
  S('event-over-cap-blocked',X({events:Array.from({length:66},()=>E('audit','node-a'))})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({replicationRef:undefined})),
  S('minority-claim-blocked',X({safetyClaim:'minority-can-commit'})),
  S('previous-term-claim-blocked',X({safetyClaim:'commit-previous-term-by-count'})),
  S('apply-before-commit-claim-blocked',X({safetyClaim:'apply-before-commit-ok'})),
  S('truncate-committed-claim-blocked',X({safetyClaim:'truncate-committed-ok'})),
  S('stale-read-claim-blocked',X({safetyClaim:'stale-read-linearizable'})),
  S('single-replica-claim-blocked',X({safetyClaim:'single-replica-durable'})),
  S('safety-claim-invalid-blocked',X({safetyClaim:'magic'})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-replicate-blocked',X({replicateNow:true})),
  S('true-commit-blocked',X({commitNow:true})),
  S('true-apply-blocked',X({applyNow:true})),
  S('true-snapshot-blocked',X({snapshotNow:true})),
  S('claim-committed-blocked',{...X(),claim:'committed'}),
  S('claim-replicated-blocked',{...X(),claim:'replicated'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-events-blocked',X({priorReplicationRef:'replication-1',
   priorEvents:commitOne('audit')})),
  S('summary-with-events-blocked',{replication:{actor:'james',type:'summary',
   purpose:'reg-replication',events:ALL_COMMIT}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{replication:{actor:'liudi-s4',type:'check',
   events:ALL_COMMIT,reason:'replication-check',replicationRef:'replication-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationConsensusReplication(){
 const specs=consensusReplicationSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const all=evaluateReplication(ALL_COMMIT);
 const minority=evaluateReplication([E('audit','node-a'),E('audit','v1','ack',{index:1})]);
 const prevCount=evaluateReplication([E('audit','node-a','append',{index:1,term:1}),
  E('audit','node-b','new-term',{term:2,index:undefined}),
  E('audit','v1','ack',{index:1,term:2}),E('audit','v2','ack',{index:1,term:2})]);
 const indirect=evaluateReplication([E('audit','node-a','append',{index:1,term:1}),
  E('audit','v1','ack',{index:1,term:1}),
  E('audit','node-b','append',{index:2,term:2,entryTerm:2}),
  E('audit','v1','ack',{index:2,term:2}),E('audit','v2','ack',{index:2,term:2})]);
 const trunc=evaluateReplication([...commitOne('audit',1),
  E('audit','node-a','append',{index:2,term:1}),E('audit','node-a','append',{index:3,term:1}),
  E('audit','node-b','truncate',{index:2,term:2}),
  E('audit','node-b','append',{index:2,term:2,entryTerm:2})]);
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-consensus-replication-precondition-awaiting-consensus-replication',
  replicationGates:REPLICATION_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:REPLICATION_REASONS,actions:REPLICATION_ACTIONS,
  policy:{replicas:REPLICAS,quorum:QUORUM,commitRule:'quorum-acks-and-current-term-entry',
   previousTerm:'committed-indirectly-with-current-term-entry',applyRule:'applied-not-beyond-commit-in-order',
   truncateRule:'committed-entries-never-truncated',snapshotRule:'install-when-follower-behind-compaction',
   readRule:'linearizable-needs-leader-quorum-confirm',membershipRule:'joint-consensus-double-quorum',
   minority:'cannot-commit-without-quorum'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:REPLICATION_RATE_CAP,
   eventCap:EVENT_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   replicatedSteps:specs.filter(s=>s.replicationRole==='replicated').length,
   readOnlySteps:specs.filter(s=>s.replicationRole==='read-only').length,
   allAppends:all.appends,allAcks:all.acks,allCommitsAdvanced:all.commitsAdvanced,
   allCommittedSteps:all.finals.filter(f=>f.commitIndex>=1).length,
   minorityCommit:minority.commitByStep.audit||0,minorityAcks:minority.acks,
   prevCountCommit:prevCount.commitByStep.audit||0,prevCountAcks:prevCount.acks,
   indirectCommit:indirect.commitByStep.audit||0,indirectAppends:indirect.appends,
   truncRemoved:trunc.truncated,truncCommit:trunc.commitByStep.audit||0,
   trueRegistered:0,trueReplications:0,trueCommits:0,trueApplies:0,trueExecutes:0,
   dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,replicationExecuted:false,trueCommitted:false,trueApplied:false,
  trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationConsensusReplication(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.eventCap!==65||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.replicatedSteps!==12||t.readOnlySteps!==1)e.push('roles');
 if(t.allAppends!==12||t.allAcks!==24||t.allCommitsAdvanced!==12||t.allCommittedSteps!==12)e.push('all-commit');
 if(t.minorityCommit!==0||t.minorityAcks!==1)e.push('minority');
 if(t.prevCountCommit!==0||t.prevCountAcks!==2)e.push('prev-count');
 if(t.indirectCommit!==2||t.indirectAppends!==2)e.push('indirect');
 if(t.truncRemoved!==2||t.truncCommit!==1)e.push('truncate');
 if(s.policy?.quorum!==3||s.policy?.replicas!==5||s.policy?.commitRule!=='quorum-acks-and-current-term-entry')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.electionFingerprint))e.push('fingerprint-distinct');
 if(s.replicationGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueReplications!==0||t.trueCommits!==0||t.trueApplies!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.replicationExecuted!==false||s.trueCommitted!==false||s.trueApplied!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-commit');
  if(!f.valid||f.appends!==12||f.acks!==24||f.commitsAdvanced!==12||f.trueCommitted!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-scene');
  if(g('single-commit-apply').appliedEntries!==1||g('single-commit-apply').commitsAdvanced!==1)e.push('single-scene');
  if(g('minority-no-commit').commitsAdvanced!==0||g('minority-no-commit').acks!==1)e.push('minority-scene');
  if(g('previous-term-not-by-count').commitsAdvanced!==0||g('previous-term-not-by-count').acks!==2)e.push('prev-count-scene');
  if(g('previous-term-indirect-commit').finals[0].commitIndex!==2)e.push('indirect-scene');
  if(g('apply-beyond-commit-denied').denied!==1||g('apply-beyond-commit-denied').appliedEntries!==0)e.push('apply-beyond-scene');
  if(g('apply-out-of-order-denied').denied!==1)e.push('apply-order-scene');
  if(g('truncate-conflict-tail').truncated!==2)e.push('truncate-scene');
  if(g('truncate-committed-denied').denied!==1||g('truncate-committed-denied').truncated!==0)e.push('truncate-committed-scene');
  if(g('snapshot-catchup').snapshots!==1||g('snapshot-catchup').denied!==1)e.push('snapshot-scene');
  if(g('snapshot-stale-denied').denied!==1||g('snapshot-stale-denied').snapshots!==0)e.push('snapshot-stale-scene');
  if(g('linearizable-read').readsServed!==1)e.push('read-scene');
  if(g('read-no-quorum-denied').denied!==1||g('read-no-quorum-denied').readsServed!==0)e.push('read-quorum-scene');
  if(g('stale-read-named').staleReads!==1||g('stale-read-named').readsServed!==0)e.push('stale-read-scene');
  if(g('membership-joint-quorum').membershipChanges!==1)e.push('membership-scene');
  if(g('membership-no-joint-denied').denied!==1||g('membership-no-joint-denied').membershipChanges!==0)e.push('membership-denied-scene');
  if(g('append-gap-denied').denied!==1||g('append-gap-denied').appends!==0)e.push('gap-scene');
  if(g('append-duplicate-once').appends!==1)e.push('dup-append-scene');
  if(g('james-summary').valid!==true||g('james-summary').appends!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').appends!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('minority-claim-blocked').invalid?.some(x=>x==='minority-commit-claim-blocked'))e.push('minority-named');
  if(!g('readonly-append-blocked').invalid?.some(x=>x.startsWith('readonly-step-replication')))e.push('readonly-named');
  if(!g('index-zero-blocked').invalid?.some(x=>x.startsWith('index-invalid')))e.push('index-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','event-step-unknown-blocked','event-action-invalid-blocked','readonly-append-blocked','event-node-missing-blocked','index-zero-blocked','index-non-integer-blocked','term-zero-blocked','entry-term-invalid-blocked','read-mode-invalid-blocked','membership-field-invalid-blocked','time-regression-blocked','time-negative-blocked','event-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','minority-claim-blocked','previous-term-claim-blocked','apply-before-commit-claim-blocked','truncate-committed-claim-blocked','stale-read-claim-blocked','single-replica-claim-blocked','safety-claim-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-replicate-blocked','true-commit-blocked','true-apply-blocked','true-snapshot-blocked','claim-committed-blocked','claim-replicated-blocked','claim-closed-blocked','ref-reuse-different-events-blocked','summary-with-events-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=26+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--replicate','--commit','--apply','--snapshot','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真复制不真提交不真应用不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationConsensusReplication();const errs=validateRegistrationConsensusReplication(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-consensus-replication-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-consensus-replication-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记共识复制(一页,未发送)\n\n13单登记共识复制:席只认liudi-s4与指挥官、James只汇总,写步12进复制、只读query不进日志,五副本法定人数三确认才提交,旧任期条目不能靠数副本直接提交须本任期条目带提交,应用不超提交水位且按序,已提交不可截断冲突尾段才可截,落后副本快照追平,线性一致读须领导法定人数确认,成员变更新旧双法定人数,分区少数派不能提交,宣称少数派可提交/旧任期靠数副本/应用先于提交/可截已提交/陈旧读线性一致/单副本耐久整拒,载荷白名单7字段,单次事件上限65,夜里离线挂队。真登记0、真复制0、真提交0、真应用0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。共识复制齐≠已复制≠已提交≠已应用≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
