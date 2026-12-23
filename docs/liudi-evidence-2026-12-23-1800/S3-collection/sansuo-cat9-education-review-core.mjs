// S3 第9类教育 UIS/PISA 逐锁复核包 (2026-12-23)
// 接口卡五栏:
//  输入: cat9三锁做深(2026-12-21,24/0)+UIS/PISA三腿现状复核(2026-12-22,UIS条款官方直读+PISA官方库页检索登记)+12类复核序(cat9第8位3分),只读本地真调用做深核心实算
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;ShareAlike约束与PISA许可半过写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},licenceGate,paidGate,sameSourceNote,realRun,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: CC BY-SA冒充CC BY/ShareAlike不标冒充可自由转售/毛率超100%判错/三科未声明权重平均/未声明对齐窗判错位/EdStats冒充独立腿/许可过冒充登记/PISA半过冒充许可过/自报首抓登记 整拒
//  验收数: verify全绿;cat=9;三锁逐锁五问齐;真盘present实算;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { evaluateCat9, REAL_SNAPSHOT, CATEGORY } from './sansuo-cat9-education-three-lock-deep-core.mjs';

// 真盘实算:三腿全缺=present0/no-lock,不抄数
const real = evaluateCat9(REAL_SNAPSHOT);
export const REVIEW = {
  cat: 9, name: '教育 UIS/PISA',
  position: '17类总对账真缺口类(三锁全缺);12类旧基线复核序第8位(3分,无商用门+解锁他类,无残段腿);数量面UIS+质量面PISA双锁才判教育势能;建成后锁三与第15类专利人力资本滞后互验',
  licenceGate: '双面许可分开(2026-12-22复核):锁一UIS条款官方直读许可过带ShareAlike约束——CC BY-SA 4.0,分享复制无收费无须另行许可,署名须带完整URL+提取日期,数据库常修订,不得暗示背书,logo须另行许可;改编再分发须同许可,与数据代理转售(平台分成)模型相容性未裁,涉商业模式升James,不冒充可自由转售;锁二PISA仅OECD官方库页检索登记(2022轮81经济体/SAS-SPSS公共使用文件/三年一轮),OECD数据条款面未官方直读,许可半过待直读,两面不得互冒充',
  paidGate: '付费/转售门停门外:UIS免费但ShareAlike同许可义务与代理转售相容性未裁,未裁前不进对外售卖面;PISA公共使用文件免费面与OECD条款未直读面分开,条款未核清前不承诺再分发;涉转售相容性与商业模式升James、许可口径升指挥官,未放行不抓不转售',
  sameSourceNote: '同源与冒充禁令:EdStats与UIS同源不冒充独立腿(不重复收待裁);毛入学率超100%(超龄/复读)只点名不判错,净入学率超100%判分母口径破;率须分子/分母复算,分母缺失不可判不垫数;PISA数学/阅读/科学分开三表,未声明权重平均即混装,等级占比只判和=100%恒等,均分无量尺锚点不假装复算;UIS年频×PISA三年轮须声明对齐窗,未声明不可判;专利痕迹只在声明滞后窗内判方向,不冒充即时因果;PISA覆盖非全球不冒充全球,教育单榜不入湖',
  locks: [
    { name: '锁一·法理原始',
      have: '许可实查在册:UIS条款页官方直读(2026-12-22,CC BY-SA 4.0/署名带完整URL+提取日期/常修订/不暗示背书/logo另行许可);数量恒等判定已建测24/0(毛率超100点名不判/净率超100判口径破/率分子分母复算,容差0.5pp示例待定版)',
      missing: 'UIS原始表本体未首抓未登记(入学/完成/识字率全序+分子分母);ShareAlike×代理转售相容性未裁;sourceId/文件直链/指标清单未逐名钉;versionPin未定版(数据库常修订,提取日期即版本面);署名串未拼齐定版(完整URL+提取日期格式)',
      officialSource: 'UIS databrowser条款页(2026-12-22官方直读);原始表直链待登记时逐名钉官方页',
      ruler: '指挥官(登记/首抓放行+指标清单与versionPin/署名串定版);ShareAlike转售相容性涉商业模式升James',
      firstStep: '先裁ShareAlike相容性与锁一登记:落sourceId+逐名指标与直链+钉提取日期版本面+署名串,放行后首抓一版跑毛/净率分子分母复算,转售面裁前不进' },
    { name: '锁二·容器对照',
      have: '候选在册:PISA OECD官方库页检索登记(2022轮81经济体/三年一轮/SAS-SPSS公共使用文件/含低响应率系统);质量分布判定已建测(三科分表不平均/等级占比和=100%恒等/对齐窗声明,占比容差0.5pp示例待定版);EdStats不重复收待裁已标注',
      missing: 'OECD数据条款面未官方直读,许可半过未补齐;PISA分领域得分+等级分布本体未首抓未登记;主源取舍未裁(UIS/PISA/EdStats);对齐窗长度未定版(UIS年频×PISA三年轮);低响应率系统处置口径未定版;覆盖非全球的范围声明未落格',
      officialSource: 'OECD PISA官方库页(2026-12-22检索登记);OECD数据条款页待派工官方直读不编造',
      ruler: '指挥官(主源取舍+OECD条款直读派工+对齐窗/低响应率口径定版);条款涉再分发限制升James',
      firstStep: '先派工官方直读OECD数据条款补齐许可面(只查不抓),再裁主源与对齐窗,放行后首抓一轮三科分表跑占比恒等' },
    { name: '锁三·物理痕迹',
      have: '痕迹构成在册:第15类专利人力资本滞后勾稽判定已建测(声明滞后窗示例5-15年内只判方向,窗外/未声明不可判,反向点名不平均);cat15复核包已交付(总分层先行提案)',
      missing: '专利痕迹本体未登记未首抓,待第15类建成;滞后窗长度未定版;教育参考年与专利痕迹年对齐口径未落格;勾稽未在真数上跑;专利面覆盖范围声明未落格(不冒充全球教育产出)',
      officialSource: '第15类专利面(WIPO,cat15复核在册);痕迹源待cat15登记后接入',
      ruler: '指挥官(滞后窗定版+与cat15同批接入序);专利面涉付费升James',
      firstStep: '先定版滞后窗与对齐口径,cat15总分层登记后只出教育势能方向vs专利方向勾稽清单并标滞后年,反向逐名深挖,不冒充因果证明' },
  ],
  realRun: { present: real.present, verdict: real.verdict, lockLevel: real.lockLevel, biteState: real.bite.state, gaps: real.gaps, category: CATEGORY.name },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 9) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/CC BY-SA 4\.0/.test(b.licenceGate||'') || !/ShareAlike/.test(b.licenceGate||'') || !/许可半过/.test(b.licenceGate||'') || !/升James/.test(b.licenceGate||'')) errs.push('licenceGate');
  if (!/停门外/.test(b.paidGate||'') || !/升James/.test(b.paidGate||'')) errs.push('paidGate');
  if (!/EdStats与UIS同源不冒充独立腿/.test(b.sameSourceNote||'') || !/毛入学率超100%/.test(b.sameSourceNote||'') || !/未声明权重平均即混装/.test(b.sameSourceNote||'') || !/教育单榜不入湖/.test(b.sameSourceNote||'')) errs.push('sameSourceNote');
  if (!b.realRun || b.realRun.verdict !== 'pending' || typeof b.realRun.present !== 'number') errs.push('realRun');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/可自由转售|三锁齐|已首抓|已登记|已锁定|许可全过|单榜入湖/.test(text.replace(/未首抓|未登记|不冒充可自由转售|不冒充|不入湖/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 9, locks: REVIEW.locks.map(l => l.name), realRun: REVIEW.realRun, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
