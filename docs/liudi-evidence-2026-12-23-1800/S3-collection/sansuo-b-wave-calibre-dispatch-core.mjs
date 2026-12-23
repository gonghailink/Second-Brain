// S3 采集B波口径派单包 cat1/17/7/9/11/13逐类口径裁定单 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 17类复核总台B波[1,17,7,9,11,13](口径先裁)+cat1/cat17备料包+cat7/9/11/13逐锁复核包,只读本地真调用
//  输出: 六张口径裁定单(B1/B17/B7/B9/B11/B13)逐项裁定单/证据指针/谁裁/回执格式与校验器/解锁判定;提案待裁
//  字段: sheets[6]{sheetId,cat,name,licenceClass,items[],evidence[],ruler,excluded[],unlocks},receiptFormat,completeLocks,registration,captureAllowed,registered,paid,executed,dispatched,ruling,operator
//  错误态: B波序漂移/口径单冒充登记首抓放行/证据指针缺件冒充齐/涉钱商用不升James/回执坏ruler缺项无信件引用/批准冒充已登记已首抓/删项 整拒
//  验收数: verify全绿;六单齐;B波[1,17,7,9,11,13]对版;完整三锁0/17登记0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不派单不自销账,待指挥官验收。归件:器官collection+总线。
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildTotalDesk } from './sansuo-17cat-review-total-desk-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const item = (id, ask, proposal, ruler = 'commander') => ({ id, ask, proposal, ruler, choices: ['approve-proposal', 'approve-modified', 'reject', 'defer'] });
export const SHEETS = [
  { sheetId: 'B1', cat: 1, name: '算力 Epoch AI', ruler: 'commander', unlocks: 'cat1备料补齐步(Capex落点实查+粒度落格后另单裁试点登记;付费面仍关闸)',
    evidence: ['sansuo-cat1-prep-granularity-sample-attribution-capex-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['trusted-researcher申请/完整数据付费面升James', '中国系统匿名段不冒充全集'],
    items: [
      item('B1-1', '登记粒度口径(整表一源 vs 逐指标分源,sourceId定名)', '建议整表一源先行:样本非全集(全球10-20%)标签随行,逐指标扩面另裁'),
      item('B1-2', '样本口径分列(Planned按Status分列/Certainty分档随行/匿名段标记)', '三标记逐行随行,混表整拒,样本率不外推全集'),
      item('B1-3', '署名串与endpoint直链落格', '署名串拼齐+直链登记后才排首抓,CSV无版次号以抓取日+哈希钉版'),
      item('B1-4', 'Capex财报面落点实查派工(哪几家/哪一行/季度口径/开支带宽)', '先实查落点与币种财年映射,同源Hardware Cost禁充独立腿'),
      item('B1-5', '电力痕迹腿选源口径(全球段缺/中国段不充数/PUE包络只抓吹牛)', '独立痕迹源点名后再裁,包络判定不证真只证伪'),
    ] },
  { sheetId: 'B17', cat: 17, name: '治理 WGI', ruler: 'commander', unlocks: 'cat17备料补齐步(真独立腿点名+版次钉法后另单裁试点登记;构成源商用面仍关闸)',
    evidence: ['sansuo-cat17-prep-version-constituent-independent-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['商业构成源购买/转售涉钱升James', 'FIW商用面升James(与cat6同批)'],
    items: [
      item('B17-1', '版次钉法(历史跨版次可修订/每年更新取代旧版)', '钉版次+抓取日双标,历版双存,跨版变化不冒充治理真变'),
      item('B17-2', '六维判定口径(不平均/变化超标准误才判真变/噪声线定版时机)', '六维分列不合成总分,噪声线首抓分歧清单后定版'),
      item('B17-3', '真独立腿点名(客观行政记录面;Freedom House为构成源禁充锁二)', '点名客观面候选并核独立性,同源警告随行'),
      item('B17-4', '商业构成源例外分开登记口径', '构成源原始数据例外逐源分开标,未裁前不入湖不转售'),
      item('B17-5', '痕迹腿口径(cat2评级停门外/S&P同为构成源打折/滞后窗)', '滞后窗提案定版,评级勾稽只出方向不冒充证明'),
    ] },
  { sheetId: 'B7', cat: 7, name: '人均GDP IMF WEO', ruler: 'commander', unlocks: 'cat7内部面试点步(自动采集口径裁后钉一期一截面;商用面仍关闸等James)',
    evidence: ['sansuo-cat7-weo-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['商用复用许可申请与许可费升James,未申请不售卖', 'bulk显式许可涉申请口径另裁'],
    items: [
      item('B7-1', '自动采集口径(API频次自律 vs 申请bulk显式许可)', '建议API频次自律先行内部面,bulk申请与商用许可打包升James'),
      item('B7-2', '版本钉与截面(NGDPDPC/PPPPC一截面/实际预测逐年分列)', '钉一期版本只抓两指标一截面,预测段分标不混实绩'),
      item('B7-3', '署名格式与下游传条款随行', '署名+完整性+下游传条款三随行,单独售卖告知面关闸'),
      item('B7-4', '锁二源点名与分母/参考年对齐+容差定版时机', '锁二点名后对齐口径落格,容差分歧清单后定版'),
    ] },
  { sheetId: 'B9', cat: 9, name: '教育 UIS/PISA', ruler: 'commander', unlocks: 'cat9锁一登记备齐步(指标清单+署名串落格后另单裁首抓;转售面仍关闸)',
    evidence: ['sansuo-cat9-education-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['ShareAlike转售相容性涉商业模式升James,裁前不进转售面', 'logo另行许可面不碰'],
    items: [
      item('B9-1', '锁一指标清单逐名+直链+sourceId落格', '逐名指标与直链落格,数据库常修订以提取日期钉版本面'),
      item('B9-2', '署名串定版(完整URL+提取日期/不暗示背书/CC BY-SA随行)', '照UIS条款署名逐字随行,改编同许可标记随行'),
      item('B9-3', '毛/净率分子分母复算口径(首抓一版跑复算)', '分子分母同版同截面才复算,分歧逐名不融合'),
      item('B9-4', '锁二PISA主源取舍+OECD条款直读派工+对齐窗', '先直读OECD数据条款面,两面不得互冒充,三年轮对齐窗定版'),
    ] },
  { sheetId: 'B11', cat: 11, name: '能源 EI/IEA/EIA', ruler: 'commander', unlocks: 'cat11开放面试点步(EIA/Ember先行一截面;EI/IEA面仍关闸等James)',
    evidence: ['sansuo-cat11-energy-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['EI书面许可/IEA商用许可升James', 'IEA面AI工具开发训练评估禁令面不碰'],
    items: [
      item('B11-1', '开放面先行范围(EIA公共领域+Ember CC-BY-4.0一截面)', '两开放面分源登记,署名带出版日期/来源随行,第三方例外剔出'),
      item('B11-2', 'EI年鉴专属许可文本补查派工', '只查不抓:年鉴专属许可未查得前EI面不登记不首抓'),
      item('B11-3', '多面分开纪律(EI/IEA/EIA/Ember许可不互冒充/OWID转引不覆盖本体)', '逐面许可标签随行,转引标注不充本体授权'),
      item('B11-4', '截面口径(指标/单位/参考年逐面映射)', '映射表落格后才对账,分歧不平均'),
    ] },
  { sheetId: 'B13', cat: 13, name: '贸易 WTO/Comtrade', ruler: 'commander', unlocks: 'cat13内部面试点步(免费档一截面内部使用;对外再分发仍关闸等James)',
    evidence: ['sansuo-cat13-trade-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['对外再分发许可/档位付费升James', '禁UI爬取/多账号绕限,原始记录不进对外数据面'],
    items: [
      item('B13-1', '截面纪律(中美欧日韩+东盟主要国×HS大类一年度)', '免费档配额内API一截面,钉抓取日+覆盖份额+署名标签'),
      item('B13-2', '冲突口径(镜像不对称/转口处置/覆盖门容差定版时机)', '镜像差逐名不凑平,转口单列,容差分歧清单后定版'),
      item('B13-3', '内部使用边界(研究/分析/建模/AI内部面 vs 对外再分发)', '内部面先行,署名Source: UN Comtrade不替代分发安排'),
      item('B13-4', '锁二WTO面报批+许可配额直读派工', '只查不抓:WTO面条款配额直读后另单裁对照'),
    ] },
];
export function buildDispatch() {
  const desk = buildTotalDesk();
  const waveB = desk.waves[1].cats;
  const rows = Object.fromEntries(desk.rows.map(r => [r.cat, r]));
  return {
    waveB, waveName: desk.waves[1].wave,
    sheets: SHEETS.map(s => ({ ...s, licenceClass: rows[s.cat]?.licenceClass, commercialGate: rows[s.cat]?.commercialGate, nextStep: rows[s.cat]?.nextStep,
      evidenceStatus: s.evidence.map(e => ({ file: e, exists: existsSync(join(HERE, e)) })) })),
    itemCount: SHEETS.reduce((n, s) => n + s.items.length, 0),
    ruled: '0/6', completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, paid: false, executed: false, dispatched: false, ruling: null, operator: 'liudi-s3',
  };
}
export const RECEIPT_FIELDS = ['sheetId', 'ruler', 'decision', 'itemDecisions', 'conditions', 'ruledAt', 'letterRef'];
export function validateReceipt(r) {
  const errs = []; const sheet = SHEETS.find(s => s.sheetId === r?.sheetId);
  if (!sheet) return ['unknown sheetId'];
  if (r.ruler !== 'commander') errs.push('ruler must be commander (James items are excluded, not in this receipt)');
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
  return { state: 'ready-for-next-gate', unlocks: sheet.unlocks, executable: false, note: '口径批准≠已登记≠已首抓,施工另走放行' };
}
export function validate(d = buildDispatch()) {
  const errs = [];
  if (JSON.stringify(d.waveB) !== JSON.stringify([1, 17, 7, 9, 11, 13])) errs.push('waveB drift');
  if (!/口径先裁/.test(d.waveName || '')) errs.push('waveB must be calibre-first');
  if (d.sheets.length !== 6) errs.push('six sheets required');
  if (JSON.stringify(d.sheets.map(s => s.cat)) !== JSON.stringify([1, 17, 7, 9, 11, 13])) errs.push('sheet cats drift');
  for (const s of d.sheets) {
    if (!s.licenceClass || !s.commercialGate || !s.nextStep) errs.push(`${s.sheetId} total-desk row missing`);
    if (!/James/.test(s.commercialGate)) errs.push(`${s.sheetId} commercial gate must name James`);
    if (!s.excluded.some(x => /James/.test(x))) errs.push(`${s.sheetId} excluded must name James gate`);
    for (const e of s.evidenceStatus) if (!e.exists) errs.push(`evidence missing ${e.file}`);
    if (s.items.length < 4) errs.push(`${s.sheetId} items too few`);
    for (const i of s.items) if (i.ruler !== 'commander') errs.push(`${i.id} ruler must be commander in this package`);
  }
  if (d.completeLocks !== '0/17' || d.registration !== '0/83' || d.ruled !== '0/6') errs.push('true numbers drift');
  if (d.captureAllowed || d.registered || d.paid || d.executed || d.dispatched) errs.push('boundaries must stay false');
  if (d.ruling !== null || d.operator !== 'liudi-s3') errs.push('ruling null / operator liudi-s3');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--dispatch') || process.argv.includes('--capture')) { console.error('refused: dispatch package only, no dispatch/capture'); process.exit(2); }
  const d = buildDispatch(); const errs = validate(d);
  console.log(JSON.stringify({ ok: errs.length === 0, waveB: d.waveB, sheets: d.sheets.map(s => `${s.sheetId} cat${s.cat} ${s.name} ${s.licenceClass} items=${s.items.length}`), itemCount: d.itemCount, ruled: d.ruled, completeLocks: d.completeLocks, registration: d.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
