// 意义引擎总线会员对账片 · 新功能(liudi-new-s6w96-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱,总线接
//   会员系统给用户使用;本片只定三方对账口径模型——支付衍生源
//   (资格真相)对总线执行面(开关验票)对驾驶舱展示面,逐户核
//   档位/状态/开关/到期四项是否一致。不真收费、不碰 D1、不部署、
//   不真抓取任何用户状态。对账备齐≠已收费≠已开通售卖≠差异已
//   修复,金额不出现不计算,price=null 未定价。
// - 与快照/对差/账本/报告片分工:快照管时点定格,对差管两照之间
//   变了什么,账本管逐笔流水,报告管周期汇总;本片管同一时点三面
//   对不对得上——缺户/孤户/档位状态开关到期不一致/数据陈旧逐户
//   逐项点名,不拿三面总数相等掩盖逐户对换。用户权限=用户 AI
//   权限,同一会员记录同一开关,一户一行对账,不另开 AI 行双计。
// - 孤户恒挡:总线或驾驶舱有、支付衍生源没有的户是无资格开通,
//   逐户点名恒不通过,不因开关关着就放行;源有而总线/驾驶舱缺
//   户同样点名,不悄悄漏开通、不悄悄漏展示。
// - 差异须处置:每条差异须处置登记(解释证据+责任人+到期),无
//   登记逐条点名;已解释未修复不算对平,到期未修复升级点名;
//   修复须证据+修复人且修复人不得是对账人本人(独立复核),修复
//   时刻不得早于对账时点。全部差异已修复或零差异才算对平。
// - 陈旧不垫新鲜:总线/驾驶舱观测时刻落后对账时点超可配上限逐户
//   点名 stale,观测在时点之后逐户点名,不拿旧数据冒充对平。
// - 声明数对版:总户/对平户/差异条数声明须与逐户重算全等,未
//   声明恒挡、不等逐项点名;指纹含表头+三面逐行+处置排序全字段
//   (FNV-1a 轻哈希,明标不冒充密码学签名),改任一面不改声明
//   指纹即对不上。空对账恒不通过。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';
import {
  MEMBERSHIP_SNAPSHOT_FORBIDDEN_FIELDS,
  MEMBERSHIP_SNAPSHOT_STATUSES,
  type MembershipSnapshotStatus,
} from './doors-bus-membership-snapshot';

export type { MembershipTier, MembershipSnapshotStatus };

/** 对账三面登记:源=支付衍生资格真相,bus=总线执行面,cockpit=驾驶舱展示面。 */
export const MEMBERSHIP_RECONCILE_SIDES = ['source', 'bus', 'cockpit'] as const;
export type MembershipReconcileSide = (typeof MEMBERSHIP_RECONCILE_SIDES)[number];

/** 差异种类登记:种类外不自创,一户可多类并存不互掩。 */
export const MEMBERSHIP_RECONCILE_BREAK_KINDS = [
  'missing-in-bus',
  'missing-in-cockpit',
  'orphan-in-bus',
  'orphan-in-cockpit',
  'tier-mismatch-bus',
  'tier-mismatch-cockpit',
  'status-mismatch-bus',
  'status-mismatch-cockpit',
  'switch-mismatch-bus',
  'switch-mismatch-cockpit',
  'expiry-mismatch-bus',
  'expiry-mismatch-cockpit',
  'stale-bus',
  'stale-cockpit',
  'future-observed',
  'expired-switch-on',
  'paid-without-entitlement',
] as const;
export type MembershipReconcileBreakKind =
  (typeof MEMBERSHIP_RECONCILE_BREAK_KINDS)[number];

/** 对账方登记:本人/用户 AI 同一权限;运营代对账须批准证据。 */
export const MEMBERSHIP_RECONCILE_ACTORS = ['user', 'user-ai', 'operator'] as const;
export type MembershipReconcileActor = (typeof MEMBERSHIP_RECONCILE_ACTORS)[number];

/** 某一面逐户行:一户一行,用户与用户 AI 同一记录不另开行。 */
export interface MembershipReconcileEntry {
  userId: string;
  tier: MembershipTier;
  status: MembershipSnapshotStatus;
  switchEnabled: boolean;
  observedAt: string;
  expiresAt?: string | null;
  entitlementRef?: string | null;
  evidenceRef?: string | null;
  [key: string]: unknown;
}

/** 差异处置登记:解释+责任+到期必填;修复须证据且修复人独立。 */
export interface MembershipReconcileDisposition {
  userId: string;
  breakKind: MembershipReconcileBreakKind;
  explanationRef?: string | null;
  ownerId?: string | null;
  dueAt?: string | null;
  resolvedAt?: string | null;
  resolutionRef?: string | null;
  resolvedById?: string | null;
}

/** 对账表头:周期/时点/三面引用/对账人/声明数/指纹/处置。 */
export interface MembershipReconcile {
  reconcileId: string;
  periodStart: string;
  periodEnd: string;
  asOf: string;
  generatedAt: string;
  reconciledBy?: MembershipReconcileActor;
  reconcilerId?: string | null;
  operatorApprovalRef?: string | null;
  sourceRef?: string | null;
  busRef?: string | null;
  cockpitRef?: string | null;
  evidenceRef?: string | null;
  declaredTotalUsers?: number | null;
  declaredMatchedUsers?: number | null;
  declaredBreaks?: number | null;
  declaredFingerprint?: string | null;
  sourceEntries: readonly MembershipReconcileEntry[];
  busEntries: readonly MembershipReconcileEntry[];
  cockpitEntries: readonly MembershipReconcileEntry[];
  dispositions?: readonly MembershipReconcileDisposition[];
}

export interface MembershipReconcileConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,断言直接抛。 */
  enabled?: boolean;
  /** 单次对账总户上限(可配,数值不写死;默认只是口径起点)。 */
  maxUsers?: number;
  /** 总线/驾驶舱观测落后 asOf 上限毫秒(可配;超限逐户点名 stale)。 */
  maxStaleMs?: number;
}

export interface MembershipReconcileBreak {
  userId: string;
  kind: MembershipReconcileBreakKind;
}

export interface MembershipReconcileEvaluation {
  reconcileId: string;
  totalUsers: number;
  matchedUsers: number;
  breaks: MembershipReconcileBreak[];
  breaksByKind: Record<MembershipReconcileBreakKind, number>;
  /** 无处置登记的差异逐条点名:userId:kind。 */
  undispositionedBreaks: string[];
  /** 已解释未修复的差异逐条点名:不算对平。 */
  pendingBreaks: string[];
  /** 到期未修复的差异逐条点名:升级。 */
  overdueBreaks: string[];
  /** 已修复且修复证据/独立性齐的差异逐条点名。 */
  resolvedBreaks: string[];
  duplicateUserIds: string[];
  forbiddenFieldUserIds: string[];
  reconciledByUserAi: boolean;
  sameRecordForUserAndAi: true;
  problems: string[];
  /** 对平只代表口径对平,不代表已真对账/已收费/差异已真修复。 */
  reconcileReady: boolean;
  reconcileAmount: null;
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

function emptyBreaksByKind(): Record<MembershipReconcileBreakKind, number> {
  const out = {} as Record<MembershipReconcileBreakKind, number>;
  for (const k of MEMBERSHIP_RECONCILE_BREAK_KINDS) out[k] = 0;
  return out;
}

function entryLine(side: string, e: MembershipReconcileEntry): string {
  return [
    side,
    e.userId,
    e.tier,
    e.status,
    e.switchEnabled === true ? 'on' : 'off',
    e.observedAt,
    e.expiresAt ?? '',
    e.entitlementRef ?? '',
    e.evidenceRef ?? '',
  ].join('|');
}

/**
 * 对账指纹:表头+三面逐行+处置按 userId/kind 排序后全字段
 * FNV-1a 轻哈希(明标不冒充密码学签名)。改任一面指纹即变。
 */
export function computeMembershipReconcileFingerprint(
  rec: MembershipReconcile,
): string {
  const head = [
    rec.reconcileId,
    rec.periodStart,
    rec.periodEnd,
    rec.asOf,
    rec.generatedAt,
    rec.reconciledBy ?? 'user',
    rec.reconcilerId ?? '',
    rec.operatorApprovalRef ?? '',
    rec.sourceRef ?? '',
    rec.busRef ?? '',
    rec.cockpitRef ?? '',
    rec.evidenceRef ?? '',
  ].join('|');
  const sides: Array<[string, readonly MembershipReconcileEntry[]]> = [
    ['source', rec.sourceEntries],
    ['bus', rec.busEntries],
    ['cockpit', rec.cockpitEntries],
  ];
  const body = sides
    .flatMap(([side, entries]) =>
      [...entries]
        .sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0))
        .map((e) => entryLine(side, e)),
    )
    .join(';');
  const disp = [...(rec.dispositions ?? [])]
    .sort((a, b) =>
      `${a.userId}:${a.breakKind}` < `${b.userId}:${b.breakKind}` ? -1 : 1,
    )
    .map((d) =>
      [
        d.userId,
        d.breakKind,
        d.explanationRef ?? '',
        d.ownerId ?? '',
        d.dueAt ?? '',
        d.resolvedAt ?? '',
        d.resolutionRef ?? '',
        d.resolvedById ?? '',
      ].join('|'),
    )
    .join(';');
  const payload = `${head}#${body}#${disp}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * 对账判定(只读):周期/时序、三面引用、运营批准、逐面逐行
 * 档位状态/证据/恒禁字段/重复、逐户三面四项一致、缺户孤户、
 * 陈旧未来观测、过期开开关、付费无权益、差异处置/到期/修复
 * 独立性、声明数对版、指纹对版、上限逐项核;任一不过逐项点名、
 * reconcileReady 恒 false。空对账恒不通过。now 未注入时以
 * generatedAt 判未来/到期。
 */
export function evaluateMembershipReconcile(
  rec: MembershipReconcile,
  config: MembershipReconcileConfig = {},
  now?: string,
): MembershipReconcileEvaluation {
  const problems: string[] = [];
  const breaks: MembershipReconcileBreak[] = [];
  const breaksByKind = emptyBreaksByKind();
  const duplicateUserIds: string[] = [];
  const forbiddenFieldUserIds: string[] = [];

  if (!rec.reconcileId) problems.push('missing-reconcile-id');
  if (!rec.sourceRef) problems.push('missing-source-ref');
  if (!rec.busRef) problems.push('missing-bus-ref');
  if (!rec.cockpitRef) problems.push('missing-cockpit-ref');
  if (!rec.evidenceRef) problems.push('missing-evidence');
  if (!rec.reconcilerId) problems.push('missing-reconciler-id');
  const reconciledBy = rec.reconciledBy ?? 'user';
  if (!(MEMBERSHIP_RECONCILE_ACTORS as readonly string[]).includes(reconciledBy)) {
    problems.push(`unknown-reconciler:${String(reconciledBy)}`);
  }
  if (reconciledBy === 'operator' && !rec.operatorApprovalRef) {
    problems.push('operator-without-approval');
  }

  const periodStart = parseTime(rec.periodStart);
  const periodEnd = parseTime(rec.periodEnd);
  const asOf = parseTime(rec.asOf);
  const generatedAt = parseTime(rec.generatedAt);
  if (periodStart === null) problems.push('bad-period-start');
  if (periodEnd === null) problems.push('bad-period-end');
  if (asOf === null) problems.push('bad-as-of');
  if (generatedAt === null) problems.push('bad-generated-at');
  if (periodStart !== null && periodEnd !== null && periodStart >= periodEnd) {
    problems.push('period-inverted');
  }
  if (periodEnd !== null && asOf !== null && periodEnd > asOf) {
    problems.push('period-end-after-as-of');
  }
  if (asOf !== null && generatedAt !== null && generatedAt < asOf) {
    problems.push('generated-before-as-of');
  }
  const nowMs = parseTime(now) ?? generatedAt;
  if (now !== undefined && parseTime(now) === null) problems.push('bad-now');
  if (generatedAt !== null && nowMs !== null && generatedAt > nowMs) {
    problems.push('generated-in-future');
  }

  const maxUsers = config.maxUsers ?? 5000;
  if (!Number.isInteger(maxUsers) || maxUsers <= 0) problems.push('bad-max-users');
  const maxStaleMs = config.maxStaleMs ?? 24 * 60 * 60 * 1000;
  if (!Number.isFinite(maxStaleMs) || maxStaleMs < 0) {
    problems.push('bad-max-stale-ms');
  }

  const sideEntries: Record<MembershipReconcileSide, readonly MembershipReconcileEntry[]> = {
    source: rec.sourceEntries,
    bus: rec.busEntries,
    cockpit: rec.cockpitEntries,
  };
  const bySide = new Map<MembershipReconcileSide, Map<string, MembershipReconcileEntry>>();
  const allUsers = new Set<string>();

  for (const side of MEMBERSHIP_RECONCILE_SIDES) {
    const map = new Map<string, MembershipReconcileEntry>();
    bySide.set(side, map);
    for (const e of sideEntries[side]) {
      if (!e.userId) {
        problems.push(`missing-user-id:${side}`);
        continue;
      }
      allUsers.add(e.userId);
      if (map.has(e.userId)) {
        duplicateUserIds.push(`${side}:${e.userId}`);
        continue;
      }
      map.set(e.userId, e);
      if (!e.evidenceRef) problems.push(`missing-entry-evidence:${side}:${e.userId}`);
      if (typeof e.switchEnabled !== 'boolean') {
        problems.push(`switch-state-unknown:${side}:${e.userId}`);
      }
      const forbidden = MEMBERSHIP_SNAPSHOT_FORBIDDEN_FIELDS.filter(
        (f) => e[f] !== undefined && e[f] !== null,
      );
      if (forbidden.length > 0) {
        forbiddenFieldUserIds.push(`${side}:${e.userId}`);
        problems.push(`forbidden-fields:${side}:${e.userId}:${forbidden.join(',')}`);
      }
      if (!(MEMBERSHIP_TIERS as readonly string[]).includes(e.tier)) {
        problems.push(`unknown-tier:${side}:${e.userId}`);
      }
      if (!(MEMBERSHIP_SNAPSHOT_STATUSES as readonly string[]).includes(e.status)) {
        problems.push(`unknown-status:${side}:${e.userId}`);
      }
      if (parseTime(e.observedAt) === null) {
        problems.push(`bad-observed-at:${side}:${e.userId}`);
      }
      if (e.expiresAt && parseTime(e.expiresAt) === null) {
        problems.push(`bad-expires-at:${side}:${e.userId}`);
      }
    }
  }
  if (duplicateUserIds.length > 0) {
    problems.push(`duplicate-users:${duplicateUserIds.join(',')}`);
  }
  if (allUsers.size === 0) problems.push('empty-reconcile');
  if (Number.isInteger(maxUsers) && maxUsers > 0 && allUsers.size > maxUsers) {
    problems.push(`over-max-users:${allUsers.size}>${maxUsers}`);
  }

  const addBreak = (userId: string, kind: MembershipReconcileBreakKind) => {
    breaks.push({ userId, kind });
    breaksByKind[kind] += 1;
  };

  const source = bySide.get('source')!;
  const bus = bySide.get('bus')!;
  const cockpit = bySide.get('cockpit')!;
  const usersWithBreak = new Set<string>();

  for (const userId of [...allUsers].sort()) {
    const src = source.get(userId);
    const sides: Array<{
      side: 'bus' | 'cockpit';
      entry: MembershipReconcileEntry | undefined;
    }> = [
      { side: 'bus', entry: bus.get(userId) },
      { side: 'cockpit', entry: cockpit.get(userId) },
    ];
    const before = breaks.length;
    if (!src) {
      if (bus.has(userId)) addBreak(userId, 'orphan-in-bus');
      if (cockpit.has(userId)) addBreak(userId, 'orphan-in-cockpit');
    } else {
      if (src.tier !== 'free' && !src.entitlementRef) {
        addBreak(userId, 'paid-without-entitlement');
      }
      for (const { side, entry } of sides) {
        if (!entry) {
          addBreak(userId, side === 'bus' ? 'missing-in-bus' : 'missing-in-cockpit');
          continue;
        }
        if (entry.tier !== src.tier) addBreak(userId, `tier-mismatch-${side}` as MembershipReconcileBreakKind);
        if (entry.status !== src.status) addBreak(userId, `status-mismatch-${side}` as MembershipReconcileBreakKind);
        if (entry.switchEnabled !== src.switchEnabled) addBreak(userId, `switch-mismatch-${side}` as MembershipReconcileBreakKind);
        if ((entry.expiresAt ?? null) !== (src.expiresAt ?? null)) addBreak(userId, `expiry-mismatch-${side}` as MembershipReconcileBreakKind);
      }
    }
    // 陈旧/未来/过期开开关逐面判,不因缺户孤户互掩。
    let future = false;
    let expiredOn = false;
    for (const { side, entry } of [
      { side: 'source' as const, entry: src },
      ...sides,
    ]) {
      if (!entry) continue;
      const observedAt = parseTime(entry.observedAt);
      if (observedAt !== null && asOf !== null) {
        if (observedAt > asOf) future = true;
        else if (side !== 'source' && asOf - observedAt > maxStaleMs) {
          addBreak(userId, side === 'bus' ? 'stale-bus' : 'stale-cockpit');
        }
      }
      const expiresAt = parseTime(entry.expiresAt);
      if (
        entry.switchEnabled === true &&
        (entry.status === 'expired' ||
          entry.status === 'suspended' ||
          (expiresAt !== null && asOf !== null && expiresAt <= asOf))
      ) {
        expiredOn = true;
      }
    }
    if (future) addBreak(userId, 'future-observed');
    if (expiredOn) addBreak(userId, 'expired-switch-on');
    if (breaks.length > before) usersWithBreak.add(userId);
  }

  const matchedUsers = [...allUsers].filter((u) => !usersWithBreak.has(u)).length;

  // 差异处置:无登记/已解释未修复/到期未修复/已修复分开判。
  const dispositions = rec.dispositions ?? [];
  const dispByKey = new Map<string, MembershipReconcileDisposition>();
  for (const d of dispositions) {
    const key = `${d.userId}:${d.breakKind}`;
    if (!(MEMBERSHIP_RECONCILE_BREAK_KINDS as readonly string[]).includes(d.breakKind)) {
      problems.push(`unknown-disposition-kind:${key}`);
      continue;
    }
    if (dispByKey.has(key)) {
      problems.push(`duplicate-disposition:${key}`);
      continue;
    }
    dispByKey.set(key, d);
    if (!breaks.some((b) => b.userId === d.userId && b.kind === d.breakKind)) {
      problems.push(`disposition-without-break:${key}`);
    }
  }
  const undispositionedBreaks: string[] = [];
  const pendingBreaks: string[] = [];
  const overdueBreaks: string[] = [];
  const resolvedBreaks: string[] = [];
  for (const b of breaks) {
    const key = `${b.userId}:${b.kind}`;
    const d = dispByKey.get(key);
    if (!d) {
      undispositionedBreaks.push(key);
      continue;
    }
    if (!d.explanationRef) problems.push(`disposition-missing-explanation:${key}`);
    if (!d.ownerId) problems.push(`disposition-missing-owner:${key}`);
    const dueAt = parseTime(d.dueAt);
    if (!d.dueAt) problems.push(`disposition-missing-due-at:${key}`);
    else if (dueAt === null) problems.push(`disposition-bad-due-at:${key}`);
    const resolvedAt = parseTime(d.resolvedAt);
    if (d.resolvedAt) {
      let ok = true;
      if (resolvedAt === null) { problems.push(`disposition-bad-resolved-at:${key}`); ok = false; }
      else if (asOf !== null && resolvedAt < asOf) { problems.push(`resolved-before-as-of:${key}`); ok = false; }
      else if (nowMs !== null && resolvedAt > nowMs) { problems.push(`resolved-in-future:${key}`); ok = false; }
      if (!d.resolutionRef) { problems.push(`resolved-without-evidence:${key}`); ok = false; }
      if (!d.resolvedById) { problems.push(`resolved-without-resolver:${key}`); ok = false; }
      else if (rec.reconcilerId && d.resolvedById === rec.reconcilerId) {
        problems.push(`self-resolved:${key}`); ok = false;
      }
      if (ok && d.explanationRef && d.ownerId && dueAt !== null) resolvedBreaks.push(key);
      else pendingBreaks.push(key);
    } else {
      pendingBreaks.push(key);
      if (dueAt !== null && nowMs !== null && dueAt < nowMs) overdueBreaks.push(key);
    }
  }
  if (undispositionedBreaks.length > 0) {
    problems.push(`undispositioned-breaks:${undispositionedBreaks.join(',')}`);
  }
  if (pendingBreaks.length > 0) {
    problems.push(`pending-breaks:${pendingBreaks.join(',')}`);
  }
  if (overdueBreaks.length > 0) {
    problems.push(`overdue-breaks:${overdueBreaks.join(',')}`);
  }

  const declared: Array<[string, number | null | undefined, number]> = [
    ['total-users', rec.declaredTotalUsers, allUsers.size],
    ['matched-users', rec.declaredMatchedUsers, matchedUsers],
    ['breaks', rec.declaredBreaks, breaks.length],
  ];
  for (const [name, value, actual] of declared) {
    if (value === null || value === undefined) {
      problems.push(`missing-declared-${name}`);
    } else if (value !== actual) {
      problems.push(`declared-${name}-mismatch:${value}!=${actual}`);
    }
  }
  if (!rec.declaredFingerprint) {
    problems.push('missing-declared-fingerprint');
  } else if (rec.declaredFingerprint !== computeMembershipReconcileFingerprint(rec)) {
    problems.push('fingerprint-mismatch');
  }

  const reconcileReady = config.enabled === true && problems.length === 0;
  return {
    reconcileId: rec.reconcileId,
    totalUsers: allUsers.size,
    matchedUsers,
    breaks,
    breaksByKind,
    undispositionedBreaks,
    pendingBreaks,
    overdueBreaks,
    resolvedBreaks,
    duplicateUserIds,
    forbiddenFieldUserIds,
    reconciledByUserAi: reconciledBy === 'user-ai',
    sameRecordForUserAndAi: true,
    problems,
    reconcileReady,
    reconcileAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 断言对账对平:默认关直接抛;开着但有挡因逐项列明抛。 */
export function assertMembershipReconcileReady(
  rec: MembershipReconcile,
  config: MembershipReconcileConfig = {},
  now?: string,
): MembershipReconcileEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership reconcile disabled (fail-closed)');
  }
  const ev = evaluateMembershipReconcile(rec, config, now);
  if (!ev.reconcileReady) {
    throw new Error(`membership reconcile not ready: ${ev.problems.join('; ')}`);
  }
  return ev;
}
