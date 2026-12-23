// S3 采集入湖闸派单包 A波六类入湖闸逐单/回读/回滚 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 首抓闸派单六单C10/C5/C8/C15/C12/C16(unlocks原文指向入湖闸+样本判定ready-for-lake-gate为唯一前置),只读本地真调用
//  输出: 六张入湖闸派单(L10/L5/L8/L15/L12/L16同首抓序)逐单前置闸/入湖范围(一版一截面不扩面)/行级血缘与署名随行/停条件/入湖回读项(致命标)/回滚隔离/谁裁/回执格式与校验器/入湖判定器;提案待裁
//  字段: sheets[6]{sheetId,cat,seq,role,upstreamSheet,precondition,scope,steps[],lineage[],stopConditions[],readback[]{id,ask,fatal},rollback{triggers[],steps[]},items[],evidence[],ruler,excluded[],unlocks},completeLocks,registration,captureAllowed,registered,captured,inLake,supplied,paid,executed,dispatched,ruling,operator
//  错误态: 入湖序漂移/样本判定未全过冒充可入湖/入湖范围扩面/血缘署名缺失/回读致命fail冒充可供数/回滚删审计/涉钱商用面混入入湖/回执坏ruler缺项无信件引用/批准冒充已入湖已供数/删项 整拒
//  验收数: verify全绿;六单齐=A波六类恰一次;L10唯一入湖序1;入湖判定四档对版;完整三锁0/17登记0/83;captureAllowed=false;inLake=false;ruling=null
// 唯一操作人 liudi-s3,不入湖不首抓不注册不付费不部署不派单不自销账,待指挥官验收。归件:器官collection+总线。
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SHEETS as CAP, judgeSample } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const item = (id, ask, proposal) => ({ id, ask, proposal, ruler: 'commander', choices: ['approve-proposal', 'approve-modified', 'reject', 'defer'] });
const rb = (id, ask, fatal = false) => ({ id, ask, fatal });
const COMMON_LINEAGE = ['sourceId+版次钉+截面清单随行', '署名串逐行随行不截断', '抓取时刻+样本回读判定引用随行', '许可面标签(免费面/排除面)随行'];
const COMMON_STOP = ['样本判定非ready-for-lake-gate即停,不跳闸入湖', '血缘/署名/版次钉任一缺失即停', '入湖行数与样本截面计数对不上即停', '涉钱/商用面混入即停并升James'];
const COMMON_ROLLBACK_STEPS = ['停该单入湖并冻结湖面写入', '已入批次整批隔离封存不供数(湖面计数回读复原)', '审计留痕不删:停因/入湖回读原文/封存时刻入账', '报指挥官:触发项+封存证据,重开须新回执'];
const mkItems = (sid, scopeAsk) => [
  item(`${sid}-1`, '入湖序与前置闸定版', '首抓样本判定全过(ready-for-lake-gate)为唯一前置,未过不开入湖闸'),
  item(`${sid}-2`, '入湖范围定版(一版一截面不扩面)', scopeAsk),
  item(`${sid}-3`, '血缘署名与入湖回读致命标定版', '照本单lineage逐件随行,回读致命项fail必整批隔离封存'),
  item(`${sid}-4`, '回滚隔离定版', '照本单rollback,封存不删审计,重开须新回执'),
];
const mk = (sheetId, cap, role, scope, steps, readback, triggers, excluded, unlocks, scopeAsk) => ({
  sheetId, cat: cap.cat, seq: cap.seq, role, upstreamSheet: cap.sheetId, ruler: 'commander',
  precondition: `${cap.sheetId}样本判定全过(judgeSample=ready-for-lake-gate)且本单回执approve、conditions清零;样本未过不开入湖闸`,
  scope, steps, lineage: [...COMMON_LINEAGE], stopConditions: [...COMMON_STOP], readback,
  rollback: { triggers, steps: COMMON_ROLLBACK_STEPS },
  evidence: ['sansuo-first-capture-gate-dispatch-evidence-2026-12-23.md', ...cap.evidence.slice(1)],
  excluded, unlocks, items: mkItems(sheetId, scopeAsk),
});
const byId = Object.fromEntries(CAP.map(s => [s.sheetId, s]));
export const SHEETS = [
  mk('L10', byId.C10, '入湖闸序1·唯一入湖试点', 'cat10 WPP2024中间变体一版237国年中人口一截面入湖,不扩全序不扩段',
    ['湖面施工前快照(该源入湖计数0留证)', '隔离区样本整批入湖(双署名+版次钉随行)', '入湖回读逐项核(照本单readback)', '封批待入湖判定,不供数不对对外'],
    [rb('LK10-1', '入湖版次/变体逐字对样本判定定版', true), rb('LK10-2', '237国截面行数齐且单位千人标随行', true), rb('LK10-3', '双署名逐行随行不缺一', true), rb('LK10-4', '混版/混变体零混入'), rb('LK10-5', '封批未供数未对外', true)],
    ['版次变体不符', '截面缺国或行数漂移', '署名缺失'], ['扩全序/扩段另裁', 'Henley外部迁移面涉钱升James'],
    'cat10入湖判定全过呈供数闸另单(批准入湖≠已供数≠已售卖)', '一版一截面,序1唯一入湖试点'),
  mk('L5', byId.C5, '入湖闸序2·免费层一版', 'cat5 WHR Figure 2.1免费层一版总分截面入湖,微数据面不入',
    ['湖面快照', 'Figure 2.1一版整批入湖(三年期双标随行)', '总分复算+残差口径核', '封批待判定'],
    [rb('LK5-1', '入湖样本与直链样本逐行对版', true), rb('LK5-2', '三年期窗口双标随行', true), rb('LK5-3', '微数据面零混入', true), rb('LK5-4', '六因子和≠总分残差声明随行'), rb('LK5-5', '封批未供数未对外', true)],
    ['双标缺失', '微数据混入', '行数漂移'], ['Gallup微数据付费订阅停门外升James'],
    'cat5入湖判定全过呈供数闸另单(批准入湖≠已供数)', '免费层一版,微数据不入'),
  mk('L8', byId.C8, '入湖闸序3·数据集截面一版', 'cat8 WHO数据集登记指标截面一版入湖,DALY恒等复算,GBD面不入',
    ['湖面快照', '指标截面整批入湖(署名+版次钉随行)', 'DALY恒等复算+第三方集核', '封批待判定'],
    [rb('LK8-1', '指标截面逐名行数齐', true), rb('LK8-2', '第三方集零混入CC BY段', true), rb('LK8-3', 'GBD面零混入', true), rb('LK8-4', 'DALY恒等复算对版'), rb('LK8-5', '封批未供数未对外', true)],
    ['第三方集混入', 'GBD混入', '恒等复算不平'], ['GBD商用询价停门外升James', 'WHO出版物CC BY-NC-SA面不混判'],
    'cat8入湖判定全过呈供数闸另单(批准入湖≠已供数)', '登记截面一版,GBD不入'),
  mk('L15', byId.C15, '入湖闸序4·总分层一版', 'cat15 GII总分层一版入湖,支柱层第二批,IP统计数据集原始记录不入',
    ['湖面快照', 'GII总分层整批入湖(双钉+转售禁标随行)', '权重声明+第三方权利核', '封批待判定'],
    [rb('LK15-1', '总分层行数与年版钉对版', true), rb('LK15-2', '数据集面原始记录零混入', true), rb('LK15-3', '转售禁标随行不丢失', true), rb('LK15-4', '权重声明面随行'), rb('LK15-5', '封批未供数未售卖', true)],
    ['两面混装', '原始记录混入', '转售禁标丢失'], ['IP统计数据集转售禁升James', 'Patstat上游付费面升James'],
    'cat15入湖判定全过呈供数闸另单(批准入湖≠已供数,原始记录不进对外售卖面)', '总分层一版,数据集面不入'),
  mk('L12', byId.C12, '入湖闸序5·备料齐后一作物截面(不入湖试点)', 'cat12一作物截面一版入湖,预测段分标不混实绩',
    ['湖面快照', '一作物截面整批入湖(市场年映射随行)', '预测/实绩分列核+EU单层核', '封批待判定'],
    [rb('LK12-1', '一作物截面行数齐且映射版对版', true), rb('LK12-2', '预测段与历史实绩分列', true), rb('LK12-3', '例外段零混入CC BY段', true), rb('LK12-4', 'EU只取一层无双计'), rb('LK12-5', '封批未供数未对外', true)],
    ['预测混实绩', '例外段混入', '映射版漂移'], ['售卖面涉钱升James', 'API涉付费升James'],
    'cat12入湖判定全过呈供数闸另单(批准入湖≠已供数)', '一作物截面一版,备料齐后'),
  mk('L16', byId.C16, '入湖闸序6·逐面一指标截面(不入湖试点)', 'cat16逐面一指标截面一版入湖(BIS LBS/WB IDS分面),charging恒false',
    ['湖面快照', '逐面一指标整批入湖(双署名分串随行)', '分面许可/收费禁核', '封批待判定'],
    [rb('LK16-1', '逐面一指标行数齐且分面不混装', true), rb('LK16-2', '双署名分串不合并', true), rb('LK16-3', 'charging恒false标随行', true), rb('LK16-4', '估值单列不混存量'), rb('LK16-5', '封批未供数未收费', true)],
    ['分面混装', '署名合并', 'charging被打开'], ['BIS额外收费禁与会员收费/转售相容升James,未裁前charging=false'],
    'cat16入湖判定全过呈供数闸另单(批准入湖≠已供数,收费面仍等James)', '逐面一指标一版,收费关闸'),
];
export function buildDispatch() {
  return {
    upstreamSheets: CAP.map(s => s.sheetId),
    upstreamUnlocks: Object.fromEntries(CAP.map(s => [s.sheetId, s.unlocks])),
    order: SHEETS.map(s => s.cat),
    sheets: SHEETS.map(s => ({ ...s, evidenceStatus: s.evidence.map(e => ({ file: e, exists: existsSync(join(HERE, e)) })) })),
    itemCount: SHEETS.reduce((n, s) => n + s.items.length, 0),
    readbackCount: SHEETS.reduce((n, s) => n + s.readback.length, 0),
    stopCount: SHEETS.reduce((n, s) => n + s.stopConditions.length, 0),
    ruled: '0/6', completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, inLake: false, supplied: false, paid: false, executed: false, dispatched: false, ruling: null, operator: 'liudi-s3',
  };
}
// 前置闸实算: 样本判定未全过恒不开入湖闸
export function gateOf(sheetId, sampleResults = {}) {
  const sheet = SHEETS.find(s => s.sheetId === sheetId);
  if (!sheet) return { state: 'unknown-sheet', executable: false };
  const sample = judgeSample(sheet.upstreamSheet, sampleResults);
  if (sample.state !== 'ready-for-lake-gate') return { state: 'blocked-sample-judgment', sampleState: sample.state, inLake: false, executable: false };
  return { state: 'ready-for-lake-ruling', inLake: false, executable: false, note: '样本全过只到入湖闸呈裁,入湖须本单回执approve+批准通道' };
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
  if (JSON.stringify(r).match(/已入湖|已供数|inLake":true/)) errs.push('receipt must not claim in-lake/supplied');
  return errs;
}
export function unlockOf(r, sampleResults = {}) {
  const errs = validateReceipt(r); if (errs.length) return { state: 'invalid-receipt', errs };
  if (r.decision !== 'approve') return { state: 'blocked-not-approved', executable: false };
  if (r.conditions?.length) return { state: 'blocked-conditions-pending', executable: false };
  const gate = gateOf(r.sheetId, sampleResults);
  if (gate.state !== 'ready-for-lake-ruling') return { state: gate.state, sampleState: gate.sampleState, inLake: false, executable: false };
  return { state: 'ready-for-approval-channel', inLake: false, executable: false, note: '批准入湖闸≠已入湖≠已供数,施工走批准通道,整批封批待判定' };
}
// 入湖判定: results={LKid:'pass'|'fail'}; 缺项=incomplete, 致命fail=rollback-required, 非致命fail=fix-and-reread, 全pass=ready-for-supply-gate
export function judgeLake(sheetId, results = {}) {
  const sheet = SHEETS.find(s => s.sheetId === sheetId);
  if (!sheet) return { state: 'unknown-sheet', executable: false };
  const missing = sheet.readback.filter(x => !(x.id in results)).map(x => x.id);
  if (missing.length) return { state: 'incomplete', missing, executable: false };
  const bad = sheet.readback.filter(x => !['pass', 'fail'].includes(results[x.id])).map(x => x.id);
  if (bad.length) return { state: 'invalid-results', bad, executable: false };
  const fatalFail = sheet.readback.filter(x => x.fatal && results[x.id] === 'fail').map(x => x.id);
  if (fatalFail.length) return { state: 'rollback-required', fatalFail, rollbackSteps: sheet.rollback.steps, executable: false };
  const minorFail = sheet.readback.filter(x => !x.fatal && results[x.id] === 'fail').map(x => x.id);
  if (minorFail.length) return { state: 'fix-and-reread', minorFail, executable: false };
  return { state: 'ready-for-supply-gate', unlocks: sheet.unlocks, inLake: false, supplied: false, executable: false, note: '入湖回读全过只到供数闸,供数另单放行' };
}
export function validate(d = buildDispatch()) {
  const errs = [];
  if (JSON.stringify([...(d.sheets || []).map(s => s.cat)].sort((a, b) => a - b)) !== JSON.stringify([5, 8, 10, 12, 15, 16])) errs.push('sheets must cover waveA six cats exactly once');
  if (JSON.stringify(d.order) !== JSON.stringify([10, 5, 8, 15, 12, 16])) errs.push('lake order must follow capture order [10,5,8,15,12,16]');
  for (const s of d.sheets || []) {
    if (!d.upstreamSheets?.includes(s.upstreamSheet)) errs.push(`${s.sheetId} upstream capture sheet unknown`);
    if (!/入湖闸/.test(d.upstreamUnlocks?.[s.upstreamSheet] || '')) errs.push(`${s.sheetId} upstream unlocks must point to lake gate`);
    if (!/ready-for-lake-gate/.test(s.precondition)) errs.push(`${s.sheetId} precondition must gate on sample judgment`);
    if (!s.lineage?.some(x => /署名/.test(x)) || !s.lineage?.some(x => /版次钉/.test(x))) errs.push(`${s.sheetId} lineage needs attribution and version pin`);
    if (!s.stopConditions?.some(x => /ready-for-lake-gate/.test(x)) || !s.stopConditions?.some(x => /James/.test(x))) errs.push(`${s.sheetId} stop conditions need sample-gate and James-face stops`);
    if (!s.excluded?.some(e => /James/.test(e))) errs.push(`${s.sheetId} excluded must name James face`);
    if (!s.readback?.some(x => x.fatal)) errs.push(`${s.sheetId} lake readback needs fatal items`);
    if (!s.rollback?.triggers?.length || !s.rollback?.steps?.some(x => /审计留痕不删/.test(x)) || s.rollback.steps.some(x => /删审计/.test(x))) errs.push(`${s.sheetId} rollback isolation must keep audit`);
    for (const e of s.evidenceStatus || []) if (!e.exists) errs.push(`${s.sheetId} evidence missing: ${e.file}`);
    if (/已入湖|已供数/.test(s.unlocks.replace(/批准入湖≠已供数/g, ''))) errs.push(`${s.sheetId} unlocks must not claim in-lake/supplied`);
  }
  const l10 = (d.sheets || []).find(s => s.sheetId === 'L10');
  if (!l10 || l10.seq !== 1 || !/唯一入湖/.test(l10.role)) errs.push('L10 must be seq1 unique lake pilot');
  for (const id of ['L12', 'L16']) { const s = (d.sheets || []).find(x => x.sheetId === id); if (!s || !/不入湖试点/.test(s.role)) errs.push(`${id} must not be lake pilot`); }
  if (d.completeLocks !== '0/17' || d.registration !== '0/83' || d.ruled !== '0/6') errs.push('true numbers drift');
  if (d.captureAllowed || d.registered || d.captured || d.inLake || d.supplied || d.paid || d.executed || d.dispatched) errs.push('boundaries must stay false');
  if (d.ruling !== null || d.operator !== 'liudi-s3') errs.push('ruling null / operator liudi-s3');
  return errs;
}
export function renderOnePage(d = buildDispatch()) {
  const lines = ['# 采集入湖闸派单包 A波六类逐单/回读/回滚 (2026-12-23,提案待裁)',
    `入湖序提案[${d.order}] 已裁${d.ruled} 完整三锁${d.completeLocks} 登记${d.registration} captureAllowed=false inLake=false ruling=null`, ''];
  for (const s of d.sheets) {
    lines.push(`## ${s.sheetId} cat${s.cat} ${s.role} (上游${s.upstreamSheet})`, `- 前置闸: ${s.precondition}`, `- 入湖范围: ${s.scope}`,
      `- 施工步: ${s.steps.join(' → ')}`, `- 血缘随行: ${s.lineage.join('；')}`, `- 停条件: ${s.stopConditions.join('；')}`,
      `- 入湖回读: ${s.readback.map(x => `${x.id}${x.fatal ? '(致命)' : ''} ${x.ask}`).join('；')}`,
      `- 回滚触发: ${s.rollback.triggers.join('；')};回滚步: ${s.rollback.steps.join(' → ')}`,
      `- 排除(升James): ${s.excluded.join('；')}`, `- 解锁: ${s.unlocks}`, `- 证据: ${s.evidence.join(', ')}`, '');
  }
  lines.push('回执: 逐单7字段(sheetId/ruler=commander/decision/itemDecisions逐项齐/conditions/ruledAt/letterRef),无信件引用不算裁;样本判定未全过恒不开闸;入湖判定四档 incomplete/rollback-required/fix-and-reread/ready-for-supply-gate,批准入湖≠已入湖≠已供数。');
  return lines.join('\n');
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (['--lake', '--capture', '--register', '--dispatch', '--supply'].some(f => process.argv.includes(f))) { console.error('refused: lake gate dispatch package only, no lake/capture/register/dispatch/supply'); process.exit(2); }
  const d = buildDispatch(); const errs = validate(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-lake-gate-dispatch-page-2026-12-23.md'), renderOnePage(d) + '\n');
    writeFileSync(join(HERE, 'sansuo-lake-gate-dispatch-status-2026-12-23.json'), JSON.stringify({ order: d.order, sheets: d.sheets.map(s => s.sheetId), itemCount: d.itemCount, readbackCount: d.readbackCount, stopCount: d.stopCount, ruled: d.ruled, completeLocks: d.completeLocks, registration: d.registration, captureAllowed: false, inLake: false, supplied: false, ruling: null, errs }, null, 2) + '\n');
  }
  if (process.argv.includes('--page')) console.log(renderOnePage(d));
  else console.log(JSON.stringify({ ok: errs.length === 0, order: d.order, sheets: d.sheets.map(s => [s.sheetId, s.items.length, s.readback.length, s.stopConditions.length]), itemCount: d.itemCount, readbackCount: d.readbackCount, stopCount: d.stopCount, ruled: d.ruled, completeLocks: d.completeLocks, registration: d.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
