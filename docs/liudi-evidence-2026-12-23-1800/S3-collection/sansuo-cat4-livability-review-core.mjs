// S3 第4类宜居 EIU/Mercer 逐锁复核包 (2026-12-23)
// 接口卡五栏:
//  输入: cat4三锁做深(2026-12-21,23/0)+三腿现状复核(2026-12-22,EIU/Mercer官方条款直读)+12类复核序,只读本地真调用做深核心实算
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;两家许可停门外与双分不平均写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},licenceGate,paidGate,sameSourceNote,realRun,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 公开摘要冒充可采集再分发/双分平均/排名序数进恒等/国家面冒充城市面/迁移冒充宜居/停门外冒充已登记/付费不升James/自报首抓登记 整拒
//  验收数: verify全绿;cat=4;三锁逐锁五问齐;真盘present实算;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { evaluateCat4, REAL_SNAPSHOT, CATEGORY } from './sansuo-cat4-eiu-mercer-three-lock-deep-core.mjs';

// 真盘实算:三腿全缺=present0/no-lock,不抄数
const real = evaluateCat4(REAL_SNAPSHOT);
export const REVIEW = {
  cat: 4, name: '宜居 EIU/Mercer',
  position: '17类总对账真缺口类(三锁全缺,无残段腿);12类旧基线复核序第11位(1分,商用门);建成后与第3类财富迁移痕迹互验、第5类幸福城市面分开不混判',
  licenceGate: '锁一许可停门外(2026-12-22官方直读):EIU Terms and conditions of access第2节许可仅限订阅授权用户自身业务/教育用途,2.2C禁绕付费墙、2.2D禁robots/crawlers/spiders/scripts自动化抓取、2.2F禁分享出售,未经事先书面同意不得复制存储传输,额外许可可收费,AI/TDM另须单独许可且须经API;Mercer Terms of use(2026年11月生效版)第3节仅供自身组织禁转售,第4节禁复制再分发、分析呈现未经事先书面同意不得再流通,明文禁以站点内容建数据库或存入数据库;公开摘要可看不等于可采集再分发,爬虫兜底与两家条款冲突不可用,订阅/商用授权涉钱升James',
  paidGate: '付费/商用门停门外:EIU/Mercer订阅与商用授权未申请未询价,三路待裁(买商用授权升James、只作公开摘要人工信号明示半锁、放弃锁一改半锁明示);未裁前不抓不存库不进代理售卖面;涉商用授权与费用升James、许可口径升指挥官',
  sameSourceNote: '同源与冒充禁令:两家量表不同不硬换算,各自声明0-100归一后判差带,双分差超带点名永不平均,排名差只作信号;排名序数不进恒等,总分只按声明权重复算五类分项,权重未声明不可判;两家同为商业榜单、因子面重叠,半独立不冒充真独立腿;富人迁移受税制/签证驱动,迁移不冒充宜居,只判声明滞后窗内方向,国家面不冒充城市面;版次年份错位(EIU2025版173城 vs Mercer2024版450+城研究)同城对照须标版次差;宜居单榜不入湖',
  locks: [
    { name: '锁一·法理原始',
      have: '许可实查在册:EIU官方页2025版(173城/30指标/5类加权1-100/均分76.1/采集2025-04-14至05-11)+Terms第2节官方直读(停门外);Mercer官方页2024版(2024-12-03发布/450+城/39因子10类/纽约基准)+Terms of use官方直读(停门外),公开排名241城为二手转述不入账;总分复算判定已建测23/0(权重未声明不可判/排名序数拒/容差0.05示例待定版)',
      missing: '两家原版分项表本体未首抓未登记;订阅/商用授权未申请未询价;锁一主源(EIU/Mercer取舍或双登记)未裁;版次错位(2025 vs 2024)对照口径未定版;sourceId/versionPin(版次+采集窗双标)/署名串未定版;五类权重声明面未核',
      officialSource: 'EIU官方2025版页+Terms and conditions of access;Mercer官方2024版页+Terms of use(2026年11月生效版),均2026-12-22直读',
      ruler: '指挥官(主源取舍+登记/首抓放行+版次错位口径+versionPin/署名串定版);订阅/商用授权与费用升James',
      firstStep: '先裁三路取舍(买授权升James/公开摘要人工信号半锁明示/放弃锁一)与主源,裁后落sourceId与版次双标,放行后首抓一版跑五类权重总分复算' },
    { name: '锁二·容器对照',
      have: '对照判定已建测:同城双分各自声明归一后判差带(差带10分示例待定版)、差超带点名不平均、无同城样本不可判、排名差只作信号(承做深23/0)',
      missing: '两家同城双分对照表本体未建未登记;量表归一口径与双分差带未定版;版次差<=1周期示例口径未定版;两家因子面重叠半独立折扣未登记;同城样本清单与城市名对齐口径未落格',
      officialSource: '两家各自官方方法页(EIU五类权重面/Mercer39因子10类面,归一依据待逐家直读登记不编造)',
      ruler: '指挥官(归一口径+差带定版+样本清单);对照涉两家许可面升James',
      firstStep: '先逐家直读方法页建归一草案并钉版次(只查不抓),裁差带后落格一版同城双分判定,差超带逐名不平均' },
    { name: '锁三·物理痕迹',
      have: '痕迹判定已建测:迁移只判声明滞后窗内方向/国家面冒充城市面不可判/方向反点名(承做深23/0)',
      missing: 'Henley城市迁移痕迹面落点未定未登记,且其锁一本身停门外(商用须许可+禁自动化访问);滞后窗长度未定版;referenceYear与城市口径未落格;痕迹面许可未核;勾稽未在真数上跑',
      officialSource: 'Henley城市面官方源待点名实查不编造(国家面不冒充城市面)',
      ruler: '指挥官(城市面落点点名+滞后窗定版);痕迹源涉付费/商用许可升James',
      firstStep: '先点名一城市迁移面实查许可与城市口径(只查不抓)并定版滞后窗,登记后只出宜居方向vs迁移方向勾稽清单并标滞后窗,不冒充宜居证明' },
  ],
  realRun: { present: real.present, verdict: real.verdict, lockLevel: real.lockLevel, biteState: real.bite.state, gaps: real.gaps, category: CATEGORY.name },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 4) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/停门外/.test(b.licenceGate||'') || !/事先书面/.test(b.licenceGate||'') || !/自动化抓取/.test(b.licenceGate||'') || !/升James/.test(b.licenceGate||'')) errs.push('licenceGate');
  if (!/停门外/.test(b.paidGate||'') || !/升James/.test(b.paidGate||'')) errs.push('paidGate');
  if (!/永不平均/.test(b.sameSourceNote||'') || !/排名序数不进恒等/.test(b.sameSourceNote||'') || !/迁移不冒充宜居/.test(b.sameSourceNote||'') || !/不冒充真独立腿/.test(b.sameSourceNote||'') || !/单榜不入湖/.test(b.sameSourceNote||'')) errs.push('sameSourceNote');
  if (!b.realRun || b.realRun.verdict !== 'pending' || typeof b.realRun.present !== 'number') errs.push('realRun');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/商用可采集|可自由转售|三锁齐|已首抓|已登记|已锁定|许可全过|单榜入湖|双分取平均/.test(text.replace(/未首抓|未登记|不冒充|不入湖|永不平均/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 4, locks: REVIEW.locks.map(l => l.name), realRun: REVIEW.realRun, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
