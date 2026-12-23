// S3 采集17类总缺口台 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 五候选破局包+首登施工序真调用(cat1/10/12/16/17,2026-12-23)+其余12类17cat对表基线(2026-12-13,只读本地)
//  输出: 17类逐类三锁状态/缺口/下一步/谁裁一页台;完整三锁0/17登记0/83对版
//  字段: rows[17]{cat,name,tier,locks[3]{lock,status,gap},nextStep,ruler,evidenceBasis},summary,completeLocks,registration,captureAllowed,registered,paid,executed,ruling,operator
//  错误态: 缺类/重类/锁不齐/缺口空/下一步空/谁裁空/冒充三锁齐/冒充已登记/冒充已首抓/涉钱不升James/旧基线冒充最新实查 整拒
//  验收数: verify全绿;17类齐;每类3锁;五候选分数10:6/6,12:5/6,16:5/6,1:4/6,17:3/6;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { BREAKTHROUGH as B1 } from './sansuo-cat1-epoch-three-lock-breakthrough-core.mjs';
import { BREAKTHROUGH as B10 } from './sansuo-cat10-wpp-closest-three-lock-breakthrough-core.mjs';
import { BREAKTHROUGH as B12 } from './sansuo-cat12-faostat-three-lock-breakthrough-core.mjs';
import { BREAKTHROUGH as B16 } from './sansuo-cat16-bis-three-lock-breakthrough-core.mjs';
import { BREAKTHROUGH as B17 } from './sansuo-cat17-wgi-three-lock-breakthrough-core.mjs';
import { buildOrder } from './sansuo-five-candidate-first-registration-order-core.mjs';

const L = (status, gap) => ({ status, gap });
// 其余12类:2026-12-13对表基线,evidenceBasis明标日期,裁前须复核,不冒充2026-12-23最新实查
const BASE = {
  2: ['主权评级 三家', [L('真缺口','三家原版评级表+行动历史未首抓,许可停门外'), L('真缺口','三家并列对照+口径映射未落格'), L('真缺口','主权债收益率/利差定价痕迹无源')], '指挥官裁三家并列报批序;许可/付费升James', '先裁报批包三家并列+锁三定价面补源或明示半锁'],
  3: ['财富迁移 Henley', [L('待报批','Henley年报原始表未首抓,商用许可未明停报'), L('半在','tic/safe国家层对照残段在,全持有人未扩'), L('缺','宜居/幸福拼图+房产居留事件痕迹未配')], '指挥官裁双层咬合口径;Henley涉钱升James', '个人层×国家层双层咬合规格先定,商用询价报James'],
  4: ['宜居 EIU/Mercer', [L('真缺口','原版表付费墙未核,分城分项未首抓'), L('真缺口','两家同城双分对照未落格'), L('真缺口','迁移净流入城市向痕迹待第3类')], '指挥官裁主源序;付费升James', '先核原版付费墙与许可,单榜不下结论'],
  5: ['幸福 WHR', [L('真缺口','WHR原表六因子未首抓,公开面许可待核'), L('真缺口','六因子与7/8/17类分项对照未落格'), L('真缺口','迁移方向行为痕迹待第3类')], '指挥官裁公开面核查序', '年报公开面先核许可,解释因子不单读'],
  6: ['自由度 Freedom House', [L('真缺口','原版表未首抓,须带美方视角标签,商用面待核'), L('真缺口','与17类WGI六维对照未落格,且为WGI构成源禁充独立腿'), L('真缺口','政策事件流全球段待补,现仅中国段样本')], '指挥官裁对照施工序;商用升James', '与17类同批对照落格,去标签转载永不收'],
  7: ['人均GDP IMF WEO', [L('缺','WEO原始表名义+PPP版本全序未首抓'), L('残段','wb全球段未扩,现仅中国一条'), L('样本','用电/税收勾稽现仅中国段样本')], '指挥官裁WEO登记序+wb扩段', '扩wb全球段同指标对照,macroview展示面不收'],
  8: ['医疗 WHO/GBD', [L('缺','WHO观察站全表+GBD病种负担未首抓,GBD许可待核'), L('残段','wb健康对照残段,卫生支出结构表未配'), L('待第10类','人口年龄层与病种负担勾稽待cat10')], '指挥官裁WHO/GBD主源序;GBD涉付费升James', '先核GBD许可,headline排名不收'],
  9: ['教育 UIS/PISA', [L('真缺口','UIS原始表未首抓,主源未裁'), L('真缺口','PISA质量对照未配,EdStats重复收待裁'), L('真缺口','创新专利人力资本滞后勾稽待第15类')], '指挥官裁主源+EdStats去重', '先裁主源,数量面×质量面双锁才判'],
  11: ['能源 IEA/EIA/EI', [L('缺','EI年鉴原始表未首抓,许可待核'), L('缺','IEA/EIA同物对照库存互验未配'), L('现役在','港口吞吐+运价代理痕迹在,只作锁三不冒充产量')], '指挥官裁主源序;EI/IEA涉付费升James', '先核EI许可,油价单点不收'],
  13: ['贸易 WTO/Comtrade', [L('缺','Comtrade原始表未首抓,截面纪律未定量级护栏'), L('缺','WTO总量校验面未配明细×总量咬合'), L('现役在','吞吐+运价运输代理在,只作锁三')], '指挥官裁截面纪律+量级护栏', '截面不定不开工,先定纪律再谈首抓'],
  14: ['军事开支 SIPRI', [L('真缺口','SIPRI原始表未首抓,商用许可停门外'), L('真缺口','占GDP比分母与第7类WEO对照未落格'), L('真缺口','军贸装备交付事件痕迹无源,须标半锁')], '指挥官裁年频三件套序;SIPRI商用升James', '与6/17年频同批,无源明示半锁'],
  15: ['创新专利 WIPO', [L('真缺口','WIPO GII+专利申请量未首抓'), L('真缺口','专利量与GII两表互验未落格防混装'), L('痕迹非覆盖','sec申报计数只作资本活跃痕迹,不冒充专利')], '指挥官裁总分层先行序', '总分层先行,支柱层第二批'],
};
const CAND = { 1: B1, 10: B10, 12: B12, 16: B16, 17: B17 };

export function buildDesk() {
  const order = buildOrder();
  const byCat = Object.fromEntries(order.order.map(o => [o.cat, o]));
  const rows = [];
  for (let cat = 1; cat <= 17; cat++) {
    if (CAND[cat]) {
      const b = CAND[cat], o = byCat[cat];
      rows.push({
        cat, name: b.name, tier: `首登候选第${o.rank}位 ${o.score}`,
        locks: b.locks.map((l, i) => ({ lock: l.lock || l.name, status: l.status || (i === 0 ? '许可面在册·未首抓未登记' : '缺口在册·未齐'), gap: l.missing })),
        nextStep: o.firstBatch,
        ruler: b.locks.map(l => l.ruler).join(' | '),
        evidenceBasis: '2026-12-23破局包真调用',
      });
    } else {
      const [name, locks, ruler, nextStep] = BASE[cat];
      rows.push({
        cat, name, tier: '待复核基线',
        locks: locks.map((l, i) => ({ lock: ['锁一·法理原始','锁二·容器对照','锁三·物理痕迹'][i], ...l })),
        nextStep, ruler,
        evidenceBasis: '2026-12-13对表基线,裁前须复核(不冒充最新实查)',
      });
    }
  }
  return {
    rows,
    summary: {
      totalCats: 17, candidateCats: [10, 12, 16, 1, 17], baselineCats: rows.filter(r => r.tier === '待复核基线').map(r => r.cat),
      firstNomination: order.firstBatchNomination,
    },
    completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
    operator: 'liudi-s3',
  };
}

export function renderOnePage(d = buildDesk()) {
  const lines = ['# 采集17类总缺口台 (2026-12-23)', '', `完整三锁 ${d.completeLocks} | 登记 ${d.registration} | captureAllowed=false | 待指挥官验收,不自销账`, '',
    '| 类 | 名称/档位 | 锁一 | 锁二 | 锁三 | 下一步 | 谁裁 |', '|---|---|---|---|---|---|---|'];
  for (const r of d.rows) lines.push(`| ${r.cat} | ${r.name} (${r.tier}) | ${r.locks[0].status}: ${r.locks[0].gap} | ${r.locks[1].status}: ${r.locks[1].gap} | ${r.locks[2].status}: ${r.locks[2].gap} | ${r.nextStep} | ${r.ruler} |`);
  lines.push('', `证据基线: 五候选2026-12-23破局包真调用;其余12类2026-12-13对表基线裁前须复核。首批: ${d.summary.firstNomination}`);
  return lines.join('\n');
}

export function validate(d = buildDesk()) {
  const errs = [];
  const cats = d.rows?.map(r => r.cat);
  if (JSON.stringify(cats) !== JSON.stringify([...Array(17)].map((_, i) => i + 1))) errs.push('rows must be cats 1..17 exactly once');
  for (const r of d.rows || []) {
    if (!Array.isArray(r.locks) || r.locks.length !== 3) errs.push(`cat${r.cat} must have 3 locks`);
    for (const l of r.locks || []) if (!l.lock || !l.status || !l.gap) errs.push(`cat${r.cat} lock missing status/gap`);
    if (!r.nextStep || !r.ruler || !r.evidenceBasis) errs.push(`cat${r.cat} missing nextStep/ruler/evidenceBasis`);
    if (/三锁齐|已登记|已首抓/.test(JSON.stringify(r))) errs.push(`cat${r.cat} must not claim locked/registered/captured`);
  }
  const tiers = Object.fromEntries((d.rows || []).map(r => [r.cat, r.tier]));
  for (const [cat, score] of [[10,'6/6'],[12,'5/6'],[16,'5/6'],[1,'4/6'],[17,'3/6']])
    if (!String(tiers[cat]).includes(score)) errs.push(`cat${cat} tier score drift ${score}`);
  for (const cat of [2,3,4,8,11,14,16,17]) {
    const r = d.rows?.find(x => x.cat === cat);
    if (r && !/James/.test(r.ruler)) errs.push(`cat${cat} paid/commercial gate must escalate to James`);
  }
  for (const r of d.rows || []) if (r.tier === '待复核基线' && !/2026-12-13/.test(r.evidenceBasis)) errs.push(`cat${r.cat} baseline date must be labelled`);
  if (d.completeLocks !== '0/17' || d.registration !== '0/83') errs.push('true numbers drift 0/17 0/83');
  if (d.captureAllowed || d.registered || d.paid || d.executed) errs.push('boundaries must stay false');
  if (d.ruling !== null) errs.push('ruling must stay null');
  if (d.operator !== 'liudi-s3') errs.push('operator must be liudi-s3');
  return errs;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const d = buildDesk(); const errs = validate(d);
  if (process.argv.includes('--page')) console.log(renderOnePage(d));
  else console.log(JSON.stringify({ ok: errs.length === 0, rows: d.rows.length, summary: d.summary, completeLocks: d.completeLocks, registration: d.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
