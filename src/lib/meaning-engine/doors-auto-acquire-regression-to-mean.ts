// 意义引擎自动化回归均值口径 · 真接线新功能片 (liudi-new-s5w234-1225, 2026-12-25)
//
// 管"极端之后自然往回走,不许冒充干预疗效":与合取/基率/可得性
// 分工——合取管细节越具体概率越低,基率管先验多常见,可得性管
// 凭回忆估频率偏没偏;本片管回归均值(regression to the mean)
// 本身:首测越极端,二测期望越往总体均值回,回多少由信度/相关
// rho 决定,期望二测 = 均值 + rho×(首测-均值)。极端差评后
// 表扬、极端好评后批评、处罚后变好,都可能只是回归,不是干预
// 起了作用。
// - 三数与总体参数必须齐且有据:总体均值/标准差、首测、二测
//   缺一判 incomplete,不拿样本印象垫总体;标准差非正直接抛。
//   rho 必须注入且带证据引用:缺 rho 判 reliability-missing,
//   不默认 rho=1(那等于断言毫无回归);无证据判
//   reliability-unproven 不采信;rho 越界 [0,1] 直接抛。
//   rho=1 期望二测等于首测、rho=0 期望全回均值,退化逐件
//   登记露出,不拿退化冒充测过回归。
// - 期望逐件重算:偏离 dev=首测-均值,z=dev/标准差判极端
//   程度;期望回归量 =(rho-1)×dev 恒朝均值方向;观测变化
//   =二测-首测,残差 =二测-期望二测。声明期望二测与重算
//   差超容忍带判 expected-mismatch——拿首测本身或均值本身
//   冒充期望(除非 rho 恰为 1/0)即点名。容忍带必须注入,
//   未注入判 tolerance-not-injected,不拿默认容忍冒充已定;
//   无声明只报期望与残差不冒充已核对。
// - 极端门槛注入才判定:extremeZThreshold 注入时 |z| 低于
//   门槛判 not-extreme——本来就不极端,谈不上回归,变化不许
//   借回归之名解释;未注入只登记 z 不判定,不垫门槛。
// - 疗效宣称须对照:声称干预造成改善,而残差在容忍带内
//   (观测变化被期望回归解释掉)且无对照组引用,判
//   causal-claim-unproven——回归解释得了的变化不许记干预
//   的功;有对照组引用才可谈残差归因,残差超容忍带且朝
//   改善方向只登记为待对照核验,不在本片判疗效成立。
//   二测反而远离均值(movedAway)逐件登记,不藏。
// - 破例唯指挥官:期望不符/疗效未证仍要采用声明须指挥官
//   批准并露出 override-used,自批不采信。运行须会员开关;
//   法律保留恒 held-legal。摘要变更 compromised 优先一切;
//   覆盖分母未注入恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireRegressionToMeanCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  populationMean?: number;
  populationSd?: number;
  firstValue?: number;
  secondValue?: number;
  reliability?: number;
  reliabilityEvidenceRef?: string;
  claimedExpectedSecond?: number;
  interventionClaimed?: boolean;
  controlGroupRef?: string;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireRegressionToMeanConfig {
  toleranceAbs?: number;
  extremeZThreshold?: number;
  expectedJobs?: number;
}

export type AutoAcquireRegressionToMeanVerdict =
  | 'regression-valid'
  | 'expected-mismatch'
  | 'causal-claim-unproven'
  | 'not-extreme'
  | 'reliability-missing'
  | 'reliability-unproven'
  | 'tolerance-not-injected'
  | 'incomplete'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireRegressionToMeanResult {
  jobId: string;
  verdict: AutoAcquireRegressionToMeanVerdict;
  deviation: number | null;
  zScore: number | null;
  expectedSecond: number | null;
  expectedRegression: number | null;
  observedChange: number | null;
  residual: number | null;
  claimedExpectedSecond: number | null;
  expectedDeviation: number | null;
  movedTowardMean: boolean | null;
  movedAway: boolean | null;
  degenerateReliability: 'full-regression' | 'no-regression' | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireRegressionToMeanSummary {
  jobs: number;
  valid: number;
  causalUnproven: number;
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
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireRegressionToMean(
  c: AutoAcquireRegressionToMeanCase,
  config: AutoAcquireRegressionToMeanConfig = {},
  enabled = false,
): AutoAcquireRegressionToMeanResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  for (const ref of [c.overrideApprovalRef, c.reliabilityEvidenceRef, c.controlGroupRef]) {
    if (ref && FORBIDDEN.test(ref)) bad('凭证字段恒挡');
  }
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  if (config.toleranceAbs !== undefined && config.toleranceAbs < 0) bad('toleranceAbs 不得为负');
  if (config.extremeZThreshold !== undefined && config.extremeZThreshold < 0) bad('extremeZThreshold 不得为负');
  for (const [name, v] of Object.entries({
    populationMean: c.populationMean, populationSd: c.populationSd,
    firstValue: c.firstValue, secondValue: c.secondValue,
    reliability: c.reliability, claimedExpectedSecond: c.claimedExpectedSecond,
  })) if (v !== undefined) num(v, name);
  if (c.populationSd !== undefined && c.populationSd <= 0) bad('populationSd 须为正');
  if (c.reliability !== undefined && (c.reliability < 0 || c.reliability > 1)) bad('reliability 越界[0,1]');

  const reasons: string[] = [];
  const core = c.populationMean !== undefined && c.populationSd !== undefined
    && c.firstValue !== undefined && c.secondValue !== undefined;
  const deviation = core ? (c.firstValue as number) - (c.populationMean as number) : null;
  const zScore = core ? (deviation as number) / (c.populationSd as number) : null;
  const hasRho = core && c.reliability !== undefined;
  const expectedSecond = hasRho
    ? (c.populationMean as number) + (c.reliability as number) * (deviation as number) : null;
  const expectedRegression = hasRho
    ? (expectedSecond as number) - (c.firstValue as number) : null;
  const observedChange = core ? (c.secondValue as number) - (c.firstValue as number) : null;
  const residual = hasRho ? (c.secondValue as number) - (expectedSecond as number) : null;
  const expectedDeviation = c.claimedExpectedSecond !== undefined && expectedSecond !== null
    ? c.claimedExpectedSecond - expectedSecond : null;
  const movedTowardMean = core && deviation !== 0
    ? Math.abs((c.secondValue as number) - (c.populationMean as number)) < Math.abs(deviation as number)
    : null;
  const movedAway = core && deviation !== 0
    ? Math.abs((c.secondValue as number) - (c.populationMean as number)) > Math.abs(deviation as number)
    : null;
  const degenerateReliability = c.reliability === 0 ? 'full-regression'
    : c.reliability === 1 ? 'no-regression' : null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const tol = config.toleranceAbs;
  const needsTol = c.claimedExpectedSecond !== undefined || Boolean(c.interventionClaimed);
  const expectedMismatch = expectedDeviation !== null && tol !== undefined
    && Math.abs(expectedDeviation) > tol;
  const notExtreme = zScore !== null && config.extremeZThreshold !== undefined
    && Math.abs(zScore) < config.extremeZThreshold;
  const causalUnproven = Boolean(c.interventionClaimed) && !c.controlGroupRef
    && residual !== null && tol !== undefined && Math.abs(residual) <= tol;

  let verdict: AutoAcquireRegressionToMeanVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (!core) {
    verdict = 'incomplete';
    const missing = (['populationMean', 'populationSd', 'firstValue', 'secondValue'] as const)
      .filter((k) => c[k] === undefined);
    reasons.push(`总体/两次测量未齐 ${missing.join('/')},不拿样本印象垫总体`);
  } else if (c.reliability === undefined) {
    verdict = 'reliability-missing';
    reasons.push('信度 rho 未注入,不默认 rho=1 断言毫无回归');
  } else if (!c.reliabilityEvidenceRef) {
    verdict = 'reliability-unproven';
    reasons.push(`信度 rho=${c.reliability} 无证据引用,不采信`);
  } else if (needsTol && tol === undefined) {
    verdict = 'tolerance-not-injected';
    reasons.push('容忍带未注入,不拿默认容忍冒充已定');
  } else if (notExtreme && !overrideUsed) {
    verdict = 'not-extreme';
    reasons.push(`首测 z=${zScore} 未达极端门槛 ${config.extremeZThreshold},本来就不极端,变化不许借回归之名解释`);
  } else if (expectedMismatch && !overrideUsed) {
    verdict = 'expected-mismatch';
    reasons.push(`声明期望二测 ${c.claimedExpectedSecond} 与重算 ${expectedSecond}(均值+rho×偏离)差 ${expectedDeviation} 超容忍带 ${tol},拿首测或均值本身冒充期望即点名`);
  } else if (causalUnproven && !overrideUsed) {
    verdict = 'causal-claim-unproven';
    reasons.push(`观测变化 ${observedChange} 被期望回归 ${expectedRegression} 解释,残差 ${residual} 在容忍带内且无对照组,回归解释得了的变化不许记干预的功`);
  } else {
    verdict = 'regression-valid';
    reasons.push(overrideUsed && (notExtreme || expectedMismatch || causalUnproven)
      ? '经指挥官破例采用声明,不冒充回归判定已合规'
      : `首测偏离 ${deviation}(z=${zScore}),期望二测 ${expectedSecond},期望回归 ${expectedRegression},观测变化 ${observedChange},残差 ${residual}${c.interventionClaimed
        ? (c.controlGroupRef
          ? ',有对照组引用,残差归因待对照核验,本片不判疗效成立'
          : ',残差超容忍带,干预宣称待对照核验,本片不判疗效成立')
        : ',无干预宣称只报期望与残差'}`);
    if (degenerateReliability) reasons.push(`信度退化 ${degenerateReliability},不冒充测过回归`);
    if (movedAway) reasons.push('二测反而远离均值,如实登记不藏');
    if (movedTowardMean) reasons.push('二测朝均值移动,与回归方向一致');
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'regression-valid';
  return {
    jobId: c.jobId, verdict,
    deviation, zScore, expectedSecond, expectedRegression,
    observedChange, residual,
    claimedExpectedSecond: c.claimedExpectedSecond ?? null,
    expectedDeviation, movedTowardMean, movedAway, degenerateReliability,
    overrideUsed, estimateAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireRegressionToMean(
  cases: AutoAcquireRegressionToMeanCase[],
  config: AutoAcquireRegressionToMeanConfig = {},
  enabled = false,
): AutoAcquireRegressionToMeanSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireRegressionToMean(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.expectedSecond}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    valid: results.filter((r) => r.verdict === 'regression-valid').length,
    causalUnproven: results.filter((r) => r.verdict === 'causal-claim-unproven').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireRegressionToMeanEstimateAllowed(
  c: AutoAcquireRegressionToMeanCase,
  config: AutoAcquireRegressionToMeanConfig = {},
  enabled = false,
): AutoAcquireRegressionToMeanResult {
  const r = evaluateAutoAcquireRegressionToMean(c, config, enabled);
  if (!r.estimateAllowed) bad(`回归均值判定 ${r.verdict} 不许采用声明`);
  return r;
}
