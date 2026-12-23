// 军师全链总序前置包（S1真功能续，只读本地不放行不接真源不点亮不追加）
// 接口卡五栏：
// 输入：全链总对账(十一层/41封)+双轴施工序71步+开卡总对账10场+施工回读十步60判据+翻牌关闭十步
// 输出：统一DAG总序节点/依赖边/深度层/关键路径/真前沿/解锁曲线+总序闸情景+真状态+总判定
// 字段：nodes[] layers[] scenarios[] totals boundary fingerprint
// 错误态：跳段/翻牌先于回读/关闭先行/开卡步先于登记/保留域抢跑/缺步/重复/未知/
//       同信跨步/派发席=裁席/宣称已放行已点亮已接真源API可卖/凭证键逐名挡
// 验收数：verify-junshi-full-chain-total-order-precondition.mjs 全过
// 唯一操作人 liudi-s1，不部署不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：全链总对账只证十一层对版与41封台账、双轴序只排71步、开卡只排10场、
// 回读/翻牌各判本层——五面拼成一条总序时谁先谁后、开卡登记插在哪步之前、
// 关键路径多长、真前沿几步、跳步宣称怎样挡，无一处实算；同名件施工前文件0、
// 开关账「军师全链总序」命中0。本包只读聚合上游status实数(施工71步/回读十步/翻牌十步/开卡10场/全链十一层)，
// 不复制判定、不改上游本体。executable恒false，总序齐≠已派发≠已放行。
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { receiptLedger } from './junshi-full-chain-total-reconciliation-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export const OPERATOR='liudi-s1';
export const BOUNDARY={deployed:false,registeredOnBus:false,apiForSale:false,
 accepted:false,executed:false,appendedToBody:false,lit:false,released:false,
 dispatched:false,connectedToTrueSource:false,cardShown:false,announced:false,
 scriptWritten:false,registered:false,flipped:false,closed:false,
 skeletonOnly:true,synthetic:true,finalRuling:'james',conclusion:null,
 trueRoadsConnected:0,ruling:null};
let _nodes=null;
export function buildNodes(){
 if(_nodes)return _nodes;
 const nodes=[];const add=(id,phase,ruler,deps,extra={})=>
  nodes.push({id,phase,ruler,deps:[...new Set(deps)],status:'pending',
   executable:false,...extra});
 add('skeleton-ruling','ruling','commander',[],{note:'31桌节稿定版提案,235格类提案裁定面'});
 const card=JSON.parse(readFileSync(join(HERE,'junshi-card-precondition-total-reconciliation-status-2026-12-23.json'),'utf8'));
 for(const r of card.rows)
  add(`card-reg-${r.stepId}`,'card-registration',r.ruler,['skeleton-ruling'],
   {cards:1,receipts:3,round:r.round,retained:r.retained});
 const steps=JSON.parse(readFileSync(join(HERE,'junshi-dual-axis-construction-order-precondition-status-2026-12-23.json'),'utf8')).steps;
 for(const s of steps){
  const deps=[...s.deps];
  if(s.id==='panel-w1-receipt'||s.kind==='precondition-evidence')deps.push('skeleton-ruling');
  if(s.cards===1)deps.push(`card-reg-${s.id}`);
  add(s.id,'construction',s.ruler||'commander',deps,{axis:s.axis,kind:s.kind,cards:s.cards});}
 for(const s of JSON.parse(readFileSync(join(HERE,'junshi-construction-readback-acceptance-precondition-status-2026-12-23.json'),'utf8')).steps){
  const term=s.stepId.startsWith('panel-')
   ?s.stepId.replace('-append','-screenshot')
   :s.stepId.replace('-connect','-readback');
  add(`readback-accept-${s.stepId}`,'readback-acceptance',
   s.retained?'james':'commander',[term],{criteria:6,retained:!!s.retained});}
 const flips=JSON.parse(readFileSync(join(HERE,'junshi-flip-close-precondition-status-2026-12-23.json'),'utf8')).flips;let prevPanelFlip=null;
 for(const f of flips){
  const deps=[`readback-accept-${f.stepId}`];
  if(f.axis==='panel'&&prevPanelFlip)deps.push(prevPanelFlip);
  add(`flip-${f.stepId}`,'flip',f.flipSeat,deps,
   {desks:f.desks,retained:f.retained,receipts:1});
  if(f.axis==='panel')prevPanelFlip=`flip-${f.stepId}`;}
 const joins=steps.filter(s=>s.axis==='join').map(s=>s.id);
 add('close','close','commander',
  [...flips.map(f=>`flip-${f.stepId}`),...joins],{criteria:6,receipts:1});
 // depth = longest path
 const byId=new Map(nodes.map(n=>[n.id,n]));
 const depth=id=>{const n=byId.get(id);
  if(n.depth)return n.depth;
  n.depth=n.deps.length?1+Math.max(...n.deps.map(depth)):1;return n.depth;};
 nodes.forEach(n=>depth(n.id));
 _nodes=nodes.sort((a,b)=>a.depth-b.depth||a.id.localeCompare(b.id));return _nodes;}
export function layersOf(nodes){
 const max=Math.max(...nodes.map(n=>n.depth));const out=[];let cum=0;
 for(let d=1;d<=max;d++){const ids=nodes.filter(n=>n.depth===d).map(n=>n.id);
  cum+=ids.length;out.push({depth:d,count:ids.length,cumulative:cum,ids});}
 return out;}
const CRED=['token','secret','password','apiKey','credential'];
export function orderGate({sequence=null,claim=null,dispatcher=null,ruler=null,
 letterRefs=null}={}){
 const nodes=buildNodes();const ids=nodes.map(n=>n.id);
 const seq=sequence??ids;const invalid=[];
 if(claim)invalid.push(`claim:${claim}`);
 if(dispatcher&&ruler&&dispatcher===ruler)invalid.push('dispatcher-equals-ruler');
 if(letterRefs){const seen=new Set();
  for(const r of letterRefs){if(seen.has(r))invalid.push('letter-ref-reuse');seen.add(r);}}
 const pos=new Map();seq.forEach((id,i)=>{
  if(!ids.includes(id))invalid.push(`unknown-step:${id}`);
  if(pos.has(id))invalid.push(`duplicate-step:${id}`);pos.set(id,i);});
 for(const id of ids)if(!pos.has(id))invalid.push(`missing-step:${id}`);
 for(const n of nodes)for(const d of n.deps)
  if(pos.has(n.id)&&pos.has(d)&&pos.get(d)>pos.get(n.id))
   invalid.push(`order-violation:${d}->${n.id}`);
 return {valid:invalid.length===0,steps:seq.length,dispatched:0,
  closed:false,executable:false,invalid:[...new Set(invalid)]};}
export function scenarios(){
 const nodes=buildNodes();const ids=nodes.map(n=>n.id);
 const swap=(a,b)=>{const s=[...ids];const i=s.indexOf(a),j=s.indexOf(b);
  [s[i],s[j]]=[s[j],s[i]];return s;};
 const moveFront=id=>[id,...ids.filter(x=>x!==id)];
 const S=(id,input)=>({id,...orderGate(input)});
 // same-depth parallel reorder: reverse depth-2 layer
 const d2=nodes.filter(n=>n.depth===2).map(n=>n.id);
 const parallel=[...ids];const idx=d2.map(id=>ids.indexOf(id));
 idx.forEach((p,i)=>parallel[p]=d2[d2.length-1-i]);
 return [
  S('proposed-total-order',{}),
  S('same-depth-parallel-reorder',{sequence:parallel}),
  S('close-first',{sequence:moveFront('close')}),
  S('flip-before-readback',{sequence:swap('flip-panel-w1-append','readback-accept-panel-w1-append')}),
  S('card-step-before-registration',{sequence:swap('panel-w1-append','card-reg-panel-w1-append')}),
  S('retained-road-rush',{sequence:moveFront('road-user-auth-connect')}),
  S('join-before-panel',{sequence:moveFront('join-four-layer-entry')}),
  S('missing-close',{sequence:ids.filter(x=>x!=='close')}),
  S('duplicate-step',{sequence:[...ids,ids[0]]}),
  S('unknown-step',{sequence:[...ids.slice(1),'nope']}),
  S('letter-reuse',{letterRefs:['SIM-1','SIM-1']}),
  S('dispatcher-equals-ruler',{dispatcher:'commander',ruler:'commander'}),
  S('claim-released',{claim:'released'}),
  S('claim-api-for-sale',{claim:'apiForSale'})];}
export function build(){
 const nodes=buildNodes();const layers=layersOf(nodes);
 const chain=JSON.parse(readFileSync(join(HERE,'junshi-full-chain-total-reconciliation-status-2026-12-23.json'),'utf8'));const ledger=receiptLedger();
 const edges=nodes.reduce((a,n)=>a+n.deps.length,0);
 const byPhase=p=>nodes.filter(n=>n.phase===p).length;
 let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={nodes:nodes.length,ruling:byPhase('ruling'),
  cardRegistration:byPhase('card-registration'),
  construction:byPhase('construction'),
  readbackAcceptance:byPhase('readback-acceptance'),flip:byPhase('flip'),
  close:byPhase('close'),edges,criticalPath:layers.length,
  frontier:nodes.filter(n=>n.depth===1).length,
  frontierIds:nodes.filter(n=>n.depth===1).map(n=>n.id),
  upstreamLayers:chain.totals.layersComplete,
  upstreamChecks:`${chain.totals.checksPass}/${chain.totals.checks}`,
  requiredReceipts:ledger.total,commanderReceipts:ledger.commander,
  jamesReceipts:ledger.james,receiptsOnFile:0,dispatched:0,completed:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
  readyForClose:false,closed:false};
 const fingerprint=sha(JSON.stringify(nodes.map(n=>[n.id,n.deps]))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',nodes,layers,
  unlockCurve:layers.map(l=>l.cumulative),scenarios:scenarios(),totals,
  bodyBytes,fingerprint,boundary:BOUNDARY,
  judgement:'full-chain-total-order-precondition-awaiting-ruling',
  note:'总序齐≠已派发≠已放行≠已点亮≠已接真源≠已关闭;真回执0,真路0,API不外卖,终裁James,不自销账'};}
export function validate(p){
 const e=[];if(!p||typeof p!=='object')return{ok:false,errors:['not-object']};
 const s=JSON.stringify(p);
 for(const k of CRED)if(s.includes(`"${k}"`))e.push(`credential-key:${k}`);
 for(const w of ['"conclusion":"','荐股','预言'])if(s.includes(w))e.push(`forbidden:${w}`);
 const b=p.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released',
  'dispatched','connectedToTrueSource','flipped','closed'])
  if(b[k]!==false)e.push(`boundary:${k}`);
 if(b.conclusion!==null)e.push('conclusion-not-null');
 if(b.finalRuling!=='james')e.push('final-ruling');
 const t=p.totals||{};
 if(t.nodes!==103)e.push('nodes-not-103');
 if(t.construction!==71)e.push('construction-not-71');
 if(t.requiredReceipts!==41)e.push('receipts-not-41');
 if(t.receiptsOnFile!==0||t.dispatched!==0||t.completed!==0)e.push('true-state');
 if(t.trueRoadsConnected!==0)e.push('true-roads');
 if(t.closed!==false)e.push('closed');
 const ids=new Set((p.nodes||[]).map(n=>n.id));
 if(ids.size!==(p.nodes||[]).length)e.push('duplicate-node');
 for(const n of p.nodes||[])for(const d of n.deps)
  if(!ids.has(d))e.push(`dangling-dep:${d}`);
 return{ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--flip','--close','--release','--light'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读总序,不派发不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-full-chain-total-order-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,2)+'\n');
  writeFileSync(join(HERE,'junshi-full-chain-total-order-precondition-page-2026-12-23.md'),
   `# 军师全链总序(一页,未发送)\n\n统一DAG ${p.totals.nodes}步(定版${p.totals.ruling}+开卡登记${p.totals.cardRegistration}+施工${p.totals.construction}+回读验收${p.totals.readbackAcceptance}+翻牌${p.totals.flip}+关闭${p.totals.close}),依赖边${p.totals.edges},关键路径${p.totals.criticalPath}步,真前沿${p.totals.frontier}步(${p.totals.frontierIds.join(',')})。必需回执${p.totals.requiredReceipts}封在册0。\n\n真状态:已派发0,已放行路0/5,已放行波0/5,已点亮0/31,真路0,未关闭。军师API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({totals:p.totals,unlockCurve:p.unlockCurve,
  validate:v,fingerprint:p.fingerprint},null,2));
 process.exit(v.ok?0:1);}
