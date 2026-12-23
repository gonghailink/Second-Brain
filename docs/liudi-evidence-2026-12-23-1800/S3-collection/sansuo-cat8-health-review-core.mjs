// S3 第8类医疗 WHO/GBD 逐锁复核包 (2026-12-23)
// 接口卡五栏:
//  输入: cat8三锁做深(2026-12-21,24/0)+WHO三腿现状复核(2026-12-22,数据集条款/GHO FAQ官方直读)+GBD三腿现状复核(2026-12-22,IHME条款官方直读)+12类复核序(cat8第7位3分),只读本地真调用做深核心实算
//  输出: 逐锁已有证据/缺什么/官方源/谁裁/第一步复核施工单;WHO数据集许可过与GBD商用停门外写死;完整三锁0/17登记0/83对版
//  字段: cat,locks[3]{name,have,missing,officialSource,ruler,firstStep},licenceGate,paidGate,sameSourceNote,realRun,completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: WHO出版物CC BY-NC-SA冒充数据集许可/数据集CC BY冒充全WHO内容商用过/第三方署名集冒充条款覆盖/GBD非商用面冒充商用过/WHO与GBD互为三腿/wb转引残段冒充独立锁二/DALY恒等冒充数真/支出冒充效果/痕迹等量冒充/许可过冒充登记/自报首抓登记 整拒
//  验收数: verify全绿;cat=8;三锁逐锁五问齐;真盘present实算;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { evaluateCat8, REAL_SNAPSHOT, CATEGORY } from './sansuo-cat8-health-three-lock-deep-core.mjs';

// 真盘实算:锁一缺/锁二残段/锁三缺=present0/no-lock,不抄数
const real = evaluateCat8(REAL_SNAPSHOT);
export const REVIEW = {
  cat: 8, name: '医疗 WHO/GBD',
  position: '17类总对账真缺口类(三锁全缺,锁二仅wb预期寿命一条残段);12类旧基线复核序第7位(3分,残段1+GBD商用门);锁一双本体WHO(免费先行)+GBD(商用停门外),锁三与第10类人口年龄结构咬合',
  licenceGate: '双本体许可分开(2026-12-22双直读):WHO数据集面许可过——除另有标示外CC BY 4.0含商用/代理售卖面,署名按元数据(无格式时World Health Organization {YEAR} data.who.int, {ITEM_NAME} [{ITEM_TYPE}]. {URL} (Accessed on {ACCESS DATE})),禁去匿名化/篡改误表,不暗示背书,WHO名称徽标须事先书面批准,第三方署名集不在条款覆盖内须向原源取许可,逐集核例外;出版物面CC BY-NC-SA 3.0 IGO非商用与数据集面分开不混判;API条款明示允许,按指标截面取不整库下载。GBD面许可半过——非商用免费面过(文本图CC BY-NC-ND 4.0/可下载数据FREE-OF-CHARGE NON-COMMERCIAL USER AGREEMENT),商用组织须联系IHME取得访问下载许可无公开标价询价制,母舰代理/API售卖属商用停门外涉钱升James,两面不得互冒充',
  paidGate: '付费门停门外:GBD商用许可未询价未申请,未放行不抓不入商用湖,非商用研究面不冒充商用面;WHO数据集面无付费面但逐集例外与第三方集许可未核清前不承诺再分发;涉GBD询价与商用许可升James、许可口径与登记序升指挥官',
  sameSourceNote: '同源与冒充禁令:WHO与GBD同属锁一双本体不互为三腿,输入部分重叠半独立明示;wb多转引WHO仅预期寿命一条残段不冒充独立锁二;DALY=YLL+YLD恒等与病种加总只抓口径混装/加总造假,恒等成立不证明数真;年龄标化率与粗率未声明不可判,headline排名不进恒等不入湖;卫生支出份额和=100只判结构,支出不冒充效果,支出单位冒充负担单位即混装;年龄结构痕迹只在声明滞后窗内判方向,治疗进步可对冲老龄化反向点名深挖不平均,痕迹等量冒充即判分歧,单国段不冒充全球;GBD轮次版次须钉(GBD 2023于2025发布/GHDx面GBD 2021页仍在)轮次修订成列不混排,ICD编码版次口径未定版',
  locks: [
    { name: '锁一·法理原始',
      have: '双本体许可实查在册:WHO数据集条款页+GHO FAQ官方直读(2026-12-22,CC BY 4.0数据集面/API明示允许/不建议整库下载);GBD IHME条款官方直读(2026-12-22,非商用免费面过/商用询价制停门外);负担恒等判定已建测24/0(DALY恒等/病种加总/标化口径未声明不可判,恒等相对容差0.001示例待定版)',
      missing: 'WHO原始表本体未首抓未登记(分国卫生指标全表+指标截面清单未钉);逐集许可例外与第三方署名集未逐集核;sourceId/端点截面/versionPin(估计修订版次)/署名串未定版;GBD病种负担全序未登记,商用许可未询价未申请,轮次版次钉与ICD编码版次口径未定版',
      officialSource: 'WHO data.who.int数据集条款页+GHO FAQ(2026-12-22官方直读);IHME healthdata.org条款页(2026-12-22官方直读)',
      ruler: '指挥官(WHO本体一先行登记/首抓试点放行+指标截面与署名版本钉+逐集例外核查口径);GBD商用询价涉钱升James',
      firstStep: '先裁WHO本体一登记:落sourceId+逐名指标截面+逐集许可例外核查+钉估计修订版次与署名串,放行后按指标截面首抓一版跑DALY恒等与标化口径复算;GBD面裁前不抓不入商用湖' },
    { name: '锁二·容器对照',
      have: '残段在册:wb预期寿命一条残段(真盘incomplete缺vintage/referenceYear/coverage/unit);支出结构判定已建测(政府/自付/预付私人/外部四份额和=100与人均分母复算,份额和容差0.1pp示例待定版);WHO与GBD半独立关系已标注',
      missing: '世行健康/卫生支出结构全表未登记未首抓,全球段落点未裁;wb转引WHO同源折扣未登记,真独立对照腿未点名;残段四缺(vintage/referenceYear/coverage/unit)未补;支出参考年与负担参考年对齐口径未定版;覆盖范围声明未落格',
      officialSource: 'World Bank健康指标与卫生支出结构面(残段在册,全表待登记时逐名钉官方页);真独立腿待点名实查不编造',
      ruler: '指挥官(wb全球健康段落点+真独立腿点名+对齐口径与容差定版);对照面涉付费升James',
      firstStep: '先裁wb全球健康段落点并补残段四缺,点名一真独立对照面实查许可(只查不抓),放行后首抓支出结构一版跑份额恒等与人均分母复算' },
    { name: '锁三·物理痕迹',
      have: '痕迹构成在册:第10类人口年龄结构(65+占比)与病种负担方向勾稽判定已建测(声明滞后窗内只判方向,反向点名不平均,覆盖不一致不可判);WPP锁一许可已过使分母面推进一格(cat10复核在册)',
      missing: '年龄层截面未登记未首抓,待第10类登记接入;滞后窗长度未定版;负担参考年与年龄痕迹年对齐口径未落格;勾稽未在真数上跑;覆盖范围声明未落格(单国段不冒充全球)',
      officialSource: '第10类人口面(WPP,cat10复核在册);年龄层截面待cat10登记后接入',
      ruler: '指挥官(滞后窗定版+年龄层截面登记与接入序);痕迹面涉付费升James',
      firstStep: '先定版滞后窗与对齐口径,cat10年龄层截面登记后只出老龄化方向vs负担方向勾稽清单并标滞后年,反向逐名深挖,不冒充等量因果' },
  ],
  realRun: { present: real.present, verdict: real.verdict, lockLevel: real.lockLevel, biteState: real.bite.state, gaps: real.gaps, category: CATEGORY.name },
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(b) {
  const errs = [];
  if (b.cat !== 8) errs.push('cat');
  if (!Array.isArray(b.locks) || b.locks.length !== 3) errs.push('locks');
  else for (const l of b.locks) for (const k of ['name','have','missing','officialSource','ruler','firstStep'])
    if (!l[k] || typeof l[k] !== 'string') errs.push(`${l.name||'?'}:${k}`);
  if (!/CC BY 4\.0/.test(b.licenceGate||'') || !/CC BY-NC-SA 3\.0 IGO/.test(b.licenceGate||'') || !/许可半过/.test(b.licenceGate||'') || !/升James/.test(b.licenceGate||'')) errs.push('licenceGate');
  if (!/停门外/.test(b.paidGate||'') || !/升James/.test(b.paidGate||'')) errs.push('paidGate');
  if (!/不互为三腿/.test(b.sameSourceNote||'') || !/不冒充独立锁二/.test(b.sameSourceNote||'') || !/恒等成立不证明数真/.test(b.sameSourceNote||'') || !/支出不冒充效果/.test(b.sameSourceNote||'') || !/headline排名不进恒等不入湖/.test(b.sameSourceNote||'')) errs.push('sameSourceNote');
  if (!b.realRun || b.realRun.verdict !== 'pending' || typeof b.realRun.present !== 'number') errs.push('realRun');
  if (b.completeLocks !== '0/17') errs.push('completeLocks');
  if (b.registration !== '0/83') errs.push('registration');
  if (b.captureAllowed !== false) errs.push('captureAllowed');
  if (b.registered !== false) errs.push('registered');
  if (b.paid !== false) errs.push('paid');
  if (b.executed !== false) errs.push('executed');
  if (b.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(b);
  if (/三锁齐|已首抓|已登记|已锁定|许可全过|商用已过|排名入湖/.test(text.replace(/未首抓|未登记|不冒充|不入湖/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(REVIEW);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 8, locks: REVIEW.locks.map(l => l.name), realRun: REVIEW.realRun, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
