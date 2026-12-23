// S3 第3类财富迁移 Henley 逐锁复核包 (2026-12-23)
// 口径订正:17类登记cat3=财富迁移Henley(百万富翁净迁移),非Henley护照指数;派单简称「护照」与登记不符,本包按登记口径施工,不编护照数据,待指挥官确认简称。
// 接口卡五栏:
//  输入: cat3三锁做深(2026-12-21,23/0)+Henley三腿现状复核(2026-12-22,Terms第7/12节+2025报告页官方直读)+henley报批包(2026-12-13)+17类总缺口台cat3行+12类复核序(cat3第4位3分),只读本地真调用做深核心实算
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;锁一商用停门外+禁自动化/锁二tic+safe半在/锁三痕迹缺写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},licenceGate,paidGate,sameSourceNote,realRun,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 公开可看冒充可采集再分发/预估冒充实测/净流量冒充总流量/国家资本流等量冒充百万富翁迁移/城市冒充国家/带内冒充证明真/分歧平均凑平/停门外冒充已登记/爬虫兜底绕条款/商用不升James/自报首抓登记 整拒
//  验收数: verify全绿;cat=3;三锁逐锁五问齐;真盘present实算;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { evaluateCat3, REAL_SNAPSHOT, CATEGORY } from './sansuo-cat3-henley-three-lock-deep-core.mjs';

// 真盘实算:锁一缺/锁二残段(仅source)/锁三缺=present0/no-lock,不抄数
const real = evaluateCat3(REAL_SNAPSHOT);
export const REVIEW = {
  cat: 3, name: '财富迁移 Henley',
  position: '17类总对账真缺口类(三锁全缺,锁二仅tic+safe国家层一条残段);12类旧基线复核序第4位(3分,残段1+商用门);锁一Henley年报商用许可停门外升James,建成后给cat4宜居/cat5幸福/cat10人口迁移痕迹供方向对照(人数≠富翁数)',
  licenceGate: '许可停门外(2026-12-22官方直读):Henley Terms of Use(2021年2月更新)第7节知识产权保留一切权利,仅个人使用打印一份/下载摘录例外,未取得Henley或许可方许可不得商用;第12节明文禁止robot/spider/scraper自动化访问,爬虫兜底路线与条款冲突不可用。公开页可看不等于可采集再分发,无官方API/批量下载许可证据。2025报告官方页直读:142,000百万富翁为expected预估、2026年165,000为projections,英国-16,500/阿联酋+9,800/美国+7,500/中国-7,800均为projected/forecast非实测计数,入账须带预估标记与版次。商用授权/订阅涉钱升James',
  paidGate: '付费门停门外:Henley商用授权未询价未申请,未放行不抓不入商用湖不作代理售卖面;买授权/只作公开页人工信号/放弃锁一改半锁明示三路待裁,涉钱升James、许可与登记序升指挥官',
  sameSourceNote: '同源与冒充禁令:预估不冒充实测,版次+预估/实测标记逐行带、跨年口径变更只登记不回改;净流量不冒充总流量,财富门槛与净口径声明缺一不可判;国家资本流不等于百万富翁迁移,tic持仓含估值涨跌,未剔估值不可判方向、反号才判分歧、不等量对齐;规模带宽带内只算不矛盾不证明真,人均财富与带宽未声明不可判;城市样本冒充国家等量判分歧,痕迹只判方向且须声明滞后;cat4宜居/cat5幸福/cat10人口与cat3互供痕迹时同源段不互充独立腿,人数≠富翁数;分歧不平均不凑平,任一层不可判不称咬合',
  locks: [
    { name: '锁一·法理原始',
      have: 'Henley许可实查在册(2026-12-22官方直读Terms第7节商用须许可/第12节禁自动化+2025报告页预估口径);三层咬合判定已建测23/0(双层方向票剔估值/规模带宽/痕迹方向容滞后,合成全咬封顶pending);报批包在册(2026-12-13,三锁节待补正口径已由做深件承接)',
      missing: 'Henley年报原始表本体未首抓未登记(分国百万富翁净流入/流出全序未钉);商用授权未询价未取得,停门外;sourceId/文件直链/versionPin(版次+发布日期)/署名串未落格;wealthThresholdUsd财富门槛与netDefinition净口径、referenceYear/coverage/unit字段未在真表落格;预估/实测逐行标记纪律未实测',
      officialSource: 'Henley官方Terms of Use页+2025私人财富迁移报告官方页(2026-12-22直读在册,URL见三腿现状记录)',
      ruler: '指挥官(锁一三路取舍呈报+登记首抓试点放行+版本钉署名定版);商用授权询价涉钱升James',
      firstStep: '先裁锁一路向:买商用授权(升James询价)/只作公开页人工信号明示半锁/放弃锁一;裁授权路后落sourceId+钉一版次与预估标记,放行后首抓一版跑门槛净口径与三层咬合复算,爬虫路线永不启用' },
    { name: '锁二·容器对照',
      have: '国家层残段在册:tic+safe现役两条(持美债/外储),扩持有人施工单已备未施工;双层方向票与规模带宽判定已建测(未剔估值不可判/带外判分歧/带内不证明)',
      missing: 'tic全持有人未扩,残段不充完整腿;vintage/referenceYear/coverage/unit/nationalFlowDefinition字段未落格;剔估值口径(valuationAdjusted)未定版未实算;人均财富avgWealth与带宽bandLow/bandHigh未声明未定版;同源折扣未登记;咬合未在真数上跑',
      officialSource: 'tic持美债+safe外储(本地现役两条,扩持有人施工单在册;官方源定位承既有登记不编造)',
      ruler: '指挥官(tic扩持有人施工时点+剔估值口径+规模带宽与人均财富定版时机);涉付费面升James',
      firstStep: '先裁扩持有人与剔估值口径,落格五字段后只出个人净流入方向vs国家层剔估值方向票与规模带宽清单,反号逐名判分歧,不等量对齐不平均' },
    { name: '锁三·物理痕迹',
      have: '痕迹方向判定已建测(城市冒充国家判分歧/滞后未声明不可判/反向判分歧);cat4宜居/cat5幸福复核包已备可供去向面候选,cat10人口迁移分量方向对照口径在册',
      missing: '生活面痕迹本体缺:宜居/幸福去向拼图与房产/居留项目事件面未登记未首抓;source/referenceYear/formula/coverageLevel字段未落格;滞后窗lagYears未定版;覆盖范围声明未落格(城市面不冒充国家);勾稽未在真数上跑(锁一净流入真数未到)',
      officialSource: '第4/5类宜居幸福去向+房产/居留事件面(待点名登记,不编造官方源)',
      ruler: '指挥官(事件面落点点名+滞后声明口径+与cat4/5/10同批接入序);痕迹面涉付费升James',
      firstStep: '先点名一事件面登记落格并定版滞后窗,锁一真数到后只出痕迹方向vs净流入方向勾稽清单,城市面只作城市向不冒充国家' },
  ],
  realRun: { present: real.present, verdict: real.verdict, lockLevel: real.lockLevel, biteState: real.bite.state, gaps: real.gaps, category: CATEGORY.name },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 3) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/停门外/.test(b.licenceGate||'') || !/禁.*自动化|禁止robot/.test(b.licenceGate||'') || !/预估/.test(b.licenceGate||'') || !/升James/.test(b.licenceGate||'')) errs.push('licenceGate');
  if (!/停门外/.test(b.paidGate||'') || !/升James/.test(b.paidGate||'')) errs.push('paidGate');
  if (!/预估不冒充实测/.test(b.sameSourceNote||'') || !/净流量不冒充总流量/.test(b.sameSourceNote||'') || !/未剔估值不可判/.test(b.sameSourceNote||'') || !/带内只算不矛盾不证明真/.test(b.sameSourceNote||'') || !/城市样本冒充国家/.test(b.sameSourceNote||'') || !/分歧不平均/.test(b.sameSourceNote||'')) errs.push('sameSourceNote');
  if (!b.realRun || b.realRun.verdict !== 'pending' || typeof b.realRun.present !== 'number') errs.push('realRun');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/三锁齐|已首抓|已登记|已锁定|许可全过|商用已过|护照指数已/.test(text.replace(/未首抓|未登记|未注册|不冒充|非Henley护照指数/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 3, locks: REVIEW.locks.map(l => l.name), realRun: REVIEW.realRun, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
