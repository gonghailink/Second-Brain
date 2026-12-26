// 意义引擎总线会员归因片 · 新功能(liudi-new-s6w107-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员转化归因口径模型,不真收费、不真发奖、不真开通、不碰 D1、
//   不部署。归因判定备齐≠已真转化≠已发奖≠已收费≠已送达,金额
//   不出现不计算,price=null。归因只回答「这次付费转化记在哪些
//   触点名下、各占多少」,不直接产生任何权益。
// - 与推荐/邀请/赠送/认领片分工:那四片管各自渠道的权益发放,
//   本片管跨渠道归因本身——同一用户转化前可能被推荐、邀请、
//   活动、自然搜索多触点触达,归因权重总和恒为 10000 万分比,
//   一次转化不许被多个渠道各记一份全量(防双计发奖)。
// - 模型四类登记不自创:first-touch 全记首触、last-touch 全记
//   末触、linear 均分、position-based 首末各 40% 中间均分
//   20%(单触点 100%,双触点各 50%)。声明权重逐触点与模型
//   重算全等才采信,和不为 10000 恒挡;余数确定性分配不垫数。
// - 触点账:渠道九类登记;每触点须时刻+证据,推荐/邀请/赠送/
//   认领/活动/合作渠道另须 64 位凭证摘要,原文码不进账;触点
//   须在转化之前且在归因窗(配置注入天数,未配置不归因)内,
//   窗外旧触点不冒充本次转化功劳,转化后触点恒挡。自归因
//   (来源=转化人本人)恒挡;有对价买归因恒挡;合作/运营渠道
//   与高级档转化须指挥官批准证据。
// - 转化账:转化须付费档+证据;无触点明标 unattributed 不垫
//   归因;退费/撤销转化判 clawback 归因收回逐件点名;同一
//   用户同一转化时刻多案抢归因逐件点名不双计;摘要跨案复用
//   逐件点名。用户与用户 AI 同一权限同一开关,不另开 AI 案。
// - 声明总数/逐模型数/指纹重算全等,空批恒不通过,单批超上限
//   挡下分批,重复不双计。指纹为 FNV-1a 轻哈希,不冒充签名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 归因模型登记:模型外不自创。 */
export const MEMBERSHIP_ATTRIBUTION_MODELS = [
  'first-touch',
  'last-touch',
  'linear',
  'position-based',
] as const;
export type MembershipAttributionModel = (typeof MEMBERSHIP_ATTRIBUTION_MODELS)[number];

/** 触点渠道登记:渠道外不自创。 */
export const MEMBERSHIP_ATTRIBUTION_CHANNELS = [
  'organic',
  'direct',
  'referral',
  'invite',
  'gift',
  'claim',
  'campaign',
  'partner',
  'operator',
] as const;
export type MembershipAttributionChannel = (typeof MEMBERSHIP_ATTRIBUTION_CHANNELS)[number];

/** 须凭证摘要的渠道:自然/直接无码可存,其余只存摘要不存原文。 */
const DIGEST_CHANNELS: readonly MembershipAttributionChannel[] = [
  'referral', 'invite', 'gift', 'claim', 'campaign', 'partner',
];

/** 一个转化前触点:只记渠道/来源/时刻/证据/摘要,不记原文码不记金额。 */
export interface MembershipTouchpoint {
  touchId: string;
  channel: MembershipAttributionChannel;
  /** 来源用户(推荐/邀请等渠道);不得是转化人本人。 */
  sourceUserId?: string | null;
  occurredAt: string;
  evidenceRef?: string | null;
  codeDigest?: string | null;
  rawCode?: string | null;
}

/** 一笔会员转化归因案:一次付费转化 + 转化前触点集 + 声明权重。 */
export interface MembershipAttribution {
  attributionId: string;
  model: MembershipAttributionModel;
  convertedUserId: string;
  /** 转化档:须付费档,免费注册不算付费转化归因。 */
  convertedTier: MembershipTier;
  convertedAt: string;
  conversionEvidenceRef?: string | null;
  touchpoints: MembershipTouchpoint[];
  /** 声明权重:touchId -> 万分比,逐触点与模型重算全等、和=10000。 */
  declaredWeightsBps: Record<string, number>;
  /** 有对价=买归因/买量冒充自然转化,恒挡。 */
  hasConsideration?: boolean;
  consentEvidenceRef?: string | null;
  approvalEvidenceRef?: string | null;
  idempotencyKey?: string | null;
  /** 退费/撤销转化时刻 ISO:出现即归因收回 clawback。 */
  refundedAt?: string | null;
  refundEvidenceRef?: string | null;
}

export interface AttributionConfig {
  /** 归因窗天数(配置注入):触点须在转化前此窗内,未配置不归因。 */
  attributionWindowDays?: number;
  maxTouchpoints?: number;
  maxBatchSize?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,使用断言抛。 */
  enabled?: boolean;
}

export type AttributionState =
  | 'attributed' // 权重对版归因成立(模型判定,≠真发奖)
  | 'unattributed' // 无触点,如实明标不垫归因
  | 'clawback' // 退费/撤销转化,归因收回
  | 'invalid';

export interface AttributionVerdict {
  attributionId: string;
  state: AttributionState;
  /** 模型重算权重:touchId -> 万分比,和恒 10000(无触点为空)。 */
  computedWeightsBps: Record<string, number>;
  /** 按渠道汇总的模型权重万分比。 */
  channelWeightsBps: Partial<Record<MembershipAttributionChannel, number>>;
  blockers: string[];
}

export interface AttributionSummary {
  total: number;
  byState: Record<AttributionState, number>;
  byModel: Record<MembershipAttributionModel, number>;
  /** 全批按渠道权重万分比合计(每案和 10000,跨案相加)。 */
  channelWeightsBps: Record<MembershipAttributionChannel, number>;
  reusedDigestAttributionIds: string[];
  duplicateIdempotencyAttributionIds: string[];
  /** 同一用户同一转化时刻多案抢归因逐件点名。 */
  contestedConversionAttributionIds: string[];
  fingerprint: string;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  localUnpushed: true;
}

const DAY_MS = 86_400_000;
const DIGEST_RE = /^[0-9a-f]{64}$/i;
export const ATTRIBUTION_TOTAL_BPS = 10_000;

function parseIso(value: string | null | undefined, field: string): number | null {
  if (value === null || value === undefined) return null;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error(`bad iso ${field}: ${value}`);
  return ms;
}
function requireText(v: string | null | undefined): boolean {
  return typeof v === 'string' && v.trim().length > 0;
}

/** 触点按时刻升序(同时刻按 touchId 定序,确定性不靠输入序)。 */
function sortedTouches(a: MembershipAttribution): MembershipTouchpoint[] {
  return [...a.touchpoints].sort((x, y) =>
    Date.parse(x.occurredAt) - Date.parse(y.occurredAt) || x.touchId.localeCompare(y.touchId));
}

/**
 * 模型权重重算(万分比整数,和恒 10000):
 * first/last 全量单触点;linear 均分余数归末触点;
 * position-based 单触点 10000、双触点各 5000、
 * 三触点以上首末各 4000 中间均分 2000 余数归最后一个中间触点。
 */
export function computeAttributionWeightsBps(
  model: MembershipAttributionModel,
  orderedTouchIds: string[],
): Record<string, number> {
  if (!MEMBERSHIP_ATTRIBUTION_MODELS.includes(model)) throw new Error(`unknown attribution model: ${model}`);
  const n = orderedTouchIds.length;
  const weights: Record<string, number> = {};
  if (n === 0) return weights;
  for (const id of orderedTouchIds) weights[id] = 0;
  if (model === 'first-touch') {
    weights[orderedTouchIds[0]] = ATTRIBUTION_TOTAL_BPS;
  } else if (model === 'last-touch') {
    weights[orderedTouchIds[n - 1]] = ATTRIBUTION_TOTAL_BPS;
  } else if (model === 'linear') {
    const each = Math.floor(ATTRIBUTION_TOTAL_BPS / n);
    for (const id of orderedTouchIds) weights[id] = each;
    weights[orderedTouchIds[n - 1]] += ATTRIBUTION_TOTAL_BPS - each * n;
  } else if (n === 1) {
    weights[orderedTouchIds[0]] = ATTRIBUTION_TOTAL_BPS;
  } else if (n === 2) {
    weights[orderedTouchIds[0]] = 5_000;
    weights[orderedTouchIds[1]] = 5_000;
  } else {
    weights[orderedTouchIds[0]] = 4_000;
    weights[orderedTouchIds[n - 1]] = 4_000;
    const middle = orderedTouchIds.slice(1, n - 1);
    const each = Math.floor(2_000 / middle.length);
    for (const id of middle) weights[id] = each;
    weights[middle[middle.length - 1]] += 2_000 - each * middle.length;
  }
  return weights;
}

function validateAttribution(a: MembershipAttribution): void {
  if (!requireText(a.attributionId)) throw new Error('attributionId required');
  if (!MEMBERSHIP_ATTRIBUTION_MODELS.includes(a.model)) throw new Error(`unknown attribution model: ${a.model}`);
  if (!requireText(a.convertedUserId)) throw new Error('convertedUserId required');
  if (!MEMBERSHIP_TIERS.includes(a.convertedTier)) throw new Error(`unknown converted tier: ${a.convertedTier}`);
  if (parseIso(a.convertedAt, 'convertedAt') === null) throw new Error('convertedAt required');
  parseIso(a.refundedAt, 'refundedAt');
  if (!Array.isArray(a.touchpoints)) throw new Error('touchpoints must be array');
  for (const t of a.touchpoints) {
    if (!requireText(t.touchId)) throw new Error('touchId required');
    if (!MEMBERSHIP_ATTRIBUTION_CHANNELS.includes(t.channel)) throw new Error(`unknown attribution channel: ${t.channel}`);
    if (parseIso(t.occurredAt, 'occurredAt') === null) throw new Error('occurredAt required');
  }
  if (a.declaredWeightsBps === null || typeof a.declaredWeightsBps !== 'object') {
    throw new Error('declaredWeightsBps required');
  }
  for (const [id, bps] of Object.entries(a.declaredWeightsBps)) {
    if (!Number.isInteger(bps) || bps < 0 || bps > ATTRIBUTION_TOTAL_BPS) {
      throw new Error(`declared weight out of range: ${id}=${bps}`);
    }
  }
}

function validateConfig(config: AttributionConfig): void {
  for (const [name, value] of [
    ['attributionWindowDays', config.attributionWindowDays],
    ['maxTouchpoints', config.maxTouchpoints],
    ['maxBatchSize', config.maxBatchSize],
  ] as const) {
    if (value !== undefined && (!Number.isInteger(value) || value <= 0)) {
      throw new Error(`${name} must be positive integer`);
    }
  }
}

/** 单案归因判定:只读判读,关着照常出数但 passed 恒 false。 */
export function judgeMembershipAttribution(
  a: MembershipAttribution,
  nowIso: string,
  config: AttributionConfig = {},
): AttributionVerdict {
  validateAttribution(a);
  validateConfig(config);
  const now = parseIso(nowIso, 'now');
  if (now === null) throw new Error('now required');
  const convertedAt = Date.parse(a.convertedAt);
  const refundedAt = parseIso(a.refundedAt, 'refundedAt');
  const touches = sortedTouches(a);

  const blockers: string[] = [];
  if (a.convertedTier === 'free') blockers.push('free-conversion-not-attributable');
  if (!requireText(a.conversionEvidenceRef)) blockers.push('conversion-evidence-missing');
  if (convertedAt > now) blockers.push('converted-in-future');
  if (a.hasConsideration) blockers.push('consideration-bought-attribution-blocked');
  if (!requireText(a.consentEvidenceRef)) blockers.push('consent-evidence-missing');
  if (!requireText(a.idempotencyKey)) blockers.push('idempotency-key-missing');
  if (config.attributionWindowDays === undefined) blockers.push('attribution-window-unconfigured');
  if (config.maxTouchpoints === undefined) blockers.push('max-touchpoints-unconfigured');
  else if (touches.length > config.maxTouchpoints) blockers.push('touchpoints-over-cap');
  if (a.convertedTier === 'high' && !requireText(a.approvalEvidenceRef)) {
    blockers.push('high-tier-approval-missing');
  }

  const seenTouch = new Set<string>();
  for (const t of touches) {
    if (seenTouch.has(t.touchId)) blockers.push(`duplicate-touch:${t.touchId}`);
    seenTouch.add(t.touchId);
    const at = Date.parse(t.occurredAt);
    if (!requireText(t.evidenceRef)) blockers.push(`touch-evidence-missing:${t.touchId}`);
    if (requireText(t.rawCode)) blockers.push(`raw-code-in-ledger:${t.touchId}`);
    if (DIGEST_CHANNELS.includes(t.channel) &&
        (!requireText(t.codeDigest) || !DIGEST_RE.test(t.codeDigest as string))) {
      blockers.push(`touch-digest-missing-or-bad:${t.touchId}`);
    }
    if (t.sourceUserId != null && t.sourceUserId === a.convertedUserId) {
      blockers.push(`self-attribution-blocked:${t.touchId}`);
    }
    if ((t.channel === 'partner' || t.channel === 'operator') && !requireText(a.approvalEvidenceRef)) {
      blockers.push(`partner-operator-approval-missing:${t.touchId}`);
    }
    if (at > convertedAt) blockers.push(`touch-after-conversion:${t.touchId}`);
    if (at > now) blockers.push(`touch-in-future:${t.touchId}`);
    if (config.attributionWindowDays !== undefined &&
        at < convertedAt - config.attributionWindowDays * DAY_MS) {
      blockers.push(`touch-outside-window:${t.touchId}`);
    }
  }

  const computedWeightsBps = computeAttributionWeightsBps(a.model, touches.map((t) => t.touchId));
  if (touches.length > 0) {
    const declaredSum = Object.values(a.declaredWeightsBps).reduce((s, v) => s + v, 0);
    if (declaredSum !== ATTRIBUTION_TOTAL_BPS) blockers.push('declared-weights-sum-not-10000');
    for (const t of touches) {
      if (a.declaredWeightsBps[t.touchId] === undefined) blockers.push(`declared-weight-missing:${t.touchId}`);
      else if (a.declaredWeightsBps[t.touchId] !== computedWeightsBps[t.touchId]) {
        blockers.push(`declared-weight-mismatch:${t.touchId}`);
      }
    }
    for (const id of Object.keys(a.declaredWeightsBps)) {
      if (!seenTouch.has(id)) blockers.push(`declared-weight-unknown-touch:${id}`);
    }
  } else if (Object.keys(a.declaredWeightsBps).length > 0) {
    blockers.push('declared-weights-without-touchpoints');
  }

  if (refundedAt !== null) {
    if (refundedAt < convertedAt) blockers.push('refund-before-conversion');
    if (!requireText(a.refundEvidenceRef)) blockers.push('refund-evidence-missing');
  }

  const channelWeightsBps: Partial<Record<MembershipAttributionChannel, number>> = {};
  for (const t of touches) {
    channelWeightsBps[t.channel] = (channelWeightsBps[t.channel] ?? 0) + (computedWeightsBps[t.touchId] ?? 0);
  }

  let state: AttributionState;
  if (blockers.length > 0) state = 'invalid';
  else if (refundedAt !== null) state = 'clawback';
  else if (touches.length === 0) state = 'unattributed';
  else state = 'attributed';

  return { attributionId: a.attributionId, state, computedWeightsBps, channelWeightsBps, blockers };
}

function fingerprintOf(cases: MembershipAttribution[]): string {
  const canonical = [...cases]
    .sort((x, y) => x.attributionId.localeCompare(y.attributionId))
    .map((a) => `${a.attributionId}|${a.model}|${a.convertedUserId}|${a.convertedTier}|${a.convertedAt}|${sortedTouches(a).map((t) => `${t.touchId}:${t.channel}:${t.occurredAt}`).join(',')}`)
    .join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export interface AttributionBatchDeclaration {
  declaredTotal: number;
  declaredByModel: Record<MembershipAttributionModel, number>;
  declaredFingerprint: string;
}

/** 批量归因汇总:声明对版+摘要/幂等防重+同转化抢归因,空批恒不通过。 */
export function summarizeMembershipAttributions(
  cases: MembershipAttribution[],
  nowIso: string,
  config: AttributionConfig = {},
  declaration?: AttributionBatchDeclaration,
): AttributionSummary {
  validateConfig(config);
  const seen = new Set<string>();
  for (const a of cases) {
    validateAttribution(a);
    if (seen.has(a.attributionId)) throw new Error(`duplicate attributionId: ${a.attributionId}`);
    seen.add(a.attributionId);
  }
  const byState: Record<AttributionState, number> = {
    attributed: 0, unattributed: 0, clawback: 0, invalid: 0,
  };
  const byModel: Record<MembershipAttributionModel, number> = {
    'first-touch': 0, 'last-touch': 0, linear: 0, 'position-based': 0,
  };
  const channelWeightsBps = Object.fromEntries(
    MEMBERSHIP_ATTRIBUTION_CHANNELS.map((c) => [c, 0]),
  ) as Record<MembershipAttributionChannel, number>;
  const digestOwners = new Map<string, string[]>();
  const idempotencyOwners = new Map<string, string[]>();
  const conversionOwners = new Map<string, string[]>();
  for (const a of cases) {
    const verdict = judgeMembershipAttribution(a, nowIso, config);
    byState[verdict.state] += 1;
    byModel[a.model] += 1;
    if (verdict.state === 'attributed') {
      for (const [channel, bps] of Object.entries(verdict.channelWeightsBps)) {
        channelWeightsBps[channel as MembershipAttributionChannel] += bps as number;
      }
    }
    for (const t of a.touchpoints) {
      if (requireText(t.codeDigest)) {
        const key = (t.codeDigest as string).toLowerCase();
        const owners = digestOwners.get(key) ?? [];
        if (!owners.includes(a.attributionId)) owners.push(a.attributionId);
        digestOwners.set(key, owners);
      }
    }
    if (requireText(a.idempotencyKey)) {
      const key = a.idempotencyKey as string;
      idempotencyOwners.set(key, [...(idempotencyOwners.get(key) ?? []), a.attributionId]);
    }
    const conversionKey = `${a.convertedUserId}|${a.convertedAt}`;
    conversionOwners.set(conversionKey, [...(conversionOwners.get(conversionKey) ?? []), a.attributionId]);
  }
  const dup = (m: Map<string, string[]>) => [...m.values()].filter((ids) => ids.length > 1).flat().sort();
  const reusedDigestAttributionIds = dup(digestOwners);
  const duplicateIdempotencyAttributionIds = dup(idempotencyOwners);
  const contestedConversionAttributionIds = dup(conversionOwners);
  const fingerprint = fingerprintOf(cases);
  const declarationOk =
    declaration === undefined ||
    (declaration.declaredTotal === cases.length &&
      MEMBERSHIP_ATTRIBUTION_MODELS.every((m) => declaration.declaredByModel[m] === byModel[m]) &&
      declaration.declaredFingerprint === fingerprint);
  const passed =
    config.enabled === true &&
    cases.length > 0 &&
    (config.maxBatchSize === undefined || cases.length <= config.maxBatchSize) &&
    byState.invalid === 0 &&
    byState.unattributed === 0 &&
    reusedDigestAttributionIds.length === 0 &&
    duplicateIdempotencyAttributionIds.length === 0 &&
    contestedConversionAttributionIds.length === 0 &&
    declarationOk;
  return {
    total: cases.length, byState, byModel, channelWeightsBps,
    reusedDigestAttributionIds, duplicateIdempotencyAttributionIds, contestedConversionAttributionIds,
    fingerprint, passed,
    delivered: false, accepted: false, price: null, chainClosed: false, localUnpushed: true,
  };
}

/** 归因使用门:默认关抛;开着也须 attributed 才许拿去发奖判定。 */
export function assertAttributionUsable(
  a: MembershipAttribution,
  nowIso: string,
  config: AttributionConfig = {},
): void {
  if (config.enabled !== true) throw new Error('membership attribution disabled (default off)');
  const verdict = judgeMembershipAttribution(a, nowIso, config);
  if (verdict.state !== 'attributed') {
    throw new Error(`attribution not usable: state=${verdict.state} blockers=${verdict.blockers.join(',')}`);
  }
}
