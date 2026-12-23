// S3 采集登记步派单包 A波六类登记步逐单/回读/回滚 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 17类复核总台A波[10,12,16,5,8,15]+A波首批试点派单P10/P12/P16+A波第二批派单P5/P8/P15(逐单unlocks原文),只读本地真调用
//  输出: 六张登记步派单(R10/R5/R8/R15/R12/R16提案序)逐单前置闸/施工步/回读项(致命标)/回滚触发与步/谁裁/回执格式与校验器/回读判定器;提案待裁
//  字段: sheets[6]{sheetId,cat,seq,role,upstreamSheet,precondition,steps[],readback[]{id,ask,fatal},rollback{triggers[],steps[]},items[],evidence[],ruler,excluded[],unlocks},completeLocks,registration,captureAllowed,registered,paid,executed,dispatched,ruling,operator
//  错误态: A波漂移/登记序漂移/cat12,16备料未齐冒充可登记/回读致命项fail冒充可首抓/回滚删审计/涉钱商用面混入登记/回执坏ruler缺项无信件引用/批准冒充已登记已首抓/删项 整拒
//  验收数: verify全绿;六单齐=A波六类恰一次;R10唯一首登序1;回读判定四档对版;完整三锁0/17登记0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不派单不自销账,待指挥官验收。归件:器官collection+总线。
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildTotalDesk } from './sansuo-17cat-review-total-desk-core.mjs';
import { SHEETS as PILOT } from './sansuo-a-wave-pilot-dispatch-core.mjs';
import { SHEETS as SECOND } from './sansuo-a-wave-second-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const item = (id, ask, proposal) => ({ id, ask, proposal, ruler: 'commander', choices: ['approve-proposal', 'approve-modified', 'reject', 'defer'] });
const rb = (id, ask, fatal = false) => ({ id, ask, fatal });
const COMMON_ROLLBACK_STEPS = ['停该单后续步并冻结登记写入', '登记表回退到施工前快照(计数回读复原)', '审计留痕不删:失败项/回读原文/回退时刻入账', '报指挥官:触发项+已回退证据,重开须新回执'];
const mkItems = (sid, orderAsk) => [
  item(`${sid}-1`, '登记序与前置闸定版', orderAsk),
  item(`${sid}-2`, '施工步序定版(快照→字段写入→署名/版次钉随行→计数回读)', '照本单steps逐序,跳步整拒,单类单源一版试点不扩面'),
  item(`${sid}-3`, '回读项与致命标定版', '照本单readback逐项回读实数非自报,致命项fail必回滚'),
  item(`${sid}-4`, '回滚触发与步定版', '照本单rollback,回退不删审计,重开须新回执'),
];
export const SHEETS = [
  { sheetId: 'R10', cat: 10, seq: 1, role: '登记步序1·唯一首登', upstreamSheet: 'P10', ruler: 'commander',
    precondition: 'P10回执approve且conditions清零;12字段与双署名照草案定版',
    steps: ['登记表施工前快照(计数0/83留证)', '写入12字段(source_id cat10-un-wpp/WPP2024/中间变体/237国/年中/千人/CC BY 3.0 IGO)', '双署名串随行落位(锁一UN+锁二wb)', '登记计数回读(应1/83)', '回读8项逐项核(照草案readbackChecklist)'],
    readback: [rb('RB10-1', '12字段逐字对草案定版', true), rb('RB10-2', '双署名缺一不入账', true), rb('RB10-3', '计数回读实增1/83非自报', true), rb('RB10-4', '混版/混变体零混入'), rb('RB10-5', 'captureAllowed仍false(登记≠首抓)', true)],
    rollback: { triggers: ['字段/署名与定版不符', '计数回读未实增或增幅≠1', '混版混变体入账'], steps: COMMON_ROLLBACK_STEPS },
    evidence: ['sansuo-a-wave-pilot-dispatch-evidence-2026-12-23.md', 'sansuo-cat10-first-registration-draft-evidence-2026-12-23.md'],
    excluded: ['扩全序/扩段另裁', 'Henley外部迁移面涉钱升James'],
    unlocks: 'cat10首抓一版另单放行(登记回读全过才呈首抓单;批准登记≠已首抓)',
    items: mkItems('R10', '序1唯一首登,P10批准为唯一前置') },
  { sheetId: 'R5', cat: 5, seq: 2, role: '登记步序2·免费层登记', upstreamSheet: 'P5', ruler: 'commander',
    precondition: 'P5回执approve且conditions清零;文件直链逐名补齐',
    steps: ['登记表施工前快照', '写入sourceId whr-figure-2-1+直链逐名', '年版+三年期窗口双标与署名串随行', '残差口径声明落位(六因子和≠总分)', '登记计数回读实增核'],
    readback: [rb('RB5-1', '直链逐名实存非目录页', true), rb('RB5-2', '双标随行三年期不冒充单年', true), rb('RB5-3', '微数据面零混入', true), rb('RB5-4', '署名串逐字对官方引用格式'), rb('RB5-5', 'captureAllowed仍false', true)],
    rollback: { triggers: ['直链失效或指向目录页', '微数据面混入登记', '双标缺失'], steps: COMMON_ROLLBACK_STEPS },
    evidence: ['sansuo-a-wave-second-dispatch-evidence-2026-12-23.md', 'sansuo-cat5-happiness-review-evidence-2026-12-23.md'],
    excluded: ['Gallup微数据付费订阅停门外升James'],
    unlocks: 'cat5首抓一版跑总分复算另单放行(批准登记≠已首抓)',
    items: mkItems('R5', '序2免费层,R10回读过后并行可开') },
  { sheetId: 'R8', cat: 8, seq: 3, role: '登记步序3·数据集面登记', upstreamSheet: 'P8', ruler: 'commander',
    precondition: 'P8回执approve且conditions清零;逐集例外与第三方集核查清单齐',
    steps: ['登记表施工前快照', '写入WHO本体sourceId+指标截面清单(按截面不整库)', '估计修订版次钉+元数据署名随行', '第三方集剔出/单独标落位', '登记计数回读实增核'],
    readback: [rb('RB8-1', '指标截面逐名在册', true), rb('RB8-2', '第三方集零混入CC BY段', true), rb('RB8-3', 'GBD面零混入', true), rb('RB8-4', '出版物NC面与数据集面分开标'), rb('RB8-5', 'captureAllowed仍false', true)],
    rollback: { triggers: ['第三方集混入', 'GBD商用面混入', '版次钉缺失'], steps: COMMON_ROLLBACK_STEPS },
    evidence: ['sansuo-a-wave-second-dispatch-evidence-2026-12-23.md', 'sansuo-cat8-health-review-evidence-2026-12-23.md'],
    excluded: ['GBD商用询价停门外升James', 'WHO出版物CC BY-NC-SA面不混判'],
    unlocks: 'cat8首抓一版跑DALY恒等复算另单放行(批准登记≠已首抓)',
    items: mkItems('R8', '序3数据集面,逐集核查齐为硬前置') },
  { sheetId: 'R15', cat: 15, seq: 4, role: '登记步序4·分面登记', upstreamSheet: 'P15', ruler: 'commander',
    precondition: 'P15回执approve且conditions清零;第三方内容权利逐项清齐',
    steps: ['登记表施工前快照', '出版物面与数据集面分开两行登记(许可逐面随行)', '总分层先行标注+权重声明面落位', 'GII年版/IP统计更新期双钉+WIPO署名标改动', '登记计数回读实增核'],
    readback: [rb('RB15-1', '两面分开登记不混装', true), rb('RB15-2', '数据集面转售禁标随行', true), rb('RB15-3', '第三方内容未清项零入账', true), rb('RB15-4', '双钉与署名逐字'), rb('RB15-5', 'captureAllowed仍false', true)],
    rollback: { triggers: ['两面混装一行', '转售禁标丢失', '第三方未清入账'], steps: COMMON_ROLLBACK_STEPS },
    evidence: ['sansuo-a-wave-second-dispatch-evidence-2026-12-23.md', 'sansuo-cat15-patent-review-evidence-2026-12-23.md'],
    excluded: ['IP统计数据集转售禁升James', 'Patstat上游付费面升James'],
    unlocks: 'cat15首抓总分层一版另单放行(批准登记≠已首抓,原始记录不进对外售卖面)',
    items: mkItems('R15', '序4分面登记,权利清齐为硬前置') },
  { sheetId: 'R12', cat: 12, seq: 5, role: '登记步序5·备料齐后登记(不首登)', upstreamSheet: 'P12', ruler: 'commander',
    precondition: 'P12回执approve且PSD缺3项补齐+市场年映射核版+一作物截面备齐,三者缺一不开登记步',
    steps: ['登记表施工前快照', '写入FAOSTAT/PSD分面sourceId与版次', '署名格式落位+预测段分标', '市场年映射表版本随行', '登记计数回读实增核'],
    readback: [rb('RB12-1', 'PSD缺3项补齐证据在册', true), rb('RB12-2', '预测段与历史实绩分列', true), rb('RB12-3', 'EU只取一层防双计标随行'), rb('RB12-4', '第三方例外段剔出/单独标', true), rb('RB12-5', 'captureAllowed仍false', true)],
    rollback: { triggers: ['PSD缺项未补先登记', '预测段混入实绩', '例外段混入CC BY段'], steps: COMMON_ROLLBACK_STEPS },
    evidence: ['sansuo-a-wave-pilot-dispatch-evidence-2026-12-23.md', 'sansuo-cat12-prep-psd-licence-mapping-section-evidence-2026-12-23.md'],
    excluded: ['售卖面涉钱升James', 'API涉付费升James'],
    unlocks: 'cat12一作物首抓截面另单放行(批准登记≠已首抓)',
    items: mkItems('R12', '序5备料齐后,缺一不开步') },
  { sheetId: 'R16', cat: 16, seq: 6, role: '登记步序6·备料齐后登记(不首登)', upstreamSheet: 'P16', ruler: 'commander',
    precondition: 'P16回执approve且粒度裁定+双面署名拼齐;收费面关闸未裁不阻塞登记但charging恒false',
    steps: ['登记表施工前快照', '分面写入cat16-bis-lbs/cat16-wb-ids两行(粒度裁A时)', '双面署名分串随行不合并', '首批指标集逐面一指标落位', '登记计数回读实增核'],
    readback: [rb('RB16-1', '分面两行许可/收费禁逐面随行', true), rb('RB16-2', '双署名分串不合并', true), rb('RB16-3', 'charging恒false标随行', true), rb('RB16-4', '估值单列不混存量'), rb('RB16-5', 'captureAllowed仍false', true)],
    rollback: { triggers: ['分面混装一行', '署名合并串', 'charging被打开'], steps: COMMON_ROLLBACK_STEPS },
    evidence: ['sansuo-a-wave-pilot-dispatch-evidence-2026-12-23.md', 'sansuo-cat16-prep-granularity-attribution-tic-evidence-2026-12-23.md'],
    excluded: ['BIS额外收费禁与会员收费/转售相容升James,未裁前charging=false'],
    unlocks: 'cat16逐面一指标首抓截面另单放行(批准登记≠已首抓,收费面仍等James)',
    items: mkItems('R16', '序6备料齐后,收费关闸不阻塞登记') },
];
export function buildDispatch() {
  const desk = buildTotalDesk();
  const upstream = [...PILOT, ...SECOND];
  return {
    waveA: desk.waves[0].cats,
    upstreamSheets: upstream.map(s => s.sheetId),
    upstreamUnlocks: Object.fromEntries(upstream.map(s => [s.sheetId, s.unlocks])),
    order: SHEETS.map(s => s.cat),
    sheets: SHEETS.map(s => ({ ...s, evidenceStatus: s.evidence.map(e => ({ file: e, exists: existsSync(join(HERE, e)) })) })),
    itemCount: SHEETS.reduce((n, s) => n + s.items.length, 0),
    readbackCount: SHEETS.reduce((n, s) => n + s.readback.length, 0),
    ruled: '0/6', completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, paid: false, executed: false, dispatched: false, ruling: null, operator: 'liudi-s3',
  };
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
  if (JSON.stringify(r).match(/已登记|已首抓|captureAllowed":true/)) errs.push('receipt must not claim registered/captured');
  return errs;
}
export function unlockOf(r) {
  const errs = validateReceipt(r); if (errs.length) return { state: 'invalid-receipt', errs };
  if (r.decision !== 'approve') return { state: 'blocked-not-approved', executable: false };
  if (r.conditions?.length) return { state: 'blocked-conditions-pending', executable: false };
  const sheet = SHEETS.find(s => s.sheetId === r.sheetId);
  return { state: 'ready-for-registration-step', precondition: sheet.precondition, executable: false, note: '批准登记步≠已登记≠已首抓,施工走批准通道,首抓另单' };
}
// 回读判定: results = {RBid: 'pass'|'fail'}; 缺项=incomplete, 致命fail=rollback-required, 非致命fail=fix-and-reread, 全pass=ready-for-capture-gate
export function judgeReadback(sheetId, results = {}) {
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
  return { state: 'ready-for-capture-gate', unlocks: sheet.unlocks, captureAllowed: false, executable: false, note: '回读全过只到首抓闸,首抓另单放行' };
}
export function validate(d = buildDispatch()) {
  const errs = [];
  if (JSON.stringify(d.waveA) !== JSON.stringify([10, 12, 16, 5, 8, 15])) errs.push('waveA drift');
  if (JSON.stringify([...(d.sheets || []).map(s => s.cat)].sort((a, b) => a - b)) !== JSON.stringify([5, 8, 10, 12, 15, 16])) errs.push('sheets must cover waveA six cats exactly once');
  if (JSON.stringify(d.order) !== JSON.stringify([10, 5, 8, 15, 12, 16])) errs.push('registration order proposal drift [10,5,8,15,12,16]');
  for (const s of d.sheets || []) {
    if (!d.upstreamSheets?.includes(s.upstreamSheet)) errs.push(`${s.sheetId} upstream sheet unknown`);
    if (!/登记/.test(d.upstreamUnlocks?.[s.upstreamSheet] || '')) errs.push(`${s.sheetId} upstream unlocks must point to registration step`);
    if (!s.excluded?.some(e => /James/.test(e))) errs.push(`${s.sheetId} excluded must name James face`);
    if (!s.readback?.some(x => x.fatal)) errs.push(`${s.sheetId} readback needs fatal items`);
    if (!s.rollback?.triggers?.length || !s.rollback?.steps?.some(x => /审计留痕不删/.test(x)) || s.rollback.steps.some(x => /删审计/.test(x))) errs.push(`${s.sheetId} rollback must keep audit`);
    for (const e of s.evidenceStatus || []) if (!e.exists) errs.push(`${s.sheetId} evidence missing: ${e.file}`);
    if (/已登记|已首抓/.test(s.unlocks.replace(/批准登记≠已首抓/g, ''))) errs.push(`${s.sheetId} unlocks must not claim registered/captured`);
  }
  const r10 = (d.sheets || []).find(s => s.sheetId === 'R10');
  if (!r10 || r10.seq !== 1 || !/唯一首登/.test(r10.role)) errs.push('R10 must be seq1 unique first registration');
  for (const id of ['R12', 'R16']) { const s = (d.sheets || []).find(x => x.sheetId === id); if (!s || !/不首登/.test(s.role) || !/缺一不开|备料/.test(s.precondition + s.role)) errs.push(`${id} must be prep-gated not first`); }
  if (d.completeLocks !== '0/17' || d.registration !== '0/83' || d.ruled !== '0/6') errs.push('true numbers drift');
  if (d.captureAllowed || d.registered || d.paid || d.executed || d.dispatched) errs.push('boundaries must stay false');
  if (d.ruling !== null || d.operator !== 'liudi-s3') errs.push('ruling null / operator liudi-s3');
  return errs;
}
export function renderOnePage(d = buildDispatch()) {
  const lines = ['# 采集登记步派单包 A波六类逐单/回读/回滚 (2026-12-23,提案待裁)',
    `A波[${d.waveA}] 登记序提案[${d.order}] 已裁${d.ruled} 完整三锁${d.completeLocks} 登记${d.registration} captureAllowed=false ruling=null`, ''];
  for (const s of d.sheets) {
    lines.push(`## ${s.sheetId} cat${s.cat} ${s.role} (上游${s.upstreamSheet})`, `- 前置闸: ${s.precondition}`,
      `- 施工步: ${s.steps.join(' → ')}`,
      `- 回读: ${s.readback.map(x => `${x.id}${x.fatal ? '(致命)' : ''} ${x.ask}`).join('；')}`,
      `- 回滚触发: ${s.rollback.triggers.join('；')};回滚步: ${s.rollback.steps.join(' → ')}`,
      `- 排除(升James): ${s.excluded.join('；')}`, `- 解锁: ${s.unlocks}`, `- 证据: ${s.evidence.join(', ')}`, '');
  }
  lines.push('回执: 逐单7字段(sheetId/ruler=commander/decision/itemDecisions逐项齐/conditions/ruledAt/letterRef),无信件引用不算裁;回读判定四档 incomplete/rollback-required/fix-and-reread/ready-for-capture-gate,批准登记≠已登记≠已首抓。');
  return lines.join('\n');
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (['--register', '--capture', '--dispatch'].some(f => process.argv.includes(f))) { console.error('refused: registration-step dispatch package only, no register/capture/dispatch'); process.exit(2); }
  const d = buildDispatch(); const errs = validate(d);
  if (process.argv.includes('--page')) console.log(renderOnePage(d));
  else console.log(JSON.stringify({ ok: errs.length === 0, order: d.order, sheets: d.sheets.map(s => [s.sheetId, s.items.length, s.readback.length]), itemCount: d.itemCount, readbackCount: d.readbackCount, ruled: d.ruled, completeLocks: d.completeLocks, registration: d.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
