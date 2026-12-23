// S3 第17类治理 WGI 三锁破局包 (2026-12-23)
// 接口卡五栏:
//  输入: cat17三锁做深(2026-12-21)+WGI三腿现状复核(2026-12-22)+17类总对账L1全过名单,只读本地
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步破局施工单;同源警告与商业源停门外写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},sameSourceWarning,commercialOutside,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: CCBY冒充构成源可转售/FreedomHouse冒充真独立腿/六维平均/感知冒充实测/许可过冒充三锁齐/付费不升James/自报定版 整拒
//  验收数: verify全绿;cat=17;三锁逐锁五问齐;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
export const BREAKTHROUGH = {
  cat: 17, name: '治理 WGI', score: '3/6',
  scoreNote: '17类总对账L1许可全过5类之一(1/10/12/16/17);五候选打分最低:锁二构成源非真独立+锁三缺+底层商业源停门外',
  sameSourceWarning: '同源警告:Freedom House是WGI 35个构成源之一(官方FAQ直读2026-12-22),第6类与第17类同源,禁充独立腿;S&P Global同为构成源,评级痕迹亦非全独立;单源不下治理结论',
  commercialOutside: '商业源停门外:WGI底层商业构成源(EIU/PRS等)原始数据须购买、FIW商用停门外、cat2三家评级许可停门外,涉钱一律升James,未放行不抓不买不转售',
  locks: [
    { name: '锁一·法理原始',
      have: '公开过+许可过:世行数据条款官方直读CC BY 4.0含商用(除元数据另有说明外,署名世行及提供方);WGI六维VA/PV/GE/RQ/RL/CC、1996起年更、全数据集公开可下载、90%CI/标准误/nsource随行(2026-12-22复核)',
      missing: '六维原始表本体未首抓未登记;版次未钉(历史跨版次可修订、每年更新取代旧版);商业构成源原始数据例外未分开登记;感知测度非结果实测,官方明示须配客观记录,客观面未配;六维不平均、变化超标准误才判真变口径未定版',
      officialSource: 'World Bank WGI(worldbank.org/en/publication/worldwide-governance-indicators)+世行数据条款(data.worldbank.org/summary-terms-of-use)',
      ruler: '指挥官(登记/首抓放行+版次钉法+噪声线定版时机);商业构成源购买/转售涉钱升James',
      firstStep: '先钉版次与抓取日,只抓一版六维估计值+标准误+nsource全序,署名标签随行,聚合表与构成源例外分开登记,再扩历史序' },
    { name: '锁二·容器对照',
      have: '对照候选Freedom House FIW在册(第6类同批),映射带口径提案已建测23/0:只判声明映射带不换算不平均(2026-12-21做深)',
      missing: '同源警告:Freedom House是WGI构成源,非真独立腿,不能充锁二;FIW未登记且商用停门外;真独立腿(客观行政记录面)未点名未配;分歧落格未在真数上跑',
      officialSource: 'Freedom House FIW(freedomhouse.org,仅作构成源对照不充独立);真独立候选待指挥官点名客观行政记录面',
      ruler: '指挥官(真独立腿点名+映射带定版+与第6类同批时点);FIW商用涉钱升James',
      firstStep: '先把FIW降格标为构成源对照面,只出分歧清单不判独立咬合;真独立面裁定点名后再建映射落格' },
    { name: '锁三·物理痕迹',
      have: '痕迹口径提案已建:评级行动只判方向容滞后、评级不冒充治理分、任一分歧降半锁(2026-12-21做深23/0)',
      missing: '痕迹源缺:cat2三家评级许可停门外未登记;S&P Global同为WGI构成源,独立性打折;滞后窗未定版;治理分变化与评级行动勾稽未在真数上跑',
      officialSource: '第2类评级行动面(三家官方,许可停门外);独立痕迹候选待指挥官点名',
      ruler: '指挥官(痕迹面选源+滞后窗定版);评级许可购买涉钱升James',
      firstStep: '先只用公开评级行动方向符号对治理分变化出勾稽清单,标构成源折扣,不冒充独立痕迹;许可裁定后再入锁' },
  ],
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 17) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/构成源/.test(b.sameSourceWarning||'') || !/禁充独立/.test(b.sameSourceWarning||'')) errs.push('sameSourceWarning');
  if (!/停门外/.test(b.commercialOutside||'') || !/升James/.test(b.commercialOutside||'')) errs.push('commercialOutside');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/三锁齐|已锁定|已首抓|已登记|真独立腿已配/.test(text.replace(/不冒充|未登记|未首抓|非真独立/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(BREAKTHROUGH);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 17, score: BREAKTHROUGH.score, locks: BREAKTHROUGH.locks.map(l => l.name), completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
