// 意义引擎许可来源口径 · 新功能片(liudi-new-s4w116-1225 · 2026-12-25)
//
// 背景:核验片(s4w115)判「许可核没核实」,审计片判商用/署名,
// 但「这条许可说法到底从哪来的」没有一本账:是发布方官方条款,
// 还是数据集卡片、第三方聚合站转述、甚至自己推断的;原文在哪、
// 谁何时取的、内容摘要对不对版、有没有被新版替代、是不是镜像
// 冒充独立来源——全靠一句话。本片建许可来源口径:逐条登记来源,
// 只判读一手/弱来源/证据/新鲜度/替代链/镜像/争议/覆盖,不真发、
// 不购许可、不碰 D1、不推仓。来源齐≠许可已核实≠可售卖≠已送达
// ≠闭环≠验收;付费只停报,购许可恒禁 price=null。
//
// 口径:
// - 来源八类:official-terms/official-api-metadata/
//   official-license-file/official-registry-record/
//   publisher-correspondence 是一手来源;dataset-card/
//   third-party-aggregator/inferred 是弱来源,逐件列
//   weakSourceEntries 恒不通过且不算覆盖——转述与推断不许
//   冒充发布方原话,推断永远不算来源实证。类外抛。
// - 状态四态:active/superseded/withdrawn/disputed,态外抛。
//   superseded 须 supersededBySourceId 指向同门另一条来源,
//   缺指向/指向不存在/指向异门列 brokenSupersedeEntries,
//   自替代直接抛;withdrawn 须 withdrawReason、disputed 须
//   disputeReason,无理由列 missingReasonEntries 不采信;
//   disputed 仍在争议列 disputedEntries 恒不通过,不拿争议中
//   的来源算覆盖。已替代/已撤回不算覆盖、不挡新来源登记。
// - 证据三齐:sourceRef(原文指针)+retrievedAt(取源时刻,
//   必填不得在未来)+contentDigest(64 位十六进制内容摘要),
//   缺件/坏摘要列 missingEvidenceEntries;official-terms 与
//   publisher-correspondence 原文会变/易丢,另须 archiveRef
//   存档指针,缺列 missingArchiveEntries。official-terms 与
//   official-registry-record 须 sourceVersion 版本标识,
//   缺列 missingVersionEntries——无版本条款对不上是哪一版。
// - 发布方对版:publisher 必填;登记 doorPublisher 时 publisher
//   须与之全等,不等列 publisherMismatchEntries 恒不通过——
//   别人家的条款不许挂到这扇门上。licenseId 必填且不得为
//   unknown,列 unknownLicenseEntries。
// - 新鲜度:retrievedAt 距今超新鲜度(可配默认 90 天)列
//   staleEntries 恒不通过且不算覆盖,须重取原文对版;
//   effectiveAt(条款生效时刻)晚于 retrievedAt 列
//   inconsistentEntries——取源时还没生效的条款不算当时依据。
// - 正典唯一:claimedCanonical=true 只许一手 active 来源,
//   弱来源/非 active 声称正典列 canonicalUnprovenEntries;
//   同门多条 active 正典逐键列 duplicateCanonicalKeys 恒
//   不通过,不双计。无正典的门如实报 doorsWithoutCanonical
//   计数差额,不垫。
// - 镜像不冒充独立:mirrorOfSourceId 指向的来源须存在、同门、
//   同 licenseId、同 contentDigest,不齐列 mirrorMismatchEntries;
//   镜像本身不算独立覆盖(覆盖只认非镜像一手 active 新鲜来源),
//   独立佐证门数 corroboratedDoors 只数不同 publisher 的一手
//   来源≥2 的门,同发布方多条不算多源佐证。
// - 取源席位:retrievedBySeat 只认 commander/liudi/S1..S6,
//   james 不是日常取源席列 jamesRoutineSeats 恒不通过,
//   未知席逐件点名;每席 active 来源负荷封顶可配(默认 60
//   只是口径起点),超限逐席点名 overloadedRetrievers,
//   byRetriever/byKind 逐席逐类报 active 数。
// - 声称可售卖 sellableClaimed=true 在本片恒列
//   sellableUnprovenEntries:来源出处证明不了商用权,可售卖
//   须核验片商用实证,price 仍 null。
// - 覆盖对账:有非镜像一手 active 新鲜来源的门算已覆盖,
//   锚点 208 可注入、差额如实报 doorDelta;空集恒不通过。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、assertLicenseSourcePurchaseAllowed
//   恒抛。真发同样不在本片:sendingEnabled=false、
//   assertLicenseSourceSendAllowed 恒抛,账清≠已真通知。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseSourceKind =
  | 'official-terms'
  | 'official-api-metadata'
  | 'official-license-file'
  | 'official-registry-record'
  | 'publisher-correspondence'
  | 'dataset-card'
  | 'third-party-aggregator'
  | 'inferred';
export type LicenseSourceStatus =
  | 'active'
  | 'superseded'
  | 'withdrawn'
  | 'disputed';

const KINDS: readonly string[] = [
  'official-terms',
  'official-api-metadata',
  'official-license-file',
  'official-registry-record',
  'publisher-correspondence',
  'dataset-card',
  'third-party-aggregator',
  'inferred',
];
const PRIMARY_KINDS: readonly string[] = [
  'official-terms',
  'official-api-metadata',
  'official-license-file',
  'official-registry-record',
  'publisher-correspondence',
];
const STATUSES: readonly string[] = [
  'active',
  'superseded',
  'withdrawn',
  'disputed',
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
const DIGEST_RE = /^[0-9a-f]{64}$/i;

export interface LicenseSourceEntry {
  sourceId: string;
  doorId: string;
  /** 来源所载许可标识,如 CC0-1.0/MIT/proprietary;unknown 不采信。 */
  licenseId: string;
  kind: LicenseSourceKind;
  /** 来源发布方;必填,登记 doorPublisher 时须全等。 */
  publisher: string;
  /** 该门预期发布方;登记时与 publisher 对版。 */
  doorPublisher?: string;
  /** 原文指针(URL/仓内路径/登记号);必填。 */
  sourceRef?: string;
  /** 存档指针;official-terms/publisher-correspondence 必填。 */
  archiveRef?: string;
  /** 来源版本标识;official-terms/official-registry-record 必填。 */
  sourceVersion?: string;
  /** 取源时刻 ISO;必填,不得在未来。 */
  retrievedAt: string;
  retrievedBySeat: string;
  /** 原文内容摘要 64 位十六进制;必填。 */
  contentDigest?: string;
  /** 条款生效时刻 ISO;不得晚于 retrievedAt。 */
  effectiveAt?: string;
  status: LicenseSourceStatus;
  /** 声称本条为该门正典来源;只许一手 active。 */
  claimedCanonical?: boolean;
  /** 镜像指向的原来源 id;镜像不算独立覆盖。 */
  mirrorOfSourceId?: string;
  /** superseded 时指向替代本条的同门来源 id。 */
  supersededBySourceId?: string;
  withdrawReason?: string;
  disputeReason?: string;
  /** 声称可售卖;来源出处证明不了商用权,本片恒不通过。 */
  sellableClaimed?: boolean;
  purchaseExecuted?: boolean;
}

export interface LicenseSourceOptions {
  /** 判读时刻 ISO,必填注入可复现。 */
  now: string;
  /** 来源新鲜度天数,可配;默认 90 只是口径起点。 */
  freshnessDays?: number;
  /** 每席 active 来源上限,可配;默认 60。 */
  maxActivePerRetriever?: number;
  expectedDoors?: number;
}

export interface LicenseSourceVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  corroboratedDoors: number;
  doorsWithCanonical: number;
  doorsWithoutCanonical: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  freshnessDays: number;
  maxActivePerRetriever: number;
  primaryEntries: string[];
  weakSourceEntries: string[];
  staleEntries: string[];
  supersededEntries: string[];
  withdrawnEntries: string[];
  disputedEntries: string[];
  brokenSupersedeEntries: string[];
  missingReasonEntries: string[];
  missingEvidenceEntries: string[];
  missingArchiveEntries: string[];
  missingVersionEntries: string[];
  publisherMismatchEntries: string[];
  unknownLicenseEntries: string[];
  inconsistentEntries: string[];
  canonicalUnprovenEntries: string[];
  duplicateCanonicalKeys: string[];
  mirrorMismatchEntries: string[];
  jamesRoutineSeats: string[];
  unknownSeatEntries: string[];
  sellableUnprovenEntries: string[];
  overloadedRetrievers: string[];
  byRetriever: Record<string, number>;
  byKind: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseSource {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_SOURCE_SNAPSHOT = {
  at: '2026-12-25T17:39:48+08:00',
  overviewDoors: 208,
  defaultFreshnessDays: 90,
  defaultMaxActivePerRetriever: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseSource(enabled = false): LicenseSource {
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

function assertEnabled(source: LicenseSource): void {
  if (!source.enabled) {
    throw new Error('doors-license-source-disabled');
  }
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-source-bad-${field}:${id}:${String(value)}`);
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
    throw new Error(`doors-license-source-bad-${field}:${id}:${value}`);
  }
  return ms;
}

export function judgeLicenseSource(
  source: LicenseSource,
  entries: readonly LicenseSourceEntry[],
  options: LicenseSourceOptions,
): LicenseSourceVerdict {
  assertEnabled(source);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-source-bad-now:${String(options.now)}`);
  }
  const freshnessDays =
    options.freshnessDays ?? LICENSE_SOURCE_SNAPSHOT.defaultFreshnessDays;
  const maxActivePerRetriever =
    options.maxActivePerRetriever ??
    LICENSE_SOURCE_SNAPSHOT.defaultMaxActivePerRetriever;
  for (const [name, value] of [
    ['freshness-days', freshnessDays],
    ['max-active-per-retriever', maxActivePerRetriever],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-source-bad-${name}:${value}`);
    }
  }
  const expectedDoors =
    options.expectedDoors ?? LICENSE_SOURCE_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-source-bad-expected:doors:${expectedDoors}`);
  }

  const byId = new Map<string, LicenseSourceEntry>();
  for (const entry of entries) {
    if (!entry.sourceId?.trim()) {
      throw new Error('doors-license-source-empty-id');
    }
    if (byId.has(entry.sourceId)) {
      throw new Error(`doors-license-source-duplicate-id:${entry.sourceId}`);
    }
    byId.set(entry.sourceId, entry);
  }

  const lists = {
    primaryEntries: [] as string[],
    weakSourceEntries: [] as string[],
    staleEntries: [] as string[],
    supersededEntries: [] as string[],
    withdrawnEntries: [] as string[],
    disputedEntries: [] as string[],
    brokenSupersedeEntries: [] as string[],
    missingReasonEntries: [] as string[],
    missingEvidenceEntries: [] as string[],
    missingArchiveEntries: [] as string[],
    missingVersionEntries: [] as string[],
    publisherMismatchEntries: [] as string[],
    unknownLicenseEntries: [] as string[],
    inconsistentEntries: [] as string[],
    canonicalUnprovenEntries: [] as string[],
    mirrorMismatchEntries: [] as string[],
    jamesRoutineSeats: [] as string[],
    unknownSeatEntries: [] as string[],
    sellableUnprovenEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const canonicalKeys = new Map<string, number>();
  const covered = new Set<string>();
  const canonicalDoors = new Set<string>();
  const publishersByDoor = new Map<string, Set<string>>();
  const byRetriever: Record<string, number> = {};
  const byKind: Record<string, number> = {};

  for (const entry of entries) {
    const id = entry.sourceId;
    if (!entry.doorId?.trim()) {
      throw new Error(`doors-license-source-empty-door:${id}`);
    }
    if (!KINDS.includes(entry.kind)) {
      throw new Error(
        `doors-license-source-bad-kind:${id}:${String(entry.kind)}`,
      );
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(
        `doors-license-source-bad-status:${id}:${String(entry.status)}`,
      );
    }
    for (const [field, value] of [
      ['claimed-canonical', entry.claimedCanonical],
      ['sellable-claimed', entry.sellableClaimed],
      ['purchase-executed', entry.purchaseExecuted],
    ] as const) {
      if (value !== undefined && typeof value !== 'boolean') {
        throw new Error(`doors-license-source-bad-${field}:${id}:${String(value)}`);
      }
    }
    if (entry.supersededBySourceId?.trim() === id) {
      throw new Error(`doors-license-source-self-supersede:${id}`);
    }
    if (entry.mirrorOfSourceId?.trim() === id) {
      throw new Error(`doors-license-source-self-mirror:${id}`);
    }
    if (entry.purchaseExecuted) lists.purchaseForbiddenEntries.push(id);
    if (entry.sellableClaimed) lists.sellableUnprovenEntries.push(id);

    const retrievedMs = parseRequired(entry.retrievedAt, id, 'retrieved-at');
    const effectiveMs = parseOptional(entry.effectiveAt, id, 'effective-at');

    const primary = PRIMARY_KINDS.includes(entry.kind);
    if (primary) lists.primaryEntries.push(id);
    else lists.weakSourceEntries.push(id);

    // 席位账:james 非日常取源席,未知席点名。
    const seat = entry.retrievedBySeat?.trim() ?? '';
    if (!seat || !SEATS.includes(seat)) lists.unknownSeatEntries.push(id);
    else if (seat === 'james') lists.jamesRoutineSeats.push(id);

    const licenseId = entry.licenseId?.trim() ?? '';
    const licenseUnknown =
      !licenseId || licenseId.toLowerCase() === 'unknown';
    if (licenseUnknown) lists.unknownLicenseEntries.push(id);

    // 发布方对版:必填,登记预期发布方时须全等。
    const publisher = entry.publisher?.trim() ?? '';
    if (
      !publisher ||
      (entry.doorPublisher?.trim() &&
        publisher !== entry.doorPublisher.trim())
    ) {
      lists.publisherMismatchEntries.push(id);
    }

    // 证据三齐 + 存档/版本按类必填。
    const digest = entry.contentDigest?.trim() ?? '';
    const evidenceOk = Boolean(entry.sourceRef?.trim()) && DIGEST_RE.test(digest);
    if (!evidenceOk) lists.missingEvidenceEntries.push(id);
    if (
      (entry.kind === 'official-terms' ||
        entry.kind === 'publisher-correspondence') &&
      !entry.archiveRef?.trim()
    ) {
      lists.missingArchiveEntries.push(id);
    }
    if (
      (entry.kind === 'official-terms' ||
        entry.kind === 'official-registry-record') &&
      !entry.sourceVersion?.trim()
    ) {
      lists.missingVersionEntries.push(id);
    }

    if (retrievedMs > nowMs) lists.inconsistentEntries.push(id);
    if (effectiveMs !== null && effectiveMs > retrievedMs) {
      lists.inconsistentEntries.push(id);
    }
    const stale = nowMs - retrievedMs > freshnessDays * DAY_MS;
    if (entry.status === 'active' && stale) lists.staleEntries.push(id);

    // 状态账:替代链/撤回/争议理由。
    if (entry.status === 'superseded') {
      lists.supersededEntries.push(id);
      const target = entry.supersededBySourceId?.trim()
        ? byId.get(entry.supersededBySourceId.trim())
        : undefined;
      if (!target || target.doorId !== entry.doorId) {
        lists.brokenSupersedeEntries.push(id);
      }
    }
    if (entry.status === 'withdrawn') {
      lists.withdrawnEntries.push(id);
      if (!entry.withdrawReason?.trim()) lists.missingReasonEntries.push(id);
    }
    if (entry.status === 'disputed') {
      lists.disputedEntries.push(id);
      if (!entry.disputeReason?.trim()) lists.missingReasonEntries.push(id);
    }

    // 镜像对版:原来源须存在/同门/同许可/同摘要。
    const isMirror = Boolean(entry.mirrorOfSourceId?.trim());
    if (isMirror) {
      const origin = byId.get(entry.mirrorOfSourceId!.trim());
      if (
        !origin ||
        origin.doorId !== entry.doorId ||
        (origin.licenseId?.trim() ?? '') !== licenseId ||
        (origin.contentDigest?.trim() ?? '').toLowerCase() !==
          digest.toLowerCase()
      ) {
        lists.mirrorMismatchEntries.push(id);
      }
    }

    // 正典:只许一手 active,同门多正典逐键点名。
    if (entry.claimedCanonical) {
      if (!primary || entry.status !== 'active' || isMirror) {
        lists.canonicalUnprovenEntries.push(id);
      } else {
        canonicalKeys.set(
          entry.doorId,
          (canonicalKeys.get(entry.doorId) ?? 0) + 1,
        );
        canonicalDoors.add(entry.doorId);
      }
    }

    if (entry.status === 'active') {
      if (seat && SEATS.includes(seat) && seat !== 'james') {
        byRetriever[seat] = (byRetriever[seat] ?? 0) + 1;
      }
      byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1;
      // 覆盖:非镜像一手 active 新鲜、证据齐、许可与发布方对版。
      if (
        primary &&
        !isMirror &&
        !stale &&
        retrievedMs <= nowMs &&
        evidenceOk &&
        !licenseUnknown &&
        publisher &&
        !lists.publisherMismatchEntries.includes(id) &&
        !lists.missingArchiveEntries.includes(id) &&
        !lists.missingVersionEntries.includes(id)
      ) {
        covered.add(entry.doorId);
        const set = publishersByDoor.get(entry.doorId) ?? new Set<string>();
        set.add(publisher);
        publishersByDoor.set(entry.doorId, set);
      }
    }
  }

  const duplicateCanonicalKeys = [...canonicalKeys.entries()]
    .filter(([, count]) => count > 1)
    .map(([doorId]) => doorId)
    .sort();
  const overloadedRetrievers = Object.entries(byRetriever)
    .filter(([, count]) => count > maxActivePerRetriever)
    .map(([seat]) => seat)
    .sort();
  const corroboratedDoors = [...publishersByDoor.values()].filter(
    (set) => set.size >= 2,
  ).length;

  const blocking = [
    lists.weakSourceEntries,
    lists.staleEntries,
    lists.disputedEntries,
    lists.brokenSupersedeEntries,
    lists.missingReasonEntries,
    lists.missingEvidenceEntries,
    lists.missingArchiveEntries,
    lists.missingVersionEntries,
    lists.publisherMismatchEntries,
    lists.unknownLicenseEntries,
    lists.inconsistentEntries,
    lists.canonicalUnprovenEntries,
    lists.mirrorMismatchEntries,
    lists.jamesRoutineSeats,
    lists.unknownSeatEntries,
    lists.sellableUnprovenEntries,
    lists.purchaseForbiddenEntries,
    duplicateCanonicalKeys,
    overloadedRetrievers,
  ];
  const passed =
    entries.length > 0 && blocking.every((list) => list.length === 0);

  return {
    passed,
    entries: entries.length,
    coveredDoors: covered.size,
    corroboratedDoors,
    doorsWithCanonical: canonicalDoors.size,
    doorsWithoutCanonical: Math.max(0, expectedDoors - canonicalDoors.size),
    expectedDoors,
    doorDelta: covered.size - expectedDoors,
    now: options.now,
    freshnessDays,
    maxActivePerRetriever,
    ...lists,
    duplicateCanonicalKeys,
    overloadedRetrievers,
    byRetriever,
    byKind,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertLicenseSourcePassed(
  source: LicenseSource,
  entries: readonly LicenseSourceEntry[],
  options: LicenseSourceOptions,
): LicenseSourceVerdict {
  const verdict = judgeLicenseSource(source, entries, options);
  if (!verdict.passed) {
    throw new Error('doors-license-source-not-passed');
  }
  return verdict;
}

export function assertLicenseSourceSendAllowed(
  source: LicenseSource,
): never {
  assertEnabled(source);
  throw new Error('doors-license-source-send-forbidden');
}

export function assertLicenseSourcePurchaseAllowed(
  source: LicenseSource,
): never {
  assertEnabled(source);
  throw new Error('doors-license-source-purchase-forbidden');
}
