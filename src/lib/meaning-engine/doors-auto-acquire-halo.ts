// 意义引擎自动化光环偏差口径 · 真接线新功能片 (liudi-new-s5w247-1225, 2026-12-25)
//
// 管"一个亮点,不许冒充全部维度":与首因/近因/确认偏差
// 分工——首因管最早观测权重过高,近因管最近观测权重过高,
// 确认偏差管证据挑拣;本片管光环偏差(halo effect)本身
// ——一个突出特征或整体印象(品牌/名气/首秀亮眼)把无关
// 维度的评分整体往同一方向拖,各维度没有独立证据就跟着
// 亮点一起高(负光环 horn effect 则一起低),采集层把
// "看着靠谱"当"样样靠谱"卖。
// - 独立账与声明账分开重算:每维度须有独立评分(盲评/实测)
//   与声明评分两数,突出特征分单独登记不进维度账。逐维度
//   偏移=声明−独立;溢出系数 β=Σ偏移·(亮点−独立)/Σ(亮点
//   −独立)² 逐件重算:β>0 表示声明被往亮点方向拖,β≈1
//   表示各维度干脆照抄亮点分,β<0 反向拖如实登记不藏。
//   亮点与各维度独立分全等时无光环可诊,β 恒 null 不垫。
// - 判定:平均绝对偏移超注入容忍带、且 β 超注入溢出门槛
//   判 halo-effect 并报 β/平均偏移/方向(正光环往上拖、
//   负光环往下拖);偏移超带但 β 不超门槛判 claim-mismatch
//   (错法另有原因,不许赖光环);带内判 calibrated。容忍带
//   或溢出门槛未注入判 threshold-not-injected,不垫默认。
// - 样本门必须注入:维度数低于下限判 insufficient-sample,
//   下限未注入同样不判定;无维度判 unknown-no-evidence;
//   维度无证据引用判 evidence-unproven,自报分数不冒充独立
//   实测;无亮点分判 unknown-no-evidence,不猜亮点。分数
//   非有限、维度重名直接抛。
// - 破例唯指挥官:明知光环敏感仍用整体印象分代替逐维度
//   独立评分须指挥官批准并露出 override-used,自批不采信。
//   运行须会员开关;法律保留恒 held-legal。摘要变更
//   compromised 优先一切;覆盖分母未注入恒 null。一律抽象
//   量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireHaloDimension {
  dimension: string;
  independentScore: number;
  claimedScore: number;
  evidenceRef?: string;
}

export interface AutoAcquireHaloCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  salientScore?: number;
  dimensions?: AutoAcquireHaloDimension[];
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireHaloConfig {
  tolerance?: number;
  spillThreshold?: number;
  minDimensions?: number;
  expectedJobs?: number;
}

export type AutoAcquireHaloVerdict =
  | 'calibrated'
  | 'halo-effect'
  | 'claim-mismatch'
  | 'evidence-unproven'
  | 'insufficient-sample'
  | 'threshold-not-injected'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireHaloResult {
  jobId: string;
  verdict: AutoAcquireHaloVerdict;
  dimensionCount: number;
  meanAbsDeviation: number | null;
  meanDeviation: number | null;
  spillCoefficient: number | null;
  direction: 'positive' | 'negative' | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireHaloSummary {
  jobs: number;
  valid: number;
  haloEffect: number;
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

export function evaluateAutoAcquireHalo(
  c: AutoAcquireHaloCase,
  config: AutoAcquireHaloConfig = {},
  enabled = false,
): AutoAcquireHaloResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (config.tolerance !== undefined && (!Number.isFinite(config.tolerance) || config.tolerance < 0)) bad('tolerance 非法');
  if (config.spillThreshold !== undefined &&
      (!Number.isFinite(config.spillThreshold) || config.spillThreshold < 0)) bad('spillThreshold 非法');
  if (config.minDimensions !== undefined &&
      (!Number.isInteger(config.minDimensions) || config.minDimensions < 2)) bad('minDimensions 非法');
  if (c.salientScore !== undefined && !Number.isFinite(c.salientScore)) bad('salientScore 非有限');
  const dims = c.dimensions ?? [];
  const seen = new Set<string>();
  for (const d of dims) {
    if (!d.dimension) bad('dimension 必填');
    if (seen.has(d.dimension)) bad(`维度重名:${d.dimension}`);
    seen.add(d.dimension);
    if (!Number.isFinite(d.independentScore) || !Number.isFinite(d.claimedScore)) bad('分数非有限');
  }
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  const base = {
    jobId: c.jobId, dimensionCount: dims.length, overrideUsed,
    estimateAllowed: false, passed: false,
    delivered: false as const, accepted: false as const, price: null, chainClosed: false as const,
  };
  const done = (verdict: AutoAcquireHaloVerdict, reasons: string[],
    extra: Partial<AutoAcquireHaloResult> = {}): AutoAcquireHaloResult => ({
    ...base, verdict, meanAbsDeviation: null, meanDeviation: null,
    spillCoefficient: null, direction: null, reasons, ...extra,
    estimateAllowed: enabled && verdict === 'calibrated',
    passed: enabled && verdict === 'calibrated',
  });
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) return done('compromised', ['摘要变更']);
  if (c.legalHold) return done('held-legal', ['法律保留']);
  if (!c.membershipSwitchRef) return done('membership-switch-missing', ['运行须会员开关']);
  if (dims.length === 0 || c.salientScore === undefined) {
    return done('unknown-no-evidence', ['无维度或无亮点分,不许说样样靠谱']);
  }
  if (dims.some((d) => !d.evidenceRef)) return done('evidence-unproven', ['维度无证据引用']);
  const salient = c.salientScore;
  const deviations = dims.map((d) => d.claimedScore - d.independentScore);
  const pulls = dims.map((d) => salient - d.independentScore);
  const meanDeviation = deviations.reduce((a, x) => a + x, 0) / dims.length;
  const meanAbsDeviation = deviations.reduce((a, x) => a + Math.abs(x), 0) / dims.length;
  const denom = pulls.reduce((a, x) => a + x * x, 0);
  const spillCoefficient = denom === 0 ? null
    : deviations.reduce((a, x, i) => a + x * pulls[i], 0) / denom;
  const direction = meanDeviation > 0 ? 'positive' as const
    : meanDeviation < 0 ? 'negative' as const : null;
  const extra = { meanAbsDeviation, meanDeviation, spillCoefficient, direction };
  if (config.minDimensions === undefined || dims.length < config.minDimensions) {
    return done('insufficient-sample', ['样本门未注入或维度不足'], extra);
  }
  if (config.tolerance === undefined || config.spillThreshold === undefined) {
    return done('threshold-not-injected', ['容忍带或溢出门槛未注入不垫默认'], extra);
  }
  if (meanAbsDeviation <= config.tolerance) {
    return done('calibrated', ['各维度声明贴独立评分,不被亮点带偏'], extra);
  }
  if (spillCoefficient !== null && spillCoefficient > config.spillThreshold) {
    return done('halo-effect',
      [`平均绝对偏移${meanAbsDeviation}超带,溢出系数β=${spillCoefficient},` +
       `${direction === 'negative' ? '负光环往下拖' : '正光环往上拖'}`,
       ...(overrideUsed ? ['override-used'] : [])], extra);
  }
  return done('claim-mismatch', ['偏移超带但不朝亮点方向拖,错法另有原因不赖光环'], extra);
}

export function assertAutoAcquireHaloAllowed(r: AutoAcquireHaloResult): void {
  if (!r.estimateAllowed) bad(`光环偏差口径未放行:${r.verdict}`);
}

export function summarizeAutoAcquireHalo(
  cases: AutoAcquireHaloCase[],
  config: AutoAcquireHaloConfig = {},
  enabled = false,
): AutoAcquireHaloSummary {
  const results = cases.map((c) => evaluateAutoAcquireHalo(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}`).join('|'));
  const declared = cases.find((c) => c.declaredFingerprint)?.declaredFingerprint;
  const valid = results.filter((r) => r.verdict === 'calibrated').length;
  return {
    jobs: cases.length, valid,
    haloEffect: results.filter((r) => r.verdict === 'halo-effect').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint, fingerprintMatches: declared ? declared === fingerprint : null,
    duplicateAssets,
    passed: enabled && cases.length > 0 && valid === cases.length && duplicateAssets.length === 0,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
