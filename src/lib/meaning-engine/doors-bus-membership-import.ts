// 意义引擎总线会员导入片 · 新功能(liudi-new-s6w91-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员数据导入口径模型,不真收费、不碰 D1、不部署、不真写入
//   会员账。导入包备齐≠已导入≠已收费≠已开通售卖,金额不出现
//   不计算,price=null 未定价。
// - 导入只许本人数据:包内每笔 userId 须与导入主体全等,混入
//   他人记录逐笔点名恒挡;用户权限=用户 AI 权限,用户 AI 可代
//   本人申请同一导入,不另开权限、不导入他人数据。
// - 字段白名单+敏感字段恒禁:凭证/支付工具/原始密钥类字段出现
//   即逐字段点名恒挡,不靠事后脱敏补救;未登记字段同样点名。
// - 源档位须显式映射:源系统档位名不默认等同本系统四档,未映射
//   或映射与声明档不一致逐笔点名;导入付费档权益须另有批准证据,
//   无批准不许靠导入包悄悄开通付费档。
// - 先干跑后导入:无干跑证据/干跑时刻不采信;与现存记录冲突
//   只许整包拒绝或跳过重复,覆写现存账恒禁(账本只追加)。
// - 包头三齐+范围/声明数/指纹对版,空包恒不通过;导入包有
//   有效期,恰到/过了即过期恒挡;记录超上限挡下分包另账。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 导入节登记:只许这五节入包,节外记录逐笔点名。 */
export const MEMBERSHIP_IMPORT_SECTIONS = [
  'profile',
  'ledger',
  'invoice',
  'receipt',
  'switches',
] as const;
export type MembershipImportSection = (typeof MEMBERSHIP_IMPORT_SECTIONS)[number];

/** 导入格式登记:格式外直接不采信,不自创格式。 */
export const MEMBERSHIP_IMPORT_FORMATS = ['json', 'csv'] as const;
export type MembershipImportFormat = (typeof MEMBERSHIP_IMPORT_FORMATS)[number];

/**
 * 字段白名单:只有登记字段可入包。金额/价格字段不在白名单内
 * (price=null 未定价,导入不带金额),凭证类字段见恒禁清单。
 */
export const MEMBERSHIP_IMPORT_ALLOWED_FIELDS = [
  'recordId',
  'userId',
  'section',
  'kind',
  'sourceTier',
  'tier',
  'at',
  'evidenceRef',
  'status',
] as const;
export type MembershipImportField = (typeof MEMBERSHIP_IMPORT_ALLOWED_FIELDS)[number];

/** 敏感字段恒禁:出现即挡,不脱敏后放行、不静默剔除。 */
export const MEMBERSHIP_IMPORT_FORBIDDEN_FIELDS = [
  'password',
  'credential',
  'apiKey',
  'accessToken',
  'refreshToken',
  'secret',
  'paymentInstrument',
  'cardNumber',
  'bankAccount',
  'privateKey',
] as const;

/** 冲突处置只许两档:整包拒绝或跳过重复;覆写现存账恒禁。 */
export const MEMBERSHIP_IMPORT_CONFLICT_POLICIES = ['reject', 'skip-duplicates'] as const;
export type MembershipImportConflictPolicy =
  (typeof MEMBERSHIP_IMPORT_CONFLICT_POLICIES)[number];

/** 导入包内一笔记录(只记证据引用,不记金额、不带敏感字段)。 */
export interface MembershipImportRecord {
  recordId: string;
  userId: string;
  section: MembershipImportSection;
  kind: string;
  /** 源系统档位名:须经显式映射才算数,不默认等同本系统档位。 */
  sourceTier: string;
  tier: MembershipTier;
  at: string;
  evidenceRef?: string | null;
  status?: string | null;
  /** 本笔实际带入的字段名清单;须全在白名单内且不含恒禁字段。 */
  fields: readonly string[];
}

/** 导入包表头:主体/来源/证据/格式/范围/干跑/有效期/声明数/指纹。 */
export interface MembershipImportPackage {
  importId: string;
  /** 导入主体:包内每笔 userId 须与此全等。 */
  userId: string;
  /** user=本人申请;user-ai=用户 AI 代本人申请,同一权限。 */
  requestedBy?: 'user' | 'user-ai';
  /** 来源系统登记名;无来源不采信,不收无主数据。 */
  sourceSystem?: string | null;
  format: MembershipImportFormat;
  /** 时间范围 [rangeStart, rangeEnd),记录须落在其内。 */
  rangeStart: string;
  rangeEnd: string;
  requestedAt: string;
  /** 干跑证据与时刻:先干跑后导入,缺一不采信。 */
  dryRunEvidenceRef?: string | null;
  dryRunCompletedAt?: string | null;
  /** 导入付费档权益的批准证据;包内有付费档而无批准恒挡。 */
  paidTierApprovalRef?: string | null;
  /** 包有效期必填;恰到/过了即过期。 */
  expiresAt?: string | null;
  /** 申请证据引用(本人确认等);无证据不采信。 */
  evidenceRef?: string | null;
  declaredTotal?: number | null;
  declaredBySection?: Partial<Record<MembershipImportSection, number>> | null;
  declaredFingerprint?: string | null;
  records: readonly MembershipImportRecord[];
}

export interface MembershipImportConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,备包/断言直接抛。 */
  enabled?: boolean;
  /** 单包记录上限(可配,数值不写死;默认只是口径起点)。 */
  maxRecords?: number;
  /** 源档位→本系统四档显式映射;未映射逐笔点名不猜。 */
  tierMapping?: Readonly<Record<string, MembershipTier>>;
  /** 现存记录 id 清单(调用方注入);与之冲突逐笔点名。 */
  existingRecordIds?: readonly string[];
  /** 冲突处置:reject 整包挡 / skip-duplicates 跳过重复;覆写恒禁。 */
  conflictPolicy?: MembershipImportConflictPolicy | 'overwrite';
}

export interface MembershipImportEvaluation {
  importId: string;
  userId: string;
  format: MembershipImportFormat | null;
  total: number;
  /** 可导入笔数:总笔数减跳过重复;整包拒绝时恒 0 不垫数。 */
  importableTotal: number;
  bySection: Record<MembershipImportSection, number>;
  byTier: Record<MembershipTier, number>;
  /** 混入的他人记录逐笔点名,跨用户导入恒挡。 */
  foreignRecordIds: string[];
  /** 带恒禁敏感字段的记录逐笔点名。 */
  forbiddenFieldRecordIds: string[];
  /** 带白名单外字段的记录逐笔点名。 */
  unlistedFieldRecordIds: string[];
  /** 源档位未映射或映射与声明档不一致的记录逐笔点名。 */
  unmappedTierRecordIds: string[];
  /** 付费档记录逐笔点名:无批准证据时恒挡。 */
  paidTierRecordIds: string[];
  /** 与现存记录冲突的记录逐笔点名。 */
  conflictRecordIds: string[];
  /** skip-duplicates 下跳过的重复记录逐笔点名,不静默吞。 */
  skippedRecordIds: string[];
  /** 用户 AI 代申请如实标,不另开权限。 */
  requestedByUserAi: boolean;
  samePermissionForUserAndAi: true;
  /** 包是否已过期;无有效期恒 true(不开永久口子)。 */
  expired: boolean;
  problems: string[];
  /** 备齐只代表口径备齐,不代表已真导入/已开通权益。 */
  importReady: boolean;
  /** 导入金额不计算:未定价 price=null。 */
  importAmount: null;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

function emptyBySection(): Record<MembershipImportSection, number> {
  return { profile: 0, ledger: 0, invoice: 0, receipt: 0, switches: 0 };
}

function emptyByTier(): Record<MembershipTier, number> {
  return { free: 0, entry: 0, mid: 0, high: 0 };
}

/**
 * 导入包指纹:包头+逐笔按 recordId 排序后全字段 FNV-1a 轻哈希
 * (明标不冒充密码学签名)。改任一笔/包头字段指纹即变。
 */
export function computeMembershipImportFingerprint(
  pkg: MembershipImportPackage,
): string {
  const head = [
    pkg.importId,
    pkg.userId,
    pkg.requestedBy ?? 'user',
    pkg.sourceSystem ?? '',
    pkg.format,
    pkg.rangeStart,
    pkg.rangeEnd,
    pkg.requestedAt,
    pkg.dryRunEvidenceRef ?? '',
    pkg.dryRunCompletedAt ?? '',
    pkg.paidTierApprovalRef ?? '',
    pkg.expiresAt ?? '',
    pkg.evidenceRef ?? '',
  ].join('|');
  const body = [...pkg.records]
    .sort((a, b) => (a.recordId < b.recordId ? -1 : a.recordId > b.recordId ? 1 : 0))
    .map((r) =>
      [
        r.recordId,
        r.userId,
        r.section,
        r.kind,
        r.sourceTier,
        r.tier,
        r.at,
        r.evidenceRef ?? '',
        r.status ?? '',
        [...r.fields].sort().join(','),
      ].join('|'),
    )
    .join(';');
  const payload = `${head}#${body}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * 导入包判定(只读):包头三齐、来源登记、格式登记、范围合法、
 * 干跑先行、逐笔本人/证据/范围/字段白名单与恒禁/档位映射、
 * 付费档批准、冲突处置、声明数对版、指纹对版、有效期、记录
 * 上限逐项核;任一不过逐项点名、importReady 恒 false。空包恒
 * 不通过。now 未注入时以 requestedAt 判过期,不垫新鲜。
 */
export function evaluateMembershipImport(
  pkg: MembershipImportPackage,
  config: MembershipImportConfig = {},
  now?: string,
): MembershipImportEvaluation {
  const problems: string[] = [];
  const bySection = emptyBySection();
  const byTier = emptyByTier();
  const foreignRecordIds: string[] = [];
  const forbiddenFieldRecordIds: string[] = [];
  const unlistedFieldRecordIds: string[] = [];
  const unmappedTierRecordIds: string[] = [];
  const paidTierRecordIds: string[] = [];
  const conflictRecordIds: string[] = [];
  const skippedRecordIds: string[] = [];

  if (!pkg.importId) problems.push('missing-import-id');
  if (!pkg.userId) problems.push('missing-user-id');
  if (!pkg.sourceSystem) problems.push('missing-source-system');
  if (!pkg.evidenceRef) problems.push('missing-evidence');
  const formatOk = (MEMBERSHIP_IMPORT_FORMATS as readonly string[]).includes(pkg.format);
  if (!formatOk) problems.push(`unknown-format:${String(pkg.format)}`);
  if (pkg.requestedBy !== undefined && pkg.requestedBy !== 'user' && pkg.requestedBy !== 'user-ai') {
    problems.push(`unknown-requester:${String(pkg.requestedBy)}`);
  }

  const rangeStart = parseTime(pkg.rangeStart);
  const rangeEnd = parseTime(pkg.rangeEnd);
  const requestedAt = parseTime(pkg.requestedAt);
  if (rangeStart === null) problems.push('bad-range-start');
  if (rangeEnd === null) problems.push('bad-range-end');
  if (rangeStart !== null && rangeEnd !== null && rangeEnd <= rangeStart) {
    problems.push('range-not-positive');
  }
  if (requestedAt === null) problems.push('bad-requested-at');
  if (requestedAt !== null && rangeEnd !== null && requestedAt < rangeEnd) {
    // 范围未走完就导入:如实标未完,不拿半截范围冒充全量。
    problems.push('range-not-complete');
  }

  // 先干跑后导入:干跑证据+时刻双齐,且干跑完成不晚于申请时刻。
  const dryRunAt = parseTime(pkg.dryRunCompletedAt);
  if (!pkg.dryRunEvidenceRef) problems.push('missing-dry-run-evidence');
  if (!pkg.dryRunCompletedAt) {
    problems.push('missing-dry-run-time');
  } else if (dryRunAt === null) {
    problems.push('bad-dry-run-time');
  } else if (requestedAt !== null && dryRunAt > requestedAt) {
    problems.push('dry-run-after-request');
  }

  const expiresAt = parseTime(pkg.expiresAt);
  const nowMs = parseTime(now) ?? requestedAt;
  let expired = true;
  if (!pkg.expiresAt) {
    problems.push('missing-expiry');
  } else if (expiresAt === null) {
    problems.push('bad-expiry');
  } else if (requestedAt !== null && expiresAt <= requestedAt) {
    problems.push('expiry-not-after-request');
  } else if (nowMs !== null && nowMs >= expiresAt) {
    problems.push('import-expired');
  } else {
    expired = false;
  }

  const maxRecords = config.maxRecords ?? 1000;
  if (!Number.isInteger(maxRecords) || maxRecords <= 0) {
    problems.push('bad-max-records');
  } else if (pkg.records.length > maxRecords) {
    problems.push(`over-max-records:${pkg.records.length}>${maxRecords}`);
  }
  if (pkg.records.length === 0) problems.push('empty-package');

  const conflictPolicy = config.conflictPolicy ?? 'reject';
  if (conflictPolicy === 'overwrite') {
    // 账本只追加:覆写现存记录恒禁,不许选此档放行。
    problems.push('overwrite-forbidden');
  } else if (
    !(MEMBERSHIP_IMPORT_CONFLICT_POLICIES as readonly string[]).includes(conflictPolicy)
  ) {
    problems.push(`unknown-conflict-policy:${String(conflictPolicy)}`);
  }
  const existing = new Set(config.existingRecordIds ?? []);
  const tierMapping = config.tierMapping ?? {};

  const seen = new Set<string>();
  for (const r of pkg.records) {
    if (!r.recordId) {
      problems.push('missing-record-id');
      continue;
    }
    if (seen.has(r.recordId)) problems.push(`duplicate-record:${r.recordId}`);
    seen.add(r.recordId);
    if (r.userId !== pkg.userId) foreignRecordIds.push(r.recordId);
    if (!(MEMBERSHIP_IMPORT_SECTIONS as readonly string[]).includes(r.section)) {
      problems.push(`unknown-section:${r.recordId}:${String(r.section)}`);
    } else {
      bySection[r.section] += 1;
    }
    if (!(MEMBERSHIP_TIERS as readonly string[]).includes(r.tier)) {
      problems.push(`unknown-tier:${r.recordId}:${String(r.tier)}`);
    } else {
      byTier[r.tier] += 1;
      if (r.tier !== 'free') paidTierRecordIds.push(r.recordId);
    }
    // 源档位显式映射:未映射/映射与声明档不一致都不猜。
    const mapped = tierMapping[r.sourceTier];
    if (!mapped || mapped !== r.tier) unmappedTierRecordIds.push(r.recordId);
    if (!r.evidenceRef) problems.push(`missing-record-evidence:${r.recordId}`);
    const at = parseTime(r.at);
    if (at === null) {
      problems.push(`bad-record-time:${r.recordId}`);
    } else if (
      rangeStart !== null &&
      rangeEnd !== null &&
      (at < rangeStart || at >= rangeEnd)
    ) {
      problems.push(`record-out-of-range:${r.recordId}`);
    }
    const fields = r.fields ?? [];
    if (fields.some((f) => (MEMBERSHIP_IMPORT_FORBIDDEN_FIELDS as readonly string[]).includes(f))) {
      forbiddenFieldRecordIds.push(r.recordId);
    }
    if (fields.some((f) => !(MEMBERSHIP_IMPORT_ALLOWED_FIELDS as readonly string[]).includes(f))) {
      unlistedFieldRecordIds.push(r.recordId);
    }
    if (existing.has(r.recordId)) {
      conflictRecordIds.push(r.recordId);
      if (conflictPolicy === 'skip-duplicates') skippedRecordIds.push(r.recordId);
    }
  }
  if (foreignRecordIds.length > 0) {
    problems.push(`foreign-records:${foreignRecordIds.join(',')}`);
  }
  if (forbiddenFieldRecordIds.length > 0) {
    problems.push(`forbidden-fields:${forbiddenFieldRecordIds.join(',')}`);
  }
  if (unlistedFieldRecordIds.length > 0) {
    problems.push(`unlisted-fields:${unlistedFieldRecordIds.join(',')}`);
  }
  if (unmappedTierRecordIds.length > 0) {
    problems.push(`unmapped-tier:${unmappedTierRecordIds.join(',')}`);
  }
  if (paidTierRecordIds.length > 0 && !pkg.paidTierApprovalRef) {
    problems.push(`paid-tier-without-approval:${paidTierRecordIds.join(',')}`);
  }
  if (conflictRecordIds.length > 0 && conflictPolicy !== 'skip-duplicates') {
    problems.push(`existing-conflicts:${conflictRecordIds.join(',')}`);
  }

  if (pkg.declaredTotal === null || pkg.declaredTotal === undefined) {
    problems.push('missing-declared-total');
  } else if (pkg.declaredTotal !== pkg.records.length) {
    problems.push(`declared-total-mismatch:${pkg.declaredTotal}!=${pkg.records.length}`);
  }
  if (!pkg.declaredBySection) {
    problems.push('missing-declared-by-section');
  } else {
    for (const section of MEMBERSHIP_IMPORT_SECTIONS) {
      const declared = pkg.declaredBySection[section];
      if (declared === undefined) {
        problems.push(`missing-declared-section:${section}`);
      } else if (declared !== bySection[section]) {
        problems.push(`declared-section-mismatch:${section}:${declared}!=${bySection[section]}`);
      }
    }
  }
  if (!pkg.declaredFingerprint) {
    problems.push('missing-declared-fingerprint');
  } else if (pkg.declaredFingerprint !== computeMembershipImportFingerprint(pkg)) {
    problems.push('fingerprint-mismatch');
  }

  const importReady = config.enabled === true && problems.length === 0;
  return {
    importId: pkg.importId,
    userId: pkg.userId,
    format: formatOk ? pkg.format : null,
    total: pkg.records.length,
    importableTotal: problems.length === 0 ? pkg.records.length - skippedRecordIds.length : 0,
    bySection,
    byTier,
    foreignRecordIds,
    forbiddenFieldRecordIds,
    unlistedFieldRecordIds,
    unmappedTierRecordIds,
    paidTierRecordIds,
    conflictRecordIds,
    skippedRecordIds,
    requestedByUserAi: pkg.requestedBy === 'user-ai',
    samePermissionForUserAndAi: true,
    expired,
    problems,
    importReady,
    importAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 导入备齐断言:开关默认关 fail-closed,关着直接抛;开着但判定
 * 有问题逐项列挡因抛。断言过只代表口径备齐,不代表已真导入。
 */
export function assertMembershipImportReady(
  pkg: MembershipImportPackage,
  config: MembershipImportConfig = {},
  now?: string,
): MembershipImportEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership-import-disabled');
  }
  const evaluation = evaluateMembershipImport(pkg, config, now);
  if (!evaluation.importReady) {
    throw new Error(`membership-import-not-ready:${evaluation.problems.join(';')}`);
  }
  return evaluation;
}
