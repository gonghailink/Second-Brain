// 意义引擎样本条目审计口径 · 新功能片(liudi-new-s4w93-1225 · 2026-12-25)
//
// 背景:总览 208 门 totals.sampleEntries=622,是逐门 sampleCount
// 的合计(总览测试钉数),但合计对得上不等于逐门样本都真:某门
// sampleCount=0、entryKeys 为空、或 sampleCount 与 entryKeys 条数
// 对不上,都会被合计掩盖。本片建样本条目审计口径:622 样本计数
// 对账 + 空样本逐门点名,只判读点名,不改总览、不真抓样本、
// 不碰 D1、不推仓。审计齐≠样本已送达 gw/阿拉丁≠闭环≠验收。
//
// 口径:
// - 计数对账:逐门 sampleCount 合计须等于期望样本总数(锚点 622),
//   门数须等于期望门数(锚点 208);差额如实报 delta,不凑平。
//   期望数可由调用方注入(合成测试/扩门后新锚点),不写死判定。
// - 空样本点名:sampleCount=0 或 entryKeys 为空的门逐件列入
//   emptySampleDoors;空样本门在场恒不通过,不拿合计掩盖单门空。
// - 条数对账:sampleCount 与 entryKeys.length 不等的门逐件列入
//   countMismatchDoors(doorId/sampleCount/entryKeyCount);
//   同门 entryKeys 内重复键逐件列入 duplicateEntryKeys,不去重
//   掩盖。重复门登记直接抛,不双计样本。
// - 坏形直接抛:空门名、sampleCount 负数/非整数、entryKeys 含
//   空键,一律抛并点名,不垫计数。
// - 空不通过:输入门集为空恒不通过(空≠622 齐,防实查失败读成
//   零样本通过)。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export interface DoorSampleEntry {
  doorId: string;
  /** 该门样本条目计数,非负整数。 */
  sampleCount: number;
  /** 该门样本条目键,条数应与 sampleCount 相等。 */
  entryKeys: readonly string[];
}

export interface SampleCountMismatch {
  doorId: string;
  sampleCount: number;
  entryKeyCount: number;
}

export interface DuplicateEntryKeys {
  doorId: string;
  keys: string[];
}

export interface SampleEntryAuditOptions {
  /** 期望门数,默认锚点 208。 */
  expectedDoors?: number;
  /** 期望样本条目总数,默认锚点 622。 */
  expectedSampleEntries?: number;
}

export interface SampleEntryAuditVerdict {
  /** 门数/样本总数对平且空样本/条数不对/重复键全零才 true。 */
  passed: boolean;
  doors: number;
  expectedDoors: number;
  totalSampleEntries: number;
  expectedSampleEntries: number;
  /** totalSampleEntries - expectedSampleEntries,如实报不凑平。 */
  sampleDelta: number;
  emptySampleDoors: string[];
  countMismatchDoors: SampleCountMismatch[];
  duplicateEntryKeys: DuplicateEntryKeys[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SampleEntryAudit {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建片时实盘锚点(208 门全接、样本条目合计 622;总览测试钉数)。 */
export const SAMPLE_ENTRY_AUDIT_SNAPSHOT = {
  at: '2026-12-25T17:05:00+08:00',
  overviewDoors: 208,
  sampleEntries: 622,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createSampleEntryAudit(enabled = false): SampleEntryAudit {
  return { enabled, delivered: false, accepted: false, price: null, chainClosed: false };
}

function assertEnabled(audit: SampleEntryAudit): void {
  if (!audit.enabled) {
    throw new Error('doors-sample-entry-audit-disabled');
  }
}

function validateExpected(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`doors-sample-entry-audit-bad-expected:${label}:${value}`);
  }
}

/**
 * 样本条目审计:622 计数对账 + 空样本/条数不对/重复键逐门点名。
 * 期望门数/样本总数默认锚点 208/622,调用方可注入新锚点。
 * 输入为空恒不通过;重复门/坏形直接抛,不双计不垫数。
 */
export function auditSampleEntries(
  audit: SampleEntryAudit,
  doors: readonly DoorSampleEntry[],
  options: SampleEntryAuditOptions = {},
): SampleEntryAuditVerdict {
  assertEnabled(audit);
  const expectedDoors = options.expectedDoors ?? SAMPLE_ENTRY_AUDIT_SNAPSHOT.overviewDoors;
  const expectedSampleEntries =
    options.expectedSampleEntries ?? SAMPLE_ENTRY_AUDIT_SNAPSHOT.sampleEntries;
  validateExpected(expectedDoors, 'doors');
  validateExpected(expectedSampleEntries, 'sampleEntries');

  const seen = new Set<string>();
  const emptySampleDoors: string[] = [];
  const countMismatchDoors: SampleCountMismatch[] = [];
  const duplicateEntryKeys: DuplicateEntryKeys[] = [];
  let totalSampleEntries = 0;

  for (const door of doors) {
    if (!door.doorId.trim()) throw new Error('doors-sample-entry-audit-empty-door');
    if (seen.has(door.doorId)) {
      throw new Error(`doors-sample-entry-audit-duplicate-door:${door.doorId}`);
    }
    seen.add(door.doorId);
    if (!Number.isInteger(door.sampleCount) || door.sampleCount < 0) {
      throw new Error(
        `doors-sample-entry-audit-bad-sample-count:${door.doorId}:${door.sampleCount}`,
      );
    }
    for (const key of door.entryKeys) {
      if (!key.trim()) {
        throw new Error(`doors-sample-entry-audit-empty-entry-key:${door.doorId}`);
      }
    }
    totalSampleEntries += door.sampleCount;
    if (door.sampleCount === 0 || door.entryKeys.length === 0) {
      emptySampleDoors.push(door.doorId);
    }
    if (door.sampleCount !== door.entryKeys.length) {
      countMismatchDoors.push({
        doorId: door.doorId,
        sampleCount: door.sampleCount,
        entryKeyCount: door.entryKeys.length,
      });
    }
    const keySeen = new Set<string>();
    const dupKeys: string[] = [];
    for (const key of door.entryKeys) {
      if (keySeen.has(key) && !dupKeys.includes(key)) dupKeys.push(key);
      keySeen.add(key);
    }
    if (dupKeys.length > 0) {
      duplicateEntryKeys.push({ doorId: door.doorId, keys: dupKeys.sort() });
    }
  }

  emptySampleDoors.sort();
  countMismatchDoors.sort((a, b) => a.doorId.localeCompare(b.doorId));
  duplicateEntryKeys.sort((a, b) => a.doorId.localeCompare(b.doorId));

  const passed =
    doors.length > 0 &&
    doors.length === expectedDoors &&
    totalSampleEntries === expectedSampleEntries &&
    emptySampleDoors.length === 0 &&
    countMismatchDoors.length === 0 &&
    duplicateEntryKeys.length === 0;

  return {
    passed,
    doors: doors.length,
    expectedDoors,
    totalSampleEntries,
    expectedSampleEntries,
    sampleDelta: totalSampleEntries - expectedSampleEntries,
    emptySampleDoors,
    countMismatchDoors,
    duplicateEntryKeys,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 审计断言:不过抛并点名首件问题(空样本/条数不对/重复键/计数差)。 */
export function assertSampleEntriesClean(
  audit: SampleEntryAudit,
  doors: readonly DoorSampleEntry[],
  options: SampleEntryAuditOptions = {},
): SampleEntryAuditVerdict {
  const verdict = auditSampleEntries(audit, doors, options);
  if (!verdict.passed) {
    const first =
      verdict.emptySampleDoors[0] ??
      verdict.countMismatchDoors[0]?.doorId ??
      verdict.duplicateEntryKeys[0]?.doorId ??
      'count';
    throw new Error(
      `doors-sample-entry-audit-not-clean:${first}:doors=${verdict.doors}/${verdict.expectedDoors}` +
        `:samples=${verdict.totalSampleEntries}/${verdict.expectedSampleEntries}` +
        `:empty=${verdict.emptySampleDoors.length}` +
        `:mismatch=${verdict.countMismatchDoors.length}` +
        `:duplicateKeys=${verdict.duplicateEntryKeys.length}`,
    );
  }
  return verdict;
}
