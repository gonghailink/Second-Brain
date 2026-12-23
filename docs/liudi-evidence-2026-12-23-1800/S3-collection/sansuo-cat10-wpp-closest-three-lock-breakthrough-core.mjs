// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线，掌舵人令停不必要重复、禁罗马递增轮刷）
// ②输入: 本地既有证据三件——17类总对账(2026-12-21)/L1公开许可汇总(2026-12-21)/cat10 WPP三锁做深(20/0)；只读，不首抓不注册不付费不调未裁API
// ③输出: 最接近三锁齐一类判定 + 逐锁已有证据/缺哪份/官方源/谁裁/裁后首抓第一步
// ④唯一操作人: liudi-s3；不部署不自销账，待指挥官验收；涉钱升James（本件无涉钱项）
// ⑤验收: verify脚本全过 + 证据回读；完整三锁仍0/17不冒充，captureAllowed=false

// 五类L1许可全过候选（总对账2026-12-21实数：许可全过5类=1/10/12/16/17）逐项打分
// 打分口径（提案，待指挥官裁）：L1双过2分；无付费停报1分；锁二已有在册残段1分；
// 咬合公式已建且测过1分；无同源独立性警告1分。满分6。
export const CANDIDATES = [
  { cat: 1, name: 'AI算力 Epoch AI', l1BothPass: true, noPaidStop: true, lock2Residual: false, biteFormulaTested: false, noSameSourceWarn: true,
    note: '锁二独立第二路未配；覆盖仅全球GPU集群性能约10–20%(官方自述)；Capex落点待补' },
  { cat: 10, name: '人口 UN WPP', l1BothPass: true, noPaidStop: true, lock2Residual: true, biteFormulaTested: true, noSameSourceWarn: true,
    note: 'L1过/过(CC BY 3.0 IGO)；锁二wb已有中国65+/城镇化两条残段；队列恒等式三式已建测20/0' },
  { cat: 12, name: '粮食 FAOSTAT', l1BothPass: true, noPaidStop: true, lock2Residual: false, biteFormulaTested: true, noSameSourceWarn: true,
    note: 'L1过/过(CC BY 4.0逐件例外)；锁二独立第二路未配；量级/API令牌面待补' },
  { cat: 16, name: '跨境金融 BIS/世行债务', l1BothPass: true, noPaidStop: true, lock2Residual: true, biteFormulaTested: false, noSameSourceWarn: true,
    note: 'L1过/过；TIC全持有人未扩、债务逐件许可待补、BIS量级待补' },
  { cat: 17, name: '治理 WGI', l1BothPass: true, noPaidStop: true, lock2Residual: false, biteFormulaTested: false, noSameSourceWarn: false,
    note: 'L1过/过(聚合层CC BY 4.0)；与6类FH同源相关警告；底层5商业源停门外' },
];

export function score(c) {
  return (c.l1BothPass ? 2 : 0) + (c.noPaidStop ? 1 : 0) + (c.lock2Residual ? 1 : 0)
    + (c.biteFormulaTested ? 1 : 0) + (c.noSameSourceWarn ? 1 : 0);
}

export function pickClosest(list = CANDIDATES) {
  const ranked = list.map(c => ({ ...c, score: score(c) })).sort((a, b) => b.score - a.score || a.cat - b.cat);
  return { ranked, winner: ranked[0], runnerUp: ranked[1] };
}

// 第10类人口WPP逐锁破局包（只汇总既有证据，缺口照实标待补）
export const BREAKTHROUGH = {
  cat: 10, name: '人口 UN WPP', completeThreeLocks: 0, totalCats: 17,
  captureAllowed: false, registered: false, paid: false, executed: false,
  locks: [
    {
      lock: '锁一·法理原始', status: '证据齐·待首抓令',
      have: 'L1公开过(2024版、237国/地区)+许可过(CC BY 3.0 IGO官方原文、商用须署名)，批五补洞件2026-12-20实查在册',
      missing: '原始表本体未首抓：分国分年龄/生育死亡迁移/中间变体全序；估计与预测分列、变体/版次纪律未实测',
      officialSource: 'UN DESA Population Division《World Population Prospects》官方发布（population.un.org/wpp）',
      ruler: '指挥官（首抓放行+截面纪律定版）；无付费项，不升James',
      firstStep: '裁后第一步：只抓2024版中间变体一版、237国/地区年中总量+年龄层+出生/死亡/净迁移分量，存版次与署名标签，先验千人单位陷阱与年中参考日，再扩全序',
    },
    {
      lock: '锁二·容器对照', status: '残段在册·待扩全球段',
      have: '世行wb已有中国65+占比、城镇化两条在册残段（17cat对表2026-12-13）；wb自产CC BY 4.0逐件标注口径已核',
      missing: 'wb全球人口段未扩，残段非全球不充数；逐指标许可卡未齐（组C C1六面待补）；wb与WPP同源段禁充独立腿，独立性须复核',
      officialSource: 'World Bank WDI 官方API/目录（api.worldbank.org），逐指标许可卡为准',
      ruler: '指挥官（组C C1逐指标许可卡施工序+独立性复核排期）',
      firstStep: '裁后第一步：照组C C1施工单先补wb人口三指标(总量/65+占比/城镇化)逐指标许可卡，卡齐才扩全球段与WPP同名对照落格，分歧不融合不混加',
    },
    {
      lock: '锁三·物理痕迹', status: '公式已建·痕迹面待第3类',
      have: '咬合公式已建且测过20/0：队列恒等式P(t+1)=P(t)+出生-死亡+净迁移、年龄层加总=总量、65+占比分母咬合；容差0.5%为示例待定版',
      missing: '迁移方向痕迹面待第3类财富迁移(Henley商用停报、询价报掌舵人)；方向只咬符号、人数≠富翁数，等量冒充判分歧',
      officialSource: '第3类Henley年报原始表（商用许可未明，停报①）；在此之前锁三只用恒等式内咬合，不冒充外部痕迹',
      ruler: '指挥官（容差/版本差定版）；Henley涉钱升James亲裁',
      firstStep: '裁后第一步：锁一首抓数据先跑三恒等式内咬合出分歧清单；外部迁移方向面等第3类裁定后只对方向符号，不对人数',
    },
  ],
};

export function validatePack(p = BREAKTHROUGH) {
  const errs = [];
  if (p.completeThreeLocks !== 0) errs.push('completeThreeLocks must stay 0 until truly locked');
  if (p.captureAllowed || p.registered || p.paid || p.executed) errs.push('boundary flags must stay false');
  if (!Array.isArray(p.locks) || p.locks.length !== 3) errs.push('exactly 3 locks');
  for (const l of p.locks ?? []) {
    for (const k of ['lock', 'status', 'have', 'missing', 'officialSource', 'ruler', 'firstStep'])
      if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.lock ?? '?'} missing ${k}`);
  }
  const { winner, runnerUp } = pickClosest();
  if (winner.cat !== p.cat) errs.push('pack cat must equal scored winner');
  if (!(winner.score > runnerUp.score)) errs.push('winner must strictly lead');
  return { ok: errs.length === 0, errs, winner, runnerUp };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = validatePack();
  console.log(JSON.stringify({ ok: r.ok, errs: r.errs, winner: `${r.winner.cat} ${r.winner.name} score=${r.winner.score}/6`, runnerUp: `${r.runnerUp.cat} ${r.runnerUp.name} score=${r.runnerUp.score}/6` }, null, 2));
  process.exit(r.ok ? 0 : 1);
}
