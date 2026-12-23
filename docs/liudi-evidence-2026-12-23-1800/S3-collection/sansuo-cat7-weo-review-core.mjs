// S3 第7类人均GDP IMF WEO 三锁复核包 (2026-12-23)
// 接口卡五栏:
//  输入: cat7三锁做深(2026-12-21)+WEO三腿现状复核(2026-12-22)+WEO许可/付费实查(2026-12-22),只读本地
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;商用闸与自动批量禁令写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},commercialGate,bulkBan,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 许可半过冒充全过/商用不升James/自动批量冒充已许可/预测冒充实际/分歧平均/许可过冒充三锁齐/自报定版 整拒
//  验收数: verify全绿;cat=7;三锁逐锁五问齐;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
export const REVIEW = {
  cat: 7, name: '人均GDP IMF WEO',
  licenceNote: '许可半过(非L1全过):IMF Data特别条款明名WEO数据库,非商用复用在署名+完整性+下游传条款下可下载/提取/复制/衍生/发布;单独售卖须告知买家可从IMF免费获得(2026-12-22官方直读复核,条款页更新戳2026-10-02无变化)',
  commercialGate: '商用闸停门外:条款原文For any potential commercial reuse of IMF Data, email copyright@imf.org to request permission;母舰数据代理/API售卖面正属商用复用,许可费unknown,涉钱升James,未申请不售卖',
  bulkBan: '自动批量禁令:IMF prohibits bulk download of information by automated technology without explicit permission,保留终止访问权;系统性复制/下载须书面许可,LLM训练未经显式许可禁止;采集源系统性自动抓取正撞此条,须显式许可或官方API合理频次口径,口径未定版',
  locks: [
    { name: '锁一·法理原始',
      have: '公开过+许可半过:WEO数据库明名在Data特别条款,非商用署名复用路通;DataMapper API公开免注册免key、工具免费下载(2026-12-22实查);NGDPDPC/PPPPC指标面在册',
      missing: 'WEO原始表本体未首抓未登记;商用复用许可未申请(停商用闸);自动批量抓取显式许可未取得、API合理频次口径未定版;版本钉(4月/10月期)与预测年标注口径未定版,实际/预测分界须逐年标;署名格式(数据库名+版本期+链接)未定版;SDMX面订阅key注册口径待核官方文档',
      officialSource: 'IMF WEO(imf.org/en/Publications/WEO)+IMF版权条款(imf.org/en/about/copyright-and-terms)+DataMapper API',
      ruler: '指挥官(登记/首抓放行+版本钉+署名格式+自动采集口径);商用许可申请与许可费涉钱升James',
      firstStep: '先裁自动采集口径(API频次自律vs申请bulk显式许可),再钉一期版本只抓NGDPDPC/PPPPC一截面,实际/预测逐年分列、署名标签随行' },
    { name: '锁二·容器对照',
      have: '对照候选世行wb全球段同指标在册;拼口件aligned 1/5在册(2026-12-22复核);中国一条残段样本(2026-12-21做深)',
      missing: 'wb全球段未点名登记,残段不充全球段;分母/参考年口径未对齐,拼口leg1-leg2不可判;WEO预测值与wb实际值混比风险未设闸;分歧落格未在真数上跑,分歧不平均',
      officialSource: 'World Bank WDI(data.worldbank.org)人均GDP面;候选待指挥官点名登记',
      ruler: '指挥官(锁二源点名+分母/参考年对齐口径+容差定版)',
      firstStep: '先点名wb全球段一指标,建分母/参考年/实际预测三对齐表,对齐才落格出分歧清单' },
    { name: '锁三·物理痕迹',
      have: '痕迹口径样本在册:用电量vsGDP、税收vs名义GDP中国段样本(2026-12-21做深)',
      missing: '物理勾稽痕迹全球段未点名;滞后/人口分母声明缺;痕迹源许可未核;人均量分母(人口)与cat10 WPP咬合未建;勾稽未在真数上跑',
      officialSource: '用电/税收官方统计面待指挥官点名;人口分母候选UN WPP(第10类)',
      ruler: '指挥官(痕迹面选源+滞后窗+分母咬合口径);付费源涉钱升James',
      firstStep: '先点名一国一痕迹面跑方向勾稽清单,标滞后与分母口径,不冒充全球痕迹' },
  ],
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 7) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/半过/.test(b.licenceNote||'')) errs.push('licenceNote');
  if (!/升James/.test(b.commercialGate||'') || !/未申请/.test(b.commercialGate||'')) errs.push('commercialGate');
  if (!/bulk/.test(b.bulkBan||'') || !/未定版/.test(b.bulkBan||'')) errs.push('bulkBan');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/三锁齐|已锁定|已首抓|已登记|许可全过|商用已许可/.test(text.replace(/未登记|未首抓|非L1全过/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 7, locks: REVIEW.locks.map(l => l.name), completeLocks: '0/17', registration: '0/83', errs }));
  process.exit(errs.length ? 1 : 0);
}
