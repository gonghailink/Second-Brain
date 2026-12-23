// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记规格(slips真导入)+登记闸(registerGate真调用派生ready) ③输出 13单登记查询规格(11字段)+查询闸判定(席分级/类型/结果白名单/状态派生/分页限速) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加不点亮不删除,查询齐≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:派单登记只判13单规格ready1、总序只判登记先后、审计只判13事件覆盖、留存只判保留时钟——13单登记查询面无一处实算:谁能查明细vs只汇总、汇总/明细/按单/按状态各返回什么、结果字段白名单防防重码与证据外泄、逐单状态(unregistered/registered-waiting-deps/ready/completed)怎样派生、分页限速、未知单/状态怎样回、查询改不改状态产生不产生ack、重复幂等、夜里离线挂队。同名件施工前文件0、开关账「ERP回执链派单登记查询」命中0。本包真调用上游slips/registerGate聚合,不复制登记判定、不改上游本体。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {slips,registerGate} from './erp-receipt-dispatch-slip-registration-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount'];
export const QUERY_TYPES=['summary','detail','by-step','by-state'];
export const QUERY_STATES=['unregistered','registered-waiting-deps','ready','completed'];
export const RESULT_FIELDS=['slipNo','step','layer','seq','expectedReceipts','state','fingerprint']; // 白名单7字段:不带antiDupCode/letterRef/证据内容防伪造与外泄
export const QUERY_GATES=['查询席分级:登记席liudi-s4全量明细/指挥官本席明细+汇总/James只汇总计数明细挡/公开未知挡','类型summary/detail/by-step/by-state','用途+queryRef必填','结果白名单7字段不带防重码与letterRef与证据内容','逐单状态由registerGate真调用派生不自算ready','单页上限10提案','限速60次提案','查询只读不改状态不产生ack','夜里离线挂队不返回明细','重复幂等queryRef异参复用挡','未知单/未知状态整拒不猜','只查询不覆盖不删原件'];
export function querySpecs(){return slips().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
 expectedReceipts:s.expectedReceipts,ruler:s.ruler,registrar:s.registrar,slipFingerprint:s.fingerprint,
 queryableStates:[...QUERY_STATES],
 fingerprint:sha('reg-query:'+s.step+':'+s.fingerprint)}));}
export function registrationQueryGate(input={}){
 const invalid=[];const specs=querySpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const q=input.query||{};
 if(!q.seat||!q.purpose||!q.queryRef||!q.type)invalid.push('query-field-missing');
 for(const k of CRED)if(k in q)invalid.push('credential-key:'+k);
 const isReg=q.seat==='liudi-s4',isCmd=q.seat==='commander',isJames=q.seat==='james';
 if(q.seat&&!isReg&&!isCmd&&!isJames)invalid.push('seat-blocked:'+q.seat);
 if(q.type&&!QUERY_TYPES.includes(q.type))invalid.push('type-invalid:'+q.type);
 if(isJames&&q.type&&q.type!=='summary')invalid.push('james-detail-blocked');
 if(q.step&&!byStep[q.step])invalid.push('step-unknown:'+q.step);
 if(q.state&&!QUERY_STATES.includes(q.state))invalid.push('state-invalid:'+q.state);
 if(q.type==='by-step'&&!q.step)invalid.push('step-required');
 if(q.type==='by-state'&&!q.state)invalid.push('state-required');
 const page=q.page??1,pageSize=q.pageSize??10;
 if(!Number.isInteger(page)||page<1)invalid.push('page-invalid:'+page);
 if(!Number.isInteger(pageSize)||pageSize<1||pageSize>10)invalid.push('page-size-over-cap:'+pageSize);
 if((q.queryCount??1)>60)invalid.push('rate-over-cap:'+q.queryCount);
 if(q.fields){for(const f of q.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!q.fields.length)invalid.push('fields-empty');}
 if(q.overwrite)invalid.push('overwrite-original');
 if(q.ack)invalid.push('query-produces-ack');
 // 状态派生真调用上游登记闸:registered/ready以registerGate为准,不复制判定
 const up=registerGate({purpose:input.purpose||'registration-query',registrations:input.registrations||[],completed:input.completed||[]});
 if(!up.valid)for(const e of up.invalid)invalid.push('upstream:'+e);
 const registeredSteps=new Set((input.registrations||[]).map(r=>r.step));
 const completedSteps=new Set(input.completed||[]);const readySteps=new Set(up.readySteps);
 const stateOf=s=>completedSteps.has(s.step)?'completed':readySteps.has(s.step)?'ready'
  :registeredSteps.has(s.step)?'registered-waiting-deps':'unregistered';
 const rows=specs.map(s=>({slipNo:s.slipNo,step:s.step,layer:s.layer,seq:s.seq,
  expectedReceipts:s.expectedReceipts,state:stateOf(s),fingerprint:s.fingerprint}));
 const summary=Object.fromEntries(QUERY_STATES.map(st=>[st,rows.filter(r=>r.state===st).length]));
 let duplicateQueries=0;const seen=input.seenQueries||{};
 const sig=JSON.stringify([q.seat,q.type,q.step||'',q.state||'',page,pageSize,(q.fields||[]).join(',')]);
 if(q.queryRef&&seen[q.queryRef]){if(seen[q.queryRef]===sig)duplicateQueries=1;else invalid.push('query-ref-reuse:'+q.queryRef);}
 const queued=!!(q.night||q.offline);
 const valid=invalid.length===0;
 let result=[];
 if(valid&&!queued){
  let pool=rows;
  if(q.type==='by-step')pool=rows.filter(r=>r.step===q.step);
  if(q.type==='by-state')pool=rows.filter(r=>r.state===q.state);
  if(q.type==='summary')pool=[];
  const fields=q.fields||RESULT_FIELDS;
  result=pool.slice((page-1)*pageSize,page*pageSize).map(r=>Object.fromEntries(fields.map(f=>[f,r[f]])));}
 return {valid,invalid:[...new Set(invalid)],type:q.type||null,summary:valid?summary:null,
  rows:result,rowCount:result.length,totalSlips:13,expectedReceipts:483,
  registered:valid?up.registered:0,ready:valid?up.ready:0,frontier:valid?up.frontier:[],
  queued:valid&&queued?1:0,duplicateQueries,ackProduced:false,stateMutated:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=slips().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const Q=(extra={})=>({query:{seat:'liudi-s4',purpose:'reg-query',queryRef:'q1',type:'summary',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationQueryGate(input)});
 return [S('empty-summary',Q()),
  S('all-registered-summary',{...Q(),registrations:regs(ALL)}),
  S('all-completed-summary',{...Q(),registrations:regs(ALL),completed:ALL}),
  S('detail-page1',Q({type:'detail'})),
  S('detail-page2',Q({type:'detail',page:2})),
  S('detail-fields-subset',Q({type:'detail',fields:['slipNo','state']})),
  S('by-step-dispatch',{...Q({type:'by-step',step:'dispatch'}),registrations:regs(ALL)}),
  S('by-state-ready',{...Q({type:'by-state',state:'ready'}),registrations:regs(ALL)}),
  S('by-state-unregistered',Q({type:'by-state',state:'unregistered'})),
  S('frontier-completed-ready',{...Q({type:'by-state',state:'ready'}),registrations:regs(ALL),completed:['dispatch']}),
  S('commander-detail',Q({seat:'commander',type:'detail'})),
  S('james-summary',Q({seat:'james'})),
  S('james-detail-blocked',Q({seat:'james',type:'detail'})),
  S('public-blocked',Q({seat:'public'})),
  S('unknown-seat',Q({seat:'mallory'})),
  S('purpose-missing',{query:{seat:'liudi-s4',queryRef:'q1',type:'summary'}}),
  S('type-invalid',Q({type:'dump'})),
  S('state-invalid',Q({type:'by-state',state:'done'})),
  S('step-unknown',Q({type:'by-step',step:'teleport'})),
  S('step-required',Q({type:'by-step'})),
  S('page-size-over',Q({type:'detail',pageSize:11})),
  S('page-zero',Q({type:'detail',page:0})),
  S('rate-over',Q({queryCount:61})),
  S('rate-boundary',Q({queryCount:60})),
  S('field-antidup-blocked',Q({type:'detail',fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',Q({type:'detail',fields:['evidence']})),
  S('duplicate-idempotent',{...Q(),seenQueries:{q1:JSON.stringify(['liudi-s4','summary','','',1,10,''])}}),
  S('ref-reuse',Q({type:'detail',queryRef:'q1'}),),
  S('night-queued',Q({type:'detail',night:true})),
  S('offline-queued',Q({type:'detail',offline:true})),
  S('upstream-invalid',{...Q(),registrations:[{step:'dispatch'}]}),
  S('ack-blocked',Q({ack:true})),
  S('overwrite-blocked',Q({overwrite:true})),
  S('credential-key',{...Q(),token:'x'}),
  S('claim-closed',{...Q(),claim:'closed'})];}
// ref-reuse场景需seen异参:修正注入
export function buildRegistrationQuery(){
 const specs=querySpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const scenes=scenarios().map(sc=>sc.name==='ref-reuse'
  ?{name:sc.name,...registrationQueryGate({...Q({type:'detail'}),seenQueries:{q1:'other-sig'}})}:sc);
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-query-precondition-awaiting-queries',
  queryGates:QUERY_GATES,queryTypes:QUERY_TYPES,queryStates:QUERY_STATES,resultFields:RESULT_FIELDS,specs,
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:11,resultFields:RESULT_FIELDS.length,queryTypes:QUERY_TYPES.length,queryStates:QUERY_STATES.length,
   pageSizeCap:10,rateCap:60,trueRegistered:0,trueQueries:0,dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes,appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,trueLedgerConnected:false,deleted:false,ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationQuery(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==11||t.resultFields!==7||t.bodyBytes!==7522363)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.queryGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueQueries!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==35)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  if(g('empty-summary').summary?.unregistered!==13||g('empty-summary').rowCount!==0)e.push('empty');
  const a=g('all-registered-summary');
  if(!a.valid||a.summary?.ready!==1||a.summary?.['registered-waiting-deps']!==12||a.closed!==false||a.nextBatchUnlocked!==0)e.push('all-registered');
  if(g('all-completed-summary').summary?.completed!==13||g('all-completed-summary').closed!==false)e.push('all-completed');
  if(g('detail-page1').rowCount!==10||g('detail-page2').rowCount!==3)e.push('pagination');
  if(Object.keys(g('detail-page1').rows[0]||{}).length!==7)e.push('whitelist');
  if(g('by-state-ready').rowCount!==1||g('by-state-unregistered').rowCount!==10)e.push('by-state');
  if(g('frontier-completed-ready').rows[0]?.step!=='delivery')e.push('frontier-ready');
  if(g('duplicate-idempotent').duplicateQueries!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').rowCount!==0)e.push('night');
  for(const n of ['james-detail-blocked','public-blocked','unknown-seat','purpose-missing','type-invalid','state-invalid','step-unknown','step-required','page-size-over','page-zero','rate-over','field-antidup-blocked','field-evidence-blocked','ref-reuse','upstream-invalid','ack-blocked','overwrite-blocked','credential-key','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--query','--dispatch','--register','--close','--append','--light','--execute','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationQuery();const errs=validateRegistrationQuery(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-query-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-query-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记查询(一页,未发送)\n\n13单登记查询规格11字段,结果白名单7字段不带防重码,登记席全量/指挥官本席明细/James只汇总,状态由登记闸派生,单页上限10/限速60,夜里离线挂队,查询不改状态不产生ack。真登记0、真查询0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。查询齐≠已登记≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
