// 意义引擎总线会员对差片 · 新功能(liudi-new-s6w95-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   两张会员快照之间的对差口径模型,不真收费、不碰 D1、不部署、
//   不真抓取任何用户状态。对差备齐≠已收费≠已开通售卖≠已迁移
//   ≠已回滚,金额不出现不计算,price=null 未定价。
// - 与快照/账本/报告/审计片分工:快照管时点定格本身,账本管逐笔
//   流水,报告管周期汇总,审计管抽样对账;本片管两照之间变了什么
//   ——增户/删户/升档/降档/状态变/开关变/到期变逐户逐项点名,
//   不拿总数相等掩盖逐户对换。用户权限=用户 AI 权限,同一会员
//   记录同一开关,一户一行对差,不另开 AI 行双计。
// - 时序硬门:后照 asOf 须晚于前照 asOf,两照不得是同一张
//   (snapshotId 相同恒挡),对差生成不得早于后照拍摄、不得在
//   未来;拿旧照冒充新照、倒序对差恒挡。
// - 变化须解释:删户/降档/开关由开到关/状态转 suspended 或
//   expired 逐户须解释证据,无解释逐户点名恒不通过,不悄悄
//   丢户、不悄悄降档、不悄悄关开关。升入付费档后照须权益证据,
//   后照过期还开开关逐户点名。
// - 声明数对版:增/删/升/降/状态变/开关变/未变声明数须与逐户
//   重算全等,未声明恒挡、不等逐项点名,不垫数凑平;对差指纹含
//   表头+逐户变化排序全字段(FNV-1a 轻哈希,明标不冒充密码学
//   签名),改变化不改声明指纹即对不上。两照全等明标 identical,
//   全等≠已复核(rechecked 恒 false,不冒充复核结论)。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';
import {
  MEMBERSHIP_SNAPSHOT_STATUSES,
  type MembershipSnapshot,
  type MembershipSnapshotEntry,
  type MembershipSnapshotStatus,
} from './doors-bus-membership-snapshot';

export type { MembershipTier, MembershipSnapshotStatus };

/** 逐户变化种类登记:种类外不自创,一户可多类并存不互掩。 */
export const MEMBERSHIP_DIFF_CHANGE_KINDS = [
  'added',
  'removed',
  'tier-upgraded',
  'tier-downgraded',
  'status-changed',
  'switch-on',
  'switch-off',
  'expiry-changed',
  'unchanged',
] as const;
export type MembershipDiffChangeKind =
  (typeof MEMBERSHIP_DIFF_CHANGE_KINDS)[number];

/** 对差表头:两照引用/生成/证据/解释/声明数/指纹。 */
export interface MembershipDiffHeader {
  diffId: string;
  generatedAt: string;
  evidenceRef?: string | null;
  /** 对差人;运营代对差须批准证据,不悄悄批量对差用户。 */
  differId?: string | null;
  operatorApprovalRef?: string | null;
  /** 逐户变化解释证据:删户/降档/关开关/转停用过期必填。 */
  explanations?: Record<string, string> | null;
  declaredAdded?: number | null;
  declaredRemoved?: number | null;
  declaredUpgraded?: number | null;
  declaredDowngraded?: number | null;
  declaredStatusChanged?: number | null;
  declaredSwitchChanged?: number | null;
  declaredUnchanged?: number | null;
  declaredFingerprint?: string | null;
}

export interface MembershipDiffConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,断言直接抛。 */
  enabled?: boolean;
  /** 单对差逐户上限(可配,数值不写死;默认只是口径起点)。 */
  maxUsers?: number;
}

/** 逐户对差一行:前后档位/状态/开关原样钉,变化种类逐项列。 */
export interface MembershipDiffRow {
  userId: string;
  kinds: MembershipDiffChangeKind[];
  beforeTier: MembershipTier | null;
  afterTier: MembershipTier | null;
  beforeStatus: MembershipSnapshotStatus | null;
  afterStatus: MembershipSnapshotStatus | null;
  beforeSwitch: boolean | null;
  afterSwitch: boolean | null;
  explanationRef: string | null;
}

export interface MembershipDiffEvaluation {
  diffId: string;
  beforeSnapshotId: string;
  afterSnapshotId: string;
  /** 两照逐户并集人数:增删不双计。 */
  totalUsers: number;
  addedUserIds: string[];
  removedUserIds: string[];
  upgradedUserIds: string[];
  downgradedUserIds: string[];
  statusChangedUserIds: string[];
  switchOnUserIds: string[];
  switchOffUserIds: string[];
  expiryChangedUserIds: string[];
  unchangedUserIds: string[];
  /** 须解释而无解释证据的逐户点名。 */
  unexplainedUserIds: string[];
  rows: MembershipDiffRow[];
  /** 两照逐户全等;全等≠已复核,rechecked 恒 false。 */
  identical: boolean;
  rechecked: false;
  fingerprint: string;
  problems: string[];
  /** 对差备齐只代表口径对版,不代表已收费/已迁移/已回滚。 */
  diffReady: boolean;
  sameRecordForUserAndAi: true;
  diffAmount: null;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

function tierRank(tier: MembershipTier): number {
  return MEMBERSHIP_TIERS.indexOf(tier);
}

interface IndexedSnapshot {
  byUser: Map<string, MembershipSnapshotEntry>;
  duplicates: string[];
}

function indexSnapshot(
  snapshot: MembershipSnapshot,
  label: 'before' | 'after',
  problems: string[],
): IndexedSnapshot {
  const byUser = new Map<string, MembershipSnapshotEntry>();
  const duplicates: string[] = [];
  if (snapshot.entries.length === 0) problems.push(`empty-${label}-snapshot`);
  for (const e of snapshot.entries) {
    if (!e.userId) {
      problems.push(`missing-user-id:${label}`);
      continue;
    }
    if (byUser.has(e.userId)) duplicates.push(e.userId);
    else byUser.set(e.userId, e);
    if (!(MEMBERSHIP_TIERS as readonly string[]).includes(e.tier)) {
      problems.push(`unknown-tier:${label}:${e.userId}`);
    }
    if (!(MEMBERSHIP_SNAPSHOT_STATUSES as readonly string[]).includes(e.status)) {
      problems.push(`unknown-status:${label}:${e.userId}`);
    }
    if (typeof e.switchEnabled !== 'boolean') {
      problems.push(`switch-state-unknown:${label}:${e.userId}`);
    }
    if (!e.evidenceRef) problems.push(`missing-entry-evidence:${label}:${e.userId}`);
  }
  if (duplicates.length > 0) {
    problems.push(`duplicate-users:${label}:${duplicates.join(',')}`);
  }
  return { byUser, duplicates };
}

function buildRows(
  header: MembershipDiffHeader,
  before: IndexedSnapshot,
  after: IndexedSnapshot,
): MembershipDiffRow[] {
  const userIds = [...new Set([...before.byUser.keys(), ...after.byUser.keys()])].sort();
  return userIds.map((userId) => {
    const b = before.byUser.get(userId) ?? null;
    const a = after.byUser.get(userId) ?? null;
    const kinds: MembershipDiffChangeKind[] = [];
    if (!b && a) kinds.push('added');
    if (b && !a) kinds.push('removed');
    if (b && a) {
      if (tierRank(a.tier) > tierRank(b.tier)) kinds.push('tier-upgraded');
      if (tierRank(a.tier) < tierRank(b.tier)) kinds.push('tier-downgraded');
      if (a.status !== b.status) kinds.push('status-changed');
      if (b.switchEnabled === false && a.switchEnabled === true) kinds.push('switch-on');
      if (b.switchEnabled === true && a.switchEnabled === false) kinds.push('switch-off');
      if ((a.expiresAt ?? null) !== (b.expiresAt ?? null)) kinds.push('expiry-changed');
      if (kinds.length === 0) kinds.push('unchanged');
    }
    return {
      userId,
      kinds,
      beforeTier: b?.tier ?? null,
      afterTier: a?.tier ?? null,
      beforeStatus: b?.status ?? null,
      afterStatus: a?.status ?? null,
      beforeSwitch: b ? b.switchEnabled : null,
      afterSwitch: a ? a.switchEnabled : null,
      explanationRef: header.explanations?.[userId] ?? null,
    };
  });
}

/**
 * 对差指纹:表头+两照 id/asOf+逐户变化排序全字段 FNV-1a 轻哈希
 * (明标不冒充密码学签名)。改任一变化/解释指纹即变,顺序无关。
 */
export function computeMembershipDiffFingerprint(
  header: MembershipDiffHeader,
  before: MembershipSnapshot,
  after: MembershipSnapshot,
): string {
  const rows = buildRows(
    header,
    indexSnapshot(before, 'before', []),
    indexSnapshot(after, 'after', []),
  );
  const payload = [
    header.diffId,
    header.generatedAt,
    header.evidenceRef ?? '',
    header.differId ?? '',
    before.snapshotId,
    before.asOf,
    after.snapshotId,
    after.asOf,
    ...rows.map((r) =>
      [
        r.userId,
        r.kinds.join('+'),
        r.beforeTier ?? '',
        r.afterTier ?? '',
        r.beforeStatus ?? '',
        r.afterStatus ?? '',
        r.beforeSwitch === null ? '' : r.beforeSwitch ? 'on' : 'off',
        r.afterSwitch === null ? '' : r.afterSwitch ? 'on' : 'off',
        r.explanationRef ?? '',
      ].join('|'),
    ),
  ].join('\n');
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * 对差判定(只读):时序/同照/证据/运营批准、逐户增删升降状态开关
 * 到期变化、须解释变化的解释证据、升付费权益、后照过期开关、
 * 声明数对版、指纹对版、逐户上限逐项核;任一不过逐项点名、
 * diffReady 恒 false。任一照为空恒不通过,不拿空照对差冒充全删
 * 或全增。now 未注入时以 generatedAt 判未来。
 */
export function evaluateMembershipDiff(
  header: MembershipDiffHeader,
  before: MembershipSnapshot,
  after: MembershipSnapshot,
  config: MembershipDiffConfig = {},
  now?: string,
): MembershipDiffEvaluation {
  const problems: string[] = [];
  if (!header.diffId) problems.push('missing-diff-id');
  if (!header.evidenceRef) problems.push('missing-evidence');
  if (!header.differId) problems.push('missing-differ-id');
  if (header.differId === 'operator' && !header.operatorApprovalRef) {
    problems.push('operator-without-approval');
  }
  if (!before.snapshotId) problems.push('missing-before-snapshot-id');
  if (!after.snapshotId) problems.push('missing-after-snapshot-id');
  if (before.snapshotId && before.snapshotId === after.snapshotId) {
    problems.push('same-snapshot');
  }

  const beforeAsOf = parseTime(before.asOf);
  const afterAsOf = parseTime(after.asOf);
  const afterTakenAt = parseTime(after.takenAt);
  const generatedAt = parseTime(header.generatedAt);
  if (beforeAsOf === null) problems.push('bad-before-as-of');
  if (afterAsOf === null) problems.push('bad-after-as-of');
  if (afterTakenAt === null) problems.push('bad-after-taken-at');
  if (generatedAt === null) problems.push('bad-generated-at');
  if (beforeAsOf !== null && afterAsOf !== null && afterAsOf <= beforeAsOf) {
    problems.push('after-as-of-not-after-before');
  }
  if (generatedAt !== null && afterTakenAt !== null && generatedAt < afterTakenAt) {
    problems.push('generated-before-after-taken');
  }
  const nowMs = parseTime(now) ?? generatedAt;
  if (now !== undefined && parseTime(now) === null) problems.push('bad-now');
  if (generatedAt !== null && nowMs !== null && generatedAt > nowMs) {
    problems.push('generated-in-future');
  }

  const beforeIdx = indexSnapshot(before, 'before', problems);
  const afterIdx = indexSnapshot(after, 'after', problems);
  const rows = buildRows(header, beforeIdx, afterIdx);

  const maxUsers = config.maxUsers ?? 5000;
  if (!Number.isInteger(maxUsers) || maxUsers <= 0) {
    problems.push('bad-max-users');
  } else if (rows.length > maxUsers) {
    problems.push(`over-max-users:${rows.length}>${maxUsers}`);
  }
  if (rows.length === 0) problems.push('empty-diff');

  const pick = (kind: MembershipDiffChangeKind): string[] =>
    rows.filter((r) => r.kinds.includes(kind)).map((r) => r.userId);
  const addedUserIds = pick('added');
  const removedUserIds = pick('removed');
  const upgradedUserIds = pick('tier-upgraded');
  const downgradedUserIds = pick('tier-downgraded');
  const statusChangedUserIds = pick('status-changed');
  const switchOnUserIds = pick('switch-on');
  const switchOffUserIds = pick('switch-off');
  const expiryChangedUserIds = pick('expiry-changed');
  const unchangedUserIds = pick('unchanged');

  // 变化须解释:删户/降档/关开关/转 suspended 或 expired 无解释恒挡。
  const unexplainedUserIds: string[] = [];
  for (const row of rows) {
    const needsExplanation =
      row.kinds.includes('removed') ||
      row.kinds.includes('tier-downgraded') ||
      row.kinds.includes('switch-off') ||
      (row.kinds.includes('status-changed') &&
        (row.afterStatus === 'suspended' || row.afterStatus === 'expired'));
    if (needsExplanation && !row.explanationRef) {
      unexplainedUserIds.push(row.userId);
    }
    // 升入付费档:后照须权益证据,不许对差里悄悄升付费。
    if (row.kinds.includes('tier-upgraded') && row.afterTier !== 'free') {
      const afterEntry = afterIdx.byUser.get(row.userId);
      if (!afterEntry?.entitlementRef) {
        problems.push(`upgraded-without-entitlement:${row.userId}`);
      }
    }
    // 后照过期还开开关逐户点名,不拿对差干净掩盖后照不干净。
    const afterEntry = afterIdx.byUser.get(row.userId);
    if (afterEntry && afterEntry.switchEnabled === true) {
      const expiresAt = parseTime(afterEntry.expiresAt);
      if (
        afterEntry.status === 'expired' ||
        (expiresAt !== null && afterAsOf !== null && expiresAt <= afterAsOf)
      ) {
        problems.push(`after-expired-switch-on:${row.userId}`);
      }
      if (afterEntry.status === 'suspended') {
        problems.push(`after-suspended-switch-on:${row.userId}`);
      }
    }
  }
  if (unexplainedUserIds.length > 0) {
    problems.push(`unexplained-changes:${unexplainedUserIds.join(',')}`);
  }
  // 解释指向不在对差里的用户:多余解释逐户点名,不凑数。
  for (const userId of Object.keys(header.explanations ?? {})) {
    if (!rows.some((r) => r.userId === userId)) {
      problems.push(`explanation-for-unknown-user:${userId}`);
    }
  }

  const declared: Array<[string, number | null | undefined, number]> = [
    ['added', header.declaredAdded, addedUserIds.length],
    ['removed', header.declaredRemoved, removedUserIds.length],
    ['upgraded', header.declaredUpgraded, upgradedUserIds.length],
    ['downgraded', header.declaredDowngraded, downgradedUserIds.length],
    ['status-changed', header.declaredStatusChanged, statusChangedUserIds.length],
    [
      'switch-changed',
      header.declaredSwitchChanged,
      switchOnUserIds.length + switchOffUserIds.length,
    ],
    ['unchanged', header.declaredUnchanged, unchangedUserIds.length],
  ];
  for (const [name, declaredValue, actual] of declared) {
    if (declaredValue === null || declaredValue === undefined) {
      problems.push(`missing-declared-${name}`);
    } else if (declaredValue !== actual) {
      problems.push(`declared-${name}-mismatch:${declaredValue}!=${actual}`);
    }
  }

  const fingerprint = computeMembershipDiffFingerprint(header, before, after);
  if (!header.declaredFingerprint) {
    problems.push('missing-declared-fingerprint');
  } else if (header.declaredFingerprint !== fingerprint) {
    problems.push('fingerprint-mismatch');
  }

  const identical =
    rows.length > 0 && rows.every((r) => r.kinds.length === 1 && r.kinds[0] === 'unchanged');
  const diffReady = config.enabled === true && problems.length === 0;
  return {
    diffId: header.diffId,
    beforeSnapshotId: before.snapshotId,
    afterSnapshotId: after.snapshotId,
    totalUsers: rows.length,
    addedUserIds,
    removedUserIds,
    upgradedUserIds,
    downgradedUserIds,
    statusChangedUserIds,
    switchOnUserIds,
    switchOffUserIds,
    expiryChangedUserIds,
    unchangedUserIds,
    unexplainedUserIds,
    rows,
    identical,
    rechecked: false,
    fingerprint,
    problems,
    diffReady,
    sameRecordForUserAndAi: true,
    diffAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 断言对差备齐:默认关直接抛;开着但有挡因逐项列明抛。 */
export function assertMembershipDiffReady(
  header: MembershipDiffHeader,
  before: MembershipSnapshot,
  after: MembershipSnapshot,
  config: MembershipDiffConfig = {},
  now?: string,
): MembershipDiffEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership diff disabled (fail-closed)');
  }
  const ev = evaluateMembershipDiff(header, before, after, config, now);
  if (!ev.diffReady) {
    throw new Error(`membership diff not ready: ${ev.problems.join('; ')}`);
  }
  return ev;
}
