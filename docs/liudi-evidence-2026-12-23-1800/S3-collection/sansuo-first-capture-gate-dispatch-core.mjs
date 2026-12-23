// S3 采集首抓闸派单包 A波六类首抓闸逐单/回读/停条件 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 登记步派单六单R10/R5/R8/R15/R12/R16(unlocks原文+回读判定ready-for-capture-gate为唯一前置),只读本地真调用
//  输出: 六张首抓闸派单(C10/C5/C8/C15/C12/C16同登记序)逐单前置闸/首抓范围(一版一截面)/限速与停条件/样本回读项(致命标)/隔离回滚/谁裁/回执格式与校验器/样本判定器;提案待裁
//  字段: sheets[6]{sheetId,cat,seq,role,upstreamSheet,precondition,scope,steps[],stopConditions[],readback[]{id,ask,fatal},rollback{triggers[],steps[]},items[],evidence[],ruler,excluded[],unlocks},completeLocks,registration,captureAllowed,registered,captured,paid,executed,dispatched,ruling,operator
//  错误态: 登记序漂移/登记回读未全过冒充可首抓/首抓范围扩面/停条件缺失/样本致命fail冒充可入湖/隔离删审计/涉钱商用面混入首抓/回执坏ruler缺项无信件引用/批准冒充已首抓已入湖/删项 整拒
//  验收数: verify全绿;六单齐=A波六类恰一次;C10唯一首抓序1;样本判定四档对版;完整三锁0/17登记0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不派单不自销账,待指挥官验收。归件:器官collection+总线。
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SHEETS as REG, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const item = (id, ask, proposal) => ({ id, ask, proposal, ruler: 'commander', choices: ['approve-proposal', 'approve-modified', 'reject', 'defer'] });
const rb = (id, ask, fatal = false) => ({ id, ask, fatal });
const COMMON_STOP = ['官方限速/429或403自动化拦截即停,不换路绕行', '许可面与登记定版不符(版次/署名/例外段)即停', '样本字段与登记12字段/截面清单对不上即停', '涉钱/商用面混入即停并升James'];
const COMMON_ROLLBACK_STEPS = ['停该单首抓并冻结样本写入', '样本隔离区整批封存不入湖(计数回读复原)', '审计留痕不删:停因/样本回读原文/封存时刻入账', '报指挥官:触发项+封存证据,重开须新回执'];
const mkItems = (sid, scopeAsk) => [
  item(`${sid}-1`, '首抓序与前置闸定版', '登记步回读全过(ready-for-capture-gate)为唯一前置,未过不开首抓闸'),
  item(`${sid}-2`, '首抓范围定版(一版一截面不扩面)', scopeAsk),
  item(`${sid}-3`, '停条件与样本回读致命标定版', '照本单stopConditions逐条,样本致命项fail必隔离封存'),
  item(`${sid}-4`, '隔离回滚定版', '照本单rollback,封存不删审计,重开须新回执'),
];
const mk = (sheetId, reg, role, scope, steps, readback, triggers, excluded, unlocks, scopeAsk) => ({
  sheetId, cat: reg.cat, seq: reg.seq, role, upstreamSheet: reg.sheetId, ruler: 'commander',
  precondition: `${reg.sheetId}登记回读全过(judgeReadback=ready-for-capture-gate)且本单回执approve、conditions清零;登记未过不开首抓闸`,
  scope, steps, stopConditions: [...COMMON_STOP], readback,
  rollback: { triggers, steps: COMMON_ROLLBACK_STEPS },
  evidence: ['sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md', ...reg.evidence.slice(1)],
  excluded, unlocks, items: mkItems(sheetId, scopeAsk),
});
const byId = Object.fromEntries(REG.map(s => [s.sheetId, s]));
export const SHEETS = [
  mk('C10', byId.R10, '首抓闸序1·唯一首抓试点', 'cat10 WPP2024中间变体一版,237国年中人口一截面,不扩全序不扩段',
    ['样本隔离区施工前快照(入湖计数0留证)', '按登记直链抓一版样本入隔离区(署名随行)', '样本回读逐项核(照本单readback)', '隔离封存待样本判定,不入湖不供数'],
    [rb('CB10-1', '样本版次/变体逐字对登记定版', true), rb('CB10-2', '237国截面齐且单位千人标随行', true), rb('CB10-3', '双署名随样本不缺一', true), rb('CB10-4', '混版/混变体零混入'), rb('CB10-5', '样本只在隔离区未入湖未供数', true)],
    ['版次变体不符', '截面缺国或单位漂移', '署名缺失'], ['扩全序/扩段另裁', 'Henley外部迁移面涉钱升James'],
    'cat10样本判定全过呈入湖闸另单(批准首抓≠已入湖≠已供数)', '一版一截面,序1唯一首抓试点'),
  mk('C5', byId.R5, '首抓闸序2·免费层一版', 'cat5 WHR Figure 2.1免费层一版总分截面,微数据面不抓',
    ['样本隔离区快照', '按登记直链抓Figure 2.1一版入隔离区', '总分复算+残差口径核', '隔离封存待判定'],
    [rb('CB5-1', '直链样本实存非目录页', true), rb('CB5-2', '三年期窗口双标随样本', true), rb('CB5-3', '微数据面零混入', true), rb('CB5-4', '六因子和≠总分残差声明随行'), rb('CB5-5', '样本未入湖未供数', true)],
    ['直链失效', '微数据混入', '双标缺失'], ['Gallup微数据付费订阅停门外升James'],
    'cat5样本判定全过呈入湖闸另单(批准首抓≠已入湖)', '免费层一版,微数据不抓'),
  mk('C8', byId.R8, '首抓闸序3·数据集截面一版', 'cat8 WHO数据集登记指标截面一版,DALY恒等复算,GBD面不抓',
    ['样本隔离区快照', '按指标截面清单抓一版入隔离区', 'DALY恒等复算+第三方集核', '隔离封存待判定'],
    [rb('CB8-1', '指标截面逐名样本齐', true), rb('CB8-2', '第三方集零混入CC BY段', true), rb('CB8-3', 'GBD面零混入', true), rb('CB8-4', 'DALY恒等复算对版'), rb('CB8-5', '样本未入湖未供数', true)],
    ['第三方集混入', 'GBD混入', '恒等复算不平'], ['GBD商用询价停门外升James', 'WHO出版物CC BY-NC-SA面不混判'],
    'cat8样本判定全过呈入湖闸另单(批准首抓≠已入湖)', '登记截面一版,GBD不抓'),
  mk('C15', byId.R15, '首抓闸序4·总分层一版', 'cat15 GII总分层一版,支柱层第二批,IP统计数据集面不抓原始记录',
    ['样本隔离区快照', '抓GII总分层一版入隔离区(双钉随行)', '权重声明+第三方权利核', '隔离封存待判定'],
    [rb('CB15-1', '总分层样本与年版钉对版', true), rb('CB15-2', '数据集面原始记录零混入', true), rb('CB15-3', '转售禁标随样本', true), rb('CB15-4', '权重声明面随行'), rb('CB15-5', '样本未入湖未供数未售卖', true)],
    ['两面混装', '原始记录混入', '转售禁标丢失'], ['IP统计数据集转售禁升James', 'Patstat上游付费面升James'],
    'cat15样本判定全过呈入湖闸另单(批准首抓≠已入湖,原始记录不进对外售卖面)', '总分层一版,数据集面不抓'),
  mk('C12', byId.R12, '首抓闸序5·备料齐后一作物截面(不首抓试点)', 'cat12一作物截面一版,预测段分标不混实绩',
    ['样本隔离区快照', '抓一作物截面一版入隔离区(市场年映射随行)', '预测/实绩分列核+EU单层核', '隔离封存待判定'],
    [rb('CB12-1', '一作物截面样本齐且映射版对版', true), rb('CB12-2', '预测段与历史实绩分列', true), rb('CB12-3', '例外段零混入CC BY段', true), rb('CB12-4', 'EU只取一层无双计'), rb('CB12-5', '样本未入湖未供数', true)],
    ['预测混实绩', '例外段混入', '映射版漂移'], ['售卖面涉钱升James', 'API涉付费升James'],
    'cat12样本判定全过呈入湖闸另单(批准首抓≠已入湖)', '一作物截面一版,备料齐后'),
  mk('C16', byId.R16, '首抓闸序6·逐面一指标截面(不首抓试点)', 'cat16逐面一指标截面一版(BIS LBS/WB IDS分面),charging恒false',
    ['样本隔离区快照', '逐面抓一指标截面入隔离区(双署名分串随行)', '分面许可/收费禁核', '隔离封存待判定'],
    [rb('CB16-1', '逐面一指标样本齐且分面不混装', true), rb('CB16-2', '双署名分串不合并', true), rb('CB16-3', 'charging恒false标随样本', true), rb('CB16-4', '估值单列不混存量'), rb('CB16-5', '样本未入湖未供数未收费', true)],
    ['分面混装', '署名合并', 'charging被打开'], ['BIS额外收费禁与会员收费/转售相容升James,未裁前charging=false'],
    'cat16样本判定全过呈入湖闸另单(批准首抓≠已入湖,收费面仍等James)', '逐面一指标一版,收费关闸'),
];
export function buildDispatch() {
  return {
    upstreamSheets: REG.map(s => s.sheetId),
    upstreamUnlocks: Object.fromEntries(REG.map(s => [s.sheetId, s.unlocks])),
    order: SHEETS.map(s => s.cat),
    sheets: SHEETS.map(s => ({ ...s, evidenceStatus: s.evidence.map(e => ({ file: e, exists: existsSync(join(HERE, e)) })) })),
    itemCount: SHEETS.reduce((n, s) => n + s.items.length, 0),
    readbackCount: SHEETS.reduce((n, s) => n + s.readback.length, 0),
    stopCount: SHEETS.reduce((n, s) => n + s.stopConditions.length, 0),
    ruled: '0/6', completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false, executed: false, dispatched: false, ruling: null, operator: 'liudi-s3',
  };
}
// 前置闸实算: 登记回读未全过恒不开首抓闸
export function gateOf(sheetId, regResults = {}) {
  const sheet = SHEETS.find(s => s.sheetId === sheetId);
  if (!sheet) return { state: 'unknown-sheet', executable: false };
  const reg = judgeReadback(sheet.upstreamSheet, regResults);
  if (reg.state !== 'ready-for-capture-gate') return { state: 'blocked-registration-readback', regState: reg.state, captureAllowed: false, executable: false };
  return { state: 'ready-for-capture-ruling', captureAllowed: false, executable: false, note: '登记回读全过只到首抓闸呈裁,首抓须本单回执approve+批准通道' };
}
export const RECEIPT_FIELDS = ['sheetId', 'ruler', 'decision', 'itemDecisions', 'conditions', 'ruledAt', 'letterRef'];
export function validateReceipt(r) {
  const errs = []; const sheet = SHEETS.find(s => s.sheetId === r?.sheetId);
  if (!sheet) return ['unknown sheetId'];
  if (r.ruler !== 'commander') errs.push('ruler must be commander (James faces excluded)');
  for (const f of RECEIPT_FIELDS) if (!(f in r)) errs.push(`missing field ${f}`);
  if (!r.letterRef) errs.push('letterRef required: no letter, no ruling');
  const ids = sheet.items.map(i => i.id);
  const got = Object.keys(r.itemDecisions || {});
  if (JSON.stringify([...got].sort()) !== JSON.stringify([...ids].sort())) errs.push('itemDecisions must cover every item exactly');
  for (const [id, d] of Object.entries(r.itemDecisions || {})) {
    if (!sheet.items[0].choices.includes(d.choice)) errs.push(`${id} bad choice`);
    if (d.choice !== 'approve-proposal' && !d.note) errs.push(`${id} modified/reject/defer needs note`);
  }
  if (r.decision === 'approve' && Object.values(r.itemDecisions || {}).some(d => d.choice !== 'approve-proposal')) errs.push('whole-sheet approve requires every item approve-proposal');
  if (JSON.stringify(r).match(/已首抓|已入湖|captureAllowed":true/)) errs.push('receipt must not claim captured/in-lake');
  return errs;
}
export function unlockOf(r, regResults = {}) {
  const errs = validateReceipt(r); if (errs.length) return { state: 'invalid-receipt', errs };
  if (r.decision !== 'approve') return { state: 'blocked-not-approved', executable: false };
  if (r.conditions?.length) return { state: 'blocked-conditions-pending', executable: false };
  const gate = gateOf(r.sheetId, regResults);
  if (gate.state !== 'ready-for-capture-ruling') return { state: gate.state, regState: gate.regState, captureAllowed: false, executable: false };
  return { state: 'ready-for-approval-channel', captureAllowed: false, executable: false, note: '批准首抓闸≠已首抓≠已入湖,施工走批准通道,样本只入隔离区' };
}
// 样本判定: results={CBid:'pass'|'fail'}; 缺项=incomplete, 致命fail=isolate-required, 非致命fail=fix-and-reread, 全pass=ready-for-lake-gate
export function judgeSample(sheetId, results = {}) {
  const sheet = SHEETS.find(s => s.sheetId === sheetId);
  if (!sheet) return { state: 'unknown-sheet', executable: false };
  const missing = sheet.readback.filter(x => !(x.id in results)).map(x => x.id);
  if (missing.length) return { state: 'incomplete', missing, executable: false };
  const bad = sheet.readback.filter(x => !['pass', 'fail'].includes(results[x.id])).map(x => x.id);
  if (bad.length) return { state: 'invalid-results', bad, executable: false };
  const fatalFail = sheet.readback.filter(x => x.fatal && results[x.id] === 'fail').map(x => x.id);
  if (fatalFail.length) return { state: 'isolate-required', fatalFail, rollbackSteps: sheet.rollback.steps, executable: false };
  const minorFail = sheet.readback.filter(x => !x.fatal && results[x.id] === 'fail').map(x => x.id);
  if (minorFail.length) return { state: 'fix-and-reread', minorFail, executable: false };
  return { state: 'ready-for-lake-gate', unlocks: sheet.unlocks, captureAllowed: false, executable: false, note: '样本全过只到入湖闸,入湖另单放行' };
}
export function validate(d = buildDispatch()) {
  const errs = [];
  if (JSON.stringify([...(d.sheets || []).map(s => s.cat)].sort((a, b) => a - b)) !== JSON.stringify([5, 8, 10, 12, 15, 16])) errs.push('sheets must cover waveA six cats exactly once');
  if (JSON.stringify(d.order) !== JSON.stringify([10, 5, 8, 15, 12, 16])) errs.push('capture order must follow registration order [10,5,8,15,12,16]');
  for (const s of d.sheets || []) {
    if (!d.upstreamSheets?.includes(s.upstreamSheet)) errs.push(`${s.sheetId} upstream registration sheet unknown`);
    if (!/首抓/.test(d.upstreamUnlocks?.[s.upstreamSheet] || '')) errs.push(`${s.sheetId} upstream unlocks must point to first capture`);
    if (!/ready-for-capture-gate/.test(s.precondition)) errs.push(`${s.sheetId} precondition must gate on registration readback`);
    if (!s.stopConditions?.some(x => /429/.test(x)) || !s.stopConditions?.some(x => /James/.test(x))) errs.push(`${s.sheetId} stop conditions need rate-limit and James-face stops`);
    if (!s.excluded?.some(e => /James/.test(e))) errs.push(`${s.sheetId} excluded must name James face`);
    if (!s.readback?.some(x => x.fatal)) errs.push(`${s.sheetId} sample readback needs fatal items`);
    if (!s.rollback?.triggers?.length || !s.rollback?.steps?.some(x => /审计留痕不删/.test(x)) || s.rollback.steps.some(x => /删审计/.test(x))) errs.push(`${s.sheetId} isolation rollback must keep audit`);
    for (const e of s.evidenceStatus || []) if (!e.exists) errs.push(`${s.sheetId} evidence missing: ${e.file}`);
    if (/已首抓|已入湖/.test(s.unlocks.replace(/批准首抓≠已入湖/g, ''))) errs.push(`${s.sheetId} unlocks must not claim captured/in-lake`);
  }
  const c10 = (d.sheets || []).find(s => s.sheetId === 'C10');
  if (!c10 || c10.seq !== 1 || !/唯一首抓/.test(c10.role)) errs.push('C10 must be seq1 unique first capture');
  for (const id of ['C12', 'C16']) { const s = (d.sheets || []).find(x => x.sheetId === id); if (!s || !/不首抓试点/.test(s.role)) errs.push(`${id} must not be first-capture pilot`); }
  if (d.completeLocks !== '0/17' || d.registration !== '0/83' || d.ruled !== '0/6') errs.push('true numbers drift');
  if (d.captureAllowed || d.registered || d.captured || d.paid || d.executed || d.dispatched) errs.push('boundaries must stay false');
  if (d.ruling !== null || d.operator !== 'liudi-s3') errs.push('ruling null / operator liudi-s3');
  return errs;
}
export function renderOnePage(d = buildDispatch()) {
  const lines = ['# 采集首抓闸派单包 A波六类逐单/回读/停条件 (2026-12-23,提案待裁)',
    `首抓序提案[${d.order}] 已裁${d.ruled} 完整三锁${d.completeLocks} 登记${d.registration} captureAllowed=false ruling=null`, ''];
  for (const s of d.sheets) {
    lines.push(`## ${s.sheetId} cat${s.cat} ${s.role} (上游${s.upstreamSheet})`, `- 前置闸: ${s.precondition}`, `- 首抓范围: ${s.scope}`,
      `- 施工步: ${s.steps.join(' → ')}`, `- 停条件: ${s.stopConditions.join('；')}`,
      `- 样本回读: ${s.readback.map(x => `${x.id}${x.fatal ? '(致命)' : ''} ${x.ask}`).join('；')}`,
      `- 隔离触发: ${s.rollback.triggers.join('；')};隔离步: ${s.rollback.steps.join(' → ')}`,
      `- 排除(升James): ${s.excluded.join('；')}`, `- 解锁: ${s.unlocks}`, `- 证据: ${s.evidence.join(', ')}`, '');
  }
  lines.push('回执: 逐单7字段(sheetId/ruler=commander/decision/itemDecisions逐项齐/conditions/ruledAt/letterRef),无信件引用不算裁;登记回读未全过恒不开闸;样本判定四档 incomplete/isolate-required/fix-and-reread/ready-for-lake-gate,批准首抓≠已首抓≠已入湖。');
  return lines.join('\n');
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (['--capture', '--register', '--dispatch', '--lake'].some(f => process.argv.includes(f))) { console.error('refused: first-capture gate dispatch package only, no capture/register/dispatch/lake'); process.exit(2); }
  const d = buildDispatch(); const errs = validate(d);
  if (process.argv.includes('--page')) console.log(renderOnePage(d));
  else console.log(JSON.stringify({ ok: errs.length === 0, order: d.order, sheets: d.sheets.map(s => [s.sheetId, s.items.length, s.readback.length, s.stopConditions.length]), itemCount: d.itemCount, readbackCount: d.readbackCount, stopCount: d.stopCount, ruled: d.ruled, completeLocks: d.completeLocks, registration: d.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
