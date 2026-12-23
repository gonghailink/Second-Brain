// S3 第5类幸福 WHR 逐锁复核包 (2026-12-23)
// 接口卡五栏:
//  输入: cat5三锁做深(2026-12-21,20/0)+WHR许可付费实查(2026-12-22,官方data-sharing页直读)+三腿拼口核验(2026-12-22,20/0,aligned1/5)+登记准备核查(2026-12-22,已备7/13)+12类复核序(cat5第5位3分),只读本地真调用做深核心实算
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;双层许可分开与微数据付费门写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},licenceGate,paidGate,sameSourceNote,realRun,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: CC BY免费层冒充微数据可用/六因子和冒充总分/因子贡献冒充原指标/排名进恒等/解释因子单读/幸福单榜入湖/城市样本冒充国家/存量冒充流量/许可过冒充登记/微数据不升James/自报首抓登记 整拒
//  验收数: verify全绿;cat=5;三锁逐锁五问齐;真盘present实算;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { evaluateCat5, REAL_SNAPSHOT, CATEGORY } from './sansuo-cat5-whr-three-lock-deep-core.mjs';

// 真盘实算:三腿全缺=present0/no-lock,不抄数
const real = evaluateCat5(REAL_SNAPSHOT);
export const REVIEW = {
  cat: 5, name: '幸福 WHR',
  position: '17类总对账真缺口类(三锁全缺);12类旧基线复核序第5位(3分,无商用门+解锁他类,无残段腿);登记准备已备7/13为六类次类;Figure 2.1免费层先行、Gallup微数据层停门外;建成后锁二与第7/8/17类互验、锁三与第3类迁移勾稽',
  licenceGate: '双层许可分开(2026-12-22官方data-sharing页直读):Figure 2.1免费层CC BY 4.0许可过(2012年起三年期生活评价均值+95%置信区间+六解释因素贡献,可使用分享改编含商用,须适当署名,引用格式在册);Gallup World Poll微数据/附加数据层不在免费层内,免费层CC BY不覆盖微数据面,两层不得互冒充',
  paidGate: '微数据付费门停门外:Gallup Analytics/World Poll微数据为付费订阅无公开价格须联系询价,记者/研究者申请路另行;Global Datasets for Public Use逐集许可逐件核不外推;涉微数据订阅/询价升James、许可口径升指挥官,未放行不询价不订阅不抓',
  sameSourceNote: '同源与冒充禁令:六因子和≠总分(总分=六因子贡献+dystopia基准与残差,残差未声明不可判);因子贡献是回归分解≠原指标,锁二只判方向不判等量;排名是序数不进恒等;解释因子不单读、幸福单榜不入湖;锁三城市样本不冒充国家覆盖,迁移存量不冒充流量,滞后窗只判方向不证明因果;三年期均值不冒充单年值',
  locks: [
    { name: '锁一·法理原始',
      have: '许可实查在册:Figure 2.1 CC BY 4.0免费层(2026-12-22官方直读,含商用/署名义务/引用格式);登记准备已备7/13(publisher/indicator/category17=5/leg1Official/licence/endpoint/evidencePack),sourceId候选whr-figure-2-1提案在册;三层咬合判定已建测20/0(复算容差0.01/版本差≤1示例待定版);拼口许可缝aligned(五缝唯一对版缝)',
      missing: 'Figure 2.1原始表本体未首抓未登记(分国得分+六因子+残差项全序);sourceId候选未落骨架;文件直链未逐名(endpoint只到data-sharing页面源);versionPin字段缺失钉法未裁(年版+三年期窗口);署名串未拼齐定版(WHR引用+Gallup来源标注);残差口径未定版',
      officialSource: 'WHR data-sharing页(2026-12-22官方直读);Figure 2.1文件直链待登记时逐名钉官方页',
      ruler: '指挥官(首抓放行与唯一操作人+候选名落骨架+versionPin/署名串定版+残差口径);微数据层涉钱升James',
      firstStep: '先裁Figure 2.1免费层先行登记锁一:落sourceId+逐名文件直链+钉年版与三年期窗口+署名串,放行后首抓一版跑总分复算(六因子+残差),微数据面不进本锁' },
    { name: '锁二·容器对照',
      have: '对照构成在册:六因子与第7/8/17类(人均GDP/医疗/治理)分项方向对照判定已建测(只判方向,反向点名深挖不判谁错,对照年错位不可判);登记准备leg2人均GDP一因子A候选在册;拼口leg1-leg2五缝契约(同参考年/同覆盖/单位契约/版本差≤1/源独立)已建测20/0',
      missing: '锁二对照源本体未点名未登记:仅人均GDP一因子有候选,医疗/治理两因子对照源未点名;因子方向对照未在真数上跑;三年期均值与单年原指标的参考年对齐口径未定版;源独立判据未定版(因子源与WHR同源面须剔)',
      officialSource: '第7类人均GDP面(A候选在册);第8类医疗/第17类治理面待点名实查不编造',
      ruler: '指挥官(医疗/治理对照源点名+参考年对齐口径+源独立判据定版);对照源涉付费升James',
      firstStep: '先以人均GDP一因子试点:锁一试点到手后跑GDP因子方向vs人均GDP方向勾稽清单,医疗/治理逐名点名实查许可(只查不抓)再扩' },
    { name: '锁三·物理痕迹',
      have: '痕迹候选在册:UN DESA迁移存量2024 A候选已核(登记准备核查);迁移痕迹判定已建测(声明滞后窗内只判方向,覆盖与宣称范围不一致不可判,城市样本冒充国家点名);拼口leg1-leg3/leg2-leg3契约(覆盖同宣称范围/滞后声明/痕迹年=参考年+滞后)已建测',
      missing: '迁移痕迹本体未登记未首抓;存量非流量口径未裁(存量变化方向与净流入方向不等同);滞后窗长度未定版;幸福分变化与迁移方向勾稽未在真数上跑;与第3类Henley迁移面勾稽未建',
      officialSource: 'UN DESA迁移存量2024(A候选已核);第3类迁移面待其复核后接入',
      ruler: '指挥官(存量/流量口径+滞后窗定版+痕迹登记试点);无涉钱项,新增痕迹源涉付费升James',
      firstStep: '先裁存量口径与滞后窗,锁一试点到手后只出幸福分变化方向vs迁移存量变化方向勾稽清单并标存量范围,反向逐名深挖,不冒充净流入证明' },
  ],
  realRun: { present: real.present, verdict: real.verdict, lockLevel: real.lockLevel, biteState: real.bite.state, gaps: real.gaps, category: CATEGORY.name },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 5) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/双层许可分开/.test(b.licenceGate||'') || !/CC BY 4\.0/.test(b.licenceGate||'') || !/不覆盖微数据面/.test(b.licenceGate||'')) errs.push('licenceGate');
  if (!/停门外/.test(b.paidGate||'') || !/升James/.test(b.paidGate||'')) errs.push('paidGate');
  if (!/六因子和≠总分/.test(b.sameSourceNote||'') || !/因子贡献是回归分解≠原指标/.test(b.sameSourceNote||'') || !/排名是序数不进恒等/.test(b.sameSourceNote||'') || !/幸福单榜不入湖/.test(b.sameSourceNote||'')) errs.push('sameSourceNote');
  if (!b.realRun || b.realRun.verdict !== 'pending' || typeof b.realRun.present !== 'number') errs.push('realRun');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/微数据可用|三锁齐|已首抓|已登记|已锁定|许可全过|单榜入湖/.test(text.replace(/未首抓|未登记|不冒充|不入湖/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 5, locks: REVIEW.locks.map(l => l.name), realRun: REVIEW.realRun, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
