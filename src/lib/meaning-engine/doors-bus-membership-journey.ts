// 意义引擎总线会员旅程片 · 新功能(liudi-new-s6w109-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员旅程口径模型,不真收费、不真开通、不真追踪用户、不碰 D1、
//   不部署。旅程判定备齐≠已真转化≠已收费≠已送达,金额不出现
//   不计算,price=null。旅程只回答「一个用户从被触达到付费、留存、
//   流失、召回走到了哪一步、每步证据齐不齐、有没有跳步或停滞」,
//   不直接产生任何权益,也不替代各渠道权益片的发放判定。
// - 与触点/归因片分工:触点片管单个触点本身成立与否,归因片管
//   一次转化在多触点间分权重;本片管单个用户跨阶段的旅程序列
//   本身——阶段顺序、转移合法性、停滞与流失、漏斗到达数。旅程
//   里引用触点只记 touchpointId,不重判触点成立与否。
// - 阶段十类登记不自创,转移图写死:discovered→registered→
//   activated→trial/converted→onboarded→engaged→renewed,
//   任一非终态可 churned,churned 只许 reactivated 重新进门,
//   reactivated 后回到 activated/trial/converted。不许跳过注册
//   直接付费,不许没激活就开通,不许流失后不经召回直接续费。
// - 阶段专属件:registered 须同意证据;converted 须付费档+转化
//   证据+同意证据(免费注册不算付费转化);trial 须试用档位
//   声明;renewed 须续费证据;churned 须流失成因登记+证据;
//   reactivated 须重新同意证据。档位只进不退,唯 churned 回
//   free、reactivated 重新声明;降档走降级片不在旅程里偷偷发生。
// - 行为人:只认 user/user-ai/operator/system;用户 AI 与用户同一
//   权限同一开关,actorUserId 出现须等于旅程用户,不另开 AI 旅程;
//   operator 代推进须批准证据+用户同意证据双齐,运营不能替用户
//   走完旅程;system 只许记 discovered/churned 两类系统判定阶段。
// - 序列与时序:事件序号从 1 连续、时刻不倒退、未来事件恒挡;
//   事件 id 与幂等键旅程内唯一;原文码/原文 IP/原文设备号不进账。
// - 停滞与上限:非终态距最后事件超停滞天数(配置注入)判 stalled
//   明标不冒充活跃;旅程总时长上限、事件数上限配置注入,超限
//   点名;声明当前阶段/当前档与事件推导不一致逐件点名不采信。
// - 漏斗汇总:逐阶段到达旅程数如实数,转化率分母为零恒 null
//   不垫;同一用户多条未终态旅程逐件点名防双计;声明总数/逐
//   状态数/指纹重算全等,空批恒不通过。指纹 FNV-1a 轻哈希,
//   不冒充签名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 旅程阶段登记:阶段外不自创。 */
export const MEMBERSHIP_JOURNEY_STAGES = [
  'discovered',
  'registered',
  'activated',
  'trial',
  'converted',
  'onboarded',
  'engaged',
  'renewed',
  'churned',
  'reactivated',
] as const;
export type MembershipJourneyStage = (typeof MEMBERSHIP_JOURNEY_STAGES)[number];

/** 转移图:每阶段只许进登记的下一阶段,图外转移恒挡。 */
export const JOURNEY_TRANSITIONS: Record<MembershipJourneyStage, readonly MembershipJourneyStage[]> = {
  discovered: ['registered', 'churned'],
  registered: ['activated', 'churned'],
  activated: ['trial', 'converted', 'churned'],
  trial: ['converted', 'churned'],
  converted: ['onboarded', 'churned'],
  onboarded: ['engaged', 'renewed', 'churned'],
  engaged: ['renewed', 'churned'],
  renewed: ['engaged', 'renewed', 'churned'],
  churned: ['reactivated'],
  reactivated: ['activated', 'trial', 'converted', 'churned'],
};

/** 流失成因登记:成因外不自创。 */
export const JOURNEY_CHURN_REASONS = [
  'price',
  'no-need',
  'switched-away',
  'quality',
  'payment-failed',
  'inactive-expired',
  'unknown',
] as const;
export type JourneyChurnReason = (typeof JOURNEY_CHURN_REASONS)[number];

/** 行为人类别登记:类别外不自创。 */
export const JOURNEY_ACTORS = ['user', 'user-ai', 'operator', 'system'] as const;
export type JourneyActor = (typeof JOURNEY_ACTORS)[number];

const TIER_RANK: Record<MembershipTier, number> = { free: 0, entry: 1, mid: 2, high: 3 };
/** system 只许记的系统判定阶段。 */
const SYSTEM_STAGES: readonly MembershipJourneyStage[] = ['discovered', 'churned'];

/** 一笔旅程事件:只记阶段/时刻/证据/档位声明,不记原文标识不记金额。 */
export interface MembershipJourneyEvent {
  eventId: string;
  sequenceNo: number;
  stage: MembershipJourneyStage;
  occurredAt: string;
  actor: JourneyActor;
  /** 行为人用户:出现须等于旅程用户(用户 AI 同一权限)。 */
  actorUserId?: string | null;
  evidenceRef?: string | null;
  consentEvidenceRef?: string | null;
  /** operator 代推进的批准证据。 */
  approvalEvidenceRef?: string | null;
  /** 本事件后的档位声明;converted/trial/reactivated 必填。 */
  tierAfter?: MembershipTier | null;
  /** 引用的触点(触点片判定,不在本片重判)。 */
  touchpointId?: string | null;
  churnReason?: JourneyChurnReason | null;
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  idempotencyKey?: string | null;
}

/** 一条会员旅程:一个用户的一串阶段事件。 */
export interface MembershipJourney {
  journeyId: string;
  userId: string;
  events: MembershipJourneyEvent[];
  /** 声明当前阶段:须与最后事件推导全等,不等不采信。 */
  declaredCurrentStage?: MembershipJourneyStage | null;
  declaredCurrentTier?: MembershipTier | null;
  idempotencyKey?: string | null;
}

export interface JourneyConfig {
  /** 停滞天数(配置注入):非终态距最后事件超过即 stalled,未配置不判停滞也不判活跃通过。 */
  stallDays?: number;
  /** 旅程总时长上限天数(配置注入):首末事件跨度超限点名。 */
  maxJourneyDays?: number;
  maxEventsPerJourney?: number;
  maxBatchSize?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,使用断言抛。 */
  enabled?: boolean;
}

export type JourneyState =
  | 'in-progress' // 非终态且未停滞(模型判定,≠真活跃)
  | 'converted' // 已到 converted 及之后且未流失
  | 'churned' // 最后阶段流失,终态(召回另走 reactivated)
  | 'stalled' // 非终态停滞超窗,明标不冒充活跃
  | 'invalid';

export interface JourneyVerdict {
  journeyId: string;
  state: JourneyState;
  currentStage: MembershipJourneyStage | null;
  currentTier: MembershipTier | null;
  /** 到达过的阶段(去重,按首次到达序)。 */
  reachedStages: MembershipJourneyStage[];
  /** 距最后事件天数;无事件 null 不垫。 */
  daysSinceLastEvent: number | null;
  blockers: string[];
}

export interface JourneySummary {
  total: number;
  byState: Record<JourneyState, number>;
  /** 逐阶段到达旅程数(漏斗):一旅程一阶段只计一次。 */
  reachedByStage: Record<MembershipJourneyStage, number>;
  /** 注册→付费转化率;注册分母为零恒 null。 */
  registrationToConversionRate: number | null;
  /** 付费→流失率;付费分母为零恒 null。 */
  conversionToChurnRate: number | null;
  /** 同一用户多条未终态旅程逐件点名。 */
  concurrentJourneyIds: string[];
  duplicateIdempotencyJourneyIds: string[];
  fingerprint: string;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  localUnpushed: true;
}

const DAY_MS = 86_400_000;

function parseIso(value: string | null | undefined, field: string): number | null {
  if (value === null || value === undefined) return null;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error(`bad iso ${field}: ${value}`);
  return ms;
}
function requireText(v: string | null | undefined): boolean {
  return typeof v === 'string' && v.trim().length > 0;
}

function validateJourney(j: MembershipJourney): void {
  if (!requireText(j.journeyId)) throw new Error('journeyId required');
  if (!requireText(j.userId)) throw new Error('userId required');
  if (!Array.isArray(j.events)) throw new Error('events must be array');
  if (j.declaredCurrentStage != null && !MEMBERSHIP_JOURNEY_STAGES.includes(j.declaredCurrentStage)) {
    throw new Error(`unknown declared stage: ${j.declaredCurrentStage}`);
  }
  if (j.declaredCurrentTier != null && !MEMBERSHIP_TIERS.includes(j.declaredCurrentTier)) {
    throw new Error(`unknown declared tier: ${j.declaredCurrentTier}`);
  }
  for (const e of j.events) {
    if (!requireText(e.eventId)) throw new Error('eventId required');
    if (!Number.isInteger(e.sequenceNo) || e.sequenceNo <= 0) {
      throw new Error(`sequenceNo must be positive integer: ${e.sequenceNo}`);
    }
    if (!MEMBERSHIP_JOURNEY_STAGES.includes(e.stage)) throw new Error(`unknown stage: ${e.stage}`);
    if (!JOURNEY_ACTORS.includes(e.actor)) throw new Error(`unknown actor: ${e.actor}`);
    if (parseIso(e.occurredAt, 'occurredAt') === null) throw new Error('occurredAt required');
    if (e.tierAfter != null && !MEMBERSHIP_TIERS.includes(e.tierAfter)) {
      throw new Error(`unknown tierAfter: ${e.tierAfter}`);
    }
    if (e.churnReason != null && !JOURNEY_CHURN_REASONS.includes(e.churnReason)) {
      throw new Error(`unknown churn reason: ${e.churnReason}`);
    }
  }
}

function validateConfig(config: JourneyConfig): void {
  for (const [name, value] of [
    ['stallDays', config.stallDays],
    ['maxJourneyDays', config.maxJourneyDays],
    ['maxEventsPerJourney', config.maxEventsPerJourney],
    ['maxBatchSize', config.maxBatchSize],
  ] as const) {
    if (value !== undefined && (!Number.isInteger(value) || value <= 0)) {
      throw new Error(`${name} must be positive integer`);
    }
  }
}

/** 单条旅程判定:只读判读,关着照常出数但 passed 恒 false。 */
export function judgeMembershipJourney(
  j: MembershipJourney,
  nowIso: string,
  config: JourneyConfig = {},
): JourneyVerdict {
  validateJourney(j);
  validateConfig(config);
  const now = parseIso(nowIso, 'now');
  if (now === null) throw new Error('now required');
  const blockers: string[] = [];
  const events = [...j.events].sort((x, y) => x.sequenceNo - y.sequenceNo);

  if (events.length === 0) blockers.push('empty-journey');
  if (!requireText(j.idempotencyKey)) blockers.push('journey-idempotency-key-missing');
  if (config.maxEventsPerJourney !== undefined && events.length > config.maxEventsPerJourney) {
    blockers.push('too-many-events');
  }
  if (config.stallDays === undefined) blockers.push('stall-window-unconfigured');

  const seenEventIds = new Set<string>();
  const seenIdem = new Set<string>();
  const reachedStages: MembershipJourneyStage[] = [];
  let currentTier: MembershipTier | null = null;
  let prev: MembershipJourneyEvent | null = null;

  events.forEach((e, idx) => {
    const at = Date.parse(e.occurredAt);
    if (e.sequenceNo !== idx + 1) blockers.push(`sequence-gap-or-duplicate:${e.eventId}`);
    if (seenEventIds.has(e.eventId)) blockers.push(`duplicate-event-id:${e.eventId}`);
    seenEventIds.add(e.eventId);
    if (!requireText(e.idempotencyKey)) blockers.push(`event-idempotency-key-missing:${e.eventId}`);
    else if (seenIdem.has(e.idempotencyKey as string)) {
      blockers.push(`duplicate-event-idempotency:${e.eventId}`);
    } else seenIdem.add(e.idempotencyKey as string);
    if (!requireText(e.evidenceRef)) blockers.push(`evidence-missing:${e.eventId}`);
    if (at > now) blockers.push(`event-in-future:${e.eventId}`);
    if (prev !== null && at < Date.parse(prev.occurredAt)) {
      blockers.push(`event-time-regressed:${e.eventId}`);
    }
    if (requireText(e.rawCode)) blockers.push(`raw-code-in-ledger:${e.eventId}`);
    if (requireText(e.rawIp)) blockers.push(`raw-ip-in-ledger:${e.eventId}`);
    if (requireText(e.rawDeviceId)) blockers.push(`raw-device-id-in-ledger:${e.eventId}`);

    // 转移合法性:首事件只许 discovered/registered,其后照转移图。
    if (prev === null) {
      if (e.stage !== 'discovered' && e.stage !== 'registered') {
        blockers.push(`journey-must-start-at-discovery-or-registration:${e.eventId}`);
      }
    } else if (!JOURNEY_TRANSITIONS[prev.stage].includes(e.stage)) {
      blockers.push(`illegal-transition:${prev.stage}->${e.stage}:${e.eventId}`);
    }
    if (!reachedStages.includes(e.stage)) reachedStages.push(e.stage);

    // 行为人门。
    if (e.actorUserId != null && e.actorUserId !== j.userId) {
      blockers.push(`actor-user-mismatch:${e.eventId}`);
    }
    if (e.actor === 'operator') {
      if (!requireText(e.approvalEvidenceRef)) blockers.push(`operator-approval-missing:${e.eventId}`);
      if (!requireText(e.consentEvidenceRef)) blockers.push(`operator-consent-missing:${e.eventId}`);
    }
    if (e.actor === 'system' && !SYSTEM_STAGES.includes(e.stage)) {
      blockers.push(`system-actor-stage-not-allowed:${e.eventId}`);
    }

    // 阶段专属件。
    if (e.stage === 'registered' && !requireText(e.consentEvidenceRef)) {
      blockers.push(`registration-consent-missing:${e.eventId}`);
    }
    if (e.stage === 'trial') {
      if (e.tierAfter == null) blockers.push(`trial-tier-missing:${e.eventId}`);
      else if (e.tierAfter === 'free') blockers.push(`trial-tier-must-be-paid-shape:${e.eventId}`);
    }
    if (e.stage === 'converted') {
      if (e.tierAfter == null || e.tierAfter === 'free') {
        blockers.push(`converted-tier-must-be-paid:${e.eventId}`);
      }
      if (!requireText(e.consentEvidenceRef)) blockers.push(`conversion-consent-missing:${e.eventId}`);
    }
    if (e.stage === 'renewed' && !requireText(e.evidenceRef)) {
      blockers.push(`renewal-evidence-missing:${e.eventId}`);
    }
    if (e.stage === 'churned') {
      if (e.churnReason == null) blockers.push(`churn-reason-missing:${e.eventId}`);
      if (e.tierAfter != null && e.tierAfter !== 'free') {
        blockers.push(`churned-tier-must-return-free:${e.eventId}`);
      }
    }
    if (e.stage === 'reactivated' && !requireText(e.consentEvidenceRef)) {
      blockers.push(`reactivation-consent-missing:${e.eventId}`);
    }

    // 档位只进不退:churned 回 free、reactivated 重新声明除外。
    if (e.tierAfter != null) {
      if (
        currentTier !== null &&
        TIER_RANK[e.tierAfter] < TIER_RANK[currentTier] &&
        e.stage !== 'churned' &&
        e.stage !== 'reactivated'
      ) {
        blockers.push(`tier-regressed-in-journey:${e.eventId}`);
      }
      currentTier = e.stage === 'churned' ? 'free' : e.tierAfter;
    } else if (e.stage === 'churned') {
      currentTier = 'free';
    }
    prev = e;
  });

  const last = events.length > 0 ? events[events.length - 1] : null;
  const currentStage = last?.stage ?? null;
  if (j.declaredCurrentStage != null && j.declaredCurrentStage !== currentStage) {
    blockers.push('declared-stage-mismatch');
  }
  if (j.declaredCurrentTier != null && j.declaredCurrentTier !== currentTier) {
    blockers.push('declared-tier-mismatch');
  }
  if (events.length > 1 && config.maxJourneyDays !== undefined) {
    const spanDays = (Date.parse(events[events.length - 1].occurredAt) - Date.parse(events[0].occurredAt)) / DAY_MS;
    if (spanDays > config.maxJourneyDays) blockers.push('journey-duration-over-cap');
  }

  const daysSinceLastEvent = last === null ? null : (now - Date.parse(last.occurredAt)) / DAY_MS;
  let state: JourneyState;
  if (blockers.length > 0) state = 'invalid';
  else if (currentStage === 'churned') state = 'churned';
  else if (
    config.stallDays !== undefined &&
    daysSinceLastEvent !== null &&
    daysSinceLastEvent > config.stallDays
  ) state = 'stalled';
  else if (
    currentStage !== null &&
    ['converted', 'onboarded', 'engaged', 'renewed'].includes(currentStage)
  ) state = 'converted';
  else state = 'in-progress';

  return {
    journeyId: j.journeyId, state, currentStage, currentTier,
    reachedStages, daysSinceLastEvent, blockers,
  };
}

function fingerprintOf(journeys: MembershipJourney[]): string {
  const canonical = [...journeys]
    .sort((x, y) => x.journeyId.localeCompare(y.journeyId))
    .map((j) => `${j.journeyId}|${j.userId}|${[...j.events]
      .sort((a, b) => a.sequenceNo - b.sequenceNo)
      .map((e) => `${e.sequenceNo}:${e.stage}@${e.occurredAt}`)
      .join(',')}`)
    .join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export interface JourneyBatchDeclaration {
  declaredTotal: number;
  declaredByState: Record<JourneyState, number>;
  declaredFingerprint: string;
}

/** 批量旅程汇总:漏斗到达数+转化/流失率+并发旅程点名,空批恒不通过。 */
export function summarizeMembershipJourneys(
  journeys: MembershipJourney[],
  nowIso: string,
  config: JourneyConfig = {},
  declaration?: JourneyBatchDeclaration,
): JourneySummary {
  validateConfig(config);
  const seen = new Set<string>();
  for (const j of journeys) {
    validateJourney(j);
    if (seen.has(j.journeyId)) throw new Error(`duplicate journeyId: ${j.journeyId}`);
    seen.add(j.journeyId);
  }
  const byState: Record<JourneyState, number> = {
    'in-progress': 0, converted: 0, churned: 0, stalled: 0, invalid: 0,
  };
  const reachedByStage = Object.fromEntries(
    MEMBERSHIP_JOURNEY_STAGES.map((s) => [s, 0]),
  ) as Record<MembershipJourneyStage, number>;
  const verdicts = journeys.map((j) => judgeMembershipJourney(j, nowIso, config));
  for (const v of verdicts) {
    byState[v.state] += 1;
    for (const s of v.reachedStages) reachedByStage[s] += 1;
  }

  // 同一用户多条未终态(非 churned/invalid)旅程逐件点名防双计。
  const activeByUser = new Map<string, string[]>();
  journeys.forEach((j, i) => {
    const st = verdicts[i].state;
    if (st === 'in-progress' || st === 'converted' || st === 'stalled') {
      activeByUser.set(j.userId, [...(activeByUser.get(j.userId) ?? []), j.journeyId]);
    }
  });
  const concurrentJourneyIds = [...activeByUser.values()]
    .filter((ids) => ids.length > 1).flat().sort();

  const idemOwners = new Map<string, string[]>();
  for (const j of journeys) {
    if (requireText(j.idempotencyKey)) {
      const key = j.idempotencyKey as string;
      idemOwners.set(key, [...(idemOwners.get(key) ?? []), j.journeyId]);
    }
  }
  const duplicateIdempotencyJourneyIds = [...idemOwners.values()]
    .filter((ids) => ids.length > 1).flat().sort();

  const registered = reachedByStage.registered;
  const converted = reachedByStage.converted;
  // 付费后流失只数先到 converted 再到 churned 的旅程,注册前流失不算。
  const churnedAfterConversion = verdicts.filter((v) => {
    const ci = v.reachedStages.indexOf('converted');
    const hi = v.reachedStages.lastIndexOf('churned');
    return ci >= 0 && hi > ci;
  }).length;
  const fingerprint = fingerprintOf(journeys);
  const declarationOk =
    declaration === undefined ||
    (declaration.declaredTotal === journeys.length &&
      (Object.keys(byState) as JourneyState[]).every((s) => declaration.declaredByState[s] === byState[s]) &&
      declaration.declaredFingerprint === fingerprint);
  const passed =
    config.enabled === true &&
    journeys.length > 0 &&
    (config.maxBatchSize === undefined || journeys.length <= config.maxBatchSize) &&
    byState.invalid === 0 &&
    concurrentJourneyIds.length === 0 &&
    duplicateIdempotencyJourneyIds.length === 0 &&
    declarationOk;
  return {
    total: journeys.length, byState, reachedByStage,
    registrationToConversionRate: registered === 0 ? null : converted / registered,
    conversionToChurnRate: converted === 0 ? null : churnedAfterConversion / converted,
    concurrentJourneyIds, duplicateIdempotencyJourneyIds,
    fingerprint, passed,
    delivered: false, accepted: false, price: null, chainClosed: false, localUnpushed: true,
  };
}

/** 旅程使用门:默认关抛;开着也须非 invalid 才许拿去漏斗判定。 */
export function assertJourneyUsable(
  j: MembershipJourney,
  nowIso: string,
  config: JourneyConfig = {},
): void {
  if (config.enabled !== true) throw new Error('membership journey disabled (default off)');
  const verdict = judgeMembershipJourney(j, nowIso, config);
  if (verdict.state === 'invalid') {
    throw new Error(`journey not usable: state=${verdict.state} blockers=${verdict.blockers.join(',')}`);
  }
}
