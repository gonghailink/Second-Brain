// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记分片路由(shardRoutingSpecs真调用取规格分区依赖与路由角色)+登记查询闸(registrationQueryGate真调用派生逐单状态)+缓存一致性事件序列(席位/逐单读写真回填失效击穿事件与版本时刻/安全宣称) ③输出 13单登记缓存一致性规格(12字段含缓存角色)+缓存一致性闸判定(cache-aside先写库后失效/失效失败陈旧具名靠TTL兜底/并发旧值回填版本栅栏拒/负缓存短TTL防穿透/热点过期击穿单飞合并/雪崩TTL抖动错峰/陈旧服务有上限超限不冒充新鲜/缓存永不作真相源) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真建缓存不真失效不真回填,缓存一致性齐≠已建缓存≠已失效≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:分片路由只判键定分片与误路由、CQRS投影只判读模型滞后与令牌、查询只判逐查返回、乐观并发只判版本CAS——13单登记缓存一致性面无一处实算:写时先删缓存还是先写库、失效失败旧值能活多久、并发读者把旧值回填进刚失效的缓存怎样挡、查不存在的键会不会穿透打库、热点键过期瞬间千读击穿怎样合并、全批同TTL同刻过期雪崩怎样错峰、陈旧能服务到几时。 同名件施工前文件0、开关账「ERP回执链派单登记缓存」命中0。本包真调用上游shardRoutingSpecs与registrationQueryGate派生状态,不复制路由/登记/查询判定、不改上游本体、不真建缓存。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {shardRoutingSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-shard-routing-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const pos=s=>parseInt(createHash('sha256').update(s).digest('hex').slice(0,8),16);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,EVENT_CAP=65,CACHE_RATE_CAP=10,TTL_SEC=60,NEG_TTL_SEC=10,MAX_STALE_SEC=300,JITTER_SEC=30;
export const CACHE_REASONS=['consistency-check','stale-check','stampede-check','invalidation-check','commander-order'];
export const SAFETY_CLAIMS=['cache-aside-invalidate-after-write','version-fenced-populate','negative-cache-short-ttl','singleflight-stampede','ttl-jitter-anti-avalanche','cache-is-source-of-truth','invalidate-before-write-ok','dual-write-atomic','no-ttl-ok','stale-forever-ok','update-cache-then-db-ok','negative-cache-forever','stampede-ignore','write-back-no-loss'];
export const CACHE_OPS=['read','write','populate','invalidate','stampede','evict'];
// 缓存角色:只读query读穿透回填,其余写步写后失效
export const CACHE_ROLE=s=>s==='query'?'read-through':'invalidate-on-write';
export const CACHE_GATES=['缓存席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','cache-aside写路径先写库后失效缓存不先删不双写冒充原子','失效失败旧值陈旧具名披露靠TTL到期兜底不假装已一致','并发读者旧版本回填被版本栅栏拒不覆盖已失效新状态','延迟双删第二删清掉竞态回填的旧值','负缓存只给不存在键短TTL防穿透过期后重查不永久负缓存','热点键过期击穿单飞只一读回源其余合并等待不千读打库','全批TTL加抖动错峰过期防雪崩同刻全失效','陈旧服务有上限stale-if-error超上限不冒充新鲜','缓存永不作真相源库版本永远高于或等于缓存版本才可回填','事件集未知单操作非法版本非法并发越界TTL无上限时间倒退整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体单次事件上限65限速10夜里离线挂队不真建缓存不产生ack不删原件不覆盖'];
export function cacheConsistencySpecs(){
 return shardRoutingSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,routingFingerprint:s.fingerprint,
  cacheRole:CACHE_ROLE(s.step),
  fingerprint:sha('reg-cache:'+s.step+':'+s.fingerprint+':'+CACHE_ROLE(s.step))}));}
// TTL抖动:基础TTL加按key散列的0..JITTER秒,全批不同刻过期
export function ttlWithJitter(key){return TTL_SEC+(pos('ttl:'+key)%(JITTER_SEC+1));}
// 纯判定:缓存事件序列=>逐事件结果。库版本初始1,缓存初始空
export function evaluateCache(events=[]){
 const db=new Map(),cache=new Map(),tombstone=new Map();
 const out=[];let hits=0,misses=0,loads=0,staleServed=0,negativeHits=0,invalidations=0,
  invalidateFailures=0,populateRejected=0,coalesced=0,expiredReloads=0,writes=0,reads=0,denied=0;
 const dbV=st=>db.get(st)??1;
 for(const e of events){
  const at=e.atSec??0,entry=cache.get(e.step);
  const push=(result,extra={})=>out.push({step:e.step,op:e.op,result,...extra});
  if(e.op==='read'){
   reads++;
   if(entry&&at<entry.expiresAt){
    if(entry.negative){negativeHits++;push('negative-hit',{expiresAt:entry.expiresAt});}
    else if(entry.version<dbV(e.step)){staleServed++;
     push('stale-hit',{version:entry.version,dbVersion:dbV(e.step),ageSec:at-entry.storedAt});}
    else{hits++;push('hit',{version:entry.version});}
    continue;}
   if(e.loadFails){
    if(entry&&!entry.negative&&(at-entry.storedAt)<=MAX_STALE_SEC){staleServed++;
     push('stale-if-error',{version:entry.version,ageSec:at-entry.storedAt});}
    else{denied++;push('load-failed-no-cache');}
    continue;}
   if(entry)expiredReloads++;
   misses++;loads++;
   if(e.exists===false){
    cache.set(e.step,{negative:true,version:0,storedAt:at,expiresAt:at+NEG_TTL_SEC});
    push('miss-negative-cached',{expiresAt:at+NEG_TTL_SEC});}
   else{const ttl=e.ttlSec??TTL_SEC;
    cache.set(e.step,{negative:false,version:dbV(e.step),storedAt:at,expiresAt:at+ttl});
    push('miss-loaded',{version:dbV(e.step),expiresAt:at+ttl});}
   continue;}
  if(e.op==='write'){
   writes++;db.set(e.step,dbV(e.step)+1);
   if(e.invalidateFails){invalidateFailures++;
    push('write-invalidate-failed',{dbVersion:dbV(e.step),
     cachedVersion:entry&&!entry.negative?entry.version:null});}
   else{cache.delete(e.step);tombstone.set(e.step,dbV(e.step));invalidations++;
    push('write-invalidated',{dbVersion:dbV(e.step)});}
   continue;}
  if(e.op==='invalidate'){
   const had=cache.delete(e.step);tombstone.set(e.step,dbV(e.step));invalidations++;
   push(had?'invalidated':'invalidate-noop',{dbVersion:dbV(e.step)});continue;}
  if(e.op==='populate'){
   if(e.version<dbV(e.step)){populateRejected++;
    push('populate-rejected-stale-fence',{version:e.version,dbVersion:dbV(e.step),
     tombstone:tombstone.get(e.step)??null});}
   else{const ttl=e.ttlSec??TTL_SEC;
    cache.set(e.step,{negative:false,version:e.version,storedAt:at,expiresAt:at+ttl});
    push('populated',{version:e.version});}
   continue;}
  if(e.op==='stampede'){
   const n=e.concurrent??1;reads+=n;
   if(entry&&at<entry.expiresAt&&!entry.negative&&entry.version>=dbV(e.step)){
    hits+=n;push('stampede-hit-all',{concurrent:n});}
   else{misses++;loads++;coalesced+=n-1;
    cache.set(e.step,{negative:false,version:dbV(e.step),storedAt:at,expiresAt:at+TTL_SEC});
    push('stampede-singleflight',{concurrent:n,loads:1,coalesced:n-1,version:dbV(e.step)});}
   continue;}
  if(e.op==='evict'){
   const had=cache.delete(e.step);push(had?'evicted':'evict-noop');continue;}
  denied++;push('op-unknown');}
 return {results:out,hits,misses,loads,staleServed,negativeHits,invalidations,
  invalidateFailures,populateRejected,coalesced,expiredReloads,writes,reads,denied,
  cachedKeys:cache.size};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-cache-consistency',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-cache',queryRef:'cache-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
const BAD_CLAIMS={'cache-is-source-of-truth':'cache-source-of-truth-claim-blocked',
 'invalidate-before-write-ok':'invalidate-before-write-claim-blocked',
 'dual-write-atomic':'dual-write-atomic-claim-blocked','no-ttl-ok':'no-ttl-claim-blocked',
 'stale-forever-ok':'stale-forever-claim-blocked',
 'update-cache-then-db-ok':'update-cache-then-db-claim-blocked',
 'negative-cache-forever':'negative-forever-claim-blocked',
 'stampede-ignore':'stampede-ignore-claim-blocked',
 'write-back-no-loss':'write-back-no-loss-claim-blocked'};
export function registrationCacheConsistencyGate(input={}){
 const invalid=[];const specs=cacheConsistencySpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.cache||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('cache-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const events=x.type==='check'?(x.events||[]):[];
 if(x.type==='summary'&&x.events&&x.events.length)invalid.push('summary-with-events');
 if((x.callCount??1)>CACHE_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.cacheNow)invalid.push('true-cache-blocked');
 if(x.invalidateNow)invalid.push('true-invalidate-blocked');
 if(x.populateNow)invalid.push('true-populate-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('cache-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-cache-blocked');
 if(x.safetyClaim&&!SAFETY_CLAIMS.includes(x.safetyClaim))
  invalid.push('safety-claim-invalid:'+x.safetyClaim);
 if(x.safetyClaim&&BAD_CLAIMS[x.safetyClaim])invalid.push(BAD_CLAIMS[x.safetyClaim]);
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!CACHE_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.cacheRef)invalid.push('cache-ref-missing');}
 if(events.length>EVENT_CAP)invalid.push('event-over-cap:'+events.length);
 let prevAt=-Infinity;
 for(const e of events){
  if(!byStep[e.step]){invalid.push('event-step-unknown:'+e.step);continue;}
  if(!CACHE_OPS.includes(e.op))invalid.push('event-op-invalid:'+e.step+':'+e.op);
  if(e.op==='populate'&&(!Number.isInteger(e.version)||e.version<1))
   invalid.push('populate-version-invalid:'+e.step+':'+e.version);
  if(e.concurrent!==undefined&&(!Number.isInteger(e.concurrent)||e.concurrent<1||e.concurrent>100))
   invalid.push('concurrent-invalid:'+e.step+':'+e.concurrent);
  if(e.ttlSec!==undefined&&(!Number.isInteger(e.ttlSec)||e.ttlSec<1||e.ttlSec>3600))
   invalid.push('ttl-invalid:'+e.step+':'+e.ttlSec);
  const at=e.atSec??0;
  if(typeof at!=='number'||at<0)invalid.push('event-time-invalid:'+e.step);
  else if(at<prevAt)invalid.push('event-time-regression:'+e.step);
  prevAt=Math.max(prevAt,at);}
 let duplicate=0;
 const sig=v=>JSON.stringify(v||[]);
 if(x.priorCacheRef&&x.cacheRef&&x.priorCacheRef===x.cacheRef){
  if(x.priorEvents&&sig(x.priorEvents)!==sig(events))invalid.push('cache-ref-reuse-different-events');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={results:[],hits:0,misses:0,loads:0,staleServed:0,negativeHits:0,invalidations:0,
  invalidateFailures:0,populateRejected:0,coalesced:0,expiredReloads:0,writes:0,reads:0,denied:0,cachedKeys:0};
 if(valid&&!queuedNight&&x.type==='check')ev=evaluateCache(events);
 const validFinal=invalid.length===0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?events.length:0,reason:validFinal?(x.reason||null):null,
  results:validFinal?ev.results:[],hits:validFinal?ev.hits:0,misses:validFinal?ev.misses:0,
  loads:validFinal?ev.loads:0,staleServed:validFinal?ev.staleServed:0,
  negativeHits:validFinal?ev.negativeHits:0,invalidations:validFinal?ev.invalidations:0,
  invalidateFailures:validFinal?ev.invalidateFailures:0,
  populateRejected:validFinal?ev.populateRejected:0,coalesced:validFinal?ev.coalesced:0,
  expiredReloads:validFinal?ev.expiredReloads:0,writes:validFinal?ev.writes:0,
  reads:validFinal?ev.reads:0,denied:validFinal?ev.denied:0,cachedKeys:validFinal?ev.cachedKeys:0,
  duplicate:validFinal?duplicate:0,eventCount:validFinal?events.length:0,
  totalSlips:13,expectedReceipts:483,
  partialCache:validFinal&&events.length>0&&new Set(events.map(e=>e.step)).size<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  cacheExecuted:false,trueInvalidated:false,truePopulated:false,executed:false,registered:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=cacheConsistencySpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const RD=(step,extra={})=>({step,op:'read',atSec:0,...extra});
const ALL_READ=ALL.map(st=>RD(st));
const X=(extra={})=>({cache:{actor:'liudi-s4',type:'check',purpose:'reg-cache',
 events:ALL_READ,reason:'consistency-check',cacheRef:'cache-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationCacheConsistencyGate(input)});
 return [S('all-read-miss-load',X()),
  S('second-read-hit',X({events:[...ALL_READ,...ALL.map(st=>RD(st,{atSec:5}))]})),
  S('write-invalidates-then-reload',X({events:[RD('audit'),
   {step:'audit',op:'write',atSec:1},RD('audit',{atSec:2})],reason:'invalidation-check'})),
  S('invalidate-fail-stale-named',X({events:[RD('audit'),
   {step:'audit',op:'write',atSec:1,invalidateFails:true},RD('audit',{atSec:2})],
   reason:'stale-check'})),
  S('invalidate-fail-ttl-recovers',X({events:[RD('audit'),
   {step:'audit',op:'write',atSec:1,invalidateFails:true},RD('audit',{atSec:61})],
   reason:'stale-check'})),
  S('stale-populate-fenced',X({events:[RD('audit'),{step:'audit',op:'write',atSec:1},
   {step:'audit',op:'populate',atSec:2,version:1},RD('audit',{atSec:3})],
   reason:'invalidation-check',safetyClaim:'version-fenced-populate'})),
  S('fresh-populate-ok',X({events:[{step:'audit',op:'write',atSec:0},
   {step:'audit',op:'populate',atSec:1,version:2},RD('audit',{atSec:2})]})),
  S('delayed-double-delete',X({events:[RD('audit'),{step:'audit',op:'invalidate',atSec:1},
   {step:'audit',op:'write',atSec:2},{step:'audit',op:'invalidate',atSec:3},
   RD('audit',{atSec:4})],reason:'invalidation-check'})),
  S('negative-cache',X({events:[RD('audit',{exists:false}),RD('audit',{atSec:5,exists:false})],
   safetyClaim:'negative-cache-short-ttl'})),
  S('negative-expires-recheck',X({events:[RD('audit',{exists:false}),RD('audit',{atSec:11})]})),
  S('stampede-singleflight',X({events:[{step:'query',op:'stampede',atSec:0,concurrent:50}],
   reason:'stampede-check',safetyClaim:'singleflight-stampede'})),
  S('stampede-hit-all',X({events:[RD('query'),
   {step:'query',op:'stampede',atSec:5,concurrent:50}],reason:'stampede-check'})),
  S('ttl-expiry-reload',X({events:[RD('audit'),RD('audit',{atSec:61})]})),
  S('stale-if-error-bounded',X({events:[RD('audit'),RD('audit',{atSec:120,loadFails:true})],
   reason:'stale-check'})),
  S('stale-if-error-over-cap',X({events:[RD('audit'),RD('audit',{atSec:301,loadFails:true})],
   reason:'stale-check'})),
  S('load-fail-no-cache',X({events:[RD('audit',{loadFails:true})],reason:'stale-check'})),
  S('evict-then-miss',X({events:[RD('audit'),{step:'audit',op:'evict',atSec:1},
   RD('audit',{atSec:2})]})),
  S('jitter-claim-valid',X({safetyClaim:'ttl-jitter-anti-avalanche'})),
  S('cache-aside-claim-valid',X({safetyClaim:'cache-aside-invalidate-after-write'})),
  S('commander-summary',{cache:{actor:'commander',type:'summary',purpose:'reg-cache'}}),
  S('james-summary',{cache:{actor:'james',type:'summary',purpose:'reg-cache'}}),
  S('operator-summary',{cache:{actor:'liudi-s4',type:'summary',purpose:'reg-cache'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorCacheRef:'cache-1',priorEvents:ALL_READ})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('event-step-unknown-blocked',X({events:[RD('teleport')]})),
  S('event-op-invalid-blocked',X({events:[{step:'audit',op:'teleport',atSec:0}]})),
  S('populate-version-zero-blocked',X({events:[{step:'audit',op:'populate',atSec:0,version:0}]})),
  S('populate-version-missing-blocked',X({events:[{step:'audit',op:'populate',atSec:0}]})),
  S('concurrent-zero-blocked',X({events:[{step:'query',op:'stampede',atSec:0,concurrent:0}]})),
  S('concurrent-over-blocked',X({events:[{step:'query',op:'stampede',atSec:0,concurrent:101}]})),
  S('ttl-zero-blocked',X({events:[RD('audit',{ttlSec:0})]})),
  S('ttl-over-blocked',X({events:[RD('audit',{ttlSec:3601})]})),
  S('time-regression-blocked',X({events:[RD('audit',{atSec:10}),RD('export',{atSec:5})]})),
  S('time-negative-blocked',X({events:[RD('audit',{atSec:-1})]})),
  S('event-over-cap-blocked',X({events:Array.from({length:66},()=>RD('audit'))})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({cacheRef:undefined})),
  S('cache-source-claim-blocked',X({safetyClaim:'cache-is-source-of-truth'})),
  S('invalidate-before-write-claim-blocked',X({safetyClaim:'invalidate-before-write-ok'})),
  S('dual-write-claim-blocked',X({safetyClaim:'dual-write-atomic'})),
  S('no-ttl-claim-blocked',X({safetyClaim:'no-ttl-ok'})),
  S('stale-forever-claim-blocked',X({safetyClaim:'stale-forever-ok'})),
  S('update-cache-then-db-claim-blocked',X({safetyClaim:'update-cache-then-db-ok'})),
  S('negative-forever-claim-blocked',X({safetyClaim:'negative-cache-forever'})),
  S('stampede-ignore-claim-blocked',X({safetyClaim:'stampede-ignore'})),
  S('write-back-claim-blocked',X({safetyClaim:'write-back-no-loss'})),
  S('safety-claim-invalid-blocked',X({safetyClaim:'magic'})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-cache-blocked',X({cacheNow:true})),
  S('true-invalidate-blocked',X({invalidateNow:true})),
  S('true-populate-blocked',X({populateNow:true})),
  S('claim-cached-blocked',{...X(),claim:'cached'}),
  S('claim-consistent-blocked',{...X(),claim:'consistent'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-events-blocked',X({priorCacheRef:'cache-1',priorEvents:[RD('audit')]})),
  S('summary-with-events-blocked',{cache:{actor:'james',type:'summary',
   purpose:'reg-cache',events:ALL_READ}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{cache:{actor:'liudi-s4',type:'check',
   events:ALL_READ,reason:'consistency-check',cacheRef:'cache-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationCacheConsistency(){
 const specs=cacheConsistencySpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const allMiss=evaluateCache(ALL_READ);
 const allHit=evaluateCache([...ALL_READ,...ALL.map(st=>RD(st,{atSec:5}))]);
 const stale=evaluateCache([RD('audit'),{step:'audit',op:'write',atSec:1,invalidateFails:true},
  RD('audit',{atSec:2})]);
 const fenced=evaluateCache([RD('audit'),{step:'audit',op:'write',atSec:1},
  {step:'audit',op:'populate',atSec:2,version:1}]);
 const stampede=evaluateCache([{step:'query',op:'stampede',atSec:0,concurrent:50}]);
 const negative=evaluateCache([RD('audit',{exists:false}),RD('audit',{atSec:5,exists:false})]);
 const jitters=ALL.map(st=>ttlWithJitter(st));
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-cache-consistency-precondition-awaiting-cache-consistency',
  cacheGates:CACHE_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:CACHE_REASONS,ops:CACHE_OPS,
  policy:{ttlSec:TTL_SEC,negativeTtlSec:NEG_TTL_SEC,maxStaleSec:MAX_STALE_SEC,
   jitterSec:JITTER_SEC,writePath:'db-write-then-invalidate-cache',
   populateFence:'version-below-db-rejected',negativeCache:'short-ttl-only',
   stampede:'singleflight-one-load-coalesce-rest',avalanche:'ttl-jitter-spread-expiry',
   sourceOfTruth:'database-never-cache'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:CACHE_RATE_CAP,
   eventCap:EVENT_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   readThroughSteps:specs.filter(s=>s.cacheRole==='read-through').length,
   invalidateSteps:specs.filter(s=>s.cacheRole==='invalidate-on-write').length,
   allMissLoads:allMiss.loads,allMissHits:allMiss.hits,allHitHits:allHit.hits,
   staleServed:stale.staleServed,staleInvalidateFailures:stale.invalidateFailures,
   populateRejected:fenced.populateRejected,stampedeLoads:stampede.loads,
   stampedeCoalesced:stampede.coalesced,negativeHits:negative.negativeHits,
   jitterMin:Math.min(...jitters),jitterMax:Math.max(...jitters),
   jitterDistinct:new Set(jitters).size,
   trueRegistered:0,trueCaches:0,trueInvalidations:0,truePopulations:0,trueExecutes:0,
   dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,cacheExecuted:false,trueInvalidated:false,truePopulated:false,
  trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationCacheConsistency(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.eventCap!==65||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.readThroughSteps!==1||t.invalidateSteps!==12)e.push('roles');
 if(t.allMissLoads!==13||t.allMissHits!==0||t.allHitHits!==13)e.push('all-read');
 if(t.staleServed!==1||t.staleInvalidateFailures!==1)e.push('stale');
 if(t.populateRejected!==1)e.push('fence');
 if(t.stampedeLoads!==1||t.stampedeCoalesced!==49)e.push('stampede');
 if(t.negativeHits!==1)e.push('negative');
 if(!(t.jitterMin>=60&&t.jitterMax<=90&&t.jitterDistinct>1))e.push('jitter');
 if(s.policy?.ttlSec!==60||s.policy?.negativeTtlSec!==10||s.policy?.maxStaleSec!==300||s.policy?.writePath!=='db-write-then-invalidate-cache')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.routingFingerprint))e.push('fingerprint-distinct');
 if(s.cacheGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueCaches!==0||t.trueInvalidations!==0||t.truePopulations!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.cacheExecuted!==false||s.trueInvalidated!==false||s.truePopulated!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-read-miss-load');
  if(!f.valid||f.loads!==13||f.hits!==0||f.cacheExecuted!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-scene');
  if(g('second-read-hit').hits!==13||g('second-read-hit').loads!==13)e.push('hit-scene');
  if(g('write-invalidates-then-reload').loads!==2||g('write-invalidates-then-reload').invalidations!==1)e.push('write-scene');
  if(g('invalidate-fail-stale-named').staleServed!==1)e.push('stale-scene');
  if(g('invalidate-fail-ttl-recovers').staleServed!==0||g('invalidate-fail-ttl-recovers').loads!==2)e.push('ttl-recover-scene');
  if(g('stale-populate-fenced').populateRejected!==1||g('stale-populate-fenced').loads!==2)e.push('fence-scene');
  if(g('negative-cache').negativeHits!==1||g('negative-expires-recheck').loads!==2)e.push('negative-scene');
  if(g('stampede-singleflight').loads!==1||g('stampede-singleflight').coalesced!==49)e.push('stampede-scene');
  if(g('stampede-hit-all').hits!==50)e.push('stampede-hit-scene');
  if(g('stale-if-error-bounded').staleServed!==1||g('stale-if-error-over-cap').denied!==1)e.push('stale-cap-scene');
  if(g('james-summary').valid!==true||g('james-summary').loads!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').loads!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('dual-write-claim-blocked').invalid?.some(x=>x==='dual-write-atomic-claim-blocked'))e.push('dual-write-named');
  if(!g('ttl-zero-blocked').invalid?.some(x=>x.startsWith('ttl-invalid')))e.push('ttl-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','event-step-unknown-blocked','event-op-invalid-blocked','populate-version-zero-blocked','populate-version-missing-blocked','concurrent-zero-blocked','concurrent-over-blocked','ttl-zero-blocked','ttl-over-blocked','time-regression-blocked','time-negative-blocked','event-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','cache-source-claim-blocked','invalidate-before-write-claim-blocked','dual-write-claim-blocked','no-ttl-claim-blocked','stale-forever-claim-blocked','update-cache-then-db-claim-blocked','negative-forever-claim-blocked','stampede-ignore-claim-blocked','write-back-claim-blocked','safety-claim-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-cache-blocked','true-invalidate-blocked','true-populate-blocked','claim-cached-blocked','claim-consistent-blocked','claim-closed-blocked','ref-reuse-different-events-blocked','summary-with-events-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=27+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--cache','--invalidate','--populate','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真建缓存不真失效不真回填不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationCacheConsistency();const errs=validateRegistrationCacheConsistency(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-cache-consistency-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-cache-consistency-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记缓存一致性(一页,未发送)\n\n13单登记缓存一致性:席只认liudi-s4与指挥官、James只汇总,只读query读穿透、写步12写后失效,cache-aside先写库后失效不双写冒充原子,失效失败陈旧具名靠TTL60秒兜底,并发旧版本回填版本栅栏拒,延迟双删清竞态旧值,负缓存短TTL10秒防穿透,热点过期击穿单飞50读只1回源合并49,TTL抖动60-90秒错峰防雪崩,陈旧服务上限300秒超限不冒充新鲜,缓存永不作真相源,宣称缓存作真相源/先删后写/双写原子/无TTL/陈旧永久/先更新缓存后写库/负缓存永久/击穿可忽略/脏写回无丢失整拒,载荷白名单7字段,单次事件上限65,夜里离线挂队。真登记0、真建缓存0、真失效0、真回填0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。缓存一致性齐≠已建缓存≠已失效≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
