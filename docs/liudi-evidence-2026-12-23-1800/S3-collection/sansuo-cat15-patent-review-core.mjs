// S3 第15类创新专利 WIPO 逐锁复核包 (2026-12-23)
// 接口卡五栏:
//  输入: cat15三锁做深(2026-12-21,21/0)+WIPO三腿现状复核(2026-12-22,官方双页直读)+17类总对账第15类+12类复核序(cat15第3位5分),只读本地真调用做深核心实算
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;双面许可分开与转售禁门写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},licenceGate,paidGate,sameSourceNote,realRun,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: GII出版物CC BY冒充数据集可转售/计数得分混装/排名进恒等/申请冒充授权质量/缺失冒充零/SEC美国段冒充全球/许可过冒充登记/转售不升James/自报首抓登记 整拒
//  验收数: verify全绿;cat=15;三锁逐锁五问齐;真盘present实算;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { evaluateCat15, REAL_SNAPSHOT, CATEGORY } from './sansuo-cat15-wipo-three-lock-deep-core.mjs';

// 真盘实算:锁一缺/锁二缺/锁三痕迹在册但referenceYear未定=present不齐,不抄数
const real = evaluateCat15(REAL_SNAPSHOT);
export const REVIEW = {
  cat: 15, name: '创新专利 WIPO',
  position: '17类总对账真缺口类(三锁全缺,sec为锁三痕迹非覆盖);12类旧基线复核序第3位(5分,残段一腿+无商用门+解锁他类);总分层先行、支柱层第二批;建成后与第9类教育人力资本滞后互验',
  licenceGate: '双面许可分开(2026-12-22官方双页直读):GII出版物面CC BY 4.0许可过(含商用,署名WIPO并标改动,衍生带免责,第三方内容自清权利);IP统计数据集面许可半过——使用即同意不重新发布或商用转售统计数据集,书面引"WIPO Statistics Database";出版物CC BY不覆盖数据集面,两面不得互冒充',
  paidGate: '转售禁停门外:IP统计数据集商用转售/再分发明令禁止,母舰数据源代理/API售卖面正落此禁;GII出版物面商用通不等于数据集可售;Patstat等上游源另有许可面未实查;涉转售/付费升James、许可口径升指挥官,未放行不抓不买不转售',
  sameSourceNote: '同源与冒充禁令:锁二专利计数与锁一GII同属WIPO且GII内含专利指标,只判恒等与分母不充全独立,真独立腿待点名;计数与得分分开两表,混装即分歧;排名是序数不进恒等;申请≠授权≠质量;缺失值仅PCT/Madrid/Hague可等同零,其余缺失不冒充零;equivalent/actual不混排;SEC美国段只判滞后窗方向,不冒充全球专利覆盖',
  locks: [
    { name: '锁一·法理原始',
      have: '双面许可实查在册:GII 2025版权页CC BY 4.0(含商用/署名/标改动/衍生免责/第三方自清);IP Statistics About页数据集转售禁+引源格式+数据源构成(各IP局+WIPO国际体系+Patstat)+强度分母取世行WDI+origin按第一申请人居住地+PCT末三月不展示;三层咬合判定已建测21/0(复算容差0.05/恒等相对容差0.001/版本差≤1示例待定版)',
      missing: 'GII原始表本体未首抓未登记(总分+支柱/分项+专利申请量全序);总分层/支柱层分批口径未裁;权重声明面未核(权重未声明复算不可判);第三方内容权利逐项未清;数据集面与出版物面登记粒度(分面登记)未定;版本钉(GII年版+IP统计更新期)与署名串未定版',
      officialSource: 'WIPO GII 2025版权页+IP Statistics About页(2026-12-22官方直读);原始表落点待登记时钉官方页',
      ruler: '指挥官(分面登记粒度+总分/支柱分批+首抓放行与唯一操作人+容差定版);数据集转售禁冲突涉钱升James',
      firstStep: '先裁分面登记:出版物面(CC BY通)与数据集面(转售禁)分开登记,放行后总分层先行一版钉年版+权重声明面+署名串,支柱层第二批;原始记录不进对外售卖面' },
    { name: '锁二·容器对照',
      have: '对照构成在册:专利申请量与GII分开两表互验(防口径混装);恒等判定已建测:居民+境外=总数、每百万人分母复算(分母世行WDI)、单位分表律(锁一score/锁二count混装即分歧)、排名不进恒等(2026-12-21做深)',
      missing: '专利计数分表本体未首抓未登记;与锁一同属WIPO半独立,真独立腿未点名(各国IP局原始面/Patstat面许可未实查);equivalent/actual口径分列未落格;专利族/技术别随Patstat新版重编的版本钉未建;分母WDI参考年对齐未跑真数',
      officialSource: 'WIPO IP Statistics专利计数面(与锁一同源半独立);真独立腿候选各国IP局/Patstat待点名实查不编造',
      ruler: '指挥官(真独立腿点名+equivalent/actual口径+版本钉);Patstat等上游涉付费升James',
      firstStep: '先点名一真独立腿并实查其许可(只查不抓),再以锁一总分层试点跑计数恒等+每百万分母复算,分歧逐名清单不融合不平均' },
    { name: '锁三·物理痕迹',
      have: '痕迹现役:sec申报行为计数在册,只作资本活跃痕迹判滞后窗方向同向/反向,覆盖与宣称范围不一致即不可判;判定已建测,反向只点名深挖不证明谁错(2026-12-21做深)',
      missing: '痕迹无对照物:真盘trace referenceYear未定,方向勾稽未在真数上跑;滞后窗长度未定版;美国段覆盖与全球宣称的范围声明未落格;与第9类教育人力资本滞后勾稽未建(待第9类主源裁定)',
      officialSource: 'sec申报行为计数(现役,只作锁三痕迹);第9类人力资本面待其主源裁定后接入',
      ruler: '指挥官(滞后窗定版+范围声明口径+反向深挖处置);无涉钱项,新增痕迹源涉付费升James',
      firstStep: '锁一总分层试点到手后,先只对专利方向与SEC痕迹方向出同向/反向勾稽清单并标美国段范围,反向逐名深挖,不冒充全球专利水平' },
  ],
  realRun: { present: real.present, verdict: real.verdict, lockLevel: real.lockLevel, biteState: real.bite.state, gaps: real.gaps, category: CATEGORY.name },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 15) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/双面许可分开/.test(b.licenceGate||'') || !/CC BY 4\.0/.test(b.licenceGate||'') || !/不重新发布或商用转售/.test(b.licenceGate||'')) errs.push('licenceGate');
  if (!/停门外/.test(b.paidGate||'') || !/升James/.test(b.paidGate||'')) errs.push('paidGate');
  if (!/不冒充全球/.test(b.sameSourceNote||'') || !/申请≠授权≠质量/.test(b.sameSourceNote||'') || !/排名是序数不进恒等/.test(b.sameSourceNote||'')) errs.push('sameSourceNote');
  if (!b.realRun || b.realRun.verdict !== 'pending' || typeof b.realRun.present !== 'number') errs.push('realRun');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/数据集可转售|三锁齐|已首抓|已登记|已锁定|许可全过/.test(text.replace(/未首抓|未登记|不冒充/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 15, locks: REVIEW.locks.map(l => l.name), realRun: REVIEW.realRun, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
