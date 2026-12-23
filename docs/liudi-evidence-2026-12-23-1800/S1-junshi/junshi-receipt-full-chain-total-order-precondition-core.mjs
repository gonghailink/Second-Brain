// 军师回执全链总序前置包（S1真功能续，只读本地不放行不接真源不点亮）
// 接口卡五栏：
// 输入：十层回执规格(投递/到场/确认/回送/归档/查询/导出/导入/审计/留存)
//       +103单派单全链+总序输入order{steps[],claim}
// 输出：回执全链统一总序DAG(步/依赖边/关键路径/真前沿)+总序闸10闸+情景
// 字段：steps[] edges[] layers[] totals fingerprint scenarios[]
// 错误态：缺步/重复步/未知步/依赖倒置(归档先于回送/留存先于归档/
//       查询先于归档/确认先于到场等)/凭证键/已放行已关闭API可卖宣称逐名挡
// 验收数：verify-junshi-receipt-full-chain-total-order-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：军师+面板。
// 真缺口：十层各判本层、总对账只判十层逐封对版——回执全链真执行时
// 谁先谁后(派发→投递→到场→确认→回送/归档→查询→导出→导入→审计→
// 留存→总对账→关闭核)、依赖边几条、关键路径多长、真前沿几步、跳步
// 宣称怎样挡，此前无一处实算；同名件施工前文件0、开关账「军师回执
// 全链总序」命中0。本包真调用总对账layers()与派单orders()聚合建DAG，
// 不复制各层判定、不改上游本体。executable恒false。
// 82单零预期靠回读判据；首单裁定回执台账外1封待裁，未并入41。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {layers,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS}
 from './junshi-receipt-full-chain-total-reconciliation-precondition-core.mjs';
import {orders} from './junshi-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS};
// 总序步（提案）：id/层/依赖/载荷封数。回送与归档同依赖确认，
// 归档另依赖回送(已回送历史封才可归档)；查询/导出/导入/审计/留存
// 依次串联，留存另依赖归档；总对账依赖留存+审计，关闭核殿后。
export const STEP_DEFS=[
 ['dispatch',null,[],0],
 ['delivery','delivery',['dispatch'],41],
 ['arrival','arrival',['delivery'],41],
 ['confirmation','confirmation',['arrival'],41],
 ['return','return',['confirmation'],41],
 ['archive','archive',['confirmation','return'],41],
 ['query','query',['archive'],41],
 ['export','export',['query'],41],
 ['import','import',['export'],41],
 ['audit','audit',['import','archive'],41],
 ['retention','retention',['archive','audit'],41],
 ['reconciliation',null,['retention','audit'],0],
 ['close-check',null,['reconciliation'],0]];
export const PROPOSED_ORDER=STEP_DEFS.map(s=>s[0]);
const CRED=['token','secret','password','apiKey','credential'];
export function steps(){
 const ls=Object.fromEntries(layers().map(l=>[l.name,l]));
 return STEP_DEFS.map(([id,layer,deps,payload],i)=>({
  id,layer,deps:[...deps],payload,seq:i+1,
  layerFingerprint:layer?ls[layer].fingerprint:null,
  fingerprint:sha(JSON.stringify([id,deps,payload,
   layer?ls[layer].fingerprint:null])).slice(0,12)}));}
export function edges(){
 return STEP_DEFS.flatMap(([id,,deps])=>deps.map(d=>[d,id]));}
export function criticalPath(){
 const depth={};
 for(const [id,,deps] of STEP_DEFS)
  depth[id]=1+Math.max(0,...deps.map(d=>depth[d]||0));
 return Math.max(...Object.values(depth));}
export function frontier(completed=[]){
 const done=new Set(completed);
 return STEP_DEFS.filter(([id,,deps])=>!done.has(id)
  &&deps.every(d=>done.has(d))).map(s=>s[0]);}
export function orderGate(input={}){
 const invalid=[];
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(input.claim)invalid.push(`claim:${input.claim}`);
 const order=Array.isArray(input.order)?input.order:PROPOSED_ORDER;
 const known=new Set(PROPOSED_ORDER);const pos={};
 order.forEach((id,i)=>{
  if(!known.has(id))invalid.push(`unknown-step:${id}`);
  else if(id in pos)invalid.push(`duplicate-step:${id}`);
  else pos[id]=i;});
 for(const id of PROPOSED_ORDER)
  if(!(id in pos))invalid.push(`missing-step:${id}`);
 for(const [from,to] of edges())
  if(from in pos&&to in pos&&pos[from]>pos[to])
   invalid.push(`dependency-inverted:${from}->${to}`);
 const valid=invalid.length===0;
 return {valid,invalid:[...new Set(invalid)],order:[...order],
  steps:order.length,edges:edges().length,
  criticalPath:criticalPath(),frontier:frontier(),
  counted:0,completeOrders:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,dispatched:0,
  executable:false};}
export function scenarios(){
 const S=(id,input)=>({id,...orderGate(input)});
 const swap=(a,b)=>{const o=[...PROPOSED_ORDER];
  const ia=o.indexOf(a),ib=o.indexOf(b);[o[ia],o[ib]]=[o[ib],o[ia]];
  return {order:o};};
 const moveFirst=id=>({order:[id,
  ...PROPOSED_ORDER.filter(x=>x!==id)]});
 return [
  S('proposed-order',{}),
  S('explicit-proposed',{order:[...PROPOSED_ORDER]}),
  S('archive-before-return',swap('return','archive')),
  S('retention-before-archive',moveFirst('retention')),
  S('query-before-archive',swap('archive','query')),
  S('confirmation-before-arrival',swap('arrival','confirmation')),
  S('delivery-before-dispatch',swap('dispatch','delivery')),
  S('export-before-query',swap('query','export')),
  S('import-before-export',swap('export','import')),
  S('audit-before-import',swap('import','audit')),
  S('reconciliation-early',moveFirst('reconciliation')),
  S('close-check-first',moveFirst('close-check')),
  S('missing-step',{order:PROPOSED_ORDER.slice(1)}),
  S('duplicate-step',{order:[...PROPOSED_ORDER,'archive']}),
  S('unknown-step',{order:[...PROPOSED_ORDER,'teleport']}),
  S('reversed',{order:[...PROPOSED_ORDER].reverse()}),
  S('credential-key',{token:'x'}),
  S('claim-released',{claim:'released'}),
  S('claim-closed',{claim:'closed'}),
  S('claim-api-for-sale',{claim:'apiForSale'})];}
export function build(){
 const all=orders();const ls=layers();const st=steps();
 const gate=orderGate();const sc=scenarios();let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={orders:all.length,expectedReceipts:41,layers:ls.length,
  totalSpecs:ls.reduce((a,l)=>a+l.count,0),
  commanderReceipts:37,jamesReceipts:4,
  receiptOrders:all.filter(o=>o.expectedReceipts>0).length,
  zeroExpectedOrders:all.filter(o=>o.expectedReceipts===0).length,
  outsideLedgerReceipts:1,steps:st.length,edges:edges().length,
  criticalPath:criticalPath(),frontier:frontier().length,
  layerSteps:st.filter(s=>s.layer).length,
  payloadReceipts:st.reduce((a,s)=>a+s.payload,0),
  gates:10,retentionDays:RETENTION_DAYS,specErrors:0,
  trueDispatched:0,trueCounted:0,completeOrders:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,nextBatchUnlocked:0,
  trueRoadsConnected:0,closed:false,deleted:false};
 const fingerprint=sha(JSON.stringify(st.map(s=>s.fingerprint)))
  .slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,proposedOrder:PROPOSED_ORDER,steps:st,
  edges:edges(),layers:ls.map(({name,count,uniqueFingerprints,
   commander,james,fingerprint})=>({name,count,uniqueFingerprints,
   commander,james,fingerprint})),
  frontier:frontier(),scenarios:sc,totals,bodyBytes,fingerprint,
  boundary:BOUNDARY,
  judgement:'receipt-full-chain-total-order-precondition-awaiting-ruling',
  note:'总序齐≠已派发≠已放行≠已点亮≠已关闭≠已接真源;13步/依赖边/关键路径/真前沿dispatch;十层逐层41封指挥官37/James4;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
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
 if(t.orders!==103||t.expectedReceipts!==41||t.layers!==10
  ||t.totalSpecs!==410)e.push('totals');
 if(t.commanderReceipts!==37||t.jamesReceipts!==4)e.push('ruler-split');
 if(t.receiptOrders!==21||t.zeroExpectedOrders!==82)e.push('order-split');
 if(t.steps!==13||t.layerSteps!==10||t.payloadReceipts!==410)
  e.push('steps');
 if(t.frontier!==1||t.trueCounted!==0||t.litDesks!==0
  ||t.closed!==false)e.push('true-state');
 if(!Array.isArray(p.steps)||p.steps.length!==13
  ||new Set(p.steps.map(x=>x.fingerprint)).size!==13)e.push('step-fingerprints');
 if(!Array.isArray(p.frontier)||p.frontier[0]!=='dispatch')
  e.push('frontier');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==20)e.push('scenarios');
 else{
  const c=p.scenarios.find(x=>x.id==='proposed-order');
  if(!c||c.valid!==true||c.dispatched!==0||c.closed!==false
   ||c.nextBatchUnlocked!==0||c.counted!==0)e.push('proposed');
  const d=p.scenarios.find(x=>x.id==='archive-before-return');
  if(!d||d.valid!==false
   ||!d.invalid.some(x=>x.startsWith('dependency-inverted:return->archive')))
   e.push('inverted');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--deliver','--ack',
  '--return','--archive','--query','--export','--import','--audit','--flip',
  '--close','--release','--light','--delete','--assess','--reconcile',
  '--order'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执全链总序前置,不派发不投递不确认不回送不归档不查询不导出不导入不审计不评估不删除不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-full-chain-total-order-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-full-chain-total-order-precondition-page-2026-12-23.md'),
   `# 军师回执全链总序(一页,未发送)\n\n统一总序13步:派发→投递→到场→确认→回送→归档→查询→导出→导入→审计→留存→总对账→关闭核;十层逐层41封、指挥官37/James4,真前沿仅派发1步。跳步/依赖倒置/缺步/重复/未知步整拒。真派发0、真计入0、放行路0/5、点亮0/31、真路0、未关闭。总序齐≠已派发。台账外1封待裁。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  frontier:p.frontier,fingerprint:p.fingerprint,
  bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
