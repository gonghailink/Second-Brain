// S3 采集12类旧基线复核序包 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 五候选(1/10/12/16/17)外余12类做深件真调用(2026-12-21三锁做深+REAL_SNAPSHOT,只读本地)
//  输出: 逐类复核优先级序(提案)+官方源定位+谁裁+复核第一步;完整三锁0/17登记0/83对版
//  字段: order[12]{rank,cat,name,score,residualLegs,commercialGate,unlock,officialSource,ruler,firstReviewStep,gaps[]},completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 乱序冒充定版/残段冒充完整腿/商用门不升James/自报已复核已首抓/五候选混入 整拒
//  验收数: verify全绿;12类齐且与五候选不重叠;序由分数实算降序;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import * as C2 from './sansuo-cat2-sovereign-rating-three-lock-deep-core.mjs';
import * as C3 from './sansuo-cat3-henley-three-lock-deep-core.mjs';
import * as C4 from './sansuo-cat4-eiu-mercer-three-lock-deep-core.mjs';
import * as C5 from './sansuo-cat5-whr-three-lock-deep-core.mjs';
import * as C6 from './sansuo-cat6-freedomhouse-three-lock-deep-core.mjs';
import * as C7 from './sansuo-cat7-weo-three-lock-deep-core.mjs';
import * as C8 from './sansuo-cat8-health-three-lock-deep-core.mjs';
import * as C9 from './sansuo-cat9-education-three-lock-deep-core.mjs';
import * as C11 from './sansuo-cat11-energy-three-lock-deep-core.mjs';
import * as C13 from './sansuo-cat13-trade-three-lock-deep-core.mjs';
import * as C14 from './sansuo-cat14-sipri-three-lock-deep-core.mjs';
import * as C15 from './sansuo-cat15-wipo-three-lock-deep-core.mjs';

const MODS = { 2: C2, 3: C3, 4: C4, 5: C5, 6: C6, 7: C7, 8: C8, 9: C9, 11: C11, 13: C13, 14: C14, 15: C15 };

// 官方源定位(基线对表2026-12-13+做深件CATEGORY;定位在册≠许可已核≠可首抓)
const META = {
  2: { officialSource: '标普/穆迪/惠誉原版评级表(各家官方)', commercialGate: true, unlock: '解锁17锁三评级行动勾稽', ruler: 'commander复核序;三家许可/商用升James', firstReviewStep: '先核三家原版许可面与行动历史可得性,许可未裁不抓' },
  3: { officialSource: 'Henley年报原始表(Henley官方)', commercialGate: true, unlock: '解锁10锁三迁移方向+5锁三', ruler: 'commander复核序;Henley商用升James', firstReviewStep: '先核年报许可与城市面可得性,锁二tic/safe残段字段补齐清单' },
  4: { officialSource: 'EIU/Mercer原版表(两家官方)', commercialGate: true, unlock: '与3类迁移痕迹互验', ruler: 'commander复核序;付费墙/商用升James', firstReviewStep: '先核两家付费墙与分项表可得性,单榜不下结论' },
  5: { officialSource: 'WHR原表(World Happiness Report官方)', commercialGate: false, unlock: '六因子对照7/8/17类', ruler: 'commander', firstReviewStep: '核年报公开面许可与六因子原表定位' },
  6: { officialSource: 'Freedom House原版表(官方,带美方视角标签)', commercialGate: true, unlock: '与17 WGI对照对(同源禁充独立腿)', ruler: 'commander复核序;商用面升James', firstReviewStep: '核许可面与分项全序定位,去标签转载永不收' },
  7: { officialSource: 'IMF WEO原始表(IMF官方)', commercialGate: false, unlock: '分母解锁14占GDP比异源互验+5因子对照', ruler: 'commander', firstReviewStep: '核WEO版次全序与许可,锁二wb全球段扩段清单' },
  8: { officialSource: 'WHO观察站+GBD(WHO/IHME官方)', commercialGate: true, unlock: '与10年龄结构勾稽', ruler: 'commander复核序;GBD商用面升James', firstReviewStep: '分开核WHO公开面与GBD许可面,headline排名不收' },
  9: { officialSource: 'UNESCO UIS+OECD PISA(官方)', commercialGate: false, unlock: '人力资本滞后勾稽15类', ruler: 'commander(先裁主源)', firstReviewStep: '先裁UIS主源/PISA质量面分工,再核两面许可' },
  11: { officialSource: 'EI年鉴+IEA/EIA(EI/IEA/EIA官方)', commercialGate: true, unlock: '能源贸易流痕迹现役在', ruler: 'commander复核序;EI/IEA商用面升James', firstReviewStep: '分面核EIA公开面与EI/IEA许可,油价单点不收' },
  13: { officialSource: 'UN Comtrade+WTO Data(官方)', commercialGate: false, unlock: '解锁16锁三贸易-资金勾稽', ruler: 'commander(截面纪律先定)', firstReviewStep: '先定截面纪律与量级护栏,再核Comtrade许可/配额面' },
  14: { officialSource: 'SIPRI原始表(SIPRI官方)', commercialGate: true, unlock: '系统压强阈值对表', ruler: 'commander复核序;SIPRI商用停门外升James', firstReviewStep: '核商用许可边界(批五已实查停门外),未裁不抓' },
  15: { officialSource: 'WIPO GII+专利申请量(WIPO官方)', commercialGate: false, unlock: '与9类人力资本互验', ruler: 'commander', firstReviewStep: '核GII总分/支柱分表与专利计数分表许可,防口径混装' },
};

// 复核优先级打分(提案口径,指挥官裁):残段腿×2(离完整腿近)+无商用门2+解锁他类1;同分按类号升序
export function buildOrder() {
  const rows = Object.entries(MODS).map(([cat, m]) => {
    const r = m[`evaluateCat${cat}`](m.REAL_SNAPSHOT);
    const residualLegs = r.gaps.filter(g => g.includes('incomplete')).length;
    const meta = META[cat];
    const score = residualLegs * 2 + (meta.commercialGate ? 0 : 2) + 1;
    return { cat: Number(cat), name: m.CATEGORY.name, score, residualLegs, present: r.present, lockLevel: r.lockLevel, gaps: r.gaps, ...meta };
  });
  rows.sort((a, b) => b.score - a.score || a.cat - b.cat);
  return {
    order: rows.map((r, i) => ({ rank: i + 1, ...r })),
    scoringRule: '残段腿×2+无商用门2+解锁他类1,同分按类号升序;提案口径指挥官裁定版',
    completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
    operator: 'liudi-s3',
  };
}

export function validate(p = buildOrder()) {
  const errs = [];
  const cats = (p.order || []).map(o => o.cat);
  const expect12 = [2, 3, 4, 5, 6, 7, 8, 9, 11, 13, 14, 15];
  if (JSON.stringify([...cats].sort((a, b) => a - b)) !== JSON.stringify(expect12)) errs.push('must be exactly the 12 non-candidate cats');
  if (cats.some(c => [1, 10, 12, 16, 17].includes(c))) errs.push('five candidates must not mix in');
  for (let i = 1; i < (p.order || []).length; i++) {
    const a = p.order[i - 1], b = p.order[i];
    if (a.score < b.score || (a.score === b.score && a.cat > b.cat)) errs.push('order must follow score desc, cat asc');
  }
  for (const o of p.order || []) {
    if (!o.officialSource || !o.ruler || !o.firstReviewStep) errs.push(`cat${o.cat} missing source/ruler/step`);
    if (o.present !== 0) errs.push(`cat${o.cat} present must stay 0 (residual is not a complete leg)`);
    if (!Array.isArray(o.gaps) || o.gaps.length !== 4) errs.push(`cat${o.cat} gaps must be 4`);
    if (o.commercialGate && !/James/.test(o.ruler)) errs.push(`cat${o.cat} commercial gate must escalate to James`);
  }
  if (p.completeLocks !== '0/17' || p.registration !== '0/83') errs.push('true numbers drift 0/17 0/83');
  if (p.captureAllowed || p.registered || p.paid || p.executed) errs.push('boundaries must stay false');
  if (p.ruling !== null) errs.push('ruling must stay null (proposal only)');
  if (p.operator !== 'liudi-s3') errs.push('operator must be liudi-s3');
  return errs;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const p = buildOrder(); const errs = validate(p);
  console.log(JSON.stringify({ ok: errs.length === 0, order: p.order.map(o => `${o.rank}.cat${o.cat} ${o.name} score${o.score} 残段${o.residualLegs}${o.commercialGate ? ' 商用门' : ''}`), completeLocks: p.completeLocks, registration: p.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
