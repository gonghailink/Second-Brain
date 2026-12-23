// S3 第13类贸易 WTO/Comtrade 逐锁复核包 (2026-12-23)
// 接口卡五栏:
//  输入: cat13三锁做深(2026-12-21,20/0)+Comtrade许可付费实查(2026-12-22)+三腿现状复核(2026-12-22)+贸易截面规格草稿(2026-12-13)+17类总对账,只读本地真调用做深核心实算
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;许可半过与再分发付费门写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},licenceGate,paidGate,sameSourceNote,realRun,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 许可半过冒充全过/内部免费冒充可售卖/痕迹冒充贸易额/customs复活/镜像逐值相等/分歧平均/付费不升James/自报首抓登记 整拒
//  验收数: verify全绿;cat=13;三锁逐锁五问齐;真盘present实算;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { evaluateCat13, REAL_SNAPSHOT, CATEGORY } from './sansuo-cat13-trade-three-lock-deep-core.mjs';

// 真盘实算:锁一缺/锁二缺/锁三痕迹面在册但referenceYear未定=present不齐,不抄数
const real = evaluateCat13(REAL_SNAPSHOT);
export const REVIEW = {
  cat: 13, name: '贸易 WTO/Comtrade',
  position: '17类总对账真缺口类(非L1许可全过5类);锁一许可半过、锁二缺、锁三痕迹现役;截面不定不开工(量级护栏);建成后同时给第16类补锁三(贸易流×资金流勾稽)',
  licenceGate: '许可半过(2026-12-22官方四页直读):非开放许可,联合国版权internal use only;内部使用含研究/分析/建模/AI免费不需UNSD许可;对外再分发须UNSD许可,署名Source: UN Comtrade不替代分发安排;合规通道配额内API,禁UI爬取/多账号绕限',
  paidGate: '再分发付费门停门外:商用API/流式不适用小数据豁免,不论库大小须收费分发安排(可视化/分析1×Premium Pro/年叠加订阅,抽取/流式个案价);付费报告库内原始记录<100,000条豁免(保守口径);实质变换产出免分发费,改格式/改名/筛选不算变换;母舰数据源代理/API售卖面正落此门,涉钱升James、许可升指挥官,未放行不抓不买不转售',
  sameSourceNote: '同源与冒充禁令:WTO总量与Comtrade明细同属各国海关申报汇总,总量-明细咬合只判覆盖与口径不充全独立;镜像双边申报为真对照但FOB/CIF口径差+转口+时滞,不求逐值相等求带宽;mot_port吞吐+scfi运价只作锁三痕迹判方向,不冒充贸易额;customs已关闭源不复活冒充',
  locks: [
    { name: '锁一·法理原始',
      have: '许可半过在册:内部使用(含AI)免费明确、免费档限额官方复读(注册API 500次/天、1次/秒、单次100,000条,无批量无异步);截面规格草稿在册(分报告国×伙伴国×商品大类×流向矩阵,弃headline单点);三层咬合判定已建测20/0(覆盖门0.9/总量容差2%/镜像带1.00-1.15示例待定版)',
      missing: '原始表本体未首抓未登记;截面纪律未裁(首截面范围/HS大类粒度/年度全序+月度增量/量级护栏);对外售卖面许可未获(再分发付费门);官方口径冲突两项未裁(再分发前置订阅以哪页为准、100,000边界保守按<100,000);母舰档位归类未定(营利机构档Pro 2 $12,000/年待裁,不自定)',
      officialSource: 'UN Comtrade(uncomtrade.org/docs/policy-on-comtrade-data-use + comtrade.un.org/en/subscriptions + shop.un.org/databases,2026-12-22直读)',
      ruler: '指挥官(截面纪律+冲突口径+首抓试点放行与唯一操作人);档位/再分发个案价/付费涉钱升James',
      firstStep: '先裁截面纪律与冲突口径;放行后只走免费档内部使用试点一截面(建议中美欧日韩+东盟主要国×HS大类一年度),钉抓取日+覆盖份额+署名标签,原始记录不进对外数据面' },
    { name: '锁二·容器对照',
      have: '对照构成在册:WTO Data总量校验面(明细×总量咬合)+伙伴国镜像申报对照;判定口径已建测:覆盖份额<0.9只标不可判不判假分歧,镜像CIF/FOB比落带1.00-1.15才咬、口径未声明不可判、带外点名不平均(2026-12-21做深)',
      missing: 'WTO总量面缺:未实查许可/配额/登记,总量原始表未首抓;镜像对照未在真数上跑(转口处置口径未裁);覆盖门/容差/镜像带示例值未定版;与锁一同源申报汇总的独立性折扣未登记',
      officialSource: 'WTO Data(data.wto.org,许可配额待实查不编造);伙伴国镜像申报同Comtrade双边面',
      ruler: '指挥官(WTO面报批+覆盖门/容差/镜像带定版+转口处置口径);若涉付费升James',
      firstStep: '先实查WTO Data许可与配额文本(只查不抓),再以锁一试点截面跑总量-明细覆盖门与一对伙伴镜像带宽,分歧逐名清单不融合' },
    { name: '锁三·物理痕迹',
      have: '痕迹现役:mot_port港口吞吐+scfi运价在册,只判方向不判水平(吨位vs金额价格效应防误判,方向反才深挖);判定已建测,痕迹方向层纳入三层咬合',
      missing: '贸易额方向面待锁一真数(痕迹无对照物,真盘trace referenceYear未定);痕迹与贸易额勾稽未在真数上跑;customs已关闭不复活,无海关直报痕迹面;运价/吞吐覆盖与商品结构映射未建',
      officialSource: 'mot_port吞吐+scfi运价(现役运输代理,只作锁三);customs已关闭不复活冒充',
      ruler: '指挥官(痕迹勾稽口径+方向反深挖处置);无涉钱项,新增痕迹源涉付费升James',
      firstStep: '锁一试点截面到手后,先只对贸易额方向与吞吐/运价方向出同向/反向勾稽清单,反向逐名深挖不平均,不冒充贸易额水平' },
  ],
  realRun: { present: real.present, verdict: real.verdict, lockLevel: real.lockLevel, biteState: real.bite.state, gaps: real.gaps, category: CATEGORY.name },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 13) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/许可半过/.test(b.licenceGate||'') || !/internal use only/.test(b.licenceGate||'')) errs.push('licenceGate');
  if (!/停门外/.test(b.paidGate||'') || !/升James/.test(b.paidGate||'') || !/不适用小数据豁免/.test(b.paidGate||'')) errs.push('paidGate');
  if (!/不冒充贸易额/.test(b.sameSourceNote||'') || !/不复活/.test(b.sameSourceNote||'')) errs.push('sameSourceNote');
  if (!b.realRun || b.realRun.verdict !== 'pending' || typeof b.realRun.present !== 'number') errs.push('realRun');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/许可全过|可直接售卖|三锁齐|已首抓|已登记|已锁定/.test(text.replace(/未首抓|未登记|不冒充|非L1许可全过/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 13, locks: REVIEW.locks.map(l => l.name), realRun: REVIEW.realRun, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
