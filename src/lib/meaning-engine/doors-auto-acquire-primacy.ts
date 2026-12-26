// 意义引擎自动化首因偏差口径 · 真接线新功能片 (liudi-new-s5w246-1225, 2026-12-25)
//
// 管"最先看到的,不许冒充全部历史":与近因/锚定/确认偏差
// 分工——近因管最近观测权重过高,锚定管起点数值拖住终估,
// 确认偏差管证据挑拣;本片管首因偏差(primacy effect)本身
// ——估计时给最早观测过高权重,后期观测被系统性忽略,估计
// 贴着早期均值跑、偏离全样本均值,采集层把"第一印象"当
// "常态"卖,后面的变化进不了估计。
// - 全账与早期账分开重算:观测按时刻排序,前一半为早期账、
//   后一半为后期账(奇数件中位件归后期账,早期账不占便宜);
//   全样本均值/早期均值/后期均值逐件重算登记,不互冒充。
//   隐含早期权重 w 解 claimed=w·早期+(1-w)·后期,w 与早期
//   件数占比之差为超额权重,逐件登记露出,不截断。
// - 判定:声明估计偏离全样本均值超注入容忍带、且更贴早期
//   均值(距早期<距全样本)判 primacy-bias 并报三均值与超额
//   权重;偏离全样本但不贴早期判 claim-mismatch(错法另有
//   原因,不许赖首因);带内判 calibrated。容忍带未注入判
//   tolerance-not-injected,不垫默认。早期与后期均值相等时
//   无首因可诊,w 恒 null 不垫,估计偏离只判 claim-mismatch。
// - 样本门必须注入:观测件数低于下限判 insufficient-sample,
//   下限未注入同样不判定;无观测判 unknown-no-evidence;
//   观测无证据引用判 evidence-unproven,自报数值不冒充实测。
//   观测时刻在未来、数值非有限直接抛;同刻观测照常入账
//   按登记序稳定排序,不猜先后。
// - 破例唯指挥官:明知首因敏感仍只用早期窗估计须指挥官批准
//   并露出 override-used,自批不采信。运行须会员开关;法律
//   保留恒 held-legal。摘要变更 compromised 优先一切;覆盖
//   分母未注入恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquirePrimacyObservation {
  observedAt: string;
  value: number;
  evidenceRef?: string;
}

export interface AutoAcquirePrimacyCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  observations?: AutoAcquirePrimacyObservation[];
  claimedEstimate?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquirePrimacyConfig {
  tolerance?: number;
  minObservations?: number;
  expectedJobs?: number;
}

export type AutoAcquirePrimacyVerdict =
  | 'calibrated'
  | 'primacy-bias'
  | 'claim-mismatch'
  | 'evidence-unproven'
  | 'insufficient-sample'
  | 'tolerance-not-injected'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquirePrimacyResult {
  jobId: string;
  verdict: AutoAcquirePrimacyVerdict;
  observationCount: number;
  fullMean: number | null;
  earlyMean: number | null;
  laterMean: number | null;
  implicitEarlyWeight: number | null;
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

export interface AutoAcquirePrimacySummary {
  jobs: number;
  valid: number;
  primacyBias: number;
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

export function evaluateAutoAcquirePrimacy(
  c: AutoAcquirePrimacyCase,
  config: AutoAcquirePrimacyConfig = {},
  enabled = false,
): AutoAcquirePrimacyResult {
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
  const done = (verdict: AutoAcquirePrimacyVerdict, reasons: string[],
    extra: Partial<AutoAcquirePrimacyResult> = {}): AutoAcquirePrimacyResult => ({
    ...base, verdict, fullMean: null, earlyMean: null, laterMean: null,
    implicitEarlyWeight: null, excessWeight: null, reasons, ...extra,
    estimateAllowed: enabled && verdict === 'calibrated',
    passed: enabled && verdict === 'calibrated',
  });
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) return done('compromised', ['摘要变更']);
  if (c.legalHold) return done('held-legal', ['法律保留']);
  if (!c.membershipSwitchRef) return done('membership-switch-missing', ['运行须会员开关']);
  if (obs.length === 0) return done('unknown-no-evidence', ['无观测不许说估计代表常态']);
  if (obs.some((o) => !o.evidenceRef)) return done('evidence-unproven', ['观测无证据引用']);
  const earlyCount = Math.floor(obs.length / 2);
  const early = obs.slice(0, earlyCount);
  const later = obs.slice(earlyCount);
  const fullMean = mean(obs.map((o) => o.value));
  const laterMean = mean(later.map((o) => o.value));
  const earlyMean = earlyCount > 0 ? mean(early.map((o) => o.value)) : null;
  const claimed = c.claimedEstimate;
  let implicitEarlyWeight: number | null = null;
  let excessWeight: number | null = null;
  if (claimed !== undefined && earlyMean !== null && earlyMean !== laterMean) {
    implicitEarlyWeight = (claimed - laterMean) / (earlyMean - laterMean);
    excessWeight = implicitEarlyWeight - earlyCount / obs.length;
  }
  const extra = { fullMean, earlyMean, laterMean, implicitEarlyWeight, excessWeight };
  if (config.minObservations === undefined || obs.length < config.minObservations) {
    return done('insufficient-sample', ['样本门未注入或观测不足'], extra);
  }
  if (config.tolerance === undefined) return done('tolerance-not-injected', ['容忍带未注入不垫默认'], extra);
  const tol = config.tolerance;
  if (claimed === undefined) return done('claim-mismatch', ['无声明估计,不许说已估计'], extra);
  const devFull = Math.abs(claimed - fullMean);
  if (devFull <= tol) return done('calibrated', ['估计贴全样本均值,不被第一印象带偏'], extra);
  const devEarly = earlyMean === null ? Infinity : Math.abs(claimed - earlyMean);
  if (devEarly < devFull) {
    return done('primacy-bias',
      [`估计${claimed}偏离全样本${fullMean}达${devFull},却贴早期${earlyMean},超额权重${excessWeight}`,
       ...(overrideUsed ? ['override-used'] : [])], extra);
  }
  return done('claim-mismatch', ['估计偏离全样本但不贴早期,错法另有原因不赖首因'], extra);
}

export function assertAutoAcquirePrimacyAllowed(r: AutoAcquirePrimacyResult): void {
  if (!r.estimateAllowed) bad(`首因偏差口径未放行:${r.verdict}`);
}

export function summarizeAutoAcquirePrimacy(
  cases: AutoAcquirePrimacyCase[],
  config: AutoAcquirePrimacyConfig = {},
  enabled = false,
): AutoAcquirePrimacySummary {
  const results = cases.map((c) => evaluateAutoAcquirePrimacy(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}`).join('|'));
  const declared = cases.find((c) => c.declaredFingerprint)?.declaredFingerprint;
  const valid = results.filter((r) => r.verdict === 'calibrated').length;
  return {
    jobs: cases.length, valid,
    primacyBias: results.filter((r) => r.verdict === 'primacy-bias').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint, fingerprintMatches: declared ? declared === fingerprint : null,
    duplicateAssets,
    passed: enabled && cases.length > 0 && valid === cases.length && duplicateAssets.length === 0,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
