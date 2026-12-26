// 意义引擎自动化合取谬误口径 · 真接线新功能片 (liudi-new-s5w233-1225, 2026-12-25)
//
// 管"细节越具体概率只会越低":与基率/可得性/锚定分工——基率管
// 先验有多常见,可得性管凭回忆估频率偏没偏,锚定管起点拖没拖住
// 终估;本片管合取(conjunction)本身:P(A∧B) 恒不大于任一单件
// P(A)、P(B),细节加得再像、故事讲得再顺,合取概率也不许反超
// 最稀有的那一件,反超就是合取谬误(琳达问题)。
// - 构成件必须齐且有据:合取至少两件,每件概率注入且带证据
//   引用;缺概率判 probabilities-missing,不拿叙事生动程度垫
//   概率;无证据判 constituent-unproven,不采信;概率越界
//   [0,1]、构成件重复 eventId 直接抛。单件不冒充合取,判
//   incomplete 不垫第二件。
// - 上界逐件重算:min(构成概率) 是合取硬上界,声明合取超上界
//   加容忍带判 conjunction-fallacy 并报超出量(detailPremium),
//   细节溢价露出不藏;容忍带必须注入,未注入判
//   tolerance-not-injected,不拿默认容忍冒充已定;无声明合取
//   只报上下界不冒充已核对。
// - 下界用 Fréchet 界:max(0, Σp-(n-1)) 是合取硬下界,声明
//   低于下界减容忍带判 below-frechet-lower——再怎么负相关
//   也低不过这条线,低了是算式错不是保守。
// - 独立性不许默认:声称构成件独立须带独立性证据引用,无证据
//   判 independence-unproven,不拿连乘积冒充合取;有证据才
//   重算连乘积 ∏p,声明与连乘积差超容忍带判
//   product-mismatch。未声称独立时连乘积只登记为参考值
//   (independenceProduct),不作判定依据——相关性未知时只有
//   Fréchet 上下界是硬的。
// - 退化构成:任一构成概率为 0 时合取恒 0、为 1 时该件不
//   收紧上界,逐件登记 zeroConstituents/oneConstituents 露出,
//   不拿退化件冒充细节收紧。
// - 破例唯指挥官:谬误/破界/乘积不符/独立未证仍要采用声明
//   合取须指挥官批准并露出 override-used,自批不采信。运行
//   须会员开关;法律保留恒 held-legal。摘要变更 compromised
//   优先一切;覆盖分母未注入恒 null。一律抽象占比,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireConjunctionConstituent {
  eventId: string;
  probability?: number;
  evidenceRef?: string;
}

export interface AutoAcquireConjunctionCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  constituents: AutoAcquireConjunctionConstituent[];
  claimedConjunction?: number;
  independenceClaimed?: boolean;
  independenceEvidenceRef?: string;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireConjunctionConfig {
  toleranceShare?: number;
  expectedJobs?: number;
}

export type AutoAcquireConjunctionVerdict =
  | 'conjunction-valid'
  | 'conjunction-fallacy'
  | 'below-frechet-lower'
  | 'product-mismatch'
  | 'independence-unproven'
  | 'probabilities-missing'
  | 'constituent-unproven'
  | 'tolerance-not-injected'
  | 'incomplete'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireConjunctionResult {
  jobId: string;
  verdict: AutoAcquireConjunctionVerdict;
  constituentCount: number;
  upperBound: number | null;
  lowerBound: number | null;
  independenceProduct: number | null;
  claimedConjunction: number | null;
  detailPremium: number | null;
  productDeviation: number | null;
  rarestEventId: string | null;
  zeroConstituents: string[];
  oneConstituents: string[];
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireConjunctionSummary {
  jobs: number;
  valid: number;
  fallacies: number;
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
function rate(v: number | undefined, name: string): void {
  if (v === undefined) return;
  num(v, name);
  if (v < 0 || v > 1) bad(`${name} 越界[0,1]`);
}
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireConjunction(
  c: AutoAcquireConjunctionCase,
  config: AutoAcquireConjunctionConfig = {},
  enabled = false,
): AutoAcquireConjunctionResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (!Array.isArray(c.constituents)) bad('constituents 须为数组');
  for (const ref of [c.overrideApprovalRef, c.independenceEvidenceRef]) {
    if (ref && FORBIDDEN.test(ref)) bad('凭证字段恒挡');
  }
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  if (config.toleranceShare !== undefined && config.toleranceShare < 0) bad('toleranceShare 不得为负');
  rate(c.claimedConjunction, 'claimedConjunction');
  const seen = new Set<string>();
  for (const e of c.constituents) {
    if (!e.eventId) bad('构成件 eventId 必填');
    if (seen.has(e.eventId)) bad(`构成件重复 ${e.eventId}`);
    seen.add(e.eventId);
    rate(e.probability, `constituent ${e.eventId} probability`);
    if (e.evidenceRef && FORBIDDEN.test(e.evidenceRef)) bad('凭证字段恒挡');
  }

  const reasons: string[] = [];
  const probs = c.constituents.map((e) => e.probability);
  const allProbs = c.constituents.length >= 2 && probs.every((p) => p !== undefined);
  const upperBound = allProbs ? Math.min(...(probs as number[])) : null;
  const lowerBound = allProbs
    ? Math.max(0, (probs as number[]).reduce((a, b) => a + b, 0) - (probs.length - 1))
    : null;
  const independenceProduct = allProbs
    ? (probs as number[]).reduce((a, b) => a * b, 1)
    : null;
  const rarest = allProbs
    ? c.constituents.reduce((m, e) => ((e.probability as number) < (m.probability as number) ? e : m))
    : null;
  const zeroConstituents = c.constituents.filter((e) => e.probability === 0).map((e) => e.eventId);
  const oneConstituents = c.constituents.filter((e) => e.probability === 1).map((e) => e.eventId);
  const detailPremium = c.claimedConjunction !== undefined && upperBound !== null
    ? c.claimedConjunction - upperBound : null;
  const productDeviation = c.claimedConjunction !== undefined && independenceProduct !== null
    ? c.claimedConjunction - independenceProduct : null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const tol = config.toleranceShare;
  const fallacy = detailPremium !== null && tol !== undefined && detailPremium > tol;
  const belowLower = c.claimedConjunction !== undefined && lowerBound !== null
    && tol !== undefined && c.claimedConjunction < lowerBound - tol;
  const productMismatch = Boolean(c.independenceClaimed && c.independenceEvidenceRef)
    && productDeviation !== null && tol !== undefined && Math.abs(productDeviation) > tol;

  let verdict: AutoAcquireConjunctionVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (c.constituents.length < 2) {
    verdict = 'incomplete';
    reasons.push(`构成件 ${c.constituents.length} 件,单件不冒充合取,不垫第二件`);
  } else if (!allProbs) {
    verdict = 'probabilities-missing';
    const missing = c.constituents.filter((e) => e.probability === undefined).map((e) => e.eventId);
    reasons.push(`构成概率未齐 ${missing.join('/')},不拿叙事生动程度垫概率`);
  } else if (c.constituents.some((e) => !e.evidenceRef)) {
    verdict = 'constituent-unproven';
    const unproven = c.constituents.filter((e) => !e.evidenceRef).map((e) => e.eventId);
    reasons.push(`构成概率无证据引用 ${unproven.join('/')},不采信`);
  } else if (c.claimedConjunction !== undefined && tol === undefined) {
    verdict = 'tolerance-not-injected';
    reasons.push('容忍带未注入,不拿默认容忍冒充已定');
  } else if (fallacy && !overrideUsed) {
    verdict = 'conjunction-fallacy';
    reasons.push(`声明合取 ${c.claimedConjunction} 超最稀有构成件 ${rarest?.eventId} 的上界 ${upperBound},细节溢价 ${detailPremium},细节再像概率也不许反超单件`);
  } else if (belowLower && !overrideUsed) {
    verdict = 'below-frechet-lower';
    reasons.push(`声明合取 ${c.claimedConjunction} 低于 Fréchet 下界 ${lowerBound},再负相关也低不过这条线`);
  } else if (c.independenceClaimed && !c.independenceEvidenceRef && !overrideUsed) {
    verdict = 'independence-unproven';
    reasons.push(`声称构成件独立却无独立性证据,不拿连乘积 ${independenceProduct} 冒充合取,相关未知时只有上下界 [${lowerBound}, ${upperBound}] 是硬的`);
  } else if (productMismatch && !overrideUsed) {
    verdict = 'product-mismatch';
    reasons.push(`独立有据时合取应为连乘积 ${independenceProduct},声明 ${c.claimedConjunction} 差 ${productDeviation} 超容忍带 ${tol}`);
  } else {
    verdict = 'conjunction-valid';
    reasons.push(overrideUsed && (fallacy || belowLower || productMismatch
      || (c.independenceClaimed && !c.independenceEvidenceRef))
      ? '经指挥官破例采用声明合取,不冒充合取已合规'
      : c.claimedConjunction === undefined
        ? `合取硬界 [${lowerBound}, ${upperBound}],无声明合取只报界不冒充已核对`
        : `声明合取 ${c.claimedConjunction} 在硬界 [${lowerBound}, ${upperBound}] 内${c.independenceClaimed ? `且与连乘积 ${independenceProduct} 差 ${productDeviation} 在容忍带内` : ',未声称独立不以连乘积判定'}`);
    if (zeroConstituents.length) reasons.push(`零概率构成件 ${zeroConstituents.join('/')} 使合取恒0`);
    if (oneConstituents.length) reasons.push(`概率1构成件 ${oneConstituents.join('/')} 不收紧上界,不冒充细节收紧`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'conjunction-valid';
  return {
    jobId: c.jobId, verdict,
    constituentCount: c.constituents.length,
    upperBound, lowerBound, independenceProduct,
    claimedConjunction: c.claimedConjunction ?? null,
    detailPremium, productDeviation,
    rarestEventId: rarest?.eventId ?? null,
    zeroConstituents, oneConstituents,
    overrideUsed, estimateAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireConjunction(
  cases: AutoAcquireConjunctionCase[],
  config: AutoAcquireConjunctionConfig = {},
  enabled = false,
): AutoAcquireConjunctionSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireConjunction(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.upperBound}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    valid: results.filter((r) => r.verdict === 'conjunction-valid').length,
    fallacies: results.filter((r) => r.verdict === 'conjunction-fallacy').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireConjunctionEstimateAllowed(
  c: AutoAcquireConjunctionCase,
  config: AutoAcquireConjunctionConfig = {},
  enabled = false,
): AutoAcquireConjunctionResult {
  const r = evaluateAutoAcquireConjunction(c, config, enabled);
  if (!r.estimateAllowed) bad(`合取判定 ${r.verdict} 不许采用声明合取`);
  return r;
}
