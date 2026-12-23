// S3 cat1备料包:登记粒度草案/样本标注/署名串/Capex落点清单 (2026-12-23)
// 接口卡五栏:
//  输入: cat1破局包(2026-12-23,4/6)+三锁做深(2026-12-21,18/0)+登记准备6/13,只读本地真调用破局包validate
//  输出: 粒度提案(整表/逐指标两案+建议)/样本标注纪律/署名串草案/Capex落点清单;trusted申请升James标注
//  字段: cat,granularity{options,recommendation,status},sampleLabels[],attribution,capexChecklist[],trustedGate,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 草案冒充已裁/sourceId草案名冒充已登记/样本冒充全集/匿名段冒充完整/署名缺CC BY或版本号分记/Capex自带成本冒充独立腿/trusted自判不升James/自报定版 整拒
//  验收数: verify全绿;cat=1;粒度2案;样本标注>=6;Capex清单>=6;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { BREAKTHROUGH, validate as validateBreakthrough } from './sansuo-cat1-epoch-three-lock-breakthrough-core.mjs';
export const PREP = {
  cat: 1, name: '算力 Epoch AI 备料包',
  granularity: {
    status: 'draft-unruled-提案未裁',
    options: [
      { id: 'A整表一源', detail: 'GPU Clusters整表一sourceId草案名:cat1-epoch-gpu-clusters,截面钉抓取日+哈希+记录数+阈值口径,Status/Certainty逐行随行', pros: '与官方CSV交付形态一致,首登最快,版次钉一处', cons: '逐指标口径差异藏表内,字段级许可例外不易逐项标' },
      { id: 'B逐指标登记', detail: '算力/芯片数/成本/电力等逐指标各一sourceId', pros: '逐指标许可与口径分明', cons: '槽位膨胀,自带成本电力同源面易被误读独立腿' },
    ],
    recommendation: '建议A整表(提案,指挥官裁);草案名非已登记名,裁定后才入骨架;成本/电力字段明标同源不充独立腿',
    firstSectionDraft: '首登只抓一截面:钉抓取日+哈希+记录数+纳入阈值(≥最大集群1%/2024后≥1000 H100等效),Planned与在运按Status分列,Certainty带档',
  },
  sampleLabels: [
    '覆盖标注:2025年初仅全球算力10–20%样本,一切汇总明标样本口径不充全集,不外推全球总量',
    '阈值标注:纳入阈值随截面钉死,阈值下集群不在样本内,缺席≠不存在',
    'Status分列:Planned/在建/在运分列不混加,计划量不充已投运量',
    'Certainty带档:确定性分档逐行随行,低档行不与高档行同权汇总',
    '匿名段标注:中国系统隐名+一位有效数字,明标匿名粗粒度,不反推单系统真值',
    '完整面边界:完整数据须trusted researcher申请,不属公开面,公开样本不冒充完整',
    '版次标注:CSV无版次号,以抓取日+哈希+记录数三钉代版次,历截面双存不覆盖',
  ],
  attribution: {
    string: 'Source: Epoch AI, GPU Clusters dataset, retrieved [抓取日待首抓钉]. Licensed CC BY 4.0 (llms.txt明示4.0,文档页未写版本号分记); changes: Status分列/Certainty带档/样本口径标注.',
    licenceNote: '免费使用/分发/复制须署名;版本号分记待指挥官裁署名串定版,未裁前草案不入登记',
  },
  capexChecklist: [
    '落点点名:云厂商官方财报(10-K/10-Q)资本开支行逐家点名,未点名不实查不登记',
    '行口径直读:资本开支行定义(现金购置/融资租赁分列)逐家直读原文,不跨家混口径',
    '许可面:财报公开面许可与转述边界逐家核,付费数据库面升James',
    '时点映射:财年/季度与集群投运时点映射表,开支先于投运的滞后窗逐案声明',
    '币种口径:报表币种与汇率口径随行,不混币直加',
    '带宽先声明:每FLOP开支带宽先声明再判,带未声明不可判;钱≠算力,只判落带与否',
    '同源划界:Epoch自带Hardware Cost同源不充独立腿,只作内咬合',
    '分歧处置:带外逐名点出查口径,不平均不融合,不垫数',
  ],
  trustedGate: 'trusted researcher申请/付费面:升James裁,未裁前paid=false不申请;本包不自判申请条件',
  completeLocks: BREAKTHROUGH.completeLocks, registration: BREAKTHROUGH.registration,
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(p) {
  const errs = [];
  if (validateBreakthrough(BREAKTHROUGH).length) errs.push('upstream');
  if (p.cat !== 1) errs.push('cat');
  if (!p.granularity || p.granularity.options?.length !== 2) errs.push('granularityOptions');
  if (!/未裁/.test(p.granularity?.status || '')) errs.push('granularityStatus');
  if (!Array.isArray(p.sampleLabels) || p.sampleLabels.length < 6) errs.push('sampleLabels');
  else {
    const s = p.sampleLabels.join(' ');
    if (!/10–20%样本/.test(s) || !/不充全集/.test(s)) errs.push('sampleNotUniverse');
    if (!/匿名/.test(s)) errs.push('anonymisedLabel');
    if (!/Status分列/.test(s)) errs.push('statusSplit');
  }
  if (!/CC BY 4\.0/.test(p.attribution?.string || '')) errs.push('attributionLicence');
  if (!/版本号分记/.test(JSON.stringify(p.attribution || {}))) errs.push('versionNote');
  if (!Array.isArray(p.capexChecklist) || p.capexChecklist.length < 6) errs.push('capexChecklist');
  else if (!/同源不充独立腿/.test(p.capexChecklist.join(' '))) errs.push('capexSameSource');
  if (!/升James/.test(p.trustedGate || '')) errs.push('trustedGate');
  if (p.completeLocks !== '0/17') errs.push('completeLocks');
  if (p.registration !== '0/83') errs.push('registration');
  for (const k of ['captureAllowed','registered','paid','executed']) if (p[k] !== false) errs.push(k);
  if (p.ruling !== null) errs.push('ruling');
  const t = JSON.stringify(p);
  if (/已裁定|已登记|已首抓|三锁齐|样本即全集|trusted已获批/.test(t.replace(/未裁|非已登记|不登记|未首抓/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(PREP);
  console.log(JSON.stringify({ ok: !errs.length, cat: 1, options: PREP.granularity.options.map(o => o.id), sampleLabels: PREP.sampleLabels.length, capexItems: PREP.capexChecklist.length, errs }));
  process.exit(errs.length ? 1 : 0);
}
