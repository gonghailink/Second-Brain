// 意义引擎许可到期提醒口径 · 新功能片(liudi-new-s4w99-1225 · 2026-12-25)
//
// 背景:许可续期(s4w98)判哪扇门进续期窗/已过期、计划停报齐没齐;
// 但进窗没人收到提醒,计划就不会自己长出来。本片只建提醒判读点名:
// 哪扇门该提醒了(分级)、提醒发没发、发给谁、证据在不在、隔多久
// 该重复提醒、谁被抑制了。不真发提醒、不购许可、不续费、不定价、
// 不碰 D1、不推仓。提醒账清≠已真提醒≠已续期≠可售卖≠已送达
// ≠闭环≠验收,price=null。
//
// 口径:
// - 分级提醒:fixed 门按距到期天数分 active(>warnDays 不提醒)/
//   warn(<=warnDays)/critical(<=criticalDays)/urgent(<=urgentDays)/
//   expired(恰到到期时刻即过期);三档天数可配(默认 90/30/7 只是
//   口径起点不冒充定版数值),须 warn>=critical>=urgent>=0 坏数值抛。
//   perpetual 列 perpetualDoors 不提醒;term=unknown 列
//   unknownTermDoors 恒不通过,不垫永久不提醒。
// - 该提醒须发: warn/critical/urgent/expired 门须 alertRecipientRef
//   (发给谁,空列 missingRecipientDoors)且须 lastAlertAt+
//   alertEvidenceRef 双齐才列 alertedDoors;没发/只报时刻没证据/
//   只报证据没时刻列 alertDueDoors 恒不通过,不垫已提醒。
// - 重复提醒:已发但距上次提醒超过 repeatDays(可配默认 7)列
//   staleAlertDoors 并重新进 alertDueDoors——提醒一次管不了一辈子;
//   lastAlertAt 在未来列 inconsistentDoors 不采信,照样该提醒。
// - 抑制有据:suppressedUntil 在未来且 suppressionRef 非空列
//   suppressedDoors 暂不催;无据抑制列 inconsistentDoors 照催;
//   expired 门抑制无效(过期不能靠抑制装没事)列 inconsistentDoors
//   照催;抑制已过期不算抑制,照常判该不该提醒。
// - 未核/矛盾:licenseChecked=false 列 uncheckedDoors,未核却自报
//   期限/到期日/提醒/抑制列 inconsistentDoors 不采信;已核缺许可
//   证据列 missingEvidenceDoors;fixed 缺 expiresAt 列
//   missingExpiryDoors;perpetual/active 自报提醒字段列
//   inconsistentDoors(没到提醒时候先报已提醒是垫账);坏日期抛。
// - 过期不洗白:expired 门哪怕提醒发齐 passed 恒 false,提醒只是
//   敲钟,敲了钟不等于许可回来。
// - 购许可恒禁:purchaseExecuted=true 列 purchaseForbiddenDoors
//   恒不通过;本片 purchaseEnabled=false,assertPurchaseAllowed
//   恒抛,钱保留域 price=null。真发提醒同样不在本片:
//   alertSendingEnabled=false,assertAlertSendAllowed 恒抛。
// - 计数对账:门数须等于期望门数(锚点 208 可注入),差额如实报
//   doorDelta 不凑平;重复门直接抛不双计;空集恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseAlertTerm = 'perpetual' | 'fixed' | 'unknown';
export type LicenseAlertLevel = 'active' | 'warn' | 'critical' | 'urgent' | 'expired';

export interface DoorLicenseExpiryAlertRecord {
  doorId: string;
  licenseChecked: boolean;
  /** 许可期限:perpetual 永久 / fixed 有到期日 / unknown 未知。 */
  term: LicenseAlertTerm;
  /** 到期时刻 ISO;fixed 必填,perpetual 恒空。 */
  expiresAt: string;
  /** 许可证据指针;已核门必填。 */
  evidenceRef: string;
  /** 提醒收件人引用;该提醒门必填,空=没发给任何人。 */
  alertRecipientRef: string;
  /** 上次提醒时刻 ISO;空=从未提醒。 */
  lastAlertAt: string;
  /** 提醒证据指针;与 lastAlertAt 双齐才算发过。 */
  alertEvidenceRef: string;
  /** 抑制到期时刻 ISO;空=未抑制。 */
  suppressedUntil: string;
  /** 抑制依据引用;抑制中必填,无据抑制不采信。 */
  suppressionRef: string;
  /** 是否已执行购许可;恒须 false,钱保留域本片永不执行。 */
  purchaseExecuted: boolean;
}

export interface LicenseExpiryAlertOptions {
  /** 判读时刻 ISO,必填注入可复现。 */
  now: string;
  /** warn 档天数,可配;默认 90 只是口径起点。 */
  warnDays?: number;
  /** critical 档天数,可配;默认 30。 */
  criticalDays?: number;
  /** urgent 档天数,可配;默认 7。 */
  urgentDays?: number;
  /** 重复提醒间隔天数,可配;默认 7。 */
  repeatDays?: number;
  expectedDoors?: number;
}

export interface LicenseAlertDetail {
  doorId: string;
  level: LicenseAlertLevel;
  expiresAt: string;
  /** 距到期天数(向上取整);已过期为负数如实报不垫 0。 */
  daysRemaining: number;
}

export interface LicenseExpiryAlertVerdict {
  /** 提醒账清:门数对平且未知/未核/缺证据/矛盾/缺到期日/该提醒没发/缺收件人/私购/过期全零。 */
  passed: boolean;
  doors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  warnDays: number;
  criticalDays: number;
  urgentDays: number;
  repeatDays: number;
  perpetualDoors: string[];
  activeDoors: string[];
  warnDoors: string[];
  criticalDoors: string[];
  urgentDoors: string[];
  expiredDoors: string[];
  unknownTermDoors: string[];
  uncheckedDoors: string[];
  inconsistentDoors: string[];
  missingEvidenceDoors: string[];
  missingExpiryDoors: string[];
  /** 该提醒且提醒新鲜双齐的门。 */
  alertedDoors: string[];
  /** 该提醒但没发/证据不齐/提醒已陈旧的门。 */
  alertDueDoors: string[];
  staleAlertDoors: string[];
  missingRecipientDoors: string[];
  suppressedDoors: string[];
  purchaseForbiddenDoors: string[];
  /** fixed 门分级明细按到期时刻升序,最近到期排最前。 */
  alertDetails: LicenseAlertDetail[];
  /** 真发提醒恒关:本片只判读点名,不代发。 */
  alertSendingEnabled: false;
  /** 购许可恒关:钱保留域 price=null。 */
  purchaseEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseExpiryAlert {
  enabled: boolean;
  alertSendingEnabled: false;
  purchaseEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_EXPIRY_ALERT_SNAPSHOT = {
  at: '2026-12-25T17:11:36+08:00',
  overviewDoors: 208,
  defaultWarnDays: 90,
  defaultCriticalDays: 30,
  defaultUrgentDays: 7,
  defaultRepeatDays: 7,
  alertSendingEnabled: false,
  purchaseEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseExpiryAlert(enabled = false): LicenseExpiryAlert {
  return {
    enabled,
    alertSendingEnabled: false,
    purchaseEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(alert: LicenseExpiryAlert): void {
  if (!alert.enabled) throw new Error('doors-license-expiry-alert-disabled');
}

const TERMS: readonly LicenseAlertTerm[] = ['perpetual', 'fixed', 'unknown'];
const DAY_MS = 86_400_000;

function parseOptional(
  value: string,
  doorId: string,
  field: string,
): number | null {
  if (!value.trim()) return null;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) {
    throw new Error(`doors-license-expiry-alert-bad-${field}:${doorId}:${value}`);
  }
  return ms;
}

export function judgeLicenseExpiryAlert(
  alert: LicenseExpiryAlert,
  doors: readonly DoorLicenseExpiryAlertRecord[],
  options: LicenseExpiryAlertOptions,
): LicenseExpiryAlertVerdict {
  assertEnabled(alert);
  const nowMs = Date.parse(options.now);
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-expiry-alert-bad-now:${String(options.now)}`);
  }
  const warnDays = options.warnDays ?? LICENSE_EXPIRY_ALERT_SNAPSHOT.defaultWarnDays;
  const criticalDays =
    options.criticalDays ?? LICENSE_EXPIRY_ALERT_SNAPSHOT.defaultCriticalDays;
  const urgentDays = options.urgentDays ?? LICENSE_EXPIRY_ALERT_SNAPSHOT.defaultUrgentDays;
  const repeatDays = options.repeatDays ?? LICENSE_EXPIRY_ALERT_SNAPSHOT.defaultRepeatDays;
  for (const [name, value] of [
    ['warn-days', warnDays],
    ['critical-days', criticalDays],
    ['urgent-days', urgentDays],
    ['repeat-days', repeatDays],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-expiry-alert-bad-${name}:${value}`);
    }
  }
  if (!(warnDays >= criticalDays && criticalDays >= urgentDays)) {
    throw new Error(
      `doors-license-expiry-alert-bad-thresholds:warn=${warnDays}:critical=${criticalDays}:urgent=${urgentDays}`,
    );
  }
  const expectedDoors = options.expectedDoors ?? LICENSE_EXPIRY_ALERT_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-expiry-alert-bad-expected:doors:${expectedDoors}`);
  }
  const seen = new Set<string>();
  const lists = {
    perpetualDoors: [] as string[],
    activeDoors: [] as string[],
    warnDoors: [] as string[],
    criticalDoors: [] as string[],
    urgentDoors: [] as string[],
    expiredDoors: [] as string[],
    unknownTermDoors: [] as string[],
    uncheckedDoors: [] as string[],
    inconsistentDoors: [] as string[],
    missingEvidenceDoors: [] as string[],
    missingExpiryDoors: [] as string[],
    alertedDoors: [] as string[],
    alertDueDoors: [] as string[],
    staleAlertDoors: [] as string[],
    missingRecipientDoors: [] as string[],
    suppressedDoors: [] as string[],
    purchaseForbiddenDoors: [] as string[],
  };
  const alertDetails: LicenseAlertDetail[] = [];

  for (const door of doors) {
    if (!door.doorId.trim()) throw new Error('doors-license-expiry-alert-empty-door');
    if (seen.has(door.doorId)) {
      throw new Error(`doors-license-expiry-alert-duplicate-door:${door.doorId}`);
    }
    seen.add(door.doorId);
    if (typeof door.licenseChecked !== 'boolean') {
      throw new Error(
        `doors-license-expiry-alert-bad-license-checked:${door.doorId}:${String(door.licenseChecked)}`,
      );
    }
    if (!TERMS.includes(door.term)) {
      throw new Error(`doors-license-expiry-alert-bad-term:${door.doorId}:${String(door.term)}`);
    }
    if (typeof door.purchaseExecuted !== 'boolean') {
      throw new Error(
        `doors-license-expiry-alert-bad-purchase-executed:${door.doorId}:${String(door.purchaseExecuted)}`,
      );
    }
    // 私购恒禁:不论核没核、到没到期,已购就是越保留域。
    if (door.purchaseExecuted) lists.purchaseForbiddenDoors.push(door.doorId);
    const hasAlertFields = Boolean(
      door.alertRecipientRef.trim() ||
        door.lastAlertAt.trim() ||
        door.alertEvidenceRef.trim() ||
        door.suppressedUntil.trim() ||
        door.suppressionRef.trim(),
    );

    if (!door.licenseChecked) {
      lists.uncheckedDoors.push(door.doorId);
      if (door.term !== 'unknown' || door.expiresAt.trim() || hasAlertFields) {
        lists.inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    if (!door.evidenceRef.trim()) lists.missingEvidenceDoors.push(door.doorId);

    if (door.term === 'unknown') {
      lists.unknownTermDoors.push(door.doorId);
      // 未知不垫永久:自报到期日/提醒/抑制不采信。
      if (door.expiresAt.trim() || hasAlertFields) {
        lists.inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    if (door.term === 'perpetual') {
      lists.perpetualDoors.push(door.doorId);
      // 永久带到期日/提醒/抑制是垫账。
      if (door.expiresAt.trim() || hasAlertFields) {
        lists.inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    // fixed:到期日必填且须可解析。
    if (!door.expiresAt.trim()) {
      lists.missingExpiryDoors.push(door.doorId);
      continue;
    }
    const expiresMs = Date.parse(door.expiresAt);
    if (Number.isNaN(expiresMs)) {
      throw new Error(
        `doors-license-expiry-alert-bad-expires-at:${door.doorId}:${door.expiresAt}`,
      );
    }
    const level: LicenseAlertLevel =
      expiresMs <= nowMs
        ? 'expired'
        : expiresMs <= nowMs + urgentDays * DAY_MS
          ? 'urgent'
          : expiresMs <= nowMs + criticalDays * DAY_MS
            ? 'critical'
            : expiresMs <= nowMs + warnDays * DAY_MS
              ? 'warn'
              : 'active';
    alertDetails.push({
      doorId: door.doorId,
      level,
      expiresAt: door.expiresAt,
      daysRemaining: Math.ceil((expiresMs - nowMs) / DAY_MS),
    });
    lists[`${level}Doors` as const].push(door.doorId);

    if (level === 'active') {
      // 还远自报提醒/抑制是垫账,进档再报。
      if (hasAlertFields) lists.inconsistentDoors.push(door.doorId);
      continue;
    }
    // 该提醒档:warn/critical/urgent/expired。
    const lastAlertMs = parseOptional(door.lastAlertAt, door.doorId, 'last-alert-at');
    const suppressedMs = parseOptional(door.suppressedUntil, door.doorId, 'suppressed-until');
    const suppressing = suppressedMs !== null && suppressedMs > nowMs;
    if (suppressing && level !== 'expired') {
      if (door.suppressionRef.trim()) {
        lists.suppressedDoors.push(door.doorId);
        continue;
      }
      // 无据抑制不采信,照催。
      lists.inconsistentDoors.push(door.doorId);
    } else if (suppressing && level === 'expired') {
      // 过期抑制无效,照催。
      lists.inconsistentDoors.push(door.doorId);
    } else if (door.suppressionRef.trim() && suppressedMs === null) {
      lists.inconsistentDoors.push(door.doorId);
    }

    if (!door.alertRecipientRef.trim()) lists.missingRecipientDoors.push(door.doorId);
    const alertComplete = lastAlertMs !== null && Boolean(door.alertEvidenceRef.trim());
    if (!alertComplete) {
      lists.alertDueDoors.push(door.doorId);
      continue;
    }
    if (lastAlertMs > nowMs) {
      // 未来提醒不采信,照样该提醒。
      lists.inconsistentDoors.push(door.doorId);
      lists.alertDueDoors.push(door.doorId);
      continue;
    }
    if (nowMs - lastAlertMs > repeatDays * DAY_MS) {
      lists.staleAlertDoors.push(door.doorId);
      lists.alertDueDoors.push(door.doorId);
      continue;
    }
    if (door.alertRecipientRef.trim()) lists.alertedDoors.push(door.doorId);
    else lists.alertDueDoors.push(door.doorId);
  }
  for (const list of Object.values(lists)) list.sort();
  alertDetails.sort((a, b) =>
    a.expiresAt === b.expiresAt
      ? a.doorId.localeCompare(b.doorId)
      : a.expiresAt.localeCompare(b.expiresAt),
  );

  const passed =
    doors.length > 0 &&
    doors.length === expectedDoors &&
    lists.expiredDoors.length === 0 &&
    lists.unknownTermDoors.length === 0 &&
    lists.uncheckedDoors.length === 0 &&
    lists.inconsistentDoors.length === 0 &&
    lists.missingEvidenceDoors.length === 0 &&
    lists.missingExpiryDoors.length === 0 &&
    lists.alertDueDoors.length === 0 &&
    lists.missingRecipientDoors.length === 0 &&
    lists.purchaseForbiddenDoors.length === 0;

  return {
    passed,
    doors: doors.length,
    expectedDoors,
    doorDelta: doors.length - expectedDoors,
    now: options.now,
    warnDays,
    criticalDays,
    urgentDays,
    repeatDays,
    ...lists,
    alertDetails,
    alertSendingEnabled: false,
    purchaseEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 提醒断言:不过抛并点名首件问题与该提醒/过期/陈旧数。 */
export function assertLicenseExpiryAlertClean(
  alert: LicenseExpiryAlert,
  doors: readonly DoorLicenseExpiryAlertRecord[],
  options: LicenseExpiryAlertOptions,
): LicenseExpiryAlertVerdict {
  const verdict = judgeLicenseExpiryAlert(alert, doors, options);
  if (!verdict.passed) {
    const first =
      verdict.expiredDoors[0] ??
      verdict.alertDueDoors[0] ??
      verdict.uncheckedDoors[0] ??
      verdict.unknownTermDoors[0] ??
      verdict.missingRecipientDoors[0] ??
      verdict.purchaseForbiddenDoors[0] ??
      verdict.missingExpiryDoors[0] ??
      verdict.missingEvidenceDoors[0] ??
      verdict.inconsistentDoors[0] ??
      'count';
    throw new Error(
      `doors-license-expiry-alert-not-clean:${first}:doors=${verdict.doors}/${verdict.expectedDoors}` +
        `:alertDue=${verdict.alertDueDoors.length}` +
        `:expired=${verdict.expiredDoors.length}` +
        `:stale=${verdict.staleAlertDoors.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenDoors.length}`,
    );
  }
  return verdict;
}

/**
 * 真发提醒断言恒抛:本片只判读点名,不代发。提醒通道另账施工,
 * 账清≠已真提醒。
 */
export function assertAlertSendAllowed(alert: LicenseExpiryAlert, doorId: string): never {
  assertEnabled(alert);
  throw new Error(`doors-license-expiry-alert-send-disabled:${doorId}`);
}

/**
 * 购许可断言恒抛:提醒敲钟≠可购。钱保留域 price=null,
 * 购许可续费须掌舵人另账裁定,本片永不执行。
 */
export function assertAlertPurchaseAllowed(alert: LicenseExpiryAlert, doorId: string): never {
  assertEnabled(alert);
  throw new Error(`doors-license-expiry-alert-purchase-disabled:price=null:${doorId}`);
}
