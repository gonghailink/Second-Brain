// 意义引擎许可审计口径 · 新功能片(liudi-new-s4w94-1225 · 2026-12-25)
//
// 背景:总览 208 门逐门有许可判定(checked / checked-restricted /
// 未核等),但「许可已核」一句话掩盖三本账:能不能商用、要不要
// 署名、到底核没核。商用未知冒充可商用、署名未知冒充无须署名、
// 未核门混在已核数里,都是假账。本片建许可审计口径:商用/署名/
// 未核三账分列逐门点名,只判读点名,不改总览、不真抓许可文本、
// 不碰 D1、不推仓。审计齐≠可售卖≠已送达 gw/阿拉丁≠闭环≠验收,
// 涉商用/付费许可仍停报掌舵人,不因本片放行。
//
// 口径:
// - 未核点名:licenseChecked=false 的门逐件列入 uncheckedDoors,
//   未核在场恒不通过;未核却自报商用/署名结论(commercialUse 或
//   attributionRequired 非 null)另列 inconsistentDoors,不采信。
// - 商用分账:commercialUse=true 列 commercialAllowedDoors、
//   =false 列 commercialBlockedDoors(已知受限,如实点名不算审计
//   失败)、=null 列 commercialUnknownDoors(未知恒不通过,不垫
//   可商用)。checked-restricted 不冒充可商用。
// - 署名分账:attributionRequired=true 列 attributionRequiredDoors、
//   =false 列 attributionNotRequiredDoors、=null 列
//   attributionUnknownDoors(未知恒不通过,保守按须署名对待,
//   不冒充无须署名)。
// - 证据必填:已核门 evidenceRef 为空逐件列入 missingEvidenceDoors
//   恒不通过;无证据的「已核」不算核过。
// - 计数对账:门数须等于期望门数(锚点 208,调用方可注入),
//   差额如实报 doorDelta 不凑平;重复门登记直接抛不双计。
// - 空不通过:输入门集为空恒不通过(空≠许可全清)。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export interface DoorLicenseRecord {
  doorId: string;
  /** 许可是否已核查;未核逐门点名,不分门形。 */
  licenseChecked: boolean;
  /** 商用权限:true 可商用 / false 禁止商用 / null 未知(不垫数)。 */
  commercialUse: boolean | null;
  /** 署名要求:true 须署名 / false 无须署名 / null 未知(保守须署名)。 */
  attributionRequired: boolean | null;
  /** 许可证据指针(许可文本/官方条款);已核门必填。 */
  evidenceRef: string;
}

export interface LicenseAuditOptions {
  /** 期望门数,默认锚点 208。 */
  expectedDoors?: number;
}

export interface LicenseAuditVerdict {
  /** 门数对平且未核/商用未知/署名未知/缺证据/自相矛盾全零才 true。 */
  passed: boolean;
  doors: number;
  expectedDoors: number;
  /** doors - expectedDoors,如实报不凑平。 */
  doorDelta: number;
  uncheckedDoors: string[];
  commercialAllowedDoors: string[];
  commercialBlockedDoors: string[];
  commercialUnknownDoors: string[];
  attributionRequiredDoors: string[];
  attributionNotRequiredDoors: string[];
  attributionUnknownDoors: string[];
  missingEvidenceDoors: string[];
  inconsistentDoors: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseAudit {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建片时实盘锚点(208 门全接;许可三账实数由调用方实查注入,不预填)。 */
export const LICENSE_AUDIT_SNAPSHOT = {
  at: '2026-12-25T17:06:00+08:00',
  overviewDoors: 208,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseAudit(enabled = false): LicenseAudit {
  return { enabled, delivered: false, accepted: false, price: null, chainClosed: false };
}

function assertEnabled(audit: LicenseAudit): void {
  if (!audit.enabled) {
    throw new Error('doors-license-audit-disabled');
  }
}

function validateTriState(value: boolean | null, doorId: string, label: string): void {
  if (value !== true && value !== false && value !== null) {
    throw new Error(`doors-license-audit-bad-${label}:${doorId}:${String(value)}`);
  }
}

/**
 * 许可审计:商用/署名/未核三账分列逐门点名。
 * 已知受限(商用禁止/须署名)如实点名不算审计失败;未知/未核/
 * 缺证据/自相矛盾恒不通过。期望门数默认锚点 208 可注入。
 * 输入为空恒不通过;重复门/坏形直接抛,不双计不垫数。
 */
export function auditLicenses(
  audit: LicenseAudit,
  doors: readonly DoorLicenseRecord[],
  options: LicenseAuditOptions = {},
): LicenseAuditVerdict {
  assertEnabled(audit);
  const expectedDoors = options.expectedDoors ?? LICENSE_AUDIT_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-audit-bad-expected:doors:${expectedDoors}`);
  }

  const seen = new Set<string>();
  const uncheckedDoors: string[] = [];
  const commercialAllowedDoors: string[] = [];
  const commercialBlockedDoors: string[] = [];
  const commercialUnknownDoors: string[] = [];
  const attributionRequiredDoors: string[] = [];
  const attributionNotRequiredDoors: string[] = [];
  const attributionUnknownDoors: string[] = [];
  const missingEvidenceDoors: string[] = [];
  const inconsistentDoors: string[] = [];

  for (const door of doors) {
    if (!door.doorId.trim()) throw new Error('doors-license-audit-empty-door');
    if (seen.has(door.doorId)) {
      throw new Error(`doors-license-audit-duplicate-door:${door.doorId}`);
    }
    seen.add(door.doorId);
    if (typeof door.licenseChecked !== 'boolean') {
      throw new Error(
        `doors-license-audit-bad-license-checked:${door.doorId}:${String(door.licenseChecked)}`,
      );
    }
    validateTriState(door.commercialUse, door.doorId, 'commercial-use');
    validateTriState(door.attributionRequired, door.doorId, 'attribution-required');

    if (!door.licenseChecked) {
      uncheckedDoors.push(door.doorId);
      // 未核却自报结论:不采信,另列矛盾账;商用/署名账不收未核门。
      if (door.commercialUse !== null || door.attributionRequired !== null) {
        inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    if (!door.evidenceRef.trim()) missingEvidenceDoors.push(door.doorId);
    if (door.commercialUse === true) commercialAllowedDoors.push(door.doorId);
    else if (door.commercialUse === false) commercialBlockedDoors.push(door.doorId);
    else commercialUnknownDoors.push(door.doorId);
    if (door.attributionRequired === true) attributionRequiredDoors.push(door.doorId);
    else if (door.attributionRequired === false) {
      attributionNotRequiredDoors.push(door.doorId);
    } else attributionUnknownDoors.push(door.doorId);
  }

  for (const list of [
    uncheckedDoors,
    commercialAllowedDoors,
    commercialBlockedDoors,
    commercialUnknownDoors,
    attributionRequiredDoors,
    attributionNotRequiredDoors,
    attributionUnknownDoors,
    missingEvidenceDoors,
    inconsistentDoors,
  ]) {
    list.sort();
  }

  const passed =
    doors.length > 0 &&
    doors.length === expectedDoors &&
    uncheckedDoors.length === 0 &&
    commercialUnknownDoors.length === 0 &&
    attributionUnknownDoors.length === 0 &&
    missingEvidenceDoors.length === 0 &&
    inconsistentDoors.length === 0;

  return {
    passed,
    doors: doors.length,
    expectedDoors,
    doorDelta: doors.length - expectedDoors,
    uncheckedDoors,
    commercialAllowedDoors,
    commercialBlockedDoors,
    commercialUnknownDoors,
    attributionRequiredDoors,
    attributionNotRequiredDoors,
    attributionUnknownDoors,
    missingEvidenceDoors,
    inconsistentDoors,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 审计断言:不过抛并点名首件问题(未核/未知/缺证据/矛盾/门数差)。 */
export function assertLicensesClean(
  audit: LicenseAudit,
  doors: readonly DoorLicenseRecord[],
  options: LicenseAuditOptions = {},
): LicenseAuditVerdict {
  const verdict = auditLicenses(audit, doors, options);
  if (!verdict.passed) {
    const first =
      verdict.uncheckedDoors[0] ??
      verdict.commercialUnknownDoors[0] ??
      verdict.attributionUnknownDoors[0] ??
      verdict.missingEvidenceDoors[0] ??
      verdict.inconsistentDoors[0] ??
      'count';
    throw new Error(
      `doors-license-audit-not-clean:${first}:doors=${verdict.doors}/${verdict.expectedDoors}` +
        `:unchecked=${verdict.uncheckedDoors.length}` +
        `:commercialUnknown=${verdict.commercialUnknownDoors.length}` +
        `:attributionUnknown=${verdict.attributionUnknownDoors.length}` +
        `:missingEvidence=${verdict.missingEvidenceDoors.length}` +
        `:inconsistent=${verdict.inconsistentDoors.length}`,
    );
  }
  return verdict;
}
