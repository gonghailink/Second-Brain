// S3 采集A波试点派单包 cat10/12/16首登试点 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 17类复核总台A波[10,12,16,5,8,15]+五候选序(10首登/12,16并行备料)+cat10首登草案12字段回读8项+cat12 PSD备料7项+cat16分面备料,只读本地真调用
//  输出: 三张试点派单(P10首登/P12备料转试点/P16备料转试点)逐项裁定单/证据指针/谁裁/回执格式与校验器/解锁判定;提案待裁
//  字段: sheets[3]{sheetId,cat,role,items[],evidence[],ruler,excluded[],unlocks},receiptFormat,completeLocks,registration,captureAllowed,registered,paid,executed,dispatched,ruling,operator
//  错误态: 试点序漂移/cat12,16冒充首登/证据指针缺件冒充齐/涉钱商用不升James/回执坏ruler缺项无信件引用/批准冒充已登记已首抓/删项 整拒
//  验收数: verify全绿;三单齐;cat10字段12回读8对版;cat12 PSD缺3对版;完整三锁0/17登记0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不派单不自销账,待指挥官验收。归件:器官collection+总线。
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildTotalDesk } from './sansuo-17cat-review-total-desk-core.mjs';
import { buildOrder } from './sansuo-five-candidate-first-registration-order-core.mjs';
import { DRAFT as CAT10 } from './sansuo-cat10-first-registration-draft-core.mjs';
import { PREP as CAT12 } from './sansuo-cat12-prep-psd-licence-mapping-section-core.mjs';
import { PREP as CAT16 } from './sansuo-cat16-prep-granularity-attribution-tic-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const item = (id, ask, proposal, ruler = 'commander') => ({ id, ask, proposal, ruler, choices: ['approve-proposal', 'approve-modified', 'reject', 'defer'] });
export const SHEETS = [
  { sheetId: 'P10', cat: 10, role: '首登试点(唯一首登)', ruler: 'commander', unlocks: 'cat10登记步(登记回读计数实增才算首登,批准≠已登记)',
    evidence: ['sansuo-cat10-first-registration-draft-evidence-2026-12-23.md', 'sansuo-five-candidate-first-registration-order-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['扩全序/扩段另裁', 'Henley外部迁移面涉钱升James'],
    items: [
      item('P10-1', '登记12字段定版(source_id草案名cat10-un-wpp/版次WPP2024/中间变体/237国/年中/千人×1000/CC BY 3.0 IGO/分量面)', '照草案12字段定版,混版混变体整拒'),
      item('P10-2', '署名串定版(锁一UN署名+锁二wb双署名)', '照草案双署名逐字随行,缺一不入账'),
      item('P10-3', '首抓截面放行范围', '只抓2024版中间变体一版:237国年中总量+年龄层+出生/死亡/净迁移分量,先验千人陷阱与年中参考日'),
      item('P10-4', '锁二wb三指标许可卡施工序+同源独立性复核', '逐指标许可卡齐才扩全球段,同源段禁充独立腿'),
      item('P10-5', '回读验收8项定版(登记/计数1/83/截面/单位/分列/署名/恒等式/边界)', '照草案readbackChecklist八项,计数回读实数非自报'),
      item('P10-6', '恒等式容差定版时机', '首抓分歧清单在册后定版,定版前只出清单不判定'),
    ] },
  { sheetId: 'P12', cat: 12, role: '并行备料转试点(不首登)', ruler: 'commander', unlocks: 'cat12备料补齐步(PSD直读+映射核+一作物截面备齐后另单裁试点登记)',
    evidence: ['sansuo-cat12-prep-psd-licence-mapping-section-evidence-2026-12-23.md', 'sansuo-cat12-faostat-three-lock-breakthrough-evidence-2026-12-23.md'],
    excluded: ['售卖面涉钱升James', 'API涉付费升James'],
    items: [
      item('P12-1', 'PSD缺3项补齐派工(PSD专属条款页/API程序化面/署名格式落位)', '先直读PSD条款页与署名定版,API路线另裁不阻塞整库CSV'),
      item('P12-2', '市场年映射表核版(小麦/玉米各国起月草案)', '照PSD站内市场年清单直读核,核前禁用于真数对账,EU只取一层防双计'),
      item('P12-3', '一作物试点截面(小麦分国产量/收获面积/单产)', '先验吨vs千吨/公顷vs千公顷/单产换算三陷阱再扩全序'),
      item('P12-4', 'FAOSTAT第三方例外核查序', '逐数据集元数据先查,例外段剔出或单独标,不混入CC BY段'),
      item('P12-5', '预测段分标与版次双存', 'PSD预测段与FAOSTAT历史实绩分列,历版双存对修订'),
      item('P12-6', '恒等式容差定版(示例2%待定版)', '同口径段才跑恒等式,分歧逐名不融合'),
    ] },
  { sheetId: 'P16', cat: 16, role: '并行备料转试点(不首登)', ruler: 'commander', unlocks: 'cat16备料补齐步(粒度裁定+署名拼齐后另单裁试点登记;收费面仍关闸等James)',
    evidence: ['sansuo-cat16-prep-granularity-attribution-tic-evidence-2026-12-23.md', 'sansuo-cat16-bis-three-lock-breakthrough-evidence-2026-12-23.md'],
    excluded: ['BIS额外收费禁与会员收费/转售相容升James,未裁前charging=false'],
    items: [
      item('P16-1', '登记粒度裁定(A分面cat16-bis-lbs/cat16-wb-ids vs B整类一源)', '建议A分面:许可/覆盖/收费禁逐面随行不混装'),
      item('P16-2', '首批指标集点名(BIS全球银行债权存量一截面+IDS DT.*外部债一指标)', '逐面一指标先行,估值单列,不硬填全表'),
      item('P16-3', '双面署名串定版(BIS/IDS分串不合并,抓取日首抓时钉)', '照备料包两串定版随行'),
      item('P16-4', 'TIC扩面序(全持有人→字段映射→镜像不对称→带宽逐案→独立性复核→锁二登记)', '照备料包扩面1-6序,半段不登记'),
      item('P16-5', '截面纪律(存量/估值/币种期限部门口径逐项映射)', '映射表落格后才对账,分歧不平均'),
    ] },
];
export function buildDispatch() {
  const desk = buildTotalDesk(); const order = buildOrder();
  const waveA = desk.waves[0].cats;
  const psdMissing = CAT12.psdLicenceChecklist.filter(x => x.status === 'missing').map(x => x.item);
  return {
    waveA, pilotCats: [10, 12, 16], orderCats: order.order.slice(0, 3).map(o => o.cat),
    scores: order.order.slice(0, 3).map(o => o.score),
    cat10Fields: CAT10.fields.length, cat10Readback: CAT10.readbackChecklist.length,
    cat12PsdTotal: CAT12.psdLicenceChecklist.length, cat12PsdMissing: psdMissing,
    cat16Granularity: CAT16.granularity.recommendation, cat16ChargingGate: CAT16.chargingGate,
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
  return { state: 'ready-for-next-gate', unlocks: sheet.unlocks, executable: false, note: '批准≠已登记≠已首抓,施工另走放行' };
}
export function validate(d = buildDispatch()) {
  const errs = [];
  if (JSON.stringify(d.waveA) !== JSON.stringify([10, 12, 16, 5, 8, 15])) errs.push('waveA drift');
  if (JSON.stringify(d.orderCats) !== JSON.stringify([10, 12, 16])) errs.push('pilot order must be 10/12/16');
  if (JSON.stringify(d.scores) !== JSON.stringify(['6/6', '5/6', '5/6'])) errs.push('scores drift');
  if (d.cat10Fields !== 12 || d.cat10Readback !== 8) errs.push('cat10 draft counts drift 12/8');
  if (d.cat12PsdTotal !== 7 || d.cat12PsdMissing.length !== 3) errs.push('cat12 PSD checklist drift 7/missing3');
  if (!/James/.test(d.cat16ChargingGate)) errs.push('cat16 charging gate must escalate to James');
  if (d.sheets.length !== 3 || d.sheets[0].role.indexOf('唯一首登') < 0) errs.push('only cat10 is first-registration pilot');
  for (const s of d.sheets.slice(1)) if (!/不首登/.test(s.role)) errs.push(`${s.sheetId} must not claim first registration`);
  for (const s of d.sheets) for (const e of s.evidenceStatus) if (!e.exists) errs.push(`evidence missing ${e.file}`);
  for (const s of d.sheets) if (!s.excluded.some(x => /James/.test(x))) errs.push(`${s.sheetId} excluded must name James gate`);
  if (d.completeLocks !== '0/17' || d.registration !== '0/83' || d.ruled !== '0/3') errs.push('true numbers drift');
  if (d.captureAllowed || d.registered || d.paid || d.executed || d.dispatched) errs.push('boundaries must stay false');
  if (d.ruling !== null || d.operator !== 'liudi-s3') errs.push('ruling null / operator liudi-s3');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--dispatch') || process.argv.includes('--capture')) { console.error('refused: dispatch package only, no dispatch/capture'); process.exit(2); }
  const d = buildDispatch(); const errs = validate(d);
  console.log(JSON.stringify({ ok: errs.length === 0, sheets: d.sheets.map(s => `${s.sheetId} cat${s.cat} ${s.role} items=${s.items.length}`), itemCount: d.itemCount, ruled: d.ruled, completeLocks: d.completeLocks, registration: d.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
