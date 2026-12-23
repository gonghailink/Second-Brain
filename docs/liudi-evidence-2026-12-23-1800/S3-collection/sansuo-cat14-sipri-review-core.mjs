// S3 第14类军费 SIPRI 逐锁复核包 (2026-12-23)
// 接口卡五栏:
//  输入: cat14三锁做深(2026-12-21,24/0)+SIPRI三腿现状复核(2026-12-22,官方两页直读)+批五条款(2026-12-20)+12类复核序,只读本地真调用做深核心实算
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;公开面过商用停门外与分母异源/TIV不冒充金额写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},licenceGate,paidGate,sameSourceNote,realRun,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 免费下载冒充商用权/fair use单条件冒充双条件/占比同源复算冒充咬合/TIV冒充金额/现价不变价混比/停门外冒充已登记/付费不升James/自报首抓登记 整拒
//  验收数: verify全绿;cat=14;三锁逐锁五问齐;真盘present实算;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { evaluateCat14, REAL_SNAPSHOT, CATEGORY } from './sansuo-cat14-sipri-three-lock-deep-core.mjs';

// 真盘实算:三腿全缺=present0/no-lock,不抄数
const real = evaluateCat14(REAL_SNAPSHOT);
export const REVIEW = {
  cat: 14, name: '军费 SIPRI',
  position: '17类总对账真缺口类(三锁全缺,无残段腿);12类旧基线复核序末位(1分,商用门);锁二分母与第7类WEO互锁(WEO建成解锁本类占比异源互验),建成后供系统压强阈值对表',
  licenceGate: '锁一公开面过、商用停门外(2026-12-22官方两页直读,与12-20批五一致):milex页1949-2025一致时间序列/年更可修订任意年/Excel下载/DOI 10.55163/CQGC9685/2026-04-27修订版替代旧版/常量美元基年2024,页首明示商用须授权许可;Terms页fair use须双条件同满(非商用目的+复现<10%数据集),商用须授权通常付合理版税,未授权商用构成违约侵权;商用含财务收益/商业优势/推广,含广告收入网站/内部商业工具/评级研究统计内容;个案评估走SIPRI标准许可框架联系Publications部门;免费下载不等于商用权,收费高级功能/整表入湖再分发超fair use,涉钱升James',
  paidGate: '付费/商用门停门外:SIPRI商用许可未申请未询价,版税个案评估无公开价;三路待裁(申请商用许可升James、只作非商用<10%引用明示半锁、放弃锁一改半锁明示);未裁前不抓整表不入对外售卖面;涉商用许可与版税升James、许可口径升指挥官',
  sameSourceNote: '同源与冒充禁令:占比原分母与复算分母同源同版即循环自证,只标不可判不称咬合,分母源须异名/异版本且币种换算口径声明一致;现价美元与不变价美元分开判,不变价看真实量方向,现价只作名义面,基年未声明不可判,混口径比水平整单点名;军贸交付量/TIV不是钱,痕迹只判方向容滞后窗,交付量冒充军费金额判分歧;三层任一不可判不称咬合,任一分歧降半锁,分歧不平均不凑平;军费单榜不入湖',
  locks: [
    { name: '锁一·法理原始',
      have: '许可实查在册:官方milex页与Terms页2026-12-22直读(公开面过/商用停门外),批五2026-12-20署名串已定版在册(Information from the Stockholm International Peace Research Institute (SIPRI) Military Expenditure Database, https://doi.org/10.55163/CQGC9685);三层咬合判定已建测24/0(分母异源复算容差0.05个百分点/版本差<=1周期示例待定版)',
      missing: 'SIPRI原始表本体未首抓未登记;商用许可未申请未询价;sourceId/versionPin(修订版日期+常量美元基年2024双标)未落格;现价/不变价双口径截面与占GDP比原分母源声明未落格;非商用<10%引用面先行口径未裁',
      officialSource: 'SIPRI官方milex页(sipri.org/databases/milex,DOI 10.55163/CQGC9685)+Terms页(sipri.org/about/terms-and-conditions),均2026-12-22直读',
      ruler: '指挥官(登记/首抓放行+versionPin双标+截面口径定版);商用许可申请与版税升James',
      firstStep: '先裁三路取舍(申请商用许可升James/非商用<10%引用半锁明示/放弃锁一)与引用面先行口径,裁后落sourceId与版次双标,放行后首抓一版跑占比复算与价格口径分离判定' },
    { name: '锁二·容器对照',
      have: '对照判定已建测:WEO GDP分母异源复算占GDP比(同源复算判不可判/汇率口径未声明不可判/容差0.05个百分点示例待定版,承做深24/0);12类复核序在册WEO建成解锁本类分母异源互验',
      missing: 'WEO分母本体未登记未对照(cat7锁一本身未登记);占比原分母源与复算分母源异名核查未落格;汇率换算口径(fxBasis)声明面未核;容差与版本差口径未定版;勾稽未在真数上跑',
      officialSource: 'IMF WEO官方GDP分母(第7类锁一本体,待其登记后异源对照,不编造)',
      ruler: '指挥官(分母对照时点+容差/版本差定版+汇率口径);对照涉WEO商用面升James',
      firstStep: '待cat7 WEO登记后先核占比原分母源与WEO分母异名及汇率口径声明(只查不抓),裁容差后落格一版占比异源复算,同源即标不可判不称咬合' },
    { name: '锁三·物理痕迹',
      have: '痕迹判定已建测:军贸/装备交付只判方向容滞后窗/TIV冒充金额判分歧/滞后未声明不可判(承做深24/0)',
      missing: '军贸/装备交付事件面落点未定未登记;滞后窗长度未定版;referenceYear与交付口径(TIV/件数)未落格;痕迹面许可未核;勾稽未在真数上跑',
      officialSource: '军贸交付事件官方源待点名实查不编造(TIV不冒充金额)',
      ruler: '指挥官(交付事件面落点点名+滞后窗定版);痕迹源涉付费/商用许可升James',
      firstStep: '先点名一交付事件面实查许可与口径(只查不抓)并定版滞后窗,登记后只出不变价真实量方向vs交付方向勾稽清单并标滞后窗,不冒充军费金额证明' },
  ],
  realRun: { present: real.present, verdict: real.verdict, lockLevel: real.lockLevel, biteState: real.bite.state, gaps: real.gaps, category: CATEGORY.name },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 14) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/停门外/.test(b.licenceGate||'') || !/双条件同满/.test(b.licenceGate||'') || !/商用须授权/.test(b.licenceGate||'') || !/升James/.test(b.licenceGate||'')) errs.push('licenceGate');
  if (!/停门外/.test(b.paidGate||'') || !/升James/.test(b.paidGate||'')) errs.push('paidGate');
  if (!/循环自证/.test(b.sameSourceNote||'') || !/TIV不是钱/.test(b.sameSourceNote||'') || !/分歧不平均/.test(b.sameSourceNote||'') || !/单榜不入湖/.test(b.sameSourceNote||'')) errs.push('sameSourceNote');
  if (!b.realRun || b.realRun.verdict !== 'pending' || typeof b.realRun.present !== 'number') errs.push('realRun');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/商用可采集|可自由转售|三锁齐|已首抓|已登记|已锁定|许可全过|单榜入湖|同源复算已咬合/.test(text.replace(/未首抓|未登记|不冒充|不入湖|不称咬合/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 14, locks: REVIEW.locks.map(l => l.name), realRun: REVIEW.realRun, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
