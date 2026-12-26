// 意义引擎自动化近因偏差口径 · 真接线新功能片 (liudi-new-s5w245-1225, 2026-12-25)
//
// 管"最近发生的,不许冒充全部历史":与可得性/框架效应/事后
// 偏差分工——可得性管凭回忆估频率,框架效应管同一事实换说法,
// 事后偏差管结果已知后挪移回忆;本片管近因偏差(recency bias)
// 本身——估计时给最近观测过高权重,早期观测被系统性忽略,
// 估计贴着近期均值跑、偏离全样本均值,采集层把"最近"当"常态"卖。
// - 全账与近期账分开重算:观测按时刻排序,后一半为近期账、
//   前一半为早期账(奇数件中位件归早期账,近期账不占便宜);
//   全样本均值/近期均值/早期均值逐件重算登记,不互冒充。
//   隐含近期权重 w 解 claimed=w·近期+(1-w)·早期,w 与近期
//   件数占比之差为超额权重,逐件登记露出,不截断。
// - 判定:声明估计偏离全样本均值超注入容忍带、且更贴近期
//   均值(距近期<距全样本)判 recency-bias 并报三均值与超额
//   权重;偏离全样本但不贴近期判 claim-mismatch(错法另有
//   原因,不许赖近因);带内判 calibrated。容忍带未注入判
//   tolerance-not-injected,不垫默认。近期与早期均值相等时
//   无近因可诊,w 恒 null 不垫,估计偏离只判 claim-mismatch。
// - 样本门必须注入:观测件数低于下限判 insufficient-sample,
//   下限未注入同样不判定;无观测判 unknown-no-evidence;
//   观测无证据引用判 evidence-unproven,自报数值不冒充实测。
//   观测时刻在未来、数值非有限直接抛;同刻观测照常入账
//   按登记序稳定排序,不猜先后。
// - 破例唯指挥官:明知近因敏感仍只用近期窗估计须指挥官批准
//   并露出 override-used,自批不采信。运行须会员开关;法律
//   保留恒 held-legal。摘要变更 compromised 优先一切;覆盖
//   分母未注入恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireRecencyObservation {
  observedAt: string;
  value: number;
  evidenceRef?: string;
}

export interface AutoAcquireRecencyCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  observations?: AutoAcquireRecencyObservation[];
  claimedEstimate?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireRecencyConfig {
  tolerance?: number;
  minObservations?: number;
  expectedJobs?: number;
}

export type AutoAcquireRecencyVerdict =
  | 'calibrated'
  | 'recency-bias'
  | 'claim-mismatch'
  | 'evidence-unproven'
  | 'insufficient-sample'
  | 'tolerance-not-injected'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireRecencyResult {
  jobId: string;
  verdict: AutoAcquireRecencyVerdict;
  observationCount: number;
  fullMean: number | null;
  recentMean: number | null;
  earlierMean: number | null;
  implicitRecentWeight: number | null;
  excessWeight: number | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireRecencySummary {
  jobs: number;
  valid: number;
  recencyBias: number;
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
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
function mean(xs: number[]): number { return xs.reduce((a, x) => a + x, 0) / xs.length; }

export function evaluateAutoAcquireRecency(
  c: AutoAcquireRecencyCase,
  config: AutoAcquireRecencyConfig = {},
  enabled = false,
): AutoAcquireRecencyResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  const nowMs = Date.parse(c.now);
  if (!Number.isFinite(nowMs)) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (config.tolerance !== undefined && (!Number.isFinite(config.tolerance) || config.tolerance < 0)) bad('tolerance 非法');
  if (config.minObservations !== undefined &&
      (!Number.isInteger(config.minObservations) || config.minObservations < 2)) bad('minObservations 非法');
  if (c.claimedEstimate !== undefined && !Number.isFinite(c.claimedEstimate)) bad('claimedEstimate 非法');
  const obs = (c.observations ?? []).map((o, i) => {
    const t = Date.parse(o.observedAt);
    if (!Number.isFinite(t)) bad('observedAt 非法');
    if (t > nowMs) bad('观测时刻在未来');
    if (!Number.isFinite(o.value)) bad('value 非有限');
    return { ...o, t, i };
  }).sort((a, b) => a.t - b.t || a.i - b.i);
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  const base = {
    jobId: c.jobId, observationCount: obs.length, overrideUsed,
    estimateAllowed: false, passed: false,
    delivered: false as const, accepted: false as const, price: null, chainClosed: false as const,
  };
  const done = (verdict: AutoAcquireRecencyVerdict, reasons: string[],
    extra: Partial<AutoAcquireRecencyResult> = {}): AutoAcquireRecencyResult => ({
    ...base, verdict, fullMean: null, recentMean: null, earlierMean: null,
    implicitRecentWeight: null, excessWeight: null, reasons, ...extra,
    estimateAllowed: enabled && verdict === 'calibrated',
    passed: enabled && verdict === 'calibrated',
  });
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) return done('compromised', ['摘要变更']);
  if (c.legalHold) return done('held-legal', ['法律保留']);
  if (!c.membershipSwitchRef) return done('membership-switch-missing', ['运行须会员开关']);
  if (obs.length === 0) return done('unknown-no-evidence', ['无观测不许说估计代表常态']);
  if (obs.some((o) => !o.evidenceRef)) return done('evidence-unproven', ['观测无证据引用']);
  const recentCount = Math.floor(obs.length / 2);
  const earlier = obs.slice(0, obs.length - recentCount);
  const recent = obs.slice(obs.length - recentCount);
  const fullMean = mean(obs.map((o) => o.value));
  const earlierMean = mean(earlier.map((o) => o.value));
  const recentMean = recentCount > 0 ? mean(recent.map((o) => o.value)) : null;
  const claimed = c.claimedEstimate;
  let implicitRecentWeight: number | null = null;
  let excessWeight: number | null = null;
  if (claimed !== undefined && recentMean !== null && recentMean !== earlierMean) {
    implicitRecentWeight = (claimed - earlierMean) / (recentMean - earlierMean);
    excessWeight = implicitRecentWeight - recentCount / obs.length;
  }
  const extra = { fullMean, recentMean, earlierMean, implicitRecentWeight, excessWeight };
  if (config.minObservations === undefined || obs.length < config.minObservations) {
    return done('insufficient-sample', ['样本门未注入或观测不足'], extra);
  }
  if (config.tolerance === undefined) return done('tolerance-not-injected', ['容忍带未注入不垫默认'], extra);
  const tol = config.tolerance;
  if (claimed === undefined) return done('claim-mismatch', ['无声明估计,不许说已估计'], extra);
  const devFull = Math.abs(claimed - fullMean);
  if (devFull <= tol) return done('calibrated', ['估计贴全样本均值,不被近期带偏'], extra);
  const devRecent = recentMean === null ? Infinity : Math.abs(claimed - recentMean);
  if (devRecent < devFull) {
    return done('recency-bias',
      [`估计${claimed}偏离全样本${fullMean}达${devFull},却贴近期${recentMean},超额权重${excessWeight}`,
       ...(overrideUsed ? ['override-used'] : [])], extra);
  }
  return done('claim-mismatch', ['估计偏离全样本但不贴近期,错法另有原因不赖近因'], extra);
}

export function assertAutoAcquireRecencyAllowed(r: AutoAcquireRecencyResult): void {
  if (!r.estimateAllowed) bad(`近因偏差口径未放行:${r.verdict}`);
}

export function summarizeAutoAcquireRecency(
  cases: AutoAcquireRecencyCase[],
  config: AutoAcquireRecencyConfig = {},
  enabled = false,
): AutoAcquireRecencySummary {
  const results = cases.map((c) => evaluateAutoAcquireRecency(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}`).join('|'));
  const declared = cases.find((c) => c.declaredFingerprint)?.declaredFingerprint;
  const valid = results.filter((r) => r.verdict === 'calibrated').length;
  return {
    jobs: cases.length, valid,
    recencyBias: results.filter((r) => r.verdict === 'recency-bias').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint, fingerprintMatches: declared ? declared === fingerprint : null,
    duplicateAssets,
    passed: enabled && cases.length > 0 && valid === cases.length && duplicateAssets.length === 0,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
