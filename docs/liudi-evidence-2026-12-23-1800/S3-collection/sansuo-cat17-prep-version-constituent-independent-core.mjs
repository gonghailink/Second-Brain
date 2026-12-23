// S3 第17类治理 WGI 备料包 (2026-12-23) 承cat17三锁破局包(3/6)锁一第一步+锁二降格
// 接口卡五栏:
//  输入: cat17破局包真调用对版,只读本地;不首抓不注册不付费
//  输出: 版次钉法/构成源分开登记草案/真独立腿候选清单三件备料;商业源升James写死
//  字段: cat,versionPin{rules,fields},constituentDraft[5]{name,layer,licence,draftStatus,ruler,note},independentCandidates[]{name,face,independenceCheck,licenceState,ruler},completeLocks,registration,captureAllowed,registered,paid,executed,ruling
//  错误态: CCBY冒充构成源可转售/FIWS&P冒充真独立/候选冒充已点名已独立/混版拼接/商业不升James/自报登记首抓定版 整拒
//  验收数: verify全绿;cat=17;构成源草案5行;候选全待点名;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { BREAKTHROUGH, validate as validateBreakthrough } from './sansuo-cat17-wgi-three-lock-breakthrough-core.mjs';

export const PREP = {
  cat: 17, name: '治理 WGI 备料包',
  upstream: { score: BREAKTHROUGH.score, locks: BREAKTHROUGH.locks.map(l => l.name), upstreamValid: validateBreakthrough(BREAKTHROUGH).length === 0 },
  versionPin: {
    note: 'WGI每年更新取代旧版、历史跨版次可修订(破局包锁一在册);版次不钉,跨年变化分不清真变还是修订',
    fields: ['发布版次年','抓取日','源文件哈希','行数','六维估计值','标准误','nsource','90%CI'],
    rules: [
      '一版一钉:发布版次年+抓取日+源文件哈希+行数四件同钉,缺一不入登记草案',
      '同版同抓:六维VA/PV/GE/RQ/RL/CC估计值+标准误+nsource+90%CI须同版次同抓取批次,禁跨版拼格',
      '禁混版拼接:历史序只在同一发布版次内连,新版发布后整序换版重钉,旧版归档双存不覆盖',
      '修订留痕:同一年份数值跨版次有变,逐格记旧值新值版次,不静默改历史',
      '真变判定提案:同版内变化超标准误才判真变,未超标噪声内;六维不平均;口径待指挥官定版',
      '署名随行:世行及提供方署名+版次标签逐格随行,CC BY 4.0只覆盖世行聚合表',
    ],
    ruler: '指挥官(版次钉法+噪声线定版+首抓放行时点)',
  },
  constituentDraft: [
    { name: '世行WGI聚合表(六维)', layer: '聚合层', licence: 'CC BY 4.0含商用,署名世行及提供方(官方条款直读在册)', draftStatus: 'draft-registerable-pending-ruling', ruler: '指挥官', note: '唯一可进登记草案面;草案≠已登记,首抓放行后按版次钉法抓一版' },
    { name: 'Freedom House FIW', layer: '构成源', licence: '商用停门外', draftStatus: 'draft-constituent-contrast-only', ruler: '指挥官(降格对照);商用涉钱升James', note: 'WGI 35构成源之一,同源禁充独立腿;只出分歧清单不判独立咬合' },
    { name: 'S&P Global(评级面)', layer: '构成源', licence: 'cat2评级许可停门外', draftStatus: 'draft-constituent-discounted', ruler: '指挥官(痕迹选源);许可购买升James', note: '同为构成源,评级痕迹独立性打折;公开方向符号勾稽须标折扣' },
    { name: 'EIU/PRS等商业构成源', layer: '构成源-商业', licence: '原始数据须购买,停门外', draftStatus: 'outside-gate-not-registered', ruler: '升James', note: 'CC BY不覆盖其原始数据,不抓不买不转售;登记草案只记例外存在,不记原始值' },
    { name: '其余公开构成源', layer: '构成源-待核', licence: '逐源许可未核', draftStatus: 'draft-pending-per-source-check', ruler: '指挥官(逐源核查序)', note: '35构成源名单逐源核许可面,未核不冒充可用;核完一源登记一源' },
  ],
  independentCandidates: [
    { name: '官方行政记录面(法院/注册/许可办理时长等)', face: '客观行政记录', independenceCheck: '须逐项核对不在WGI 35构成源名单内,核前不算独立', licenceState: '逐国官方面待核', ruler: '指挥官点名;涉付费升James' },
    { name: '官方审计/财政公开面', face: '客观财政记录', independenceCheck: '同上逐项核构成源名单+与GE/CC维同源性复核', licenceState: '待核', ruler: '指挥官点名;涉付费升James' },
    { name: '官方选举结果面', face: '客观选举记录', independenceCheck: '同上核构成源名单;与VA维感知面分开,只判方向不换算', licenceState: '待核', ruler: '指挥官点名;涉付费升James' },
    { name: '海关/税务行政面', face: '客观行政记录', independenceCheck: '同上核构成源名单;聚合口径与RQ/RL维映射带待建', licenceState: '待核', ruler: '指挥官点名;涉付费升James' },
  ],
  candidateNote: '候选清单≠已点名≠已独立≠可入锁;真独立腿须指挥官点名+构成源名单逐项核完+许可面核完,三件齐才建映射落格。感知测度非实测,客观面是补位不是替代六维。',
  completeLocks: '0/17', registration: '0/83',
  captureAllowed: false, registered: false, paid: false, executed: false, ruling: null,
};
export function validate(p) {
  const errs = [];
  if (p.cat !== 17) errs.push('cat');
  if (!p.upstream?.upstreamValid) errs.push('upstream');
  if (!Array.isArray(p.versionPin?.rules) || p.versionPin.rules.length < 6) errs.push('versionPin.rules');
  if (!Array.isArray(p.versionPin?.fields) || p.versionPin.fields.length < 8) errs.push('versionPin.fields');
  const vp = JSON.stringify(p.versionPin || {});
  if (!/禁混版/.test(vp) || !/标准误/.test(vp) || !/只覆盖世行聚合表/.test(vp)) errs.push('versionPin.content');
  if (!Array.isArray(p.constituentDraft) || p.constituentDraft.length !== 5) errs.push('constituentDraft');
  else for (const r of p.constituentDraft) {
    for (const k of ['name','layer','licence','draftStatus','ruler','note']) if (!r[k]) errs.push(`${r.name||'?'}:${k}`);
    if (/商业/.test(r.layer) && !/升James/.test(r.ruler)) errs.push(`${r.name}:commercial-ruler`);
    if (/Freedom|S&P/.test(r.name) && !/构成源/.test(r.layer)) errs.push(`${r.name}:layer`);
  }
  if (!Array.isArray(p.independentCandidates) || p.independentCandidates.length < 3) errs.push('candidates');
  else for (const c of p.independentCandidates) {
    for (const k of ['name','face','independenceCheck','licenceState','ruler']) if (!c[k]) errs.push(`${c.name||'?'}:${k}`);
    if (!/构成源/.test(c.independenceCheck)) errs.push(`${c.name}:independenceCheck`);
    if (!/指挥官点名/.test(c.ruler)) errs.push(`${c.name}:ruler`);
  }
  if (!/≠已点名/.test(p.candidateNote || '')) errs.push('candidateNote');
  if (p.completeLocks !== '0/17') errs.push('completeLocks');
  if (p.registration !== '0/83') errs.push('registration');
  for (const k of ['captureAllowed','registered','paid','executed']) if (p[k] !== false) errs.push(k);
  if (p.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(p);
  if (/三锁齐|已首抓|已登记|真独立腿已配|构成源可转售/.test(text.replace(/草案≠已登记|不转售|≠已独立|未登记/g, ''))) errs.push('exaggerate');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const errs = validate(PREP);
  console.log(JSON.stringify({ ok: errs.length === 0, cat: 17, constituentRows: PREP.constituentDraft.length, candidates: PREP.independentCandidates.length, completeLocks: '0/17', errs }));
  process.exit(errs.length ? 1 : 0);
}
