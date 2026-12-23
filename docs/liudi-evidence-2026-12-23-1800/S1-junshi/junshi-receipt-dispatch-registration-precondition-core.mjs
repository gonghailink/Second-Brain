// 军师回执派单登记前置包（S1真功能续，只读本地不放行不接真源不点亮）
// 接口卡五栏：
// 输入：回执全链总序13步(派发+十层+总对账+关闭核,依赖边16,真前沿dispatch)
//       +登记输入register{registrations[],completed[],night,offline,claim}
// 输出：13单登记规格(单号/防重码/指纹钉步指纹)+登记闸11闸+情景
// 字段：specs[] totals fingerprint scenarios[]
// 错误态：未知步/重复登记/指纹漂移/登记席≠liudi-s1/登记席=裁席/同信复用/
//       用途缺/夜里离线新登记/凭证键/已派发已放行已关闭API可卖宣称逐名挡
// 验收数：verify-junshi-receipt-dispatch-registration-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：军师+面板。
// 真缺口：103单派单登记只判施工全链103单规格、回执全链总序只判13步谁先
// 谁后——13步真派前逐单登记什么(单号/防重码/钉步指纹/登记席/裁席/载荷)、
// 登记齐几单可派(登记∩依赖完成)、跳前沿只登记后单/同信复用/指纹漂移
// 怎样挡，此前无一处实算；同名件施工前文件0、开关账「军师回执派单登记」
// 命中0。本包真调用总序steps()/frontier()聚合，不复制各层判定、不改上游
// 本体。executable恒false。
// 82单零预期靠回读判据；首单裁定回执台账外1封待裁，未并入41。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {steps,frontier,edges,criticalPath,BOUNDARY,OPERATOR,CHANNEL,
 RETENTION_DAYS} from './junshi-receipt-full-chain-total-order-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS};
export const REGISTRAR='liudi-s1',RULER='commander';
const CRED=['token','secret','password','apiKey','credential'];
export function specs(){
 return steps().map(s=>{
  const slipId=`S1-RREG-${String(s.seq).padStart(2,'0')}`;
  const dedupeCode=sha(JSON.stringify([slipId,s.id,s.fingerprint])).slice(0,12);
  const base={slipId,stepId:s.id,seq:s.seq,layer:s.layer,deps:[...s.deps],
   payload:s.payload,ruler:RULER,registrar:REGISTRAR,channel:CHANNEL,
   stepFingerprint:s.fingerprint,layerFingerprint:s.layerFingerprint,
   dedupeCode};
  return {...base,fingerprint:sha(JSON.stringify(base)).slice(0,12)};});}
export function registerGate(input={}){
 const invalid=[];const sp=specs();
 const byStep=Object.fromEntries(sp.map(s=>[s.stepId,s]));
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(input.claim)invalid.push(`claim:${input.claim}`);
 const regs=Array.isArray(input.registrations)?input.registrations:[];
 const completed=new Set(Array.isArray(input.completed)?input.completed:[]);
 for(const c of completed)if(!byStep[c])invalid.push(`unknown-completed:${c}`);
 if((input.night||input.offline)&&regs.length)
  invalid.push(input.night?'night-new-registration':'offline-new-registration');
 const seen=new Set(),letters=new Map(),clean=new Set();
 for(const r of regs){
  if(!r||typeof r!=='object'){invalid.push('registration-not-object');continue;}
  for(const k of CRED)if(k in r)invalid.push(`credential-key:${k}`);
  const spec=byStep[r.stepId];
  if(!spec){invalid.push(`unknown-step:${r.stepId}`);continue;}
  if(seen.has(r.stepId))invalid.push(`duplicate-registration:${r.stepId}`);
  seen.add(r.stepId);
  if(r.slipFingerprint!==spec.fingerprint)
   invalid.push(`fingerprint-drift:${r.stepId}`);
  if(r.registrar!==REGISTRAR)
   invalid.push(r.registrar===RULER?`registrar-equals-ruler:${r.stepId}`
    :`registrar-not-liudi-s1:${r.stepId}`);
  if(!r.letterRef)invalid.push(`letter-ref-missing:${r.stepId}`);
  else if(letters.has(r.letterRef)&&letters.get(r.letterRef)!==r.stepId)
   invalid.push(`letter-ref-reuse:${r.letterRef}`);
  else letters.set(r.letterRef,r.stepId);
  if(!r.purpose)invalid.push(`purpose-missing:${r.stepId}`);
  if(r.slipFingerprint===spec.fingerprint&&r.registrar===REGISTRAR
   &&r.letterRef&&r.purpose)clean.add(r.stepId);}
 const readySteps=sp.filter(s=>clean.has(s.stepId)
  &&!completed.has(s.stepId)
  &&s.deps.every(d=>completed.has(d))).map(s=>s.stepId);
 const valid=invalid.length===0;
 return {valid,invalid:[...new Set(invalid)],
  registered:clean.size,readySteps,ready:readySteps.length,
  frontier:frontier([...completed]),completed:completed.size,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,executable:false};}
const reg=(s,over={})=>({stepId:s.stepId,slipFingerprint:s.fingerprint,
 registrar:REGISTRAR,letterRef:`SIM-${s.slipId}`,purpose:'receipt-chain',
 ...over});
export function scenarios(){
 const sp=specs(),all=sp.map(s=>reg(s));
 const S=(id,input)=>({id,...registerGate(input)});
 const one=(id,over)=>S(id,{registrations:[reg(sp[0],over)]});
 return [
  S('none-registered',{}),
  S('all-registered',{registrations:all}),
  S('frontier-only',{registrations:[reg(sp[0])]}),
  S('skip-frontier',{registrations:[reg(sp[5])]}),
  S('dispatch-completed',{registrations:all,completed:['dispatch']}),
  S('archive-deps-completed',{registrations:all,
   completed:['dispatch','delivery','arrival','confirmation','return']}),
  S('all-completed',{registrations:all,
   completed:sp.map(s=>s.stepId)}),
  S('duplicate',{registrations:[reg(sp[0]),reg(sp[0])]}),
  one('fingerprint-drift',{slipFingerprint:'deadbeef0000'}),
  one('registrar-equals-ruler',{registrar:RULER}),
  one('registrar-unknown',{registrar:'public'}),
  one('letter-ref-missing',{letterRef:''}),
  S('letter-ref-reuse',{registrations:[reg(sp[0]),
   reg(sp[1],{letterRef:`SIM-${sp[0].slipId}`})]}),
  one('purpose-missing',{purpose:''}),
  S('unknown-step',{registrations:[{stepId:'teleport',
   slipFingerprint:'x',registrar:REGISTRAR,letterRef:'SIM-X',
   purpose:'receipt-chain'}]}),
  S('unknown-completed',{registrations:all,completed:['teleport']}),
  S('night',{registrations:all,night:true}),
  S('offline',{registrations:all,offline:true}),
  S('credential-key',{token:'x'}),
  S('claim-dispatched',{claim:'dispatched'}),
  S('claim-released',{claim:'released'}),
  S('claim-closed',{claim:'closed'}),
  S('claim-api-for-sale',{claim:'apiForSale'})];}
export function build(){
 const sp=specs(),sc=scenarios();let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={slips:sp.length,fields:13,layerSlips:sp.filter(s=>s.layer).length,
  payloadReceipts:sp.reduce((a,s)=>a+s.payload,0),
  edges:edges().length,criticalPath:criticalPath(),
  frontier:frontier().length,expectedReceipts:41,
  commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,
  orders:103,receiptOrders:21,zeroExpectedOrders:82,
  gates:11,retentionDays:RETENTION_DAYS,specErrors:0,
  trueRegistered:0,trueDispatched:0,trueCounted:0,completeOrders:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,nextBatchUnlocked:0,
  trueRoadsConnected:0,closed:false,deleted:false};
 const fingerprint=sha(JSON.stringify(sp.map(s=>s.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,specs:sp,frontier:frontier(),scenarios:sc,
  totals,bodyBytes,fingerprint,boundary:BOUNDARY,
  judgement:'receipt-dispatch-registration-precondition-awaiting-registrations',
  note:'登记齐≠已派发≠已放行≠已点亮≠已关闭≠已接真源;13单逐单钉步指纹,全登记无依赖完成ready只dispatch1单;十层载荷410,回执41指挥官37/James4;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
export function validate(p){
 const e=[];if(!p||typeof p!=='object')return{ok:false,errors:['not-object']};
 const s=JSON.stringify(p);
 for(const w of ['"conclusion":"','荐股','预言'])if(s.includes(w))e.push(`forbidden:${w}`);
 const b=p.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released',
  'dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push(`boundary:${k}`);
 if(b.conclusion!==null)e.push('conclusion-not-null');
 if(b.finalRuling!=='james')e.push('final-ruling');
 const t=p.totals||{};
 if(t.slips!==13||t.layerSlips!==10||t.payloadReceipts!==410)e.push('slips');
 if(t.edges!==16||t.criticalPath!==13||t.frontier!==1)e.push('order');
 if(t.expectedReceipts!==41||t.commanderReceipts!==37
  ||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1)e.push('receipts');
 if(t.trueRegistered!==0||t.trueDispatched!==0||t.trueCounted!==0
  ||t.litDesks!==0||t.closed!==false)e.push('true-state');
 if(!Array.isArray(p.specs)||p.specs.length!==13
  ||new Set(p.specs.map(x=>x.fingerprint)).size!==13
  ||new Set(p.specs.map(x=>x.slipId)).size!==13
  ||new Set(p.specs.map(x=>x.dedupeCode)).size!==13)e.push('spec-unique');
 if(!Array.isArray(p.frontier)||p.frontier[0]!=='dispatch')e.push('frontier');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==23)e.push('scenarios');
 else{
  const c=p.scenarios.find(x=>x.id==='all-registered');
  if(!c||c.valid!==true||c.registered!==13||c.ready!==1
   ||c.readySteps[0]!=='dispatch'||c.dispatched!==0||c.closed!==false)
   e.push('all-registered');
  const d=p.scenarios.find(x=>x.id==='skip-frontier');
  if(!d||d.ready!==0)e.push('skip-frontier');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--deliver','--ack',
  '--return','--archive','--query','--export','--import','--audit','--flip',
  '--close','--release','--light','--delete','--assess','--reconcile',
  '--order'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执派单登记前置,不登记不派发不投递不确认不回送不归档不查询不导出不导入不审计不评估不删除不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-dispatch-registration-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-dispatch-registration-precondition-page-2026-12-23.md'),
   `# 军师回执派单登记(一页,未发送)\n\n回执全链总序13步逐单登记规格:单号/防重码/指纹各13唯一,逐单钉步指纹,登记席liudi-s1、裁席指挥官。全登记无依赖完成ready只派发1单,跳前沿登记ready0,同信复用/指纹漂移/夜里离线新登记整拒。真登记0、真派发0、放行路0/5、点亮0/31、真路0、未关闭。登记齐≠已派发。台账外1封待裁。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  frontier:p.frontier,fingerprint:p.fingerprint,
  bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
