// S3 第12类粮食 cat12备料包 (2026-12-23): PSD许可直读清单/市场年映射表草案/一作物截面纪律
// 接口卡五栏:
//  输入: cat12三锁破局包(2026-12-23)+批五USDA PSD官方现查(2026-12-20)+cat12做深,只读本地
//  输出: PSD许可逐项清单(已有/缺)/市场年↔日历年映射草案+权重实算/小麦一作物截面纪律;0/17 0/83对版
//  字段: cat,psdLicenceChecklist[],marketYearMapping{rows[],rules[]},oneCropSection{},completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 许可清单冒充已登记/映射草案冒充定版/市场年直加日历年/单位陷阱未标/首抓冒充备料/付费不升James 整拒
//  验收数: verify全绿;cat=12;清单逐项有官方源与状态;映射权重和=1;截面纪律含单位三陷阱;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
// 对账注: 破局包记"PSD许可未直读",批五现查(2026-12-20)已直读USDA版权页(公共领域+署名+例外划界);
// 本包据批五实查订正为"通用版权面已直读,PSD专属面与API面待补",不冒充全核。

export const PREP = {
  cat: 12, name: '粮食 FAOSTAT × USDA PSD 备料',
  psdLicenceChecklist: [
    { item: 'USDA通用版权面', status: 'have', officialSource: 'USDA Policies and Links·Digital Rights and Copyright(usda.gov/policies-and-links)',
      evidence: '批五2026-12-20直读:多数信息公共领域可自由分发复制,请附署名"U.S. Department of Agriculture";受保护材料逐件标识须向权利人取许可;USDA标志仅官方使用不得暗示商业背书',
      ruler: '指挥官(例外划界口径)' },
    { item: 'PSD专属条款页', status: 'missing', officialSource: 'PSD Online(apps.fas.usda.gov/psdonline)站内条款/说明页',
      evidence: '批五只读主页与下载面,未见PSD专属使用条款直读记录;首抓前须直读确认有无附加限制',
      ruler: '指挥官(直读派工)' },
    { item: '下载面路线', status: 'have', officialSource: 'PSD下载面整库psd_alldata_csv.zip/逐商品CSV',
      evidence: '批五实查:免注册下载,每商品全属性全国家全年;量级行数未实测不垫数',
      ruler: '指挥官(首批商品序)' },
    { item: 'API程序化面', status: 'missing', officialSource: 'FAS Open Data Services门户',
      evidence: '官方门户页未回读到key条款明示,二手SDK称须key不采;整库CSV不依赖此门,API路线待补',
      ruler: '指挥官(API路线是否另开);涉付费升James' },
    { item: '预测口径与版次', status: 'have', officialSource: 'FAS官方报告页脚+WASDE同步发布说明',
      evidence: 'PSD为官方预测/估计非实测普查,月度跨机构审议修订,棉花油籽谷物WASDE日12:00更新;预测段与历史段分开标版次,历版双存',
      ruler: '指挥官(版次双存法)' },
    { item: '署名格式落位', status: 'missing', officialSource: 'USDA版权页署名句+FAO引用格式(锁一)',
      evidence: '双源并列时署名串未定版:PSD署USDA、FAOSTAT署FAO引用格式,合并展示署名序待裁',
      ruler: '指挥官(署名串定版)' },
    { item: '同源划界', status: 'have', officialSource: '批五三源构成节',
      evidence: 'WASDE与PSD同源只算内咬合;商业聚合底层多源PSD;GATS与Comtrade同源;FAOSTAT逐国核来源交叉',
      ruler: '指挥官(独立腿认定)' },
  ],
  marketYearMapping: {
    status: 'draft-unverified',
    note: '各国市场年起止以PSD站内市场年清单直读为准;下表月份为待核草案,核前禁用于真数对账',
    rows: [
      { crop: '小麦', country: '美国', psdMarketYearStartMonth: 6, verify: '待PSD市场年清单直读核' },
      { crop: '小麦', country: '欧盟', psdMarketYearStartMonth: 7, verify: '待PSD市场年清单直读核;EU聚合与成员国只取一层防双计' },
      { crop: '小麦', country: '澳大利亚', psdMarketYearStartMonth: 10, verify: '待PSD市场年清单直读核' },
      { crop: '小麦', country: '阿根廷', psdMarketYearStartMonth: 12, verify: '待PSD市场年清单直读核' },
      { crop: '玉米', country: '美国', psdMarketYearStartMonth: 9, verify: '待PSD市场年清单直读核' },
    ],
    rules: [
      '市场年值禁直加/直比FAOSTAT日历年值;只许按月份重叠权重拆到两个日历年,或只判方向符号',
      '权重=该市场年在某日历年内的月份数/12,两权重和恒=1;拆分是口径桥不是真值,分歧逐名列不融合',
      '库存为时点量禁按权重拆:期末库存对齐市场年末月,只与同月时点比',
      'EU聚合行与成员国行只取一层加总,防双计',
      '映射表月份未直读核前,恒等式只对同口径段跑(破局包锁二第一步)',
    ],
  },
  oneCropSection: {
    crop: '小麦', scope: '一作物一截面:分国产量/收获面积/单产,先验单位与分母再扩全序',
    unitTraps: [
      '产量:FAOSTAT吨(t) vs PSD千吨(1000 MT),差1000倍,入格先统一到吨并标原单位',
      '面积:FAOSTAT公顷(ha) vs PSD千公顷(1000 ha),差1000倍',
      '单产:FAOSTAT百克/公顷(hg/ha) vs PSD吨/公顷(MT/ha),1 MT/ha=10000 hg/ha,恒等式单产=产量/面积两侧同算验',
    ],
    discipline: [
      '钉版次:FAO条款版次+抓取日、PSD发布日+下载日双时点,历版双存对修订',
      '署名随行:FAO引用格式+USDA署名,逐格带来源标签,无标签不入账',
      '第三方例外:FAOSTAT逐数据集元数据先查,例外段剔出或单独标,不混入CC BY段',
      '预测段分标:PSD当年市场年为预测随月修订,与FAOSTAT历史实绩段分列不混比',
      '分歧处理:先查版次再查口径(市场年/单位/EU层级),仍分歧标待补不入账,缺维不垫数',
      '停门:首抓放行未裁前只备料;售卖面涉钱升James;推广禁令落位未裁前不对外售卖',
    ],
    ruler: '指挥官(首抓放行+截面纪律+容差定版,示例2%待定版);售卖/付费升James',
  },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};

// 市场年(起始月m,标称年Y指Y年m月至Y+1年m-1月)拆到日历年的月份权重
export function calendarWeights(startMonth) {
  if (!Number.isInteger(startMonth) || startMonth < 1 || startMonth > 12) return null;
  const monthsInFirstYear = 13 - startMonth;
  return { firstYear: monthsInFirstYear / 12, secondYear: (12 - monthsInFirstYear) / 12 };
}

export function validate(p) {
  const errs = [];
  if (p.cat !== 12) errs.push('cat');
  if (!Array.isArray(p.psdLicenceChecklist) || p.psdLicenceChecklist.length < 5) errs.push('checklist');
  else for (const c of p.psdLicenceChecklist) {
    for (const k of ['item','status','officialSource','evidence','ruler']) if (!c[k]) errs.push(`${c.item||'?'}:${k}`);
    if (!['have','missing'].includes(c.status)) errs.push(`${c.item}:status`);
  }
  const m = p.marketYearMapping;
  if (!m || m.status !== 'draft-unverified') errs.push('mappingStatus');
  else {
    if (!Array.isArray(m.rows) || !m.rows.length) errs.push('mappingRows');
    else for (const r of m.rows) {
      const w = calendarWeights(r.psdMarketYearStartMonth);
      if (!w || Math.abs(w.firstYear + w.secondYear - 1) > 1e-9) errs.push(`weights:${r.country}`);
      if (!r.verify || !/待/.test(r.verify)) errs.push(`verify:${r.country}`);
    }
    if (!Array.isArray(m.rules) || m.rules.length < 4) errs.push('mappingRules');
  }
  const s = p.oneCropSection;
  if (!s || !s.crop || !Array.isArray(s.unitTraps) || s.unitTraps.length !== 3) errs.push('unitTraps');
  if (!s || !Array.isArray(s.discipline) || s.discipline.length < 5) errs.push('discipline');
  if (p.completeLocks !== '0/17') errs.push('completeLocks');
  if (p.registration !== '0/83') errs.push('registration');
  if (p.captureAllowed !== false) errs.push('captureAllowed');
  if (p.registered !== false) errs.push('registered');
  if (p.paid !== false) errs.push('paid');
  if (p.executed !== false) errs.push('executed');
  if (p.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(p);
  if (/已首抓|已登记|三锁齐|映射已定版|许可已全核/.test(text.replace(/未登记|未首抓|禁|待/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(PREP);
  const have = PREP.psdLicenceChecklist.filter(c => c.status === 'have').length;
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 12, checklist: `${have}have/${PREP.psdLicenceChecklist.length - have}missing`,
    mappingRows: PREP.marketYearMapping.rows.length, crop: PREP.oneCropSection.crop, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
