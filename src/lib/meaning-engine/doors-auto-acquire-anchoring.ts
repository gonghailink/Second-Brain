// 意义引擎自动化锚定口径 · 真接线新功能片 (liudi-new-s5w230-1225, 2026-12-25)
//
// 管"被第一个数拽住":与满意化/极小极大/期望值分工——
// 满意化管够好就停,极小极大管最坏保底,期望值管概率加权;
// 本片管锚定效应(anchoring)本身:先见的锚值把最终估计
// 往自己身上拽,调整不足还自称独立判断。
// - 三数齐才判定:锚值 anchorUnits、盲估 independentUnits
//   (不见锚时的独立估计)、终估 finalUnits 缺一判 incomplete
//   不垫;无锚来源引用判 anchor-unproven,不拿随手写的数
//   冒充真锚;锚与盲估相等判 degenerate-anchor,锚定指数
//   恒 null 不冒充测过。
// - 锚定指数逐件重算:adjustment=|终估-锚|,
//   required=|盲估-锚|,指数=1-adjustment/required;终估=锚
//   指数 1(全被拽住),终估=盲估指数 0(完全调整到位),
//   越过盲估指数为负(过度调整)如实登记不截断;方向分账:
//   终估落在锚与盲估之间/停在锚上/越过盲估/反向远离
//   逐件点名,反向远离不冒充去锚定。声明指数与重算不符
//   判 anchoring-mismatch 不采信。
// - 门槛注入才判定:指数上限 maxAnchoringIndex 未注入恒
//   null 不判定不垫默认上限,注入后超限判 anchored;
//   锚相关性:锚明标无关(irrelevant)时指数上限更严须另
//   注入 maxIrrelevantAnchoringIndex,未注入不拿相关锚的
//   上限冒充无关锚上限,判 irrelevant-anchor-unjudged
//   明标未判;无关锚还拽得动是更重的锚定,单独点名。
// - 去锚证据:声称已去锚(debiased)须盲估先于锚记录的
//   时刻证据 blindRecordedAt 早于 anchorSeenAt,缺一或
//   顺序反判 debias-unproven,不拿口头去锚冒充真盲估。
// - 破例唯指挥官:超限仍要用终估须指挥官批准并露出
//   override-used,自批不采信。运行须会员开关;法律保留
//   恒 held-legal。摘要变更 compromised 优先一切;覆盖
//   分母未注入恒 null。一律抽象单位,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireAnchoringCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  anchorUnits?: number | null;
  anchorSourceRef?: string;
  anchorRelevant?: boolean;
  independentUnits?: number | null;
  finalUnits?: number | null;
  declaredAnchoringIndex?: number | null;
  declaredFingerprint?: string;
  debiasedClaimed?: boolean;
  blindRecordedAt?: string;
  anchorSeenAt?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireAnchoringConfig {
  maxAnchoringIndex?: number;
  maxIrrelevantAnchoringIndex?: number;
  expectedJobs?: number;
}

export type AutoAcquireAnchoringVerdict =
  | 'deanchored'
  | 'anchored'
  | 'irrelevant-anchor-unjudged'
  | 'degenerate-anchor'
  | 'anchor-unproven'
  | 'debias-unproven'
  | 'anchoring-mismatch'
  | 'incomplete'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export type AutoAcquireAnchoringDirection =
  | 'at-anchor'
  | 'between'
  | 'at-independent'
  | 'overshoot'
  | 'away'
  | null;

export interface AutoAcquireAnchoringResult {
  jobId: string;
  verdict: AutoAcquireAnchoringVerdict;
  anchoringIndex: number | null;
  adjustmentUnits: number | null;
  requiredAdjustmentUnits: number | null;
  direction: AutoAcquireAnchoringDirection;
  anchorRelevant: boolean | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireAnchoringSummary {
  jobs: number;
  deanchored: number;
  anchored: number;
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
const EPS = 1e-9;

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

export function evaluateAutoAcquireAnchoring(
  c: AutoAcquireAnchoringCase,
  config: AutoAcquireAnchoringConfig = {},
  enabled = false,
): AutoAcquireAnchoringResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (c.anchorSourceRef && FORBIDDEN.test(c.anchorSourceRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  for (const [k, v] of [['anchorUnits', c.anchorUnits], ['independentUnits', c.independentUnits],
    ['finalUnits', c.finalUnits], ['declaredAnchoringIndex', c.declaredAnchoringIndex]] as const) {
    if (v != null) num(v, k);
  }
  const reasons: string[] = [];
  const hasAnchor = c.anchorUnits != null;
  const hasIndependent = c.independentUnits != null;
  const hasFinal = c.finalUnits != null;
  const degenerate = hasAnchor && hasIndependent
    && Math.abs(c.anchorUnits! - c.independentUnits!) <= EPS;
  let index: number | null = null;
  let adjustment: number | null = null;
  let required: number | null = null;
  let direction: AutoAcquireAnchoringDirection = null;
  if (hasAnchor && hasIndependent && hasFinal && !degenerate) {
    adjustment = Math.abs(c.finalUnits! - c.anchorUnits!);
    required = Math.abs(c.independentUnits! - c.anchorUnits!);
    index = 1 - adjustment / required;
    const lo = Math.min(c.anchorUnits!, c.independentUnits!);
    const hi = Math.max(c.anchorUnits!, c.independentUnits!);
    if (Math.abs(c.finalUnits! - c.anchorUnits!) <= EPS) direction = 'at-anchor';
    else if (Math.abs(c.finalUnits! - c.independentUnits!) <= EPS) direction = 'at-independent';
    else if (c.finalUnits! > lo && c.finalUnits! < hi) direction = 'between';
    else if ((c.independentUnits! > c.anchorUnits! && c.finalUnits! > c.independentUnits!)
      || (c.independentUnits! < c.anchorUnits! && c.finalUnits! < c.independentUnits!)) {
      direction = 'overshoot';
    } else direction = 'away';
  }
  const relevant = c.anchorRelevant ?? null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const blindAt = c.blindRecordedAt ? Date.parse(c.blindRecordedAt) : NaN;
  const seenAt = c.anchorSeenAt ? Date.parse(c.anchorSeenAt) : NaN;
  const debiasProven = Number.isFinite(blindAt) && Number.isFinite(seenAt) && blindAt < seenAt;
  const limit = relevant === false
    ? config.maxIrrelevantAnchoringIndex
    : config.maxAnchoringIndex;
  const overLimit = limit !== undefined && index !== null && index > limit;

  let verdict: AutoAcquireAnchoringVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (!hasAnchor && !hasIndependent && !hasFinal) {
    verdict = 'unknown-no-evidence'; reasons.push('锚/盲估/终估全无,不垫判定');
  } else if (!hasAnchor || !hasIndependent || !hasFinal) {
    verdict = 'incomplete';
    reasons.push('锚值/盲估/终估缺一不判定,不拿终估冒充独立判断');
  } else if (!c.anchorSourceRef) {
    verdict = 'anchor-unproven'; reasons.push('锚无来源引用,不拿随手写的数冒充真锚');
  } else if (degenerate) {
    verdict = 'degenerate-anchor';
    reasons.push('锚与盲估相等,锚定指数恒 null,不冒充测过锚定');
  } else if (c.declaredAnchoringIndex != null
    && Math.abs(c.declaredAnchoringIndex - index!) > 1e-6) {
    verdict = 'anchoring-mismatch';
    reasons.push(`声明锚定指数 ${c.declaredAnchoringIndex} 与重算 ${index} 不符`);
  } else if (c.debiasedClaimed && !debiasProven) {
    verdict = 'debias-unproven';
    reasons.push('声称已去锚但盲估先于见锚的时刻证据缺失或顺序反,不冒充真盲估');
  } else if (relevant === false && config.maxIrrelevantAnchoringIndex === undefined && !overrideUsed) {
    verdict = 'irrelevant-anchor-unjudged';
    reasons.push(`锚明标无关,无关锚指数上限未注入不拿相关锚上限冒充,指数 ${index} 明标未判`);
  } else if (overLimit && !overrideUsed) {
    verdict = 'anchored';
    reasons.push(`锚定指数 ${index} 超注入上限 ${limit},调整 ${adjustment}/${required} 不足,终估被锚拽住`);
  } else {
    verdict = 'deanchored';
    reasons.push(overrideUsed && overLimit
      ? '经指挥官破例放行,不冒充已去锚'
      : `锚定指数 ${index},方向 ${direction},调整 ${adjustment}/${required}`);
    if (limit === undefined) reasons.push('指数上限未注入,只登记指数不垫判定门槛');
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  if (direction === 'away') reasons.push('终估反向远离锚与盲估,不冒充去锚定');
  if (direction === 'overshoot') reasons.push('终估越过盲估,指数为负如实登记不截断');
  const passed = enabled && verdict === 'deanchored';
  return {
    jobId: c.jobId, verdict,
    anchoringIndex: index,
    adjustmentUnits: adjustment,
    requiredAdjustmentUnits: required,
    direction,
    anchorRelevant: relevant,
    overrideUsed, estimateAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireAnchoring(
  cases: AutoAcquireAnchoringCase[],
  config: AutoAcquireAnchoringConfig = {},
  enabled = false,
): AutoAcquireAnchoringSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireAnchoring(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.anchoringIndex}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    deanchored: results.filter((r) => r.verdict === 'deanchored').length,
    anchored: results.filter((r) => r.verdict === 'anchored').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireAnchoringUsable(
  c: AutoAcquireAnchoringCase,
  config: AutoAcquireAnchoringConfig = {},
  enabled = false,
): AutoAcquireAnchoringResult {
  const r = evaluateAutoAcquireAnchoring(c, config, enabled);
  if (!r.estimateAllowed) bad(`锚定判定 ${r.verdict} 不许用终估`);
  return r;
}
