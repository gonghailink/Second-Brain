// 军师派单登记前置包（S1真功能续，只读本地不放行不接真源不点亮不追加不部署）
// 接口卡五栏：
// 输入：全链总序103步(定版1+开卡登记10+施工71+回读验收10+翻牌10+关闭1)+必需回执41封台账
// 输出：103张派单登记规格(12字段/防重代号/逐单letterRef规格/证据/验证/报告点/依赖)+登记闸情景+真状态
// 字段：slips[] scenarios[] totals boundary fingerprint
// 错误态：重复登记/同信跨单/未知步/登记席=裁席/错席/无操作人/无证据/验证数非N/0/
//       带条件/凭证键/宣称已派发已放行已点亮已接真源API可卖逐名挡
// 验收数：verify-junshi-dispatch-slip-registry-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：全链总序只给103步先后、回执台账只数41封——真派发前每张派单须登记什么
// (防重代号/唯一操作人/裁席/逐单letterRef/证据路径/验证数/报告点/依赖回执)、
// 登记齐≠已派发、重复/同信/登记席=裁席/无操作人无证据怎样挡，无一处实算；
// 同名件施工前文件0、开关账「军师派单登记」命中0。本包真调用总序buildNodes()建103单登记册，
// 不复制判定、不改上游本体。executable恒false，登记齐≠已派发≠已放行。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildNodes,BOUNDARY} from './junshi-full-chain-total-order-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export const OPERATOR='liudi-s1';
export {BOUNDARY};
let _slips=null;
export function slips(){
 if(_slips)return _slips;
 _slips=buildNodes().map((n,i)=>{
  const expectedReceipts=n.phase==='card-registration'?3
   :(n.phase==='flip'||n.phase==='close')?1:0;
  const slip={slipNo:`S1-ORD-${String(i+1).padStart(3,'0')}`,
   antiDupCode:`junshi-dispatch-${n.id}`,stepId:n.id,phase:n.phase,
   ruler:n.ruler,operator:OPERATOR,registrar:OPERATOR,
   letterRefSpec:`expected:junshi/${n.id}`,
   evidencePath:`junshi-dispatch-slip-registry-precondition-evidence-2026-12-23.md#${n.id}`,
   verifySpec:'N/0',reportPoint:'开关账S1交付+指挥官验收(不自销账)',
   deps:n.deps,depth:n.depth,expectedReceipts,
   retained:n.ruler==='james',executable:false};
  slip.fingerprint=sha(JSON.stringify(slip)).slice(0,12);return slip;});
 return _slips;}
const CRED=['token','secret','password','apiKey','credential'];
export function registerGate({registrations=[],completed=[]}={}){
 const all=slips();const byStep=new Map(all.map(s=>[s.stepId,s]));
 const done=new Set(completed);const invalid=[];const registered=new Set();
 const seenLetter=new Map();
 for(const r of registrations){
  const s=byStep.get(r.stepId);
  if(!s){invalid.push(`unknown-step:${r.stepId}`);continue;}
  if(registered.has(r.stepId))invalid.push(`duplicate-step:${r.stepId}`);
  if(!r.letterRef)invalid.push(`missing-letter-ref:${r.stepId}`);
  else if(seenLetter.has(r.letterRef)&&seenLetter.get(r.letterRef)!==r.stepId)
   invalid.push(`letter-ref-reuse:${r.letterRef}`);
  else seenLetter.set(r.letterRef,r.stepId);
  if(r.registrar&&r.ruler&&r.registrar===r.ruler)
   invalid.push(`registrar-equals-ruler:${r.stepId}`);
  if(r.ruler&&r.ruler!==s.ruler)invalid.push(`wrong-ruler:${r.stepId}`);
  if(!r.operator)invalid.push(`missing-operator:${r.stepId}`);
  if(!r.evidencePath)invalid.push(`missing-evidence:${r.stepId}`);
  if(r.verify&&!/^\d+\/0$/.test(r.verify))invalid.push(`bad-verify:${r.stepId}`);
  if(r.conditional)invalid.push(`conditional:${r.stepId}`);
  for(const k of CRED)if(k in r)invalid.push(`credential-key:${k}`);
  if(r.claim)invalid.push(`claim:${r.claim}`);
  registered.add(r.stepId);}
 const ready=all.filter(s=>registered.has(s.stepId)
  &&s.deps.every(d=>done.has(d))).map(s=>s.stepId);
 const uniq=[...new Set(invalid)];
 return {valid:uniq.length===0,registered:registered.size,ready,
  readyCount:ready.length,dispatched:0,closed:false,executable:false,
  invalid:uniq};}
const reg=(s,extra={})=>({stepId:s.stepId,letterRef:`SIM-${s.stepId}`,
 ruler:s.ruler,registrar:OPERATOR,operator:OPERATOR,
 evidencePath:s.evidencePath,verify:'1/0',...extra});
export function scenarios(){
 const all=slips();const frontier=all.filter(s=>s.depth===1);
 const S=(id,input)=>({id,...registerGate(input)});
 return [
  S('none',{}),
  S('frontier-registered',{registrations:frontier.map(s=>reg(s))}),
  S('all-registered-none-completed',{registrations:all.map(s=>reg(s))}),
  S('all-registered-all-completed',{registrations:all.map(s=>reg(s)),
   completed:all.map(s=>s.stepId)}),
  S('duplicate-step',{registrations:[reg(all[0]),reg(all[0])]}),
  S('letter-reuse',{registrations:[reg(all[0]),reg(all[1],{letterRef:`SIM-${all[0].stepId}`})]}),
  S('unknown-step',{registrations:[reg(all[0],{stepId:'nope'})]}),
  S('registrar-equals-ruler',{registrations:[reg(all[0],{registrar:'commander'})]}),
  S('wrong-ruler',{registrations:[reg(all[0],{ruler:'james'})]}),
  S('missing-operator',{registrations:[reg(all[0],{operator:null})]}),
  S('missing-evidence',{registrations:[reg(all[0],{evidencePath:null})]}),
  S('bad-verify',{registrations:[reg(all[0],{verify:'x'})]}),
  S('conditional',{registrations:[reg(all[0],{conditional:true})]}),
  S('credential-key',{registrations:[reg(all[0],{token:'x'})]}),
  S('claim-dispatched',{registrations:[reg(all[0],{claim:'dispatched'})]}),
  S('claim-api-for-sale',{registrations:[reg(all[0],{claim:'apiForSale'})]})];}
export function build(){
 const all=slips();const sc=scenarios();
 let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={slips:all.length,
  phases:Object.fromEntries([...new Set(all.map(s=>s.phase))]
   .map(p=>[p,all.filter(s=>s.phase===p).length])),
  fieldsPerSlip:12,antiDupUnique:new Set(all.map(s=>s.antiDupCode)).size,
  slipNoUnique:new Set(all.map(s=>s.slipNo)).size,
  fingerprintUnique:new Set(all.map(s=>s.fingerprint)).size,
  frontier:all.filter(s=>s.depth===1).map(s=>s.stepId),
  jamesSlips:all.filter(s=>s.ruler==='james').length,
  commanderSlips:all.filter(s=>s.ruler==='commander').length,
  expectedReceipts:all.reduce((a,s)=>a+s.expectedReceipts,0),
  commanderReceipts:37,jamesReceipts:4,
  trueRegistrations:0,trueDispatched:0,trueReceipts:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
  closed:false};
 const fingerprint=sha(JSON.stringify(all.map(s=>s.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',slips:all,
  scenarios:sc,totals,bodyBytes,fingerprint,boundary:BOUNDARY,
  judgement:'dispatch-slip-registry-precondition-awaiting-ruling',
  note:'登记册齐≠已登记≠已派发≠已放行≠已点亮≠已接真源≠已关闭;真路0,API不外卖,终裁James,不自销账'};}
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
 if(t.slips!==103)e.push('slips-not-103');
 if(t.expectedReceipts!==41)e.push('receipts-not-41');
 if(t.antiDupUnique!==103||t.fingerprintUnique!==103)e.push('unique');
 if(t.trueRegistrations!==0||t.trueDispatched!==0||t.trueReceipts!==0)
  e.push('true-state');
 if(t.trueRoadsConnected!==0||t.closed!==false)e.push('true-roads-closed');
 return{ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--flip','--close','--release','--light'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读登记册,不登记不派发不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-dispatch-slip-registry-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,2)+'\n');
  writeFileSync(join(HERE,'junshi-dispatch-slip-registry-precondition-page-2026-12-23.md'),
   `# 军师派单登记(一页,未发送)\n\n派单登记规格${p.totals.slips}张(逐单12字段,防重代号${p.totals.antiDupUnique}唯一),真前沿${p.totals.frontier.join(',')},预期回执${p.totals.expectedReceipts}封(指挥官${p.totals.commanderReceipts}/James${p.totals.jamesReceipts})在册0。\n\n真状态:真登记0,真派发0,已放行路0/5,已放行波0/5,已点亮0/31,真路0,未关闭。登记齐≠已派发。军师API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({totals:p.totals,validate:v,
  fingerprint:p.fingerprint},null,2));
 process.exit(v.ok?0:1);}
