// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线，停轮刷真缺口：首登点名已定cat10，但登记草案字段/署名串/截面纪律/回读清单无一处成文）
// ②输入: 本地既有证据真调用——cat10破局包(6/6)/锁二三指标许可卡草案/五候选首登施工序；只读，不首抓不注册不付费不调API
// ③输出: cat10首登登记草案包（登记字段逐项+署名串双版+截面纪律六条+回读验收清单八项）
// ④唯一操作人: liudi-s3；不部署不自销账，待指挥官验收；无涉钱项（Henley不在本包）
// ⑤验收: verify全过+证据回读；草案≠已登记≠已首抓，三锁0/17、登记0/83、captureAllowed=false不变
import { BREAKTHROUGH, pickClosest } from './sansuo-cat10-wpp-closest-three-lock-breakthrough-core.mjs';
import { CARDS } from './sansuo-cat10-wpp-lock2-licence-cards-core.mjs';

export const DRAFT = {
  cat: 10, name: '人口 UN WPP', status: 'draft-unregistered',
  completeThreeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
  // 登记字段逐项：首登时逐格填，空格整拒；草案阶段值=待填口径
  fields: [
    { key: 'source_id', label: '源编号', draftValue: 'cat10-un-wpp（提案，登记时指挥官定版）', required: true },
    { key: 'official_name', label: '官方名', draftValue: 'UN DESA Population Division, World Population Prospects', required: true },
    { key: 'official_url', label: '官方源址', draftValue: 'population.un.org/wpp', required: true },
    { key: 'vintage', label: '版次钉死', draftValue: 'WPP 2024（只此一版，混版整拒）', required: true },
    { key: 'variant', label: '变体', draftValue: '中间变体（medium variant）唯一，估计段与预测段分列标注', required: true },
    { key: 'coverage', label: '覆盖', draftValue: '237国/地区', required: true },
    { key: 'reference_date', label: '参考日', draftValue: '年中（mid-year）总量，禁与年末数混加', required: true },
    { key: 'unit', label: '单位纪律', draftValue: '原始千人，入湖×1000换算为人并留换算痕（千人陷阱）', required: true },
    { key: 'licence', label: '许可', draftValue: 'CC BY 3.0 IGO（官方原文在册，商用须署名）', required: true },
    { key: 'components', label: '分量面', draftValue: '年中总量+年龄层+出生/死亡/净迁移分量（锁三恒等式咬合用）', required: true },
    { key: 'lock2_pairing', label: '锁二配对', draftValue: 'wb三指标 SP.POP.TOTL/SP.POP.65UP.TO.ZS/SP.URB.TOTL.IN.ZS（许可卡草案，例外未核）', required: true },
    { key: 'independence_note', label: '独立性注', draftValue: 'wb与WPP同源段禁充独立腿，扩段前指挥官复核', required: true },
  ],
  // 署名串双版：锁一单源版 + 锁二对照双署名版，逐字使用禁改写
  attribution: {
    lock1: 'Source: United Nations, DESA, Population Division. World Population Prospects 2024. Licensed under CC BY 3.0 IGO.',
    lock2: 'World Bank WDI + UN DESA WPP 2024',
  },
  // 截面纪律六条
  sectionDiscipline: [
    '只抓2024版中间变体一版一截面，先验千人单位与年中参考日，再扩全序',
    '估计段与预测段分列标注，预测数禁冒充估计数入账',
    '版次钉死WPP 2024，历史版次对照须另行登记禁混版拼接',
    '千人→人换算留痕，原始值与换算值双存',
    '237国/地区逐名对表，缺国逐名列缺口禁静默丢弃',
    '分歧只列清单不融合不混加（锁二对照容差0.5%提案未定版）',
  ],
  // 回读验收清单八项：首登后逐项回读，全过才算首登成立
  readbackChecklist: [
    { item: '登记回读：源编号/版次/变体/署名串与草案逐字一致', gate: 'commander' },
    { item: '计数回读：登记计数自0/83实增为1/83（回读实数，非自报）', gate: 'commander' },
    { item: '截面回读：237国/地区逐名齐，缺口逐名在册', gate: 'commander' },
    { item: '单位回读：抽查千人×1000换算痕与原始值双存', gate: 'commander' },
    { item: '分列回读：估计/预测分列标注无混段', gate: 'commander' },
    { item: '署名回读：锁一署名串逐字在册，锁二双署名不缺一', gate: 'commander' },
    { item: '恒等式回读：三恒等式内咬合跑毕，分歧清单在册（容差定版后判定）', gate: 'commander' },
    { item: '边界回读：captureAllowed仅首抓截面内放行，扩面另裁；paid=false不变', gate: 'commander' },
  ],
};

export function buildDraft() {
  const { winner } = pickClosest();
  return { ...DRAFT, winnerCat: winner.cat, winnerScore: winner.score,
    lock1Status: BREAKTHROUGH.locks[0].status, lock2Cards: CARDS.map(c => c.indicator) };
}

export function validateDraft(d = buildDraft()) {
  const errs = [];
  if (d.winnerCat !== 10 || d.winnerScore !== 6) errs.push('winner must be cat10 6/6');
  if (d.captureAllowed || d.registered || d.paid || d.executed) errs.push('boundary flags must stay false');
  if (d.completeThreeLocks !== '0/17' || d.registration !== '0/83') errs.push('counts must stay 0/17 and 0/83');
  if (d.ruling !== null) errs.push('ruling must stay null until commander rules');
  if (d.status !== 'draft-unregistered') errs.push('status must stay draft-unregistered');
  if (!Array.isArray(d.fields) || d.fields.length !== 12) errs.push('exactly 12 registration fields');
  for (const f of d.fields ?? []) if (!f.key || !f.draftValue || f.required !== true) errs.push(`field ${f.key ?? '?'} incomplete`);
  if (!/CC BY 3\.0 IGO/.test(d.attribution?.lock1 ?? '')) errs.push('lock1 attribution must carry CC BY 3.0 IGO');
  if (!/World Bank/.test(d.attribution?.lock2 ?? '') || !/WPP 2024/.test(d.attribution?.lock2 ?? '')) errs.push('lock2 dual attribution incomplete');
  if (!Array.isArray(d.sectionDiscipline) || d.sectionDiscipline.length !== 6) errs.push('exactly 6 section disciplines');
  if (!Array.isArray(d.readbackChecklist) || d.readbackChecklist.length !== 8) errs.push('exactly 8 readback items');
  for (const r of d.readbackChecklist ?? []) if (!r.item || r.gate !== 'commander') errs.push('readback item gate must be commander');
  const keys = (d.fields ?? []).map(f => f.key);
  for (const k of ['source_id','vintage','variant','unit','licence','independence_note'])
    if (!keys.includes(k)) errs.push(`missing field ${k}`);
  if (JSON.stringify(d.lock2Cards) !== JSON.stringify(['SP.POP.TOTL','SP.POP.65UP.TO.ZS','SP.URB.TOTL.IN.ZS']))
    errs.push('lock2 cards drift');
  return { ok: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = validateDraft();
  console.log(JSON.stringify({ ok: r.ok, errs: r.errs, fields: DRAFT.fields.length,
    disciplines: DRAFT.sectionDiscipline.length, readback: DRAFT.readbackChecklist.length }, null, 2));
  process.exit(r.ok ? 0 : 1);
}
