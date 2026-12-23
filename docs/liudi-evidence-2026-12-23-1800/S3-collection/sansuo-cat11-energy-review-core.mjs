// S3 第11类能源 EI/IEA/EIA 逐锁复核包 (2026-12-23)
// 接口卡五栏:
//  输入: cat11三锁做深(2026-12-21,14/0)+EI许可付费实查(2026-12-22,免费访问/再分发半过)+EIA/Ember许可实查(2026-12-22,公共领域/CC-BY-4.0)+IEA条款实查(2026-12-20,Non-CC停门外)+三腿拼口(2026-12-22,13/0)+口径字典(2026-12-22,18/0)+三腿现状复核(2026-12-22,15/0)+12类复核序(cat11第9位3分),只读本地真调用做深核心实算
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;EI半过/IEA商用停门外/EIA·Ember开放面写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},licenceGate,paidGate,sameSourceNote,realRun,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: EI免费访问冒充再分发许可/OWID·UKERC转引冒充EI原文许可/IEA文本CC BY冒充数据集许可/OECD转手洗掉IEA限制/EIA公共领域冒充第三方材料可商用/Ember报告CC BY-SA冒充数据本体口径/OECD冒充全球/商业库存冒充战略库存/残差塞库存抹平/代理冒充产量/油价单点入湖/许可过冒充登记/自报首抓登记 整拒
//  验收数: verify全绿;cat=11;三锁逐锁五问齐;真盘present实算;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { evaluateCat11, REAL_SNAPSHOT, CATEGORY } from './sansuo-cat11-energy-three-lock-deep-core.mjs';

// 真盘实算:锁一缺/锁二缺/锁三残段(缺referenceYear)=present0/no-lock,不抄数
const real = evaluateCat11(REAL_SNAPSHOT);
export const REVIEW = {
  cat: 11, name: '能源 EI/IEA/EIA',
  position: '17类总对账真缺口类(三锁全缺,锁三仅mot_port+scfi痕迹一条残段);12类旧基线复核序第9位(3分,残段1+EI/IEA商用门);锁一EI年鉴许可半过待裁走EI索书面许可还是EIA/Ember开放腿先行,锁二IEA商用面停门外、EIA/Ember开放候选未点名',
  licenceGate: '多面许可分开(2026-12-20/22官方直读):EI年鉴面许可半过——免费访问与Excel下载确认(About页completely free for users to access),但下载页无许可条款无CC标识无商用再分发授权,站点通用条款权利保留、副本仅信息与私人使用、其他目的使用复制未经书面许可禁止,年鉴专属许可文本未查得待补;OWID自身CC BY与UKERC目录标注为第三方转引不覆盖EI数据本体。IEA面商用停门外——文本报告默认CC BY 4.0但独立数据集/数据库/WEO数据附录明示例外,Non-CC材料仅内部用途不得分享转许可,未经书面同意不得用于AI工具开发训练评估,公开仅非商用微量(至多5个数据点口径),整集分发售卖衍生建库须另签许可可能付费升James。EIA面许可过——美国政府出版物公共领域可商用再分发,署名带出版日期,第三方材料照片与logo例外须另行许可。Ember数据面许可过——CC-BY-4.0含商用,注明来源且不加额外限制,个别报告CC BY-SA 4.0逐件核不外推。四面不得互冒充',
  paidGate: '付费门停门外:EI访问下载免费无付费墙但书面许可若涉费升James;IEA整集/商用/衍生建库许可未询价未申请,未放行不抓不入商用湖不喂AI;EIA/Ember免费(API须注册key、EIA批量下载免钥匙)无付费面,但数据源代理售卖口径涉钱升James、许可口径与登记序升指挥官',
  sameSourceNote: '同源与冒充禁令:EI数据取自政府源与已发布数据、EIA为美国政府面、Ember汇各国电力统计,三源同吃政府上游半独立明示不互为三腿;IEA原面与OECD集内IEA段同源不能互充独立腿,经OECD转手洗不掉IEA限制;OECD覆盖不冒充全球,coverage global与us-plus-international显式非等价;商业库存与战略库存口径错位判分歧不判假数;供需恒等残差单列设阈(3%示例待定版)超限判不过,不塞库存抹平,恒等成立不证明数真;换算系数锁版本全序列重算禁逐年挑,品种口径分开(原油/凝析/NGL/生物燃料、一次/终端、毛/净发电);港口吞吐运价代理只作方向票不冒充产量不反推产量;油价单点不收不入湖;拼口实算三源三对可拼0/3(coverage/unit/conversionVersion分歧),口径字典统一前不硬拼',
  locks: [
    { name: '锁一·法理原始',
      have: 'EI许可付费实查在册(2026-12-22官方直读:免费访问确认/再分发许可半过/通用条款书面许可闸);供需恒等与库存互验判定已建测14/0(残差单列阈3%示例待定版/口径错位判分歧);口径字典样机18/0(coverage/unit/conversionVersion规范集与换算因子,三源三对可拼0/3实算)',
      missing: 'EI年鉴原始表本体未首抓未登记(分国分品种产/消/库存/贸易全序未钉);年鉴专属书面许可未索取未确认,商用再分发口径未裁;sourceId/文件直链/versionPin(2025起TES物理能量法版次)/署名串(引文格式在册未定版)未落格;fuelScope/stockScope字典字段未扩未定版',
      officialSource: 'Energy Institute statistical-review About页+resources-and-data-downloads下载页+toolbox通用条款(2026-12-22官方直读)',
      ruler: '指挥官(锁一走EI索书面许可还是改EIA/Ember开放腿先行+登记首抓试点放行+版本钉署名定版);书面许可涉费升James',
      firstStep: '先裁锁一路向:索EI年鉴专属书面许可确认商用再分发,或改EIA批量免钥匙/Ember开放腿先行;裁后落sourceId+钉一版次与署名串,放行后首抓一版跑供需恒等残差与口径字典复算' },
    { name: '锁二·容器对照',
      have: '开放候选许可实查在册:EIA公共领域许可过(2026-12-22直读,批量下载免钥匙/API须注册key)、Ember CC-BY-4.0许可过(API须注册key目前无限速);IEA条款实查在册(2026-12-20直读,数据集Non-CC商用停门外);三腿拼口13/0(EI×EIA分歧3:coverage/unit/conversionVersion,Ember替锁二有key注册闸)',
      missing: '同物对照腿未点名未登记未首抓:IEA库存面商用许可未询价停门外;EIA覆盖us-plus-international非全球与EI global非等价未裁处置;Ember仅电力面不覆盖油气全品种;EIA/Ember API key未注册(凭证登记口径未裁);同物库存互验未在真数上跑,库存口径(商业/战略、OECD/全球)对齐未定版;同源折扣未登记',
      officialSource: 'EIA eia.gov/about/copyrights_reuse.php+developer页;Ember api.ember-energy.org文档License节+creative-commons页;IEA iea.org/terms与Non-CC条款页(均官方直读在册)',
      ruler: '指挥官(独立对照腿点名+EIA批量免钥匙试点范围版本钉+key注册唯一操作人与凭证口径+库存口径对齐定版);IEA商用许可询价涉钱升James',
      firstStep: '先裁对照腿点名与EIA批量免钥匙路是否先行试点(免凭证前置),点名后钉coverage处置与库存口径,放行后首抓一截面跑同物库存互验与残差咬合;IEA面裁前不抓不入商用湖' },
    { name: '锁三·物理痕迹',
      have: '痕迹残段在册:mot_port吞吐+scfi运价代理现役+stats发电量一条极薄,只作方向票;做深判定含痕迹方向背离降权已建测;三腿现状复核标痕迹腿incomplete(缺referenceYear、licence-unclear闸)',
      missing: '痕迹referenceYear未补未落格;痕迹面许可口径unclear未核清;滞后窗与方向勾稽口径未定版;勾稽未在真数上跑(锁一贸易流真数未到);覆盖范围声明未落格(港口段不冒充全球贸易流)',
      officialSource: 'mot_port吞吐+scfi运价(本地现役代理,许可口径待核不编造);stats发电量一条(极薄在册)',
      ruler: '指挥官(滞后窗与方向口径定版+痕迹许可核查派工+接入序);痕迹面涉付费升James',
      firstStep: '先补referenceYear落格并核痕迹许可口径,定版滞后窗后只出吞吐运价方向vs能源贸易流方向勾稽清单,背离逐名降权深挖,不冒充产量不反推' },
  ],
  realRun: { present: real.present, verdict: real.verdict, lockLevel: real.lockLevel, biteState: real.bite.state, gaps: real.gaps, category: CATEGORY.name },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 11) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/许可半过/.test(b.licenceGate||'') || !/停门外/.test(b.licenceGate||'') || !/公共领域/.test(b.licenceGate||'') || !/CC-BY-4\.0/.test(b.licenceGate||'') || !/升James/.test(b.licenceGate||'')) errs.push('licenceGate');
  if (!/停门外/.test(b.paidGate||'') || !/升James/.test(b.paidGate||'')) errs.push('paidGate');
  if (!/不互为三腿/.test(b.sameSourceNote||'') || !/洗不掉IEA限制/.test(b.sameSourceNote||'') || !/不冒充全球/.test(b.sameSourceNote||'') || !/不塞库存抹平/.test(b.sameSourceNote||'') || !/不冒充产量/.test(b.sameSourceNote||'') || !/油价单点不收/.test(b.sameSourceNote||'')) errs.push('sameSourceNote');
  if (!b.realRun || b.realRun.verdict !== 'pending' || typeof b.realRun.present !== 'number') errs.push('realRun');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/三锁齐|已首抓|已登记|已锁定|许可全过|商用已过|油价入湖/.test(text.replace(/未首抓|未登记|未注册|不冒充|不入湖/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 11, locks: REVIEW.locks.map(l => l.name), realRun: REVIEW.realRun, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
