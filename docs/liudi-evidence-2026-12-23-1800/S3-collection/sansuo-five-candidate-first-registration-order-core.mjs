// S3 采集五候选首登施工序总包 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 五候选破局包真调用(cat10 WPP/cat12 FAOSTAT/cat16 BIS/cat1 Epoch/cat17 WGI,只读本地既有证据)
//  输出: 关闭序(提案)+首批点名建议+逐类验收证据清单;完整三锁0/17登记0/83对版
//  字段: order[5]{rank,cat,name,score,whyThisRank,firstBatch,acceptanceEvidence[],rulerGate},firstBatchNomination,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 乱序冒充定版/首批多类齐登/许可过冒充已登记/同源充独立/涉钱不升James/自报已首抓 整拒
//  验收数: verify全绿;五类齐;序=10/12/16/1/17;首批仅cat10;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { BREAKTHROUGH as B10, pickClosest } from './sansuo-cat10-wpp-closest-three-lock-breakthrough-core.mjs';
import { BREAKTHROUGH as B12 } from './sansuo-cat12-faostat-three-lock-breakthrough-core.mjs';
import { BREAKTHROUGH as B16 } from './sansuo-cat16-bis-three-lock-breakthrough-core.mjs';
import { BREAKTHROUGH as B1 } from './sansuo-cat1-epoch-three-lock-breakthrough-core.mjs';
import { BREAKTHROUGH as B17 } from './sansuo-cat17-wgi-three-lock-breakthrough-core.mjs';

const scoreOf = b => b.cat === 10 ? `${pickClosest().winner.score}/6` : b.score;
const lockName = l => l.lock || l.name;

// 关闭序提案口径:打分降序;同分(12/16均5/6)单源先于双面未裁粒度;17同源+商业停门外垫底
const RANK_WHY = {
  10: '6/6居首:锁一证据齐待首抓令、无付费停报、锁二残段在册、咬合公式已建测过——首登成本最低',
  12: '5/6:单源FAOSTAT许可带条款过;差锁二PSD未登记+许可未直读,补齐即可登',
  16: '5/6与12同分排其后:双面(BIS+IDS)分面/整类粒度未裁,且BIS额外收费禁与转售相容涉钱升James,多一道闸',
  1: '4/6:覆盖仅样本(全球算力10-20%)非全集、锁二Capex落点未实查、锁三电力全球段缺',
  17: '3/6垫底:锁二构成源非真独立(同源警告)+锁三缺+底层商业源停门外涉钱',
};
const FIRST_BATCH = {
  10: '首批点名(唯一首登):指挥官裁首抓放行后只抓2024版中间变体一版验单位/参考日,登记回读计数实增才算首登',
  12: '首批并行备料不首登:PSD许可直读+一作物市场年映射表,备齐等第二批',
  16: '首批并行备料不首登:双面粒度裁定+署名串拼齐,转售相容问题升James后等第二批',
  1: '暂缓:样本口径与登记粒度先裁,Capex落点实查后再排',
  17: '暂缓:真独立腿点名+商业源涉钱升James,未裁不登',
};

function acceptanceFor(b) {
  return [
    `登记回读:cat${b.cat}源登记入骨架后回读一致,登记计数自0/83实增(冒充不算)`,
    ...b.locks.map(l => `${lockName(l)}验收:${l.firstStep}`),
    '边界回读:captureAllowed/registered/paid仅在指挥官放行后逐项翻真,涉钱项James点头前恒false',
  ];
}

export function buildOrder() {
  const packs = [B10, B12, B16, B1, B17];
  const order = packs.map((b, i) => ({
    rank: i + 1, cat: b.cat, name: b.name, score: scoreOf(b),
    whyThisRank: RANK_WHY[b.cat], firstBatch: FIRST_BATCH[b.cat],
    acceptanceEvidence: acceptanceFor(b),
    rulerGate: b.locks.map(l => l.ruler).join(' | '),
  }));
  return {
    order,
    firstBatchNomination: '首批仅点名cat10人口WPP首登;12/16并行备料不首登;1/17暂缓。序与点名均为提案,指挥官裁定版',
    completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
    operator: 'liudi-s3',
  };
}

export function validate(p = buildOrder()) {
  const errs = [];
  const cats = p.order?.map(o => o.cat);
  if (JSON.stringify(cats) !== JSON.stringify([10, 12, 16, 1, 17])) errs.push('order must be 10/12/16/1/17');
  const scores = p.order?.map(o => o.score);
  if (JSON.stringify(scores) !== JSON.stringify(['6/6', '5/6', '5/6', '4/6', '3/6'])) errs.push('scores drift');
  for (const o of p.order || []) {
    if (!o.whyThisRank || !o.firstBatch || !o.rulerGate) errs.push(`cat${o.cat} missing rank/batch/gate`);
    if (!Array.isArray(o.acceptanceEvidence) || o.acceptanceEvidence.length !== 5) errs.push(`cat${o.cat} acceptance must be 5 items`);
    if (o.cat !== 10 && /唯一首登/.test(o.firstBatch)) errs.push(`cat${o.cat} must not be first-batch registration`);
  }
  if (!/仅点名cat10/.test(p.firstBatchNomination || '')) errs.push('first batch must nominate cat10 only');
  if (p.completeLocks !== '0/17' || p.registration !== '0/83') errs.push('true numbers drift 0/17 0/83');
  if (p.captureAllowed || p.registered || p.paid || p.executed) errs.push('boundaries must stay false');
  if (p.ruling !== null) errs.push('ruling must stay null (proposal only)');
  if (p.operator !== 'liudi-s3') errs.push('operator must be liudi-s3');
  return errs;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const p = buildOrder(); const errs = validate(p);
  console.log(JSON.stringify({ ok: errs.length === 0, order: p.order.map(o => `${o.rank}.cat${o.cat} ${o.name} ${o.score}`), firstBatchNomination: p.firstBatchNomination, completeLocks: p.completeLocks, registration: p.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
