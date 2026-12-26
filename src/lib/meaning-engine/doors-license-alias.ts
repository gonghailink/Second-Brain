// 意义引擎许可别名口径 · 新功能片(liudi-new-s4w118-1225 · 2026-12-25)
//
// 背景:208 扇门登记的许可写法有全称、缩写、带版本、旧名、
// 译名与厂商名;正典片管跨门归一与正典身份,本片管别名条目
// 本身的生命周期——一条别名从提议、复核、生效、复核到期、
// 弃用迁移到驳回,逐条留痕,只判读,不真发、不购许可、
// 不碰 D1、不推仓。别名账清≠许可已核实≠义务已履行≠已购
// 许可≠可售卖≠已送达≠闭环≠验收;付费只停报,购许可恒禁
// price=null。
//
// 口径:
// - 种类八类固定登记:abbreviation/full-name/versioned/
//   spdx-identifier/legacy-name/translated-name/vendor-name/
//   custom-name,类外直接抛。状态五态:proposed/active/
//   deprecated/rejected/retired,状态外抛。
// - 种类专属证据:versioned 须 versionToken 且别名文本含该
//   版本号;translated-name 须 locale;vendor-name 须
//   vendorRef;custom-name 须 ambiguityNote 写明为何不是
//   标准名;spdx-identifier 须 canonicalSpdxId 且别名归一
//   后与之全等;abbreviation 不得含空格且长度有界(可配
//   默认 24)。缺件逐件列 missingKindEntries,不拿种类
//   标签冒充证据。
// - 歧义泛名恒挡:归一后为 open source/free license/
//   custom/unknown/proprietary/license 等泛称的别名列
//   ambiguousEntries——泛称指向不了唯一正典,登记了也
//   不算覆盖。别名归一复用正典片 normalizeLicenseAlias,
//   两片同一归一口径不另造。
// - 碰撞与遮蔽:同一归一别名被两个不同 canonicalId 的
//   active 条目声称列 collisionKeys;别名归一后等于另一
//   正典的 canonicalId 归一形却指向别处列 shadowKeys——
//   拿别人的正典名当自己的别名等于埋雷。碰撞/遮蔽涉及
//   的门不算覆盖。同归一同正典重复 active 列
//   duplicateActiveKeys 不双计。
// - 来源与复核双席:sourceRef+sourceEvidenceRef 双齐,
//   提议席 proposedBySeat+proposedAt(不得未来);复核席
//   不得是提议席,reviewedAt 不早于提议不在未来,
//   reviewEvidenceRef 必填,缺件列 missingSourceEntries/
//   missingReviewEntries。席位只认 commander/liudi/
//   S1..S6,james 是付费裁定人不是日常提议/复核席,列
//   jamesRoutineEntries;未知席逐件点名。
// - 生效与复核到期:effectiveFrom 不得早于 reviewedAt
//   (倒签列 backdatedEntries),未到列 upcomingEntries
//   不算覆盖;reviewDueAt 必填,active 已过列
//   reviewOverdueEntries 恒不通过且不算覆盖,临近(可配
//   默认 30 天)列 reviewDueSoonEntries 如实报。
//   proposed 超裁决窗(可配默认 7 天)列
//   proposalStaleEntries 恒不通过,窗内列 proposedEntries。
// - 弃用/退役/驳回留痕:deprecated/retired 须
//   deprecatedAt+deprecateReason+replacementAliasEntryId
//   (不得自替代)三齐,缺件列 missingDeprecationEntries;
//   deprecated 超迁移宽限(可配默认 30 天)列
//   migrationOverdueEntries 恒不通过,宽限内列
//   migrationDueEntries;retired 迁移须已完成(宽限已过
//   或替代已生效,由调用方以时刻证明,本片只查留痕齐
//   与不早于弃用)。rejected 须 rejectedAt+rejectReason,
//   缺件列 missingRejectionEntries;驳回条目永不覆盖,
//   同归一别名驳回后又 active 指向同一正典列
//   inconsistentEntries——驳回不是摆设。
// - 解析唯一性:resolveLicenseAlias 只认 active、已生效、
//   未过复核期、来源复核齐的条目;命中唯一正典才
//   resolved,命中多正典判 ambiguous 逐个点名,无命中
//   unresolved 不垫猜测——解析不出就说解析不出。
// - 覆盖对账:observedDoorIds 登记该别名实际见到的门,
//   有可采信 active 别名的门算已覆盖,锚点 208 可注入、
//   差额如实报 doorDelta;空集恒不通过。复核席活跃负荷
//   封顶可配(默认每席 60 只是口径起点),超限逐席点名
//   overloadedReviewers,byKind/byCanonical 逐种类逐
//   正典报数。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、
//   assertLicenseAliasPurchaseAllowed 恒抛。真发同样不
//   在本片:sendingEnabled=false、
//   assertLicenseAliasSendAllowed 恒抛,账清≠已真登记。
// - 默认关 fail-closed:enabled 默认 false,关着判读/
//   解析/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null
//   chainClosed=false。

import { normalizeLicenseAlias } from './doors-license-canonical';

export type LicenseAliasKind =
  | 'abbreviation'
  | 'full-name'
  | 'versioned'
  | 'spdx-identifier'
  | 'legacy-name'
  | 'translated-name'
  | 'vendor-name'
  | 'custom-name';
export type LicenseAliasStatus =
  | 'proposed'
  | 'active'
  | 'deprecated'
  | 'rejected'
  | 'retired';

const KINDS: readonly string[] = [
  'abbreviation',
  'full-name',
  'versioned',
  'spdx-identifier',
  'legacy-name',
  'translated-name',
  'vendor-name',
  'custom-name',
];
const STATUSES: readonly string[] = [
  'proposed',
  'active',
  'deprecated',
  'rejected',
  'retired',
];
const SEATS: readonly string[] = [
  'commander',
  'liudi',
  'S1',
  'S2',
  'S3',
  'S4',
  'S5',
  'S6',
  'james',
];
/** 指向不了唯一正典的泛称,归一形登记。 */
const GENERIC_ALIASES: ReadonlySet<string> = new Set([
  'open source',
  'open source license',
  'free license',
  'free software license',
  'custom',
  'custom license',
  'unknown',
  'unknown license',
  'proprietary',
  'proprietary license',
  'license',
  'terms',
  'terms of use',
]);
const DAY_MS = 86_400_000;

export interface LicenseAliasEntry {
  aliasEntryId: string;
  /** 别名原文,实际见到的写法。 */
  aliasText: string;
  aliasKind: LicenseAliasKind;
  status: LicenseAliasStatus;
  /** 指向的正典标识。 */
  canonicalId: string;
  canonicalSpdxId?: string;
  /** translated-name 必填,如 zh-CN。 */
  locale?: string;
  /** vendor-name 必填。 */
  vendorRef?: string;
  /** versioned 必填,且别名文本须含之。 */
  versionToken?: string;
  /** custom-name 必填:为何不是标准名、歧义如何处置。 */
  ambiguityNote?: string;
  /** 该别名实际见到的门。 */
  observedDoorIds: string[];
  sourceRef: string;
  sourceEvidenceRef: string;
  proposedBySeat: string;
  proposedAt: string;
  reviewedBySeat?: string;
  reviewedAt?: string;
  reviewEvidenceRef?: string;
  effectiveFrom?: string;
  reviewDueAt?: string;
  deprecatedAt?: string;
  deprecateReason?: string;
  replacementAliasEntryId?: string;
  rejectedAt?: string;
  rejectReason?: string;
  purchaseExecuted?: boolean;
}

export interface LicenseAliasOptions {
  now: string;
  proposalWindowDays?: number;
  reviewDueSoonDays?: number;
  migrationGraceDays?: number;
  maxActivePerReviewer?: number;
  maxAbbreviationLength?: number;
  expectedDoors?: number;
}

export interface LicenseAliasVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  proposalWindowDays: number;
  reviewDueSoonDays: number;
  migrationGraceDays: number;
  maxActivePerReviewer: number;
  proposedEntries: string[];
  proposalStaleEntries: string[];
  activeEntries: string[];
  upcomingEntries: string[];
  reviewDueSoonEntries: string[];
  reviewOverdueEntries: string[];
  migrationDueEntries: string[];
  migrationOverdueEntries: string[];
  retiredEntries: string[];
  rejectedEntries: string[];
  inconsistentEntries: string[];
  missingKindEntries: string[];
  missingSourceEntries: string[];
  missingReviewEntries: string[];
  missingDeprecationEntries: string[];
  missingRejectionEntries: string[];
  ambiguousEntries: string[];
  backdatedEntries: string[];
  jamesRoutineEntries: string[];
  unknownSeatEntries: string[];
  collisionKeys: string[];
  shadowKeys: string[];
  duplicateActiveKeys: string[];
  overloadedReviewers: string[];
  byKind: Record<string, number>;
  byCanonical: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseAliasResolution {
  outcome: 'resolved' | 'ambiguous' | 'unresolved';
  normalizedAlias: string;
  canonicalId: string | null;
  candidateCanonicalIds: string[];
  matchedEntryIds: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseAlias {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_ALIAS_SNAPSHOT = {
  at: '2026-12-25T17:43:22+08:00',
  overviewDoors: 208,
  defaultProposalWindowDays: 7,
  defaultReviewDueSoonDays: 30,
  defaultMigrationGraceDays: 30,
  defaultMaxActivePerReviewer: 60,
  defaultMaxAbbreviationLength: 24,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseAlias(enabled = false): LicenseAlias {
  return {
    enabled,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(alias: LicenseAlias): void {
  if (!alias.enabled) throw new Error('doors-license-alias-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-alias-bad-${field}:${id}:${String(value)}`);
  }
  return ms;
}

function parseOptional(
  value: string | undefined,
  id: string,
  field: string,
): number | null {
  if (!value?.trim()) return null;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) {
    throw new Error(`doors-license-alias-bad-${field}:${id}:${value}`);
  }
  return ms;
}

function kindEvidenceOk(
  entry: LicenseAliasEntry,
  maxAbbreviationLength: number,
): boolean {
  switch (entry.aliasKind) {
    case 'versioned':
      return Boolean(
        entry.versionToken?.trim() &&
          entry.aliasText.includes(entry.versionToken.trim()),
      );
    case 'translated-name':
      return Boolean(entry.locale?.trim());
    case 'vendor-name':
      return Boolean(entry.vendorRef?.trim());
    case 'custom-name':
      return Boolean(entry.ambiguityNote?.trim());
    case 'spdx-identifier':
      return Boolean(
        entry.canonicalSpdxId?.trim() &&
          normalizeLicenseAlias(entry.aliasText) ===
            normalizeLicenseAlias(entry.canonicalSpdxId),
      );
    case 'abbreviation': {
      const text = entry.aliasText.trim();
      return !/\s/.test(text) && text.length <= maxAbbreviationLength;
    }
    default:
      return true;
  }
}

export function judgeLicenseAlias(
  alias: LicenseAlias,
  entries: readonly LicenseAliasEntry[],
  options: LicenseAliasOptions,
): LicenseAliasVerdict {
  assertEnabled(alias);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-alias-bad-now:${String(options.now)}`);
  }
  const proposalWindowDays =
    options.proposalWindowDays ??
    LICENSE_ALIAS_SNAPSHOT.defaultProposalWindowDays;
  const reviewDueSoonDays =
    options.reviewDueSoonDays ?? LICENSE_ALIAS_SNAPSHOT.defaultReviewDueSoonDays;
  const migrationGraceDays =
    options.migrationGraceDays ??
    LICENSE_ALIAS_SNAPSHOT.defaultMigrationGraceDays;
  const maxActivePerReviewer =
    options.maxActivePerReviewer ??
    LICENSE_ALIAS_SNAPSHOT.defaultMaxActivePerReviewer;
  const maxAbbreviationLength =
    options.maxAbbreviationLength ??
    LICENSE_ALIAS_SNAPSHOT.defaultMaxAbbreviationLength;
  for (const [name, value] of [
    ['proposal-window-days', proposalWindowDays],
    ['review-due-soon-days', reviewDueSoonDays],
    ['migration-grace-days', migrationGraceDays],
    ['max-active-per-reviewer', maxActivePerReviewer],
    ['max-abbreviation-length', maxAbbreviationLength],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-alias-bad-${name}:${value}`);
    }
  }
  const expectedDoors =
    options.expectedDoors ?? LICENSE_ALIAS_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-alias-bad-expected:doors:${expectedDoors}`);
  }

  const seen = new Set<string>();
  const lists = {
    proposedEntries: [] as string[],
    proposalStaleEntries: [] as string[],
    activeEntries: [] as string[],
    upcomingEntries: [] as string[],
    reviewDueSoonEntries: [] as string[],
    reviewOverdueEntries: [] as string[],
    migrationDueEntries: [] as string[],
    migrationOverdueEntries: [] as string[],
    retiredEntries: [] as string[],
    rejectedEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingKindEntries: [] as string[],
    missingSourceEntries: [] as string[],
    missingReviewEntries: [] as string[],
    missingDeprecationEntries: [] as string[],
    missingRejectionEntries: [] as string[],
    ambiguousEntries: [] as string[],
    backdatedEntries: [] as string[],
    jamesRoutineEntries: [] as string[],
    unknownSeatEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const byKind: Record<string, number> = {};
  const byCanonical: Record<string, number> = {};
  // 归一别名 -> active 声称它的 canonicalId 集合。
  const canonicalsByAlias = new Map<string, Set<string>>();
  const activeAliasCanonical = new Map<string, number>();
  // 全部正典归一形 -> canonicalId(遮蔽对账)。
  const canonicalByNormalized = new Map<string, string>();
  for (const entry of entries) {
    if (entry.canonicalId?.trim()) {
      canonicalByNormalized.set(
        normalizeLicenseAlias(entry.canonicalId),
        entry.canonicalId,
      );
    }
  }
  // 驳回登记:归一别名+正典。
  const rejectedKeys = new Set<string>();
  for (const entry of entries) {
    if (entry.status === 'rejected' && entry.aliasText?.trim()) {
      rejectedKeys.add(
        `${normalizeLicenseAlias(entry.aliasText)}:${entry.canonicalId}`,
      );
    }
  }
  const shadowKeysSet = new Set<string>();
  // 可采信 active 候选,碰撞/遮蔽定版后再算覆盖。
  const candidates: { entry: LicenseAliasEntry; normalized: string }[] = [];

  for (const entry of entries) {
    const id = entry.aliasEntryId;
    if (!id?.trim()) throw new Error('doors-license-alias-empty-id');
    if (seen.has(id)) throw new Error(`doors-license-alias-duplicate-id:${id}`);
    seen.add(id);
    if (!entry.aliasText?.trim()) {
      throw new Error(`doors-license-alias-empty-alias:${id}`);
    }
    if (!entry.canonicalId?.trim()) {
      throw new Error(`doors-license-alias-empty-canonical:${id}`);
    }
    if (!KINDS.includes(entry.aliasKind)) {
      throw new Error(
        `doors-license-alias-bad-kind:${id}:${String(entry.aliasKind)}`,
      );
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(
        `doors-license-alias-bad-status:${id}:${String(entry.status)}`,
      );
    }
    if (!Array.isArray(entry.observedDoorIds)) {
      throw new Error(`doors-license-alias-bad-observed-doors:${id}`);
    }
    for (const doorId of entry.observedDoorIds) {
      if (typeof doorId !== 'string' || !doorId.trim()) {
        throw new Error(`doors-license-alias-bad-observed-door:${id}:${String(doorId)}`);
      }
    }
    if (
      entry.purchaseExecuted !== undefined &&
      typeof entry.purchaseExecuted !== 'boolean'
    ) {
      throw new Error(
        `doors-license-alias-bad-purchase-executed:${id}:${String(entry.purchaseExecuted)}`,
      );
    }
    if (entry.purchaseExecuted) lists.purchaseForbiddenEntries.push(id);

    const proposedMs = parseRequired(entry.proposedAt, id, 'proposed-at');
    const reviewedMs = parseOptional(entry.reviewedAt, id, 'reviewed-at');
    const effectiveMs = parseOptional(entry.effectiveFrom, id, 'effective-from');
    const reviewDueMs = parseOptional(entry.reviewDueAt, id, 'review-due-at');
    const deprecatedMs = parseOptional(entry.deprecatedAt, id, 'deprecated-at');
    const rejectedMs = parseOptional(entry.rejectedAt, id, 'rejected-at');

    const normalized = normalizeLicenseAlias(entry.aliasText);
    const ambiguous = GENERIC_ALIASES.has(normalized);
    if (ambiguous && entry.status !== 'rejected') {
      lists.ambiguousEntries.push(id);
    }
    const kindOk = kindEvidenceOk(entry, maxAbbreviationLength);
    if (!kindOk) lists.missingKindEntries.push(id);

    // 遮蔽:别名等于另一正典名却指向别处。
    const shadowOwner = canonicalByNormalized.get(normalized);
    const shadowed =
      shadowOwner !== undefined && shadowOwner !== entry.canonicalId;
    if (shadowed && entry.status === 'active') shadowKeysSet.add(normalized);

    // 席位账。
    let seatBad = false;
    const seatsToCheck = [entry.proposedBySeat, entry.reviewedBySeat].filter(
      (seat): seat is string => Boolean(seat?.trim()),
    );
    for (const seat of seatsToCheck) {
      if (!SEATS.includes(seat)) {
        lists.unknownSeatEntries.push(id);
        seatBad = true;
        break;
      }
    }
    if (!entry.proposedBySeat?.trim()) seatBad = true;
    if (seatsToCheck.includes('james')) lists.jamesRoutineEntries.push(id);

    const sourceCredible =
      !seatBad &&
      entry.proposedBySeat !== 'james' &&
      Boolean(entry.sourceRef?.trim()) &&
      Boolean(entry.sourceEvidenceRef?.trim()) &&
      proposedMs <= nowMs;
    if (
      !entry.sourceRef?.trim() ||
      !entry.sourceEvidenceRef?.trim() ||
      proposedMs > nowMs
    ) {
      lists.missingSourceEntries.push(id);
    }

    const reviewCredible =
      sourceCredible &&
      Boolean(entry.reviewedBySeat?.trim()) &&
      entry.reviewedBySeat !== entry.proposedBySeat &&
      entry.reviewedBySeat !== 'james' &&
      reviewedMs !== null &&
      reviewedMs >= proposedMs &&
      reviewedMs <= nowMs &&
      Boolean(entry.reviewEvidenceRef?.trim());
    if (
      entry.reviewedBySeat?.trim() &&
      entry.reviewedBySeat === entry.proposedBySeat
    ) {
      lists.inconsistentEntries.push(id);
    }
    if (reviewedMs !== null && (reviewedMs < proposedMs || reviewedMs > nowMs)) {
      lists.inconsistentEntries.push(id);
    }

    if (entry.status === 'proposed') {
      if (proposedMs <= nowMs) {
        if (nowMs - proposedMs > proposalWindowDays * DAY_MS) {
          lists.proposalStaleEntries.push(id);
        } else {
          lists.proposedEntries.push(id);
        }
      }
    } else if (entry.status === 'active') {
      let credible = kindOk && !ambiguous && reviewCredible;
      if (!reviewCredible) lists.missingReviewEntries.push(id);
      if (rejectedKeys.has(`${normalized}:${entry.canonicalId}`)) {
        lists.inconsistentEntries.push(id);
        credible = false;
      }
      if (effectiveMs === null || reviewDueMs === null) {
        lists.missingReviewEntries.push(id);
        credible = false;
      }
      if (effectiveMs !== null && reviewedMs !== null && effectiveMs < reviewedMs) {
        lists.backdatedEntries.push(id);
        credible = false;
      }
      if (
        reviewDueMs !== null &&
        effectiveMs !== null &&
        reviewDueMs <= effectiveMs
      ) {
        lists.inconsistentEntries.push(id);
        credible = false;
      }
      if (effectiveMs !== null && nowMs < effectiveMs) {
        lists.upcomingEntries.push(id);
      } else if (credible) {
        candidates.push({ entry, normalized });
      }
      if (reviewDueMs !== null && effectiveMs !== null && nowMs >= effectiveMs) {
        if (nowMs >= reviewDueMs) {
          lists.reviewOverdueEntries.push(id);
          // 逾期候选剔除,不算覆盖。
          const idx = candidates.findIndex((c) => c.entry === entry);
          if (idx >= 0) candidates.splice(idx, 1);
        } else if (reviewDueMs - nowMs <= reviewDueSoonDays * DAY_MS) {
          lists.reviewDueSoonEntries.push(id);
        }
      }
      if (!canonicalsByAlias.has(normalized)) {
        canonicalsByAlias.set(normalized, new Set());
      }
      canonicalsByAlias.get(normalized)!.add(entry.canonicalId);
      const key = `${normalized}:${entry.canonicalId}`;
      activeAliasCanonical.set(key, (activeAliasCanonical.get(key) ?? 0) + 1);
      byKind[entry.aliasKind] = (byKind[entry.aliasKind] ?? 0) + 1;
      byCanonical[entry.canonicalId] =
        (byCanonical[entry.canonicalId] ?? 0) + 1;
    } else if (entry.status === 'deprecated' || entry.status === 'retired') {
      if (!reviewCredible) lists.missingReviewEntries.push(id);
      const deprecationCredible =
        deprecatedMs !== null &&
        deprecatedMs <= nowMs &&
        Boolean(entry.deprecateReason?.trim()) &&
        Boolean(entry.replacementAliasEntryId?.trim()) &&
        entry.replacementAliasEntryId !== id;
      if (entry.replacementAliasEntryId === id) {
        lists.inconsistentEntries.push(id);
      }
      if (!deprecationCredible) {
        lists.missingDeprecationEntries.push(id);
      } else if (entry.status === 'retired') {
        lists.retiredEntries.push(id);
      } else if (nowMs - deprecatedMs! > migrationGraceDays * DAY_MS) {
        lists.migrationOverdueEntries.push(id);
      } else {
        lists.migrationDueEntries.push(id);
      }
    } else {
      // rejected
      const rejectionCredible =
        rejectedMs !== null &&
        rejectedMs >= proposedMs &&
        rejectedMs <= nowMs &&
        Boolean(entry.rejectReason?.trim());
      if (rejectionCredible) {
        lists.rejectedEntries.push(id);
      } else {
        lists.missingRejectionEntries.push(id);
      }
    }
  }

  const collisionKeys = [...canonicalsByAlias.entries()]
    .filter(([, canonicals]) => canonicals.size > 1)
    .map(([normalized]) => normalized)
    .sort();
  const collisionSet = new Set(collisionKeys);
  const shadowKeys = [...shadowKeysSet].sort();
  const duplicateActiveKeys = [...activeAliasCanonical.entries()]
    .filter(([, count]) => count > 1)
    .map(([key]) => key)
    .sort();

  const covered = new Set<string>();
  const reviewerLoad: Record<string, number> = {};
  for (const { entry, normalized } of candidates) {
    if (collisionSet.has(normalized) || shadowKeysSet.has(normalized)) {
      continue;
    }
    lists.activeEntries.push(entry.aliasEntryId);
    for (const doorId of entry.observedDoorIds) covered.add(doorId);
    const reviewer = entry.reviewedBySeat?.trim();
    if (reviewer && SEATS.includes(reviewer) && reviewer !== 'james') {
      reviewerLoad[reviewer] = (reviewerLoad[reviewer] ?? 0) + 1;
    }
  }
  const overloadedReviewers = Object.entries(reviewerLoad)
    .filter(([, count]) => count > maxActivePerReviewer)
    .map(([seat]) => seat)
    .sort();

  for (const list of Object.values(lists)) {
    list.sort();
    for (let i = list.length - 1; i > 0; i--) {
      if (list[i] === list[i - 1]) list.splice(i, 1);
    }
  }

  const passed =
    entries.length > 0 &&
    covered.size === expectedDoors &&
    lists.proposalStaleEntries.length === 0 &&
    lists.reviewOverdueEntries.length === 0 &&
    lists.migrationOverdueEntries.length === 0 &&
    lists.inconsistentEntries.length === 0 &&
    lists.missingKindEntries.length === 0 &&
    lists.missingSourceEntries.length === 0 &&
    lists.missingReviewEntries.length === 0 &&
    lists.missingDeprecationEntries.length === 0 &&
    lists.missingRejectionEntries.length === 0 &&
    lists.ambiguousEntries.length === 0 &&
    lists.backdatedEntries.length === 0 &&
    lists.jamesRoutineEntries.length === 0 &&
    lists.unknownSeatEntries.length === 0 &&
    collisionKeys.length === 0 &&
    shadowKeys.length === 0 &&
    duplicateActiveKeys.length === 0 &&
    overloadedReviewers.length === 0 &&
    lists.purchaseForbiddenEntries.length === 0;

  return {
    passed,
    entries: entries.length,
    coveredDoors: covered.size,
    expectedDoors,
    doorDelta: covered.size - expectedDoors,
    now: options.now,
    proposalWindowDays,
    reviewDueSoonDays,
    migrationGraceDays,
    maxActivePerReviewer,
    ...lists,
    collisionKeys,
    shadowKeys,
    duplicateActiveKeys,
    overloadedReviewers,
    byKind,
    byCanonical,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 别名解析:只认 active、已生效、未过复核期、来源复核齐、
 * 非泛称的条目;唯一正典才 resolved,多正典 ambiguous,
 * 无命中 unresolved 不垫猜测。
 */
export function resolveLicenseAlias(
  alias: LicenseAlias,
  entries: readonly LicenseAliasEntry[],
  rawAlias: string,
  options: { now: string },
): LicenseAliasResolution {
  assertEnabled(alias);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-alias-bad-now:${String(options.now)}`);
  }
  if (!rawAlias?.trim()) throw new Error('doors-license-alias-empty-alias:resolve');
  const normalized = normalizeLicenseAlias(rawAlias);
  const matched = entries.filter((entry) => {
    if (entry.status !== 'active') return false;
    if (normalizeLicenseAlias(entry.aliasText ?? '') !== normalized) return false;
    if (GENERIC_ALIASES.has(normalized)) return false;
    if (!entry.sourceRef?.trim() || !entry.sourceEvidenceRef?.trim()) return false;
    if (
      !entry.reviewedBySeat?.trim() ||
      entry.reviewedBySeat === entry.proposedBySeat ||
      entry.reviewedBySeat === 'james' ||
      !entry.reviewEvidenceRef?.trim()
    ) {
      return false;
    }
    const effectiveMs = Date.parse(entry.effectiveFrom ?? '');
    const reviewDueMs = Date.parse(entry.reviewDueAt ?? '');
    if (Number.isNaN(effectiveMs) || Number.isNaN(reviewDueMs)) return false;
    return effectiveMs <= nowMs && nowMs < reviewDueMs;
  });
  const candidateCanonicalIds = [
    ...new Set(matched.map((entry) => entry.canonicalId)),
  ].sort();
  const matchedEntryIds = matched.map((entry) => entry.aliasEntryId).sort();
  if (candidateCanonicalIds.length === 1) {
    return {
      outcome: 'resolved',
      normalizedAlias: normalized,
      canonicalId: candidateCanonicalIds[0],
      candidateCanonicalIds,
      matchedEntryIds,
      delivered: false,
      accepted: false,
      price: null,
      chainClosed: false,
    };
  }
  return {
    outcome: candidateCanonicalIds.length > 1 ? 'ambiguous' : 'unresolved',
    normalizedAlias: normalized,
    canonicalId: null,
    candidateCanonicalIds,
    matchedEntryIds,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 别名断言:不过抛并点名首件问题与碰撞/歧义/逾期数。 */
export function assertLicenseAliasClean(
  alias: LicenseAlias,
  entries: readonly LicenseAliasEntry[],
  options: LicenseAliasOptions,
): LicenseAliasVerdict {
  const verdict = judgeLicenseAlias(alias, entries, options);
  if (!verdict.passed) {
    const first =
      verdict.collisionKeys[0] ??
      verdict.shadowKeys[0] ??
      verdict.ambiguousEntries[0] ??
      verdict.reviewOverdueEntries[0] ??
      verdict.missingKindEntries[0] ??
      verdict.migrationOverdueEntries[0] ??
      verdict.proposalStaleEntries[0] ??
      verdict.purchaseForbiddenEntries[0] ??
      verdict.inconsistentEntries[0] ??
      verdict.duplicateActiveKeys[0] ??
      'count';
    throw new Error(
      `doors-license-alias-not-clean:${first}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}` +
        `:collisions=${verdict.collisionKeys.length}` +
        `:ambiguous=${verdict.ambiguousEntries.length}` +
        `:reviewOverdue=${verdict.reviewOverdueEntries.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenEntries.length}`,
    );
  }
  return verdict;
}

/** 真发别名登记断言恒抛:本片只判读点名,不代发。 */
export function assertLicenseAliasSendAllowed(
  alias: LicenseAlias,
  aliasEntryId: string,
): never {
  assertEnabled(alias);
  throw new Error(`doors-license-alias-send-disabled:${aliasEntryId}`);
}

/** 购许可断言恒抛:别名≠已购。钱保留域 price=null。 */
export function assertLicenseAliasPurchaseAllowed(
  alias: LicenseAlias,
  aliasEntryId: string,
): never {
  assertEnabled(alias);
  throw new Error(
    `doors-license-alias-purchase-disabled:price=null:${aliasEntryId}`,
  );
}
