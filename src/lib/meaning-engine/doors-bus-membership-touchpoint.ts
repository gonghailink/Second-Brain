// 意义引擎总线会员触点片 · 新功能(liudi-new-s6w108-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员触点口径模型,不真收费、不真发奖、不真开通、不真追踪用户、
//   不碰 D1、不部署。触点判定备齐≠已真触达≠已转化≠已发奖≠
//   已收费≠已送达,金额不出现不计算,price=null。
// - 与归因/推荐/邀请/赠送/认领片分工:归因片管一次转化在多个
//   触点间怎样分权重,渠道片管各自权益发放;本片管单个触点本身
//   ——谁在何时经哪个渠道被触达、证据与同意齐不齐、核验过没有、
//   还在不在留存窗内、是不是重复刷量。触点不成立,归因片不许
//   拿它分权重;触点成立也不直接产生任何权益。
// - 渠道沿用归因片九类登记不另开一套;触点种类八类登记,种类与
//   渠道须相容(开码只许带码渠道、打开分享只许推荐/邀请),
//   自然/直接触点不许挂来源用户与凭证摘要冒充渠道功劳,
//   推荐/邀请/赠送/认领须来源用户+64 位凭证摘要,活动/合作
//   须活动引用+摘要,原文码/原文 IP/原文设备号不进账只存摘要。
// - 同意与隐私:每触点须同意证据;同意撤回后触点判 withdrawn
//   不许再用;自触达(来源=被触达本人)、有对价买触点、疑似
//   机器人流量恒挡;合作/运营渠道触点须指挥官批准证据。
// - 核验双席:登记席与核验席分开,自登自核不采信;未核验明标
//   pending-verification 不冒充成立;席位只认 commander/liudi/
//   S1..S6,james 非日常席、未知席逐件点名。登记滞后(发生到
//   入账)上限配置注入,超限旧账不冒充新触点。
// - 留存与失效:留存天数配置注入未配置不判定成立,恰到留存截止
//   即 expired 不许再拿去归因;作废须时刻+成因登记+证据,作废
//   后不复活;未来触点/未来核验/未来撤回恒挡。
// - 批量防刷:同用户同渠道同来源在去重窗(配置注入分钟)内重复
//   触点逐件点名;同用户同渠道单日频次上限配置注入,超限逐件
//   点名;摘要跨触点复用、幂等键重复逐件点名;同用户旅程序号
//   重复/与时刻倒序逐件点名,要求连续时序号缺口点名不垫。
// - 声明总数/逐渠道数/指纹重算全等,空批恒不通过,单批超上限
//   挡下分批,重复不双计。指纹为 FNV-1a 轻哈希,不冒充签名。
//   用户与用户 AI 同一权限同一开关,不另开 AI 触点案。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import {
  MEMBERSHIP_ATTRIBUTION_CHANNELS,
  type MembershipAttributionChannel,
} from './doors-bus-membership-attribution';

export type MembershipTouchpointChannel = MembershipAttributionChannel;
export const MEMBERSHIP_TOUCHPOINT_CHANNELS = MEMBERSHIP_ATTRIBUTION_CHANNELS;

/** 触点种类登记:种类外不自创。 */
export const MEMBERSHIP_TOUCHPOINT_KINDS = [
  'impression',
  'click',
  'visit',
  'content-view',
  'share-open',
  'code-open',
  'signup-start',
  'checkout-start',
] as const;
export type MembershipTouchpointKind = (typeof MEMBERSHIP_TOUCHPOINT_KINDS)[number];

/** 作废成因登记:成因外不自创。 */
export const TOUCHPOINT_INVALIDATION_REASONS = [
  'fraud',
  'bot-traffic',
  'duplicate-record',
  'wrong-user',
  'consent-error',
  'operator-error',
] as const;
export type TouchpointInvalidationReason = (typeof TOUCHPOINT_INVALIDATION_REASONS)[number];

const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'] as const;
/** 须来源用户+凭证摘要的渠道。 */
const SOURCE_CHANNELS: readonly MembershipTouchpointChannel[] = ['referral', 'invite', 'gift', 'claim'];
/** 须活动引用+凭证摘要的渠道。 */
const CAMPAIGN_CHANNELS: readonly MembershipTouchpointChannel[] = ['campaign', 'partner'];
/** 不许挂来源/摘要冒充渠道功劳的渠道。 */
const PLAIN_CHANNELS: readonly MembershipTouchpointChannel[] = ['organic', 'direct'];

/** 一笔会员触点:只记渠道/种类/时刻/证据/摘要,不记原文码不记金额。 */
export interface MembershipTouchpointRecord {
  touchpointId: string;
  /** 被触达用户;用户 AI 触达记同一用户,不另开 AI 案。 */
  userId: string;
  channel: MembershipTouchpointChannel;
  kind: MembershipTouchpointKind;
  /** 来源用户(推荐/邀请/赠送/认领渠道);不得是被触达本人。 */
  sourceUserId?: string | null;
  campaignRef?: string | null;
  occurredAt: string;
  /** 入账时刻:不得早于发生时刻,滞后上限配置注入。 */
  recordedAt: string;
  evidenceRef?: string | null;
  consentEvidenceRef?: string | null;
  /** 同意撤回时刻 ISO:出现即 withdrawn 不许再用。 */
  consentWithdrawnAt?: string | null;
  codeDigest?: string | null;
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  /** 同用户旅程序号(正整数):重复/倒序/缺口逐件点名。 */
  sequenceNo: number;
  recorderSeat: string;
  verifierSeat?: string | null;
  verifiedAt?: string | null;
  verificationEvidenceRef?: string | null;
  approvalEvidenceRef?: string | null;
  /** 有对价=买触点/买量冒充自然触达,恒挡。 */
  hasConsideration?: boolean;
  botSuspected?: boolean;
  idempotencyKey?: string | null;
  invalidatedAt?: string | null;
  invalidationReason?: TouchpointInvalidationReason | null;
  invalidationEvidenceRef?: string | null;
}

export interface TouchpointConfig {
  /** 留存天数(配置注入):恰到截止即 expired,未配置不判定成立。 */
  retentionDays?: number;
  /** 登记滞后上限小时(配置注入):超限旧账不冒充新触点。 */
  maxRecordLagHours?: number;
  /** 去重窗分钟(配置注入):同用户同渠道同来源窗内重复逐件点名。 */
  dedupWindowMinutes?: number;
  /** 同用户同渠道单日频次上限(配置注入):超限逐件点名。 */
  maxPerUserChannelPerDay?: number;
  /** 要求同用户旅程序号从 1 连续:缺口点名挡 passed。 */
  requireContiguousSequence?: boolean;
  maxBatchSize?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,使用断言抛。 */
  enabled?: boolean;
}

export type TouchpointState =
  | 'valid' // 核验齐且在留存窗内(模型判定,≠真触达≠真转化)
  | 'pending-verification' // 未核验,如实明标不冒充成立
  | 'expired' // 过留存截止,不许再拿去归因
  | 'invalidated' // 已作废,不复活
  | 'withdrawn' // 同意已撤回,不许再用
  | 'invalid';

export interface TouchpointVerdict {
  touchpointId: string;
  state: TouchpointState;
  /** 留存截止时刻 ISO;留存未配置时 null 不垫。 */
  retentionEndsAt: string | null;
  blockers: string[];
}

export interface TouchpointSummary {
  total: number;
  byState: Record<TouchpointState, number>;
  byChannel: Record<MembershipTouchpointChannel, number>;
  byKind: Record<MembershipTouchpointKind, number>;
  /** 去重窗内同用户同渠道同来源重复触点逐件点名。 */
  duplicateWindowTouchpointIds: string[];
  /** 同用户同渠道单日超频次上限逐件点名。 */
  overFrequencyTouchpointIds: string[];
  reusedDigestTouchpointIds: string[];
  duplicateIdempotencyTouchpointIds: string[];
  /** 同用户序号重复/与时刻倒序逐件点名。 */
  sequenceConflictTouchpointIds: string[];
  /** 要求连续时序号有缺口的用户逐件点名。 */
  sequenceGapUserIds: string[];
  fingerprint: string;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  localUnpushed: true;
}

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;
const DIGEST_RE = /^[0-9a-f]{64}$/i;

function parseIso(value: string | null | undefined, field: string): number | null {
  if (value === null || value === undefined) return null;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error(`bad iso ${field}: ${value}`);
  return ms;
}
function requireText(v: string | null | undefined): boolean {
  return typeof v === 'string' && v.trim().length > 0;
}

function validateRecord(r: MembershipTouchpointRecord): void {
  if (!requireText(r.touchpointId)) throw new Error('touchpointId required');
  if (!requireText(r.userId)) throw new Error('userId required');
  if (!MEMBERSHIP_TOUCHPOINT_CHANNELS.includes(r.channel)) {
    throw new Error(`unknown touchpoint channel: ${r.channel}`);
  }
  if (!MEMBERSHIP_TOUCHPOINT_KINDS.includes(r.kind)) {
    throw new Error(`unknown touchpoint kind: ${r.kind}`);
  }
  if (parseIso(r.occurredAt, 'occurredAt') === null) throw new Error('occurredAt required');
  if (parseIso(r.recordedAt, 'recordedAt') === null) throw new Error('recordedAt required');
  parseIso(r.consentWithdrawnAt, 'consentWithdrawnAt');
  parseIso(r.verifiedAt, 'verifiedAt');
  parseIso(r.invalidatedAt, 'invalidatedAt');
  if (!Number.isInteger(r.sequenceNo) || r.sequenceNo <= 0) {
    throw new Error(`sequenceNo must be positive integer: ${r.sequenceNo}`);
  }
  if (!requireText(r.recorderSeat)) throw new Error('recorderSeat required');
  if (r.invalidationReason != null && !TOUCHPOINT_INVALIDATION_REASONS.includes(r.invalidationReason)) {
    throw new Error(`unknown invalidation reason: ${r.invalidationReason}`);
  }
}

function validateConfig(config: TouchpointConfig): void {
  for (const [name, value] of [
    ['retentionDays', config.retentionDays],
    ['maxRecordLagHours', config.maxRecordLagHours],
    ['dedupWindowMinutes', config.dedupWindowMinutes],
    ['maxPerUserChannelPerDay', config.maxPerUserChannelPerDay],
    ['maxBatchSize', config.maxBatchSize],
  ] as const) {
    if (value !== undefined && (!Number.isInteger(value) || value <= 0)) {
      throw new Error(`${name} must be positive integer`);
    }
  }
}

/** 单笔触点判定:只读判读,关着照常出数但 passed 恒 false。 */
export function judgeMembershipTouchpoint(
  r: MembershipTouchpointRecord,
  nowIso: string,
  config: TouchpointConfig = {},
): TouchpointVerdict {
  validateRecord(r);
  validateConfig(config);
  const now = parseIso(nowIso, 'now');
  if (now === null) throw new Error('now required');
  const occurredAt = Date.parse(r.occurredAt);
  const recordedAt = Date.parse(r.recordedAt);
  const withdrawnAt = parseIso(r.consentWithdrawnAt, 'consentWithdrawnAt');
  const verifiedAt = parseIso(r.verifiedAt, 'verifiedAt');
  const invalidatedAt = parseIso(r.invalidatedAt, 'invalidatedAt');

  const blockers: string[] = [];
  if (!requireText(r.evidenceRef)) blockers.push('evidence-missing');
  if (!requireText(r.consentEvidenceRef)) blockers.push('consent-evidence-missing');
  if (!requireText(r.idempotencyKey)) blockers.push('idempotency-key-missing');
  if (r.hasConsideration) blockers.push('consideration-bought-touchpoint-blocked');
  if (r.botSuspected) blockers.push('bot-traffic-suspected-blocked');
  if (requireText(r.rawCode)) blockers.push('raw-code-in-ledger');
  if (requireText(r.rawIp)) blockers.push('raw-ip-in-ledger');
  if (requireText(r.rawDeviceId)) blockers.push('raw-device-id-in-ledger');
  if (occurredAt > now) blockers.push('occurred-in-future');
  if (recordedAt < occurredAt) blockers.push('recorded-before-occurred');
  if (recordedAt > now) blockers.push('recorded-in-future');
  if (config.maxRecordLagHours === undefined) blockers.push('record-lag-unconfigured');
  else if (recordedAt - occurredAt > config.maxRecordLagHours * HOUR_MS) {
    blockers.push('record-lag-over-cap');
  }
  if (config.retentionDays === undefined) blockers.push('retention-unconfigured');

  // 渠道专属件与种类相容。
  if (SOURCE_CHANNELS.includes(r.channel)) {
    if (!requireText(r.sourceUserId)) blockers.push('source-user-missing');
    if (!requireText(r.codeDigest) || !DIGEST_RE.test(r.codeDigest as string)) {
      blockers.push('code-digest-missing-or-bad');
    }
  }
  if (CAMPAIGN_CHANNELS.includes(r.channel)) {
    if (!requireText(r.campaignRef)) blockers.push('campaign-ref-missing');
    if (!requireText(r.codeDigest) || !DIGEST_RE.test(r.codeDigest as string)) {
      blockers.push('code-digest-missing-or-bad');
    }
  }
  if (PLAIN_CHANNELS.includes(r.channel)) {
    if (requireText(r.sourceUserId)) blockers.push('plain-channel-with-source-user');
    if (requireText(r.codeDigest)) blockers.push('plain-channel-with-code-digest');
    if (requireText(r.campaignRef)) blockers.push('plain-channel-with-campaign-ref');
  }
  if (r.sourceUserId != null && r.sourceUserId === r.userId) blockers.push('self-touchpoint-blocked');
  if ((r.channel === 'partner' || r.channel === 'operator') && !requireText(r.approvalEvidenceRef)) {
    blockers.push('partner-operator-approval-missing');
  }
  if (r.kind === 'code-open' && !SOURCE_CHANNELS.includes(r.channel) && !CAMPAIGN_CHANNELS.includes(r.channel)) {
    blockers.push('code-open-on-codeless-channel');
  }
  if (r.kind === 'share-open' && r.channel !== 'referral' && r.channel !== 'invite') {
    blockers.push('share-open-outside-referral-invite');
  }

  // 登记/核验双席。
  if (!(SEATS as readonly string[]).includes(r.recorderSeat)) {
    blockers.push(`recorder-seat-not-registered:${r.recorderSeat}`);
  }
  const verified = verifiedAt !== null || requireText(r.verifierSeat);
  if (verified) {
    if (verifiedAt === null) blockers.push('verified-at-missing');
    if (!requireText(r.verifierSeat)) blockers.push('verifier-seat-missing');
    else if (!(SEATS as readonly string[]).includes(r.verifierSeat as string)) {
      blockers.push(`verifier-seat-not-registered:${r.verifierSeat}`);
    } else if (r.verifierSeat === r.recorderSeat) blockers.push('self-verification-not-accepted');
    if (!requireText(r.verificationEvidenceRef)) blockers.push('verification-evidence-missing');
    if (verifiedAt !== null && verifiedAt < occurredAt) blockers.push('verified-before-occurred');
    if (verifiedAt !== null && verifiedAt > now) blockers.push('verified-in-future');
  }

  if (withdrawnAt !== null) {
    if (withdrawnAt < occurredAt) blockers.push('consent-withdrawn-before-occurred');
    if (withdrawnAt > now) blockers.push('consent-withdrawn-in-future');
  }
  if (invalidatedAt !== null || r.invalidationReason != null) {
    if (invalidatedAt === null) blockers.push('invalidated-at-missing');
    if (r.invalidationReason == null) blockers.push('invalidation-reason-missing');
    if (!requireText(r.invalidationEvidenceRef)) blockers.push('invalidation-evidence-missing');
    if (invalidatedAt !== null && invalidatedAt < occurredAt) blockers.push('invalidated-before-occurred');
    if (invalidatedAt !== null && invalidatedAt > now) blockers.push('invalidated-in-future');
  }

  const retentionEndsAt = config.retentionDays === undefined
    ? null
    : new Date(occurredAt + config.retentionDays * DAY_MS).toISOString();

  let state: TouchpointState;
  if (blockers.length > 0) state = 'invalid';
  else if (withdrawnAt !== null) state = 'withdrawn';
  else if (invalidatedAt !== null) state = 'invalidated';
  else if (retentionEndsAt !== null && now >= Date.parse(retentionEndsAt)) state = 'expired';
  else if (!verified) state = 'pending-verification';
  else state = 'valid';

  return { touchpointId: r.touchpointId, state, retentionEndsAt, blockers };
}

function fingerprintOf(records: MembershipTouchpointRecord[]): string {
  const canonical = [...records]
    .sort((x, y) => x.touchpointId.localeCompare(y.touchpointId))
    .map((r) => `${r.touchpointId}|${r.userId}|${r.channel}|${r.kind}|${r.occurredAt}|${r.sequenceNo}`)
    .join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export interface TouchpointBatchDeclaration {
  declaredTotal: number;
  declaredByChannel: Record<MembershipTouchpointChannel, number>;
  declaredFingerprint: string;
}

/** 批量触点汇总:声明对版+去重窗/频次防刷+序号对版,空批恒不通过。 */
export function summarizeMembershipTouchpoints(
  records: MembershipTouchpointRecord[],
  nowIso: string,
  config: TouchpointConfig = {},
  declaration?: TouchpointBatchDeclaration,
): TouchpointSummary {
  validateConfig(config);
  const seen = new Set<string>();
  for (const r of records) {
    validateRecord(r);
    if (seen.has(r.touchpointId)) throw new Error(`duplicate touchpointId: ${r.touchpointId}`);
    seen.add(r.touchpointId);
  }
  const byState: Record<TouchpointState, number> = {
    valid: 0, 'pending-verification': 0, expired: 0, invalidated: 0, withdrawn: 0, invalid: 0,
  };
  const byChannel = Object.fromEntries(
    MEMBERSHIP_TOUCHPOINT_CHANNELS.map((c) => [c, 0]),
  ) as Record<MembershipTouchpointChannel, number>;
  const byKind = Object.fromEntries(
    MEMBERSHIP_TOUCHPOINT_KINDS.map((k) => [k, 0]),
  ) as Record<MembershipTouchpointKind, number>;
  for (const r of records) {
    byState[judgeMembershipTouchpoint(r, nowIso, config).state] += 1;
    byChannel[r.channel] += 1;
    byKind[r.kind] += 1;
  }

  // 去重窗:同用户同渠道同来源(无来源记空)窗内第二笔起逐件点名。
  const duplicateWindowTouchpointIds: string[] = [];
  if (config.dedupWindowMinutes !== undefined) {
    const groups = new Map<string, MembershipTouchpointRecord[]>();
    for (const r of records) {
      const key = `${r.userId}|${r.channel}|${r.sourceUserId ?? ''}|${r.campaignRef ?? ''}`;
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }
    for (const group of groups.values()) {
      const ordered = [...group].sort((x, y) =>
        Date.parse(x.occurredAt) - Date.parse(y.occurredAt) || x.touchpointId.localeCompare(y.touchpointId));
      for (let i = 1; i < ordered.length; i++) {
        const gap = Date.parse(ordered[i].occurredAt) - Date.parse(ordered[i - 1].occurredAt);
        if (gap <= config.dedupWindowMinutes * MINUTE_MS) {
          duplicateWindowTouchpointIds.push(ordered[i].touchpointId);
        }
      }
    }
    duplicateWindowTouchpointIds.sort();
  }

  // 单日频次:同用户同渠道同一 UTC 日超上限的超出部分逐件点名。
  const overFrequencyTouchpointIds: string[] = [];
  if (config.maxPerUserChannelPerDay !== undefined) {
    const groups = new Map<string, MembershipTouchpointRecord[]>();
    for (const r of records) {
      const day = r.occurredAt.slice(0, 10);
      const key = `${r.userId}|${r.channel}|${day}`;
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }
    for (const group of groups.values()) {
      const ordered = [...group].sort((x, y) =>
        Date.parse(x.occurredAt) - Date.parse(y.occurredAt) || x.touchpointId.localeCompare(y.touchpointId));
      for (const r of ordered.slice(config.maxPerUserChannelPerDay)) {
        overFrequencyTouchpointIds.push(r.touchpointId);
      }
    }
    overFrequencyTouchpointIds.sort();
  }

  const digestOwners = new Map<string, string[]>();
  const idempotencyOwners = new Map<string, string[]>();
  for (const r of records) {
    if (requireText(r.codeDigest)) {
      const key = (r.codeDigest as string).toLowerCase();
      digestOwners.set(key, [...(digestOwners.get(key) ?? []), r.touchpointId]);
    }
    if (requireText(r.idempotencyKey)) {
      const key = r.idempotencyKey as string;
      idempotencyOwners.set(key, [...(idempotencyOwners.get(key) ?? []), r.touchpointId]);
    }
  }
  const dup = (m: Map<string, string[]>) => [...m.values()].filter((ids) => ids.length > 1).flat().sort();
  const reusedDigestTouchpointIds = dup(digestOwners);
  const duplicateIdempotencyTouchpointIds = dup(idempotencyOwners);

  // 旅程序号:同用户序号重复或序号序与时刻序倒置逐件点名;缺口按需点名。
  const sequenceConflictTouchpointIds: string[] = [];
  const sequenceGapUserIds: string[] = [];
  const byUser = new Map<string, MembershipTouchpointRecord[]>();
  for (const r of records) byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r]);
  for (const [userId, group] of byUser) {
    const bySeq = [...group].sort((x, y) => x.sequenceNo - y.sequenceNo);
    for (let i = 1; i < bySeq.length; i++) {
      if (bySeq[i].sequenceNo === bySeq[i - 1].sequenceNo) {
        sequenceConflictTouchpointIds.push(bySeq[i - 1].touchpointId, bySeq[i].touchpointId);
      } else if (Date.parse(bySeq[i].occurredAt) < Date.parse(bySeq[i - 1].occurredAt)) {
        sequenceConflictTouchpointIds.push(bySeq[i].touchpointId);
      }
    }
    if (config.requireContiguousSequence === true) {
      const seqs = new Set(group.map((r) => r.sequenceNo));
      const max = Math.max(...seqs);
      for (let s = 1; s <= max; s++) {
        if (!seqs.has(s)) { sequenceGapUserIds.push(userId); break; }
      }
    }
  }
  const sequenceConflicts = [...new Set(sequenceConflictTouchpointIds)].sort();
  sequenceGapUserIds.sort();

  const fingerprint = fingerprintOf(records);
  const declarationOk =
    declaration === undefined ||
    (declaration.declaredTotal === records.length &&
      MEMBERSHIP_TOUCHPOINT_CHANNELS.every((c) => declaration.declaredByChannel[c] === byChannel[c]) &&
      declaration.declaredFingerprint === fingerprint);
  const passed =
    config.enabled === true &&
    records.length > 0 &&
    (config.maxBatchSize === undefined || records.length <= config.maxBatchSize) &&
    config.dedupWindowMinutes !== undefined &&
    config.maxPerUserChannelPerDay !== undefined &&
    byState.invalid === 0 &&
    byState['pending-verification'] === 0 &&
    duplicateWindowTouchpointIds.length === 0 &&
    overFrequencyTouchpointIds.length === 0 &&
    reusedDigestTouchpointIds.length === 0 &&
    duplicateIdempotencyTouchpointIds.length === 0 &&
    sequenceConflicts.length === 0 &&
    sequenceGapUserIds.length === 0 &&
    declarationOk;
  return {
    total: records.length, byState, byChannel, byKind,
    duplicateWindowTouchpointIds, overFrequencyTouchpointIds,
    reusedDigestTouchpointIds, duplicateIdempotencyTouchpointIds,
    sequenceConflictTouchpointIds: sequenceConflicts, sequenceGapUserIds,
    fingerprint, passed,
    delivered: false, accepted: false, price: null, chainClosed: false, localUnpushed: true,
  };
}

/** 触点使用门:默认关抛;开着也须 valid 才许拿去归因判定。 */
export function assertTouchpointUsable(
  r: MembershipTouchpointRecord,
  nowIso: string,
  config: TouchpointConfig = {},
): void {
  if (config.enabled !== true) throw new Error('membership touchpoint disabled (default off)');
  const verdict = judgeMembershipTouchpoint(r, nowIso, config);
  if (verdict.state !== 'valid') {
    throw new Error(`touchpoint not usable: state=${verdict.state} blockers=${verdict.blockers.join(',')}`);
  }
}
