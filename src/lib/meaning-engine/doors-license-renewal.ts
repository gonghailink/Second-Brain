// 意义引擎许可续期口径 · 新功能片(liudi-new-s4w98-1225 · 2026-12-25)
//
// 背景:许可审计(s4w94)管核没核、商用门(s4w95)管能不能卖、
// 付费停报台账(s4w97)管付费停没停报;但许可有期限的门,到期
// 没人盯就会在不知不觉中变成无许可使用。本片只建续期判读点名:
// 哪扇门永久、哪扇还远、哪扇进续期窗、哪扇已过期、续期计划与
// 付费停报齐没齐。不购许可、不续费、不定价、不碰 D1、不推仓。
// 续期账清≠已续期≠可售卖≠已送达≠闭环≠验收,price=null。
//
// 口径:
// - 期限分账:term='perpetual' 列 perpetualDoors(无到期日);
//   term='fixed' 按 expiresAt 与注入的 now 分 activeDoors(距到期
//   超过续期窗)/dueSoonDoors(已进续期窗未到期)/expiredDoors
//   (已到期,恰到到期时刻即过期);term='unknown' 列
//   unknownTermDoors 恒不通过,不垫永久。
// - 续期窗可配:leadDays 注入(默认 30 只是口径起点不冒充定版
//   数值),坏数值直接抛;now 必注入可复现,不偷读系统时钟垫判定。
// - 计划必填:dueSoon/expired 门 renewalPlanRef 为空列
//   awaitingRenewalPlanDoors 恒不通过——进窗没计划等于等过期;
//   active/perpetual 门自报续期计划列 inconsistentDoors 防垫账。
// - 付费停报:dueSoon/expired 门 paidLicenseRequired=true 须
//   reportRef 停报,空列 awaitingReportDoors 恒不通过(钱保留域,
//   续费须掌舵人裁);=null 列 paidUnknownDoors 恒不通过不垫免费;
//   =false 免费续期只须计划不须停报,自报停报列 inconsistentDoors。
// - 未核/矛盾:licenseChecked=false 列 uncheckedDoors,未核却自报
//   期限/到期日/计划/停报列 inconsistentDoors 不采信;已核缺许可
//   证据列 missingEvidenceDoors;fixed 缺 expiresAt 列
//   missingExpiryDoors 恒不通过;perpetual 带 expiresAt 列
//   inconsistentDoors;坏 expiresAt 直接抛不垫日期。
// - 续期恒禁:renewalExecuted=true 列 renewalForbiddenDoors 恒
//   不通过;计划齐/停报齐也只是可请掌舵人裁,本片
//   renewalEnabled=false,assertRenewalAllowed 恒抛。
// - 过期不洗白:expired 门哪怕计划停报全齐 passed 恒 false,
//   过期就是过期,账清不能把无许可使用洗成可用。
// - 计数对账:门数须等于期望门数(锚点 208 可注入),差额如实
//   报 doorDelta 不凑平;重复门直接抛不双计;空集恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseTerm = 'perpetual' | 'fixed' | 'unknown';

export interface DoorLicenseRenewalRecord {
  doorId: string;
  licenseChecked: boolean;
  /** 许可期限:perpetual 永久 / fixed 有到期日 / unknown 未知。 */
  term: LicenseTerm;
  /** 到期时刻 ISO;fixed 必填,perpetual 恒空。 */
  expiresAt: string;
  /** 许可证据指针;已核门必填。 */
  evidenceRef: string;
  /** 是否须付费续期:true 停报掌舵人 / false 免费 / null 未知。 */
  paidLicenseRequired: boolean | null;
  /** 续期计划引用;dueSoon/expired 门必填,空=无计划。 */
  renewalPlanRef: string;
  /** 停报引用;须付费且进窗/过期门必填,空=未停报。 */
  reportRef: string;
  /** 是否已执行续期;恒须 false,续费保留域本片永不执行。 */
  renewalExecuted: boolean;
}

export interface LicenseRenewalOptions {
  /** 判读时刻 ISO,必填注入可复现。 */
  now: string;
  /** 续期窗天数,可配;默认 30 只是口径起点。 */
  leadDays?: number;
  expectedDoors?: number;
}

export interface LicenseExpiryDetail {
  doorId: string;
  expiresAt: string;
  /** 距到期天数(向上取整);已过期为负数如实报不垫 0。 */
  daysRemaining: number;
}

export interface LicenseRenewalVerdict {
  /** 续期账清且无过期:门数对平且未知/未核/缺证据/矛盾/缺到期日/无计划/未停报/付费未知/私续/过期全零。 */
  passed: boolean;
  doors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  leadDays: number;
  perpetualDoors: string[];
  activeDoors: string[];
  dueSoonDoors: string[];
  expiredDoors: string[];
  unknownTermDoors: string[];
  uncheckedDoors: string[];
  inconsistentDoors: string[];
  missingEvidenceDoors: string[];
  missingExpiryDoors: string[];
  awaitingRenewalPlanDoors: string[];
  awaitingReportDoors: string[];
  paidUnknownDoors: string[];
  renewalForbiddenDoors: string[];
  /** fixed 门到期明细按到期时刻升序,最近到期排最前。 */
  expiryDetails: LicenseExpiryDetail[];
  /** 续期恒关:钱保留域 price=null,计划停报齐也须另账裁定。 */
  renewalEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseRenewal {
  enabled: boolean;
  renewalEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_RENEWAL_SNAPSHOT = {
  at: '2026-12-25T17:10:32+08:00',
  overviewDoors: 208,
  defaultLeadDays: 30,
  renewalEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseRenewal(enabled = false): LicenseRenewal {
  return {
    enabled,
    renewalEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(renewal: LicenseRenewal): void {
  if (!renewal.enabled) throw new Error('doors-license-renewal-disabled');
}

const TERMS: readonly LicenseTerm[] = ['perpetual', 'fixed', 'unknown'];
const DAY_MS = 86_400_000;

export function judgeLicenseRenewal(
  renewal: LicenseRenewal,
  doors: readonly DoorLicenseRenewalRecord[],
  options: LicenseRenewalOptions,
): LicenseRenewalVerdict {
  assertEnabled(renewal);
  const nowMs = Date.parse(options.now);
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-renewal-bad-now:${String(options.now)}`);
  }
  const leadDays = options.leadDays ?? LICENSE_RENEWAL_SNAPSHOT.defaultLeadDays;
  if (!Number.isInteger(leadDays) || leadDays < 0) {
    throw new Error(`doors-license-renewal-bad-lead-days:${leadDays}`);
  }
  const expectedDoors = options.expectedDoors ?? LICENSE_RENEWAL_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-renewal-bad-expected:doors:${expectedDoors}`);
  }
  const seen = new Set<string>();
  const lists = {
    perpetualDoors: [] as string[],
    activeDoors: [] as string[],
    dueSoonDoors: [] as string[],
    expiredDoors: [] as string[],
    unknownTermDoors: [] as string[],
    uncheckedDoors: [] as string[],
    inconsistentDoors: [] as string[],
    missingEvidenceDoors: [] as string[],
    missingExpiryDoors: [] as string[],
    awaitingRenewalPlanDoors: [] as string[],
    awaitingReportDoors: [] as string[],
    paidUnknownDoors: [] as string[],
    renewalForbiddenDoors: [] as string[],
  };
  const expiryDetails: LicenseExpiryDetail[] = [];

  for (const door of doors) {
    if (!door.doorId.trim()) throw new Error('doors-license-renewal-empty-door');
    if (seen.has(door.doorId)) {
      throw new Error(`doors-license-renewal-duplicate-door:${door.doorId}`);
    }
    seen.add(door.doorId);
    if (typeof door.licenseChecked !== 'boolean') {
      throw new Error(
        `doors-license-renewal-bad-license-checked:${door.doorId}:${String(door.licenseChecked)}`,
      );
    }
    if (!TERMS.includes(door.term)) {
      throw new Error(`doors-license-renewal-bad-term:${door.doorId}:${String(door.term)}`);
    }
    if (
      door.paidLicenseRequired !== true &&
      door.paidLicenseRequired !== false &&
      door.paidLicenseRequired !== null
    ) {
      throw new Error(
        `doors-license-renewal-bad-paid-license-required:${door.doorId}:${String(door.paidLicenseRequired)}`,
      );
    }
    if (typeof door.renewalExecuted !== 'boolean') {
      throw new Error(
        `doors-license-renewal-bad-renewal-executed:${door.doorId}:${String(door.renewalExecuted)}`,
      );
    }
    // 私续恒禁:不论核没核、到没到期,已续就是越保留域。
    if (door.renewalExecuted) lists.renewalForbiddenDoors.push(door.doorId);

    if (!door.licenseChecked) {
      lists.uncheckedDoors.push(door.doorId);
      if (
        door.term !== 'unknown' ||
        door.expiresAt.trim() ||
        door.paidLicenseRequired !== null ||
        door.renewalPlanRef.trim() ||
        door.reportRef.trim()
      ) {
        lists.inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    if (!door.evidenceRef.trim()) lists.missingEvidenceDoors.push(door.doorId);

    if (door.term === 'unknown') {
      lists.unknownTermDoors.push(door.doorId);
      // 未知不垫永久:自报到期日/计划/停报不采信。
      if (door.expiresAt.trim() || door.renewalPlanRef.trim() || door.reportRef.trim()) {
        lists.inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    if (door.term === 'perpetual') {
      lists.perpetualDoors.push(door.doorId);
      // 永久带到期日/续期计划/停报是垫账。
      if (door.expiresAt.trim() || door.renewalPlanRef.trim() || door.reportRef.trim()) {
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
      throw new Error(`doors-license-renewal-bad-expires-at:${door.doorId}:${door.expiresAt}`);
    }
    expiryDetails.push({
      doorId: door.doorId,
      expiresAt: door.expiresAt,
      daysRemaining: Math.ceil((expiresMs - nowMs) / DAY_MS),
    });
    const expired = expiresMs <= nowMs;
    const dueSoon = !expired && expiresMs <= nowMs + leadDays * DAY_MS;
    if (expired) lists.expiredDoors.push(door.doorId);
    else if (dueSoon) lists.dueSoonDoors.push(door.doorId);
    else lists.activeDoors.push(door.doorId);

    if (!expired && !dueSoon) {
      // 还远自报计划/停报是垫账,进窗再报。
      if (door.renewalPlanRef.trim() || door.reportRef.trim()) {
        lists.inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    // 进窗/过期:计划必填,付费须停报,付费未知不垫免费。
    if (!door.renewalPlanRef.trim()) lists.awaitingRenewalPlanDoors.push(door.doorId);
    if (door.paidLicenseRequired === null) {
      lists.paidUnknownDoors.push(door.doorId);
      if (door.reportRef.trim()) lists.inconsistentDoors.push(door.doorId);
    } else if (door.paidLicenseRequired === true) {
      if (!door.reportRef.trim()) lists.awaitingReportDoors.push(door.doorId);
    } else if (door.reportRef.trim()) {
      lists.inconsistentDoors.push(door.doorId);
    }
  }
  for (const list of Object.values(lists)) list.sort();
  expiryDetails.sort((a, b) =>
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
    lists.awaitingRenewalPlanDoors.length === 0 &&
    lists.awaitingReportDoors.length === 0 &&
    lists.paidUnknownDoors.length === 0 &&
    lists.renewalForbiddenDoors.length === 0;

  return {
    passed,
    doors: doors.length,
    expectedDoors,
    doorDelta: doors.length - expectedDoors,
    now: options.now,
    leadDays,
    ...lists,
    expiryDetails,
    renewalEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 续期断言:不过抛并点名首件问题与进窗/过期/待计划数。 */
export function assertLicenseRenewalClean(
  renewal: LicenseRenewal,
  doors: readonly DoorLicenseRenewalRecord[],
  options: LicenseRenewalOptions,
): LicenseRenewalVerdict {
  const verdict = judgeLicenseRenewal(renewal, doors, options);
  if (!verdict.passed) {
    const first =
      verdict.expiredDoors[0] ??
      verdict.uncheckedDoors[0] ??
      verdict.unknownTermDoors[0] ??
      verdict.awaitingRenewalPlanDoors[0] ??
      verdict.awaitingReportDoors[0] ??
      verdict.paidUnknownDoors[0] ??
      verdict.renewalForbiddenDoors[0] ??
      verdict.missingExpiryDoors[0] ??
      verdict.missingEvidenceDoors[0] ??
      verdict.inconsistentDoors[0] ??
      'count';
    throw new Error(
      `doors-license-renewal-not-clean:${first}:doors=${verdict.doors}/${verdict.expectedDoors}` +
        `:dueSoon=${verdict.dueSoonDoors.length}` +
        `:expired=${verdict.expiredDoors.length}` +
        `:awaitingPlan=${verdict.awaitingRenewalPlanDoors.length}` +
        `:renewalForbidden=${verdict.renewalForbiddenDoors.length}`,
    );
  }
  return verdict;
}

/**
 * 续期断言恒抛:账清/计划停报齐≠可续。钱保留域 price=null,
 * 续费购许可须掌舵人另账裁定,本片永不执行。
 */
export function assertRenewalAllowed(renewal: LicenseRenewal, doorId: string): never {
  assertEnabled(renewal);
  throw new Error(`doors-license-renewal-renewal-disabled:price=null:${doorId}`);
}
