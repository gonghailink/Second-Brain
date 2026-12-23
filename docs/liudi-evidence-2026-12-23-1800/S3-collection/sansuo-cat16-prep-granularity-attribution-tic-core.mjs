// S3 cat16备料包:双面粒度草案/署名串/tic扩面清单 (2026-12-23)
// 接口卡五栏:
//  输入: cat16破局包(2026-12-23,5/6)+登记准备核查(2026-12-22,已备6/13),只读本地真调用破局包validate
//  输出: 双面粒度提案(分面/整类两案+建议)/双面署名串草案/tic扩面清单;收费禁相容升James标注
//  字段: cat,granularity{options,recommendation,status},attributions[2],ticExpansion[],chargingGate,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 草案冒充已裁/sourceId草案名冒充已登记/双面混装一串署名/BIS面署名缺额外收费禁/IDS面冒充BIS/tic半段冒充全持有人/收费相容自判不升James/自报定版 整拒
//  验收数: verify全绿;cat=16;粒度2案;署名2面;tic清单>=6;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { BREAKTHROUGH, validate as validateBreakthrough } from './sansuo-cat16-bis-three-lock-breakthrough-core.mjs';
export const PREP = {
  cat: 16, name: '跨境金融 BIS/世行IDS 备料包',
  granularity: {
    status: 'draft-unruled-提案未裁',
    options: [
      { id: 'A分面登记', detail: 'BIS面与IDS面各一sourceId草案名:cat16-bis-lbs(全球银行债权面)/cat16-wb-ids(低中收入外部债面),indicator逐面点名,许可/署名/版次钉逐面随行', pros: '覆盖与许可不同不混装,收费禁只挂BIS面', cons: '登记槽+1,双面截面纪律各钉一份' },
      { id: 'B整类一源', detail: '整类一sourceId双面作子集标记', pros: '槽位省', cons: '许可与覆盖混装风险高,额外收费禁边界易串面' },
    ],
    recommendation: '建议A分面(提案,指挥官裁);草案名非已登记名,裁定后才入骨架',
    firstIndicatorSetDraft: 'BIS面先一截面全球银行债权存量(估值单列);IDS面先DT.*外部债存量一指标;逐项点名待裁不硬填全表',
  },
  attributions: [
    { face: 'BIS面', string: 'Source: Bank for International Settlements (BIS) statistics, retrieved [抓取日待首抓钉]. Translation unofficial where applicable; no endorsement implied.', licenceNote: '统计使用不受限;商用产品纳入不得向订阅者额外收费——收费禁相容升James,未裁前收费面关闸' },
    { face: 'IDS面', string: 'Source: World Bank, International Debt Statistics (IDS), retrieved [抓取日待首抓钉]. Licensed CC BY 4.0 with mediation/arbitration additional terms.', licenceNote: 'CC BY 4.0署名随行;与BIS面署名分串不合并' },
  ],
  ticExpansion: [
    '现半段:tic中/日持有人段+safe外储+fred段半在,字段不齐不充数',
    '扩面1:tic全持有人一截面(逐持有人行齐,不只中/日)',
    '扩面2:字段对齐BIS债权面(币种/期限/部门口径逐项映射表)',
    '扩面3:镜像不对称率实算,只判声明带不逐值相等不平均',
    '扩面4:带宽提案逐案声明(无全局默认带),带外点名深挖',
    '扩面5:tic/safe/fred与BIS报送同源段独立性逐段复核',
    '扩面6:锁二登记字段补齐后才登记,半段不登记',
  ],
  chargingGate: 'BIS额外收费禁与会员收费/转售相容:升James裁,未裁前charging=false收费面关闸;本包不自判相容',
  completeLocks: BREAKTHROUGH.completeLocks, registration: BREAKTHROUGH.registration,
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(p) {
  const errs = [];
  if (validateBreakthrough(BREAKTHROUGH).length) errs.push('upstream');
  if (p.cat !== 16) errs.push('cat');
  if (!p.granularity || p.granularity.options?.length !== 2) errs.push('granularityOptions');
  if (!/未裁/.test(p.granularity?.status || '')) errs.push('granularityStatus');
  if (!Array.isArray(p.attributions) || p.attributions.length !== 2) errs.push('attributions');
  else {
    if (!/额外收费/.test(JSON.stringify(p.attributions[0]))) errs.push('bisChargingBan');
    if (!/CC BY 4\.0/.test(JSON.stringify(p.attributions[1]))) errs.push('idsLicence');
    if (p.attributions[0].string === p.attributions[1].string) errs.push('attributionMerged');
  }
  if (!Array.isArray(p.ticExpansion) || p.ticExpansion.length < 6) errs.push('ticExpansion');
  if (!/升James/.test(p.chargingGate || '')) errs.push('chargingGate');
  if (p.completeLocks !== '0/17') errs.push('completeLocks');
  if (p.registration !== '0/83') errs.push('registration');
  for (const k of ['captureAllowed','registered','paid','executed']) if (p[k] !== false) errs.push(k);
  if (p.ruling !== null) errs.push('ruling');
  const t = JSON.stringify(p);
  if (/已裁定|已登记|已首抓|三锁齐|收费相容已确认/.test(t.replace(/未裁|非已登记|不登记|未首抓/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(PREP);
  console.log(JSON.stringify({ ok: !errs.length, cat: 16, options: PREP.granularity.options.map(o => o.id), attributions: PREP.attributions.map(a => a.face), ticItems: PREP.ticExpansion.length, errs }));
  process.exit(errs.length ? 1 : 0);
}
