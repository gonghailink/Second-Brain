// 接口卡五栏：①归件 器官ERP+面板 ②唯一操作人 liudi-s4（只读本地、不部署、不接真账、不自销账、不发送）
// ③输入 真调用双账十五次更新buildFifteenth/validateFifteenth+验收十四次呈报buildUpdate13(十五次校验面)+验收十五次呈报buildUpdate14/validateUpdate14+十五次更新status快照+开关账S4交付行
// ④输出 ERP双账十六次更新一行报JSON+一页md（十五次更新十一字段present面升级十五次呈报+对十五次更新差分）
// ⑤边界 synthetic=true、productionReady/executed/accepted/deployed/trueLedgerConnected/sent=false；
// 十六次更新行齐≠已验收≠口径定版≠栏目点亮≠已接真账；token本席不可核实恒null不杜撰；提案口径待指挥官裁，真账/钱P5/P11升James。
// 真缺口：十五次更新快照冻结于积压72件/窗口80件/总台面72件，其后双账十五次更新自身/验收十五次呈报交付入册现扫积压74件，
// 且十五次更新present面仍承验收十四次呈报（未分类2：acceptance-present-update14、dual-ledger-fifteenth-update），照十五次快照报双账会漏报十五次呈报面、积压过期。
// 本包补十六次更新层，present面升级承验收十五次呈报实算，真调用不复制判定、不改上游本体；自身证据入册后积压滚动、
// 十五次呈报分组未装本件致未分类如实暴露，validate以实扫为准不冒充已修上游。
import fs from 'node:fs'; import path from 'node:path';
import { buildFifteenth, validateFifteenth, FIFTEENTH_FIELDS } from './erp-dual-ledger-fifteenth-update-core.mjs';
import { buildUpdate13 as buildPresent14 } from './erp-acceptance-present-update13-core.mjs';
import { buildUpdate14 as buildPresent15, validateUpdate14 as validatePresent15 } from './erp-acceptance-present-update14-core.mjs';
import { loadLedgerRows, CHECKPOINTS, TOKEN_LABEL } from './erp-dual-ledger-report-core.mjs';
export const OPERATOR='liudi-s4';
export const SIXTEENTH_FIELDS=FIFTEENTH_FIELDS;
export function buildSixteenth({dir,ledgerRows,windowStartTs,checkpoint='12:00',baseline=null,fourteenthBaseline=null,thirteenthBaseline=null,twelfthBaseline=null,eleventhBaseline=null,tenthBaseline=null,ninthBaseline=null,eighthBaseline=null,seventhBaseline=null,sixthBaseline=null,fifthBaseline=null,fourthBaseline=null,thirdBaseline=null,secondBaseline=null,firstBaseline=null}){
 if(!CHECKPOINTS.includes(checkpoint))throw new Error(`bad-checkpoint:${checkpoint}`);
 const fifteenth=buildFifteenth({dir,ledgerRows,windowStartTs,checkpoint,baseline:fourteenthBaseline,thirteenthBaseline,twelfthBaseline,eleventhBaseline,tenthBaseline,ninthBaseline,eighthBaseline,seventhBaseline,sixthBaseline,fifthBaseline,fourthBaseline,thirdBaseline,secondBaseline,firstBaseline});
 const fifteenthValidRes=validateFifteenth(fifteenth,{pres:buildPresent14(dir),baseline:fourteenthBaseline});
 const pres=buildPresent15(dir);
 const presPage=fs.existsSync(path.join(dir,'erp-acceptance-present-update14-page-2026-12-23.md'))
  ?fs.readFileSync(path.join(dir,'erp-acceptance-present-update14-page-2026-12-23.md'),'utf8'):'';
 const presValid=validatePresent15(pres,presPage);
 const groupCount=pres.groups.length;
 const present=`验收十五次呈报面扩${groupCount}分组积压${pres.total}件已验收${pres.acceptedCount}(五判据${pres.criteriaPass}/${pres.criteriaTotal}五项齐${pres.fullItems}/${pres.total},缺A4字样${pres.gapCount}件处置待指挥官裁,未分类${pres.unclassified.length})`;
 const next=`下一步:指挥官批量验收${fifteenth.acceptanceBacklog.pendingCount}件+裁口径${fifteenth.calibreState.pending}项/点亮波次放行(谁动=commander);真账接入升James`;
 const fields={...fifteenth.fields,present,next};
 const line=`ERP双账十六次更新[${checkpoint}] `+SIXTEENTH_FIELDS.slice(1).map(f=>fields[f]).join('｜');
 const diff=baseline?{
  deliveriesDelta:fifteenth.artifacts.deliveries-baseline.artifacts.deliveries,
  testsDelta:fifteenth.artifacts.testsTotal-baseline.artifacts.testsTotal,
  backlogDelta:fifteenth.acceptanceBacklog.deliverableCount-baseline.acceptanceBacklog.deliverableCount,
  criteriaPassDelta:fifteenth.acceptanceBacklog.criteriaPass-baseline.acceptanceBacklog.criteriaPass,
  totalFacePiecesDelta:fifteenth.totalFaceState.pieces-baseline.totalFaceState.pieces,
  testsDeclaredDelta:fifteenth.totalFaceState.testsDeclared-baseline.totalFaceState.testsDeclared,
  builtDelta:fifteenth.built-baseline.built,litDelta:fifteenth.lit-baseline.lit,
  pendingLightingDelta:fifteenth.pendingLighting-baseline.pendingLighting,
  realReceiptsDelta:fifteenth.realReceipts-baseline.realReceipts,
  calibreRuledDelta:fifteenth.calibreState.ruled-baseline.calibreState.ruled,
  baselineDeliveries:baseline.artifacts.deliveries,baselineTests:baseline.artifacts.testsTotal,
  baselineBacklog:baseline.acceptanceBacklog.deliverableCount,
  baselineTotalFacePieces:baseline.totalFaceState.pieces,
  baselineTestsDeclared:baseline.totalFaceState.testsDeclared}:null;
 return {desk:'erp-dual-ledger-sixteenth-update',date:'2026-12-23',operator:OPERATOR,checkpoint,fields,line,lineChars:[...line].length,
  fifteenthValid:fifteenthValidRes.valid,fifteenthErrors:fifteenthValidRes.errors,
  presentValid:presValid.valid??(Array.isArray(presValid)?presValid.length===0:presValid),
  presentErrors:presValid.errors??(Array.isArray(presValid)?presValid:[]),
  built:fifteenth.built,totalDesks:fifteenth.totalDesks,testsSum:fifteenth.testsSum,lit:fifteenth.lit,pendingLighting:fifteenth.pendingLighting,
  guardPass:fifteenth.guardPass,realReceipts:fifteenth.realReceipts,baseSections:fifteenth.baseSections,artifacts:fifteenth.artifacts,
  acceptanceBacklog:fifteenth.acceptanceBacklog,totalFaceState:fifteenth.totalFaceState,calibreState:fifteenth.calibreState,
  presentState:{total:pres.total,acceptedCount:pres.acceptedCount,pendingCount:pres.pendingCount,
   criteriaPass:pres.criteriaPass,criteriaTotal:pres.criteriaTotal,fullItems:pres.fullItems,gapCount:pres.gapCount,
   groupCount,unclassified:pres.unclassified.length,unclassifiedSlugs:pres.unclassified,testsSum:pres.testsSum},
  diff,token:null,tokenLabel:TOKEN_LABEL,
  synthetic:true,productionReady:false,trueLedgerConnected:false,executed:false,deployed:false,accepted:false,sent:false,ruling:null,
  nextAction:{action:'指挥官批量验收+裁口径/点亮放行',ruler:'commander'}};
}
export function validateSixteenth(d,{pres,baseline}={}){
 const e=[];
 if(!d||!CHECKPOINTS.includes(d.checkpoint))e.push('bad-checkpoint');
 if(d?.operator!==OPERATOR)e.push('operator');
 if(d?.token!==null||d?.tokenLabel!==TOKEN_LABEL)e.push('token-must-be-null-unverified');
 if(d?.fields?.token!==`token=null/${TOKEN_LABEL}`)e.push('token-field-mismatch');
 if(d?.fifteenthValid!==true)e.push('fifteenth-line-invalid');
 if(typeof d?.line!=='string'||d.line.includes('\n'))e.push('line-not-single');
 else{for(const f of SIXTEENTH_FIELDS.slice(1))if(!d.line.includes(d.fields?.[f]??'\0'))e.push(`line-missing-field:${f}`);
  if(d.lineChars!==[...d.line].length)e.push('lineChars-mismatch');}
 if(pres){const p=d?.presentState;
  if(p?.total!==pres.total||p?.acceptedCount!==pres.acceptedCount||p?.pendingCount!==pres.pendingCount)e.push('present-total-mismatch');
  if(p?.criteriaPass!==pres.criteriaPass||p?.gapCount!==pres.gapCount)e.push('present-criteria-mismatch');
  if(p?.unclassified!==pres.unclassified.length)e.push('present-unclassified-mismatch');}
 if(d?.presentState?.acceptedCount!==d?.acceptanceBacklog?.acceptedCount)e.push('present-backlog-accepted-mismatch');
 if(d?.presentState?.total!==d?.acceptanceBacklog?.deliverableCount)e.push('present-backlog-total-mismatch');
 if(d?.calibreState?.executable!==false)e.push('executable!=false');
 if(d?.calibreState?.finalizedByDesk!==0)e.push('finalizedByDesk!=0');
 if(baseline&&d?.diff){if(d.diff.deliveriesDelta!==d.artifacts.deliveries-baseline.artifacts.deliveries)e.push('diff-deliveries-mismatch');
  if(d.diff.testsDelta!==d.artifacts.testsTotal-baseline.artifacts.testsTotal)e.push('diff-tests-mismatch');
  if(d.diff.backlogDelta!==d.acceptanceBacklog.deliverableCount-baseline.acceptanceBacklog.deliverableCount)e.push('diff-backlog-mismatch');
  if(d.diff.totalFacePiecesDelta!==d.totalFaceState.pieces-baseline.totalFaceState.pieces)e.push('diff-totalFace-mismatch');
  if(d.diff.testsDeclaredDelta!==d.totalFaceState.testsDeclared-baseline.totalFaceState.testsDeclared)e.push('diff-declared-mismatch');
  if(d.diff.builtDelta!==d.built-baseline.built||d.diff.litDelta!==d.lit-baseline.lit)e.push('diff-built-lit-mismatch');
  if(d.diff.calibreRuledDelta!==d.calibreState.ruled-baseline.calibreState.ruled)e.push('diff-calibre-mismatch');}
 if(/已接真账|真账(已通|完成|上线)|已(部署|上线|收费|验收通过|销账|定版)/.test(d?.line||''))e.push('overclaim');
 for(const k of['productionReady','trueLedgerConnected','executed','deployed','accepted','sent'])if(d?.[k]!==false)e.push(`${k}!=false`);
 if(d?.synthetic!==true)e.push('synthetic!=true');
 if(d?.ruling!==null)e.push('ruling!=null');
 return {valid:e.length===0,errors:e};
}
export function renderPage(d){
 const p=d.presentState,a=d.acceptanceBacklog;
 return `# ERP双账十六次更新（一页，2026-12-23）\n\n## 十六次更新一行报（${d.checkpoint}检查点，${d.lineChars}字）\n\n${d.line}\n\n## 对十五次更新差分\n\n- 窗口交付 ${d.diff.baselineDeliveries}→${d.artifacts.deliveries}件（Δ${d.diff.deliveriesDelta>=0?'+':''}${d.diff.deliveriesDelta}），窗口测试 ${d.diff.baselineTests}→${d.artifacts.testsTotal}/0（Δ${d.diff.testsDelta>=0?'+':''}${d.diff.testsDelta}）\n- 验收积压 ${d.diff.baselineBacklog}→${a.deliverableCount}件（Δ${d.diff.backlogDelta>=0?'+':''}${d.diff.backlogDelta}，已验收${a.acceptedCount}），五判据${a.criteriaPass}/${a.criteriaTotal}（积压涨是新交付入册、不是验收进展）\n- 总台面证据 ${d.diff.baselineTotalFacePieces}→${d.totalFaceState.pieces}件，申报合计 ${d.diff.baselineTestsDeclared}→${d.totalFaceState.testsDeclared}/0\n- 台建成 Δ${d.diff.builtDelta}、已点亮 Δ${d.diff.litDelta}、待点亮 Δ${d.diff.pendingLightingDelta}、点亮真回执 Δ${d.diff.realReceiptsDelta}、口径已裁 Δ${d.diff.calibreRuledDelta}（真数未动如实标0）\n- present面升级验收十五次呈报：扩${p.groupCount}分组，积压${p.total}件已验收${p.acceptedCount}，五判据${p.criteriaPass}/${p.criteriaTotal}、五项齐${p.fullItems}/${p.total}，缺A4字样${p.gapCount}件处置待指挥官裁，未分类${p.unclassified}（本件证据入册后十五次呈报分组未装本件，未分类如实暴露不冒充已修上游）\n\n## 口径\n\n十五次更新十一字段承双账十五次更新包（真调用buildFifteenth不复制），present字段升级承验收十五次呈报实算；token=${TOKEN_LABEL}永不填猜数；窗口件数=实物增量≠真账进展≠已验收≠口径定版；本件证据入册后积压随实扫滚动。\n\n十六次更新行齐≠已验收≠口径定版≠栏目点亮≠已接真账；synthetic=true，productionReady/trueLedgerConnected/executed/deployed/accepted/sent全false，ruling=null，只备十六次更新不发送，待指挥官验收不自销账。\n`;
}
if(import.meta.url===`file://${process.argv[1]}`){
 const args=process.argv.slice(2);
 if(args.some(a=>['--dispatch','--execute','--send','--report','--append','--deploy','--accept','--close'].includes(a))){
  console.error('refused: ERP dual-ledger sixteenth-update pack is read-only local; no dispatch/execute/send/append/deploy/accept/close');process.exit(2);}
 const dir=path.dirname(new URL(import.meta.url).pathname);
 const checkpoint=(args.find(a=>a.startsWith('--checkpoint='))||'--checkpoint=12:00').split('=')[1];
 const readJson=n=>fs.existsSync(path.join(dir,n))?JSON.parse(fs.readFileSync(path.join(dir,n),'utf8')):null;
 const baseline=readJson('erp-dual-ledger-fifteenth-update-status-2026-12-23.json');
 const fourteenthBaseline=readJson('erp-dual-ledger-fourteenth-update-status-2026-12-23.json');
 const thirteenthBaseline=readJson('erp-dual-ledger-thirteenth-update-status-2026-12-23.json');
 const twelfthBaseline=readJson('erp-dual-ledger-twelfth-update-status-2026-12-23.json');
 const eleventhBaseline=readJson('erp-dual-ledger-eleventh-update-status-2026-12-23.json');
 const tenthBaseline=readJson('erp-dual-ledger-tenth-update-status-2026-12-23.json');
 const ninthBaseline=readJson('erp-dual-ledger-ninth-update-status-2026-12-23.json');
 const eighthBaseline=readJson('erp-dual-ledger-eighth-update-status-2026-12-23.json');
 const seventhBaseline=readJson('erp-dual-ledger-seventh-update-status-2026-12-23.json');
 const sixthBaseline=readJson('erp-dual-ledger-sixth-update-status-2026-12-23.json');
 const fifthBaseline=readJson('erp-dual-ledger-fifth-update-status-2026-12-23.json');
 const fourthBaseline=readJson('erp-dual-ledger-fourth-update-status-2026-12-23.json');
 const thirdBaseline=readJson('erp-dual-ledger-third-update-status-2026-12-23.json');
 const secondBaseline=readJson('erp-dual-ledger-second-update-status-2026-12-23.json');
 const firstBaseline=readJson('erp-dual-ledger-update-status-2026-12-23.json');
 const since=args.find(a=>a.startsWith('--since='));
 const windowStartTs=since?Number(since.split('=')[1]):(baseline?.artifacts?.windowStartTs??Math.floor(Date.now()/1000)-7200);
 const ledgerRows=loadLedgerRows();
 const d=buildSixteenth({dir,ledgerRows,windowStartTs,checkpoint,baseline,fourteenthBaseline,thirteenthBaseline,twelfthBaseline,eleventhBaseline,tenthBaseline,ninthBaseline,eighthBaseline,seventhBaseline,sixthBaseline,fifthBaseline,fourthBaseline,thirdBaseline,secondBaseline,firstBaseline});
 const v=validateSixteenth(d,{pres:buildPresent15(dir),baseline});
 if(args.includes('--write')){
  fs.writeFileSync(path.join(dir,'erp-dual-ledger-sixteenth-update-status-2026-12-23.json'),JSON.stringify(d,null,2)+'\n');
  fs.writeFileSync(path.join(dir,'erp-dual-ledger-sixteenth-update-page-2026-12-23.md'),renderPage(d));}
 console.log(JSON.stringify({line:d.line,lineChars:d.lineChars,valid:v.valid,errors:v.errors,fifteenthValid:d.fifteenthValid,presentValid:d.presentValid,diff:d.diff,backlog:d.acceptanceBacklog,present:d.presentState},null,2));
 if(!v.valid)process.exit(1);
}
