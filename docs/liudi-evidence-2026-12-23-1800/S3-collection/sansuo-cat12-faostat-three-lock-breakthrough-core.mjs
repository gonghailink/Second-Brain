// S3 第12类粮食 FAOSTAT 三锁破局包 (2026-12-23)
// 接口卡五栏:
//  输入: cat12三锁做深(2026-12-21)+三腿现状复核(2026-12-22)+17类总对账L1全过名单,只读本地
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步破局施工单;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 许可过冒充三锁齐/候选冒充登记/同家族指数冒充独立腿/推广禁令冒充无条件商用/付费不升James/自报定版 整拒
//  验收数: verify全绿;cat=12;三锁逐锁五问齐;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
export const BREAKTHROUGH = {
  cat: 12, name: '粮食 FAOSTAT', score: '5/6',
  scoreNote: '17类总对账L1许可全过5类之一(1/10/12/16/17);差锁二独立第二路未配+API令牌面待补',
  locks: [
    { name: '锁一·法理原始',
      have: '公开过+许可过(带条款):FAO统计数据库条款官方直读,数据集免费机器可读,除元数据另有说明外CC BY 4.0,署名须FAO引用格式;Annex1含FAOSTAT/Cereal Supply and Demand/AMIS(2026-12-22复核)',
      missing: '原始表本体缺段未首抓(分国分作物产量/收获面积/单产/贸易全序);第三方数据例外逐数据集元数据未查;推广禁令下售卖面落位未裁;条款版次未钉',
      officialSource: 'FAO FAOSTAT(fao.org/faostat)+FAO统计数据库使用条款官方页',
      ruler: '指挥官(登记/首抓放行+截面纪律+第三方例外核查序);售卖面涉钱升James',
      firstStep: '先钉条款版次/抓取日,只抓一作物一截面(产量/面积/单产)验吨vs千吨与收获面积分母,署名标签随行,再扩全序' },
    { name: '锁二·容器对照',
      have: '候选点名USDA FAS PSD:独立第二家供需平衡表(产量/面积/单产/进出口/消费/期末库存),官方页可下载文件随各商品发布生成(2026-12-22复核)',
      missing: 'PSD未登记;PSD许可面未直读官方条款;市场年(PSD本地市场年/库存跨市场年聚合)vs日历年(FAOSTAT)映射未建,不可混加;供需恒等式(产量+进口-出口-库存增量≈国内利用)未在真数上跑',
      officialSource: 'USDA FAS PSD(apps.fas.usda.gov/psdonline)',
      ruler: '指挥官(PSD点名登记+市场年映射口径+恒等式容差定版,示例2%待定版)',
      firstStep: '先补PSD许可直读,再建一作物市场年↔日历年映射表,恒等式只对同口径段跑,分歧逐名不融合' },
    { name: '锁三·物理痕迹',
      have: 'FAO Food Price Index五分项在册(谷物/植物油/肉/奶/糖,2026-11官方值已直读,2014-2016=100);单产=产量/面积与供需平衡双恒等式已建测19/0(2026-12-21做深)',
      missing: '粮价指数与锁一同属FAO家族,不充独立痕迹腿,只判方向;独立价格痕迹源未配;肉类近月投影观测混合须带修订标;GRAIN_GAP口径未定版',
      officialSource: 'FAO Food Price Index(fao.org/worldfoodsituation/foodpricesindex);独立痕迹候选待指挥官点名',
      ruler: '指挥官(同家族半腿够格与否+独立痕迹源点名+GRAIN_GAP定版时机);涉付费源升James',
      firstStep: '先用五分项只对产量变化方向符号(涨价↔减产)出勾稽清单,不冒充独立腿;独立源裁定后再入锁' },
  ],
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 12) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/三锁齐|已锁定|已首抓|已登记/.test(text.replace(/不冒充|未登记|未首抓/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(BREAKTHROUGH);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 12, score: BREAKTHROUGH.score, locks: BREAKTHROUGH.locks.map(l => l.name), completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
