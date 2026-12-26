// 意义引擎自动化抱负水平口径 · 真接线新功能片 (liudi-new-s5w229-1225, 2026-12-25)
//
// 管"抱负水平本身怎样定、怎样随成败调整":与满意化/极小
// 极大/后悔分工——满意化管够好即停的搜索,极小极大管最坏
// 保底,后悔管差最好备选多少;本片管 Simon 抱负水平
// (aspiration level)动力学本身:初始抱负、成功上调、失败
// 下调、调整幅度对不对版、抱负是不是高到永远够不着或低到
// trivial、是不是只升不降的棘轮、是不是僵固不动。
// - 调整率必须注入:成功上调率 upRate/失败下调率 downRate
//   缺一判 rates-not-injected 不垫判定,不拿默认率冒充已定
//   规则;率须在 (0,1] 内,越界直接抛。
// - 逐轮重算调整:下一轮抱负应为本轮抱负+率*(结果-抱负)
//   (成功用 upRate、失败用 downRate),声明下一轮抱负与
//   重算相对差超容差判 adjustment-mismatch 逐轮点名,不
//   采信声明;结果缺失判 incomplete 不垫,不拿抱负本身
//   冒充结果。
// - 成败与间隙逐轮重算:结果不低于抱负为成功,间隙=结果-
//   抱负,成功率/最长连败/末轮抱负/最好结果逐件登记;
//   声明成功率与重算不符判 success-rate-mismatch。
// - 过高过低有账:全轮零成功且末轮抱负仍高于最好结果判
//   aspiration-too-high(够不着的抱负须下调,不许硬撑);
//   抱负下限注入时末轮抱负低于下限判 aspiration-too-low
//   (低到 trivial 的抱负不冒充够好),未注入不判定不垫。
// - 棘轮与僵固点名:有失败轮而抱负从未下调判 ratchet-
//   only-up(只升不降);间隙非零而抱负全程不变判 stuck-
//   aspiration(僵固不动不冒充稳定)。
// - 轮次逐件过门:无证据轮次逐件点名排除,排除后调整链
//   断裂判 incomplete;无轮次判 unknown-no-evidence;
//   重复轮次/凭证字段直接抛。
// - 破例唯指挥官:过高/过低/棘轮/僵固仍要沿用须指挥官
//   批准并露出 override-used,自批不采信。运行须会员
//   开关;法律保留恒 held-legal。摘要变更 compromised
//   优先一切;覆盖分母未注入恒 null。一律抽象单位,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireAspirationRound {
  ref: string;
  aspirationUnits: number;
  outcomeUnits?: number | null;
  evidenceRef?: string;
}

export interface AutoAcquireAspirationCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  rounds?: AutoAcquireAspirationRound[];
  declaredSuccessRate?: number;
  declaredFinalAspirationUnits?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireAspirationConfig {
  upRate?: number;
  downRate?: number;
  minAspirationUnits?: number;
  tolerance?: number;
  expectedJobs?: number;
}

export type AutoAcquireAspirationVerdict =
  | 'aspiration-calibrated'
  | 'aspiration-too-high'
  | 'aspiration-too-low'
  | 'adjustment-mismatch'
  | 'success-rate-mismatch'
  | 'ratchet-only-up'
  | 'stuck-aspiration'
  | 'rates-not-injected'
  | 'incomplete'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireAspirationResult {
  jobId: string;
  verdict: AutoAcquireAspirationVerdict;
  rounds: number;
  successes: number;
  successRate: number | null;
  longestFailureStreak: number;
  initialAspirationUnits: number | null;
  finalAspirationUnits: number | null;
  bestOutcomeUnits: number | null;
  finalGapUnits: number | null;
  adjustmentMismatches: string[];
  excludedRounds: string[];
  overrideUsed: boolean;
  runAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireAspirationSummary {
  jobs: number;
  calibrated: number;
  tooHigh: number;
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

export function evaluateAutoAcquireAspiration(
  c: AutoAcquireAspirationCase,
  config: AutoAcquireAspirationConfig = {},
  enabled = false,
): AutoAcquireAspirationResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  for (const [k, v] of [['upRate', config.upRate], ['downRate', config.downRate]] as const) {
    if (v !== undefined && (v <= 0 || v > 1)) bad(`${k} 须在 (0,1] 内`);
  }
  const rounds = c.rounds ?? [];
  const seen = new Set<string>();
  for (const r of rounds) {
    if (!r.ref) bad('轮次 ref 必填');
    if (seen.has(r.ref)) bad(`重复轮次引用 ${r.ref}`);
    seen.add(r.ref);
    num(r.aspirationUnits, `aspiration ${r.ref}`);
    if (r.outcomeUnits != null) num(r.outcomeUnits, `outcome ${r.ref}`);
    if (r.evidenceRef && FORBIDDEN.test(r.evidenceRef)) bad('凭证字段恒挡');
  }
  const reasons: string[] = [];
  const excluded: string[] = [];
  const usable: AutoAcquireAspirationRound[] = [];
  for (const r of rounds) {
    if (!r.evidenceRef) {
      excluded.push(r.ref);
      reasons.push(`unproven-excluded ${r.ref} 无证据轮次不计入调整链`);
      continue;
    }
    usable.push(r);
  }
  const tol = config.tolerance ?? 1e-9;
  const missingOutcome = usable.some((r) => r.outcomeUnits == null);
  const complete = usable.length > 0 && !missingOutcome;
  let successes = 0;
  let streak = 0;
  let longestStreak = 0;
  let bestOutcome: number | null = null;
  if (complete) {
    for (const r of usable) {
      const ok = r.outcomeUnits! >= r.aspirationUnits;
      if (ok) { successes++; streak = 0; } else { streak++; longestStreak = Math.max(longestStreak, streak); }
      bestOutcome = bestOutcome === null ? r.outcomeUnits! : Math.max(bestOutcome, r.outcomeUnits!);
    }
  }
  const successRate = complete ? successes / usable.length : null;
  const initialAspiration = usable[0]?.aspirationUnits ?? null;
  const finalAspiration = usable[usable.length - 1]?.aspirationUnits ?? null;
  const finalGap = complete && finalAspiration !== null
    ? usable[usable.length - 1].outcomeUnits! - finalAspiration : null;
  const mismatches: string[] = [];
  if (complete && config.upRate !== undefined && config.downRate !== undefined) {
    for (let i = 0; i + 1 < usable.length; i++) {
      const r = usable[i];
      const rate = r.outcomeUnits! >= r.aspirationUnits ? config.upRate : config.downRate;
      const expected = r.aspirationUnits + rate * (r.outcomeUnits! - r.aspirationUnits);
      const actual = usable[i + 1].aspirationUnits;
      if (Math.abs(actual - expected) > tol * Math.max(1, Math.abs(expected))) {
        mismatches.push(usable[i + 1].ref);
      }
    }
  }
  const neverDown = complete && usable.every((r, i) => i === 0 || r.aspirationUnits >= usable[i - 1].aspirationUnits);
  const hasFailure = complete && successes < usable.length;
  const ratchet = hasFailure && neverDown && usable.length > 1;
  const stuck = complete && usable.length > 1
    && usable.every((r) => r.aspirationUnits === initialAspiration)
    && usable.some((r) => r.outcomeUnits !== r.aspirationUnits);
  const tooHigh = complete && successes === 0
    && finalAspiration !== null && bestOutcome !== null && finalAspiration > bestOutcome;
  const tooLow = config.minAspirationUnits !== undefined
    && finalAspiration !== null && finalAspiration < config.minAspirationUnits;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');

  let verdict: AutoAcquireAspirationVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (rounds.length === 0) {
    verdict = 'unknown-no-evidence'; reasons.push('无轮次证据,不垫判定');
  } else if (config.upRate === undefined || config.downRate === undefined) {
    verdict = 'rates-not-injected';
    reasons.push('上调/下调率未注入,不拿默认率冒充已定调整规则');
  } else if (excluded.length > 0 || missingOutcome || usable.length === 0) {
    verdict = 'incomplete';
    reasons.push('无证据轮次使调整链断裂或结果缺失,缺一不垫判定');
  } else if (tooHigh && !overrideUsed) {
    verdict = 'aspiration-too-high';
    reasons.push(`全轮零成功且末轮抱负 ${finalAspiration} 仍高于最好结果 ${bestOutcome},够不着须下调`);
  } else if (tooLow && !overrideUsed) {
    verdict = 'aspiration-too-low';
    reasons.push(`末轮抱负 ${finalAspiration} 低于注入下限 ${config.minAspirationUnits},低到 trivial 不冒充够好`);
  } else if (stuck && !overrideUsed) {
    verdict = 'stuck-aspiration';
    reasons.push('间隙非零而抱负全程不变,僵固不动不冒充稳定');
  } else if (ratchet && !overrideUsed) {
    verdict = 'ratchet-only-up';
    reasons.push('有失败轮而抱负从未下调,只升不降是棘轮不是校准');
  } else if (mismatches.length > 0) {
    verdict = 'adjustment-mismatch';
    reasons.push(`下一轮抱负与调整规则重算不符 ${mismatches.join(',')}`);
  } else if (c.declaredSuccessRate !== undefined
    && Math.abs(c.declaredSuccessRate - successRate!) > tol) {
    verdict = 'success-rate-mismatch'; reasons.push('声明成功率与逐轮重算不符');
  } else if (c.declaredFinalAspirationUnits !== undefined
    && Math.abs(c.declaredFinalAspirationUnits - finalAspiration!) > tol * Math.max(1, Math.abs(finalAspiration!))) {
    verdict = 'adjustment-mismatch'; reasons.push('声明末轮抱负与轮次表不符');
  } else {
    verdict = 'aspiration-calibrated';
    reasons.push(overrideUsed && (tooHigh || tooLow || stuck || ratchet)
      ? '经指挥官破例沿用,不冒充抱负已校准'
      : `抱负随成败按规则调整,成功率 ${successRate},末轮抱负 ${finalAspiration}`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'aspiration-calibrated';
  return {
    jobId: c.jobId, verdict,
    rounds: usable.length,
    successes,
    successRate,
    longestFailureStreak: longestStreak,
    initialAspirationUnits: initialAspiration,
    finalAspirationUnits: finalAspiration,
    bestOutcomeUnits: bestOutcome,
    finalGapUnits: finalGap,
    adjustmentMismatches: mismatches,
    excludedRounds: excluded,
    overrideUsed, runAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireAspiration(
  cases: AutoAcquireAspirationCase[],
  config: AutoAcquireAspirationConfig = {},
  enabled = false,
): AutoAcquireAspirationSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireAspiration(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.successRate}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    calibrated: results.filter((r) => r.verdict === 'aspiration-calibrated').length,
    tooHigh: results.filter((r) => r.verdict === 'aspiration-too-high').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireAspirationRunnable(
  c: AutoAcquireAspirationCase,
  config: AutoAcquireAspirationConfig = {},
  enabled = false,
): AutoAcquireAspirationResult {
  const r = evaluateAutoAcquireAspiration(c, config, enabled);
  if (!r.runAllowed) bad(`抱负水平判定 ${r.verdict} 不许跑`);
  return r;
}
