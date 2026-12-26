// 意义引擎总线会员导出片 · 新功能(liudi-new-s6w90-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员数据导出口径模型,不真收费、不碰 D1、不部署、不真生成
//   导出文件。导出包备齐≠已收费≠已开通售卖≠已交付用户,
//   金额不出现不计算,price=null 未定价。
// - 导出只许本人数据:包内每笔 userId 须与导出主体全等,混入
//   他人记录逐笔点名恒挡,不拿总数掩盖跨用户泄漏;用户权限=
//   用户 AI 权限,用户 AI 可代本人申请同一导出,不另开权限、
//   不导出他人数据。
// - 字段白名单+敏感字段恒禁:只许登记字段出包,凭证/支付工具/
//   原始密钥类字段出现即逐字段点名恒挡,不靠事后脱敏补救;
//   未登记字段同样点名,不默认放行。
// - 包头三齐+范围对版:exportId+主体+申请证据+格式+时间范围
//   缺一不采信;记录须在范围内、逐笔带证据引用、id 不重复,
//   声明笔数/逐节笔数须与实数全等,空包恒不通过。
// - 指纹对版:包头+逐笔排序后全字段 FNV-1a 轻哈希(明标不冒充
//   密码学签名);改包不改声明指纹即对不上,未声明指纹恒挡。
// - 导出包有有效期:恰到/过了 expiresAt 即过期恒挡,不开永久
//   下载口子;记录数超上限(可配)挡下分包另账,不截断冒充全量。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 导出节登记:只许这五节出包,节外记录逐笔点名。 */
export const MEMBERSHIP_EXPORT_SECTIONS = [
  'profile',
  'ledger',
  'invoice',
  'receipt',
  'switches',
] as const;
export type MembershipExportSection = (typeof MEMBERSHIP_EXPORT_SECTIONS)[number];

/** 导出格式登记:格式外直接不采信,不自创格式。 */
export const MEMBERSHIP_EXPORT_FORMATS = ['json', 'csv'] as const;
export type MembershipExportFormat = (typeof MEMBERSHIP_EXPORT_FORMATS)[number];

/**
 * 字段白名单:只有登记字段可出包。金额/价格字段不在白名单内
 * (price=null 未定价,导出不带金额),凭证类字段见恒禁清单。
 */
export const MEMBERSHIP_EXPORT_ALLOWED_FIELDS = [
  'recordId',
  'userId',
  'section',
  'kind',
  'tier',
  'at',
  'evidenceRef',
  'status',
] as const;
export type MembershipExportField = (typeof MEMBERSHIP_EXPORT_ALLOWED_FIELDS)[number];

/** 敏感字段恒禁:出现即挡,不脱敏后放行、不静默剔除。 */
export const MEMBERSHIP_EXPORT_FORBIDDEN_FIELDS = [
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

/** 导出包内一笔记录(只记证据引用,不记金额、不带敏感字段)。 */
export interface MembershipExportRecord {
  recordId: string;
  userId: string;
  section: MembershipExportSection;
  kind: string;
  tier: MembershipTier;
  at: string;
  evidenceRef?: string | null;
  status?: string | null;
  /** 本笔实际带出的字段名清单;须全在白名单内且不含恒禁字段。 */
  fields: readonly string[];
}

/** 导出包表头:主体/申请证据/格式/范围/有效期/声明数/声明指纹。 */
export interface MembershipExportPackage {
  exportId: string;
  /** 导出主体:包内每笔 userId 须与此全等。 */
  userId: string;
  /** user=本人申请;user-ai=用户 AI 代本人申请,同一权限。 */
  requestedBy?: 'user' | 'user-ai';
  format: MembershipExportFormat;
  /** 时间范围 [rangeStart, rangeEnd),记录须落在其内。 */
  rangeStart: string;
  rangeEnd: string;
  requestedAt: string;
  /** 包有效期必填;恰到/过了即过期。 */
  expiresAt?: string | null;
  /** 申请证据引用(本人确认等);无证据不采信。 */
  evidenceRef?: string | null;
  declaredTotal?: number | null;
  declaredBySection?: Partial<Record<MembershipExportSection, number>> | null;
  declaredFingerprint?: string | null;
  records: readonly MembershipExportRecord[];
}

export interface MembershipExportConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,备包/断言直接抛。 */
  enabled?: boolean;
  /** 单包记录上限(可配,数值不写死;默认只是口径起点)。 */
  maxRecords?: number;
}

export interface MembershipExportEvaluation {
  exportId: string;
  userId: string;
  format: MembershipExportFormat | null;
  total: number;
  bySection: Record<MembershipExportSection, number>;
  byTier: Record<MembershipTier, number>;
  /** 混入的他人记录逐笔点名,跨用户泄漏恒挡。 */
  foreignRecordIds: string[];
  /** 带恒禁敏感字段的记录逐笔点名。 */
  forbiddenFieldRecordIds: string[];
  /** 带白名单外字段的记录逐笔点名。 */
  unlistedFieldRecordIds: string[];
  /** 用户 AI 代申请如实标,不另开权限。 */
  requestedByUserAi: boolean;
  samePermissionForUserAndAi: true;
  /** 包是否已过期;无有效期恒 true(不开永久口子)。 */
  expired: boolean;
  problems: string[];
  /** 备齐只代表口径备齐,不代表已生成文件/已交付用户。 */
  exportReady: boolean;
  /** 导出金额不计算:未定价 price=null。 */
  exportAmount: null;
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

function emptyBySection(): Record<MembershipExportSection, number> {
  return { profile: 0, ledger: 0, invoice: 0, receipt: 0, switches: 0 };
}

function emptyByTier(): Record<MembershipTier, number> {
  return { free: 0, entry: 0, mid: 0, high: 0 };
}

/**
 * 导出包指纹:包头+逐笔按 recordId 排序后全字段 FNV-1a 轻哈希
 * (明标不冒充密码学签名)。改任一笔/包头字段指纹即变。
 */
export function computeMembershipExportFingerprint(
  pkg: MembershipExportPackage,
): string {
  const head = [
    pkg.exportId,
    pkg.userId,
    pkg.requestedBy ?? 'user',
    pkg.format,
    pkg.rangeStart,
    pkg.rangeEnd,
    pkg.requestedAt,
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
 * 导出包判定(只读):包头三齐、格式登记、范围合法、逐笔本人/
 * 证据/范围/字段白名单与恒禁、声明数对版、指纹对版、有效期、
 * 记录上限逐项核;任一不过逐项点名、exportReady 恒 false。
 * 空包恒不通过。now 未注入时以 requestedAt 判过期,不垫新鲜。
 */
export function evaluateMembershipExport(
  pkg: MembershipExportPackage,
  config: MembershipExportConfig = {},
  now?: string,
): MembershipExportEvaluation {
  const problems: string[] = [];
  const bySection = emptyBySection();
  const byTier = emptyByTier();
  const foreignRecordIds: string[] = [];
  const forbiddenFieldRecordIds: string[] = [];
  const unlistedFieldRecordIds: string[] = [];

  if (!pkg.exportId) problems.push('missing-export-id');
  if (!pkg.userId) problems.push('missing-user-id');
  if (!pkg.evidenceRef) problems.push('missing-evidence');
  const formatOk = (MEMBERSHIP_EXPORT_FORMATS as readonly string[]).includes(pkg.format);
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
    // 范围未走完就导出:如实标未完,不拿半截范围冒充全量。
    problems.push('range-not-complete');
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
    problems.push('export-expired');
  } else {
    expired = false;
  }

  const maxRecords = config.maxRecords ?? 1000;
  if (!Number.isInteger(maxRecords) || maxRecords <= 0) {
    problems.push('bad-max-records');
  } else if (pkg.records.length > maxRecords) {
    problems.push(`over-max-records:${pkg.records.length}>${maxRecords}`);
  }
  if (pkg.records.length === 0) problems.push('empty-export');

  const seen = new Set<string>();
  const allowed = new Set<string>(MEMBERSHIP_EXPORT_ALLOWED_FIELDS);
  const forbidden = new Set<string>(MEMBERSHIP_EXPORT_FORBIDDEN_FIELDS);
  for (const r of pkg.records) {
    if (!r.recordId) {
      problems.push('missing-record-id');
      continue;
    }
    if (seen.has(r.recordId)) problems.push(`duplicate-record:${r.recordId}`);
    seen.add(r.recordId);
    if (r.userId !== pkg.userId) {
      foreignRecordIds.push(r.recordId);
      problems.push(`foreign-record:${r.recordId}`);
    }
    if (!(MEMBERSHIP_EXPORT_SECTIONS as readonly string[]).includes(r.section)) {
      problems.push(`unknown-section:${r.recordId}:${String(r.section)}`);
    } else {
      bySection[r.section] += 1;
    }
    if (!MEMBERSHIP_TIERS.includes(r.tier)) {
      problems.push(`unknown-tier:${r.recordId}:${String(r.tier)}`);
    } else {
      byTier[r.tier] += 1;
    }
    if (!r.kind) problems.push(`missing-kind:${r.recordId}`);
    if (!r.evidenceRef) problems.push(`missing-record-evidence:${r.recordId}`);
    const at = parseTime(r.at);
    if (at === null) {
      problems.push(`bad-record-at:${r.recordId}`);
    } else {
      if (rangeStart !== null && at < rangeStart) problems.push(`record-before-range:${r.recordId}`);
      if (rangeEnd !== null && at >= rangeEnd) problems.push(`record-after-range:${r.recordId}`);
      if (requestedAt !== null && at > requestedAt) problems.push(`record-in-future:${r.recordId}`);
    }
    if (!r.fields || r.fields.length === 0) {
      problems.push(`missing-fields:${r.recordId}`);
    } else {
      let hasForbidden = false;
      let hasUnlisted = false;
      for (const f of r.fields) {
        if (forbidden.has(f)) {
          hasForbidden = true;
          problems.push(`forbidden-field:${r.recordId}:${f}`);
        } else if (!allowed.has(f)) {
          hasUnlisted = true;
          problems.push(`unlisted-field:${r.recordId}:${f}`);
        }
      }
      if (hasForbidden) forbiddenFieldRecordIds.push(r.recordId);
      if (hasUnlisted) unlistedFieldRecordIds.push(r.recordId);
    }
  }

  if (pkg.declaredTotal === null || pkg.declaredTotal === undefined) {
    problems.push('missing-declared-total');
  } else if (pkg.declaredTotal !== pkg.records.length) {
    problems.push(`declared-total-mismatch:${pkg.declaredTotal}!=${pkg.records.length}`);
  }
  if (pkg.declaredBySection) {
    for (const section of MEMBERSHIP_EXPORT_SECTIONS) {
      const declared = pkg.declaredBySection[section];
      if (declared !== undefined && declared !== bySection[section]) {
        problems.push(`declared-section-mismatch:${section}:${declared}!=${bySection[section]}`);
      }
    }
  }
  if (!pkg.declaredFingerprint) {
    problems.push('missing-declared-fingerprint');
  } else if (pkg.declaredFingerprint !== computeMembershipExportFingerprint(pkg)) {
    problems.push('fingerprint-mismatch');
  }

  const enabled = config.enabled === true;
  return {
    exportId: pkg.exportId,
    userId: pkg.userId,
    format: formatOk ? pkg.format : null,
    total: pkg.records.length,
    bySection,
    byTier,
    foreignRecordIds,
    forbiddenFieldRecordIds,
    unlistedFieldRecordIds,
    requestedByUserAi: pkg.requestedBy === 'user-ai',
    samePermissionForUserAndAi: true,
    expired,
    problems,
    exportReady: enabled && problems.length === 0,
    exportAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 备包断言:开关关着直接抛;开着但判定不过逐项列挡因抛。
 * 断言过只代表口径备齐,不代表已生成文件/已交付/已收费。
 */
export function assertMembershipExportReady(
  pkg: MembershipExportPackage,
  config: MembershipExportConfig = {},
  now?: string,
): MembershipExportEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership export disabled (fail-closed)');
  }
  const ev = evaluateMembershipExport(pkg, config, now);
  if (!ev.exportReady) {
    throw new Error(`membership export not ready: ${ev.problems.join(', ')}`);
  }
  return ev;
}
