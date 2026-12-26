// 意义引擎自动化框架效应口径 · 真接线新功能片 (liudi-new-s5w242-1225, 2026-12-25)
//
// 管"同一事实换说法不许换结论":与确认偏差/过度自信/规划谬误
// 分工——确认偏差管证据挑拣,过度自信管自信与命中对版,规划
// 谬误管只看内部视角估时;本片管框架效应(framing effect)
// 本身——同一组结果用收益说法(存活/成功/留存)与损失说法
// (死亡/失败/流失)呈现,选择率系统性漂移甚至多数翻转,
// 偏好被说法而非事实决定,采集/呈现层把框架当结论卖。
// - 等价先行:两种说法必须是同一事实——每种呈现登记总量、
//   有利数、不利数,有利+不利须等于总量;跨呈现总量与有利数
//   须全等(存活200/600与死亡400/600是同一事实,存活200与
//   死亡300不是),不等判 frame-not-equivalent,不许拿真不同
//   的结果冒充框架效应,也不许拿不同事实的选择差充数。
// - 双极性必须齐:只有收益说法或只有损失说法判 single-frame
//   ——没对照过另一说法,不许说偏好稳定;无呈现判
//   unknown-no-evidence。呈现无证据引用判 evidence-unproven,
//   自报选择率不冒充实测。样本量低于注入下限(每极性合计)
//   判 insufficient-sample,下限未注入同样不判定,不垫默认。
// - 漂移逐件重算:正极性选择率与负极性选择率各按样本量
//   加权,框架漂移=|正率-负率|;漂移超注入容忍带判
//   framing-effect 并报两率与漂移量;多数方向翻转(正率过半
//   而负率不过半,或反之)单独判 preference-reversal,翻转
//   比漂移更重,不许只报漂移藏翻转。容忍带未注入判
//   tolerance-not-injected,不垫默认。声明漂移与重算不符判
//   claim-mismatch,不许挑好看的数报。
// - 选择率须在[0,1],样本量须正整数,总量须正、有利/不利须
//   非负整数,直接抛。破例唯指挥官:明知框架敏感仍单说法
//   呈现须指挥官批准并露出 override-used,自批不采信。运行
//   须会员开关;法律保留恒 held-legal。摘要变更 compromised
//   优先一切;覆盖分母未注入恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireFramingPresentation {
  polarity: 'positive' | 'negative';
  total: number;
  favorable: number;
  unfavorable: number;
  choiceRateA: number;
  sampleSize: number;
  evidenceRef?: string;
}

export interface AutoAcquireFramingCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  presentations?: AutoAcquireFramingPresentation[];
  claimedShift?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireFramingConfig {
  tolerance?: number;
  minSamplePerPolarity?: number;
  expectedJobs?: number;
}

export type AutoAcquireFramingVerdict =
  | 'calibrated'
  | 'framing-effect'
  | 'preference-reversal'
  | 'frame-not-equivalent'
  | 'single-frame'
  | 'evidence-unproven'
  | 'insufficient-sample'
  | 'tolerance-not-injected'
  | 'claim-mismatch'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireFramingResult {
  jobId: string;
  verdict: AutoAcquireFramingVerdict;
  presentationCount: number;
  positiveRate: number | null;
  negativeRate: number | null;
  shift: number | null;
  reversal: boolean;
  positiveSample: number;
  negativeSample: number;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireFramingSummary {
  jobs: number;
  valid: number;
  framingEffect: number;
  reversal: number;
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
function weightedRate(ps: AutoAcquireFramingPresentation[]): number {
  const n = ps.reduce((a, p) => a + p.sampleSize, 0);
  return ps.reduce((a, p) => a + p.choiceRateA * p.sampleSize, 0) / n;
}

export function evaluateAutoAcquireFraming(
  c: AutoAcquireFramingCase,
  config: AutoAcquireFramingConfig = {},
  enabled = false,
): AutoAcquireFramingResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (config.tolerance !== undefined && (!Number.isFinite(config.tolerance) || config.tolerance < 0)) bad('tolerance 非法');
  if (config.minSamplePerPolarity !== undefined &&
      (!Number.isInteger(config.minSamplePerPolarity) || config.minSamplePerPolarity < 1)) bad('minSamplePerPolarity 非法');
  const ps = c.presentations ?? [];
  for (const p of ps) {
    if (p.polarity !== 'positive' && p.polarity !== 'negative') bad('polarity 非法');
    if (!Number.isInteger(p.total) || p.total <= 0) bad('total 须正整数');
    if (!Number.isInteger(p.favorable) || p.favorable < 0) bad('favorable 须非负整数');
    if (!Number.isInteger(p.unfavorable) || p.unfavorable < 0) bad('unfavorable 须非负整数');
    if (!Number.isFinite(p.choiceRateA) || p.choiceRateA < 0 || p.choiceRateA > 1) bad('choiceRateA 须在[0,1]');
    if (!Number.isInteger(p.sampleSize) || p.sampleSize <= 0) bad('sampleSize 须正整数');
  }
  const pos = ps.filter((p) => p.polarity === 'positive');
  const neg = ps.filter((p) => p.polarity === 'negative');
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  const base = {
    jobId: c.jobId, presentationCount: ps.length,
    positiveSample: pos.reduce((a, p) => a + p.sampleSize, 0),
    negativeSample: neg.reduce((a, p) => a + p.sampleSize, 0),
    overrideUsed, estimateAllowed: false, passed: false,
    delivered: false as const, accepted: false as const, price: null, chainClosed: false as const,
  };
  const done = (verdict: AutoAcquireFramingVerdict, reasons: string[],
    extra: Partial<AutoAcquireFramingResult> = {}): AutoAcquireFramingResult => ({
    ...base, verdict, positiveRate: null, negativeRate: null, shift: null,
    reversal: false, reasons, ...extra,
    estimateAllowed: enabled && verdict === 'calibrated',
    passed: enabled && verdict === 'calibrated',
  });
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) return done('compromised', ['摘要变更']);
  if (c.legalHold) return done('held-legal', ['法律保留']);
  if (!c.membershipSwitchRef) return done('membership-switch-missing', ['运行须会员开关']);
  if (ps.length === 0) return done('unknown-no-evidence', ['无呈现不许说偏好稳定']);
  if (ps.some((p) => p.favorable + p.unfavorable !== p.total)) {
    return done('frame-not-equivalent', ['有利+不利不等于总量,说法与事实对不上']);
  }
  const first = ps[0];
  if (ps.some((p) => p.total !== first.total || p.favorable !== first.favorable)) {
    return done('frame-not-equivalent', ['跨说法总量/有利数不等,不是同一事实']);
  }
  if (pos.length === 0 || neg.length === 0) {
    return done('single-frame',
      ['只有单极性说法,没对照不许说偏好稳定', ...(overrideUsed ? ['override-used'] : [])]);
  }
  if (ps.some((p) => !p.evidenceRef)) return done('evidence-unproven', ['呈现无证据引用']);
  const positiveRate = weightedRate(pos);
  const negativeRate = weightedRate(neg);
  const shift = Math.abs(positiveRate - negativeRate);
  const reversal = (positiveRate > 0.5 && negativeRate < 0.5) ||
    (positiveRate < 0.5 && negativeRate > 0.5);
  const extra = { positiveRate, negativeRate, shift, reversal };
  if (config.minSamplePerPolarity === undefined ||
      base.positiveSample < config.minSamplePerPolarity ||
      base.negativeSample < config.minSamplePerPolarity) {
    return done('insufficient-sample', ['每极性样本门未注入或不足'], extra);
  }
  if (config.tolerance === undefined) return done('tolerance-not-injected', ['容忍带未注入不垫默认'], extra);
  const tol = config.tolerance;
  if (c.claimedShift !== undefined && Math.abs(c.claimedShift - shift) > tol) {
    return done('claim-mismatch', ['声明漂移与重算不符'], extra);
  }
  if (reversal && shift > tol) {
    return done('preference-reversal',
      [`多数翻转:正率${positiveRate}负率${negativeRate}漂移${shift}`,
       ...(overrideUsed ? ['override-used'] : [])], extra);
  }
  if (shift > tol) {
    return done('framing-effect',
      [`框架漂移${shift}超容忍带${tol}`, ...(overrideUsed ? ['override-used'] : [])], extra);
  }
  return done('calibrated', ['双说法选择率对版,偏好不被框架带偏'], extra);
}

export function assertAutoAcquireFramingAllowed(r: AutoAcquireFramingResult): void {
  if (!r.estimateAllowed) bad(`框架效应口径未放行:${r.verdict}`);
}

export function summarizeAutoAcquireFraming(
  cases: AutoAcquireFramingCase[],
  config: AutoAcquireFramingConfig = {},
  enabled = false,
): AutoAcquireFramingSummary {
  const results = cases.map((c) => evaluateAutoAcquireFraming(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}`).join('|'));
  const declared = cases.find((c) => c.declaredFingerprint)?.declaredFingerprint;
  const valid = results.filter((r) => r.verdict === 'calibrated').length;
  return {
    jobs: cases.length, valid,
    framingEffect: results.filter((r) => r.verdict === 'framing-effect').length,
    reversal: results.filter((r) => r.verdict === 'preference-reversal').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint, fingerprintMatches: declared ? declared === fingerprint : null,
    duplicateAssets,
    passed: enabled && cases.length > 0 && valid === cases.length && duplicateAssets.length === 0,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
