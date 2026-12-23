// S3 第2类主权评级三家 逐锁复核包 (2026-12-23)
// 接口卡五栏:
//  输入: cat2三锁做深(2026-12-21,24/0)+三腿现状复核(2026-12-22,穆迪/惠誉官方条款直读+标普页脚版权条交叉)+12类复核序,只读本地真调用做深核心实算
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;三家许可停门外与档位永不平均写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},licenceGate,paidGate,sameSourceNote,realRun,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 公开可看冒充可采集再分发/档位平均/展望折档/利差冒充档位/标普未直读冒充已直读/停门外冒充已登记/付费不升James/自报首抓登记 整拒
//  验收数: verify全绿;cat=2;三锁逐锁五问齐;真盘present实算;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { evaluateCat2, REAL_SNAPSHOT, CATEGORY } from './sansuo-cat2-sovereign-rating-three-lock-deep-core.mjs';

// 真盘实算:三腿全缺=present0/no-lock,不抄数
const real = evaluateCat2(REAL_SNAPSHOT);
export const REVIEW = {
  cat: 2, name: '主权评级 三家',
  position: '17类总对账真缺口类(三锁全缺,无残段腿);12类旧基线复核序第10位(1分,商用门);三家档位差即信号,建成后与第17类治理/第16类跨境金融勾稽',
  licenceGate: '锁一许可停门外(2026-12-22官方直读):穆迪Copyright Notice明示全部信息受版权保护,无事先书面同意不得复制/再包装/再传输/再分发/转售或存储后续使用,且明文不得用于开发/改进/训练软件或数据库(含AI/ML/NLP);惠誉Terms of Use v3.4明示Fitch Information无事先书面同意不得复制/再分发/转售/存储,仅有限摘录支持性附带使用例外(非常规化/非竞品);标普官方站未直读取得如实分记,多份评级报告页脚版权条一致——含评级在内Content无事先书面许可不得复制/分发或存入数据库检索系统,公开评级免费可看、完整信息订阅面;公开可看不等于可采集再分发,无官方API/批量下载许可证据,商用授权/订阅涉钱升James',
  paidGate: '付费/商用门停门外:三家商用授权/订阅未申请未询价,三路待裁(买商用授权/订阅升James、只作公开页人工信号明示半锁、放弃锁一);未裁前不抓不存库不进代理售卖面;涉商用授权与费用升James、许可口径升指挥官',
  sameSourceNote: '同源与冒充禁令:三家档位并列永不平均,档位差即信号,差>=3档点名、投资级边界10/11跨界单独点名(示例口径待定版);展望方向维与档位水平维分开,展望不折进档位;利差只判方向容反应窗,利差不冒充档位,头条痕迹不收;三家同吃主权基本面与公开信息,互为对照是半独立不冒充真独立腿;缺一家不可判,分歧点名不凑平;评级单榜不入湖',
  locks: [
    { name: '锁一·法理原始',
      have: '许可实查在册:穆迪Copyright Notice官方直读+惠誉Terms of Use v3.4官方直读(2026-12-22,均停门外);标普报告页脚版权条多副本交叉(官方站未直读如实分记);档位判定已建测24/0(档位差/跨IG界/平均档位拒/展望折档拒,档位差线3档与IG界10/11为示例待定版)',
      missing: '三家原版评级表+行动历史本体未首抓未登记;商用授权/订阅未申请未询价;标普官方条款未补证直读;有限摘录口径未裁;sourceId/versionPin(评级行动日期与展望单列格式)/署名串未定版;覆盖国家清单与币种面(本币/外币)未落格',
      officialSource: '穆迪官方Copyright Notice页+惠誉官方Terms of Use v3.4页(2026-12-22直读);标普官方条款待派工直读补证不编造',
      ruler: '指挥官(登记/首抓放行+摘录口径+versionPin/署名串定版);商用授权/订阅与费用升James',
      firstStep: '先裁三路取舍(买授权升James/人工信号半锁明示/放弃锁一)并派工补证标普官方条款,裁后落sourceId与行动历史格式,放行后首抓一版跑档位差与跨界判定' },
    { name: '锁二·容器对照',
      have: '对照判定已建测:三家并列落格+映射复算不一致点名+缺一家不可判(承做深24/0);映射版本钉死与分歧即信号口径在册',
      missing: '三家对照映射表本体未建未登记;档位映射版本未钉死定版;档位差线3档/IG界10-11/版本差<=1示例口径未定版;三家半独立重叠(同吃基本面)折扣未登记;参考日对齐(行动日期错位)口径未落格;与cat17治理勾稽同批序未裁',
      officialSource: '三家各自官方评级定义/档位说明页(映射依据,待逐家直读登记不编造)',
      ruler: '指挥官(映射表定版+档位差/IG界口径+同批序);映射涉三家许可面升James',
      firstStep: '先逐家直读档位定义页建映射表草案并钉版本(只查不抓),裁口径后落格一版跑档位差判定,分歧逐名不平均' },
    { name: '锁三·物理痕迹',
      have: '痕迹判定已建测:利差方向容反应窗/方向反点名/利差冒充档位判分歧/头条不可判(承做深24/0)',
      missing: '主权债收益率/利差定价痕迹现役无源未点名未登记;反应窗长度未定版;referenceYear与币种/期限口径未落格;痕迹面许可未核;勾稽未在真数上跑',
      officialSource: '主权债定价官方源待点名实查不编造(头条不收)',
      ruler: '指挥官(利差选源点名+反应窗定版);痕迹源涉付费升James',
      firstStep: '先点名一利差面实查许可与期限口径(只查不抓)并定版反应窗,登记后只出评级行动方向vs利差方向勾稽清单并标反应窗,不冒充档位' },
  ],
  realRun: { present: real.present, verdict: real.verdict, lockLevel: real.lockLevel, biteState: real.bite.state, gaps: real.gaps, category: CATEGORY.name },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 2) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/停门外/.test(b.licenceGate||'') || !/事先书面/.test(b.licenceGate||'') || !/未直读/.test(b.licenceGate||'') || !/升James/.test(b.licenceGate||'')) errs.push('licenceGate');
  if (!/停门外/.test(b.paidGate||'') || !/升James/.test(b.paidGate||'')) errs.push('paidGate');
  if (!/永不平均/.test(b.sameSourceNote||'') || !/展望不折进档位/.test(b.sameSourceNote||'') || !/利差不冒充档位/.test(b.sameSourceNote||'') || !/不冒充真独立腿/.test(b.sameSourceNote||'') || !/单榜不入湖/.test(b.sameSourceNote||'')) errs.push('sameSourceNote');
  if (!b.realRun || b.realRun.verdict !== 'pending' || typeof b.realRun.present !== 'number') errs.push('realRun');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/商用可采集|可自由转售|三锁齐|已首抓|已登记|已锁定|许可全过|单榜入湖|档位取平均/.test(text.replace(/未首抓|未登记|不冒充|不入湖|永不平均/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 2, locks: REVIEW.locks.map(l => l.name), realRun: REVIEW.realRun, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
