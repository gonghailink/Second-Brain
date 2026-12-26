// 意义引擎自动化损失厌恶口径 · 真接线新功能片 (liudi-new-s5w243-1225, 2026-12-25)
//
// 管"怕亏不许冒充算过账":与框架效应/过度自信/沉没成本分工——
// 框架效应管同一结果换说法选择翻转,过度自信管自信与命中对不上,
// 沉没成本管已投入不可回收还往里投;本片管损失厌恶
// (loss aversion)本身——等量损失的痛感大于等量收益的快感,
// 于是正期望的对等赌局被拒、放弃已有之物要价远高于取得它愿付价。
// 怕亏本身不是错(风险厌恶/流动性约束都可正当拒赌),错在把
// 怕亏包装成期望为负,或 λ 大到把一切正期望机会系统性挡在门外
// 还不自知。两本账分开记,不互冲:
// - 赌局账逐件重算:每条对等概率(50/50)赌局带收益量 gain、
//   损失量 loss 与接受与否。拒绝 gain/loss=r 的赌局意味着
//   损失权重 λ>r,接受意味着 λ≤r;全部赌局夹出 λ 区间
//   [拒绝比最大值, 接受比最小值]。下界超注入上限判
//   loss-averse 并报下界;下界≥上界判 inconsistent-threshold
//   (同一 λ 解释不了全部选择,别硬凑一个数);上界<1-容忍带
//   判 gain-seeking(等量损失反而不怕,如实登记不藏)。
//   期望值逐件登记:拒绝正期望赌局逐件点名,不许声称"期望
//   为负所以拒"而重算期望为正——声明期望符号与重算不符
//   判 claim-mismatch。
// - WTA/WTP 账单列:同一资产愿付价 wtp 与放弃要价 wta 逐件
//   登记比值 wta/wtp,几何均值汇总;比值超注入上限判
//   wta-wtp-gap(禀赋效应露出)。未报只登记不判定,不拿赌局账
//   冒充估值账,也不拿估值账冲抵赌局账。
// - 参考点必须封存:损失是相对参考点而言的,每条赌局/估值须
//   带 referenceRef 指明参考点(现状/目标/买入价),缺失判
//   reference-unproven——没有参考点,"损失"无从谈起,不许事后
//   挑一个参考点把收益说成损失。证据引用缺失同样判
//   reference-unproven,自报选择不冒充实测选择。
// - 门槛必须注入:λ 上限、WTA/WTP 比上限、容忍带、样本下限
//   任一未注入判 threshold-not-injected,不垫默认(文献 λ≈2
//   是别人的数,不是本队门槛)。样本低于下限判
//   insufficient-sample,几条全拒不冒充 λ 已测准。无赌局无
//   估值判 unknown-no-evidence。声明 λ 与区间不符(声明值
//   落在区间外)判 claim-mismatch。
// - 破例唯指挥官:λ 超限仍要采用该决策口径须指挥官批准并
//   露出 override-used,自批不采信。运行须会员开关;法律保留
//   恒 held-legal。摘要变更 compromised 优先一切;覆盖分母
//   未注入恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireLossAversionGamble {
  gain: number;
  loss: number;
  accepted: boolean;
  referenceRef?: string;
  evidenceRef?: string;
  claimedExpectedSign?: 'positive' | 'negative' | 'zero';
}

export interface AutoAcquireLossAversionValuation {
  wtp: number;
  wta: number;
  referenceRef?: string;
  evidenceRef?: string;
}

export interface AutoAcquireLossAversionCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  gambles?: AutoAcquireLossAversionGamble[];
  valuations?: AutoAcquireLossAversionValuation[];
  claimedLambda?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireLossAversionConfig {
  maxLambda?: number;
  maxWtaWtpRatio?: number;
  tolerance?: number;
  minTrials?: number;
  expectedJobs?: number;
}

export type AutoAcquireLossAversionVerdict =
  | 'balanced'
  | 'loss-averse'
  | 'gain-seeking'
  | 'wta-wtp-gap'
  | 'inconsistent-threshold'
  | 'claim-mismatch'
  | 'reference-unproven'
  | 'insufficient-sample'
  | 'threshold-not-injected'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireLossAversionResult {
  jobId: string;
  verdict: AutoAcquireLossAversionVerdict;
  gambles: number;
  lambdaLowerBound: number | null;
  lambdaUpperBound: number | null;
  rejectedPositiveEv: number;
  valuationCount: number;
  wtaWtpRatio: number | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireLossAversionSummary {
  jobs: number;
  valid: number;
  lossAverse: number;
  coverageRatio: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  duplicateAssets: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST = /^[0-9a-f]{64}$/i;
const FORBIDDEN = /credential|secret|password|api[_-]?key|token/i;

function bad(msg: string): never { throw new Error(msg); }
function num(v: unknown, name: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) bad(`${name} 非有限数`);
  return v;
}
function positive(v: number, name: string): number {
  num(v, name);
  if (v <= 0) bad(`${name} 须为正数`);
  return v;
}
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireLossAversion(
  c: AutoAcquireLossAversionCase,
  config: AutoAcquireLossAversionConfig = {},
  enabled = false,
): AutoAcquireLossAversionResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (config.maxLambda !== undefined) positive(config.maxLambda, 'maxLambda');
  if (config.maxWtaWtpRatio !== undefined) positive(config.maxWtaWtpRatio, 'maxWtaWtpRatio');
  if (config.tolerance !== undefined) {
    num(config.tolerance, 'tolerance');
    if (config.tolerance < 0 || config.tolerance > 1) bad('tolerance 须在0..1');
  }
  if (config.minTrials !== undefined) {
    num(config.minTrials, 'minTrials');
    if (!Number.isInteger(config.minTrials) || config.minTrials < 1) bad('minTrials 须正整数');
  }
  if (config.expectedJobs !== undefined) num(config.expectedJobs, 'expectedJobs');
  const gambles = c.gambles ?? [];
  const valuations = c.valuations ?? [];
  for (const g of gambles) {
    positive(g.gain, 'gain');
    positive(g.loss, 'loss');
    if (typeof g.accepted !== 'boolean') bad('accepted 须布尔');
    if (g.claimedExpectedSign !== undefined
      && !['positive', 'negative', 'zero'].includes(g.claimedExpectedSign)) {
      bad('claimedExpectedSign 非法');
    }
    for (const ref of [g.referenceRef, g.evidenceRef]) {
      if (ref && FORBIDDEN.test(ref)) bad('凭证字段恒挡');
    }
  }
  for (const v of valuations) {
    positive(v.wtp, 'wtp');
    positive(v.wta, 'wta');
    for (const ref of [v.referenceRef, v.evidenceRef]) {
      if (ref && FORBIDDEN.test(ref)) bad('凭证字段恒挡');
    }
  }
  if (c.claimedLambda !== undefined) positive(c.claimedLambda, 'claimedLambda');

  const reasons: string[] = [];
  const n = gambles.length;
  const rejectedRatios = gambles.filter((g) => !g.accepted).map((g) => g.gain / g.loss);
  const acceptedRatios = gambles.filter((g) => g.accepted).map((g) => g.gain / g.loss);
  const lambdaLowerBound = rejectedRatios.length ? Math.max(...rejectedRatios) : null;
  const lambdaUpperBound = acceptedRatios.length ? Math.min(...acceptedRatios) : null;
  const rejectedPositiveEv = gambles.filter((g) => !g.accepted && g.gain > g.loss).length;
  const m = valuations.length;
  const wtaWtpRatio = m
    ? Math.exp(valuations.reduce((s, v) => s + Math.log(v.wta / v.wtp), 0) / m)
    : null;
  const unproven = gambles.some((g) => !g.referenceRef || !g.evidenceRef)
    || valuations.some((v) => !v.referenceRef || !v.evidenceRef);
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const tol = config.tolerance;
  const evSignMismatch = gambles.some((g) => {
    if (g.claimedExpectedSign === undefined) return false;
    const ev = (g.gain - g.loss) / 2;
    const sign = ev > 0 ? 'positive' : ev < 0 ? 'negative' : 'zero';
    return sign !== g.claimedExpectedSign;
  });
  const lambdaClaimMismatch = c.claimedLambda !== undefined && (
    (lambdaLowerBound !== null && c.claimedLambda <= lambdaLowerBound)
    || (lambdaUpperBound !== null && c.claimedLambda > lambdaUpperBound));
  const inconsistent = lambdaLowerBound !== null && lambdaUpperBound !== null
    && lambdaLowerBound >= lambdaUpperBound;

  let verdict: AutoAcquireLossAversionVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (n === 0 && m === 0) {
    verdict = 'unknown-no-evidence';
    reasons.push('赌局/估值全无,损失厌恶无从判读,不垫数');
  } else if (unproven) {
    verdict = 'reference-unproven';
    reasons.push('赌局或估值缺参考点/证据引用,没有参考点"损失"无从谈起,不许事后挑参考点把收益说成损失');
  } else if (config.maxLambda === undefined || config.maxWtaWtpRatio === undefined
    || tol === undefined || config.minTrials === undefined) {
    verdict = 'threshold-not-injected';
    reasons.push('λ上限/WTA-WTP比上限/容忍带/样本下限未注入齐,不拿文献λ≈2冒充本队门槛');
  } else if ((n > 0 && n < config.minTrials) || (m > 0 && m < config.minTrials)) {
    verdict = 'insufficient-sample';
    reasons.push(`赌局 ${n} 条/估值 ${m} 条低于样本下限 ${config.minTrials},几条全拒不冒充λ已测准`);
  } else if ((evSignMismatch || lambdaClaimMismatch) && !overrideUsed) {
    verdict = 'claim-mismatch';
    reasons.push(evSignMismatch
      ? '声明期望符号与重算(50/50期望=(gain-loss)/2)不符,怕亏不许包装成期望为负'
      : `声明λ ${c.claimedLambda} 落在重算区间(${lambdaLowerBound}, ${lambdaUpperBound}]之外,不许挑好看的数报`);
  } else if (inconsistent && !overrideUsed) {
    verdict = 'inconsistent-threshold';
    reasons.push(`拒绝比下界 ${lambdaLowerBound} 不低于接受比上界 ${lambdaUpperBound},同一λ解释不了全部选择,别硬凑一个数`);
  } else if (lambdaLowerBound !== null && lambdaLowerBound > config.maxLambda && !overrideUsed) {
    verdict = 'loss-averse';
    reasons.push(`拒绝gain/loss=${lambdaLowerBound}的对等赌局意味着λ>${lambdaLowerBound},超注入上限 ${config.maxLambda};其中拒绝正期望赌局 ${rejectedPositiveEv} 条,怕亏把正期望机会系统性挡在门外须自知`);
  } else if (wtaWtpRatio !== null && wtaWtpRatio > config.maxWtaWtpRatio && !overrideUsed) {
    verdict = 'wta-wtp-gap';
    reasons.push(`WTA/WTP几何均值比 ${wtaWtpRatio} 超注入上限 ${config.maxWtaWtpRatio},放弃要价远高于取得愿付价,禀赋效应露出`);
  } else if (lambdaUpperBound !== null && lambdaUpperBound < 1 - tol && !overrideUsed) {
    verdict = 'gain-seeking';
    reasons.push(`接受gain/loss=${lambdaUpperBound}的赌局意味着λ≤${lambdaUpperBound}<1,等量损失反而不怕,如实登记不藏`);
  } else {
    verdict = 'balanced';
    reasons.push(overrideUsed
      ? '经指挥官破例采用,不冒充损失厌恶判定已合规'
      : `λ区间(${lambdaLowerBound}, ${lambdaUpperBound}]未超上限 ${config.maxLambda},拒绝正期望赌局 ${rejectedPositiveEv} 条如实登记`);
    if (wtaWtpRatio !== null) reasons.push(`WTA/WTP比 ${wtaWtpRatio} 如实登记`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'balanced';
  return {
    jobId: c.jobId, verdict, gambles: n, lambdaLowerBound, lambdaUpperBound,
    rejectedPositiveEv, valuationCount: m, wtaWtpRatio, overrideUsed,
    estimateAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireLossAversion(
  cases: AutoAcquireLossAversionCase[],
  config: AutoAcquireLossAversionConfig = {},
  enabled = false,
): AutoAcquireLossAversionSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireLossAversion(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, k]) => k > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.lambdaLowerBound}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    valid: results.filter((r) => r.verdict === 'balanced').length,
    lossAverse: results.filter((r) => r.verdict === 'loss-averse').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireLossAversionEstimateAllowed(
  c: AutoAcquireLossAversionCase,
  config: AutoAcquireLossAversionConfig = {},
  enabled = false,
): AutoAcquireLossAversionResult {
  const r = evaluateAutoAcquireLossAversion(c, config, enabled);
  if (!r.estimateAllowed) bad(`损失厌恶判定 ${r.verdict} 不许采用估计`);
  return r;
}
