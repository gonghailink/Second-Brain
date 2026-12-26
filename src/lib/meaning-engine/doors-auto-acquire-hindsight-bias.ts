// 意义引擎自动化事后偏差口径 · 真接线新功能片 (liudi-new-s5w238-1225, 2026-12-25)
//
// 管"事后诸葛亮不许冒充事前判断":与幸存者/选择/回归均值分工——
// 幸存者管只看活下来的,选择管样本入选被结果污染,回归均值管
// 极端后自然往回走;本片管事后偏差(hindsight bias)本身:结果
// 已知后,人会把自己事前的预测记忆往结果方向挪,声称"我早就
// 知道",结果显得比事前更可预见(爬行决定论)。复盘若拿事后
// 回忆当事前判断,预测能力被系统性高估,教训也学错。
// - 事前预测必须封存:原预测值+预测时刻+证据引用三件齐,且
//   预测时刻严格早于结果知晓时刻;缺证据或时刻不早于结果判
//   forecast-not-sealed——没封存的事前判断,事后怎么回忆都
//   不许当证据。原预测/回忆预测/结果值缺一判 incomplete,
//   全无判 unknown-no-evidence,不垫数。
// - 挪移逐件重算:事前误差=|原预测-结果|,回忆误差=
//   |回忆预测-结果|,向结果挪移量=事前误差-回忆误差。挪移
//   超注入容忍带判 hindsight-bias 并报挪移量与挪移占比
//   (挪移/事前误差,事前误差为零恒 null 不冒充);回忆恰等于
//   结果而事前误差超带,即"我早就知道"式全挪,逐件点名。
//   容忍带必须注入,未注入判 tolerance-not-injected。
// - 反向挪移如实登记:回忆比事前离结果更远(挪移为负)不判
//   事后偏差,但露出数值不藏;回忆与原预测全等判无挪移,
//   是诚实回忆的正面证据。
// - 可预见性宣称须对照:声称结果"本可预见/必然发生"而事前
//   误差超带且无事前封存的必然性论证引用,判
//   inevitability-unproven——事后必然不冒充事前必然;有引用
//   只登记待核验,本片不判必然成立。
// - 破例唯指挥官:偏差仍要采用回忆须指挥官批准并露出
//   override-used,自批不采信。运行须会员开关;法律保留恒
//   held-legal。摘要变更 compromised 优先一切;覆盖分母未注入
//   恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireHindsightBiasCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  originalForecast?: number;
  recalledForecast?: number;
  outcomeValue?: number;
  forecastAt?: string;
  outcomeKnownAt?: string;
  forecastEvidenceRef?: string;
  claimedInevitable?: boolean;
  inevitabilityEvidenceRef?: string;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireHindsightBiasConfig {
  toleranceAbs?: number;
  expectedJobs?: number;
}

export type AutoAcquireHindsightBiasVerdict =
  | 'hindsight-valid'
  | 'hindsight-bias'
  | 'forecast-not-sealed'
  | 'inevitability-unproven'
  | 'tolerance-not-injected'
  | 'incomplete'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireHindsightBiasResult {
  jobId: string;
  verdict: AutoAcquireHindsightBiasVerdict;
  originalError: number | null;
  recalledError: number | null;
  shiftTowardOutcome: number | null;
  shiftRatio: number | null;
  sealed: boolean;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireHindsightBiasSummary {
  jobs: number;
  valid: number;
  biased: number;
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

export function evaluateAutoAcquireHindsightBias(
  c: AutoAcquireHindsightBiasCase,
  config: AutoAcquireHindsightBiasConfig = {},
  enabled = false,
): AutoAcquireHindsightBiasResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  for (const ref of [c.overrideApprovalRef, c.forecastEvidenceRef, c.inevitabilityEvidenceRef]) {
    if (ref && FORBIDDEN.test(ref)) bad('凭证字段恒挡');
  }
  if (config.toleranceAbs !== undefined) {
    num(config.toleranceAbs, 'toleranceAbs');
    if (config.toleranceAbs < 0) bad('toleranceAbs 不得为负');
  }
  if (config.expectedJobs !== undefined) num(config.expectedJobs, 'expectedJobs');
  for (const [name, v] of Object.entries({
    originalForecast: c.originalForecast, recalledForecast: c.recalledForecast,
    outcomeValue: c.outcomeValue,
  })) if (v !== undefined) num(v, name);
  const forecastAtMs = c.forecastAt === undefined ? null : Date.parse(c.forecastAt);
  const outcomeKnownAtMs = c.outcomeKnownAt === undefined ? null : Date.parse(c.outcomeKnownAt);
  if (forecastAtMs !== null && !Number.isFinite(forecastAtMs)) bad('forecastAt 非法');
  if (outcomeKnownAtMs !== null && !Number.isFinite(outcomeKnownAtMs)) bad('outcomeKnownAt 非法');
  if (outcomeKnownAtMs !== null && outcomeKnownAtMs > Date.parse(c.now)) bad('结果知晓时刻不得在未来');

  const reasons: string[] = [];
  const hasAll = c.originalForecast !== undefined && c.recalledForecast !== undefined
    && c.outcomeValue !== undefined;
  const hasNone = c.originalForecast === undefined && c.recalledForecast === undefined
    && c.outcomeValue === undefined;
  const originalError = hasAll ? Math.abs(c.originalForecast! - c.outcomeValue!) : null;
  const recalledError = hasAll ? Math.abs(c.recalledForecast! - c.outcomeValue!) : null;
  const shiftTowardOutcome = hasAll ? originalError! - recalledError! : null;
  const shiftRatio = hasAll && originalError! > 0 ? shiftTowardOutcome! / originalError! : null;
  const sealed = Boolean(c.forecastEvidenceRef && forecastAtMs !== null
    && outcomeKnownAtMs !== null && forecastAtMs < outcomeKnownAtMs);
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const tol = config.toleranceAbs;
  const bias = shiftTowardOutcome !== null && tol !== undefined && shiftTowardOutcome > tol;
  const inevitabilityUnproven = Boolean(c.claimedInevitable && !c.inevitabilityEvidenceRef
    && originalError !== null && tol !== undefined && originalError > tol);

  let verdict: AutoAcquireHindsightBiasVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (hasNone) {
    verdict = 'unknown-no-evidence';
    reasons.push('原预测/回忆预测/结果全无,事后偏差无从判读,不垫数');
  } else if (!hasAll) {
    verdict = 'incomplete';
    reasons.push('原预测/回忆预测/结果未齐,挪移量无从重算');
  } else if (!sealed) {
    verdict = 'forecast-not-sealed';
    reasons.push(!c.forecastEvidenceRef
      ? '事前预测无证据引用未封存,事后回忆不许当事前判断证据'
      : '预测时刻未严格早于结果知晓时刻,封存不成立');
  } else if (tol === undefined) {
    verdict = 'tolerance-not-injected';
    reasons.push('容忍带未注入,不拿默认容忍冒充已定');
  } else if (bias && !overrideUsed) {
    verdict = 'hindsight-bias';
    const knewItAll = c.recalledForecast === c.outcomeValue;
    reasons.push(`回忆预测向结果挪移 ${shiftTowardOutcome}(事前误差 ${originalError}→回忆误差 ${recalledError},挪移占比 ${shiftRatio})超容忍带 ${tol}${knewItAll ? ',回忆恰等于结果,"我早就知道"式全挪' : ''},事后回忆不冒充事前判断`);
  } else if (inevitabilityUnproven && !overrideUsed) {
    verdict = 'inevitability-unproven';
    reasons.push(`声称结果本可预见/必然发生,而事前误差 ${originalError} 超容忍带 ${tol} 且无事前封存的必然性论证引用,事后必然不冒充事前必然`);
  } else {
    verdict = 'hindsight-valid';
    reasons.push(overrideUsed && (bias || inevitabilityUnproven)
      ? '经指挥官破例采用回忆,不冒充事后偏差判定已合规'
      : `事前误差 ${originalError},回忆误差 ${recalledError},向结果挪移 ${shiftTowardOutcome} 在容忍带 ${tol} 内`);
    if (shiftTowardOutcome === 0) reasons.push('回忆与事前判断无挪移,诚实回忆如实登记');
    if (shiftTowardOutcome !== null && shiftTowardOutcome < 0) {
      reasons.push(`回忆比事前离结果更远(挪移 ${shiftTowardOutcome}),反向挪移如实登记不藏`);
    }
    if (c.claimedInevitable && c.inevitabilityEvidenceRef) {
      reasons.push('必然性宣称带事前论证引用,只登记待核验,不判必然成立');
    }
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'hindsight-valid';
  return {
    jobId: c.jobId, verdict, originalError, recalledError,
    shiftTowardOutcome, shiftRatio, sealed,
    overrideUsed, estimateAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireHindsightBias(
  cases: AutoAcquireHindsightBiasCase[],
  config: AutoAcquireHindsightBiasConfig = {},
  enabled = false,
): AutoAcquireHindsightBiasSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireHindsightBias(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.shiftTowardOutcome}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    valid: results.filter((r) => r.verdict === 'hindsight-valid').length,
    biased: results.filter((r) => r.verdict === 'hindsight-bias').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireHindsightBiasEstimateAllowed(
  c: AutoAcquireHindsightBiasCase,
  config: AutoAcquireHindsightBiasConfig = {},
  enabled = false,
): AutoAcquireHindsightBiasResult {
  const r = evaluateAutoAcquireHindsightBias(c, config, enabled);
  if (!r.estimateAllowed) bad(`事后偏差判定 ${r.verdict} 不许采用回忆`);
  return r;
}
