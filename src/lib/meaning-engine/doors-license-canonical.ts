// 意义引擎许可正典口径 · 新功能片(liudi-new-s4w117-1225 · 2026-12-25)
//
// 背景:208 扇门各自登记的许可写法五花八门——同一许可有全称、
// 缩写、带版本号与不带版本号等多种写法,不同许可又可能共用
// 近似别名;若不归一到正典条目,商用/再分发/归属判定就会
// 一门一口径、查无对版。本片建许可正典口径:逐条登记门到
// 正典的映射(正典标识/SPDX/家族/版本/正文哈希/别名/权利
// 轮廓/映射与复核双席/生效与复核到期/弃用与替代),只判读,
// 不真发、不购许可、不碰 D1、不推仓。正典账清≠许可已核实
// ≠义务已履行≠已购许可≠可售卖≠已送达≠闭环≠验收;付费
// 只停报,购许可恒禁 price=null。
//
// 与许可来源片分工:来源片管一扇门的许可文本从哪来、正典
// 来源唯一;本片管跨门归一——同一正典在各门的身份必须
// 全等,别名不得跨正典碰撞,自定义/未知许可不得冒充标准
// 正典。
//
// 口径:
// - 家族六类固定登记:permissive/weak-copyleft/copyleft/
//   proprietary/custom/unknown,类外直接抛。状态四态:
//   draft/active/deprecated/superseded,状态外抛。
// - 正典身份全等:同一 canonicalId 在所有条目中的 spdxId/
//   family/version/canonicalTextHash 必须全等,不等逐键列
//   inconsistentCanonicalKeys 恒不通过——同名正典两个身份
//   等于没有正典。正文哈希须 64 位十六进制,坏形列
//   badHashEntries;canonicalTextRef+obligationsRef 双齐,
//   缺件列 missingCanonicalEntries,不拿名字冒充正文。
// - 标准与自定义分开:custom/unknown 家族不得声称 spdxId
//   (列 inconsistentEntries);unknown 家族 active 列
//   unknownActiveEntries 恒不通过——查不清的许可不许以
//   正典身份放行。custom 须 obligationsRef 写明义务
//   (同上缺件口径)。
// - 别名归一与碰撞:aliases 逐条登记该门实际见到的写法,
//   归一化(小写/去首尾/折叠空白与连字符下划线)后同一
//   别名被两个不同 canonicalId 声称列 aliasCollisionKeys
//   恒不通过;observedName 归一后不在 aliases 且不等于
//   canonicalId/spdxId 列 unregisteredAliasEntries——门上
//   实际写法没登记进正典别名表,归一不可信。aliases 为空
//   列 missingCanonicalEntries。
// - 权利轮廓必填:commercialUse/redistribution 三态
//   allowed/forbidden/conditional 外加 unknown,态外抛;
//   active 条目任一为 unknown 列 rightsUnknownEntries 恒
//   不通过——权利没判清不许算正典覆盖。attributionRequired
//   必须显式布尔,缺失列 missingCanonicalEntries。
// - 映射与复核双席:映射席 mappedBySeat+mappedAt(不得在
//   未来)+mappingEvidenceRef 三齐;复核席 reviewedBySeat
//   不得是映射席(自映射自复核列 inconsistentEntries),
//   reviewedAt 不早于 mappedAt 不在未来,reviewEvidenceRef
//   必填,缺件列 missingReviewEntries。席位只认 commander/
//   liudi/S1..S6,james 是付费裁定人不是日常映射/复核席,
//   列 jamesRoutineEntries;未知席逐件点名。
// - 生效与复核到期:effectiveFrom 不得早于 reviewedAt(倒签
//   列 backdatedEntries),未到列 upcomingEntries 不算覆盖;
//   reviewDueAt 必填,active 已过列 reviewOverdueEntries
//   恒不通过,临近(可配默认 30 天)列 reviewDueSoonEntries
//   如实报不垫已复核。draft 距映射超过裁决窗(可配默认
//   7 天)列 draftStaleEntries 恒不通过,窗内列
//   awaitingActivationEntries。
// - 弃用与替代:deprecated 列 migrationDueEntries,弃用
//   超过迁移宽限(可配默认 30 天,自 deprecatedAt 起)
//   列 migrationOverdueEntries 恒不通过,缺 deprecatedAt/
//   deprecateReason 列 missingDeprecationEntries;
//   superseded 须 supersededByCanonicalId(不得自替代)+
//   supersededAt+supersedeReason 三齐,缺件列
//   missingSupersedeEntries。deprecated/superseded/draft
//   均不算覆盖。
// - 一门多正典须声明:同门多条 active 正典(双许可等)
//   须每条 multiLicenseDeclared=true,否则逐门列
//   undeclaredMultiLicenseDoors 恒不通过;同门同正典
//   重复 active 逐键列 duplicateActiveKeys,不双计。
//   复核席活跃负荷封顶可配(默认每席 60 只是口径起点),
//   超限逐席点名 overloadedReviewers,byFamily/byCanonical
//   逐家族逐正典报数。
// - 覆盖对账:有可采信 active 正典映射的门算已覆盖,锚点
//   208 可注入、差额如实报 doorDelta;空集恒不通过。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、
//   assertLicenseCanonicalPurchaseAllowed 恒抛。真发同样
//   不在本片:sendingEnabled=false、
//   assertLicenseCanonicalSendAllowed 恒抛,账清≠已真归一。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言
//   直接抛。
// - 真数未翻:delivered=false accepted=false price=null
//   chainClosed=false。

export type LicenseCanonicalFamily =
  | 'permissive'
  | 'weak-copyleft'
  | 'copyleft'
  | 'proprietary'
  | 'custom'
  | 'unknown';
export type LicenseCanonicalStatus =
  | 'draft'
  | 'active'
  | 'deprecated'
  | 'superseded';
export type LicenseCanonicalRight =
  | 'allowed'
  | 'forbidden'
  | 'conditional'
  | 'unknown';

const FAMILIES: readonly string[] = [
  'permissive',
  'weak-copyleft',
  'copyleft',
  'proprietary',
  'custom',
  'unknown',
];
const STATUSES: readonly string[] = [
  'draft',
  'active',
  'deprecated',
  'superseded',
];
const RIGHTS: readonly string[] = [
  'allowed',
  'forbidden',
  'conditional',
  'unknown',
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
const DAY_MS = 86_400_000;
const HASH_RE = /^[0-9a-f]{64}$/i;

export interface LicenseCanonicalEntry {
  canonicalEntryId: string;
  doorId: string;
  /** 正典标识;同一标识跨门身份必须全等。 */
  canonicalId: string;
  /** 标准许可 SPDX 标识;custom/unknown 不得声称。 */
  spdxId?: string;
  family: LicenseCanonicalFamily;
  /** 正典版本;无版本许可可省,同正典须一致。 */
  version?: string;
  status: LicenseCanonicalStatus;
  /** 该门上实际见到的许可写法。 */
  observedName: string;
  /** 正典别名表:实际见到的各种写法,至少含 observedName。 */
  aliases: string[];
  canonicalTextRef: string;
  /** 正典正文 sha256,64 位十六进制。 */
  canonicalTextHash: string;
  /** 义务轮廓指针;custom 必填写明义务。 */
  obligationsRef: string;
  commercialUse: LicenseCanonicalRight;
  redistribution: LicenseCanonicalRight;
  attributionRequired?: boolean;
  mappedBySeat: string;
  mappedAt: string;
  mappingEvidenceRef: string;
  reviewedBySeat?: string;
  reviewedAt?: string;
  reviewEvidenceRef?: string;
  effectiveFrom?: string;
  reviewDueAt?: string;
  deprecatedAt?: string;
  deprecateReason?: string;
  supersededByCanonicalId?: string;
  supersededAt?: string;
  supersedeReason?: string;
  /** 一门多正典(双许可)须显式声明。 */
  multiLicenseDeclared?: boolean;
  purchaseExecuted?: boolean;
}

export interface LicenseCanonicalOptions {
  /** 判读时刻 ISO,必填注入可复现。 */
  now: string;
  /** draft 激活裁决窗天数,可配;默认 7 只是口径起点。 */
  draftWindowDays?: number;
  /** 复核临近到期提醒窗天数,可配;默认 30。 */
  reviewDueSoonDays?: number;
  /** deprecated 迁移宽限天数,可配;默认 30。 */
  migrationGraceDays?: number;
  /** 每复核席活跃上限,可配;默认 60。 */
  maxActivePerReviewer?: number;
  expectedDoors?: number;
}

export interface LicenseCanonicalVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  draftWindowDays: number;
  reviewDueSoonDays: number;
  migrationGraceDays: number;
  maxActivePerReviewer: number;
  awaitingActivationEntries: string[];
  draftStaleEntries: string[];
  activeEntries: string[];
  upcomingEntries: string[];
  reviewDueSoonEntries: string[];
  reviewOverdueEntries: string[];
  migrationDueEntries: string[];
  migrationOverdueEntries: string[];
  supersededEntries: string[];
  inconsistentEntries: string[];
  missingCanonicalEntries: string[];
  missingReviewEntries: string[];
  missingDeprecationEntries: string[];
  missingSupersedeEntries: string[];
  badHashEntries: string[];
  unregisteredAliasEntries: string[];
  unknownActiveEntries: string[];
  rightsUnknownEntries: string[];
  backdatedEntries: string[];
  jamesRoutineEntries: string[];
  unknownSeatEntries: string[];
  inconsistentCanonicalKeys: string[];
  aliasCollisionKeys: string[];
  duplicateActiveKeys: string[];
  undeclaredMultiLicenseDoors: string[];
  overloadedReviewers: string[];
  byFamily: Record<string, number>;
  byCanonical: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseCanonical {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_CANONICAL_SNAPSHOT = {
  at: '2026-12-25T17:41:21+08:00',
  overviewDoors: 208,
  defaultDraftWindowDays: 7,
  defaultReviewDueSoonDays: 30,
  defaultMigrationGraceDays: 30,
  defaultMaxActivePerReviewer: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseCanonical(enabled = false): LicenseCanonical {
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

function assertEnabled(canonical: LicenseCanonical): void {
  if (!canonical.enabled) throw new Error('doors-license-canonical-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-canonical-bad-${field}:${id}:${String(value)}`);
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
    throw new Error(`doors-license-canonical-bad-${field}:${id}:${value}`);
  }
  return ms;
}

/** 别名归一化:小写、折叠空白与连字符/下划线/点。 */
export function normalizeLicenseAlias(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s\-_.]+/g, ' ')
    .trim();
}

export function judgeLicenseCanonical(
  canonical: LicenseCanonical,
  entries: readonly LicenseCanonicalEntry[],
  options: LicenseCanonicalOptions,
): LicenseCanonicalVerdict {
  assertEnabled(canonical);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-canonical-bad-now:${String(options.now)}`);
  }
  const draftWindowDays =
    options.draftWindowDays ?? LICENSE_CANONICAL_SNAPSHOT.defaultDraftWindowDays;
  const reviewDueSoonDays =
    options.reviewDueSoonDays ??
    LICENSE_CANONICAL_SNAPSHOT.defaultReviewDueSoonDays;
  const migrationGraceDays =
    options.migrationGraceDays ??
    LICENSE_CANONICAL_SNAPSHOT.defaultMigrationGraceDays;
  const maxActivePerReviewer =
    options.maxActivePerReviewer ??
    LICENSE_CANONICAL_SNAPSHOT.defaultMaxActivePerReviewer;
  for (const [name, value] of [
    ['draft-window-days', draftWindowDays],
    ['review-due-soon-days', reviewDueSoonDays],
    ['migration-grace-days', migrationGraceDays],
    ['max-active-per-reviewer', maxActivePerReviewer],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-canonical-bad-${name}:${value}`);
    }
  }
  const expectedDoors =
    options.expectedDoors ?? LICENSE_CANONICAL_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-canonical-bad-expected:doors:${expectedDoors}`);
  }

  const seen = new Set<string>();
  const lists = {
    awaitingActivationEntries: [] as string[],
    draftStaleEntries: [] as string[],
    activeEntries: [] as string[],
    upcomingEntries: [] as string[],
    reviewDueSoonEntries: [] as string[],
    reviewOverdueEntries: [] as string[],
    migrationDueEntries: [] as string[],
    migrationOverdueEntries: [] as string[],
    supersededEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingCanonicalEntries: [] as string[],
    missingReviewEntries: [] as string[],
    missingDeprecationEntries: [] as string[],
    missingSupersedeEntries: [] as string[],
    badHashEntries: [] as string[],
    unregisteredAliasEntries: [] as string[],
    unknownActiveEntries: [] as string[],
    rightsUnknownEntries: [] as string[],
    backdatedEntries: [] as string[],
    jamesRoutineEntries: [] as string[],
    unknownSeatEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const covered = new Set<string>();
  const byFamily: Record<string, number> = {};
  const byCanonical: Record<string, number> = {};
  // 正典身份指纹:canonicalId -> 身份串集合。
  const identityByCanonical = new Map<string, Set<string>>();
  // 归一别名 -> 声称它的 canonicalId 集合。
  const canonicalsByAlias = new Map<string, Set<string>>();
  const activeDoorCanonical = new Map<string, number>();
  const activeByDoor = new Map<string, LicenseCanonicalEntry[]>();

  for (const entry of entries) {
    const id = entry.canonicalEntryId;
    if (!id?.trim()) throw new Error('doors-license-canonical-empty-id');
    if (seen.has(id)) {
      throw new Error(`doors-license-canonical-duplicate-id:${id}`);
    }
    seen.add(id);
    if (!entry.doorId?.trim()) {
      throw new Error(`doors-license-canonical-empty-door:${id}`);
    }
    if (!entry.canonicalId?.trim()) {
      throw new Error(`doors-license-canonical-empty-canonical:${id}`);
    }
    if (!FAMILIES.includes(entry.family)) {
      throw new Error(
        `doors-license-canonical-bad-family:${id}:${String(entry.family)}`,
      );
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(
        `doors-license-canonical-bad-status:${id}:${String(entry.status)}`,
      );
    }
    for (const [field, right] of [
      ['commercial-use', entry.commercialUse],
      ['redistribution', entry.redistribution],
    ] as const) {
      if (!RIGHTS.includes(right)) {
        throw new Error(
          `doors-license-canonical-bad-${field}:${id}:${String(right)}`,
        );
      }
    }
    if (!Array.isArray(entry.aliases)) {
      throw new Error(`doors-license-canonical-bad-aliases:${id}`);
    }
    if (
      entry.purchaseExecuted !== undefined &&
      typeof entry.purchaseExecuted !== 'boolean'
    ) {
      throw new Error(
        `doors-license-canonical-bad-purchase-executed:${id}:${String(entry.purchaseExecuted)}`,
      );
    }
    if (entry.purchaseExecuted) lists.purchaseForbiddenEntries.push(id);

    const mappedMs = parseRequired(entry.mappedAt, id, 'mapped-at');
    const reviewedMs = parseOptional(entry.reviewedAt, id, 'reviewed-at');
    const effectiveMs = parseOptional(entry.effectiveFrom, id, 'effective-from');
    const reviewDueMs = parseOptional(entry.reviewDueAt, id, 'review-due-at');
    const deprecatedMs = parseOptional(entry.deprecatedAt, id, 'deprecated-at');
    const supersededMs = parseOptional(entry.supersededAt, id, 'superseded-at');

    // 正典身份登记与全等对账。
    const identity = [
      entry.spdxId?.trim() ?? '',
      entry.family,
      entry.version?.trim() ?? '',
      (entry.canonicalTextHash ?? '').trim().toLowerCase(),
    ].join('|');
    if (!identityByCanonical.has(entry.canonicalId)) {
      identityByCanonical.set(entry.canonicalId, new Set());
    }
    identityByCanonical.get(entry.canonicalId)!.add(identity);

    // 别名登记与碰撞对账。
    const normalizedAliases = new Set<string>();
    for (const alias of entry.aliases) {
      if (typeof alias !== 'string' || !alias.trim()) {
        throw new Error(`doors-license-canonical-bad-alias:${id}:${String(alias)}`);
      }
      const normalized = normalizeLicenseAlias(alias);
      normalizedAliases.add(normalized);
      if (!canonicalsByAlias.has(normalized)) {
        canonicalsByAlias.set(normalized, new Set());
      }
      canonicalsByAlias.get(normalized)!.add(entry.canonicalId);
    }
    const observedNormalized = normalizeLicenseAlias(entry.observedName ?? '');
    if (
      !observedNormalized ||
      (!normalizedAliases.has(observedNormalized) &&
        observedNormalized !== normalizeLicenseAlias(entry.canonicalId) &&
        observedNormalized !== normalizeLicenseAlias(entry.spdxId ?? ''))
    ) {
      lists.unregisteredAliasEntries.push(id);
    }

    // 正典本体缺件。
    let canonicalCredible = true;
    if (
      entry.aliases.length === 0 ||
      !entry.canonicalTextRef?.trim() ||
      !entry.obligationsRef?.trim() ||
      typeof entry.attributionRequired !== 'boolean'
    ) {
      lists.missingCanonicalEntries.push(id);
      canonicalCredible = false;
    }
    if (!HASH_RE.test((entry.canonicalTextHash ?? '').trim())) {
      lists.badHashEntries.push(id);
      canonicalCredible = false;
    }
    if (
      (entry.family === 'custom' || entry.family === 'unknown') &&
      entry.spdxId?.trim()
    ) {
      lists.inconsistentEntries.push(id);
      canonicalCredible = false;
    }

    // 席位账。
    let seatBad = false;
    const seatsToCheck = [entry.mappedBySeat, entry.reviewedBySeat].filter(
      (seat): seat is string => Boolean(seat?.trim()),
    );
    for (const seat of seatsToCheck) {
      if (!SEATS.includes(seat)) {
        lists.unknownSeatEntries.push(id);
        seatBad = true;
        break;
      }
    }
    if (!entry.mappedBySeat?.trim()) seatBad = true;
    if (seatsToCheck.includes('james')) lists.jamesRoutineEntries.push(id);

    const mappingCredible =
      !seatBad &&
      entry.mappedBySeat !== 'james' &&
      Boolean(entry.mappingEvidenceRef?.trim()) &&
      mappedMs <= nowMs;
    if (!entry.mappingEvidenceRef?.trim() || mappedMs > nowMs) {
      lists.missingReviewEntries.push(id);
    }

    // 复核账(active/deprecated/superseded 须齐;draft 可未复核)。
    const reviewCredible =
      mappingCredible &&
      Boolean(entry.reviewedBySeat?.trim()) &&
      entry.reviewedBySeat !== entry.mappedBySeat &&
      entry.reviewedBySeat !== 'james' &&
      reviewedMs !== null &&
      reviewedMs >= mappedMs &&
      reviewedMs <= nowMs &&
      Boolean(entry.reviewEvidenceRef?.trim());
    if (entry.reviewedBySeat?.trim() && entry.reviewedBySeat === entry.mappedBySeat) {
      lists.inconsistentEntries.push(id);
    }
    if (
      reviewedMs !== null &&
      (reviewedMs < mappedMs || reviewedMs > nowMs)
    ) {
      lists.inconsistentEntries.push(id);
    }

    let covers = false;

    if (entry.status === 'draft') {
      if (mappedMs <= nowMs) {
        if (nowMs - mappedMs > draftWindowDays * DAY_MS) {
          lists.draftStaleEntries.push(id);
        } else {
          lists.awaitingActivationEntries.push(id);
        }
      }
    } else if (entry.status === 'active') {
      let credible = canonicalCredible && reviewCredible;
      if (!reviewCredible) lists.missingReviewEntries.push(id);
      if (entry.family === 'unknown') {
        lists.unknownActiveEntries.push(id);
        credible = false;
      }
      if (entry.commercialUse === 'unknown' || entry.redistribution === 'unknown') {
        lists.rightsUnknownEntries.push(id);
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
      if (reviewDueMs !== null && effectiveMs !== null && reviewDueMs <= effectiveMs) {
        lists.inconsistentEntries.push(id);
        credible = false;
      }
      if (effectiveMs !== null && nowMs < effectiveMs) {
        lists.upcomingEntries.push(id);
      } else if (credible) {
        covers = true;
        lists.activeEntries.push(id);
      }
      if (reviewDueMs !== null && effectiveMs !== null && nowMs >= effectiveMs) {
        if (nowMs >= reviewDueMs) {
          lists.reviewOverdueEntries.push(id);
          covers = false;
        } else if (reviewDueMs - nowMs <= reviewDueSoonDays * DAY_MS) {
          lists.reviewDueSoonEntries.push(id);
        }
      }
      const key = `${entry.doorId}:${entry.canonicalId}`;
      activeDoorCanonical.set(key, (activeDoorCanonical.get(key) ?? 0) + 1);
      if (!activeByDoor.has(entry.doorId)) activeByDoor.set(entry.doorId, []);
      activeByDoor.get(entry.doorId)!.push(entry);
      byFamily[entry.family] = (byFamily[entry.family] ?? 0) + 1;
      byCanonical[entry.canonicalId] =
        (byCanonical[entry.canonicalId] ?? 0) + 1;
    } else if (entry.status === 'deprecated') {
      if (!reviewCredible) lists.missingReviewEntries.push(id);
      const deprecationCredible =
        deprecatedMs !== null &&
        deprecatedMs <= nowMs &&
        Boolean(entry.deprecateReason?.trim());
      if (!deprecationCredible) {
        lists.missingDeprecationEntries.push(id);
      } else if (nowMs - deprecatedMs! > migrationGraceDays * DAY_MS) {
        lists.migrationOverdueEntries.push(id);
      } else {
        lists.migrationDueEntries.push(id);
      }
    } else {
      // superseded
      if (!reviewCredible) lists.missingReviewEntries.push(id);
      const supersedeCredible =
        Boolean(entry.supersededByCanonicalId?.trim()) &&
        entry.supersededByCanonicalId !== entry.canonicalId &&
        supersededMs !== null &&
        supersededMs <= nowMs &&
        Boolean(entry.supersedeReason?.trim());
      if (entry.supersededByCanonicalId === entry.canonicalId) {
        lists.inconsistentEntries.push(id);
      }
      if (supersedeCredible) {
        lists.supersededEntries.push(id);
      } else {
        lists.missingSupersedeEntries.push(id);
      }
    }

    if (covers) covered.add(entry.doorId);
  }

  const inconsistentCanonicalKeys = [...identityByCanonical.entries()]
    .filter(([, identities]) => identities.size > 1)
    .map(([canonicalId]) => canonicalId)
    .sort();
  const aliasCollisionKeys = [...canonicalsByAlias.entries()]
    .filter(([, canonicals]) => canonicals.size > 1)
    .map(([alias]) => alias)
    .sort();
  const duplicateActiveKeys = [...activeDoorCanonical.entries()]
    .filter(([, count]) => count > 1)
    .map(([key]) => key)
    .sort();
  const undeclaredMultiLicenseDoors = [...activeByDoor.entries()]
    .filter(
      ([, doorEntries]) =>
        new Set(doorEntries.map((e) => e.canonicalId)).size > 1 &&
        doorEntries.some((e) => e.multiLicenseDeclared !== true),
    )
    .map(([doorId]) => doorId)
    .sort();

  const reviewerLoad: Record<string, number> = {};
  for (const doorEntries of activeByDoor.values()) {
    for (const entry of doorEntries) {
      const reviewer = entry.reviewedBySeat?.trim();
      if (reviewer && SEATS.includes(reviewer) && reviewer !== 'james') {
        reviewerLoad[reviewer] = (reviewerLoad[reviewer] ?? 0) + 1;
      }
    }
  }
  const overloadedReviewers = Object.entries(reviewerLoad)
    .filter(([, count]) => count > maxActivePerReviewer)
    .map(([seat]) => seat)
    .sort();

  // 同一正典身份不一致/别名碰撞涉及的门覆盖不可信:passed 已
  // 恒挡,coveredDoors 如实报映射数不垫清账。
  for (const list of Object.values(lists)) {
    list.sort();
    // 去重:同一条目多因入同一名单只点名一次。
    for (let i = list.length - 1; i > 0; i--) {
      if (list[i] === list[i - 1]) list.splice(i, 1);
    }
  }

  const passed =
    entries.length > 0 &&
    covered.size === expectedDoors &&
    lists.draftStaleEntries.length === 0 &&
    lists.reviewOverdueEntries.length === 0 &&
    lists.migrationOverdueEntries.length === 0 &&
    lists.inconsistentEntries.length === 0 &&
    lists.missingCanonicalEntries.length === 0 &&
    lists.missingReviewEntries.length === 0 &&
    lists.missingDeprecationEntries.length === 0 &&
    lists.missingSupersedeEntries.length === 0 &&
    lists.badHashEntries.length === 0 &&
    lists.unregisteredAliasEntries.length === 0 &&
    lists.unknownActiveEntries.length === 0 &&
    lists.rightsUnknownEntries.length === 0 &&
    lists.backdatedEntries.length === 0 &&
    lists.jamesRoutineEntries.length === 0 &&
    lists.unknownSeatEntries.length === 0 &&
    inconsistentCanonicalKeys.length === 0 &&
    aliasCollisionKeys.length === 0 &&
    duplicateActiveKeys.length === 0 &&
    undeclaredMultiLicenseDoors.length === 0 &&
    overloadedReviewers.length === 0 &&
    lists.purchaseForbiddenEntries.length === 0;

  return {
    passed,
    entries: entries.length,
    coveredDoors: covered.size,
    expectedDoors,
    doorDelta: covered.size - expectedDoors,
    now: options.now,
    draftWindowDays,
    reviewDueSoonDays,
    migrationGraceDays,
    maxActivePerReviewer,
    ...lists,
    inconsistentCanonicalKeys,
    aliasCollisionKeys,
    duplicateActiveKeys,
    undeclaredMultiLicenseDoors,
    overloadedReviewers,
    byFamily,
    byCanonical,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 正典断言:不过抛并点名首件问题与身份/别名/复核逾期数。 */
export function assertLicenseCanonicalClean(
  canonical: LicenseCanonical,
  entries: readonly LicenseCanonicalEntry[],
  options: LicenseCanonicalOptions,
): LicenseCanonicalVerdict {
  const verdict = judgeLicenseCanonical(canonical, entries, options);
  if (!verdict.passed) {
    const first =
      verdict.inconsistentCanonicalKeys[0] ??
      verdict.aliasCollisionKeys[0] ??
      verdict.reviewOverdueEntries[0] ??
      verdict.unknownActiveEntries[0] ??
      verdict.rightsUnknownEntries[0] ??
      verdict.unregisteredAliasEntries[0] ??
      verdict.badHashEntries[0] ??
      verdict.migrationOverdueEntries[0] ??
      verdict.draftStaleEntries[0] ??
      verdict.purchaseForbiddenEntries[0] ??
      verdict.inconsistentEntries[0] ??
      verdict.duplicateActiveKeys[0] ??
      verdict.undeclaredMultiLicenseDoors[0] ??
      'count';
    throw new Error(
      `doors-license-canonical-not-clean:${first}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}` +
        `:inconsistentCanonical=${verdict.inconsistentCanonicalKeys.length}` +
        `:aliasCollisions=${verdict.aliasCollisionKeys.length}` +
        `:reviewOverdue=${verdict.reviewOverdueEntries.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenEntries.length}`,
    );
  }
  return verdict;
}

/**
 * 真发正典映射断言恒抛:本片只判读点名,不代发。归一施工
 * 另账,账清≠已真归一。
 */
export function assertLicenseCanonicalSendAllowed(
  canonical: LicenseCanonical,
  canonicalEntryId: string,
): never {
  assertEnabled(canonical);
  throw new Error(`doors-license-canonical-send-disabled:${canonicalEntryId}`);
}

/**
 * 购许可断言恒抛:正典≠已购。钱保留域 price=null,购许可
 * 续费须掌舵人另账裁定,本片永不执行。
 */
export function assertLicenseCanonicalPurchaseAllowed(
  canonical: LicenseCanonical,
  canonicalEntryId: string,
): never {
  assertEnabled(canonical);
  throw new Error(
    `doors-license-canonical-purchase-disabled:price=null:${canonicalEntryId}`,
  );
}
