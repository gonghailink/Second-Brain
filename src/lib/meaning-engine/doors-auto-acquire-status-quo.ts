// 意义引擎自动化现状偏差口径 · 真接线新功能片 (liudi-new-s5w244-1225, 2026-12-25)
//
// 管"现任身份不许冒充更优":与框架效应/损失厌恶/锚定分工——
// 框架管同一事实换说法,损失厌恶管得失不对称,锚定管起点拖住
// 终估;本片管现状偏差(status quo bias)本身——同一选项被标为
// 现状/默认时被选得更多,哪怕替代项质量更高、切换净收益为正,
// 采集/配置层把"一直这样"当"这样最好"卖。
// - 对照先行:同一选项须有现状条件与中性条件(无默认标注)两组
//   选择率对照,只有现状组判 single-condition——没对照不许说
//   现状被选是因为更好;无试验判 unknown-no-evidence。试验无
//   证据引用判 evidence-unproven。样本量低于注入下限(每条件
//   合计)判 insufficient-sample,下限未注入同样不判定。
// - 超额逐件重算:现状组与中性组各按样本量加权,现状超额=
//   现状率-中性率;超额超注入容忍带判 status-quo-bias。容忍带
//   未注入判 tolerance-not-injected,不垫默认。声明超额与重算
//   不符判 claim-mismatch。
// - 切换成本先扣:替代项质量优势须扣切换成本,净收益=
//   (替代质量-现状质量)-切换成本;净收益<=0 时留守是理性
//   (rational-stay),超额再高不判偏差——不许把合理的不切换
//   污名化。质量/成本未登记判 quality-unproven,不猜。
// - 被支配还锁死更重:净收益>0 且现状率过半、超额超带,单独
//   判 status-quo-locked(更优替代在手边仍多数留守),比一般
//   偏差更重,不许只报超额藏锁死。
// - 选择率须在[0,1],样本量须正整数,质量/成本须有限非负,
//   直接抛。破例唯指挥官并露出 override-used,自批不采信。
//   运行须会员开关;法律保留恒 held-legal。摘要变更
//   compromised 优先;覆盖分母未注入恒 null。price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireStatusQuoTrial {
  condition: 'incumbent' | 'neutral';
  choiceRateIncumbentOption: number;
  sampleSize: number;
  evidenceRef?: string;
}

export interface AutoAcquireStatusQuoCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  trials?: AutoAcquireStatusQuoTrial[];
  statusQuoQuality?: number;
  bestAlternativeQuality?: number;
  switchingCost?: number;
  claimedExcess?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireStatusQuoConfig {
  tolerance?: number;
  minSamplePerCondition?: number;
  expectedJobs?: number;
}

export type AutoAcquireStatusQuoVerdict =
  | 'calibrated'
  | 'rational-stay'
  | 'status-quo-bias'
  | 'status-quo-locked'
  | 'single-condition'
  | 'quality-unproven'
  | 'evidence-unproven'
  | 'insufficient-sample'
  | 'tolerance-not-injected'
  | 'claim-mismatch'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireStatusQuoResult {
  jobId: string;
  verdict: AutoAcquireStatusQuoVerdict;
  trialCount: number;
  incumbentRate: number | null;
  neutralRate: number | null;
  excess: number | null;
  netSwitchBenefit: number | null;
  incumbentSample: number;
  neutralSample: number;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireStatusQuoSummary {
  jobs: number;
  valid: number;
  bias: number;
  locked: number;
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
function weightedRate(ts: AutoAcquireStatusQuoTrial[]): number {
  const n = ts.reduce((a, t) => a + t.sampleSize, 0);
  return ts.reduce((a, t) => a + t.choiceRateIncumbentOption * t.sampleSize, 0) / n;
}
const VALID: AutoAcquireStatusQuoVerdict[] = ['calibrated', 'rational-stay'];

export function evaluateAutoAcquireStatusQuo(
  c: AutoAcquireStatusQuoCase,
  config: AutoAcquireStatusQuoConfig = {},
  enabled = false,
): AutoAcquireStatusQuoResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (config.tolerance !== undefined && (!Number.isFinite(config.tolerance) || config.tolerance < 0)) bad('tolerance 非法');
  if (config.minSamplePerCondition !== undefined &&
      (!Number.isInteger(config.minSamplePerCondition) || config.minSamplePerCondition < 1)) bad('minSamplePerCondition 非法');
  for (const [k, v] of [['statusQuoQuality', c.statusQuoQuality],
    ['bestAlternativeQuality', c.bestAlternativeQuality],
    ['switchingCost', c.switchingCost]] as const) {
    if (v !== undefined && (!Number.isFinite(v) || v < 0)) bad(`${k} 须有限非负`);
  }
  const ts = c.trials ?? [];
  for (const t of ts) {
    if (t.condition !== 'incumbent' && t.condition !== 'neutral') bad('condition 非法');
    if (!Number.isFinite(t.choiceRateIncumbentOption) ||
        t.choiceRateIncumbentOption < 0 || t.choiceRateIncumbentOption > 1) bad('choiceRateIncumbentOption 须在[0,1]');
    if (!Number.isInteger(t.sampleSize) || t.sampleSize <= 0) bad('sampleSize 须正整数');
  }
  const inc = ts.filter((t) => t.condition === 'incumbent');
  const neu = ts.filter((t) => t.condition === 'neutral');
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  const base = {
    jobId: c.jobId, trialCount: ts.length,
    incumbentSample: inc.reduce((a, t) => a + t.sampleSize, 0),
    neutralSample: neu.reduce((a, t) => a + t.sampleSize, 0),
    overrideUsed, estimateAllowed: false, passed: false,
    delivered: false as const, accepted: false as const, price: null, chainClosed: false as const,
  };
  const done = (verdict: AutoAcquireStatusQuoVerdict, reasons: string[],
    extra: Partial<AutoAcquireStatusQuoResult> = {}): AutoAcquireStatusQuoResult => ({
    ...base, verdict, incumbentRate: null, neutralRate: null, excess: null,
    netSwitchBenefit: null, reasons, ...extra,
    estimateAllowed: enabled && VALID.includes(verdict),
    passed: enabled && VALID.includes(verdict),
  });
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) return done('compromised', ['摘要变更']);
  if (c.legalHold) return done('held-legal', ['法律保留']);
  if (!c.membershipSwitchRef) return done('membership-switch-missing', ['运行须会员开关']);
  if (ts.length === 0) return done('unknown-no-evidence', ['无试验不许说现状更优']);
  if (inc.length === 0 || neu.length === 0) {
    return done('single-condition',
      ['只有单条件,没中性对照不许说现状被选是因为更好', ...(overrideUsed ? ['override-used'] : [])]);
  }
  if (ts.some((t) => !t.evidenceRef)) return done('evidence-unproven', ['试验无证据引用']);
  const incumbentRate = weightedRate(inc);
  const neutralRate = weightedRate(neu);
  const excess = incumbentRate - neutralRate;
  if (c.statusQuoQuality === undefined || c.bestAlternativeQuality === undefined ||
      c.switchingCost === undefined) {
    return done('quality-unproven', ['质量/切换成本未登记,不猜留守是否理性'],
      { incumbentRate, neutralRate, excess });
  }
  const netSwitchBenefit =
    (c.bestAlternativeQuality - c.statusQuoQuality) - c.switchingCost;
  const extra = { incumbentRate, neutralRate, excess, netSwitchBenefit };
  if (config.minSamplePerCondition === undefined ||
      base.incumbentSample < config.minSamplePerCondition ||
      base.neutralSample < config.minSamplePerCondition) {
    return done('insufficient-sample', ['每条件样本门未注入或不足'], extra);
  }
  if (config.tolerance === undefined) return done('tolerance-not-injected', ['容忍带未注入不垫默认'], extra);
  const tol = config.tolerance;
  if (c.claimedExcess !== undefined && Math.abs(c.claimedExcess - excess) > tol) {
    return done('claim-mismatch', ['声明超额与重算不符'], extra);
  }
  if (netSwitchBenefit <= 0) {
    return done('rational-stay',
      [`切换净收益${netSwitchBenefit}不为正,留守理性不判偏差`], extra);
  }
  if (excess > tol && incumbentRate > 0.5) {
    return done('status-quo-locked',
      [`净收益${netSwitchBenefit}为正仍多数留守:现状率${incumbentRate}中性率${neutralRate}超额${excess}`,
       ...(overrideUsed ? ['override-used'] : [])], extra);
  }
  if (excess > tol) {
    return done('status-quo-bias',
      [`现状超额${excess}超容忍带${tol}`, ...(overrideUsed ? ['override-used'] : [])], extra);
  }
  return done('calibrated', ['现状超额在容忍带内,现任身份未冒充更优'], extra);
}

export function assertAutoAcquireStatusQuoAllowed(r: AutoAcquireStatusQuoResult): void {
  if (!r.estimateAllowed) bad(`现状偏差口径未放行:${r.verdict}`);
}

export function summarizeAutoAcquireStatusQuo(
  cases: AutoAcquireStatusQuoCase[],
  config: AutoAcquireStatusQuoConfig = {},
  enabled = false,
): AutoAcquireStatusQuoSummary {
  const results = cases.map((c) => evaluateAutoAcquireStatusQuo(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}`).join('|'));
  const declared = cases.find((c) => c.declaredFingerprint)?.declaredFingerprint;
  const valid = results.filter((r) => VALID.includes(r.verdict)).length;
  return {
    jobs: cases.length, valid,
    bias: results.filter((r) => r.verdict === 'status-quo-bias').length,
    locked: results.filter((r) => r.verdict === 'status-quo-locked').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint, fingerprintMatches: declared ? declared === fingerprint : null,
    duplicateAssets,
    passed: enabled && cases.length > 0 && valid === cases.length && duplicateAssets.length === 0,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
