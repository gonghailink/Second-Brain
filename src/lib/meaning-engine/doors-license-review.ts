// 意义引擎许可复核口径 · 新功能片(liudi-new-s4w106-1225 · 2026-12-25)
//
// 背景:许可责任人片登记谁盯账、复核期限何时到,但复核真做没做、
// 谁复核、结论变没变、证据在哪、下一轮何时,没有一本复核账。
// 有责任人≠已复核,复核过≠结论不变。本片建许可复核口径:逐门
// 登记复核记录(复核席/结论/证据/时刻/下轮期限),只判读新鲜度
// 与结论分账,不购许可、不真发提醒、不碰 D1、不推仓。复核齐≠
// 许可已核实可售卖≠已送达≠闭环≠验收;付费只停报,购许可恒禁。
//
// 口径:
// - 独立复核:复核席不得与责任席同席(自盯自核不采信列
//   selfReviewDoors);席位只认 commander/liudi/S1..S6,james
//   是付费停报裁定人不是日常复核席,列 jamesRoutineReviewers;
//   未知席位逐件点名。
// - 结论四态分账不混:confirmed(结论维持)/tightened(收紧)/
//   loosened(放宽)/unknown(仍未知);放宽须 rulingEvidenceRef
//   裁定证据,无裁定放宽列 loosenedWithoutRulingDoors 恒不
//   通过,不许复核悄悄放宽;unknown 列 unknownDoors 恒不通过。
// - 证据必填:reviewEvidenceRef+reviewedAt 双齐才采信,缺一列
//   missingEvidenceDoors;reviewedAt 在未来抛。复核过旧(距今
//   > maxReviewAgeDays 可配默认 90 只是口径起点)列
//   staleReviewDoors 恒不通过,旧复核不垫现在的结论。
// - 下轮期限:nextReviewDueAt 必填且须晚于 reviewedAt;已逾期
//   列 nextReviewOverdueDoors 恒不通过,临期窗可配(默认 7)
//   如实报 nextReviewDueSoonDoors 不冒充逾期。
// - 一门一最新:同门多条复核只认 reviewedAt 最新一条判读,旧
//   记录计 supersededReviews 不双计门数;同门同刻两条抛(无法
//   定最新不猜)。覆盖对账锚点 208 可注入,差额如实报;空集
//   恒不通过(空≠每门已复核)。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、assertLicenseReviewPurchaseAllowed
//   恒抛。默认关 fail-closed:enabled 默认 false,关着判读/
//   断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseReviewSeat =
  | 'commander' | 'liudi' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'james';
export type LicenseReviewOutcome = 'confirmed' | 'tightened' | 'loosened' | 'unknown';

const SEATS: readonly string[] = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'james'];
const OUTCOMES: readonly string[] = ['confirmed', 'tightened', 'loosened', 'unknown'];

export interface LicenseReviewRecord {
  reviewId: string;
  doorId: string;
  ownerSeat: string;
  reviewerSeat: string;
  outcome: LicenseReviewOutcome;
  reviewedAt: string;
  reviewEvidenceRef: string;
  nextReviewDueAt: string;
  /** 放宽必填:裁定证据指针。 */
  rulingEvidenceRef?: string;
  purchaseExecuted?: boolean;
}

export interface LicenseReviewOptions {
  now: string;
  expectedDoorCount?: number;
  maxReviewAgeDays?: number;
  dueSoonDays?: number;
}

export interface LicenseReviewVerdict {
  passed: boolean;
  totalRecords: number;
  reviewedDoors: number;
  supersededReviews: number;
  expectedDoorCount: number;
  doorDelta: number;
  confirmedDoors: string[];
  tightenedDoors: string[];
  loosenedDoors: string[];
  loosenedWithoutRulingDoors: string[];
  unknownDoors: string[];
  selfReviewDoors: string[];
  jamesRoutineReviewers: string[];
  unknownSeatRecords: string[];
  missingEvidenceDoors: string[];
  staleReviewDoors: string[];
  nextReviewOverdueDoors: string[];
  nextReviewDueSoonDoors: string[];
  purchaseForbiddenRecords: string[];
  byReviewer: Record<string, number>;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseReviewRegistry {
  enabled: boolean;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_REVIEW_SNAPSHOT = {
  at: '2026-12-25T17:21:00+08:00',
  overviewDoors: 208,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseReviewRegistry(enabled = false): LicenseReviewRegistry {
  return { enabled, purchasingEnabled: false, delivered: false, accepted: false, price: null, chainClosed: false };
}

function assertEnabled(registry: LicenseReviewRegistry): void {
  if (!registry.enabled) throw new Error('doors-license-review-disabled');
}

function parseTime(value: string, label: string): number {
  const ms = Date.parse(value);
  if (!value.trim() || Number.isNaN(ms)) throw new Error(`doors-license-review-bad-time:${label}:${value}`);
  return ms;
}

export function assertLicenseReviewPurchaseAllowed(_registry: LicenseReviewRegistry): never {
  throw new Error('doors-license-review-purchase-forbidden:stop-report-only');
}

export function evaluateLicenseReviews(
  registry: LicenseReviewRegistry,
  records: readonly LicenseReviewRecord[],
  options: LicenseReviewOptions,
): LicenseReviewVerdict {
  assertEnabled(registry);
  const nowMs = parseTime(options.now, 'now');
  const expectedDoorCount = options.expectedDoorCount ?? 208;
  if (!Number.isInteger(expectedDoorCount) || expectedDoorCount < 0) {
    throw new Error(`doors-license-review-bad-expected:${expectedDoorCount}`);
  }
  const maxReviewAgeDays = options.maxReviewAgeDays ?? 90;
  if (!Number.isFinite(maxReviewAgeDays) || maxReviewAgeDays <= 0) {
    throw new Error(`doors-license-review-bad-max-age-days:${maxReviewAgeDays}`);
  }
  const dueSoonDays = options.dueSoonDays ?? 7;
  if (!Number.isFinite(dueSoonDays) || dueSoonDays < 0) {
    throw new Error(`doors-license-review-bad-due-soon-days:${dueSoonDays}`);
  }
  const dayMs = 24 * 60 * 60 * 1000;

  const seenIds = new Set<string>();
  const latestByDoor = new Map<string, { record: LicenseReviewRecord; reviewedMs: number }>();
  const purchaseForbiddenRecords: string[] = [];

  for (const record of records) {
    if (!record.reviewId.trim()) throw new Error('doors-license-review-empty-review');
    if (!record.doorId.trim()) throw new Error(`doors-license-review-empty-door:${record.reviewId}`);
    if (seenIds.has(record.reviewId)) throw new Error(`doors-license-review-duplicate-review:${record.reviewId}`);
    seenIds.add(record.reviewId);
    if (!OUTCOMES.includes(record.outcome)) {
      throw new Error(`doors-license-review-bad-outcome:${record.reviewId}:${record.outcome}`);
    }
    if (record.purchaseExecuted === true) purchaseForbiddenRecords.push(record.reviewId);
    const reviewedMs = parseTime(record.reviewedAt, record.reviewId);
    if (reviewedMs > nowMs) throw new Error(`doors-license-review-future-review:${record.reviewId}`);
    const existing = latestByDoor.get(record.doorId);
    if (existing && existing.reviewedMs === reviewedMs) {
      throw new Error(`doors-license-review-same-time-door:${record.doorId}`);
    }
    if (!existing || reviewedMs > existing.reviewedMs) {
      latestByDoor.set(record.doorId, { record, reviewedMs });
    }
  }

  const confirmedDoors: string[] = [];
  const tightenedDoors: string[] = [];
  const loosenedDoors: string[] = [];
  const loosenedWithoutRulingDoors: string[] = [];
  const unknownDoors: string[] = [];
  const selfReviewDoors: string[] = [];
  const jamesRoutineReviewers: string[] = [];
  const unknownSeatRecords: string[] = [];
  const missingEvidenceDoors: string[] = [];
  const staleReviewDoors: string[] = [];
  const nextReviewOverdueDoors: string[] = [];
  const nextReviewDueSoonDoors: string[] = [];
  const byReviewer: Record<string, number> = {};
  let creditedDoors = 0;

  for (const { record, reviewedMs } of latestByDoor.values()) {
    let creditable = true;
    const owner = record.ownerSeat.trim();
    const reviewer = record.reviewerSeat.trim();
    for (const seat of [owner, reviewer]) {
      if (!seat || !SEATS.includes(seat)) {
        unknownSeatRecords.push(record.reviewId);
        creditable = false;
      }
    }
    if (reviewer === 'james') { jamesRoutineReviewers.push(record.doorId); creditable = false; }
    if (owner && reviewer && owner === reviewer) { selfReviewDoors.push(record.doorId); creditable = false; }
    if (!record.reviewEvidenceRef.trim() || !record.nextReviewDueAt.trim()) {
      missingEvidenceDoors.push(record.doorId);
      creditable = false;
    } else {
      const nextMs = parseTime(record.nextReviewDueAt, record.reviewId);
      if (nextMs <= reviewedMs) {
        throw new Error(`doors-license-review-next-not-after-reviewed:${record.reviewId}`);
      }
      if (nextMs < nowMs) nextReviewOverdueDoors.push(record.doorId);
      else if (nextMs - nowMs <= dueSoonDays * dayMs) nextReviewDueSoonDoors.push(record.doorId);
    }
    if (nowMs - reviewedMs > maxReviewAgeDays * dayMs) staleReviewDoors.push(record.doorId);
    if (record.outcome === 'loosened' && !record.rulingEvidenceRef?.trim()) {
      loosenedWithoutRulingDoors.push(record.doorId);
    }
    if (!creditable) continue;
    creditedDoors += 1;
    byReviewer[reviewer] = (byReviewer[reviewer] ?? 0) + 1;
    if (record.outcome === 'confirmed') confirmedDoors.push(record.doorId);
    else if (record.outcome === 'tightened') tightenedDoors.push(record.doorId);
    else if (record.outcome === 'loosened') loosenedDoors.push(record.doorId);
    else unknownDoors.push(record.doorId);
  }

  const lists = [confirmedDoors, tightenedDoors, loosenedDoors, loosenedWithoutRulingDoors,
    unknownDoors, selfReviewDoors, jamesRoutineReviewers, unknownSeatRecords,
    missingEvidenceDoors, staleReviewDoors, nextReviewOverdueDoors,
    nextReviewDueSoonDoors, purchaseForbiddenRecords];
  for (const list of lists) list.sort();
  const doorDelta = creditedDoors - expectedDoorCount;

  const passed =
    records.length > 0 &&
    doorDelta === 0 &&
    unknownDoors.length === 0 &&
    loosenedWithoutRulingDoors.length === 0 &&
    selfReviewDoors.length === 0 &&
    jamesRoutineReviewers.length === 0 &&
    unknownSeatRecords.length === 0 &&
    missingEvidenceDoors.length === 0 &&
    staleReviewDoors.length === 0 &&
    nextReviewOverdueDoors.length === 0 &&
    purchaseForbiddenRecords.length === 0;

  return {
    passed,
    totalRecords: records.length,
    reviewedDoors: creditedDoors,
    supersededReviews: records.length - latestByDoor.size,
    expectedDoorCount,
    doorDelta,
    confirmedDoors, tightenedDoors, loosenedDoors, loosenedWithoutRulingDoors,
    unknownDoors, selfReviewDoors, jamesRoutineReviewers, unknownSeatRecords,
    missingEvidenceDoors, staleReviewDoors, nextReviewOverdueDoors,
    nextReviewDueSoonDoors, purchaseForbiddenRecords, byReviewer,
    purchasingEnabled: false, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertLicenseReviewsPassed(
  registry: LicenseReviewRegistry,
  records: readonly LicenseReviewRecord[],
  options: LicenseReviewOptions,
): LicenseReviewVerdict {
  const verdict = evaluateLicenseReviews(registry, records, options);
  if (!verdict.passed) {
    const first = verdict.purchaseForbiddenRecords[0] ?? verdict.loosenedWithoutRulingDoors[0]
      ?? verdict.unknownDoors[0] ?? verdict.staleReviewDoors[0]
      ?? verdict.nextReviewOverdueDoors[0] ?? verdict.selfReviewDoors[0] ?? 'empty-or-delta';
    throw new Error(
      `doors-license-review-not-passed:${first}:reviewed=${verdict.reviewedDoors}/${verdict.expectedDoorCount}` +
      `:unknown=${verdict.unknownDoors.length}:stale=${verdict.staleReviewDoors.length}` +
      `:overdue=${verdict.nextReviewOverdueDoors.length}`,
    );
  }
  return verdict;
}
