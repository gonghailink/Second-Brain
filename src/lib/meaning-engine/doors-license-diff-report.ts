// 意义引擎许可对差报告口径 · 新功能片(liudi-new-s4w102-1225 · 2026-12-25)
//
// 背景:许可快照片管定格与两照对差,但对差结果散在字段里,没有
// 一份可交付验收的报告件:谁生成、凭什么证据、两照指纹、哪些
// 变化要停报、哪些只是收紧如实报,全靠人肉拼。本片建对差报告
// 口径:把两照对差+两照判读汇成一张报告,分节点名、挡因逐项、
// 行动项逐件。只判读点名,不改总览、不真抓许可文本、不购许可、
// 不碰 D1、不推仓。报告清≠可售卖≠已送达≠闭环≠验收,涉商用/
// 付费许可仍停报掌舵人,不因本片放行。
//
// 口径:
// - 报告须证据三齐:reportId+generatedAt+evidenceRef 缺一抛;
//   generatedAt 不得早于后照 capturedAt(报告不能比数据先出生),
//   未来时刻(相对注入 now)抛。
// - 两照指纹入报告:before/after snapshotId+fingerprint 原样钉,
//   任一照指纹对不上(被改过)报告恒不通过逐照点名,不拿改过
//   的快照出干净报告。
// - 分节不混账:增门/删门/收紧/放宽/补核/结论丢失六节逐门逐项
//   点名,计数与明细对平;收紧如实报不算挡,放宽无 approvalRef
//   裁定证据恒挡,结论丢失恒挡,删门恒挡(门消失须另账裁定,
//   不在报告里悄悄抹掉),增门如实报不算挡但须点名待核。
// - 两照判读入报告:before/after 判读 passed 与挡因计数原样带,
//   任一照不干净(未核/未知/缺证据/矛盾/过期/门数差)报告恒
//   不通过,不拿对差干净掩盖单照不干净。
// - 全等不冒充复核:两照全等 identical=true 时报告明标
//   rechecked=false,没变化≠已复核,复核须新快照新证据另账。
// - 行动项逐件:每个挡因生成一条 actionItem(类别/门/字段/须谁
//   裁),无挡因行动项恒空;行动项数与挡因数对平不漏报。
// - 购许可恒禁:purchasingEnabled=false,断言恒抛,报告清≠可购。
// - 默认关 fail-closed:enabled 默认 false,关着出报告/断言抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import {
  diffLicenseSnapshots,
  evaluateLicenseSnapshot,
  type LicenseSnapshot,
  type LicenseSnapshotDiff,
  type LicenseSnapshotFieldChange,
  type LicenseSnapshotGate,
  type LicenseSnapshotVerdict,
} from './doors-license-snapshot';

export interface LicenseDiffReportInput {
  reportId: string;
  generatedAt: string;
  evidenceRef: string;
  before: LicenseSnapshot;
  after: LicenseSnapshot;
  /** 放宽裁定证据;无则放宽恒挡。 */
  approvalRef?: string;
  expectedDoors?: number;
  maxAgeMinutes?: number;
  /** 判读时刻注入可复现;缺省用 generatedAt。 */
  now?: string;
}

export interface LicenseDiffReportSection {
  name: 'added' | 'removed' | 'tightening' | 'loosening' | 'supplemented' | 'conclusion-lost';
  count: number;
  doors: string[];
  changes: LicenseSnapshotFieldChange[];
}

export interface LicenseDiffReportActionItem {
  kind:
    | 'unapproved-loosening'
    | 'conclusion-lost'
    | 'removed-door'
    | 'before-not-clean'
    | 'after-not-clean'
    | 'fingerprint-mismatch';
  doorId: string | null;
  field: string | null;
  owner: 'commander' | 'liudi';
}

export interface LicenseDiffReport {
  passed: boolean;
  reportId: string;
  generatedAt: string;
  beforeSnapshotId: string;
  afterSnapshotId: string;
  beforeFingerprint: string;
  afterFingerprint: string;
  identical: boolean;
  /** 全等≠已复核,恒 false。 */
  rechecked: false;
  sections: LicenseDiffReportSection[];
  totalChanges: number;
  blockers: string[];
  actionItems: LicenseDiffReportActionItem[];
  beforeVerdict: LicenseSnapshotVerdict;
  afterVerdict: LicenseSnapshotVerdict;
  diff: LicenseSnapshotDiff;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseDiffReportGate {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建片时实盘锚点(208 门全接;对差实数由调用方实查注入,不预填)。 */
export const LICENSE_DIFF_REPORT_ANCHOR = {
  at: '2026-12-25T17:15:30+08:00',
  overviewDoors: 208,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseDiffReportGate(enabled = false): LicenseDiffReportGate {
  return { enabled, delivered: false, accepted: false, price: null, chainClosed: false };
}

function parseTime(value: string, label: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`doors-license-diff-report-bad-time:${label}:${value}`);
  return t;
}

function section(
  name: LicenseDiffReportSection['name'],
  changes: LicenseSnapshotFieldChange[],
  doors?: string[],
): LicenseDiffReportSection {
  const doorList = doors ?? [...new Set(changes.map((c) => c.doorId))].sort();
  return { name, count: doors ? doors.length : changes.length, doors: doorList, changes };
}

/**
 * 出对差报告:证据三齐、两照指纹钉、六节分账、挡因逐项、
 * 行动项逐件。默认关抛。
 */
export function buildLicenseDiffReport(
  gate: LicenseDiffReportGate,
  input: LicenseDiffReportInput,
): LicenseDiffReport {
  if (!gate.enabled) throw new Error('doors-license-diff-report-disabled');
  if (!input.reportId) throw new Error('doors-license-diff-report-missing-id');
  if (!input.evidenceRef) throw new Error('doors-license-diff-report-missing-evidence');
  const generated = parseTime(input.generatedAt, 'generatedAt');
  const afterAt = parseTime(input.after.capturedAt, 'after.capturedAt');
  if (generated < afterAt) throw new Error('doors-license-diff-report-generated-before-after');
  const now = input.now ?? input.generatedAt;
  if (generated > parseTime(now, 'now')) throw new Error('doors-license-diff-report-future');

  const snapshotGate: LicenseSnapshotGate = {
    enabled: true,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
  const options = {
    expectedDoors: input.expectedDoors ?? LICENSE_DIFF_REPORT_ANCHOR.overviewDoors,
    maxAgeMinutes: input.maxAgeMinutes,
    now,
  };
  const beforeVerdict = evaluateLicenseSnapshot(snapshotGate, input.before, options);
  const afterVerdict = evaluateLicenseSnapshot(snapshotGate, input.after, options);
  const diff = diffLicenseSnapshots(snapshotGate, input.before, input.after, input.approvalRef);

  const supplemented = diff.fieldChanges.filter((c) => c.kind === 'supplemented');
  const sections: LicenseDiffReportSection[] = [
    section('added', [], diff.addedDoors),
    section('removed', [], diff.removedDoors),
    section('tightening', diff.tighteningChanges),
    section('loosening', diff.looseningChanges),
    section('supplemented', supplemented),
    section('conclusion-lost', diff.conclusionLostChanges),
  ];
  const totalChanges =
    diff.addedDoors.length + diff.removedDoors.length + diff.fieldChanges.length;

  const blockers: string[] = [];
  const actionItems: LicenseDiffReportActionItem[] = [];
  for (const c of diff.unapprovedLoosening) {
    blockers.push(`unapproved-loosening:${c.doorId}:${c.field}`);
    actionItems.push({ kind: 'unapproved-loosening', doorId: c.doorId, field: c.field, owner: 'commander' });
  }
  for (const c of diff.conclusionLostChanges) {
    blockers.push(`conclusion-lost:${c.doorId}:${c.field}`);
    actionItems.push({ kind: 'conclusion-lost', doorId: c.doorId, field: c.field, owner: 'liudi' });
  }
  for (const doorId of diff.removedDoors) {
    blockers.push(`removed-door:${doorId}`);
    actionItems.push({ kind: 'removed-door', doorId, field: null, owner: 'commander' });
  }
  if (beforeVerdict.fingerprintMismatch) {
    blockers.push(`fingerprint-mismatch:before:${input.before.snapshotId}`);
    actionItems.push({ kind: 'fingerprint-mismatch', doorId: null, field: 'before', owner: 'liudi' });
  }
  if (afterVerdict.fingerprintMismatch) {
    blockers.push(`fingerprint-mismatch:after:${input.after.snapshotId}`);
    actionItems.push({ kind: 'fingerprint-mismatch', doorId: null, field: 'after', owner: 'liudi' });
  }
  if (!beforeVerdict.passed && !beforeVerdict.fingerprintMismatch) {
    blockers.push(`before-not-clean:${input.before.snapshotId}`);
    actionItems.push({ kind: 'before-not-clean', doorId: null, field: null, owner: 'liudi' });
  }
  if (!afterVerdict.passed && !afterVerdict.fingerprintMismatch) {
    blockers.push(`after-not-clean:${input.after.snapshotId}`);
    actionItems.push({ kind: 'after-not-clean', doorId: null, field: null, owner: 'liudi' });
  }

  return {
    passed: blockers.length === 0,
    reportId: input.reportId,
    generatedAt: input.generatedAt,
    beforeSnapshotId: input.before.snapshotId,
    afterSnapshotId: input.after.snapshotId,
    beforeFingerprint: input.before.fingerprint,
    afterFingerprint: input.after.fingerprint,
    identical: diff.identical,
    rechecked: false,
    sections,
    totalChanges,
    blockers,
    actionItems,
    beforeVerdict,
    afterVerdict,
    diff,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertLicenseDiffReportClean(
  gate: LicenseDiffReportGate,
  input: LicenseDiffReportInput,
): LicenseDiffReport {
  const report = buildLicenseDiffReport(gate, input);
  if (!report.passed) {
    throw new Error(
      `doors-license-diff-report-not-clean:${report.reportId}:blockers=${report.blockers.join(',')}`,
    );
  }
  return report;
}

/** 购许可恒禁:报告清≠可购许可,钱保留域另账裁定。 */
export function assertLicenseDiffReportPurchaseAllowed(gate: LicenseDiffReportGate): never {
  if (!gate.enabled) throw new Error('doors-license-diff-report-disabled');
  throw new Error('doors-license-diff-report-purchase-forbidden');
}
