// 意义引擎付费许可停报台账口径 · 新功能片(liudi-new-s4w97-1225 · 2026-12-25)
//
// 背景:商用门(s4w95)把 paidLicenseRequired=true 逐门列停报,
// 但「列了停报」不等于「已停报」:没发停报、停报无回执、裁定
// 未下、裁定无证据,账都还没清;钱是保留域,购许可须掌舵人裁,
// 本片只建停报台账判读点名,不购许可、不定价、不碰 D1、不推仓。
// 台账清≠已购许可≠可售卖≠已送达≠闭环≠验收,price=null。
//
// 口径:
// - 付费分账:paidLicenseRequired=true 列 paidRequiredDoors、
//   =false 列 paidNotRequiredDoors、=null 列 paidUnknownDoors
//   (未知恒不通过,不垫免费,也不进停报账冒充已报)。
// - 未核/矛盾:licenseChecked=false 列 uncheckedDoors;未核却自报
//   付费结论/停报/裁定列 inconsistentDoors 不采信;已核缺许可
//   证据列 missingEvidenceDoors。
// - 停报必填:须付费门 reportRef 为空列 awaitingReportDoors
//   恒不通过——知道要付费却没停报,等于私自压账。
// - 裁定分账:已停报无裁定(ruling='none')列 awaitingRulingDoors
//   如实点名不算台账失败(等掌舵人裁,不是账不清);裁定
//   approved/rejected/deferred 逐门分列,裁定须 rulingRef 证据,
//   无证据列 missingRulingEvidenceDoors 恒不通过不采信。
//   无须付费门自报停报/裁定列 inconsistentDoors 防垫账。
// - 购许可恒禁:purchaseExecuted=true 列 purchaseForbiddenDoors
//   恒不通过;裁定 approved 也只是可请掌舵人拨款,本片
//   purchasingEnabled=false,assertPurchaseAllowed 恒抛。
// - 计数对账:门数须等于期望门数(锚点 208 可注入),差额如实
//   报 doorDelta 不凑平;重复门直接抛不双计;空集恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type PaidLicenseRuling = 'none' | 'approved' | 'rejected' | 'deferred';

export interface DoorPaidLicenseRecord {
  doorId: string;
  licenseChecked: boolean;
  /** 是否须付费许可:true 停报掌舵人 / false 无须付费 / null 未知。 */
  paidLicenseRequired: boolean | null;
  /** 许可证据指针;已核门必填。 */
  evidenceRef: string;
  /** 停报引用(信件/事件号);须付费门必填,空=未停报。 */
  reportRef: string;
  /** 掌舵人裁定;无裁定填 'none'。 */
  ruling: PaidLicenseRuling;
  /** 裁定证据指针;有裁定必填。 */
  rulingRef: string;
  /** 是否已购许可;恒须 false,购许可保留域本片永不执行。 */
  purchaseExecuted: boolean;
}

export interface PaidLicenseLedgerOptions {
  expectedDoors?: number;
}

export interface PaidLicenseLedgerVerdict {
  /** 台账清:门数对平且未知/未核/缺证据/矛盾/未停报/裁定无证据/私购全零。 */
  passed: boolean;
  doors: number;
  expectedDoors: number;
  doorDelta: number;
  paidRequiredDoors: string[];
  paidNotRequiredDoors: string[];
  paidUnknownDoors: string[];
  uncheckedDoors: string[];
  inconsistentDoors: string[];
  missingEvidenceDoors: string[];
  awaitingReportDoors: string[];
  awaitingRulingDoors: string[];
  rulingApprovedDoors: string[];
  rulingRejectedDoors: string[];
  rulingDeferredDoors: string[];
  missingRulingEvidenceDoors: string[];
  purchaseForbiddenDoors: string[];
  /** 购许可恒关:钱保留域 price=null,裁定 approved 也须另账拨款。 */
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface PaidLicenseLedger {
  enabled: boolean;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const PAID_LICENSE_LEDGER_SNAPSHOT = {
  at: '2026-12-25T17:09:00+08:00',
  overviewDoors: 208,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createPaidLicenseLedger(enabled = false): PaidLicenseLedger {
  return {
    enabled,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(ledger: PaidLicenseLedger): void {
  if (!ledger.enabled) throw new Error('doors-paid-license-ledger-disabled');
}

const RULINGS: readonly PaidLicenseRuling[] = ['none', 'approved', 'rejected', 'deferred'];

export function judgePaidLicenseLedger(
  ledger: PaidLicenseLedger,
  doors: readonly DoorPaidLicenseRecord[],
  options: PaidLicenseLedgerOptions = {},
): PaidLicenseLedgerVerdict {
  assertEnabled(ledger);
  const expectedDoors = options.expectedDoors ?? PAID_LICENSE_LEDGER_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-paid-license-ledger-bad-expected:doors:${expectedDoors}`);
  }
  const seen = new Set<string>();
  const lists = {
    paidRequiredDoors: [] as string[],
    paidNotRequiredDoors: [] as string[],
    paidUnknownDoors: [] as string[],
    uncheckedDoors: [] as string[],
    inconsistentDoors: [] as string[],
    missingEvidenceDoors: [] as string[],
    awaitingReportDoors: [] as string[],
    awaitingRulingDoors: [] as string[],
    rulingApprovedDoors: [] as string[],
    rulingRejectedDoors: [] as string[],
    rulingDeferredDoors: [] as string[],
    missingRulingEvidenceDoors: [] as string[],
    purchaseForbiddenDoors: [] as string[],
  };

  for (const door of doors) {
    if (!door.doorId.trim()) throw new Error('doors-paid-license-ledger-empty-door');
    if (seen.has(door.doorId)) {
      throw new Error(`doors-paid-license-ledger-duplicate-door:${door.doorId}`);
    }
    seen.add(door.doorId);
    if (typeof door.licenseChecked !== 'boolean') {
      throw new Error(
        `doors-paid-license-ledger-bad-license-checked:${door.doorId}:${String(door.licenseChecked)}`,
      );
    }
    if (
      door.paidLicenseRequired !== true &&
      door.paidLicenseRequired !== false &&
      door.paidLicenseRequired !== null
    ) {
      throw new Error(
        `doors-paid-license-ledger-bad-paid-license-required:${door.doorId}:${String(door.paidLicenseRequired)}`,
      );
    }
    if (!RULINGS.includes(door.ruling)) {
      throw new Error(
        `doors-paid-license-ledger-bad-ruling:${door.doorId}:${String(door.ruling)}`,
      );
    }
    if (typeof door.purchaseExecuted !== 'boolean') {
      throw new Error(
        `doors-paid-license-ledger-bad-purchase-executed:${door.doorId}:${String(door.purchaseExecuted)}`,
      );
    }
    // 私购恒禁:不论核没核、裁没裁,已购就是越保留域。
    if (door.purchaseExecuted) lists.purchaseForbiddenDoors.push(door.doorId);

    if (!door.licenseChecked) {
      lists.uncheckedDoors.push(door.doorId);
      if (
        door.paidLicenseRequired !== null ||
        door.reportRef.trim() ||
        door.ruling !== 'none' ||
        door.rulingRef.trim()
      ) {
        lists.inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    if (!door.evidenceRef.trim()) lists.missingEvidenceDoors.push(door.doorId);

    if (door.paidLicenseRequired === null) {
      lists.paidUnknownDoors.push(door.doorId);
      // 未知不垫免费:自报停报/裁定不采信,不进停报账。
      if (door.reportRef.trim() || door.ruling !== 'none') {
        lists.inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    if (door.paidLicenseRequired === false) {
      lists.paidNotRequiredDoors.push(door.doorId);
      // 无须付费自报停报/裁定是垫账。
      if (door.reportRef.trim() || door.ruling !== 'none' || door.rulingRef.trim()) {
        lists.inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    // 须付费:停报必填,裁定须证据。
    lists.paidRequiredDoors.push(door.doorId);
    if (!door.reportRef.trim()) {
      lists.awaitingReportDoors.push(door.doorId);
      // 没停报却有裁定:裁定从哪来,矛盾不采信。
      if (door.ruling !== 'none') lists.inconsistentDoors.push(door.doorId);
      continue;
    }
    if (door.ruling === 'none') {
      lists.awaitingRulingDoors.push(door.doorId);
      if (door.rulingRef.trim()) lists.inconsistentDoors.push(door.doorId);
      continue;
    }
    if (!door.rulingRef.trim()) {
      lists.missingRulingEvidenceDoors.push(door.doorId);
      lists.awaitingRulingDoors.push(door.doorId);
      continue;
    }
    if (door.ruling === 'approved') lists.rulingApprovedDoors.push(door.doorId);
    if (door.ruling === 'rejected') lists.rulingRejectedDoors.push(door.doorId);
    if (door.ruling === 'deferred') lists.rulingDeferredDoors.push(door.doorId);
  }
  for (const list of Object.values(lists)) list.sort();

  const passed =
    doors.length > 0 &&
    doors.length === expectedDoors &&
    lists.paidUnknownDoors.length === 0 &&
    lists.uncheckedDoors.length === 0 &&
    lists.inconsistentDoors.length === 0 &&
    lists.missingEvidenceDoors.length === 0 &&
    lists.awaitingReportDoors.length === 0 &&
    lists.missingRulingEvidenceDoors.length === 0 &&
    lists.purchaseForbiddenDoors.length === 0;

  return {
    passed,
    doors: doors.length,
    expectedDoors,
    doorDelta: doors.length - expectedDoors,
    ...lists,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 台账断言:不过抛并点名首件问题与待停报/待裁数。 */
export function assertPaidLicenseLedgerClean(
  ledger: PaidLicenseLedger,
  doors: readonly DoorPaidLicenseRecord[],
  options: PaidLicenseLedgerOptions = {},
): PaidLicenseLedgerVerdict {
  const verdict = judgePaidLicenseLedger(ledger, doors, options);
  if (!verdict.passed) {
    const first =
      verdict.uncheckedDoors[0] ??
      verdict.paidUnknownDoors[0] ??
      verdict.awaitingReportDoors[0] ??
      verdict.missingRulingEvidenceDoors[0] ??
      verdict.purchaseForbiddenDoors[0] ??
      verdict.missingEvidenceDoors[0] ??
      verdict.inconsistentDoors[0] ??
      'count';
    throw new Error(
      `doors-paid-license-ledger-not-clean:${first}:doors=${verdict.doors}/${verdict.expectedDoors}` +
        `:paidRequired=${verdict.paidRequiredDoors.length}` +
        `:awaitingReport=${verdict.awaitingReportDoors.length}` +
        `:awaitingRuling=${verdict.awaitingRulingDoors.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenDoors.length}`,
    );
  }
  return verdict;
}

/**
 * 购许可断言恒抛:台账清/裁定 approved≠可购。钱保留域 price=null,
 * 拨款购许可须掌舵人另账,本片永不执行。
 */
export function assertPurchaseAllowed(ledger: PaidLicenseLedger, doorId: string): never {
  assertEnabled(ledger);
  throw new Error(`doors-paid-license-ledger-purchasing-disabled:price=null:${doorId}`);
}
