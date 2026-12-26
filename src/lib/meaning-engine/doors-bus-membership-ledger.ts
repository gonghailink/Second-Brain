// 意义引擎总线会员账本片 · 新功能(liudi-new-s6w87-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员账本口径模型,不真收费、不碰 D1、不部署。账本记账≠已收费
//   ≠已开通售卖,金额不出现、账面金额不计算,price=null 未定价。
// - 只追加不改写不删除:订阅/续费/升档/降档/退费/试用/更正逐笔
//   入账,更正须新条目指向原条目,旧账留痕不覆盖、不删。
// - 逐笔须证据引用,无证据不入账不采信;序号逐用户连续、时刻
//   不倒退、档位链连续(本笔 tierBefore=上笔 tierAfter),断链/
//   跳号/重复 id 逐项点名恒不通过,不垫账凑平。
// - 哈希链相扣:本条哈希含上一条哈希与本条全部字段(FNV-1a
//   轻哈希,明标不冒充密码学签名);改旧账、删条、换序核验即断链。
// - 用户权限=用户 AI 权限:同一会员记录同一账本,AI 不另开账本、
//   不得自记账;账本当前档=末笔 tierAfter,空账恒不通过不垫档。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

export const MEMBERSHIP_LEDGER_KINDS = [
  'subscribe',
  'renew',
  'upgrade',
  'downgrade',
  'refund',
  'trial-start',
  'trial-convert',
  'correction',
] as const;
export type MembershipLedgerKind = (typeof MEMBERSHIP_LEDGER_KINDS)[number];

/** 会员账本条目(只记证据引用,不记金额)。 */
export interface MembershipLedgerEntry {
  entryId: string;
  userId: string;
  /** 逐用户序号,从 1 起连续,不跳号不重复。 */
  seq: number;
  kind: MembershipLedgerKind;
  tierBefore: MembershipTier;
  tierAfter: MembershipTier;
  /** 入账时刻 ISO,逐笔不倒退。 */
  at: string;
  /** 证据引用(支付/退费/试用等);无证据不入账。 */
  evidenceRef?: string | null;
  /** 更正条目指向原条目 id;非更正条目不得带。 */
  correctsEntryId?: string | null;
  /** 上一条哈希;首条恒 null。 */
  prevHash?: string | null;
  /** 本条哈希(轻哈希,见 computeMembershipLedgerHash)。 */
  hash?: string | null;
}

export interface MembershipLedgerConfig {
  /** 开关默认关 fail-closed:关着只读判账照常,记账直接抛。 */
  enabled?: boolean;
}

export interface MembershipLedgerEvaluation {
  userId: string;
  total: number;
  byKind: Record<MembershipLedgerKind, number>;
  /** 当前档=末笔 tierAfter;空账/坏账为 null 不垫档。 */
  currentTier: MembershipTier | null;
  /** 哈希链是否完整;空账恒 false。 */
  chainIntact: boolean;
  /** 更正条目逐个点名,不拿总数掩盖。 */
  correctionEntryIds: string[];
  problems: string[];
  /** 账清只代表账本口径清,不代表已收费/已开通。 */
  ledgerClean: boolean;
  sameLedgerForUserAndAi: true;
  /** 账面金额不计算:未定价 price=null。 */
  ledgerAmount: null;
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

/** FNV-1a 轻哈希(明标不冒充密码学签名),覆盖 prevHash+全字段。 */
export function computeMembershipLedgerHash(
  entry: Omit<MembershipLedgerEntry, 'hash'>,
): string {
  const payload = [
    entry.prevHash ?? '',
    entry.entryId,
    entry.userId,
    String(entry.seq),
    entry.kind,
    entry.tierBefore,
    entry.tierAfter,
    entry.at,
    entry.evidenceRef ?? '',
    entry.correctsEntryId ?? '',
  ].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * 账本判定(只读):逐用户序号连续、时刻不倒退、档位链连续、
 * 证据必填、更正指向存在、哈希链相扣逐项核;任一不过逐项
 * 点名、ledgerClean 恒 false。空账恒不通过,当前档 null 不垫。
 */
export function evaluateMembershipLedger(
  entries: readonly MembershipLedgerEntry[],
  userId: string,
): MembershipLedgerEvaluation {
  const byKind = Object.fromEntries(
    MEMBERSHIP_LEDGER_KINDS.map((k) => [k, 0]),
  ) as Record<MembershipLedgerKind, number>;
  const problems: string[] = [];
  const correctionEntryIds: string[] = [];
  if (!userId) problems.push('user-id-empty');
  if (entries.length === 0) problems.push('ledger-empty');

  const seen = new Set<string>();
  let prev: MembershipLedgerEntry | null = null;
  let prevAt: number | null = null;
  let chainIntact = entries.length > 0;
  for (const [i, e] of entries.entries()) {
    const tag = e?.entryId || `#${i}`;
    if (!e || !e.entryId) {
      problems.push(`entry-id-empty:${tag}`);
      chainIntact = false;
      continue;
    }
    if (seen.has(e.entryId)) problems.push(`entry-duplicate:${e.entryId}`);
    seen.add(e.entryId);
    if (e.userId !== userId) problems.push(`user-mismatch:${e.entryId}`);
    if (!MEMBERSHIP_LEDGER_KINDS.includes(e.kind)) {
      problems.push(`kind-unknown:${e.entryId}:${e.kind}`);
    } else {
      byKind[e.kind] += 1;
    }
    for (const [field, tier] of [
      ['tierBefore', e.tierBefore],
      ['tierAfter', e.tierAfter],
    ] as const) {
      if (!MEMBERSHIP_TIERS.includes(tier)) {
        problems.push(`tier-unknown:${e.entryId}:${field}:${tier}`);
      }
    }
    if (!e.evidenceRef) problems.push(`evidence-missing:${e.entryId}`);
    if (e.seq !== i + 1) problems.push(`seq-gap:${e.entryId}:expected-${i + 1}-got-${e.seq}`);
    const at = parseTime(e.at);
    if (at === null) problems.push(`at-bad:${e.entryId}`);
    else if (prevAt !== null && at < prevAt) {
      problems.push(`at-regressed:${e.entryId}`);
    }
    if (at !== null) prevAt = at;
    if (prev && e.tierBefore !== prev.tierAfter) {
      problems.push(`tier-chain-break:${e.entryId}`);
    }
    if (e.kind === 'correction') {
      correctionEntryIds.push(e.entryId);
      if (!e.correctsEntryId) {
        problems.push(`correction-target-missing:${e.entryId}`);
      } else if (!entries.slice(0, i).some((x) => x.entryId === e.correctsEntryId)) {
        problems.push(`correction-target-unknown:${e.entryId}`);
      }
    } else if (e.correctsEntryId) {
      problems.push(`corrects-on-non-correction:${e.entryId}`);
    }
    // 哈希链:首条 prevHash 恒 null,其余须等于上条 hash;本条 hash 须对版。
    const expectedPrev = prev ? (prev.hash ?? null) : null;
    if ((e.prevHash ?? null) !== expectedPrev) {
      problems.push(`hash-chain-break:${e.entryId}`);
      chainIntact = false;
    }
    if (!e.hash || e.hash !== computeMembershipLedgerHash(e)) {
      problems.push(`hash-mismatch:${e.entryId}`);
      chainIntact = false;
    }
    prev = e;
  }

  const clean = problems.length === 0;
  return {
    userId,
    total: entries.length,
    byKind,
    currentTier: clean && prev ? prev.tierAfter : null,
    chainIntact: chainIntact && clean,
    correctionEntryIds,
    problems,
    ledgerClean: clean,
    sameLedgerForUserAndAi: true,
    ledgerAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface MembershipLedgerAppendResult {
  entries: MembershipLedgerEntry[];
  entry: MembershipLedgerEntry;
  evaluation: MembershipLedgerEvaluation;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 记账(只追加):开关关/无证据/原账不清/档位链断/时刻倒退/
 * 重复 id/更正指向不存在一律抛(fail-closed)。自动编序号与
 * 哈希链,返回新数组不改原账;记账≠已收费,金额不出现。
 */
export function appendMembershipLedgerEntry(
  entries: readonly MembershipLedgerEntry[],
  input: {
    entryId: string;
    userId: string;
    kind: MembershipLedgerKind;
    tierBefore: MembershipTier;
    tierAfter: MembershipTier;
    at: string;
    evidenceRef: string;
    correctsEntryId?: string | null;
  },
  config: MembershipLedgerConfig = {},
): MembershipLedgerAppendResult {
  if (config.enabled !== true) {
    throw new Error('membership ledger disabled (fail-closed)');
  }
  if (!input.evidenceRef) {
    throw new Error('ledger entry needs evidence ref');
  }
  if (entries.length > 0) {
    const before = evaluateMembershipLedger(entries, input.userId);
    if (!before.ledgerClean) {
      throw new Error(`ledger not clean: ${before.problems.join(',')}`);
    }
  }
  const prev = entries[entries.length - 1] ?? null;
  if (prev && input.tierBefore !== prev.tierAfter) {
    throw new Error(
      `tier chain break: expected ${prev.tierAfter} got ${input.tierBefore}`,
    );
  }
  const draft: Omit<MembershipLedgerEntry, 'hash'> = {
    entryId: input.entryId,
    userId: input.userId,
    seq: entries.length + 1,
    kind: input.kind,
    tierBefore: input.tierBefore,
    tierAfter: input.tierAfter,
    at: input.at,
    evidenceRef: input.evidenceRef,
    correctsEntryId: input.correctsEntryId ?? null,
    prevHash: prev ? (prev.hash ?? null) : null,
  };
  const entry: MembershipLedgerEntry = {
    ...draft,
    hash: computeMembershipLedgerHash(draft),
  };
  const next = [...entries, entry];
  const evaluation = evaluateMembershipLedger(next, input.userId);
  if (!evaluation.ledgerClean) {
    throw new Error(`ledger entry rejected: ${evaluation.problems.join(',')}`);
  }
  return {
    entries: next,
    entry,
    evaluation,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 账清断言:开关关/空账/任一问题一律抛并逐项点名。 */
export function assertMembershipLedgerClean(
  entries: readonly MembershipLedgerEntry[],
  userId: string,
  config: MembershipLedgerConfig = {},
): MembershipLedgerEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership ledger disabled (fail-closed)');
  }
  const ev = evaluateMembershipLedger(entries, userId);
  if (!ev.ledgerClean) {
    throw new Error(`ledger not clean: ${ev.problems.join(',')}`);
  }
  return ev;
}
