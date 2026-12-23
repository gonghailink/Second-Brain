// S3 第1类算力 Epoch AI 三锁破局包 (2026-12-23)
// 接口卡五栏:
//  输入: cat1三锁做深(2026-12-21,18/0)+三腿现状复核(2026-12-22)+登记准备核查6/13(2026-12-22),只读本地
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步破局施工单;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: 许可过冒充三锁齐/样本冒充全集/自带成本电力冒充独立腿/匿名段冒充完整/付费不升James/自报定版 整拒
//  验收数: verify全绿;cat=1;三锁逐锁五问齐;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
export const BREAKTHROUGH = {
  cat: 1, name: '算力 Epoch AI', score: '4/6',
  scoreNote: '17类总对账L1许可全过5类之一(1/10/12/16/17),cat10破局打分4/6;差锁二Capex落点未实查+锁三电力全球段缺+覆盖仅样本',
  locks: [
    { name: '锁一·法理原始',
      have: '公开过+许可过:Epoch GPU Clusters官方文档直读(2026-12-22),数据免费使用/分发/复制须署名,CC BY(llms.txt明示4.0,文档页未写版本号分记);CSV每日刷新,纳入阈值≥当时最大集群1%、2024年后≥1000 H100等效,字段表786条;登记准备已备6/13',
      missing: '原始表本体未首抓未登记;覆盖2025年初仅全球算力10–20%样本非全集;Planned混表须按Status分列、Certainty分档须带;中国系统匿名化(隐名+一位有效数字),完整数据须申请trusted researcher不属公开面;CSV无版次号,登记粒度(sourceId定名/整表还是逐指标)未裁,署名串未拼齐,endpoint直链未登记',
      officialSource: 'Epoch AI GPU Clusters(epoch.ai/data/ai-models及GPU Clusters Documentation官方页)',
      ruler: '指挥官(登记粒度+首抓放行+样本/匿名段标法);trusted researcher申请/付费面升James',
      firstStep: '先裁登记粒度与sourceId,只抓一截面钉抓取日+哈希+记录数+阈值口径,Status分列/Certainty带档/署名随行,样本口径明标不充全集' },
    { name: '锁二·容器对照',
      have: '咬合口径已建测18/0(2026-12-21做深):钱≠算力,只判每FLOP开支落声明带宽,带未声明不可判;硬件恒等只判物理上限,超满载即分歧、低于不证明真',
      missing: 'Capex财报面落点未实查未登记(哪几家财报/哪一行/季度口径);开支带宽未声明;Epoch自带Hardware Cost同源不充独立腿;财报币种/财年与集群投运时点映射未建',
      officialSource: '候选:云厂商官方财报(10-K/10-Q)资本开支行,具体落点待指挥官点名实查',
      ruler: '指挥官(Capex落点点名+带宽口径+时点映射定版)',
      firstStep: '先点名一家财报落点直读许可与行口径,建一公司一季开支↔集群增量映射,带宽先声明再判,分歧逐名不融合' },
    { name: '锁三·物理痕迹',
      have: '电力包络口径已建:用电超TDP×时长×PUE上限即分歧,包络内不证明;PUE上限1.6示例待定版;stats中国发电量中国段样本在册',
      missing: '电力全球段缺,中国段样本不充数;Epoch自带Power Capacity同源不充痕迹腿;数据中心用电独立痕迹源未配;PUE/利用率真值未知,包络只能抓吹牛不能证真',
      officialSource: '候选:各国官方电力统计/IEA公开面,全球段选源待指挥官点名;中国段stats在册',
      ruler: '指挥官(全球段选源+PUE阈值定版时机);涉付费源升James',
      firstStep: '先用中国段样本跑包络勾稽清单验口径,全球段源裁定后再扩,不冒充独立腿已齐' },
  ],
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 1) errs.push('cat');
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
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 1, score: BREAKTHROUGH.score, locks: BREAKTHROUGH.locks.map(l => l.name), completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
