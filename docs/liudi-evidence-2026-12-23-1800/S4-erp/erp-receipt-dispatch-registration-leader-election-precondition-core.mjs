// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记分布式锁租约(lockLeaseSpecs真调用取规格分区依赖与锁模式)+登记查询闸(registrationQueryGate真调用派生逐单状态)+领导选举请求(席位/逐单竞选投票心跳写入下台事件/任期与日志新旧/安全宣称) ③输出 13单登记领导选举规格(12字段含可领导或只跟随)+领导选举闸判定(五投票者法定人数三/一投票者一任期一票/候选日志不旧于投票者才得票/分票与分区少数派无领导/旧领导低任期写入被栅栏挡/高任期发现迫使下台/领导租约内竞选被挡防扰动) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真选举不真写入,领导选举齐≠已选出领导≠已写入≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:分布式锁租约只判排他共享与栅栏令牌、两阶段提交只判投票决策与入疑、Saga只判枢轴补偿、乐观并发只判版本冲突——13单登记领导选举面无一处实算:几票才算当选、分票怎么办、分区少数派能不能自立领导、日志落后的候选能不能当选选上会不会丢已提交、同一投票者同任期能不能投两家、旧领导被隔离醒来低任期写入靠什么挡、领导租约没到期别人竞选扰动怎样挡、发现高任期旧领导下不下台。同名件施工前文件0、开关账「ERP回执链派单登记领导选举」命中0。本包真调用上游lockLeaseSpecs与registrationQueryGate派生状态,不复制锁租约/登记/查询判定、不改上游本体、不真选举不真写入。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {lockLeaseSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-distributed-lock-lease-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,EVENT_CAP=65,ELECTION_RATE_CAP=10,VOTERS=5,QUORUM=3,LEASE_MIN=5,LEASE_MAX=120,LEASE_DEFAULT=30;
export const ELECTION_ACTIONS=['campaign','vote','heartbeat','write','step-down','discover-term'];
export const ELECTION_REASONS=['election-check','split-vote-check','partition-check','fencing-check','commander-order'];
export const SAFETY_CLAIMS=['quorum-required','minority-can-elect','stale-leader-safe','multiple-votes-ok','log-restriction-unneeded','lease-is-proof-forever'];
// 可领导:只读query只跟随,其余写步可竞选领导
export const LEADER_ROLE=s=>s==='query'?'follower-only':'leader-eligible';
export const ELECTION_GATES=['领导选举席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','五投票者法定人数三得票满三才当选分票无多数则无领导等下一任期','分区少数派凑不满法定人数不得自立领导多数派一侧才可选出','一投票者一任期只投一家同任期改投他人具名拒绝','候选日志不旧于投票者才得票日志落后候选逐票具名拒绝防丢已提交','任期单调递增低任期竞选投票心跳具名陈旧拒绝','旧领导低任期写入被任期栅栏挡只认现任领导未过期租约写入','领导租约未到期他人竞选具名拒绝防扰动到期后才可新一轮竞选','发现更高任期现任领导立即下台不恋栈','心跳只认现任领导同任期续租过期心跳具名租约已失','事件集未知单动作非法任期日志非法只读步竞选时间倒退整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体单次事件上限65限速10夜里离线挂队不真选举不产生ack不删原件不覆盖'];
export function leaderElectionSpecs(){
 return lockLeaseSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,lockFingerprint:s.fingerprint,
  leaderRole:LEADER_ROLE(s.step),
  fingerprint:sha('reg-leader-election:'+s.step+':'+s.fingerprint+':'+LEADER_ROLE(s.step))}));}
// 纯判定:事件序列=>逐事件结果。任期栅栏:低任期写入具名stale-fenced;
// 日志限制:候选(logTerm,logIndex)不旧于投票者才得票;法定人数3/5
export function evaluateElection(events=[]){
 const state=new Map();
 const st=step=>{if(!state.has(step))state.set(step,{term:0,leader:null,leaderTerm:0,leaseExpiry:-1,
  voted:new Map(),votes:new Map(),candidates:new Map()});return state.get(step);};
 const out=[];let campaigns=0,votesGranted=0,votesDenied=0,leadersElected=0,heartbeats=0,
  writesAccepted=0,writesRejected=0,staleFenced=0,stepDowns=0,denied=0;
 const logCmp=(a,b)=>a[0]!==b[0]?a[0]-b[0]:a[1]-b[1];
 for(const e of events){
  const s=st(e.step),at=e.atSec??0,lease=e.leaseSec??LEASE_DEFAULT,term=e.term;
  const push=(result,extra={})=>out.push({step:e.step,node:e.node,action:e.action,term,result,...extra});
  const leaderActive=s.leader&&s.leaseExpiry>at;
  if(e.action==='campaign'){
   campaigns++;
   if(term<s.term){denied++;push('campaign-denied-stale-term');continue;}
   if(leaderActive&&s.leader!==e.node){denied++;push('campaign-denied-leader-lease-active');continue;}
   if(term>s.term){if(s.leader&&s.leaderTerm<term){s.leader=null;stepDowns++;}s.term=term;}
   s.candidates.set(term+':'+e.node,[e.logTerm??0,e.logIndex??0]);
   push('campaign-open');continue;}
  if(e.action==='vote'){
   if(term<s.term){votesDenied++;denied++;push('vote-denied-stale-term');continue;}
   if(term>s.term){if(s.leader&&s.leaderTerm<term){s.leader=null;stepDowns++;}s.term=term;}
   const vkey=term+':'+e.node,prior=s.voted.get(vkey);
   if(prior&&prior!==e.candidate){votesDenied++;denied++;push('vote-denied-already-voted');continue;}
   const candLog=s.candidates.get(term+':'+e.candidate)||[e.candidateLogTerm??0,e.candidateLogIndex??0];
   const voterLog=[e.voterLogTerm??candLog[0],e.voterLogIndex??candLog[1]];
   if(logCmp(candLog,voterLog)<0){votesDenied++;denied++;push('vote-denied-candidate-log-stale');continue;}
   if(prior===e.candidate){push('vote-duplicate-counted-once');continue;}
   s.voted.set(vkey,e.candidate);
   const key=term+':'+e.candidate;
   if(!s.votes.has(key))s.votes.set(key,new Set());
   s.votes.get(key).add(e.node);votesGranted++;
   const count=s.votes.get(key).size;
   if(count>=QUORUM&&!(s.leader&&s.leaderTerm===term)){
    s.leader=e.candidate;s.leaderTerm=term;s.leaseExpiry=at+lease;leadersElected++;
    push('vote-granted-leader-elected',{votes:count,leader:e.candidate});}
   else push('vote-granted',{votes:count});
   continue;}
  if(e.action==='heartbeat'){
   if(term<s.leaderTerm||(s.leader&&e.node!==s.leader&&term<=s.leaderTerm)){
    denied++;push('heartbeat-rejected-not-leader');continue;}
   if(!s.leader||e.node!==s.leader){denied++;push('heartbeat-rejected-not-leader');continue;}
   if(s.leaseExpiry<=at){s.leader=null;denied++;push('heartbeat-rejected-lease-expired');continue;}
   s.leaseExpiry=at+lease;heartbeats++;push('heartbeat-renewed');continue;}
  if(e.action==='write'){
   if(term<s.leaderTerm){writesRejected++;staleFenced++;push('write-rejected-stale-fenced');}
   else if(!s.leader||e.node!==s.leader||term!==s.leaderTerm){writesRejected++;push('write-rejected-not-leader');}
   else if(s.leaseExpiry<=at){writesRejected++;push('write-rejected-lease-expired');}
   else{writesAccepted++;push('write-accepted');}
   continue;}
  if(e.action==='step-down'){
   if(s.leader&&e.node===s.leader){s.leader=null;stepDowns++;push('stepped-down');}
   else{denied++;push('step-down-denied-not-leader');}
   continue;}
  if(e.action==='discover-term'){
   if(term>s.term){const had=s.leader;s.term=term;
    if(had&&s.leaderTerm<term){s.leader=null;stepDowns++;push('higher-term-leader-stepped-down');}
    else push('higher-term-recorded');}
   else push('term-not-higher');
   continue;}
  denied++;push('denied-unknown-action');}
 const finalLeaders=[...state.entries()].filter(([,s])=>s.leader)
  .map(([step,s])=>({step,leader:s.leader,term:s.leaderTerm,leaseExpiry:s.leaseExpiry}));
 return {events:out,campaigns,votesGranted,votesDenied,leadersElected,heartbeats,
  writesAccepted,writesRejected,staleFenced,stepDowns,denied,
  finalLeaders,finalLeaderCount:finalLeaders.length,
  termByStep:Object.fromEntries([...state.entries()].map(([k,s])=>[k,s.term]))};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-leader-election',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-election',queryRef:'election-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationLeaderElectionGate(input={}){
 const invalid=[];const specs=leaderElectionSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.election||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('election-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const events=x.type==='check'?(x.events||[]):[];
 if(x.type==='summary'&&x.events&&x.events.length)invalid.push('summary-with-events');
 if((x.callCount??1)>ELECTION_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.electNow)invalid.push('true-elect-blocked');
 if(x.leaderNow)invalid.push('true-leader-blocked');
 if(x.writeNow)invalid.push('true-write-blocked');
 if(x.stepDownNow)invalid.push('true-step-down-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('election-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-election-blocked');
 if(x.safetyClaim&&!SAFETY_CLAIMS.includes(x.safetyClaim))
  invalid.push('safety-claim-invalid:'+x.safetyClaim);
 if(x.safetyClaim==='minority-can-elect')invalid.push('minority-elect-claim-blocked');
 if(x.safetyClaim==='stale-leader-safe')invalid.push('stale-leader-safe-claim-blocked');
 if(x.safetyClaim==='multiple-votes-ok')invalid.push('multiple-votes-claim-blocked');
 if(x.safetyClaim==='log-restriction-unneeded')invalid.push('log-restriction-claim-blocked');
 if(x.safetyClaim==='lease-is-proof-forever')invalid.push('lease-forever-claim-blocked');
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!ELECTION_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.electionRef)invalid.push('election-ref-missing');}
 if(events.length>EVENT_CAP)invalid.push('event-over-cap:'+events.length);
 let prevAt=-Infinity;
 for(const e of events){
  if(!byStep[e.step]){invalid.push('event-step-unknown:'+e.step);continue;}
  if(!e.node||typeof e.node!=='string')invalid.push('event-node-missing:'+e.step);
  if(!ELECTION_ACTIONS.includes(e.action))invalid.push('event-action-invalid:'+e.step+':'+e.action);
  if(e.action==='campaign'&&byStep[e.step].leaderRole==='follower-only')
   invalid.push('readonly-step-campaign:'+e.step);
  if(e.action==='vote'&&(!e.candidate||typeof e.candidate!=='string'))
   invalid.push('vote-candidate-missing:'+e.step);
  if(!Number.isInteger(e.term)||e.term<1)invalid.push('term-invalid:'+e.step+':'+e.term);
  for(const f of ['logTerm','logIndex','voterLogTerm','voterLogIndex','candidateLogTerm','candidateLogIndex'])
   if(e[f]!==undefined&&(!Number.isInteger(e[f])||e[f]<0))invalid.push('log-field-invalid:'+e.step+':'+f);
  if(e.leaseSec!==undefined&&(!Number.isInteger(e.leaseSec)||e.leaseSec<LEASE_MIN||e.leaseSec>LEASE_MAX))
   invalid.push('lease-out-of-range:'+e.step+':'+e.leaseSec);
  const at=e.atSec??0;
  if(typeof at!=='number'||at<0)invalid.push('event-time-invalid:'+e.step);
  else if(at<prevAt)invalid.push('event-time-regression:'+e.step);
  prevAt=Math.max(prevAt,at);}
 let duplicate=0;
 const sig=v=>JSON.stringify(v||[]);
 if(x.priorElectionRef&&x.electionRef&&x.priorElectionRef===x.electionRef){
  if(x.priorEvents&&sig(x.priorEvents)!==sig(events))invalid.push('election-ref-reuse-different-events');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={events:[],campaigns:0,votesGranted:0,votesDenied:0,leadersElected:0,heartbeats:0,
  writesAccepted:0,writesRejected:0,staleFenced:0,stepDowns:0,denied:0,finalLeaders:[],finalLeaderCount:0};
 if(valid&&!queuedNight&&x.type==='check')ev=evaluateElection(events);
 const validFinal=invalid.length===0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?events.length:0,reason:validFinal?(x.reason||null):null,
  results:validFinal?ev.events:[],campaigns:validFinal?ev.campaigns:0,
  votesGranted:validFinal?ev.votesGranted:0,votesDenied:validFinal?ev.votesDenied:0,
  leadersElected:validFinal?ev.leadersElected:0,heartbeats:validFinal?ev.heartbeats:0,
  writesAccepted:validFinal?ev.writesAccepted:0,writesRejected:validFinal?ev.writesRejected:0,
  staleFenced:validFinal?ev.staleFenced:0,stepDowns:validFinal?ev.stepDowns:0,
  denied:validFinal?ev.denied:0,finalLeaders:validFinal?ev.finalLeaders:[],
  finalLeaderCount:validFinal?ev.finalLeaderCount:0,
  duplicate:validFinal?duplicate:0,eventCount:validFinal?events.length:0,
  totalSlips:13,expectedReceipts:483,
  partialElection:validFinal&&events.length>0&&new Set(events.map(e=>e.step)).size<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  electionExecuted:false,leaderElected:false,written:false,executed:false,registered:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=leaderElectionSpecs().map(s=>s.step);
const ELIGIBLE=leaderElectionSpecs().filter(s=>s.leaderRole==='leader-eligible').map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const E=(step,node,action='campaign',extra={})=>({step,node,action,term:1,logTerm:1,logIndex:10,...extra});
const elect=(step,cand='node-a',term=1,at=0,extra={})=>[E(step,cand,'campaign',{term,atSec:at,...extra}),
 ...['v1','v2','v3'].map(v=>E(step,v,'vote',{term,atSec:at,candidate:cand,...extra}))];
const ALL_ELECT=ELIGIBLE.flatMap(st=>elect(st));
const X=(extra={})=>({election:{actor:'liudi-s4',type:'check',purpose:'reg-election',
 events:ALL_ELECT,reason:'election-check',electionRef:'election-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationLeaderElectionGate(input)});
 return [S('all-elect',X()),
  S('single-elect',X({events:elect('audit')})),
  S('split-vote-no-leader',X({events:[E('audit','node-a'),E('audit','node-b'),
   E('audit','v1','vote',{candidate:'node-a'}),E('audit','v2','vote',{candidate:'node-a'}),
   E('audit','v3','vote',{candidate:'node-b'}),E('audit','v4','vote',{candidate:'node-b'})],
   reason:'split-vote-check'})),
  S('minority-partition-no-leader',X({events:[E('audit','node-a'),
   E('audit','v1','vote',{candidate:'node-a'}),E('audit','v2','vote',{candidate:'node-a'})],
   reason:'partition-check',safetyClaim:'quorum-required'})),
  S('log-stale-denied',X({events:[E('audit','node-a','campaign',{logTerm:1,logIndex:5}),
   ...['v1','v2','v3'].map(v=>E('audit',v,'vote',{candidate:'node-a',voterLogTerm:2,voterLogIndex:3}))]})),
  S('one-vote-per-term',X({events:[E('audit','node-a'),E('audit','node-b'),
   E('audit','v1','vote',{candidate:'node-a'}),E('audit','v1','vote',{candidate:'node-b'}),
   E('audit','v2','vote',{candidate:'node-a'}),E('audit','v3','vote',{candidate:'node-a'})]})),
  S('stale-leader-fenced',X({events:[...elect('audit','node-a',1,0,{leaseSec:5}),
   ...elect('audit','node-b',2,10),
   E('audit','node-a','write',{term:1,atSec:11}),E('audit','node-b','write',{term:2,atSec:11})],
   reason:'fencing-check'})),
  S('heartbeat-extends-lease',X({events:[...elect('audit','node-a',1,0,{leaseSec:10}),
   E('audit','node-a','heartbeat',{term:1,atSec:8,leaseSec:10}),
   E('audit','node-b','campaign',{term:2,atSec:15})]})),
  S('heartbeat-after-expiry-denied',X({events:[...elect('audit','node-a',1,0,{leaseSec:5}),
   E('audit','node-a','heartbeat',{term:1,atSec:9})]})),
  S('higher-term-step-down',X({events:[...elect('audit','node-a',1,0),
   E('audit','node-b','discover-term',{term:2,atSec:1}),...elect('audit','node-b',2,2)]})),
  S('voluntary-step-down',X({events:[...elect('audit'),E('audit','node-a','step-down',{atSec:1})]})),
  S('write-by-leader',X({events:[...elect('audit'),E('audit','node-a','write',{atSec:1})],
   reason:'fencing-check'})),
  S('write-by-nonleader-rejected',X({events:[...elect('audit'),E('audit','node-b','write',{atSec:1})],
   reason:'fencing-check'})),
  S('commander-summary',{election:{actor:'commander',type:'summary',purpose:'reg-election'}}),
  S('james-summary',{election:{actor:'james',type:'summary',purpose:'reg-election'}}),
  S('operator-summary',{election:{actor:'liudi-s4',type:'summary',purpose:'reg-election'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorElectionRef:'election-1',priorEvents:ALL_ELECT})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('event-step-unknown-blocked',X({events:[E('teleport','node-a')]})),
  S('event-action-invalid-blocked',X({events:[E('audit','node-a','coup')]})),
  S('readonly-campaign-blocked',X({events:[E('query','node-a')]})),
  S('event-node-missing-blocked',X({events:[{step:'audit',action:'campaign',term:1}]})),
  S('vote-candidate-missing-blocked',X({events:[E('audit','v1','vote')]})),
  S('term-zero-blocked',X({events:[E('audit','node-a','campaign',{term:0})]})),
  S('term-non-integer-blocked',X({events:[E('audit','node-a','campaign',{term:1.5})]})),
  S('log-field-invalid-blocked',X({events:[E('audit','node-a','campaign',{logIndex:-1})]})),
  S('lease-too-small-blocked',X({events:elect('audit','node-a',1,0,{leaseSec:1})})),
  S('lease-too-large-blocked',X({events:elect('audit','node-a',1,0,{leaseSec:3600})})),
  S('time-regression-blocked',X({events:[E('audit','node-a','campaign',{atSec:10}),
   E('export','node-a','campaign',{atSec:5})]})),
  S('time-negative-blocked',X({events:[E('audit','node-a','campaign',{atSec:-1})]})),
  S('event-over-cap-blocked',X({events:Array.from({length:66},()=>E('audit','node-a'))})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({electionRef:undefined})),
  S('minority-claim-blocked',X({safetyClaim:'minority-can-elect'})),
  S('stale-leader-safe-claim-blocked',X({safetyClaim:'stale-leader-safe'})),
  S('multiple-votes-claim-blocked',X({safetyClaim:'multiple-votes-ok'})),
  S('log-restriction-claim-blocked',X({safetyClaim:'log-restriction-unneeded'})),
  S('lease-forever-claim-blocked',X({safetyClaim:'lease-is-proof-forever'})),
  S('safety-claim-invalid-blocked',X({safetyClaim:'magic'})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-elect-blocked',X({electNow:true})),
  S('true-leader-blocked',X({leaderNow:true})),
  S('true-write-blocked',X({writeNow:true})),
  S('true-step-down-blocked',X({stepDownNow:true})),
  S('claim-leader-blocked',{...X(),claim:'leader-elected'}),
  S('claim-written-blocked',{...X(),claim:'written'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-events-blocked',X({priorElectionRef:'election-1',
   priorEvents:elect('audit')})),
  S('summary-with-events-blocked',{election:{actor:'james',type:'summary',
   purpose:'reg-election',events:ALL_ELECT}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{election:{actor:'liudi-s4',type:'check',
   events:ALL_ELECT,reason:'election-check',electionRef:'election-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationLeaderElection(){
 const specs=leaderElectionSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const all=evaluateElection(ALL_ELECT);
 const split=evaluateElection([E('audit','node-a'),E('audit','node-b'),
  E('audit','v1','vote',{candidate:'node-a'}),E('audit','v2','vote',{candidate:'node-a'}),
  E('audit','v3','vote',{candidate:'node-b'}),E('audit','v4','vote',{candidate:'node-b'})]);
 const minority=evaluateElection([E('audit','node-a'),
  E('audit','v1','vote',{candidate:'node-a'}),E('audit','v2','vote',{candidate:'node-a'})]);
 const stale=evaluateElection([...elect('audit','node-a',1,0,{leaseSec:5}),
  ...elect('audit','node-b',2,10),
  E('audit','node-a','write',{term:1,atSec:11}),E('audit','node-b','write',{term:2,atSec:11})]);
 const logStale=evaluateElection([E('audit','node-a','campaign',{logTerm:1,logIndex:5}),
  ...['v1','v2','v3'].map(v=>E('audit',v,'vote',{candidate:'node-a',voterLogTerm:2,voterLogIndex:3}))]);
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-leader-election-precondition-awaiting-leader-election',
  electionGates:ELECTION_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:ELECTION_REASONS,actions:ELECTION_ACTIONS,
  policy:{voters:VOTERS,quorum:QUORUM,leaseRangeSec:[LEASE_MIN,LEASE_MAX],leaseDefaultSec:LEASE_DEFAULT,
   voteRule:'one-vote-per-voter-per-term',logRestriction:'candidate-log-not-older-than-voter',
   staleWrite:'rejected-by-term-fencing',minority:'cannot-elect-without-quorum',
   higherTerm:'incumbent-steps-down',disruptiveCampaign:'blocked-during-leader-lease'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:ELECTION_RATE_CAP,
   eventCap:EVENT_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   eligibleSteps:specs.filter(s=>s.leaderRole==='leader-eligible').length,
   followerOnlySteps:specs.filter(s=>s.leaderRole==='follower-only').length,
   allCampaigns:all.campaigns,allVotes:all.votesGranted,allLeaders:all.leadersElected,
   allFinalLeaders:all.finalLeaderCount,
   splitVotes:split.votesGranted,splitLeaders:split.leadersElected,
   minorityVotes:minority.votesGranted,minorityLeaders:minority.leadersElected,
   staleLeaders:stale.leadersElected,staleFenced:stale.staleFenced,
   staleWritesAccepted:stale.writesAccepted,staleWritesRejected:stale.writesRejected,
   staleTerm:stale.termByStep.audit,
   logStaleVotesDenied:logStale.votesDenied,logStaleLeaders:logStale.leadersElected,
   trueRegistered:0,trueElections:0,trueLeaders:0,trueWrites:0,trueExecutes:0,
   dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,electionExecuted:false,leaderElected:false,written:false,
  trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationLeaderElection(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.eventCap!==65||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.eligibleSteps!==12||t.followerOnlySteps!==1)e.push('roles');
 if(t.allCampaigns!==12||t.allVotes!==36||t.allLeaders!==12||t.allFinalLeaders!==12)e.push('all-elect');
 if(t.splitVotes!==4||t.splitLeaders!==0)e.push('split');
 if(t.minorityVotes!==2||t.minorityLeaders!==0)e.push('minority');
 if(t.staleLeaders!==2||t.staleFenced!==1||t.staleWritesAccepted!==1||t.staleWritesRejected!==1||t.staleTerm!==2)e.push('stale-fencing');
 if(t.logStaleVotesDenied!==3||t.logStaleLeaders!==0)e.push('log-stale');
 if(s.policy?.quorum!==3||s.policy?.voters!==5||s.policy?.voteRule!=='one-vote-per-voter-per-term')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.lockFingerprint))e.push('fingerprint-distinct');
 if(s.electionGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueElections!==0||t.trueLeaders!==0||t.trueWrites!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.electionExecuted!==false||s.leaderElected!==false||s.written!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-elect');
  if(!f.valid||f.leadersElected!==12||f.finalLeaderCount!==12||f.leaderElected!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-scene');
  if(g('single-elect').leadersElected!==1||g('single-elect').votesGranted!==3)e.push('single-scene');
  if(g('split-vote-no-leader').leadersElected!==0||g('split-vote-no-leader').votesGranted!==4)e.push('split-scene');
  if(g('minority-partition-no-leader').leadersElected!==0)e.push('minority-scene');
  if(g('log-stale-denied').votesDenied!==3||g('log-stale-denied').leadersElected!==0)e.push('log-stale-scene');
  if(g('one-vote-per-term').votesDenied!==1||g('one-vote-per-term').leadersElected!==1)e.push('one-vote-scene');
  const sf=g('stale-leader-fenced');
  if(sf.staleFenced!==1||sf.writesAccepted!==1||sf.writesRejected!==1)e.push('fenced-scene');
  if(g('heartbeat-extends-lease').heartbeats!==1||g('heartbeat-extends-lease').denied!==1)e.push('heartbeat-scene');
  if(g('heartbeat-after-expiry-denied').results.at(-1).result!=='heartbeat-rejected-lease-expired')e.push('heartbeat-expired-scene');
  if(g('higher-term-step-down').stepDowns!==1||g('higher-term-step-down').finalLeaderCount!==1)e.push('higher-term-scene');
  if(g('voluntary-step-down').stepDowns!==1||g('voluntary-step-down').finalLeaderCount!==0)e.push('step-down-scene');
  if(g('write-by-leader').writesAccepted!==1)e.push('write-scene');
  if(g('write-by-nonleader-rejected').writesRejected!==1)e.push('nonleader-write-scene');
  if(g('james-summary').valid!==true||g('james-summary').leadersElected!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').leadersElected!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('minority-claim-blocked').invalid?.some(x=>x==='minority-elect-claim-blocked'))e.push('minority-named');
  if(!g('readonly-campaign-blocked').invalid?.some(x=>x.startsWith('readonly-step-campaign')))e.push('readonly-named');
  if(!g('lease-too-large-blocked').invalid?.some(x=>x.startsWith('lease-out-of-range')))e.push('lease-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','event-step-unknown-blocked','event-action-invalid-blocked','readonly-campaign-blocked','event-node-missing-blocked','vote-candidate-missing-blocked','term-zero-blocked','term-non-integer-blocked','log-field-invalid-blocked','lease-too-small-blocked','lease-too-large-blocked','time-regression-blocked','time-negative-blocked','event-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','minority-claim-blocked','stale-leader-safe-claim-blocked','multiple-votes-claim-blocked','log-restriction-claim-blocked','lease-forever-claim-blocked','safety-claim-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-elect-blocked','true-leader-blocked','true-write-blocked','true-step-down-blocked','claim-leader-blocked','claim-written-blocked','claim-closed-blocked','ref-reuse-different-events-blocked','summary-with-events-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=21+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--elect','--leader','--write','--step-down','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真选举不真写入不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationLeaderElection();const errs=validateRegistrationLeaderElection(s);
 if(process.argv.includes('--write-status')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-leader-election-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-leader-election-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记领导选举(一页,未发送)\n\n13单登记领导选举:席只认liudi-s4与指挥官、James只汇总,写步12可竞选、只读query只跟随,五投票者法定人数三,分票与分区少数派无领导,一投票者一任期一票,候选日志不旧于投票者才得票,旧领导低任期写入被任期栅栏挡,领导租约内竞选被挡,发现高任期现任下台,宣称少数派可当选/旧领导安全/可多投/日志限制不需要/租约永久证明整拒,载荷白名单7字段,单次事件上限65,夜里离线挂队。真登记0、真选举0、真领导0、真写入0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。领导选举齐≠已选出领导≠已写入≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
