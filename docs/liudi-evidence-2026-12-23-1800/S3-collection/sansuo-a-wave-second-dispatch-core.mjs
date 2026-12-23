// S3 采集A波第二批派单包 cat5/8/15免费面逐类派单 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 17类复核总台A波[10,12,16,5,8,15]+A波首批试点派单cat10/12/16+cat5/8/15逐锁复核包(REVIEW原文),只读本地真调用
//  输出: 三张第二批派单(P5 WHR免费层/P8 WHO数据集面/P15 GII出版物面)逐项裁定单/证据指针/谁裁/回执格式与校验器/解锁判定;提案待裁
//  字段: sheets[3]{sheetId,cat,role,freeFace,items[],evidence[],ruler,excluded[],unlocks},receiptFormat,completeLocks,registration,captureAllowed,registered,paid,executed,dispatched,ruling,operator
//  错误态: A波漂移/第二批与首批重叠/免费面冒充付费面可用(微数据/GBD商用/数据集转售)/付费面不升James/证据指针缺件冒充齐/回执坏ruler缺项无信件引用/批准冒充已登记已首抓/删项 整拒
//  验收数: verify全绿;三单齐;第二批=[5,8,15]=A波减首批;三免费面CC BY对复核原文;完整三锁0/17登记0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不派单不自销账,待指挥官验收。归件:器官collection+总线。
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildTotalDesk } from './sansuo-17cat-review-total-desk-core.mjs';
import { SHEETS as PILOT_SHEETS } from './sansuo-a-wave-pilot-dispatch-core.mjs';
import { REVIEW as CAT5 } from './sansuo-cat5-happiness-review-core.mjs';
import { REVIEW as CAT8 } from './sansuo-cat8-health-review-core.mjs';
import { REVIEW as CAT15 } from './sansuo-cat15-patent-review-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const item = (id, ask, proposal, ruler = 'commander') => ({ id, ask, proposal, ruler, choices: ['approve-proposal', 'approve-modified', 'reject', 'defer'] });
export const SHEETS = [
  { sheetId: 'P5', cat: 5, role: 'A波第二批·免费层先行(不首登)', ruler: 'commander',
    freeFace: 'WHR Figure 2.1免费层CC BY 4.0(2012年起三年期生活评价均值+95%置信区间+六解释因素贡献,含商用须署名)',
    unlocks: 'cat5锁一免费层登记步(sourceId落骨架+直链逐名+版次钉+署名串齐后另单裁首抓一版跑总分复算;批准≠已登记)',
    evidence: ['sansuo-cat5-happiness-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md', 'sansuo-a-wave-pilot-dispatch-evidence-2026-12-23.md'],
    excluded: ['Gallup World Poll微数据/附加数据付费订阅停门外升James,免费层CC BY不覆盖微数据面', 'Global Datasets for Public Use逐集许可逐件核不外推'],
    items: [
      item('P5-1', '锁一免费层先行登记(sourceId候选whr-figure-2-1落骨架)', '照复核包firstStep:落sourceId+逐名文件直链(endpoint只到data-sharing页须补直链),微数据面不进本锁'),
      item('P5-2', 'versionPin钉法(年版+三年期窗口双标)', '年版与三年期窗口双标随行,三年期均值不冒充单年值'),
      item('P5-3', '署名串定版(WHR引用格式+Gallup来源标注拼齐)', '照官方引用格式逐字随行,缺一不入账'),
      item('P5-4', '残差口径定版(总分=六因子+dystopia基准与残差)', '残差未声明不可判写死,六因子和不冒充总分,容差0.01示例待定版'),
      item('P5-5', '锁二一因子试点(人均GDP方向勾稽)+医疗/治理对照源点名序', '先GDP一因子试点只判方向,医疗/治理逐名实查许可只查不抓,参考年对齐口径另裁'),
      item('P5-6', '锁三存量口径与滞后窗(UN DESA迁移存量2024)', '先裁存量/流量口径与滞后窗,只出方向勾稽清单不冒充净流入证明'),
    ] },
  { sheetId: 'P8', cat: 8, role: 'A波第二批·免费面先行(不首登)', ruler: 'commander',
    freeFace: 'WHO数据集面CC BY 4.0(含商用/代理售卖面,署名按元数据,API明示允许按指标截面取不整库下载)',
    unlocks: 'cat8锁一WHO本体登记步(指标截面+逐集例外核+版次钉+署名串齐后另单裁首抓一版跑DALY恒等复算;批准≠已登记)',
    evidence: ['sansuo-cat8-health-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md', 'sansuo-a-wave-pilot-dispatch-evidence-2026-12-23.md'],
    excluded: ['GBD商用许可询价制停门外升James,非商用免费面不冒充商用面,裁前不抓不入商用湖', 'WHO出版物面CC BY-NC-SA 3.0 IGO非商用与数据集面分开不混判', '第三方署名集不在WHO条款覆盖内须向原源取许可'],
    items: [
      item('P8-1', '锁一WHO本体一先行登记(sourceId+逐名指标截面清单)', '照复核包firstStep落sourceId与指标截面,按截面取不整库下载,GBD面不进本单'),
      item('P8-2', '逐集许可例外与第三方署名集核查口径', '逐集核例外,第三方集剔出或单独标,不混入CC BY段,不承诺未核清再分发'),
      item('P8-3', 'versionPin与署名串(估计修订版次+元数据署名格式)', '钉估计修订版次,署名照元数据格式逐字随行,不暗示背书,名称徽标不用'),
      item('P8-4', '恒等复算口径(DALY=YLL+YLD/标化vs粗率声明)', '恒等相对容差0.001示例待定版,标化口径未声明不可判,恒等成立不证明数真'),
      item('P8-5', '锁二wb全球健康段落点+残段四缺补齐(vintage/referenceYear/coverage/unit)', '先裁落点补四缺,wb转引WHO同源折扣登记,真独立腿点名实查只查不抓'),
      item('P8-6', '锁三年龄结构勾稽接入序(待cat10登记)+滞后窗', 'cat10登记后接入65+占比方向勾稽,滞后窗另裁,反向点名不平均'),
    ] },
  { sheetId: 'P15', cat: 15, role: 'A波第二批·免费面先行(不首登)', ruler: 'commander',
    freeFace: 'GII出版物面CC BY 4.0(含商用,署名WIPO并标改动,衍生带免责,第三方内容自清权利)',
    unlocks: 'cat15锁一分面登记步(出版物面与数据集面分开登记,总分层先行一版后另单裁首抓;批准≠已登记,原始记录不进对外售卖面)',
    evidence: ['sansuo-cat15-patent-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md', 'sansuo-a-wave-pilot-dispatch-evidence-2026-12-23.md'],
    excluded: ['IP统计数据集商用转售/再分发明令禁止升James,出版物CC BY不覆盖数据集面', 'Patstat等上游源许可面未实查涉付费升James'],
    items: [
      item('P15-1', '分面登记粒度裁定(出版物面CC BY通/数据集面转售禁分开登记)', '照复核包firstStep分面登记,两面许可逐面随行不混装'),
      item('P15-2', '总分层先行/支柱层第二批分批口径', '总分层先行一版,支柱/分项第二批,排名序数不进恒等'),
      item('P15-3', '权重声明面核查+第三方内容权利逐项清', '权重未声明复算不可判写死,第三方内容逐项自清后才入'),
      item('P15-4', 'versionPin与署名串(GII年版+IP统计更新期/WIPO署名标改动)', '双钉随行,署名逐字,衍生免责随行'),
      item('P15-5', '锁二真独立腿点名(各国IP局原始面/Patstat面实查序)', '先点名一真独立腿实查许可只查不抓,计数与得分分开两表,equivalent/actual分列'),
      item('P15-6', '锁三SEC痕迹勾稽口径(滞后窗+美国段范围声明)', '只对专利方向与SEC痕迹方向出勾稽清单标美国段范围,不冒充全球专利水平'),
    ] },
];
const REVIEWS = { 5: CAT5, 8: CAT8, 15: CAT15 };
export function buildDispatch() {
  const desk = buildTotalDesk();
  const waveA = desk.waves[0].cats;
  const pilotCats = PILOT_SHEETS.map(s => s.cat);
  const secondCats = waveA.filter(c => !pilotCats.includes(c));
  return {
    waveA, pilotCats, secondCats,
    licenceGate: Object.fromEntries(Object.entries(REVIEWS).map(([c, r]) => [c, r.licenceGate])),
    paidGate: Object.fromEntries(Object.entries(REVIEWS).map(([c, r]) => [c, r.paidGate])),
    lockFirstSteps: Object.fromEntries(Object.entries(REVIEWS).map(([c, r]) => [c, r.locks.map(l => l.firstStep)])),
    sheets: SHEETS.map(s => ({ ...s, evidenceStatus: s.evidence.map(e => ({ file: e, exists: existsSync(join(HERE, e)) })) })),
    itemCount: SHEETS.reduce((n, s) => n + s.items.length, 0),
    ruled: '0/3', completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, paid: false, executed: false, dispatched: false, ruling: null, operator: 'liudi-s3',
  };
}
export const RECEIPT_FIELDS = ['sheetId', 'ruler', 'decision', 'itemDecisions', 'conditions', 'ruledAt', 'letterRef'];
export function validateReceipt(r) {
  const errs = []; const sheet = SHEETS.find(s => s.sheetId === r?.sheetId);
  if (!sheet) return ['unknown sheetId'];
  if (r.ruler !== 'commander') errs.push('ruler must be commander (James paid faces are excluded, not in this receipt)');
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
  return { state: 'ready-for-next-gate', unlocks: sheet.unlocks, executable: false, note: '批准≠已登记≠已首抓,施工另走放行;付费面仍停门外等James' };
}
export function validate(d = buildDispatch()) {
  const errs = [];
  if (JSON.stringify(d.waveA) !== JSON.stringify([10, 12, 16, 5, 8, 15])) errs.push('waveA drift');
  if (JSON.stringify(d.pilotCats) !== JSON.stringify([10, 12, 16])) errs.push('pilotCats drift');
  if (JSON.stringify(d.secondCats) !== JSON.stringify([5, 8, 15])) errs.push('secondCats must be waveA minus pilot = [5,8,15]');
  if (JSON.stringify(d.sheets?.map(s => s.cat)) !== JSON.stringify([5, 8, 15])) errs.push('sheets must be cat5/8/15 exactly');
  for (const s of d.sheets || []) {
    if (!/CC BY/.test(s.freeFace)) errs.push(`${s.sheetId} freeFace must name CC BY face`);
    if (!/CC BY/.test(d.licenceGate?.[s.cat] || '')) errs.push(`cat${s.cat} licenceGate free face not in review text`);
    if (!/James/.test(d.paidGate?.[s.cat] || '')) errs.push(`cat${s.cat} paidGate must escalate to James`);
    if (!s.excluded?.some(e => /James/.test(e))) errs.push(`${s.sheetId} excluded must name James paid face`);
    if (s.ruler !== 'commander') errs.push(`${s.sheetId} ruler must be commander`);
    if (!s.items?.length) errs.push(`${s.sheetId} items empty`);
    for (const e of s.evidenceStatus || []) if (!e.exists) errs.push(`${s.sheetId} evidence missing: ${e.file}`);
    if (/已登记|已首抓/.test(s.unlocks.replace(/批准≠已登记/g, ''))) errs.push(`${s.sheetId} unlocks must not claim registered/captured`);
  }
  if (d.itemCount !== (d.sheets || []).reduce((n, s) => n + s.items.length, 0)) errs.push('itemCount drift');
  if (d.completeLocks !== '0/17' || d.registration !== '0/83') errs.push('true numbers drift 0/17 0/83');
  if (d.captureAllowed || d.registered || d.paid || d.executed || d.dispatched) errs.push('boundaries must stay false');
  if (d.ruling !== null) errs.push('ruling must stay null (dispatch is proposal)');
  if (d.operator !== 'liudi-s3') errs.push('operator must be liudi-s3');
  return errs;
}
export function renderOnePage(d = buildDispatch()) {
  const lines = ['# 采集A波第二批派单包 cat5/8/15免费面 (2026-12-23,提案待裁)',
    `A波[${d.waveA}] 首批试点[${d.pilotCats}] 第二批[${d.secondCats}] 已裁${d.ruled} 完整三锁${d.completeLocks} 登记${d.registration} captureAllowed=false ruling=null`, ''];
  for (const s of d.sheets) {
    lines.push(`## ${s.sheetId} cat${s.cat} ${s.role}`, `- 免费面: ${s.freeFace}`, `- 谁裁: ${s.ruler};解锁: ${s.unlocks}`,
      `- 排除(升James): ${s.excluded.join('；')}`, `- 证据: ${s.evidence.join(', ')}`);
    for (const i of s.items) lines.push(`- [ ] ${i.id} ${i.ask}｜提案: ${i.proposal}`);
    lines.push('');
  }
  lines.push('回执: 逐单7字段(sheetId/ruler=commander/decision/itemDecisions逐项齐/conditions/ruledAt/letterRef),无信件引用不算裁,批准≠已登记≠已首抓。');
  return lines.join('\n');
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--dispatch') || process.argv.includes('--capture') || process.argv.includes('--register')) { console.error('refused: dispatch/capture/register not in this package'); process.exit(2); }
  const d = buildDispatch(); const errs = validate(d);
  if (process.argv.includes('--page')) console.log(renderOnePage(d));
  else console.log(JSON.stringify({ ok: errs.length === 0, waveA: d.waveA, secondCats: d.secondCats, sheets: d.sheets.map(s => [s.sheetId, s.items.length]), itemCount: d.itemCount, ruled: d.ruled, completeLocks: d.completeLocks, registration: d.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
