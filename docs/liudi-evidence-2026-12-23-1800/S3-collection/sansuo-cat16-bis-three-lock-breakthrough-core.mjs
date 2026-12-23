// S3 第16类跨境金融 BIS 三锁破局包 (2026-12-23)
// 接口卡五栏:
//  输入: cat16三锁做深(2026-12-21)+BIS登记准备核查(2026-12-22,已备6/13)+17类总对账,只读本地
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步破局施工单;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 双面混装/不受限冒充可额外收费转售/IDS许可冒充BIS面/tic半段冒充全持有人/镜像逐值相等/顺差冒充经常账户/付费不升James/自报定版 整拒
//  验收数: verify全绿;cat=16;三锁逐锁五问齐;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
export const BREAKTHROUGH = {
  cat: 16, name: '跨境金融 BIS/世行IDS', score: '5/6',
  scoreNote: '17类总对账L1许可全过5类之一(1/10/12/16/17);登记准备已备6/13,差双面粒度未裁+锁二扩面+锁三待13类',
  locks: [
    { name: '锁一·法理原始',
      have: '双面许可过:BIS legal页直读统计使用不受限(引用BIS/译文非官方/不误导背书/商用产品纳入不得向订阅者额外收费);世行IDS CC BY 4.0带调解仲裁附加条款;登记准备13字段已备6(publisher/category17/leg1Official/licence/evidencePack/pendingCommander,2026-12-22)',
      missing: '原始表本体未首抓;BIS全球银行债权与IDS低中收入外部债覆盖不同不可混装,双面分面登记还是整类一源(sourceId/indicator粒度)未裁;版次哈希钉0(BIS SDMX/bulk与IDS元数据面2025-06-30首抓须钉);署名串未拼齐;端点未登记入骨架',
      officialSource: 'BIS统计(stats.bis.org,SDMX REST API stats.bis.org/api-doc/v2)+世行IDS(World Bank International Debt Statistics)',
      ruler: '指挥官(双面粒度+登记/首抓序+截面纪律);BIS额外收费禁与转售收费相容涉钱升James',
      firstStep: '先裁双面粒度与首登指标集,只抓一面一截面钉抓取日+响应版本+记录数,存量-流量估值单列,署名随行,再扩另一面' },
    { name: '锁二·容器对照',
      have: 'tic中/日持有人段+safe外储+fred段现役半在;债权-债务镜像判定已建测(不对称只判声明带,不逐值相等不平均,2026-12-21做深22/0)',
      missing: '全持有人未扩、字段不齐不充数;锁二未登记;镜像不对称带宽未定版(无全局默认带,逐案声明);tic/safe/fred与BIS报送同源段独立性未逐段复核',
      officialSource: 'US Treasury TIC(ticdata.treasury.gov)+SAFE外储+FRED(fred.stlouisfed.org)',
      ruler: '指挥官(tic全持有人扩面时点+带宽阈值定版+独立性复核序)',
      firstStep: '先扩tic全持有人一截面与BIS债权面做镜像不对称率实算,带宽提案逐案声明,带外点名深挖不平均' },
    { name: '锁三·物理痕迹',
      have: '国际收支勾稽判定已建测:经常+资本-金融=误差遗漏须声明单列,声明后残差超带才分歧;存量-流量恒等估值未声明即不可判(2026-12-21做深)',
      missing: '贸易-资金勾稽痕迹缺,待第13类接入;误差遗漏声明带未定版;贸易顺差单数不冒充经常账户,真数未跑',
      officialSource: '第13类贸易面(待接入)+国际收支官方表;候选待指挥官点名',
      ruler: '指挥官(锁三接13类时点+误差遗漏带宽定版);涉付费源升James',
      firstStep: '13类一到先跑一国一期收支勾稽,误差遗漏单列声明,残差超带逐名分歧不融合' },
  ],
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 16) errs.push('cat');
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
  if (!/不可混装/.test(text)) errs.push('dualFace');
  if (!/升James/.test(text)) errs.push('jamesGate');
  if (/三锁齐|已锁定|已首抓|已登记/.test(text.replace(/不冒充|未登记|未首抓/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(BREAKTHROUGH);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 16, score: BREAKTHROUGH.score, locks: BREAKTHROUGH.locks.map(l => l.name), completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
