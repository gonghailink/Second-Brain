// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记共识复制(consensusReplicationSpecs真调用取规格分区依赖与复制角色)+登记查询闸(registrationQueryGate真调用派生逐单状态)+分片路由请求(席位/逐单分片键与路由表版本与呈递分片/宕机分片集/安全宣称) ③输出 13单登记分片路由规格(12字段含单分片或散射)+分片路由闸判定(一致性哈希虚拟节点定分片同键同片/写无分片键整拒不广播/路由表版本钉版陈旧与未来整拒/呈递分片不对版具名误路由/目标分片宕机fail-closed不静默改道/只读query散射全分片宕机部分结果具名不冒充完整/热点分片具名/扩容一致性哈希只搬迁入新片的键取模重哈希大搬家具名) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真路由不真扩容不真迁移,分片路由齐≠已路由≠已扩容≠已迁移≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:分片传输只判字节切块重组、共识复制只判副本法定人数提交、领导选举只判谁当领导、有序交付只判分区序号水位——13单登记分片路由面无一处实算:分片键怎样定到哪个分片、同键会不会漂移、写没带分片键能不能广播全分片、路由表旧版会不会误路由、目标分片宕机能不能静默改道别片、跨分片查询一分片宕机部分结果能不能冒充完整、热点键打爆一分片怎样具名、扩容加分片要搬多少键。同名件施工前文件0、开关账「ERP回执链派单登记分片路由」命中0。本包真调用上游consensusReplicationSpecs与registrationQueryGate派生状态,不复制共识/登记/查询判定、不改上游本体、不真路由不真迁移。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {consensusReplicationSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-consensus-replication-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const pos=s=>parseInt(createHash('sha256').update(s).digest('hex').slice(0,8),16);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,REQUEST_CAP=52,ROUTING_RATE_CAP=10,SHARDS=4,VNODES=32,TABLE_VERSION=2,HOT_SHARE=0.6;
export const ROUTING_REASONS=['routing-check','affinity-check','scatter-check','migration-check','commander-order'];
export const SAFETY_CLAIMS=['consistent-hash-minimal-movement','fail-closed-on-shard-down','silent-reroute-ok','stale-table-ok','broadcast-write-ok','instant-reshard-no-migration','partial-as-complete','modulo-rehash-minimal','hot-shard-ignore'];
export const ROUTE_MODES=['single','scatter'];
// 路由角色:只读query可散射全分片,其余写步单分片定点
export const ROUTING_ROLE=s=>s==='query'?'scatter':'single-shard';
export const SHARD_ROUTING_GATES=['分片路由席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','一致性哈希每分片32虚拟节点分片键定分片同键同片亲和稳定','写步无分片键整拒不广播全分片只读query无键才可散射','路由表版本钉版v2陈旧版与未来版整拒防误路由','呈递分片与实算不对版具名误路由拒绝不将就','目标分片宕机fail-closed具名拒绝不静默改道别分片','只读query散射全分片一分片宕机部分结果具名不冒充完整','热点分片单批占比超六成具名披露不假装均衡','扩容一致性哈希只搬迁入新分片的键取模重哈希大搬家具名','扩容须迁移计划双读过渡宣称即时扩容无迁移整拒','请求集未知单键类型非法呈递分片越界版本非法散射写步时间倒退整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体单次请求上限52限速10夜里离线挂队不真路由不产生ack不删原件不覆盖'];
export function shardRoutingSpecs(){
 return consensusReplicationSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,consensusFingerprint:s.fingerprint,
  routingRole:ROUTING_ROLE(s.step),
  fingerprint:sha('reg-shard-routing:'+s.step+':'+s.fingerprint+':'+ROUTING_ROLE(s.step))}));}
// 一致性哈希环:每分片VNODES虚拟节点,键落环上顺时针首个虚拟节点的分片
const ringCache=new Map();
function ring(shardCount){
 if(!ringCache.has(shardCount)){const r=[];
  for(let s=0;s<shardCount;s++)for(let v=0;v<VNODES;v++)r.push([pos(`shard-${s}-vnode-${v}`),s]);
  r.sort((a,b)=>a[0]-b[0]);ringCache.set(shardCount,r);}
 return ringCache.get(shardCount);}
export function shardForKey(key,shardCount=SHARDS){
 const p=pos('key:'+key);
 for(const [rp,s] of ring(shardCount))if(rp>=p)return s;
 return ring(shardCount)[0][1];}
// 扩容搬迁实算:一致性哈希 vs 取模,同批键各搬多少
export function migrationPlan(keys,fromShards=SHARDS,toShards=SHARDS+1){
 const moved=keys.filter(k=>shardForKey(k,fromShards)!==shardForKey(k,toShards));
 const moduloMoved=keys.filter(k=>pos('key:'+k)%fromShards!==pos('key:'+k)%toShards);
 return {keys:keys.length,fromShards,toShards,moved:moved.length,movedKeys:moved,
  moduloMoved:moduloMoved.length};}
// 纯判定:路由请求序列=>逐请求结果。写定点单分片,query散射;宕机不改道
export function evaluateRouting(requests=[],downShards=[]){
 const down=new Set(downShards);const specs=shardRoutingSpecs();
 const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 const out=[];let routed=0,denied=0,scattered=0,partial=0;
 const distribution=Array(SHARDS).fill(0);
 for(const r of requests){
  const spec=byStep[r.step];const version=r.tableVersion??TABLE_VERSION;
  const push=(result,extra={})=>out.push({step:r.step,shardKey:r.shardKey??null,result,...extra});
  if(version<TABLE_VERSION){denied++;push('route-denied-stale-table',{tableVersion:version});continue;}
  if(version>TABLE_VERSION){denied++;push('route-denied-future-table',{tableVersion:version});continue;}
  const scatter=r.mode==='scatter'||(spec.routingRole==='scatter'&&!r.shardKey);
  if(scatter){
   const targets=[...Array(SHARDS).keys()].filter(s=>!down.has(s));
   scattered++;
   if(targets.length<SHARDS){partial++;push('scatter-partial-shard-down',{targets,down:[...down]});}
   else push('scatter-all-shards',{targets});
   continue;}
  if(!r.shardKey){denied++;push('route-denied-missing-shard-key');continue;}
  const shard=shardForKey(r.shardKey);
  if(r.claimedShard!==undefined&&r.claimedShard!==shard){
   denied++;push('route-denied-misroute',{shard,claimedShard:r.claimedShard});continue;}
  if(down.has(shard)){denied++;push('route-denied-shard-down-fail-closed',{shard});continue;}
  distribution[shard]++;routed++;push('routed',{shard});}
 const maxShare=routed?Math.max(...distribution)/routed:0;
 const hotShard=routed>=10&&maxShare>HOT_SHARE?distribution.indexOf(Math.max(...distribution)):null;
 return {requests:out,routed,denied,scattered,partial,distribution,
  maxShare:Number(maxShare.toFixed(4)),hotShard};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-shard-routing',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-routing',queryRef:'routing-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationShardRoutingGate(input={}){
 const invalid=[];const specs=shardRoutingSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.routing||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('routing-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const requests=x.type==='check'?(x.requests||[]):[];
 if(x.type==='summary'&&x.requests&&x.requests.length)invalid.push('summary-with-requests');
 if((x.callCount??1)>ROUTING_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.routeNow)invalid.push('true-route-blocked');
 if(x.reshardNow)invalid.push('true-reshard-blocked');
 if(x.migrateNow)invalid.push('true-migrate-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('routing-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-routing-blocked');
 if(x.safetyClaim&&!SAFETY_CLAIMS.includes(x.safetyClaim))
  invalid.push('safety-claim-invalid:'+x.safetyClaim);
 if(x.safetyClaim==='silent-reroute-ok')invalid.push('silent-reroute-claim-blocked');
 if(x.safetyClaim==='stale-table-ok')invalid.push('stale-table-claim-blocked');
 if(x.safetyClaim==='broadcast-write-ok')invalid.push('broadcast-write-claim-blocked');
 if(x.safetyClaim==='instant-reshard-no-migration')invalid.push('instant-reshard-claim-blocked');
 if(x.safetyClaim==='partial-as-complete')invalid.push('partial-as-complete-claim-blocked');
 if(x.safetyClaim==='modulo-rehash-minimal')invalid.push('modulo-minimal-claim-blocked');
 if(x.safetyClaim==='hot-shard-ignore')invalid.push('hot-shard-ignore-claim-blocked');
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!ROUTING_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.routingRef)invalid.push('routing-ref-missing');}
 if(requests.length>REQUEST_CAP)invalid.push('request-over-cap:'+requests.length);
 const downShards=x.downShards||[];
 if(!Array.isArray(downShards))invalid.push('down-shards-invalid');
 else{for(const d of downShards)
   if(!Number.isInteger(d)||d<0||d>=SHARDS)invalid.push('down-shard-invalid:'+d);
  if(new Set(downShards).size!==downShards.length)invalid.push('down-shard-duplicate');}
 let prevAt=-Infinity;
 for(const r of requests){
  if(!byStep[r.step]){invalid.push('request-step-unknown:'+r.step);continue;}
  if(r.shardKey!==undefined&&r.shardKey!==null&&(typeof r.shardKey!=='string'||!r.shardKey))
   invalid.push('shard-key-invalid:'+r.step);
  if(r.tableVersion!==undefined&&(!Number.isInteger(r.tableVersion)||r.tableVersion<1))
   invalid.push('table-version-invalid:'+r.step+':'+r.tableVersion);
  if(r.claimedShard!==undefined&&(!Number.isInteger(r.claimedShard)||r.claimedShard<0||r.claimedShard>=SHARDS))
   invalid.push('claimed-shard-invalid:'+r.step+':'+r.claimedShard);
  if(r.mode!==undefined&&!ROUTE_MODES.includes(r.mode))
   invalid.push('route-mode-invalid:'+r.step+':'+r.mode);
  if(r.mode==='scatter'&&byStep[r.step].routingRole!=='scatter')
   invalid.push('scatter-write-step:'+r.step);
  const at=r.atSec??0;
  if(typeof at!=='number'||at<0)invalid.push('request-time-invalid:'+r.step);
  else if(at<prevAt)invalid.push('request-time-regression:'+r.step);
  prevAt=Math.max(prevAt,at);}
 let duplicate=0;
 const sig=v=>JSON.stringify(v||[]);
 if(x.priorRoutingRef&&x.routingRef&&x.priorRoutingRef===x.routingRef){
  if(x.priorRequests&&sig(x.priorRequests)!==sig(requests))invalid.push('routing-ref-reuse-different-requests');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={requests:[],routed:0,denied:0,scattered:0,partial:0,distribution:Array(SHARDS).fill(0),maxShare:0,hotShard:null};
 if(valid&&!queuedNight&&x.type==='check')ev=evaluateRouting(requests,downShards);
 const validFinal=invalid.length===0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?requests.length:0,reason:validFinal?(x.reason||null):null,
  results:validFinal?ev.requests:[],routed:validFinal?ev.routed:0,denied:validFinal?ev.denied:0,
  scattered:validFinal?ev.scattered:0,partial:validFinal?ev.partial:0,
  distribution:validFinal?ev.distribution:Array(SHARDS).fill(0),
  maxShare:validFinal?ev.maxShare:0,hotShard:validFinal?ev.hotShard:null,
  duplicate:validFinal?duplicate:0,requestCount:validFinal?requests.length:0,
  totalSlips:13,expectedReceipts:483,
  partialRouting:validFinal&&requests.length>0&&new Set(requests.map(r=>r.step)).size<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  routingExecuted:false,trueResharded:false,trueMigrated:false,executed:false,registered:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=shardRoutingSpecs().map(s=>s.step);
const SINGLE=shardRoutingSpecs().filter(s=>s.routingRole==='single-shard').map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const R=(step,extra={})=>({step,shardKey:step,tableVersion:TABLE_VERSION,...extra});
const ALL_ROUTE=SINGLE.map(st=>R(st));
const X=(extra={})=>({routing:{actor:'liudi-s4',type:'check',purpose:'reg-routing',
 requests:ALL_ROUTE,reason:'routing-check',routingRef:'routing-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationShardRoutingGate(input)});
 return [S('all-route',X()),
  S('affinity-same-key',X({requests:[R('audit',{shardKey:'acct-1'}),R('export',{shardKey:'acct-1'}),
   R('import',{shardKey:'acct-1'})],reason:'affinity-check'})),
  S('scatter-query',X({requests:[{step:'query',tableVersion:TABLE_VERSION}],reason:'scatter-check'})),
  S('scatter-partial-down',X({requests:[{step:'query',tableVersion:TABLE_VERSION}],
   downShards:[1],reason:'scatter-check'})),
  S('query-single-key',X({requests:[R('query',{shardKey:'acct-9'})],reason:'scatter-check'})),
  S('missing-key-write-denied',X({requests:[{step:'audit',tableVersion:TABLE_VERSION}]})),
  S('stale-table-denied',X({requests:[R('audit',{tableVersion:1})]})),
  S('future-table-denied',X({requests:[R('audit',{tableVersion:3})]})),
  S('misroute-claimed-denied',X({requests:[R('audit',{claimedShard:(shardForKey('audit')+1)%SHARDS})]})),
  S('claimed-correct',X({requests:[R('audit',{claimedShard:shardForKey('audit')})]})),
  S('shard-down-fail-closed',X({requests:[R('audit')],downShards:[shardForKey('audit')],
   safetyClaim:'fail-closed-on-shard-down'})),
  S('shard-down-other-routes',X({requests:[R('audit')],downShards:[(shardForKey('audit')+1)%SHARDS]})),
  S('hot-shard-named',X({requests:Array.from({length:12},()=>R('audit',{shardKey:'hot-acct'})),
   reason:'affinity-check'})),
  S('migration-claim-valid',X({reason:'migration-check',
   safetyClaim:'consistent-hash-minimal-movement'})),
  S('commander-summary',{routing:{actor:'commander',type:'summary',purpose:'reg-routing'}}),
  S('james-summary',{routing:{actor:'james',type:'summary',purpose:'reg-routing'}}),
  S('operator-summary',{routing:{actor:'liudi-s4',type:'summary',purpose:'reg-routing'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorRoutingRef:'routing-1',priorRequests:ALL_ROUTE})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('request-step-unknown-blocked',X({requests:[R('teleport')]})),
  S('shard-key-invalid-blocked',X({requests:[R('audit',{shardKey:42})]})),
  S('table-version-zero-blocked',X({requests:[R('audit',{tableVersion:0})]})),
  S('table-version-non-integer-blocked',X({requests:[R('audit',{tableVersion:1.5})]})),
  S('claimed-shard-out-of-range-blocked',X({requests:[R('audit',{claimedShard:4})]})),
  S('route-mode-invalid-blocked',X({requests:[R('audit',{mode:'broadcast'})]})),
  S('scatter-write-blocked',X({requests:[R('audit',{mode:'scatter'})]})),
  S('down-shard-invalid-blocked',X({downShards:[9]})),
  S('down-shard-duplicate-blocked',X({downShards:[1,1]})),
  S('time-regression-blocked',X({requests:[R('audit',{atSec:10}),R('export',{atSec:5})]})),
  S('time-negative-blocked',X({requests:[R('audit',{atSec:-1})]})),
  S('request-over-cap-blocked',X({requests:Array.from({length:53},()=>R('audit'))})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({routingRef:undefined})),
  S('silent-reroute-claim-blocked',X({safetyClaim:'silent-reroute-ok'})),
  S('stale-table-claim-blocked',X({safetyClaim:'stale-table-ok'})),
  S('broadcast-write-claim-blocked',X({safetyClaim:'broadcast-write-ok'})),
  S('instant-reshard-claim-blocked',X({safetyClaim:'instant-reshard-no-migration'})),
  S('partial-as-complete-claim-blocked',X({safetyClaim:'partial-as-complete'})),
  S('modulo-minimal-claim-blocked',X({safetyClaim:'modulo-rehash-minimal'})),
  S('hot-shard-ignore-claim-blocked',X({safetyClaim:'hot-shard-ignore'})),
  S('safety-claim-invalid-blocked',X({safetyClaim:'magic'})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-route-blocked',X({routeNow:true})),
  S('true-reshard-blocked',X({reshardNow:true})),
  S('true-migrate-blocked',X({migrateNow:true})),
  S('claim-routed-blocked',{...X(),claim:'routed'}),
  S('claim-resharded-blocked',{...X(),claim:'resharded'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-requests-blocked',X({priorRoutingRef:'routing-1',
   priorRequests:[R('audit')]})),
  S('summary-with-requests-blocked',{routing:{actor:'james',type:'summary',
   purpose:'reg-routing',requests:ALL_ROUTE}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{routing:{actor:'liudi-s4',type:'check',
   requests:ALL_ROUTE,reason:'routing-check',routingRef:'routing-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationShardRouting(){
 const specs=shardRoutingSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const all=evaluateRouting(ALL_ROUTE);
 const stepDist=Array(SHARDS).fill(0);for(const st of ALL)stepDist[shardForKey(st)]++;
 const migSteps=migrationPlan(ALL);
 const migKeys=migrationPlan(Array.from({length:100},(_,i)=>'key-'+i));
 const hot=evaluateRouting(Array.from({length:12},()=>R('audit',{shardKey:'hot-acct'})));
 const down=evaluateRouting([R('audit')],[shardForKey('audit')]);
 const scatterPartial=evaluateRouting([{step:'query',tableVersion:TABLE_VERSION}],[1]);
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-shard-routing-precondition-awaiting-shard-routing',
  shardRoutingGates:SHARD_ROUTING_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:ROUTING_REASONS,modes:ROUTE_MODES,
  policy:{shards:SHARDS,vnodesPerShard:VNODES,tableVersion:TABLE_VERSION,
   hashRule:'consistent-hash-ring-first-vnode-clockwise',affinity:'same-key-same-shard',
   missingKey:'write-denied-no-broadcast',staleTable:'denied-named',
   shardDown:'fail-closed-no-silent-reroute',scatter:'query-all-shards-partial-named',
   hotShare:HOT_SHARE,migration:'consistent-hash-moves-only-keys-to-new-shard'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:ROUTING_RATE_CAP,
   requestCap:REQUEST_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   singleShardSteps:specs.filter(s=>s.routingRole==='single-shard').length,
   scatterSteps:specs.filter(s=>s.routingRole==='scatter').length,
   stepDistribution:stepDist,allRouted:all.routed,allDenied:all.denied,
   allDistribution:all.distribution,allMaxShare:all.maxShare,
   migrationMovedSteps:migSteps.moved,migrationMovedKeys100:migKeys.moved,
   moduloMovedKeys100:migKeys.moduloMoved,
   hotShard:hot.hotShard,hotRouted:hot.routed,downDenied:down.denied,downRouted:down.routed,
   scatterPartial:scatterPartial.partial,scatterTargets:scatterPartial.requests[0].targets.length,
   trueRegistered:0,trueRoutings:0,trueReshards:0,trueMigrations:0,trueExecutes:0,
   dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,routingExecuted:false,trueResharded:false,trueMigrated:false,
  trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationShardRouting(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.requestCap!==52||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.singleShardSteps!==12||t.scatterSteps!==1)e.push('roles');
 if(JSON.stringify(t.stepDistribution)!==JSON.stringify([4,3,4,2]))e.push('step-distribution');
 if(t.allRouted!==12||t.allDenied!==0)e.push('all-route');
 if(t.migrationMovedSteps!==4||t.migrationMovedKeys100!==15||t.moduloMovedKeys100!==81)e.push('migration');
 if(t.hotRouted!==12||t.hotShard===null)e.push('hot');
 if(t.downDenied!==1||t.downRouted!==0)e.push('down');
 if(t.scatterPartial!==1||t.scatterTargets!==3)e.push('scatter-partial');
 if(s.policy?.shards!==4||s.policy?.vnodesPerShard!==32||s.policy?.tableVersion!==2||s.policy?.shardDown!=='fail-closed-no-silent-reroute')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.consensusFingerprint))e.push('fingerprint-distinct');
 if(s.shardRoutingGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueRoutings!==0||t.trueReshards!==0||t.trueMigrations!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.routingExecuted!==false||s.trueResharded!==false||s.trueMigrated!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-route');
  if(!f.valid||f.routed!==12||f.denied!==0||f.routingExecuted!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-scene');
  if(g('affinity-same-key').routed!==3||new Set(g('affinity-same-key').results.map(r=>r.shard)).size!==1)e.push('affinity-scene');
  if(g('scatter-query').scattered!==1||g('scatter-query').partial!==0)e.push('scatter-scene');
  if(g('scatter-partial-down').partial!==1||g('scatter-partial-down').results[0].targets.length!==3)e.push('scatter-partial-scene');
  if(g('missing-key-write-denied').denied!==1||g('missing-key-write-denied').routed!==0)e.push('missing-key-scene');
  if(g('stale-table-denied').denied!==1||g('future-table-denied').denied!==1)e.push('table-scene');
  if(g('misroute-claimed-denied').denied!==1||g('claimed-correct').routed!==1)e.push('misroute-scene');
  if(g('shard-down-fail-closed').denied!==1||g('shard-down-fail-closed').routed!==0)e.push('down-scene');
  if(g('shard-down-other-routes').routed!==1)e.push('down-other-scene');
  if(g('hot-shard-named').hotShard===null||g('hot-shard-named').maxShare!==1)e.push('hot-scene');
  if(g('james-summary').valid!==true||g('james-summary').routed!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').routed!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('silent-reroute-claim-blocked').invalid?.some(x=>x==='silent-reroute-claim-blocked'))e.push('reroute-named');
  if(!g('scatter-write-blocked').invalid?.some(x=>x.startsWith('scatter-write-step')))e.push('scatter-write-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','request-step-unknown-blocked','shard-key-invalid-blocked','table-version-zero-blocked','table-version-non-integer-blocked','claimed-shard-out-of-range-blocked','route-mode-invalid-blocked','scatter-write-blocked','down-shard-invalid-blocked','down-shard-duplicate-blocked','time-regression-blocked','time-negative-blocked','request-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','silent-reroute-claim-blocked','stale-table-claim-blocked','broadcast-write-claim-blocked','instant-reshard-claim-blocked','partial-as-complete-claim-blocked','modulo-minimal-claim-blocked','hot-shard-ignore-claim-blocked','safety-claim-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-route-blocked','true-reshard-blocked','true-migrate-blocked','claim-routed-blocked','claim-resharded-blocked','claim-closed-blocked','ref-reuse-different-requests-blocked','summary-with-requests-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=22+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--route','--reshard','--migrate','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真路由不真扩容不真迁移不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationShardRouting();const errs=validateRegistrationShardRouting(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-shard-routing-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-shard-routing-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记分片路由(一页,未发送)\n\n13单登记分片路由:席只认liudi-s4与指挥官、James只汇总,写步12单分片定点、只读query可散射全分片,四分片每片32虚拟节点一致性哈希同键同片,写无分片键整拒不广播,路由表版本钉版v2陈旧与未来整拒,呈递分片不对版具名误路由,目标分片宕机fail-closed不静默改道,散射一分片宕机部分结果具名不冒充完整,热点占比超六成具名,扩容一致性哈希100键只搬15取模搬81,宣称静默改道/陈旧表可用/广播写/即时扩容无迁移/部分冒充完整/取模搬迁最小/热点可忽略整拒,载荷白名单7字段,单次请求上限52,夜里离线挂队。真登记0、真路由0、真扩容0、真迁移0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。分片路由齐≠已路由≠已扩容≠已迁移≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
