// 意义引擎许可核验口径 · 新功能片(liudi-new-s4w115-1225 · 2026-12-25)
//
// 背景:审计片(s4w94)判商用/署名/未核三账,提醒/升级片判提醒
// 与升级账,但「这扇门的许可到底核没核实」本身没有一本账:
// 谁声明的许可、谁独立核的、拿什么官方源核的、实查许可与声明
// 对不对版、商用/署名是实证还是未知、核完多久过期须重核、
// 声称可售卖有没有商用实证——全靠一句话。本片建许可核验口径:
// 逐条登记核验,只判读独立性/方法/证据/对版/未知/新鲜度/重复/
// 负荷,不真发、不购许可、不碰 D1、不推仓。核验齐≠可售卖≠已送达
// ≠闭环≠验收;付费只停报,购许可恒禁 price=null。
//
// 口径:
// - 状态四态:pending/verified/rejected/cancelled,状态外抛。
//   核验方法五类:official-terms/official-api/license-file/
//   registry-record/manual-review,方法外抛;manual-review 单独
//   不算核实(列 weakMethodEntries 恒不通过),须官方源类方法。
// - 独立核验:声明席 claimedBySeat 与核验席 verifierSeat 双齐
//   且不得同席(自声明自核列 selfVerificationEntries 不采信);
//   席位只认 commander/liudi/S1..S6,james 不是日常核验席
//   列 jamesRoutineSeats 恒不通过,未知席逐件点名。
// - 声明与实查对版:claimedLicenseId 必填且不得为 unknown
//   (列 unknownLicenseEntries);verified 须 observedLicenseId
//   与声明全等,不等列 licenseMismatchEntries 恒不通过——
//   实查是另一许可不许按声明入账。证据指针 sourceEvidenceRef
//   与 64 位十六进制证据摘要 evidenceDigest 双齐,缺件/坏摘要
//   列 missingEvidenceEntries;另登记 claimedDigest 时须与
//   evidenceDigest 全等,不等列 digestMismatchEntries。
// - 商用/署名三态不垫数:commercialUse 与 attributionRequired
//   只认 allowed/forbidden/unknown 与 required/not-required/
//   unknown,态外抛;verified 仍 unknown 列 commercialUnknown/
//   attributionUnknown 恒不通过,不拿未知冒充可商用/无须署名。
//   商用 forbidden 是核实的真相,如实列 commercialForbidden
//   不算核验失败,但声称可售卖 sellableClaimed=true 而商用
//   非 allowed(或未 verified/已过期)列 sellableUnprovenEntries
//   恒不通过——可售卖声明须商用实证,price 仍 null。
// - 时刻与新鲜度:requestedAt 必填不得在未来;pending 超核验窗
//   (可配默认 7 天)列 pendingOverdueEntries 恒不通过,窗内列
//   pendingEntries 如实报,pending 自报核验字段列 inconsistent。
//   verified 须 verifiedAt(不早于 requestedAt、不得在未来);
//   距今超新鲜度(可配默认 90 天)或 nextReviewAt 已到列
//   staleEntries 恒不通过且不算覆盖,须重核;nextReviewAt
//   早于 verifiedAt 列 inconsistent。
// - 驳回/取消留痕:rejected 须 rejectReason,cancelled 须
//   cancelReason,无理由不采信仍算活跃;已驳回/已取消不算覆盖、
//   不挡新一轮核验。驳回本身是诚实结论,不冒充已核实。
// - 重复活跃:同门同声明许可多条活跃(pending/verified 未过期)
//   逐键点名 duplicateActiveKeys 恒不通过,不双计覆盖。
// - 核验负荷封顶可配(默认每席活跃上限 60 只是口径起点),
//   超限逐席点名 overloadedVerifiers,byVerifier 逐席报数,
//   byMethod 逐方法报活跃数。
// - 覆盖对账:有可采信新鲜 verified 的门算已覆盖,锚点 208
//   可注入、差额如实报 doorDelta;空集恒不通过。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、assertLicenseVerificationPurchaseAllowed
//   恒抛。真发同样不在本片:sendingEnabled=false、
//   assertLicenseVerificationSendAllowed 恒抛,账清≠已真通知。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseVerificationStatus =
  | 'pending'
  | 'verified'
  | 'rejected'
  | 'cancelled';
export type LicenseVerificationMethod =
  | 'official-terms'
  | 'official-api'
  | 'license-file'
  | 'registry-record'
  | 'manual-review';
export type LicenseCommercialUse = 'allowed' | 'forbidden' | 'unknown';
export type LicenseAttribution = 'required' | 'not-required' | 'unknown';

const STATUSES: readonly string[] = [
  'pending',
  'verified',
  'rejected',
  'cancelled',
];
const METHODS: readonly string[] = [
  'official-terms',
  'official-api',
  'license-file',
  'registry-record',
  'manual-review',
];
const COMMERCIAL: readonly string[] = ['allowed', 'forbidden', 'unknown'];
const ATTRIBUTION: readonly string[] = [
  'required',
  'not-required',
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
const DIGEST_RE = /^[0-9a-f]{64}$/i;

export interface LicenseVerificationEntry {
  verificationId: string;
  doorId: string;
  /** 声明许可标识,如 CC0-1.0/MIT/proprietary;unknown 不采信。 */
  claimedLicenseId: string;
  claimedBySeat: string;
  verifierSeat: string;
  method: LicenseVerificationMethod;
  /** 核验申请时刻 ISO;必填,不得在未来。 */
  requestedAt: string;
  status: LicenseVerificationStatus;
  /** 实查许可标识;verified 必填且须与声明全等。 */
  observedLicenseId?: string;
  /** 官方源证据指针;verified 必填。 */
  sourceEvidenceRef?: string;
  /** 证据摘要 64 位十六进制;verified 必填。 */
  evidenceDigest?: string;
  /** 声明摘要;登记时须与证据摘要全等。 */
  claimedDigest?: string;
  verifiedAt?: string;
  nextReviewAt?: string;
  commercialUse?: LicenseCommercialUse;
  attributionRequired?: LicenseAttribution;
  /** 声称可售卖;须商用 allowed 实证,否则恒不通过。 */
  sellableClaimed?: boolean;
  rejectReason?: string;
  cancelReason?: string;
  purchaseExecuted?: boolean;
}

export interface LicenseVerificationOptions {
  /** 判读时刻 ISO,必填注入可复现。 */
  now: string;
  /** pending 核验窗天数,可配;默认 7 只是口径起点。 */
  pendingWindowDays?: number;
  /** verified 新鲜度天数,可配;默认 90。 */
  freshnessDays?: number;
  /** 每席活跃核验上限,可配;默认 60。 */
  maxActivePerVerifier?: number;
  expectedDoors?: number;
}

export interface LicenseVerificationVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  pendingWindowDays: number;
  freshnessDays: number;
  maxActivePerVerifier: number;
  pendingEntries: string[];
  pendingOverdueEntries: string[];
  verifiedEntries: string[];
  staleEntries: string[];
  rejectedEntries: string[];
  cancelledEntries: string[];
  inconsistentEntries: string[];
  missingEvidenceEntries: string[];
  licenseMismatchEntries: string[];
  digestMismatchEntries: string[];
  unknownLicenseEntries: string[];
  weakMethodEntries: string[];
  selfVerificationEntries: string[];
  jamesRoutineSeats: string[];
  unknownSeatEntries: string[];
  commercialUnknownEntries: string[];
  commercialForbiddenEntries: string[];
  attributionUnknownEntries: string[];
  sellableUnprovenEntries: string[];
  duplicateActiveKeys: string[];
  overloadedVerifiers: string[];
  byVerifier: Record<string, number>;
  byMethod: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseVerification {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_VERIFICATION_SNAPSHOT = {
  at: '2026-12-25T17:37:57+08:00',
  overviewDoors: 208,
  defaultPendingWindowDays: 7,
  defaultFreshnessDays: 90,
  defaultMaxActivePerVerifier: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseVerification(
  enabled = false,
): LicenseVerification {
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

function assertEnabled(verification: LicenseVerification): void {
  if (!verification.enabled) {
    throw new Error('doors-license-verification-disabled');
  }
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(
      `doors-license-verification-bad-${field}:${id}:${String(value)}`,
    );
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
    throw new Error(`doors-license-verification-bad-${field}:${id}:${value}`);
  }
  return ms;
}

export function judgeLicenseVerification(
  verification: LicenseVerification,
  entries: readonly LicenseVerificationEntry[],
  options: LicenseVerificationOptions,
): LicenseVerificationVerdict {
  assertEnabled(verification);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(
      `doors-license-verification-bad-now:${String(options.now)}`,
    );
  }
  const pendingWindowDays =
    options.pendingWindowDays ??
    LICENSE_VERIFICATION_SNAPSHOT.defaultPendingWindowDays;
  const freshnessDays =
    options.freshnessDays ?? LICENSE_VERIFICATION_SNAPSHOT.defaultFreshnessDays;
  const maxActivePerVerifier =
    options.maxActivePerVerifier ??
    LICENSE_VERIFICATION_SNAPSHOT.defaultMaxActivePerVerifier;
  for (const [name, value] of [
    ['pending-window-days', pendingWindowDays],
    ['freshness-days', freshnessDays],
    ['max-active-per-verifier', maxActivePerVerifier],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-verification-bad-${name}:${value}`);
    }
  }
  const expectedDoors =
    options.expectedDoors ?? LICENSE_VERIFICATION_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(
      `doors-license-verification-bad-expected:doors:${expectedDoors}`,
    );
  }

  const seen = new Set<string>();
  const lists = {
    pendingEntries: [] as string[],
    pendingOverdueEntries: [] as string[],
    verifiedEntries: [] as string[],
    staleEntries: [] as string[],
    rejectedEntries: [] as string[],
    cancelledEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingEvidenceEntries: [] as string[],
    licenseMismatchEntries: [] as string[],
    digestMismatchEntries: [] as string[],
    unknownLicenseEntries: [] as string[],
    weakMethodEntries: [] as string[],
    selfVerificationEntries: [] as string[],
    jamesRoutineSeats: [] as string[],
    unknownSeatEntries: [] as string[],
    commercialUnknownEntries: [] as string[],
    commercialForbiddenEntries: [] as string[],
    attributionUnknownEntries: [] as string[],
    sellableUnprovenEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const activeKeys = new Map<string, number>();
  const covered = new Set<string>();
  const byVerifier: Record<string, number> = {};
  const byMethod: Record<string, number> = {};

  for (const entry of entries) {
    if (!entry.verificationId?.trim()) {
      throw new Error('doors-license-verification-empty-id');
    }
    if (seen.has(entry.verificationId)) {
      throw new Error(
        `doors-license-verification-duplicate-id:${entry.verificationId}`,
      );
    }
    seen.add(entry.verificationId);
    if (!entry.doorId?.trim()) {
      throw new Error(
        `doors-license-verification-empty-door:${entry.verificationId}`,
      );
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(
        `doors-license-verification-bad-status:${entry.verificationId}:${String(entry.status)}`,
      );
    }
    if (!METHODS.includes(entry.method)) {
      throw new Error(
        `doors-license-verification-bad-method:${entry.verificationId}:${String(entry.method)}`,
      );
    }
    if (
      entry.commercialUse !== undefined &&
      !COMMERCIAL.includes(entry.commercialUse)
    ) {
      throw new Error(
        `doors-license-verification-bad-commercial-use:${entry.verificationId}:${String(entry.commercialUse)}`,
      );
    }
    if (
      entry.attributionRequired !== undefined &&
      !ATTRIBUTION.includes(entry.attributionRequired)
    ) {
      throw new Error(
        `doors-license-verification-bad-attribution:${entry.verificationId}:${String(entry.attributionRequired)}`,
      );
    }
    for (const [field, value] of [
      ['sellable-claimed', entry.sellableClaimed],
      ['purchase-executed', entry.purchaseExecuted],
    ] as const) {
      if (value !== undefined && typeof value !== 'boolean') {
        throw new Error(
          `doors-license-verification-bad-${field}:${entry.verificationId}:${String(value)}`,
        );
      }
    }
    if (entry.purchaseExecuted) {
      lists.purchaseForbiddenEntries.push(entry.verificationId);
    }

    const requestedMs = parseRequired(
      entry.requestedAt,
      entry.verificationId,
      'requested-at',
    );
    const verifiedMs = parseOptional(
      entry.verifiedAt,
      entry.verificationId,
      'verified-at',
    );
    const nextReviewMs = parseOptional(
      entry.nextReviewAt,
      entry.verificationId,
      'next-review-at',
    );

    // 席位账:声明+核验双齐不同席,james 非日常核验席。
    let seatBad = false;
    for (const seat of [entry.claimedBySeat, entry.verifierSeat]) {
      if (!seat?.trim() || !SEATS.includes(seat)) {
        lists.unknownSeatEntries.push(entry.verificationId);
        seatBad = true;
        break;
      }
    }
    if (
      !seatBad &&
      entry.claimedBySeat.trim() === entry.verifierSeat.trim()
    ) {
      lists.selfVerificationEntries.push(entry.verificationId);
      seatBad = true;
    }
    if (entry.claimedBySeat === 'james' || entry.verifierSeat === 'james') {
      lists.jamesRoutineSeats.push(entry.verificationId);
    }
    const claimedLicense = entry.claimedLicenseId?.trim() ?? '';
    const licenseUnknown =
      !claimedLicense || claimedLicense.toLowerCase() === 'unknown';
    if (licenseUnknown) {
      lists.unknownLicenseEntries.push(entry.verificationId);
    }
    if (requestedMs > nowMs) {
      lists.inconsistentEntries.push(entry.verificationId);
    }
    const credibleBase =
      !seatBad &&
      entry.claimedBySeat !== 'james' &&
      entry.verifierSeat !== 'james' &&
      !licenseUnknown &&
      requestedMs <= nowMs;

    const hasVerificationFields =
      verifiedMs !== null ||
      Boolean(entry.observedLicenseId?.trim()) ||
      Boolean(entry.sourceEvidenceRef?.trim()) ||
      Boolean(entry.evidenceDigest?.trim());

    let active = false;
    let covers = false;
    let sellableProven = false;

    if (entry.status === 'cancelled') {
      if (entry.cancelReason?.trim()) {
        lists.cancelledEntries.push(entry.verificationId);
      } else {
        lists.inconsistentEntries.push(entry.verificationId);
        active = true;
      }
    } else if (entry.status === 'rejected') {
      if (entry.rejectReason?.trim()) {
        lists.rejectedEntries.push(entry.verificationId);
      } else {
        lists.inconsistentEntries.push(entry.verificationId);
        active = true;
      }
    } else if (entry.status === 'pending') {
      active = true;
      if (hasVerificationFields) {
        lists.inconsistentEntries.push(entry.verificationId);
      }
      if (requestedMs <= nowMs) {
        if (nowMs - requestedMs > pendingWindowDays * DAY_MS) {
          lists.pendingOverdueEntries.push(entry.verificationId);
        } else {
          lists.pendingEntries.push(entry.verificationId);
        }
      }
    } else {
      // verified:独立+官方方法+证据摘要+声明实查对版+三态实证+新鲜。
      active = true;
      let credible = credibleBase;
      if (entry.method === 'manual-review') {
        lists.weakMethodEntries.push(entry.verificationId);
        credible = false;
      }
      const digest = entry.evidenceDigest?.trim() ?? '';
      if (!entry.sourceEvidenceRef?.trim() || !DIGEST_RE.test(digest)) {
        lists.missingEvidenceEntries.push(entry.verificationId);
        credible = false;
      }
      if (
        entry.claimedDigest?.trim() &&
        entry.claimedDigest.trim().toLowerCase() !== digest.toLowerCase()
      ) {
        lists.digestMismatchEntries.push(entry.verificationId);
        credible = false;
      }
      const observed = entry.observedLicenseId?.trim() ?? '';
      if (!observed || observed !== claimedLicense) {
        lists.licenseMismatchEntries.push(entry.verificationId);
        credible = false;
      }
      if (
        verifiedMs === null ||
        verifiedMs < requestedMs ||
        verifiedMs > nowMs
      ) {
        lists.inconsistentEntries.push(entry.verificationId);
        credible = false;
      }
      if (
        nextReviewMs !== null &&
        verifiedMs !== null &&
        nextReviewMs < verifiedMs
      ) {
        lists.inconsistentEntries.push(entry.verificationId);
        credible = false;
      }
      const commercial = entry.commercialUse ?? 'unknown';
      const attribution = entry.attributionRequired ?? 'unknown';
      if (commercial === 'unknown') {
        lists.commercialUnknownEntries.push(entry.verificationId);
        credible = false;
      } else if (commercial === 'forbidden') {
        lists.commercialForbiddenEntries.push(entry.verificationId);
      }
      if (attribution === 'unknown') {
        lists.attributionUnknownEntries.push(entry.verificationId);
        credible = false;
      }
      const stale =
        verifiedMs !== null &&
        (nowMs - verifiedMs > freshnessDays * DAY_MS ||
          (nextReviewMs !== null && nextReviewMs <= nowMs));
      if (stale) {
        lists.staleEntries.push(entry.verificationId);
        credible = false;
        active = false;
      }
      if (credible) {
        lists.verifiedEntries.push(entry.verificationId);
        covers = true;
        sellableProven = commercial === 'allowed';
      }
    }

    if (entry.sellableClaimed && !sellableProven) {
      lists.sellableUnprovenEntries.push(entry.verificationId);
    }
    if (active) {
      const key = `${entry.doorId}:${claimedLicense}`;
      activeKeys.set(key, (activeKeys.get(key) ?? 0) + 1);
      const seat = entry.verifierSeat?.trim();
      if (seat && SEATS.includes(seat) && seat !== 'james') {
        byVerifier[seat] = (byVerifier[seat] ?? 0) + 1;
      }
      byMethod[entry.method] = (byMethod[entry.method] ?? 0) + 1;
    }
    if (covers) covered.add(entry.doorId);
  }

  const duplicateActiveKeys = [...activeKeys.entries()]
    .filter(([, count]) => count > 1)
    .map(([key]) => key)
    .sort();
  const overloadedVerifiers = Object.entries(byVerifier)
    .filter(([, count]) => count > maxActivePerVerifier)
    .map(([seat]) => seat)
    .sort();
  for (const list of Object.values(lists)) list.sort();

  const passed =
    entries.length > 0 &&
    covered.size === expectedDoors &&
    lists.pendingOverdueEntries.length === 0 &&
    lists.staleEntries.length === 0 &&
    lists.inconsistentEntries.length === 0 &&
    lists.missingEvidenceEntries.length === 0 &&
    lists.licenseMismatchEntries.length === 0 &&
    lists.digestMismatchEntries.length === 0 &&
    lists.unknownLicenseEntries.length === 0 &&
    lists.weakMethodEntries.length === 0 &&
    lists.selfVerificationEntries.length === 0 &&
    lists.jamesRoutineSeats.length === 0 &&
    lists.unknownSeatEntries.length === 0 &&
    lists.commercialUnknownEntries.length === 0 &&
    lists.attributionUnknownEntries.length === 0 &&
    lists.sellableUnprovenEntries.length === 0 &&
    duplicateActiveKeys.length === 0 &&
    overloadedVerifiers.length === 0 &&
    lists.purchaseForbiddenEntries.length === 0;

  return {
    passed,
    entries: entries.length,
    coveredDoors: covered.size,
    expectedDoors,
    doorDelta: covered.size - expectedDoors,
    now: options.now,
    pendingWindowDays,
    freshnessDays,
    maxActivePerVerifier,
    ...lists,
    duplicateActiveKeys,
    overloadedVerifiers,
    byVerifier,
    byMethod,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 核验断言:不过抛并点名首件问题与逾期/过期/可售卖未证数。 */
export function assertLicenseVerificationClean(
  verification: LicenseVerification,
  entries: readonly LicenseVerificationEntry[],
  options: LicenseVerificationOptions,
): LicenseVerificationVerdict {
  const verdict = judgeLicenseVerification(verification, entries, options);
  if (!verdict.passed) {
    const first =
      verdict.pendingOverdueEntries[0] ??
      verdict.staleEntries[0] ??
      verdict.licenseMismatchEntries[0] ??
      verdict.sellableUnprovenEntries[0] ??
      verdict.selfVerificationEntries[0] ??
      verdict.purchaseForbiddenEntries[0] ??
      verdict.inconsistentEntries[0] ??
      verdict.duplicateActiveKeys[0] ??
      'count';
    throw new Error(
      `doors-license-verification-not-clean:${first}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}` +
        `:pendingOverdue=${verdict.pendingOverdueEntries.length}` +
        `:stale=${verdict.staleEntries.length}` +
        `:sellableUnproven=${verdict.sellableUnprovenEntries.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenEntries.length}`,
    );
  }
  return verdict;
}

/**
 * 真发核验通知断言恒抛:本片只判读点名,不代发。通知通道另账
 * 施工,账清≠已真通知。
 */
export function assertLicenseVerificationSendAllowed(
  verification: LicenseVerification,
  verificationId: string,
): never {
  assertEnabled(verification);
  throw new Error(`doors-license-verification-send-disabled:${verificationId}`);
}

/**
 * 购许可断言恒抛:核验出付费/受限≠可购。钱保留域 price=null,
 * 购许可续费须掌舵人另账裁定,本片永不执行。
 */
export function assertLicenseVerificationPurchaseAllowed(
  verification: LicenseVerification,
  verificationId: string,
): never {
  assertEnabled(verification);
  throw new Error(
    `doors-license-verification-purchase-disabled:price=null:${verificationId}`,
  );
}
