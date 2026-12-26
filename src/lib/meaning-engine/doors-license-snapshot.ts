// 意义引擎许可快照口径 · 新功能片(liudi-new-s4w101-1225 · 2026-12-25)
//
// 背景:许可审计管三账分列、变更日志管逐条变更、续期/提醒管期限,
// 但「某一时刻 208 门许可到底什么样」没有定格件:事后对账只能拿
// 现状比现状,悄悄变了也看不出。本片建许可快照口径:把某一时刻
// 逐门许可记录定格成快照(带时刻/证据/指纹),两张快照可逐门
// 逐字段对差。只判读点名,不改总览、不真抓许可文本、不购许可、
// 不碰 D1、不推仓。快照齐≠可售卖≠已送达≠闭环≠验收,涉商用/
// 付费许可仍停报掌舵人,不因本片放行。
//
// 口径:
// - 定格须证据:快照须 snapshotId+capturedAt+evidenceRef 三齐,
//   缺一直接抛;capturedAt 未来时刻抛(不拿未来快照垫现状)。
// - 逐门记录同审计口径:licenseChecked/commercialUse/
//   attributionRequired/paidLicenseRequired 四账,三态坏形抛;
//   未核却自报结论列 inconsistentDoors 恒不通过不采信;已核缺
//   evidenceRef 列 missingEvidenceDoors 恒不通过。
// - 指纹定格:FNV-1a 轻哈希(与送判审计轨同口径,明标不冒充
//   密码学签名)覆盖 snapshotId/capturedAt/逐门四账+证据,门序
//   无关(按 doorId 排序后算);改一门一字段指纹即变,核验对不上
//   列 fingerprintMismatch 恒不通过,不拿改过的快照冒充原定格。
// - 计数对账:门数须等于期望门数(锚点 208,可注入),差额
//   doorDelta 如实报不凑平;重复门抛不双计;空快照恒不通过。
// - 两照对差:added/removed 逐门点名;同门字段变化逐项列
//   fieldChanges(doorId/field/from/to);收紧(商用 true→false、
//   署名 false→true、付费 false→true、已核 true→false)如实点名
//   不算失败,放宽须 approvalRef 裁定证据,无裁定放宽列
//   unapprovedLoosening 恒不通过,防两照之间悄悄洗白;未知进出
//   分列(补核/结论丢失,丢失恒不通过);对差须后照时刻晚于前照,
//   倒序/同时直接抛不猜先后。两照全等 identical=true 如实报,
//   不拿「没变化」冒充「已复核」——复核须新快照新证据另账。
// - 新鲜度:快照年龄超 maxAgeMinutes(可配,默认 1440 分钟只是
//   口径起点不冒充定版)列 stale 恒不通过,旧快照不冒充现状。
// - 购许可恒禁:purchasingEnabled=false,assertLicensePurchase
//   Allowed 恒抛,快照清≠可购许可,钱保留域另账。
// - 默认关 fail-closed:enabled 默认 false,关着判读/对差/断言
//   直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export interface DoorLicenseSnapshotRecord {
  doorId: string;
  licenseChecked: boolean;
  commercialUse: boolean | null;
  attributionRequired: boolean | null;
  paidLicenseRequired: boolean | null;
  evidenceRef: string;
}

export interface LicenseSnapshot {
  snapshotId: string;
  capturedAt: string;
  evidenceRef: string;
  records: readonly DoorLicenseSnapshotRecord[];
  /** 定格时算出的指纹;核验时重算对不上即改过。 */
  fingerprint: string;
}

export interface LicenseSnapshotOptions {
  expectedDoors?: number;
  /** 新鲜度上限分钟,默认 1440(口径起点非定版),可注入。 */
  maxAgeMinutes?: number;
  /** 判读时刻,注入可复现不偷读系统时钟;缺省不判新鲜度。 */
  now?: string;
}

export interface LicenseSnapshotVerdict {
  passed: boolean;
  snapshotId: string;
  doors: number;
  expectedDoors: number;
  doorDelta: number;
  uncheckedDoors: string[];
  commercialUnknownDoors: string[];
  attributionUnknownDoors: string[];
  paidUnknownDoors: string[];
  missingEvidenceDoors: string[];
  inconsistentDoors: string[];
  fingerprintMismatch: boolean;
  stale: boolean;
  ageMinutes: number | null;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseSnapshotFieldChange {
  doorId: string;
  field: 'licenseChecked' | 'commercialUse' | 'attributionRequired' | 'paidLicenseRequired';
  from: boolean | null;
  to: boolean | null;
  kind: 'tightening' | 'loosening' | 'supplemented' | 'conclusion-lost';
}

export interface LicenseSnapshotDiff {
  passed: boolean;
  identical: boolean;
  addedDoors: string[];
  removedDoors: string[];
  fieldChanges: LicenseSnapshotFieldChange[];
  tighteningChanges: LicenseSnapshotFieldChange[];
  looseningChanges: LicenseSnapshotFieldChange[];
  unapprovedLoosening: LicenseSnapshotFieldChange[];
  conclusionLostChanges: LicenseSnapshotFieldChange[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseSnapshotGate {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建片时实盘锚点(208 门全接;许可快照实数由调用方实查注入,不预填)。 */
export const LICENSE_SNAPSHOT_ANCHOR = {
  at: '2026-12-25T17:14:00+08:00',
  overviewDoors: 208,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseSnapshotGate(enabled = false): LicenseSnapshotGate {
  return { enabled, delivered: false, accepted: false, price: null, chainClosed: false };
}

function assertEnabled(gate: LicenseSnapshotGate): void {
  if (!gate.enabled) throw new Error('doors-license-snapshot-disabled');
}

function parseTime(value: string, label: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`doors-license-snapshot-bad-time:${label}:${value}`);
  return t;
}

function validateTriState(value: boolean | null, doorId: string, label: string): void {
  if (value !== true && value !== false && value !== null) {
    throw new Error(`doors-license-snapshot-bad-${label}:${doorId}:${String(value)}`);
  }
}

function validateRecords(records: readonly DoorLicenseSnapshotRecord[]): void {
  const seen = new Set<string>();
  for (const r of records) {
    if (!r.doorId) throw new Error('doors-license-snapshot-empty-door');
    if (seen.has(r.doorId)) throw new Error(`doors-license-snapshot-duplicate-door:${r.doorId}`);
    seen.add(r.doorId);
    if (typeof r.licenseChecked !== 'boolean') {
      throw new Error(`doors-license-snapshot-bad-licenseChecked:${r.doorId}`);
    }
    validateTriState(r.commercialUse, r.doorId, 'commercialUse');
    validateTriState(r.attributionRequired, r.doorId, 'attributionRequired');
    validateTriState(r.paidLicenseRequired, r.doorId, 'paidLicenseRequired');
  }
}

/** FNV-1a 轻哈希,明标不冒充密码学签名;门序无关。 */
export function fingerprintLicenseSnapshot(
  snapshotId: string,
  capturedAt: string,
  records: readonly DoorLicenseSnapshotRecord[],
): string {
  const sorted = [...records].sort((a, b) => (a.doorId < b.doorId ? -1 : 1));
  const body = [
    snapshotId,
    capturedAt,
    ...sorted.map(
      (r) =>
        `${r.doorId}|${r.licenseChecked}|${r.commercialUse}|${r.attributionRequired}|${r.paidLicenseRequired}|${r.evidenceRef}`,
    ),
  ].join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < body.length; i++) {
    hash ^= body.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** 定格一张快照:证据三齐才定格,指纹当场算。默认关抛。 */
export function captureLicenseSnapshot(
  gate: LicenseSnapshotGate,
  snapshotId: string,
  capturedAt: string,
  evidenceRef: string,
  records: readonly DoorLicenseSnapshotRecord[],
): LicenseSnapshot {
  assertEnabled(gate);
  if (!snapshotId) throw new Error('doors-license-snapshot-missing-id');
  if (!evidenceRef) throw new Error('doors-license-snapshot-missing-evidence');
  parseTime(capturedAt, 'capturedAt');
  validateRecords(records);
  return {
    snapshotId,
    capturedAt,
    evidenceRef,
    records: [...records],
    fingerprint: fingerprintLicenseSnapshot(snapshotId, capturedAt, records),
  };
}

/**
 * 快照判读:四账未知/未核/缺证据/矛盾/指纹对不上/过期/门数差
 * 恒不通过逐项点名;空快照恒不通过。默认关抛。
 */
export function evaluateLicenseSnapshot(
  gate: LicenseSnapshotGate,
  snapshot: LicenseSnapshot,
  options: LicenseSnapshotOptions = {},
): LicenseSnapshotVerdict {
  assertEnabled(gate);
  const expectedDoors = options.expectedDoors ?? LICENSE_SNAPSHOT_ANCHOR.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-snapshot-bad-expected:doors:${expectedDoors}`);
  }
  const maxAgeMinutes = options.maxAgeMinutes ?? 1440;
  if (!Number.isFinite(maxAgeMinutes) || maxAgeMinutes <= 0) {
    throw new Error(`doors-license-snapshot-bad-max-age:${maxAgeMinutes}`);
  }
  if (!snapshot.snapshotId) throw new Error('doors-license-snapshot-missing-id');
  if (!snapshot.evidenceRef) throw new Error('doors-license-snapshot-missing-evidence');
  const captured = parseTime(snapshot.capturedAt, 'capturedAt');
  validateRecords(snapshot.records);

  let ageMinutes: number | null = null;
  let stale = false;
  if (options.now !== undefined) {
    const now = parseTime(options.now, 'now');
    if (captured > now) throw new Error('doors-license-snapshot-future-capture');
    ageMinutes = Math.floor((now - captured) / 60000);
    stale = ageMinutes > maxAgeMinutes;
  }

  const uncheckedDoors: string[] = [];
  const commercialUnknownDoors: string[] = [];
  const attributionUnknownDoors: string[] = [];
  const paidUnknownDoors: string[] = [];
  const missingEvidenceDoors: string[] = [];
  const inconsistentDoors: string[] = [];
  for (const r of snapshot.records) {
    if (!r.licenseChecked) {
      uncheckedDoors.push(r.doorId);
      if (r.commercialUse !== null || r.attributionRequired !== null || r.paidLicenseRequired !== null) {
        inconsistentDoors.push(r.doorId);
      }
      continue;
    }
    if (!r.evidenceRef) missingEvidenceDoors.push(r.doorId);
    if (r.commercialUse === null) commercialUnknownDoors.push(r.doorId);
    if (r.attributionRequired === null) attributionUnknownDoors.push(r.doorId);
    if (r.paidLicenseRequired === null) paidUnknownDoors.push(r.doorId);
  }

  const fingerprintMismatch =
    fingerprintLicenseSnapshot(snapshot.snapshotId, snapshot.capturedAt, snapshot.records) !==
    snapshot.fingerprint;
  const doors = snapshot.records.length;
  const passed =
    doors > 0 &&
    doors === expectedDoors &&
    uncheckedDoors.length === 0 &&
    commercialUnknownDoors.length === 0 &&
    attributionUnknownDoors.length === 0 &&
    paidUnknownDoors.length === 0 &&
    missingEvidenceDoors.length === 0 &&
    inconsistentDoors.length === 0 &&
    !fingerprintMismatch &&
    !stale;

  return {
    passed,
    snapshotId: snapshot.snapshotId,
    doors,
    expectedDoors,
    doorDelta: doors - expectedDoors,
    uncheckedDoors,
    commercialUnknownDoors,
    attributionUnknownDoors,
    paidUnknownDoors,
    missingEvidenceDoors,
    inconsistentDoors,
    fingerprintMismatch,
    stale,
    ageMinutes,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

const FIELDS = [
  'licenseChecked',
  'commercialUse',
  'attributionRequired',
  'paidLicenseRequired',
] as const;

/** 收紧方向:true→false 为收紧的字段(商用/已核),false→true 为收紧的字段(署名/付费)。 */
function classify(
  field: (typeof FIELDS)[number],
  from: boolean | null,
  to: boolean | null,
): LicenseSnapshotFieldChange['kind'] {
  if (from === null && to !== null) return 'supplemented';
  if (from !== null && to === null) return 'conclusion-lost';
  const tightening =
    field === 'commercialUse' || field === 'licenseChecked'
      ? from === true && to === false
      : from === false && to === true;
  return tightening ? 'tightening' : 'loosening';
}

/**
 * 两照对差:增删门逐门点名,字段变化逐项分类;放宽须 approvalRef
 * 裁定证据,无裁定放宽/结论丢失恒不通过;后照须晚于前照。默认关抛。
 */
export function diffLicenseSnapshots(
  gate: LicenseSnapshotGate,
  before: LicenseSnapshot,
  after: LicenseSnapshot,
  approvalRef?: string,
): LicenseSnapshotDiff {
  assertEnabled(gate);
  const beforeAt = parseTime(before.capturedAt, 'before.capturedAt');
  const afterAt = parseTime(after.capturedAt, 'after.capturedAt');
  if (afterAt <= beforeAt) throw new Error('doors-license-snapshot-diff-not-forward');
  validateRecords(before.records);
  validateRecords(after.records);

  const beforeMap = new Map(before.records.map((r) => [r.doorId, r]));
  const afterMap = new Map(after.records.map((r) => [r.doorId, r]));
  const addedDoors = [...afterMap.keys()].filter((id) => !beforeMap.has(id)).sort();
  const removedDoors = [...beforeMap.keys()].filter((id) => !afterMap.has(id)).sort();

  const fieldChanges: LicenseSnapshotFieldChange[] = [];
  for (const [doorId, b] of beforeMap) {
    const a = afterMap.get(doorId);
    if (!a) continue;
    for (const field of FIELDS) {
      const from = b[field] as boolean | null;
      const to = a[field] as boolean | null;
      if (from !== to) {
        fieldChanges.push({ doorId, field, from, to, kind: classify(field, from, to) });
      }
    }
  }
  fieldChanges.sort((x, y) =>
    x.doorId === y.doorId ? (x.field < y.field ? -1 : 1) : x.doorId < y.doorId ? -1 : 1,
  );

  const tighteningChanges = fieldChanges.filter((c) => c.kind === 'tightening');
  const looseningChanges = fieldChanges.filter((c) => c.kind === 'loosening');
  const conclusionLostChanges = fieldChanges.filter((c) => c.kind === 'conclusion-lost');
  const unapprovedLoosening = approvalRef ? [] : looseningChanges;
  const identical = addedDoors.length === 0 && removedDoors.length === 0 && fieldChanges.length === 0;
  const passed = unapprovedLoosening.length === 0 && conclusionLostChanges.length === 0;

  return {
    passed,
    identical,
    addedDoors,
    removedDoors,
    fieldChanges,
    tighteningChanges,
    looseningChanges,
    unapprovedLoosening,
    conclusionLostChanges,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertLicenseSnapshotClean(
  gate: LicenseSnapshotGate,
  snapshot: LicenseSnapshot,
  options: LicenseSnapshotOptions = {},
): LicenseSnapshotVerdict {
  const verdict = evaluateLicenseSnapshot(gate, snapshot, options);
  if (!verdict.passed) {
    throw new Error(
      `doors-license-snapshot-not-clean:${verdict.snapshotId}:delta=${verdict.doorDelta}` +
        `:unchecked=${verdict.uncheckedDoors.length}` +
        `:unknown=${verdict.commercialUnknownDoors.length + verdict.attributionUnknownDoors.length + verdict.paidUnknownDoors.length}` +
        `:missingEvidence=${verdict.missingEvidenceDoors.length}` +
        `:inconsistent=${verdict.inconsistentDoors.length}` +
        `:fingerprintMismatch=${verdict.fingerprintMismatch}:stale=${verdict.stale}`,
    );
  }
  return verdict;
}

/** 购许可恒禁:快照清≠可购许可,钱保留域另账裁定。 */
export function assertLicensePurchaseAllowed(gate: LicenseSnapshotGate): never {
  assertEnabled(gate);
  throw new Error('doors-license-snapshot-purchase-forbidden');
}
