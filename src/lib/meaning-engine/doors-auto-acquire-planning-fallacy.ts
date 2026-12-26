// 意义引擎自动化规划谬误口径 · 真接线新功能片 (liudi-new-s5w240-1225, 2026-12-25)
//
// 管"估时不许只看内部视角":与过度自信/事后偏差/锚定分工——
// 过度自信管自信与命中对不对版,事后偏差管回忆挪移,锚定管
// 起点拖住终估;本片管规划谬误(planning fallacy)本身——
// 只按本任务最顺利情形估工期/成本,无视同类任务历史实际
// (外部视角/参考类),系统性低估,事后一再超期还自称意外。
// - 参考类必须齐:同类已完成任务的计划量与实际量逐件登记,
//   实际/计划比逐件重算,中位比与均值比分开报(均值被极端
//   超期拉高、中位看典型,两数不许互相冒充)。无参考类判
//   unknown-no-evidence——没查过同类实际,不许说估得准;
//   参考类条数低于注入下限判 insufficient-reference-class,
//   下限未注入同样不判定,不垫默认。参考件无证据引用判
//   reference-unproven,自报历史不冒充实测历史。
// - 外部视角修正逐件重算:修正估=内部估×中位比(典型口径)
//   与×均值比(期望口径)两数并报;声明修正估与重算不符判
//   uplift-mismatch。内部估低于修正估且差超注入容忍带判
//   planning-fallacy 并报低估量与低估率;容忍带未注入判
//   tolerance-not-injected,不垫默认。内部估已含缓冲仍低于
//   中位修正,照常点名,缓冲不冒充外部视角。
// - 事后对版:实际量在册时重算超估比=实际/内部估与
//   实际/修正估,实际超内部估超容忍带判 overrun-confirmed;
//   实际未出只登记预测不冒充已验证。声明超估比不符判
//   claim-mismatch,不许挑好看的数报。
// - 参考类对版:参考任务类别须与本任务类别全等,异类判
//   reference-class-mismatch 并逐件点名,拿简单任务历史
//   冒充复杂任务参考恒挡。计划量/实际量非正、内部估非正
//   直接抛。
// - 破例唯指挥官:明知低估仍按内部估排期须指挥官批准并
//   露出 override-used,自批不采信。运行须会员开关;法律
//   保留恒 held-legal。摘要变更 compromised 优先一切;覆盖
//   分母未注入恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquirePlanningFallacyReference {
  taskClass: string;
  planned: number;
  actual: number;
  evidenceRef?: string;
}

export interface AutoAcquirePlanningFallacyCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  taskClass: string;
  insideEstimate?: number;
  actualOutcome?: number;
  references?: AutoAcquirePlanningFallacyReference[];
  claimedUpliftedEstimate?: number;
  claimedOverrunRatio?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquirePlanningFallacyConfig {
  tolerance?: number;
  minReferences?: number;
  expectedJobs?: number;
}

export type AutoAcquirePlanningFallacyVerdict =
  | 'calibrated'
  | 'planning-fallacy'
  | 'overrun-confirmed'
  | 'uplift-mismatch'
  | 'claim-mismatch'
  | 'reference-class-mismatch'
  | 'reference-unproven'
  | 'insufficient-reference-class'
  | 'tolerance-not-injected'
  | 'incomplete'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquirePlanningFallacyResult {
  jobId: string;
  verdict: AutoAcquirePlanningFallacyVerdict;
  referenceCount: number;
  medianRatio: number | null;
  meanRatio: number | null;
  insideEstimate: number | null;
  upliftedMedian: number | null;
  upliftedMean: number | null;
  underestimate: number | null;
  underestimateRate: number | null;
  overrunRatio: number | null;
  overrunVsUplifted: number | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquirePlanningFallacySummary {
  jobs: number;
  valid: number;
  planningFallacy: number;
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
function pos(v: unknown, name: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) bad(`${name} 须正有限数`);
  return v;
}
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function evaluateAutoAcquirePlanningFallacy(
  c: AutoAcquirePlanningFallacyCase,
  config: AutoAcquirePlanningFallacyConfig = {},
  enabled = false,
): AutoAcquirePlanningFallacyResult {
  if (!c.jobId || !c.assetRef || !c.taskClass) bad('jobId/assetRef/taskClass 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (config.tolerance !== undefined && (!Number.isFinite(config.tolerance) || config.tolerance < 0)) bad('tolerance 非法');
  if (config.minReferences !== undefined && (!Number.isInteger(config.minReferences) || config.minReferences < 1)) bad('minReferences 非法');
  if (c.insideEstimate !== undefined) pos(c.insideEstimate, 'insideEstimate');
  if (c.actualOutcome !== undefined) pos(c.actualOutcome, 'actualOutcome');
  const refs = c.references ?? [];
  for (const r of refs) { pos(r.planned, 'planned'); pos(r.actual, 'actual'); }
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  const base = {
    jobId: c.jobId, referenceCount: refs.length,
    insideEstimate: c.insideEstimate ?? null,
    overrideUsed, estimateAllowed: false, passed: false,
    delivered: false as const, accepted: false as const, price: null, chainClosed: false as const,
  };
  const done = (verdict: AutoAcquirePlanningFallacyVerdict, reasons: string[],
    extra: Partial<AutoAcquirePlanningFallacyResult> = {}): AutoAcquirePlanningFallacyResult => ({
    ...base, verdict, medianRatio: null, meanRatio: null, upliftedMedian: null,
    upliftedMean: null, underestimate: null, underestimateRate: null,
    overrunRatio: null, overrunVsUplifted: null, reasons, ...extra,
    estimateAllowed: enabled && verdict === 'calibrated',
    passed: enabled && verdict === 'calibrated',
  });
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) return done('compromised', ['摘要变更']);
  if (c.legalHold) return done('held-legal', ['法律保留']);
  if (!c.membershipSwitchRef) return done('membership-switch-missing', ['运行须会员开关']);
  if (c.insideEstimate === undefined) return done('incomplete', ['内部估缺失不垫数']);
  if (refs.length === 0) return done('unknown-no-evidence', ['无参考类不许说估得准']);
  const alien = refs.filter((r) => r.taskClass !== c.taskClass);
  if (alien.length) return done('reference-class-mismatch', [`异类参考${alien.length}件`]);
  if (refs.some((r) => !r.evidenceRef)) return done('reference-unproven', ['参考件无证据引用']);
  const ratios = refs.map((r) => r.actual / r.planned);
  const med = median(ratios);
  const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  const upliftedMedian = c.insideEstimate * med;
  const upliftedMean = c.insideEstimate * mean;
  const underestimate = upliftedMedian - c.insideEstimate;
  const extra = {
    medianRatio: med, meanRatio: mean, upliftedMedian, upliftedMean,
    underestimate, underestimateRate: underestimate / upliftedMedian,
    overrunRatio: c.actualOutcome !== undefined ? c.actualOutcome / c.insideEstimate : null,
    overrunVsUplifted: c.actualOutcome !== undefined ? c.actualOutcome / upliftedMedian : null,
  };
  if (config.minReferences === undefined || refs.length < config.minReferences) {
    return done('insufficient-reference-class', ['参考类条数门未注入或不足'], extra);
  }
  if (config.tolerance === undefined) return done('tolerance-not-injected', ['容忍带未注入不垫默认'], extra);
  const tol = config.tolerance;
  if (c.claimedUpliftedEstimate !== undefined &&
      Math.abs(c.claimedUpliftedEstimate - upliftedMedian) > tol * upliftedMedian) {
    return done('uplift-mismatch', ['声明修正估与中位重算不符'], extra);
  }
  if (c.claimedOverrunRatio !== undefined && extra.overrunRatio !== null &&
      Math.abs(c.claimedOverrunRatio - extra.overrunRatio) > tol) {
    return done('claim-mismatch', ['声明超估比与重算不符'], extra);
  }
  if (extra.overrunRatio !== null && extra.overrunRatio - 1 > tol) {
    return done('overrun-confirmed', [`实际超内部估比${extra.overrunRatio}`], extra);
  }
  if (med - 1 > tol) {
    return done('planning-fallacy',
      [`内部估低于中位修正${underestimate}低估率${extra.underestimateRate}`, ...(overrideUsed ? ['override-used'] : [])], extra);
  }
  return done('calibrated', ['内部估与外部视角对版'], extra);
}

export function assertAutoAcquirePlanningFallacyAllowed(r: AutoAcquirePlanningFallacyResult): void {
  if (!r.estimateAllowed) bad(`规划谬误口径未放行:${r.verdict}`);
}

export function summarizeAutoAcquirePlanningFallacy(
  cases: AutoAcquirePlanningFallacyCase[],
  config: AutoAcquirePlanningFallacyConfig = {},
  enabled = false,
): AutoAcquirePlanningFallacySummary {
  const results = cases.map((c) => evaluateAutoAcquirePlanningFallacy(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}`).join('|'));
  const declared = cases.find((c) => c.declaredFingerprint)?.declaredFingerprint;
  const valid = results.filter((r) => r.verdict === 'calibrated').length;
  return {
    jobs: cases.length, valid,
    planningFallacy: results.filter((r) => r.verdict === 'planning-fallacy').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint, fingerprintMatches: declared ? declared === fingerprint : null,
    duplicateAssets,
    passed: enabled && cases.length > 0 && valid === cases.length && duplicateAssets.length === 0,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
