// S3 采集17类复核总台更新包 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 12类逐锁复核包真调用(cat2/3/4/5/6/7/8/9/11/13/14/15,2026-12-23)+17类总缺口台五候选面(cat1/10/12/16/17)+12类复核序,只读本地
//  输出: 17类逐类状态/商用门分类汇总/下一步波次提案一页台;12类证据基线由2026-12-13旧对表更新为2026-12-23复核包;完整三锁0/17登记0/83对版
//  字段: rows[17]{cat,name,source,licenceClass,commercialGate,nextStep,ruler,evidenceBasis},gateSummary,waves,completeLocks,registration,captureAllowed,registered,paid,executed,ruling,operator
//  错误态: 缺类/重类/复核包未齐冒充齐/商用门分类与复核包原文不符/涉钱不升James/旧基线冒充复核/冒充三锁齐已登记已首抓/波次冒充已裁 整拒
//  验收数: verify全绿;17类齐;复核12/12;五候选5/5;商用停门外类逐名;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { REVIEW as R2 } from './sansuo-cat2-rating-review-core.mjs';
import { REVIEW as R3 } from './sansuo-cat3-henley-review-core.mjs';
import { REVIEW as R4 } from './sansuo-cat4-livability-review-core.mjs';
import { REVIEW as R5 } from './sansuo-cat5-happiness-review-core.mjs';
import { REVIEW as R6 } from './sansuo-cat6-freedom-review-core.mjs';
import { REVIEW as R7 } from './sansuo-cat7-weo-review-core.mjs';
import { REVIEW as R8 } from './sansuo-cat8-health-review-core.mjs';
import { REVIEW as R9 } from './sansuo-cat9-education-review-core.mjs';
import { REVIEW as R11 } from './sansuo-cat11-energy-review-core.mjs';
import { REVIEW as R13 } from './sansuo-cat13-trade-review-core.mjs';
import { REVIEW as R14 } from './sansuo-cat14-sipri-review-core.mjs';
import { REVIEW as R15 } from './sansuo-cat15-patent-review-core.mjs';
import { buildDesk } from './sansuo-17cat-total-gap-desk-core.mjs';
import { buildOrder as buildReviewOrder } from './sansuo-12cat-baseline-review-order-core.mjs';

const REVIEWS = [R2, R3, R4, R5, R6, R7, R8, R9, R11, R13, R14, R15];
// 商用门分类(据各复核包 licenceGate 原文归类,validate 逐类对原文关键词):
//  stop-outside=锁一商用停门外,无免费先行面; free-face=有免费/开放面可指挥官先行,商用面仍升James; half=许可半过,非商用/内部面通,商用升James
const GATE = {
  2: ['stop-outside', '三家商用授权停门外,买授权涉钱升James/人工信号半锁/放弃三路待裁'],
  3: ['stop-outside', 'Henley商用停门外且禁自动化访问,买授权涉钱升James,三路待裁'],
  4: ['stop-outside', 'EIU/Mercer订阅商用停门外且禁自动化抓取,订阅涉钱升James,三路待裁'],
  5: ['free-face', 'Figure 2.1免费层CC BY可先行;Gallup微数据付费升James'],
  6: ['stop-outside', 'FIW商用须正式许可停门外,许可费涉钱升James;锁二WGI半过待直读'],
  7: ['half', 'WEO非商用署名面通;商用许可+bulk显式许可升James/待裁口径'],
  8: ['free-face', 'WHO数据集CC BY可先行;GBD商用询价升James'],
  9: ['free-face', 'UIS CC BY-SA面通;ShareAlike转售相容性升James,PISA条款待直读'],
  11: ['free-face', 'EIA/Ember开放面可先行;EI书面许可/IEA商用升James'],
  13: ['half', 'Comtrade内部使用面通;对外再分发/档位付费升James'],
  14: ['stop-outside', 'SIPRI商用停门外,fair use仅非商用<10%;商用许可升James'],
  15: ['free-face', 'GII出版物CC BY可先行;IP数据集转售禁/Patstat付费升James'],
};
const CAND_GATE = {
  1: ['half', 'Epoch公开面在册;trusted-researcher/付费面升James'],
  10: ['free-face', 'WPP许可面最齐,首登候选;商用面按总台谁裁'],
  12: ['half', 'FAOSTAT面在册,PSD许可面待补齐'],
  16: ['half', 'BIS面在册;extra-charge禁令与会员收费相容性升James'],
  17: ['half', 'WGI面在册;构成源商用面停门外升James'],
};

export function buildTotalDesk() {
  const desk = buildDesk();
  const reviewOrder = buildReviewOrder();
  const orderCats = (reviewOrder.order || reviewOrder.rows || []).map(o => o.cat);
  const byReview = Object.fromEntries(REVIEWS.map(r => [r.cat, r]));
  const rows = desk.rows.map(r => {
    const rev = byReview[r.cat];
    if (rev) {
      const [licenceClass, commercialGate] = GATE[r.cat];
      return {
        cat: r.cat, name: rev.name, source: 'review12',
        licenceClass, commercialGate,
        licenceText: rev.licenceGate || `${rev.licenceNote} ${rev.commercialGate}`,
        nextStep: rev.locks[0].firstStep,
        ruler: rev.locks.map(l => l.ruler).join(' | '),
        evidenceBasis: '2026-12-23逐锁复核包真调用(取代2026-12-13旧基线)',
      };
    }
    const [licenceClass, commercialGate] = CAND_GATE[r.cat];
    return {
      cat: r.cat, name: r.name, source: 'candidate5', tier: r.tier,
      licenceClass, commercialGate, licenceText: r.locks.map(l => `${l.status}:${l.gap}`).join(' | '),
      nextStep: r.nextStep, ruler: r.ruler,
      evidenceBasis: '2026-12-23破局包真调用(承总缺口台)',
    };
  });
  const gateSummary = {
    stopOutside: rows.filter(r => r.licenceClass === 'stop-outside').map(r => r.cat),
    freeFace: rows.filter(r => r.licenceClass === 'free-face').map(r => r.cat),
    half: rows.filter(r => r.licenceClass === 'half').map(r => r.cat),
    jamesGate: rows.filter(r => /James/.test(r.commercialGate)).map(r => r.cat), // 硬涉钱/商用面;条件式'涉付费升James'不计
  };
  // 下一步波次提案(提案≠已裁):先指挥官可裁的免费/开放面与首登候选,商用停门外类打包升James一次裁三路
  const waves = [
    { wave: 'A-指挥官先行', cats: [10, 12, 16, 5, 8, 15], why: '首登候选前三+免费/开放面(WHR免费层/WHO/GII),不碰商用付费面,裁登记/首抓试点序' },
    { wave: 'B-口径先裁', cats: [1, 17, 7, 9, 11, 13], why: '半过/相容性/截面纪律等口径先定版,开放腿或内部面试点,商用面仍停' },
    { wave: 'C-James商用三路', cats: gateSummary.stopOutside, why: '商用停门外类打包呈James:买授权/人工信号半锁/放弃锁一,涉钱一次裁清不逐类拖' },
  ];
  return {
    rows, gateSummary, waves,
    reviewOrderCats: orderCats,
    summary: { totalCats: 17, reviewCats: REVIEWS.map(r => r.cat), candidateCats: [10, 12, 16, 1, 17] },
    completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
    operator: 'liudi-s3',
  };
}

export function renderOnePage(d = buildTotalDesk()) {
  const lines = ['# 采集17类复核总台更新 (2026-12-23)', '',
    `完整三锁 ${d.completeLocks} | 登记 ${d.registration} | captureAllowed=false | 复核包12/12齐 | 待指挥官验收,不自销账`, '',
    `商用门: 停门外[${d.gateSummary.stopOutside}] 免费/开放面[${d.gateSummary.freeFace}] 半过[${d.gateSummary.half}] 涉James[${d.gateSummary.jamesGate}]`, '',
    '| 类 | 名称 | 来源 | 商用门 | 下一步(锁一第一步) | 谁裁 |', '|---|---|---|---|---|---|'];
  for (const r of d.rows) lines.push(`| ${r.cat} | ${r.name} | ${r.source} | ${r.licenceClass}: ${r.commercialGate} | ${r.nextStep} | ${r.ruler} |`);
  lines.push('', '## 下一步波次提案(提案≠已裁)');
  for (const w of d.waves) lines.push(`- ${w.wave} 类[${w.cats}]: ${w.why}`);
  lines.push('', '证据基线: 12类2026-12-23逐锁复核包真调用(取代2026-12-13旧基线);五候选2026-12-23破局包。复核齐≠三锁齐≠已登记≠可首抓。');
  return lines.join('\n');
}

export function validate(d = buildTotalDesk()) {
  const errs = [];
  const cats = d.rows?.map(r => r.cat);
  if (JSON.stringify(cats) !== JSON.stringify([...Array(17)].map((_, i) => i + 1))) errs.push('rows must be cats 1..17 exactly once');
  if (d.summary?.reviewCats?.length !== 12) errs.push('review packages must be 12/12');
  for (const r of d.rows || []) {
    if (!r.licenceClass || !r.commercialGate || !r.nextStep || !r.ruler || !r.evidenceBasis) errs.push(`cat${r.cat} missing gate/nextStep/ruler/basis`);
    if (/三锁齐|已登记|已首抓/.test(JSON.stringify(r))) errs.push(`cat${r.cat} must not claim locked/registered/captured`);
    if (r.source === 'review12' && !/2026-12-23逐锁复核包/.test(r.evidenceBasis)) errs.push(`cat${r.cat} basis must be 2026-12-23 review, not old baseline`);
  }
  // 商用门分类对复核包原文
  for (const r of d.rows || []) {
    if (r.licenceClass === 'stop-outside' && !/停门外/.test(r.licenceText)) errs.push(`cat${r.cat} stop-outside not in licence text`);
    if (r.licenceClass === 'free-face' && r.source === 'review12' && !/CC BY|许可过|公共领域/.test(r.licenceText)) errs.push(`cat${r.cat} free-face not in licence text`);
    if (r.licenceClass === 'half' && r.source === 'review12' && !/半过|internal use|内部使用/.test(r.licenceText)) errs.push(`cat${r.cat} half not in licence text`);
  }
  for (const cat of d.gateSummary?.stopOutside || []) {
    const r = d.rows?.find(x => x.cat === cat);
    if (r && !/James/.test(r.ruler + r.commercialGate)) errs.push(`cat${cat} commercial gate must escalate to James`);
  }
  const waveCats = (d.waves || []).flatMap(w => w.cats).sort((a, b) => a - b);
  if (JSON.stringify(waveCats) !== JSON.stringify([...Array(17)].map((_, i) => i + 1))) errs.push('waves must cover 17 cats exactly once');
  if (d.completeLocks !== '0/17' || d.registration !== '0/83') errs.push('true numbers drift 0/17 0/83');
  if (d.captureAllowed || d.registered || d.paid || d.executed) errs.push('boundaries must stay false');
  if (d.ruling !== null) errs.push('ruling must stay null (waves are proposal)');
  if (d.operator !== 'liudi-s3') errs.push('operator must be liudi-s3');
  return errs;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const d = buildTotalDesk(); const errs = validate(d);
  if (process.argv.includes('--page')) console.log(renderOnePage(d));
  else console.log(JSON.stringify({ ok: errs.length === 0, rows: d.rows.length, gateSummary: d.gateSummary, waves: d.waves.map(w => [w.wave, w.cats]), completeLocks: d.completeLocks, registration: d.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
