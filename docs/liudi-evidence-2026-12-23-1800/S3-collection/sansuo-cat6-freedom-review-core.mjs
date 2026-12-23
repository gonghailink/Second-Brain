// S3 第6类自由度 Freedom House 逐锁复核包 (2026-12-23)
// 接口卡五栏:
//  输入: cat6三锁做深(2026-12-21,23/0)+Freedom House三腿现状复核(2026-12-22,官方数据申请页/FAQ直读)+12类复核序,只读本地真调用做深核心实算
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;FIW商用许可停门外与美方视角标签写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},licenceGate,paidGate,sameSourceNote,realRun,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 非商用免费冒充商用可采集/公开报告可看冒充数据可再分发/去美方视角标签/WGI不等量换算取平均/重叠未查冒充真独立/中国段冒充全球/停门外冒充已登记/付费不升James/自报首抓登记 整拒
//  验收数: verify全绿;cat=6;三锁逐锁五问齐;真盘present实算;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { evaluateCat6, REAL_SNAPSHOT, CATEGORY } from './sansuo-cat6-freedomhouse-three-lock-deep-core.mjs';

// 真盘实算:三腿全缺(锁三仅中国段残段不充present)=present0/no-lock,不抄数
const real = evaluateCat6(REAL_SNAPSHOT);
export const REVIEW = {
  cat: 6, name: '自由度 Freedom House',
  position: '17类总对账真缺口类(三锁全缺,锁三仅gov_policy/ndrc中国段样本残段);12类旧基线复核序中段(残段腿1+商用门);与第17类治理WGI同批对照,建成后两类互为容器对照面',
  licenceGate: '锁一许可停门外(2026-12-22官方直读):Freedom House数据申请页明示数据对个人/学术/政府/非营利等有限用途免费,商用或商业实体使用须事先正式许可与书面协议,数据仅供申请所述用途,未经书面许可不得转售再分发,下载申请制须申报用途与再发布形式;母舰代理/API售卖属商用面,许可未获前不采集不进对外售卖面,商用授权涉钱升James;锁二WGI世行可复现包面登记CC BY 4.0,官方数据文件面措辞待直读,许可半过待补齐,两面不得互冒充',
  paidGate: '付费/商用门停门外:FIW商用正式许可与书面协议未申请未询价,三路待裁(申请商用许可/只作非商用公开信号明示半锁/放弃锁一);未裁前不抓不转售不进代理售卖面;涉商用授权与费用升James、许可口径升指挥官',
  sameSourceNote: '同源与冒充禁令:全程带美方视角标签,去标签转载分永不收;版次年≠覆盖年双标(FIW2026覆盖2025年),不拿旧界套新分,档位只按声明界判;总分复算政治权利(≤40)+公民自由(≤60)=总分100,25指标每项0-4分,最差-4强制人口变更扣分须声明;WGI六维与FIW方法论不同不等量换算不取平均,映射带声明才咬,分歧即研判素材点名不判谁错;WGI多源聚合与FIW专家评分重叠未实查,半独立不冒充真独立腿;制度事件痕迹只判声明滞后窗方向,中国段样本不冒充全球,反向点名深挖不证明谁错;自由度单榜不入湖',
  locks: [
    { name: '锁一·法理原始',
      have: '许可实查在册:数据申请页官方直读(2026-12-22,商用须事先正式许可与书面协议/不得转售再分发/申请制申报用途);FAQ直读(FIW2026覆盖2025年/195国13地区/25指标100分/历史深度分层);总分复算判定已建测23/0(PR≤40+CL≤60复算/档位声明界/美方视角标签律,容差0.01分示例待定版)',
      missing: 'FIW原版表本体未首抓未登记(总分+政治权利/公民自由分项全序);商用正式许可未申请未询价;sourceId/申请材料/再发布形式申报未落格;versionPin未定版(版次年与覆盖年双标格式);署名串与美方视角标签随行格式未定版;2025/2026版多国报告缩略的覆盖声明未落格',
      officialSource: 'freedomhouse.org/data-request(2026-12-22官方直读);freedomhouse.org/reports/freedom-world/faq-freedom-world(同日直读)',
      ruler: '指挥官(登记/首抓放行+标签双标与versionPin/署名串定版);商用许可申请与费用升James',
      firstStep: '先裁三路取舍(申请商用许可升James/非商用信号半锁明示/放弃锁一),裁后落sourceId+双标+标签随行格式,放行后首抓一版跑总分复算与档位声明界判定' },
    { name: '锁二·容器对照',
      have: '候选在册:第17类WGI六维对照落格构成(与cat17同批);世行可复现包面登记CC BY 4.0;WGI映射带判定已建测(声明带才咬/带外分歧点名/跨方法平均整拒,版本差≤1周期示例待定版)',
      missing: 'WGI六维本体未首抓未登记;世行官方数据文件面许可措辞未直读,许可半过未补齐;WGI多源聚合与FIW专家评分重叠未实查,半独立未升真独立;映射带数值未定版;参考年/覆盖对齐口径未落格;与cat17同批施工序未裁',
      officialSource: 'World Bank WGI官方页(可复现包CC BY 4.0在册);官方数据文件面条款待派工直读不编造',
      ruler: '指挥官(WGI许可直读派工+重叠实查+映射带定版+与cat17同批序);条款涉再分发限制升James',
      firstStep: '先派工直读世行官方数据文件面许可并实查重叠源清单(只查不抓),再裁映射带与同批序,放行后落格一版跑带宽判定,分歧逐名不平均' },
    { name: '锁三·物理痕迹',
      have: '痕迹残段在册:gov_policy/ndrc政策事件流现役(中国段样本非全球覆盖);滞后窗方向判定已建测(覆盖与宣称范围一致才判/同向反向逐名,反向深挖不判谁错)',
      missing: '全球段制度事件痕迹面未点名未登记;中国段样本referenceYear未补;滞后窗长度未定版;痕迹面许可未核;勾稽未在真数上跑;覆盖范围声明未落格(不冒充全球)',
      officialSource: 'gov_policy/ndrc现役面(中国段);全球段官方源待点名实查不编造',
      ruler: '指挥官(全球落点点名+滞后窗定版);痕迹源涉付费升James',
      firstStep: '先点名全球段一事件面实查许可(只查不抓)并定版滞后窗,登记后只出分数方向vs事件方向勾稽清单并标滞后年,中国段单独标注不冒充全球' },
  ],
  realRun: { present: real.present, verdict: real.verdict, lockLevel: real.lockLevel, biteState: real.bite.state, gaps: real.gaps, category: CATEGORY.name },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 6) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/停门外/.test(b.licenceGate||'') || !/事先正式许可/.test(b.licenceGate||'') || !/许可半过/.test(b.licenceGate||'') || !/升James/.test(b.licenceGate||'')) errs.push('licenceGate');
  if (!/停门外/.test(b.paidGate||'') || !/升James/.test(b.paidGate||'')) errs.push('paidGate');
  if (!/美方视角标签/.test(b.sameSourceNote||'') || !/不等量换算不取平均/.test(b.sameSourceNote||'') || !/不冒充真独立腿/.test(b.sameSourceNote||'') || !/中国段样本不冒充全球/.test(b.sameSourceNote||'') || !/自由度单榜不入湖/.test(b.sameSourceNote||'')) errs.push('sameSourceNote');
  if (!b.realRun || b.realRun.verdict !== 'pending' || typeof b.realRun.present !== 'number') errs.push('realRun');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/商用可采集|可自由转售|三锁齐|已首抓|已登记|已锁定|许可全过|单榜入湖/.test(text.replace(/未首抓|未登记|不冒充|不入湖/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 6, locks: REVIEW.locks.map(l => l.name), realRun: REVIEW.realRun, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
