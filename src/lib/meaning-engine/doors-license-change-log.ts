// 意义引擎许可变更日志口径 · 新功能片(liudi-new-s4w100-1225 · 2026-12-25)
//
// 背景:许可审计片管「现在三账是什么」,但许可结论会变:源站改条款、
// 复核纠错、商用由可变禁、署名由无须变须。没有变更日志,今天的
// 结论对不上昨天的结论时无从追溯是谁、何时、凭什么改的,放宽
// (禁→可/须署名→无须)更可能悄悄洗白受限门。本片建许可变更
// 日志口径:逐条变更留痕、链式连续核查、收紧/放宽分账点名,
// 只判读点名,不改总览、不购许可、不碰 D1、不推仓。日志清≠
// 可售卖≠已送达 gw/阿拉丁≠闭环≠验收,涉商用/付费许可仍停报
// 掌舵人,不因本片放行。
//
// 口径:
// - 逐条必填:entryId/doorId/field/from/to/changedAt/evidenceRef/
//   reason 全必填,缺证据/缺理由逐条点名恒不通过;坏时刻/坏字段/
//   坏三态直接抛不垫数;entryId 重复直接抛不双计。
// - 无效变更:from===to 是空转登记,列 noopEntries 恒不通过,
//   不拿空转凑变更数。
// - 链式连续:同门同字段按 changedAt 排序后,后条 from 须等于
//   前条 to;断链逐条点名 chainBreakEntries(中间有未登记变更,
//   结论跳变无账),恒不通过。
// - 收紧/放宽分账:商用 true→false、署名 false→true、付费
//   false→true 为收紧(tighteningEntries,如实点名不算失败);
//   反向为放宽(looseningEntries),放宽须带 approvalRef(裁定
//   证据),无裁定的放宽列 unapprovedLooseningEntries 恒不通过,
//   防悄悄洗白。涉 null 的进出列 unknownTransitionEntries:
//   由未知变已知是补核、由已知变未知是结论丢失,后者恒不通过。
// - 时刻单调:同门同字段 changedAt 须严格递增,同刻/倒序直接抛,
//   不猜先后。
// - 空不通过:日志为空恒不通过(空≠许可从未变更,只是没记账)。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛;
//   购许可恒关 purchasingEnabled=false,断言恒抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseChangeField =
  | 'commercialUse'
  | 'attributionRequired'
  | 'paidLicenseRequired'
  | 'licenseChecked';

export interface DoorLicenseChangeEntry {
  entryId: string;
  doorId: string;
  field: LicenseChangeField;
  /** 变更前三态:true/false/null(未知);licenseChecked 只许 true/false。 */
  from: boolean | null;
  /** 变更后三态,同上。 */
  to: boolean | null;
  /** 变更时刻 ISO 字符串,同门同字段须严格递增。 */
  changedAt: string;
  /** 变更证据指针(新条款/复核记录);必填。 */
  evidenceRef: string;
  /** 变更理由;必填,不写理由的变更不入账。 */
  reason: string;
  /** 放宽类变更的裁定证据;收紧可空,放宽必填。 */
  approvalRef?: string;
}

export interface LicenseChangeLogVerdict {
  /** 非空且缺证据/缺理由/空转/断链/未裁定放宽/结论丢失全零才 true。 */
  passed: boolean;
  entries: number;
  doors: number;
  tighteningEntries: string[];
  looseningEntries: string[];
  unapprovedLooseningEntries: string[];
  unknownTransitionEntries: string[];
  /** 已知→未知:结论丢失,恒不通过。 */
  conclusionLostEntries: string[];
  noopEntries: string[];
  chainBreakEntries: string[];
  missingEvidenceEntries: string[];
  missingReasonEntries: string[];
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseChangeLog {
  enabled: boolean;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建片时实盘锚点(208 门全接;变更实数由调用方实查注入,不预填)。 */
export const LICENSE_CHANGE_LOG_SNAPSHOT = {
  at: '2026-12-25T17:12:51+08:00',
  overviewDoors: 208,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseChangeLog(enabled = false): LicenseChangeLog {
  return {
    enabled,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(log: LicenseChangeLog): void {
  if (!log.enabled) {
    throw new Error('doors-license-change-log-disabled');
  }
}

const FIELDS: readonly LicenseChangeField[] = [
  'commercialUse',
  'attributionRequired',
  'paidLicenseRequired',
  'licenseChecked',
];

/** 收紧方向:该字段由哪值变哪值算收紧(限制变多)。 */
const TIGHTENING: Record<LicenseChangeField, { from: boolean; to: boolean }> = {
  commercialUse: { from: true, to: false },
  attributionRequired: { from: false, to: true },
  paidLicenseRequired: { from: false, to: true },
  licenseChecked: { from: true, to: false },
};

function validateEntry(entry: DoorLicenseChangeEntry): number {
  if (!entry.entryId.trim()) throw new Error('doors-license-change-log-empty-entry');
  if (!entry.doorId.trim()) {
    throw new Error(`doors-license-change-log-empty-door:${entry.entryId}`);
  }
  if (!FIELDS.includes(entry.field)) {
    throw new Error(
      `doors-license-change-log-bad-field:${entry.entryId}:${String(entry.field)}`,
    );
  }
  for (const [label, value] of [
    ['from', entry.from],
    ['to', entry.to],
  ] as const) {
    if (value !== true && value !== false && value !== null) {
      throw new Error(
        `doors-license-change-log-bad-${label}:${entry.entryId}:${String(value)}`,
      );
    }
    if (entry.field === 'licenseChecked' && value === null) {
      throw new Error(
        `doors-license-change-log-bad-${label}:${entry.entryId}:licenseChecked-null`,
      );
    }
  }
  const at = Date.parse(entry.changedAt);
  if (!Number.isFinite(at)) {
    throw new Error(
      `doors-license-change-log-bad-changed-at:${entry.entryId}:${entry.changedAt}`,
    );
  }
  return at;
}

/**
 * 许可变更日志判读:逐条必填核查 + 同门同字段链式连续 +
 * 收紧/放宽/未知进出分账。收紧与补核(未知→已知)如实点名
 * 不算失败;缺证据/缺理由/空转/断链/未裁定放宽/结论丢失
 * (已知→未知)恒不通过。输入为空恒不通过;重复 entryId/
 * 坏形/同刻倒序直接抛,不双计不垫数。
 */
export function auditLicenseChangeLog(
  log: LicenseChangeLog,
  entries: readonly DoorLicenseChangeEntry[],
): LicenseChangeLogVerdict {
  assertEnabled(log);

  const seen = new Set<string>();
  const doorSet = new Set<string>();
  const tighteningEntries: string[] = [];
  const looseningEntries: string[] = [];
  const unapprovedLooseningEntries: string[] = [];
  const unknownTransitionEntries: string[] = [];
  const conclusionLostEntries: string[] = [];
  const noopEntries: string[] = [];
  const chainBreakEntries: string[] = [];
  const missingEvidenceEntries: string[] = [];
  const missingReasonEntries: string[] = [];

  // 同门同字段分组做链式核查;组内按 changedAt 升序,同刻抛。
  const chains = new Map<string, { entry: DoorLicenseChangeEntry; at: number }[]>();

  for (const entry of entries) {
    const at = validateEntry(entry);
    if (seen.has(entry.entryId)) {
      throw new Error(`doors-license-change-log-duplicate-entry:${entry.entryId}`);
    }
    seen.add(entry.entryId);
    doorSet.add(entry.doorId);

    if (!entry.evidenceRef.trim()) missingEvidenceEntries.push(entry.entryId);
    if (!entry.reason.trim()) missingReasonEntries.push(entry.entryId);

    if (entry.from === entry.to) {
      noopEntries.push(entry.entryId);
    } else if (entry.from === null || entry.to === null) {
      unknownTransitionEntries.push(entry.entryId);
      if (entry.to === null) conclusionLostEntries.push(entry.entryId);
    } else {
      const tight = TIGHTENING[entry.field];
      if (entry.from === tight.from && entry.to === tight.to) {
        tighteningEntries.push(entry.entryId);
      } else {
        looseningEntries.push(entry.entryId);
        if (!entry.approvalRef?.trim()) {
          unapprovedLooseningEntries.push(entry.entryId);
        }
      }
    }

    const key = `${entry.doorId} ${entry.field}`;
    const chain = chains.get(key) ?? [];
    chain.push({ entry, at });
    chains.set(key, chain);
  }

  for (const chain of chains.values()) {
    chain.sort((a, b) => a.at - b.at);
    for (let i = 1; i < chain.length; i += 1) {
      const prev = chain[i - 1];
      const cur = chain[i];
      if (cur.at === prev.at) {
        throw new Error(
          `doors-license-change-log-same-moment:${cur.entry.doorId}:${cur.entry.field}:${cur.entry.entryId}`,
        );
      }
      if (cur.entry.from !== prev.entry.to) {
        chainBreakEntries.push(cur.entry.entryId);
      }
    }
  }

  for (const list of [
    tighteningEntries,
    looseningEntries,
    unapprovedLooseningEntries,
    unknownTransitionEntries,
    conclusionLostEntries,
    noopEntries,
    chainBreakEntries,
    missingEvidenceEntries,
    missingReasonEntries,
  ]) {
    list.sort();
  }

  const passed =
    entries.length > 0 &&
    missingEvidenceEntries.length === 0 &&
    missingReasonEntries.length === 0 &&
    noopEntries.length === 0 &&
    chainBreakEntries.length === 0 &&
    unapprovedLooseningEntries.length === 0 &&
    conclusionLostEntries.length === 0;

  return {
    passed,
    entries: entries.length,
    doors: doorSet.size,
    tighteningEntries,
    looseningEntries,
    unapprovedLooseningEntries,
    unknownTransitionEntries,
    conclusionLostEntries,
    noopEntries,
    chainBreakEntries,
    missingEvidenceEntries,
    missingReasonEntries,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 日志断言:不过抛并点名首件问题(缺证据/断链/未裁定放宽等)。 */
export function assertLicenseChangeLogClean(
  log: LicenseChangeLog,
  entries: readonly DoorLicenseChangeEntry[],
): LicenseChangeLogVerdict {
  const verdict = auditLicenseChangeLog(log, entries);
  if (!verdict.passed) {
    const first =
      verdict.missingEvidenceEntries[0] ??
      verdict.missingReasonEntries[0] ??
      verdict.noopEntries[0] ??
      verdict.chainBreakEntries[0] ??
      verdict.unapprovedLooseningEntries[0] ??
      verdict.conclusionLostEntries[0] ??
      'empty-log';
    throw new Error(`doors-license-change-log-not-clean:${first}`);
  }
  return verdict;
}

/** 购许可恒关:日志清不等于可购许可,钱保留域另账裁定,恒抛。 */
export function assertLicensePurchaseAllowed(log: LicenseChangeLog): never {
  assertEnabled(log);
  throw new Error('doors-license-change-log-purchasing-disabled');
}
