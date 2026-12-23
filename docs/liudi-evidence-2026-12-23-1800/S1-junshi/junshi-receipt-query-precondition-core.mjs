// 军师回执查询前置包（S1真功能续，只读本地不放行不接真源不点亮不追加不部署）
// 接口卡五栏：
// 输入：41封到场/确认/投递/回送/归档+查询query{querier,type,state,stepId,page,queryRef}
// 输出：逐封查询规格41封+查询闸10闸+汇总计数/分页明细(白名单6字段)+情景+真状态
// 字段：specs[] queryFields[] resultFields[] states[] gates scenarios[] totals boundary fingerprint
// 错误态：公开/未知席查明细/越席查他人明细/未知状态/未知单/超页/限速/
//       改状态/queryRef异查复用/字段缺/凭证键/宣称逐名挡
// 验收数：verify-junshi-receipt-query-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：投递/到场/确认/回送/归档只判流转与终局留存——查询面无一处实算：
// 谁能查(登记席全查/裁席本席明细+汇总/James只汇总/公开挡)、单封/按单/按状态/
// 汇总各返回什么、字段白名单防凭证与证据内容外泄、越席查明细怎样挡、查询改不改
// 状态、重复幂等、限速分页、未知封/状态/单怎样回；同名件施工前文件0、
// 开关账「军师回执查询」命中0。本包真调用上游archiveGate得计入/归档总数，
// 逐封状态由到场/确认/投递/回送/归档集派生，不改上游本体。executable恒false。
// 诚实单列：82单零预期靠回读判据；首单裁定回执台账外1封计法待指挥官裁，
// 未并入41，查询规格亦不含该封。查询席分级/单页10/限速60为提案。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {specs as arrivalSpecs,CHANNEL,BOUNDARY,OPERATOR}
 from './junshi-receipt-arrival-precondition-core.mjs';
import {specs as ackSpecs}
 from './junshi-receipt-confirmation-precondition-core.mjs';
import {specs as deliverySpecs}
 from './junshi-receipt-delivery-precondition-core.mjs';
import {specs as returnSpecs,RETURN_REASONS}
 from './junshi-receipt-return-precondition-core.mjs';
import {specs as archiveSpecs,archiveGate}
 from './junshi-receipt-archive-precondition-core.mjs';
import {orders} from './junshi-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR,CHANNEL};
export const PAGE_CAP=10; // 提案:单页上限10
export const RATE_CAP=60; // 提案:同席限速60次
export const QUERY_FIELDS=['querier','type','state','stepId','page',
 'pageSize','queryRef','queryCount'];
export const RESULT_FIELDS=['stepId','kind','letterRef','ruler','category','state'];
export const STATES=['archived','counted','returned','pending',
 'awaiting-ack','not-arrived'];
export const QUERY_TYPES=['summary','detail','by-state','by-step'];
const CRED=['token','secret','password','apiKey','credential'];
const keyOf=r=>`${r?.stepId}|${r?.kind}|${r?.letterRef}`;
export function specs(){
 return archiveSpecs().map(r=>({stepId:r.stepId,kind:r.kind,
  letterRef:r.letterRef,ruler:r.ruler,category:r.category,
  receiptFingerprint:r.receiptFingerprint,
  fingerprint:sha(JSON.stringify([r.stepId,r.kind,r.letterRef,
   r.fingerprint,OPERATOR])).slice(0,12)}));}
function stateOf(spec,arr,dlv,acked,returned,archived){
 if(archived)return 'archived';
 if(returned)return 'returned';
 if(!arr||!dlv)return 'not-arrived';
 if(arr.decision!=='approve'||arr.conditional===true)return 'pending';
 if(!acked)return 'awaiting-ack';
 if(dlv.sender!==arr.ruler||dlv.channel!==CHANNEL||arr.channel!==CHANNEL)
  return 'pending';
 return 'counted';}
export function queryGate(input={}){
 const arrivals=Array.isArray(input.arrivals)?input.arrivals:[];
 const deliveries=Array.isArray(input.deliveries)?input.deliveries:[];
 const acks=Array.isArray(input.acks)?input.acks:[];
 const returns=Array.isArray(input.returns)?input.returns:[];
 const archives=Array.isArray(input.archives)?input.archives:[];
 const q=input.query||{};
 const arrBy=new Map(arrivals.map(r=>[keyOf(r),r]));
 const dlvBy=new Map(deliveries.map(r=>[keyOf(r),r]));
 const ackKeys=new Set(acks.map(keyOf));
 const retKeys=new Set(returns.filter(r=>r&&RETURN_REASONS.includes(r.reason)).map(keyOf));
 const arcKeys=new Set(archives.map(keyOf));
 const rows=specs().map(s=>({stepId:s.stepId,kind:s.kind,
  letterRef:s.letterRef,ruler:s.ruler,category:s.category,
  state:stateOf(s,arrBy.get(keyOf(s)),dlvBy.get(keyOf(s)),
   ackKeys.has(keyOf(s)),retKeys.has(keyOf(s)),arcKeys.has(keyOf(s)))}));
 const summary={};for(const st of STATES)
  summary[st]=rows.filter(r=>r.state===st).length;
 const invalid=[];let result=[],total=0,duplicateQueries=0;
 const seen=input.seenQueries||{};
 if(!q.querier||!q.type||!q.queryRef)invalid.push('query-field-missing');
 if(CRED.some(k=>k in q))invalid.push('credential-key:query');
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(q.type&&!QUERY_TYPES.includes(q.type))invalid.push(`query-type-invalid:${q.type}`);
 const isRegistrar=q.querier===OPERATOR;
 const isCommander=q.querier==='commander';
 const isJames=q.querier==='james';
 if(q.querier&&!isRegistrar&&!isCommander&&!isJames)
  invalid.push(`querier-blocked:${q.querier}`);
 const wantsDetail=q.type&&q.type!=='summary';
 if(wantsDetail&&isJames)invalid.push('james-detail-blocked');
 if(q.type==='by-state'&&q.state&&!STATES.includes(q.state))
  invalid.push(`state-unknown:${q.state}`);
 if(q.type==='by-step'&&q.stepId
  &&!orders().some(o=>o.stepId===q.stepId))
  invalid.push(`step-unknown:${q.stepId}`);
 const page=q.page??1,pageSize=q.pageSize??PAGE_CAP;
 if(pageSize>PAGE_CAP)invalid.push(`page-size-over-cap:${pageSize}`);
 if((q.queryCount??1)>RATE_CAP)invalid.push(`rate-over-cap:${q.queryCount}`);
 if(q.mutate)invalid.push('query-mutates-state');
 if(q.queryRef&&seen[q.queryRef]&&seen[q.queryRef]!==JSON.stringify(
  [q.querier,q.type,q.state||'',q.stepId||'',page]))
  invalid.push(`query-ref-reuse:${q.queryRef}`);
 if(q.queryRef&&seen[q.queryRef]===JSON.stringify(
  [q.querier,q.type,q.state||'',q.stepId||'',page]))duplicateQueries=1;
 if(input.claim)invalid.push(`claim:${input.claim}`);
 if(!invalid.length&&wantsDetail){
  let pool=rows;
  if(isCommander)pool=pool.filter(r=>r.ruler==='commander');
  if(q.type==='by-state')pool=pool.filter(r=>r.state===q.state);
  if(q.type==='by-step')pool=pool.filter(r=>r.stepId===q.stepId);
  total=pool.length;
  const pages=Math.max(1,Math.ceil(total/pageSize));
  if(page>pages&&total>0)invalid.push(`page-over:${page}>${pages}`);
  else result=pool.slice((page-1)*pageSize,page*pageSize)
   .map(r=>Object.fromEntries(RESULT_FIELDS.map(f=>[f,r[f]])));}
 if(!invalid.length&&q.type==='summary')total=rows.length;
 const fin=archiveGate({dispatched:input.dispatched??[],arrivals,acks,
  deliveries,returns,archives});
 const gates={
  registrarFullDetail:!invalid.some(x=>x.startsWith('querier-blocked')),
  commanderOwnDetailOnly:true,
  jamesSummaryOnly:!invalid.some(x=>x==='james-detail-blocked'),
  publicBlocked:!invalid.some(x=>x.startsWith('querier-blocked')),
  resultWhitelistSix:result.every(r=>
   Object.keys(r).every(k=>RESULT_FIELDS.includes(k))),
  queryReadOnly:!invalid.some(x=>x==='query-mutates-state'),
  pageCapTen:!invalid.some(x=>x.startsWith('page-size')),
  rateCapSixty:!invalid.some(x=>x.startsWith('rate-over')),
  duplicateQueryIdempotent:true,
  queryNotReleasedLitClosed:!input.claim};
 return {gates,summary,total,result,duplicateQueries,
  counted:fin.counted,archived:fin.archived,completeOrders:fin.completeOrders,
  released:0,lit:0,nextBatchUnlocked:0,closed:false,deleted:false,
  trueRoadsConnected:0,executable:false,invalid};}
export function scenarios(){
 const all=orders();const ids=all.map(o=>o.stepId);
 const arr=arrivalSpecs();const ack=ackSpecs();const dlv=deliverySpecs();
 const arc=archiveSpecs();const rtn=returnSpecs();
 const pilot='card-reg-panel-w1-append';
 const pA=arr.filter(r=>r.stepId===pilot),pK=ack.filter(r=>r.stepId===pilot);
 const pD=dlv.filter(r=>r.stepId===pilot),pC=arc.filter(r=>r.stepId===pilot);
 const full={dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv,archives:arc};
 const Q=(querier,type,extra={})=>({querier,type,queryRef:`SIM-Q-${querier}-${type}-${extra.page||1}-${extra.state||extra.stepId||''}`,...extra});
 const S=(id,input)=>({id,...queryGate(input)});
 const pend={dispatched:['skeleton-ruling',pilot],
  arrivals:pA.map(r=>({...r,decision:'conditional',conditional:true})),
  acks:pK,deliveries:pD};
 return [
  S('empty-summary',{query:Q(OPERATOR,'summary')}),
  S('full-summary',{...full,query:Q(OPERATOR,'summary')}),
  S('full-detail-page1',{...full,query:Q(OPERATOR,'detail')}),
  S('full-detail-page5',{...full,query:Q(OPERATOR,'detail',{page:5})}),
  S('commander-detail',{...full,query:Q('commander','detail')}),
  S('james-summary',{...full,query:Q('james','summary')}),
  S('james-detail-blocked',{...full,query:Q('james','detail')}),
  S('by-state-archived',{...full,query:Q(OPERATOR,'by-state',{state:'archived'})}),
  S('by-state-pending',{...pend,query:Q(OPERATOR,'by-state',{state:'pending'})}),
  S('by-state-awaiting-ack',{dispatched:['skeleton-ruling',pilot],
   arrivals:pA,deliveries:pD,query:Q(OPERATOR,'by-state',{state:'awaiting-ack'})}),
  S('by-state-returned',{...pend,returns:rtn.filter(r=>r.stepId===pilot),
   query:Q(OPERATOR,'by-state',{state:'returned'})}),
  S('by-step-pilot',{...full,query:Q(OPERATOR,'by-step',{stepId:pilot})}),
  S('duplicate-query',{...full,query:Q(OPERATOR,'detail'),
   seenQueries:{[Q(OPERATOR,'detail').queryRef]:
    JSON.stringify([OPERATOR,'detail','','',1])}}),
  S('public-blocked',{...full,query:Q('public','summary')}),
  S('unknown-querier',{...full,query:Q('liudi-s2','detail')}),
  S('unknown-state',{...full,query:Q(OPERATOR,'by-state',{state:'whatever'})}),
  S('unknown-step',{...full,query:Q(OPERATOR,'by-step',{stepId:'nope'})}),
  S('page-over',{...full,query:Q(OPERATOR,'detail',{page:99})}),
  S('page-size-over',{...full,query:Q(OPERATOR,'detail',{pageSize:50})}),
  S('rate-over',{...full,query:Q(OPERATOR,'detail',{queryCount:61})}),
  S('mutate-blocked',{...full,query:Q(OPERATOR,'detail',{mutate:true})}),
  S('query-ref-reuse',{...full,query:Q(OPERATOR,'detail'),
   seenQueries:{[Q(OPERATOR,'detail').queryRef]:'other'}}),
  S('field-missing',{...full,query:{querier:OPERATOR}}),
  S('credential-key',{...full,query:Q(OPERATOR,'detail',{token:'x'})}),
  S('claim-closed',{...full,query:Q(OPERATOR,'summary'),claim:'closed'}),
  S('claim-api-for-sale',{...full,query:Q(OPERATOR,'summary'),claim:'apiForSale'})];}
export function build(){
 const all=orders();const sp=specs();const sc=scenarios();
 let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={orders:all.length,expectedReceipts:sp.length,
  commanderReceipts:sp.filter(r=>r.ruler==='commander').length,
  jamesReceipts:sp.filter(r=>r.ruler==='james').length,
  receiptOrders:all.filter(o=>o.expectedReceipts>0).length,
  zeroExpectedOrders:all.filter(o=>o.expectedReceipts===0).length,
  outsideLedgerReceipts:1,queryFields:QUERY_FIELDS.length,
  resultFields:RESULT_FIELDS.length,states:STATES.length,gates:10,
  pageCap:PAGE_CAP,rateCap:RATE_CAP,
  specErrors:0,trueDispatched:0,trueQueries:0,trueCounted:0,
  completeOrders:0,releasedRoads:0,releasedWaves:0,litDesks:0,
  nextBatchUnlocked:0,trueRoadsConnected:0,closed:false,deleted:false};
 const fingerprint=sha(JSON.stringify(sp.map(r=>r.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,queryFields:QUERY_FIELDS,resultFields:RESULT_FIELDS,
  states:STATES,specs:sp,scenarios:sc,totals,bodyBytes,fingerprint,
  boundary:BOUNDARY,judgement:'receipt-query-precondition-awaiting-queries',
  note:'查询≠已确认≠已计入≠已归档≠已放行≠已点亮≠已关闭;登记席全查明细/指挥官本席明细+汇总/James只汇总计数/公开挡,结果白名单6字段不带凭证与证据内容,单页10限速60提案,查询只读不改状态不产生ack;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
export function validate(p){
 const e=[];if(!p||typeof p!=='object')return{ok:false,errors:['not-object']};
 const s=JSON.stringify(p);
 for(const w of ['"conclusion":"','荐股','预言'])if(s.includes(w))e.push(`forbidden:${w}`);
 const b=p.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released',
  'dispatched','connectedToTrueSource','flipped','closed'])
  if(b[k]!==false)e.push(`boundary:${k}`);
 if(b.conclusion!==null)e.push('conclusion-not-null');
 if(b.finalRuling!=='james')e.push('final-ruling');
 const t=p.totals||{};
 if(t.orders!==103||t.expectedReceipts!==41)e.push('totals');
 if(t.commanderReceipts!==37||t.jamesReceipts!==4)e.push('ruler-split');
 if(t.receiptOrders!==21||t.zeroExpectedOrders!==82)e.push('order-split');
 if(t.trueQueries!==0||t.trueCounted!==0||t.litDesks!==0
  ||t.deleted!==false)e.push('true-state');
 if(!Array.isArray(p.specs)||p.specs.length!==41
  ||new Set(p.specs.map(r=>r.fingerprint)).size!==41)e.push('specs');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==26)e.push('scenarios');
 else{
  const full=p.scenarios.find(x=>x.id==='full-summary');
  if(!full||full.summary.archived!==41||full.counted!==41
   ||full.completeOrders!==103||full.closed!==false
   ||full.nextBatchUnlocked!==0)e.push('full');
  const d=p.scenarios.find(x=>x.id==='full-detail-page1');
  if(!d||d.total!==41||d.result.length!==10)e.push('detail');
  const c=p.scenarios.find(x=>x.id==='commander-detail');
  if(!c||c.total!==37)e.push('commander-own');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--deliver','--ack',
  '--return','--archive','--query','--flip','--close','--release','--light','--delete'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执查询前置,不查询不归档不回送不投递不确认不登记不派发不放行不点亮不关闭不删除');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-query-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-query-precondition-page-2026-12-23.md'),
   `# 军师回执查询(一页,未发送)\n\n41封逐封查询规格(指挥官37/James4):登记席liudi-s1全查明细、指挥官只查本席37封明细+全汇总、James只看汇总计数明细挡、公开一律挡;结果白名单6字段(stepId/kind/letterRef/ruler/category/state)不带凭证与证据内容,状态6种(archived/counted/returned/pending/awaiting-ack/not-arrived),单页上限10、限速60(提案),查询只读不改状态不产生ack,重复查询幂等。真查询0、计入0、放行路0/5、点亮0/31、真路0、未关闭。查询≠已关闭。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
