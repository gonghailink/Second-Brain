// 军师全链总对账包（S1真功能续，只读本地不放行不接真源不点亮不追加）
// 接口卡五栏：
// 输入：十一层status实数(节稿总对账/点亮波放行/截图验收/真路放行/双轴施工序/
//       批准卡合并/脚本登记/句式登记/开卡总对账/施工回读/翻牌关闭)+本体只读字节
// 输出：逐层五件套台账+跨层对版检+必需回执总台账+全链闸情景+真状态+总判定
// 字段：layers[] checks[] receiptLedger scenarios[] totals boundary fingerprint
// 错误态：预言/荐股/结论字段整拒；冒充已放行/已点亮/已接真源/API可卖整拒；
//       跳层宣称全链/单轴翻满冒充整件/回执齐冒充已关闭/同信跨封复用/
//       带条件/错席/登记席=裁席/凭证键逐名挡
// 验收数：verify-junshi-full-chain-total-reconciliation.mjs 全过
// 唯一操作人 liudi-s1，不部署不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：十一层逐层交付后无全链总面——逐层五件套齐否、31桌/5波/5路/71步/
// 10卡/60判据/10翻牌跨层对版否、全链到底欠几封回执归哪席、跳层宣称挡不挡，
// 无一处实算；同名件施工前文件0、开关账「军师全链总对账」命中0。
// 本包只读聚合各层status实数，不复制上游判定、不改上游本体。executable恒false。
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export const OPERATOR='liudi-s1';
export const BOUNDARY={deployed:false,registeredOnBus:false,apiForSale:false,
 accepted:false,executed:false,appendedToBody:false,lit:false,released:false,
 dispatched:false,connectedToTrueSource:false,cardShown:false,announced:false,
 scriptWritten:false,registered:false,flipped:false,closed:false,
 skeletonOnly:true,synthetic:true,finalRuling:'james',conclusion:null,
 trueRoadsConnected:0,ruling:null};
export const LAYER_DEFS=[
 ['section-draft','junshi-section-draft-total-reconciliation','verify-junshi-section-draft-total-reconciliation'],
 ['lighting-wave','junshi-lighting-wave-release-precondition','verify-junshi-lighting-wave-release-precondition'],
 ['screenshot','junshi-screenshot-acceptance-precondition','verify-junshi-screenshot-acceptance-precondition'],
 ['true-road','junshi-desk-true-road-release-precondition','verify-junshi-desk-true-road-release-precondition'],
 ['dual-axis-order','junshi-dual-axis-construction-order-precondition','verify-junshi-dual-axis-construction-order-precondition'],
 ['card-merge-plan','junshi-approval-card-merge-plan-precondition','verify-junshi-approval-card-merge-plan-precondition'],
 ['script-registry','junshi-merged-script-registry-precondition','verify-junshi-merged-script-registry-precondition'],
 ['announce-registry','junshi-card-announce-phrasing-registry-precondition','verify-junshi-card-announce-phrasing-registry-precondition'],
 ['card-total','junshi-card-precondition-total-reconciliation','verify-junshi-card-precondition-total-reconciliation'],
 ['readback','junshi-construction-readback-acceptance-precondition','verify-junshi-construction-readback-acceptance-precondition'],
 ['flip-close','junshi-flip-close-precondition','verify-junshi-flip-close-precondition']];
function layerFiles(base,verify){
 return [`${base}-core.mjs`,`${verify}.mjs`,`${base}-status-2026-12-23.json`,
  `${base}-page-2026-12-23.md`,`${base}-evidence-2026-12-23.md`];}
export function buildLayers(){
 return LAYER_DEFS.map(([id,base,verify],i)=>{
  const files=layerFiles(base,verify);
  const present=files.filter(f=>existsSync(join(HERE,f)));
  const bytes=present.reduce((a,f)=>a+statSync(join(HERE,f)).size,0);
  let totals={},bodyBytes=null;
  try{const d=JSON.parse(readFileSync(join(HERE,files[2]),'utf8'));
   totals=d.totals||{};bodyBytes=d.bodyBytes??null;}catch{}
  return {order:i+1,id,base,files,present:present.length,complete:present.length===5,
   bytes,totals,bodyBytes,executable:false};});}
export function crossChecks(layers){
 const t=id=>layers.find(l=>l.id===id)?.totals||{};
 const C=[];
 const add=(id,pass,detail)=>C.push({id,pass:!!pass,detail});
 add('layers-complete-11',layers.length===11&&layers.every(l=>l.complete),'11/11五件套');
 add('desks-31-aligned',[t('section-draft').desks,t('lighting-wave').desks,
  t('screenshot').desks,t('true-road').desks,t('dual-axis-order').desks,
  t('flip-close').desksTotal].every(v=>v===31),'31桌六层对版');
 add('section-bytes-aligned',t('section-draft').sectionBytesSum===34410&&
  t('lighting-wave').sectionBytesSum===34410,'节字节34410');
 add('waves-roads-5',t('lighting-wave').waves===5&&t('true-road').roads===5&&
  t('dual-axis-order').waves===5&&t('dual-axis-order').roads===5,'5波5路');
 add('shots-40',t('screenshot').plannedShots===40&&t('dual-axis-order').screenshotShotsPlanned===40,'截图计划40');
 add('order-71',t('dual-axis-order').steps===71&&t('dual-axis-order').edges===152&&
  t('dual-axis-order').criticalPath===21,'71步152边关键路径21');
 add('cards-10-aligned',[t('card-merge-plan').cards,t('script-registry').totalCards,
  t('announce-registry').totalCards,t('card-total').totalCards].every(v=>v===10),'10卡四层对版');
 add('mergeable-0',t('card-merge-plan').mergeablePairs===0&&t('card-total').mergeablePairs===0,'可合并0/45对');
 add('readback-60',t('readback').steps===10&&t('readback').criteriaTotal===60,'十步60判据');
 add('flip-10-close-6',t('flip-close').steps===10&&t('flip-close').closeCriteria===6,'十翻牌关闭判据6');
 add('seats-aligned',t('readback').commanderAcceptance===9&&t('readback').jamesAcceptance===1&&
  t('flip-close').commanderFlip===9&&t('flip-close').jamesFlip===1,'指挥官9James1保留域对版');
 add('true-state-zero',layers.every(l=>{const x=l.totals;
   return (x.receiptsOnFile??0)===0&&(x.litDesks??0)===0&&
   (x.releasedRoads??0)===0&&(x.trueRoadsConnected??0)===0;}),'真回执/点亮/放行/真路全0');
 return C;}
export function receiptLedger(){
 // 提案台账:开卡三层30封(指挥官27/James3)+翻牌10封(9/1)+关闭1封(指挥官)
 const rows=[
  {id:'card-precondition',count:30,commander:27,james:3,onFile:0},
  {id:'flip',count:10,commander:9,james:1,onFile:0},
  {id:'close',count:1,commander:1,james:0,onFile:0}];
 return {rows,total:41,commander:37,james:4,onFile:0,remaining:41};}
const CRED=['token','secret','password','apiKey','credential'];
export function chainGate({completedLayers=[],receipts=[],claim=null}={}){
 const ids=LAYER_DEFS.map(l=>l[0]);const invalid=[];
 if(claim)invalid.push(`claim:${claim}`);
 const seen=new Set();
 for(const id of completedLayers){
  if(!ids.includes(id))invalid.push(`unknown-layer:${id}`);
  if(seen.has(id))invalid.push(`duplicate-layer:${id}`);seen.add(id);}
 // 跳层:完成集须为前缀
 const prefix=ids.slice(0,seen.size);
 const isPrefix=prefix.every(id=>seen.has(id));
 if(seen.size&&!isPrefix)invalid.push('layer-skip');
 const refs=new Set();let counted=0;
 for(const r of receipts){
  if(!r||typeof r!=='object'){invalid.push('bad-receipt');continue;}
  if(CRED.some(k=>k in r))invalid.push('credential-key');
  if(r.conditional)invalid.push('conditional-receipt');
  if(r.registrar&&r.ruler&&r.registrar===r.ruler)invalid.push('registrar-equals-ruler');
  if(r.letterRef&&refs.has(r.letterRef))invalid.push('letter-ref-reuse');
  if(r.letterRef)refs.add(r.letterRef);
  if(!r.conditional&&!(r.registrar&&r.registrar===r.ruler)&&
     !CRED.some(k=>k in r))counted++;}
 const frontier=ids[seen.size]??null;
 return {completed:seen.size,frontier,countedReceipts:counted,
  readyForClose:seen.size===11&&counted>=41&&invalid.length===0,
  closed:false,executable:false,invalid};}
function simReceipts(n){return Array.from({length:n},(_,i)=>
 ({letterRef:`SIM-${i+1}`,ruler:i%10===9?'james':'commander',registrar:'liudi-s1'}));}
export function scenarios(){
 const ids=LAYER_DEFS.map(l=>l[0]);
 const S=(id,input)=>({id,...chainGate(input)});
 return [
  S('empty',{}),
  S('first-layer',{completedLayers:ids.slice(0,1)}),
  S('to-card-total',{completedLayers:ids.slice(0,9)}),
  S('all-layers-no-receipts',{completedLayers:ids}),
  S('all-layers-40-receipts',{completedLayers:ids,receipts:simReceipts(40)}),
  S('all-layers-41-receipts',{completedLayers:ids,receipts:simReceipts(41)}),
  S('skip-to-flip',{completedLayers:['flip-close']}),
  S('skip-middle',{completedLayers:[...ids.slice(0,3),ids[10]]}),
  S('duplicate-layer',{completedLayers:[ids[0],ids[0]]}),
  S('unknown-layer',{completedLayers:['nope']}),
  S('letter-reuse',{completedLayers:ids,receipts:[...simReceipts(40),
    {letterRef:'SIM-1',ruler:'commander',registrar:'liudi-s1'}]}),
  S('conditional',{completedLayers:ids,receipts:[...simReceipts(40),
    {letterRef:'SIM-X',conditional:true,ruler:'commander',registrar:'liudi-s1'}]}),
  S('claim-closed',{completedLayers:ids,receipts:simReceipts(41),claim:'closed'}),
  S('claim-api-for-sale',{claim:'apiForSale'})];}
export function build(){
 const layers=buildLayers();const checks=crossChecks(layers);
 const ledger=receiptLedger();
 let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={layers:11,layersComplete:layers.filter(l=>l.complete).length,
  layerFiles:layers.reduce((a,l)=>a+l.present,0),
  layerBytes:layers.reduce((a,l)=>a+l.bytes,0),
  checks:checks.length,checksPass:checks.filter(c=>c.pass).length,
  desks:31,waves:5,roads:5,orderSteps:71,cards:10,readbackCriteria:60,
  flips:10,closeCriteria:6,requiredReceipts:ledger.total,
  commanderReceipts:ledger.commander,jamesReceipts:ledger.james,
  receiptsOnFile:0,remainingReceipts:ledger.remaining,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
  readyForClose:false,closed:false};
 const fingerprint=sha(JSON.stringify({layers:layers.map(l=>[l.id,l.present]),
  checks:checks.map(c=>[c.id,c.pass]),ledger})).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',layers,checks,
  receiptLedger:ledger,scenarios:scenarios(),totals,bodyBytes,fingerprint,
  boundary:BOUNDARY,judgement:'full-chain-total-reconciliation-awaiting-receipts',
  note:'全链总对账齐≠已放行≠已点亮≠已接真源≠已关闭;真回执0,真路0,API不外卖,终裁James,不自销账'};}
export function validate(p){
 const e=[];if(!p||typeof p!=='object')return{ok:false,errors:['not-object']};
 const s=JSON.stringify(p);
 for(const k of CRED)if(s.includes(`"${k}"`))e.push(`credential-key:${k}`);
 for(const w of ['"conclusion":"','荐股','预言'])if(s.includes(w))e.push(`forbidden:${w}`);
 const b=p.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released',
  'connectedToTrueSource','flipped','closed'])if(b[k]!==false)e.push(`boundary:${k}`);
 if(b.conclusion!==null)e.push('conclusion-not-null');
 if(b.finalRuling!=='james')e.push('final-ruling');
 if(p.totals?.layersComplete!==11)e.push('layers-not-11');
 if(p.totals?.checksPass!==p.totals?.checks)e.push('checks-not-all-pass');
 if(p.totals?.requiredReceipts!==41)e.push('receipts-not-41');
 if(p.totals?.receiptsOnFile!==0)e.push('receipts-on-file');
 if(p.totals?.trueRoadsConnected!==0)e.push('true-roads');
 if(p.totals?.closed!==false)e.push('closed');
 return{ok:e.length===0,errors:e};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--flip','--close','--release','--light'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读总对账,不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-full-chain-total-reconciliation-status-2026-12-23.json'),
   JSON.stringify(p,null,2)+'\n');
  writeFileSync(join(HERE,'junshi-full-chain-total-reconciliation-page-2026-12-23.md'),
   `# 军师全链总对账(一页,未发送)\n\n十一层五件套 ${p.totals.layersComplete}/11,跨层检 ${p.totals.checksPass}/${p.totals.checks},必需回执 ${p.totals.requiredReceipts}封(指挥官${p.totals.commanderReceipts}/James${p.totals.jamesReceipts})在册0。\n\n真状态:已放行路0/5,已放行波0/5,已点亮0/31,真路0,未关闭。军师API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({totals:p.totals,validate:v,fingerprint:p.fingerprint},null,2));
 process.exit(v.ok?0:1);}
