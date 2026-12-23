// 接口卡五栏：①归件 器官ERP+面板 ②唯一操作人 liudi-s4 ③输入 十六次更新核心+上游实算 ④输出 pass/fail计数 ⑤边界 只读本地不部署不自销账
import fs from 'node:fs'; import path from 'node:path';
import { buildSixteenth, validateSixteenth, SIXTEENTH_FIELDS } from './erp-dual-ledger-sixteenth-update-core.mjs';
import { buildUpdate14 as buildPresent15 } from './erp-acceptance-present-update14-core.mjs';
import { loadLedgerRows, CHECKPOINTS } from './erp-dual-ledger-report-core.mjs';
const dir=path.dirname(new URL(import.meta.url).pathname);
const baseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-fifteenth-update-status-2026-12-23.json'),'utf8'));
const fourteenthBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-fourteenth-update-status-2026-12-23.json'),'utf8'));
const thirteenthBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-thirteenth-update-status-2026-12-23.json'),'utf8'));
const twelfthBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-twelfth-update-status-2026-12-23.json'),'utf8'));
const eleventhBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-eleventh-update-status-2026-12-23.json'),'utf8'));
const tenthBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-tenth-update-status-2026-12-23.json'),'utf8'));
const ninthBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-ninth-update-status-2026-12-23.json'),'utf8'));
const eighthBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-eighth-update-status-2026-12-23.json'),'utf8'));
const seventhBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-seventh-update-status-2026-12-23.json'),'utf8'));
const sixthBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-sixth-update-status-2026-12-23.json'),'utf8'));
const fifthBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-fifth-update-status-2026-12-23.json'),'utf8'));
const fourthBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-fourth-update-status-2026-12-23.json'),'utf8'));
const thirdBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-third-update-status-2026-12-23.json'),'utf8'));
const secondBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-second-update-status-2026-12-23.json'),'utf8'));
const firstBaseline=JSON.parse(fs.readFileSync(path.join(dir,'erp-dual-ledger-update-status-2026-12-23.json'),'utf8'));
const rows=loadLedgerRows(),win=baseline.artifacts.windowStartTs;
const presLive=buildPresent15(dir);
const ctx=()=>({pres:presLive,baseline});
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:(fail++,console.log('FAIL',n));};
for(const cp of CHECKPOINTS){const d=buildSixteenth({dir,ledgerRows:rows,windowStartTs:win,checkpoint:cp,baseline,fourteenthBaseline,thirteenthBaseline,twelfthBaseline,eleventhBaseline,tenthBaseline,ninthBaseline,eighthBaseline,seventhBaseline,sixthBaseline,fifthBaseline,fourthBaseline,thirdBaseline,secondBaseline,firstBaseline});
 ok(`checkpoint-${cp}`,validateSixteenth(d,ctx()).valid&&d.fifteenthValid);}
const d=buildSixteenth({dir,ledgerRows:rows,windowStartTs:win,checkpoint:'12:00',baseline,fourteenthBaseline,thirteenthBaseline,twelfthBaseline,eleventhBaseline,tenthBaseline,ninthBaseline,eighthBaseline,seventhBaseline,sixthBaseline,fifthBaseline,fourthBaseline,thirdBaseline,secondBaseline,firstBaseline});
ok('fields-11',SIXTEENTH_FIELDS.length===11);
ok('single-line',!d.line.includes('\n')&&d.lineChars===[...d.line].length);
ok('diff-deliveries',d.diff.deliveriesDelta===d.artifacts.deliveries-baseline.artifacts.deliveries);
ok('diff-tests',d.diff.testsDelta===d.artifacts.testsTotal-baseline.artifacts.testsTotal);
ok('diff-backlog',d.diff.backlogDelta===d.acceptanceBacklog.deliverableCount-baseline.acceptanceBacklog.deliverableCount);
ok('diff-totalFace',d.diff.totalFacePiecesDelta===d.totalFaceState.pieces-baseline.totalFaceState.pieces);
ok('present-live',d.presentState.total===presLive.total&&d.presentState.acceptedCount===0&&d.presentState.total===d.acceptanceBacklog.deliverableCount);
ok('true-numbers',d.built===31&&d.lit===1&&d.realReceipts===0&&d.calibreState.ruled===0&&d.calibreState.finalizeCandidates===0);
ok('token-null',d.token===null);
const clone=o=>JSON.parse(JSON.stringify(o));
const tampers=[
 ['token-filled',x=>x.token=123],['operator',x=>x.operator='liudi-s1'],['checkpoint',x=>x.checkpoint='11:00'],
 ['fifteenth-invalid',x=>x.fifteenthValid=false],['present-total-tamper',x=>x.presentState.total+=1],
 ['present-accepted-tamper',x=>x.presentState.acceptedCount=5],['present-gap-tamper',x=>x.presentState.gapCount=0],
 ['present-unclassified-tamper',x=>x.presentState.unclassified=99],['executable',x=>x.calibreState.executable=true],
 ['finalized',x=>x.calibreState.finalizedByDesk=3],['diff-tamper',x=>x.diff.deliveriesDelta+=1],
 ['backlog-diff-tamper',x=>x.diff.backlogDelta+=1],['totalFace-diff-tamper',x=>x.diff.totalFacePiecesDelta+=1],
 ['declared-diff-tamper',x=>x.diff.testsDeclaredDelta+=1],['calibre-diff-tamper',x=>x.diff.calibreRuledDelta=31],
 ['overclaim',x=>{x.fields.next+='已定版';x.line+=x.fields.next;x.lineChars=[...x.line].length;}],
 ['accepted-flag',x=>x.accepted=true],['sent-flag',x=>x.sent=true],['ruling',x=>x.ruling='approved'],
 ['line-missing-field',x=>{x.line=x.line.replace(x.fields.present,'');x.lineChars=[...x.line].length;}],
];
for(const [n,f] of tampers){const x=clone(d);f(x);ok(`tamper-${n}`,!validateSixteenth(x,ctx()).valid);}
console.log(`${pass} pass / ${fail} fail`);
if(fail)process.exit(1);
