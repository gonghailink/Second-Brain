// S3 采集供数闸派单包 A波六类供数闸逐单/回读/停条件 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 入湖闸派单六单L10/L5/L8/L15/L12/L16(unlocks原文指向供数闸+入湖判定ready-for-supply-gate为唯一前置),只读本地真调用
//  输出: 六张供数闸派单(U10/U5/U8/U15/U12/U16同入湖序)逐单前置闸/供数范围(一版一截面内部面不扩面)/开关票据署名三处随行/停条件/供数回读项(致命标)/停供回滚/谁裁/回执格式与校验器/供数判定器;提案待裁
//  字段: sheets[6]{sheetId,cat,seq,role,upstreamSheet,precondition,scope,steps[],guards[],stopConditions[],readback[]{id,ask,fatal},rollback{triggers[],steps[]},items[],evidence[],ruler,excluded[],unlocks},completeLocks,registration,captureAllowed,registered,captured,inLake,supplied,charging,price,paid,executed,dispatched,ruling,operator
//  错误态: 供数序漂移/入湖判定未全过冒充可供数/供数扩面/开关默认开或无票放行/署名截断/回读致命fail冒充可售卖/停供删审计/涉钱商用面混入供数/回执坏ruler缺项无信件引用/批准冒充已供数已售卖/删项 整拒
//  验收数: verify全绿;六单齐=A波六类恰一次;U10唯一供数序1;供数判定四档对版;完整三锁0/17登记0/83;captureAllowed=false;supplied=false;charging=false;price=null;ruling=null
// 唯一操作人 liudi-s3,不供数不入湖不首抓不注册不付费不部署不派单不自销账,待指挥官验收。归件:器官collection+总线。
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SHEETS as LAKE, judgeLake } from './sansuo-lake-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const item = (id, ask, proposal) => ({ id, ask, proposal, ruler: 'commander', choices: ['approve-proposal', 'approve-modified', 'reject', 'defer'] });
const rb = (id, ask, fatal = false) => ({ id, ask, fatal });
const COMMON_GUARDS = ['会员开关默认关fail-closed,无权益/票过期/已撤销恒拒', '总线短票验票+权益复核随行,管理员超集不看他人原始', '署名串三处随行(行内/页脚/导出头)不截断,截断即停该族', '版次钉+截面清单+入湖判定引用随行,漂移即冻结'];
const COMMON_STOP = ['入湖判定非ready-for-supply-gate即停,不跳闸供数', '开关默认开/无票放行/署名截断任一出现即停供', '供数行数与入湖封批计数对不上即停', '涉钱/商用/售卖面混入即停并升James,charging恒false price=null'];
const COMMON_ROLLBACK_STEPS = ['停该单供数并关开关回默认关', '已供批次整批冻结不外供(供数计数回读复原)', '审计留痕不删:停因/供数回读原文/冻结时刻入账', '报指挥官:触发项+冻结证据,重开须新回执'];
const mkItems = (sid, scopeAsk) => [
  item(`${sid}-1`, '供数序与前置闸定版', '入湖判定全过(ready-for-supply-gate)为唯一前置,未过不开供数闸'),
  item(`${sid}-2`, '供数范围定版(一版一截面内部面不扩面)', scopeAsk),
  item(`${sid}-3`, '开关票据署名与供数回读致命标定版', '照本单guards逐件随行,回读致命项fail必停供冻结'),
  item(`${sid}-4`, '停供回滚定版', '照本单rollback,冻结不删审计,重开须新回执'),
];
const mk = (sheetId, lake, role, scope, steps, readback, triggers, excluded, unlocks, scopeAsk) => ({
  sheetId, cat: lake.cat, seq: lake.seq, role, upstreamSheet: lake.sheetId, ruler: 'commander',
  precondition: `${lake.sheetId}入湖判定全过(judgeLake=ready-for-supply-gate)且本单回执approve、conditions清零;入湖未过不开供数闸`,
  scope, steps, guards: [...COMMON_GUARDS], stopConditions: [...COMMON_STOP], readback,
  rollback: { triggers, steps: COMMON_ROLLBACK_STEPS },
  evidence: ['sansuo-lake-gate-dispatch-evidence-2026-12-23.md', ...lake.evidence.slice(1)],
  excluded, unlocks, items: mkItems(sheetId, scopeAsk),
});
const byId = Object.fromEntries(LAKE.map(s => [s.sheetId, s]));
export const SHEETS = [
  mk('U10', byId.L10, '供数闸序1·唯一供数试点', 'cat10 WPP2024一版237国截面内部供数面,双署名随行,不扩全序不对外售卖',
    ['供数面施工前快照(该源供数计数0留证)', '开关默认关下挂截面(双署名+版次钉随行)', '供数回读逐项核(照本单readback)', '封面待供数判定,不收费不对对外售卖'],
    [rb('SU10-1', '供数版次/变体逐字对入湖判定定版', true), rb('SU10-2', '237国截面行数齐且单位千人标随行', true), rb('SU10-3', '双署名三处随行不缺一', true), rb('SU10-4', '无票/无权益恒拒实测'), rb('SU10-5', '封面未收费未对外售卖', true)],
    ['版次变体不符', '截面缺国或行数漂移', '署名截断'], ['扩全序/对外售卖另裁升James', 'Henley外部迁移面涉钱升James'],
    'cat10供数判定全过呈验收与商用另单(批准供数≠已供数≠已售卖)', '一版一截面内部面,序1唯一供数试点'),
  mk('U5', byId.L5, '供数闸序2·免费层一版', 'cat5 WHR Figure 2.1免费层一版总分截面内部供数,微数据面不供',
    ['供数面快照', 'Figure 2.1一版挂面(三年期双标随行)', '总分复算+残差口径核', '封面待判定'],
    [rb('SU5-1', '供数截面与入湖封批逐行对版', true), rb('SU5-2', '三年期窗口双标随行', true), rb('SU5-3', '微数据面零混入', true), rb('SU5-4', '六因子和≠总分残差声明随行'), rb('SU5-5', '封面未收费未对外售卖', true)],
    ['双标缺失', '微数据混入', '行数漂移'], ['Gallup微数据付费订阅停门外升James'],
    'cat5供数判定全过呈验收与商用另单(批准供数≠已供数)', '免费层一版,微数据不供'),
  mk('U8', byId.L8, '供数闸序3·数据集截面一版', 'cat8 WHO数据集登记指标截面一版内部供数,DALY恒等复算,GBD面不供',
    ['供数面快照', '指标截面挂面(署名+版次钉随行)', 'DALY恒等复算+第三方集核', '封面待判定'],
    [rb('SU8-1', '指标截面逐名行数齐', true), rb('SU8-2', '第三方集零混入CC BY段', true), rb('SU8-3', 'GBD面零混入', true), rb('SU8-4', 'DALY恒等复算对版'), rb('SU8-5', '封面未收费未对外售卖', true)],
    ['第三方集混入', 'GBD混入', '恒等复算不平'], ['GBD商用询价停门外升James', 'WHO出版物CC BY-NC-SA面不混判'],
    'cat8供数判定全过呈验收与商用另单(批准供数≠已供数)', '登记截面一版,GBD不供'),
  mk('U15', byId.L15, '供数闸序4·总分层一版', 'cat15 GII总分层一版内部供数,支柱层第二批,IP统计数据集原始记录不供不售卖',
    ['供数面快照', 'GII总分层挂面(双钉+转售禁标随行)', '权重声明+第三方权利核', '封面待判定'],
    [rb('SU15-1', '总分层行数与年版钉对版', true), rb('SU15-2', '数据集面原始记录零混入', true), rb('SU15-3', '转售禁标随行不丢失', true), rb('SU15-4', '权重声明面随行'), rb('SU15-5', '封面未收费未售卖', true)],
    ['两面混装', '原始记录混入', '转售禁标丢失'], ['IP统计数据集转售禁升James', 'Patstat上游付费面升James'],
    'cat15供数判定全过呈验收与商用另单(批准供数≠已供数,原始记录不进对外售卖面)', '总分层一版,数据集面不供'),
  mk('U12', byId.L12, '供数闸序5·备料齐后一作物截面(不供数试点)', 'cat12一作物截面一版内部供数,预测段分标不混实绩',
    ['供数面快照', '一作物截面挂面(市场年映射随行)', '预测/实绩分列核+EU单层核', '封面待判定'],
    [rb('SU12-1', '一作物截面行数齐且映射版对版', true), rb('SU12-2', '预测段与历史实绩分列', true), rb('SU12-3', '例外段零混入CC BY段', true), rb('SU12-4', 'EU只取一层无双计'), rb('SU12-5', '封面未收费未对外售卖', true)],
    ['预测混实绩', '例外段混入', '映射版漂移'], ['售卖面涉钱升James', 'API涉付费升James'],
    'cat12供数判定全过呈验收与商用另单(批准供数≠已供数)', '一作物截面一版,备料齐后'),
  mk('U16', byId.L16, '供数闸序6·逐面一指标截面(不供数试点)', 'cat16逐面一指标截面一版内部供数(BIS LBS/WB IDS分面),charging恒false',
    ['供数面快照', '逐面一指标挂面(双署名分串随行)', '分面许可/收费禁核', '封面待判定'],
    [rb('SU16-1', '逐面一指标行数齐且分面不混装', true), rb('SU16-2', '双署名分串不合并', true), rb('SU16-3', 'charging恒false标随行', true), rb('SU16-4', '估值单列不混存量'), rb('SU16-5', '封面未供收费面未收费', true)],
    ['分面混装', '署名合并', 'charging被打开'], ['BIS额外收费禁与会员收费/转售相容升James,未裁前charging=false'],
    'cat16供数判定全过呈验收与商用另单(批准供数≠已供数,收费面仍等James)', '逐面一指标一版,收费关闸'),
];
export function buildDispatch() {
  return {
    upstreamSheets: LAKE.map(s => s.sheetId),
    upstreamUnlocks: Object.fromEntries(LAKE.map(s => [s.sheetId, s.unlocks])),
    order: SHEETS.map(s => s.cat),
    sheets: SHEETS.map(s => ({ ...s, evidenceStatus: s.evidence.map(e => ({ file: e, exists: existsSync(join(HERE, e)) })) })),
    itemCount: SHEETS.reduce((n, s) => n + s.items.length, 0),
    readbackCount: SHEETS.reduce((n, s) => n + s.readback.length, 0),
    stopCount: SHEETS.reduce((n, s) => n + s.stopConditions.length, 0),
    ruled: '0/6', completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, inLake: false, supplied: false, charging: false, price: null, paid: false, executed: false, dispatched: false, ruling: null, operator: 'liudi-s3',
  };
}
// 前置闸实算: 入湖判定未全过恒不开供数闸
export function gateOf(sheetId, lakeResults = {}) {
  const sheet = SHEETS.find(s => s.sheetId === sheetId);
  if (!sheet) return { state: 'unknown-sheet', executable: false };
  const lake = judgeLake(sheet.upstreamSheet, lakeResults);
  if (lake.state !== 'ready-for-supply-gate') return { state: 'blocked-lake-judgment', lakeState: lake.state, supplied: false, executable: false };
  return { state: 'ready-for-supply-ruling', supplied: false, executable: false, note: '入湖全过只到供数闸呈裁,供数须本单回执approve+批准通道' };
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
  if (JSON.stringify(r).match(/已供数|已售卖|supplied":true|charging":true/)) errs.push('receipt must not claim supplied/sold/charging');
  return errs;
}
export function unlockOf(r, lakeResults = {}) {
  const errs = validateReceipt(r); if (errs.length) return { state: 'invalid-receipt', errs };
  if (r.decision !== 'approve') return { state: 'blocked-not-approved', executable: false };
  if (r.conditions?.length) return { state: 'blocked-conditions-pending', executable: false };
  const gate = gateOf(r.sheetId, lakeResults);
  if (gate.state !== 'ready-for-supply-ruling') return { state: gate.state, lakeState: gate.lakeState, supplied: false, executable: false };
  return { state: 'ready-for-approval-channel', supplied: false, charging: false, executable: false, note: '批准供数闸≠已供数≠已售卖,施工走批准通道,开关默认关封面待判定' };
}
// 供数判定: results={SUid:'pass'|'fail'}; 缺项=incomplete, 致命fail=stop-supply-required, 非致命fail=fix-and-reread, 全pass=ready-for-acceptance-gate
export function judgeSupply(sheetId, results = {}) {
  const sheet = SHEETS.find(s => s.sheetId === sheetId);
  if (!sheet) return { state: 'unknown-sheet', executable: false };
  const missing = sheet.readback.filter(x => !(x.id in results)).map(x => x.id);
  if (missing.length) return { state: 'incomplete', missing, executable: false };
  const bad = sheet.readback.filter(x => !['pass', 'fail'].includes(results[x.id])).map(x => x.id);
  if (bad.length) return { state: 'invalid-results', bad, executable: false };
  const fatalFail = sheet.readback.filter(x => x.fatal && results[x.id] === 'fail').map(x => x.id);
  if (fatalFail.length) return { state: 'stop-supply-required', fatalFail, rollbackSteps: sheet.rollback.steps, executable: false };
  const minorFail = sheet.readback.filter(x => !x.fatal && results[x.id] === 'fail').map(x => x.id);
  if (minorFail.length) return { state: 'fix-and-reread', minorFail, executable: false };
  return { state: 'ready-for-acceptance-gate', unlocks: sheet.unlocks, supplied: false, charging: false, executable: false, note: '供数回读全过只到验收闸,商用/售卖另单升James' };
}
export function validate(d = buildDispatch()) {
  const errs = [];
  if (JSON.stringify([...(d.sheets || []).map(s => s.cat)].sort((a, b) => a - b)) !== JSON.stringify([5, 8, 10, 12, 15, 16])) errs.push('sheets must cover waveA six cats exactly once');
  if (JSON.stringify(d.order) !== JSON.stringify([10, 5, 8, 15, 12, 16])) errs.push('supply order must follow lake order [10,5,8,15,12,16]');
  for (const s of d.sheets || []) {
    if (!d.upstreamSheets?.includes(s.upstreamSheet)) errs.push(`${s.sheetId} upstream lake sheet unknown`);
    if (!/供数闸/.test(d.upstreamUnlocks?.[s.upstreamSheet] || '')) errs.push(`${s.sheetId} upstream unlocks must point to supply gate`);
    if (!/ready-for-supply-gate/.test(s.precondition)) errs.push(`${s.sheetId} precondition must gate on lake judgment`);
    if (!s.guards?.some(x => /默认关fail-closed/.test(x)) || !s.guards?.some(x => /署名/.test(x))) errs.push(`${s.sheetId} guards need default-off switch and attribution`);
    if (!s.stopConditions?.some(x => /ready-for-supply-gate/.test(x)) || !s.stopConditions?.some(x => /James/.test(x))) errs.push(`${s.sheetId} stop conditions need lake-gate and James-face stops`);
    if (!s.excluded?.some(e => /James/.test(e))) errs.push(`${s.sheetId} excluded must name James face`);
    if (!s.readback?.some(x => x.fatal)) errs.push(`${s.sheetId} supply readback needs fatal items`);
    if (!s.rollback?.triggers?.length || !s.rollback?.steps?.some(x => /审计留痕不删/.test(x)) || s.rollback.steps.some(x => /删审计/.test(x))) errs.push(`${s.sheetId} stop-supply rollback must keep audit`);
    for (const e of s.evidenceStatus || []) if (!e.exists) errs.push(`${s.sheetId} evidence missing: ${e.file}`);
    if (/已供数|已售卖/.test(s.unlocks.replace(/批准供数≠已供数/g, '').replace(/≠已售卖/g, ''))) errs.push(`${s.sheetId} unlocks must not claim supplied/sold`);
  }
  const u10 = (d.sheets || []).find(s => s.sheetId === 'U10');
  if (!u10 || u10.seq !== 1 || !/唯一供数/.test(u10.role)) errs.push('U10 must be seq1 unique supply pilot');
  for (const id of ['U12', 'U16']) { const s = (d.sheets || []).find(x => x.sheetId === id); if (!s || !/不供数试点/.test(s.role)) errs.push(`${id} must not be supply pilot`); }
  if (d.completeLocks !== '0/17' || d.registration !== '0/83' || d.ruled !== '0/6') errs.push('true numbers drift');
  if (d.captureAllowed || d.registered || d.captured || d.inLake || d.supplied || d.charging || d.paid || d.executed || d.dispatched) errs.push('boundaries must stay false');
  if (d.price !== null) errs.push('price must stay null');
  if (d.ruling !== null || d.operator !== 'liudi-s3') errs.push('ruling null / operator liudi-s3');
  return errs;
}
export function renderOnePage(d = buildDispatch()) {
  const lines = ['# 采集供数闸派单包 A波六类逐单/回读/停条件 (2026-12-23,提案待裁)',
    `供数序提案[${d.order}] 已裁${d.ruled} 完整三锁${d.completeLocks} 登记${d.registration} captureAllowed=false supplied=false charging=false price=null ruling=null`, ''];
  for (const s of d.sheets) {
    lines.push(`## ${s.sheetId} cat${s.cat} ${s.role} (上游${s.upstreamSheet})`, `- 前置闸: ${s.precondition}`, `- 供数范围: ${s.scope}`,
      `- 施工步: ${s.steps.join(' → ')}`, `- 开关票据署名: ${s.guards.join('；')}`, `- 停条件: ${s.stopConditions.join('；')}`,
      `- 供数回读: ${s.readback.map(x => `${x.id}${x.fatal ? '(致命)' : ''} ${x.ask}`).join('；')}`,
      `- 停供触发: ${s.rollback.triggers.join('；')};停供步: ${s.rollback.steps.join(' → ')}`,
      `- 排除(升James): ${s.excluded.join('；')}`, `- 解锁: ${s.unlocks}`, `- 证据: ${s.evidence.join(', ')}`, '');
  }
  lines.push('回执: 逐单7字段(sheetId/ruler=commander/decision/itemDecisions逐项齐/conditions/ruledAt/letterRef),无信件引用不算裁;入湖判定未全过恒不开闸;供数判定四档 incomplete/stop-supply-required/fix-and-reread/ready-for-acceptance-gate,批准供数≠已供数≠已售卖,charging恒false price=null。');
  return lines.join('\n');
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (['--supply', '--lake', '--capture', '--register', '--dispatch', '--charge'].some(f => process.argv.includes(f))) { console.error('refused: supply gate dispatch package only, no supply/lake/capture/register/dispatch/charge'); process.exit(2); }
  const d = buildDispatch(); const errs = validate(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-supply-gate-dispatch-page-2026-12-23.md'), renderOnePage(d) + '\n');
    writeFileSync(join(HERE, 'sansuo-supply-gate-dispatch-status-2026-12-23.json'), JSON.stringify({ order: d.order, sheets: d.sheets.map(s => s.sheetId), itemCount: d.itemCount, readbackCount: d.readbackCount, stopCount: d.stopCount, ruled: d.ruled, completeLocks: d.completeLocks, registration: d.registration, captureAllowed: false, supplied: false, charging: false, price: null, ruling: null, errs }, null, 2) + '\n');
  }
  if (process.argv.includes('--page')) console.log(renderOnePage(d));
  else console.log(JSON.stringify({ ok: errs.length === 0, order: d.order, sheets: d.sheets.map(s => [s.sheetId, s.items.length, s.readback.length, s.stopConditions.length]), itemCount: d.itemCount, readbackCount: d.readbackCount, stopCount: d.stopCount, ruled: d.ruled, completeLocks: d.completeLocks, registration: d.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
