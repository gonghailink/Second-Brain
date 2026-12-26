// 意义引擎总线会员证据包片 · 新功能(liudi-new-s6w100-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员证据整包封存交接口径模型,不真收费、不碰 D1、不部署、
//   不真打包/真发送任何用户资料。包备齐≠已送达≠已验收≠已
//   收费≠已开通售卖,金额不出现不计算,price=null 未定价。
// - 与证据/快照/账本片分工:证据片管一条声明绑哪件证据,快照管
//   时点定格,账本管逐笔流水;本片管整包本身——按用途必备章节
//   齐不齐、清单逐件摘要字节对不对版、封存与独立核验分不分开、
//   交接对象与留存写没写明。用户权限=用户 AI 权限,同一会员
//   记录同一开关,包里一户不另开 AI 件双计。
// - 章节硬门:章节只认登记十类,按用途必备章节缺一逐章点名恒
//   不通过;未知章节逐件点名,不拿多余章节冒充必备章节。
// - 清单对版:逐件引用+64 位十六进制摘要+字节数+采集人+采集
//   时刻+来源引用六齐;采集不得晚于封存、不得在未来;同一摘
//   要被不同件复用逐件点名,不一份文件冒充多件;声明件数/总
//   字节/逐章数须与逐件重算全等;指纹含表头+逐件排序全字段
//   (FNV-1a 轻哈希,明标不冒充密码学签名),改任一件不改声明
//   指纹即对不上。空包恒不通过,超件数/总字节上限(可配)挡下。
// - 封存核验分开:组包人/封存人/核验人三席登记,核验人不得是
//   组包人也不得是封存人,核验须证据且不早于封存;自组自封
//   自验不采信。运营代组须批准证据。
// - 敏感与脱敏:恒禁字段(凭证/密钥/支付工具/金额等)出现逐件
//   点名恒挡,不脱敏后放行;标含敏感的件须脱敏引用与脱敏后摘
//   要双齐,缺一不采信,不把原文塞进包里假装已脱敏。
// - 交接留存:收件方登记必填,留存截止必填且晚于封存,过期包
//   恒不通过,法律保留须证据;声称已送达/已验收直接点名恒挡,
//   送达回执与验收另账,不在本包里自报。替代旧包须旧包引用
//   与替代理由双齐,版本号只进不退由调用方对版声明。
// - 覆盖不垫数:应覆盖户数调用方注入,未注入/为零覆盖率恒
//   null;要求全覆盖时户数不满或分母缺失恒不通过。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

/** 证据包用途登记:用途外不自创。 */
export const MEMBERSHIP_PACKAGE_PURPOSES = [
  'acceptance',
  'audit',
  'dispute',
  'migration',
  'rollback',
  'handover',
] as const;
export type MembershipPackagePurpose =
  (typeof MEMBERSHIP_PACKAGE_PURPOSES)[number];

/** 包章节登记:章节外不自创。 */
export const MEMBERSHIP_PACKAGE_SECTIONS = [
  'cover',
  'snapshot',
  'ledger-excerpt',
  'switch-audit',
  'entitlement',
  'consent',
  'approval',
  'verification',
  'redaction-log',
  'manifest',
] as const;
export type MembershipPackageSection =
  (typeof MEMBERSHIP_PACKAGE_SECTIONS)[number];

/** 按用途必备章节:缺一逐章点名,多余章节不冒充必备。 */
export const MEMBERSHIP_PACKAGE_REQUIRED_SECTIONS: Record<
  MembershipPackagePurpose,
  readonly MembershipPackageSection[]
> = {
  acceptance: ['cover', 'snapshot', 'verification', 'manifest'],
  audit: ['cover', 'snapshot', 'ledger-excerpt', 'switch-audit', 'manifest'],
  dispute: ['cover', 'entitlement', 'consent', 'ledger-excerpt', 'manifest'],
  migration: ['cover', 'snapshot', 'approval', 'verification', 'manifest'],
  rollback: ['cover', 'snapshot', 'approval', 'manifest'],
  handover: ['cover', 'manifest', 'verification'],
};

/** 收件方登记:日常交接不把掌舵人当收件席刷屏。 */
export const MEMBERSHIP_PACKAGE_RECIPIENTS = [
  'commander',
  'liudi',
  'auditor',
  'operator',
] as const;
export type MembershipPackageRecipient =
  (typeof MEMBERSHIP_PACKAGE_RECIPIENTS)[number];

/** 组包方登记:本人/用户 AI 同一权限;运营代组须批准证据。 */
export const MEMBERSHIP_PACKAGE_ASSEMBLERS = [
  'user',
  'user-ai',
  'operator',
] as const;
export type MembershipPackageAssembler =
  (typeof MEMBERSHIP_PACKAGE_ASSEMBLERS)[number];

/** 恒禁字段:包里只记引用/摘要/字节,不带凭证与支付工具。 */
export const MEMBERSHIP_PACKAGE_FORBIDDEN_FIELDS = [
  'credential',
  'password',
  'apiKey',
  'accessToken',
  'paymentMethod',
  'cardNumber',
  'bankAccount',
  'amount',
  'price',
] as const;

/** 包内逐件:清单一行,一件一摘要不复用冒充。 */
export interface MembershipPackageItem {
  itemId: string;
  section: MembershipPackageSection;
  /** 件引用(路径/对象引用):只记引用不塞原文。 */
  itemRef?: string | null;
  /** 64 位十六进制摘要:坏形逐件点名。 */
  sha256?: string | null;
  bytes?: number | null;
  capturedAt?: string | null;
  capturedBy?: string | null;
  sourceRef?: string | null;
  /** 覆盖户数:逐件声明,包级取最大值对覆盖分母,不逐件相加双计。 */
  userCount?: number | null;
  containsSensitive?: boolean;
  redactionRef?: string | null;
  redactedSha256?: string | null;
  [key: string]: unknown;
}

/** 包表头:用途/版本/组包封存核验/收件/留存/声明数/指纹。 */
export interface MembershipPackage {
  packageId: string;
  purpose?: MembershipPackagePurpose;
  version?: number | null;
  assembledBy?: MembershipPackageAssembler;
  assemblerId?: string | null;
  operatorApprovalRef?: string | null;
  assembledAt?: string | null;
  sealerId?: string | null;
  sealedAt?: string | null;
  verifierId?: string | null;
  verifiedAt?: string | null;
  verifiedRef?: string | null;
  recipient?: MembershipPackageRecipient;
  retentionUntil?: string | null;
  legalHold?: boolean;
  legalHoldRef?: string | null;
  /** 替代旧包:旧包引用与理由双齐,缺一不采信。 */
  supersedesRef?: string | null;
  supersedeReason?: string | null;
  /** 声称已送达/已验收:恒挡,回执与验收另账不自报。 */
  claimedDeliveredAt?: string | null;
  claimedAcceptedAt?: string | null;
  declaredItemCount?: number | null;
  declaredTotalBytes?: number | null;
  declaredBySection?: Partial<Record<MembershipPackageSection, number>> | null;
  declaredFingerprint?: string | null;
  items: readonly MembershipPackageItem[];
}

export interface MembershipPackageConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,断言直接抛。 */
  enabled?: boolean;
  maxItems?: number;
  maxTotalBytes?: number;
  /** 应覆盖户数(调用方注入):未注入覆盖率恒 null 不垫数。 */
  expectedUsers?: number | null;
  requireFullCoverage?: boolean;
}

export interface MembershipPackageEvaluation {
  packageId: string;
  itemCount: number;
  totalBytes: number;
  bySection: Record<MembershipPackageSection, number>;
  missingSections: MembershipPackageSection[];
  /** 覆盖率:分母未注入/为零恒 null,不垫 100%。 */
  coverage: number | null;
  coveredUsers: number | null;
  duplicateItemIds: string[];
  reusedDigestItemIds: string[];
  forbiddenFieldItemIds: string[];
  assembledByUserAi: boolean;
  sameRecordForUserAndAi: true;
  retentionExpired: boolean;
  problems: string[];
  /** 备齐只代表口径备齐,不代表已送达/已验收/已收费。 */
  packageReady: boolean;
  packageAmount: null;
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

function isSha256(value: string | null | undefined): boolean {
  return typeof value === 'string' && /^[0-9a-f]{64}$/i.test(value);
}

function emptyBySection(): Record<MembershipPackageSection, number> {
  return {
    cover: 0,
    snapshot: 0,
    'ledger-excerpt': 0,
    'switch-audit': 0,
    entitlement: 0,
    consent: 0,
    approval: 0,
    verification: 0,
    'redaction-log': 0,
    manifest: 0,
  };
}

/**
 * 包指纹:表头+逐件按 itemId 排序后全字段 FNV-1a 轻哈希
 * (明标不冒充密码学签名)。改任一件/表头字段指纹即变。
 */
export function computeMembershipPackageFingerprint(
  pkg: MembershipPackage,
): string {
  const head = [
    pkg.packageId,
    pkg.purpose ?? '',
    pkg.version === null || pkg.version === undefined ? '' : String(pkg.version),
    pkg.assembledBy ?? 'user',
    pkg.assemblerId ?? '',
    pkg.operatorApprovalRef ?? '',
    pkg.assembledAt ?? '',
    pkg.sealerId ?? '',
    pkg.sealedAt ?? '',
    pkg.verifierId ?? '',
    pkg.verifiedAt ?? '',
    pkg.verifiedRef ?? '',
    pkg.recipient ?? '',
    pkg.retentionUntil ?? '',
    pkg.legalHold === true ? 'legal-hold' : 'no-legal-hold',
    pkg.legalHoldRef ?? '',
    pkg.supersedesRef ?? '',
    pkg.supersedeReason ?? '',
  ].join('|');
  const body = [...pkg.items]
    .sort((a, b) => (a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0))
    .map((i) =>
      [
        i.itemId,
        i.section,
        i.itemRef ?? '',
        (i.sha256 ?? '').toLowerCase(),
        i.bytes === null || i.bytes === undefined ? '' : String(i.bytes),
        i.capturedAt ?? '',
        i.capturedBy ?? '',
        i.sourceRef ?? '',
        i.userCount === null || i.userCount === undefined
          ? ''
          : String(i.userCount),
        i.containsSensitive === true ? 'sensitive' : 'plain',
        i.redactionRef ?? '',
        (i.redactedSha256 ?? '').toLowerCase(),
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
 * 证据包判定(只读):用途/必备章节、组包封存核验三席、收件、
 * 留存、替代旧包、逐件六齐/摘要复用/恒禁字段/敏感脱敏、覆盖
 * 对账、声明数对版、指纹对版、件数与总字节上限逐项核;任一
 * 不过逐项点名、packageReady 恒 false。空包恒不通过。
 * now 未注入时以 sealedAt 判留存/未来。
 */
export function evaluateMembershipPackage(
  pkg: MembershipPackage,
  config: MembershipPackageConfig = {},
  now?: string,
): MembershipPackageEvaluation {
  const problems: string[] = [];
  const bySection = emptyBySection();
  const duplicateItemIds: string[] = [];
  const reusedDigestItemIds: string[] = [];
  const forbiddenFieldItemIds: string[] = [];

  if (!pkg.packageId) problems.push('missing-package-id');
  const purposeOk =
    !!pkg.purpose &&
    (MEMBERSHIP_PACKAGE_PURPOSES as readonly string[]).includes(pkg.purpose);
  if (!pkg.purpose) {
    problems.push('missing-purpose');
  } else if (!purposeOk) {
    problems.push(`unknown-purpose:${String(pkg.purpose)}`);
  }
  if (
    pkg.version === null ||
    pkg.version === undefined ||
    !Number.isInteger(pkg.version) ||
    pkg.version <= 0
  ) {
    problems.push('bad-version');
  }
  const assembledBy = pkg.assembledBy ?? 'user';
  if (!(MEMBERSHIP_PACKAGE_ASSEMBLERS as readonly string[]).includes(assembledBy)) {
    problems.push(`unknown-assembler:${String(assembledBy)}`);
  }
  if (assembledBy === 'operator' && !pkg.operatorApprovalRef) {
    problems.push('operator-without-approval');
  }
  if (!pkg.assemblerId) problems.push('missing-assembler-id');
  if (!pkg.sealerId) problems.push('missing-sealer-id');
  if (!pkg.recipient) {
    problems.push('missing-recipient');
  } else if (
    !(MEMBERSHIP_PACKAGE_RECIPIENTS as readonly string[]).includes(pkg.recipient)
  ) {
    problems.push(`unknown-recipient:${String(pkg.recipient)}`);
  }
  if (pkg.claimedDeliveredAt) problems.push('claimed-delivered-in-package');
  if (pkg.claimedAcceptedAt) problems.push('claimed-accepted-in-package');
  if (
    (pkg.supersedesRef && !pkg.supersedeReason) ||
    (!pkg.supersedesRef && pkg.supersedeReason)
  ) {
    problems.push('supersede-incomplete');
  }
  if (pkg.supersedesRef && pkg.supersedesRef === pkg.packageId) {
    problems.push('supersedes-self');
  }

  const assembledAt = parseTime(pkg.assembledAt);
  const sealedAt = parseTime(pkg.sealedAt);
  if (!pkg.assembledAt) {
    problems.push('missing-assembled-at');
  } else if (assembledAt === null) {
    problems.push('bad-assembled-at');
  }
  if (!pkg.sealedAt) {
    problems.push('missing-sealed-at');
  } else if (sealedAt === null) {
    problems.push('bad-sealed-at');
  }
  if (assembledAt !== null && sealedAt !== null && sealedAt < assembledAt) {
    problems.push('sealed-before-assembled');
  }
  const nowMs = parseTime(now) ?? sealedAt;
  if (now !== undefined && parseTime(now) === null) problems.push('bad-now');
  if (sealedAt !== null && nowMs !== null && sealedAt > nowMs) {
    problems.push('sealed-in-future');
  }

  // 独立核验:核验人不得是组包人/封存人,须证据且不早于封存。
  if (!pkg.verifierId) problems.push('missing-verifier');
  if (!pkg.verifiedRef) problems.push('missing-verified-evidence');
  const verifiedAt = parseTime(pkg.verifiedAt);
  if (!pkg.verifiedAt) {
    problems.push('missing-verified-at');
  } else if (verifiedAt === null) {
    problems.push('bad-verified-at');
  } else if (sealedAt !== null && verifiedAt < sealedAt) {
    problems.push('verified-before-sealed');
  }
  if (pkg.verifierId && pkg.assemblerId && pkg.verifierId === pkg.assemblerId) {
    problems.push('verifier-is-assembler');
  }
  if (pkg.verifierId && pkg.sealerId && pkg.verifierId === pkg.sealerId) {
    problems.push('verifier-is-sealer');
  }

  // 留存硬门:无留存/坏留存恒判过期;法律保留须证据。
  const retentionUntil = parseTime(pkg.retentionUntil);
  let retentionExpired = true;
  if (!pkg.retentionUntil) {
    problems.push('missing-retention-until');
  } else if (retentionUntil === null) {
    problems.push('bad-retention-until');
  } else if (sealedAt !== null && retentionUntil <= sealedAt) {
    problems.push('retention-not-after-sealed');
  } else if (nowMs !== null && nowMs >= retentionUntil) {
    problems.push('retention-expired');
  } else {
    retentionExpired = false;
  }
  if (pkg.legalHold === true && !pkg.legalHoldRef) {
    problems.push('legal-hold-without-evidence');
  }

  const maxItems = config.maxItems ?? 500;
  if (!Number.isInteger(maxItems) || maxItems <= 0) {
    problems.push('bad-max-items');
  } else if (pkg.items.length > maxItems) {
    problems.push(`over-max-items:${pkg.items.length}>${maxItems}`);
  }
  if (pkg.items.length === 0) problems.push('empty-package');

  const sensitiveItemIds: string[] = [];
  const seenIds = new Set<string>();
  const seenDigests = new Map<string, string>();
  let totalBytes = 0;
  let coveredUsers: number | null = null;
  for (const item of pkg.items) {
    if (!item.itemId) {
      problems.push('missing-item-id');
      continue;
    }
    if (seenIds.has(item.itemId)) duplicateItemIds.push(item.itemId);
    seenIds.add(item.itemId);
    const sectionOk = (MEMBERSHIP_PACKAGE_SECTIONS as readonly string[]).includes(
      item.section,
    );
    if (!sectionOk) {
      problems.push(`unknown-section:${item.itemId}:${String(item.section)}`);
    } else {
      bySection[item.section] += 1;
    }
    if (!item.itemRef) problems.push(`missing-item-ref:${item.itemId}`);
    if (!isSha256(item.sha256)) {
      problems.push(`bad-sha256:${item.itemId}`);
    } else {
      const digest = (item.sha256 as string).toLowerCase();
      const prior = seenDigests.get(digest);
      if (prior) reusedDigestItemIds.push(item.itemId);
      seenDigests.set(digest, item.itemId);
    }
    if (
      item.bytes === null ||
      item.bytes === undefined ||
      !Number.isInteger(item.bytes) ||
      item.bytes <= 0
    ) {
      problems.push(`bad-bytes:${item.itemId}`);
    } else {
      totalBytes += item.bytes;
    }
    if (!item.capturedBy) problems.push(`missing-captured-by:${item.itemId}`);
    if (!item.sourceRef) problems.push(`missing-source-ref:${item.itemId}`);
    const capturedAt = parseTime(item.capturedAt);
    if (!item.capturedAt) {
      problems.push(`missing-captured-at:${item.itemId}`);
    } else if (capturedAt === null) {
      problems.push(`bad-captured-at:${item.itemId}`);
    } else {
      if (sealedAt !== null && capturedAt > sealedAt) {
        problems.push(`captured-after-sealed:${item.itemId}`);
      }
      if (nowMs !== null && capturedAt > nowMs) {
        problems.push(`captured-in-future:${item.itemId}`);
      }
    }
    if (item.userCount !== null && item.userCount !== undefined) {
      if (!Number.isInteger(item.userCount) || item.userCount < 0) {
        problems.push(`bad-user-count:${item.itemId}`);
      } else if (coveredUsers === null || item.userCount > coveredUsers) {
        coveredUsers = item.userCount;
      }
    }
    const forbidden = MEMBERSHIP_PACKAGE_FORBIDDEN_FIELDS.filter(
      (f) => item[f] !== undefined && item[f] !== null,
    );
    if (forbidden.length > 0) {
      forbiddenFieldItemIds.push(item.itemId);
      problems.push(`forbidden-fields:${item.itemId}:${forbidden.join(',')}`);
    }
    if (item.containsSensitive === true) {
      if (!item.redactionRef) {
        problems.push(`sensitive-without-redaction:${item.itemId}`);
      }
      if (!isSha256(item.redactedSha256)) {
        problems.push(`sensitive-without-redacted-sha256:${item.itemId}`);
      } else if (
        isSha256(item.sha256) &&
        (item.redactedSha256 as string).toLowerCase() ===
          (item.sha256 as string).toLowerCase()
      ) {
        problems.push(`redacted-sha256-same-as-original:${item.itemId}`);
      }
      sensitiveItemIds.push(item.itemId);
    }
  }
  if (duplicateItemIds.length > 0) {
    problems.push(`duplicate-items:${duplicateItemIds.join(',')}`);
  }
  if (reusedDigestItemIds.length > 0) {
    problems.push(`reused-digest:${reusedDigestItemIds.join(',')}`);
  }
  if (sensitiveItemIds.length > 0 && bySection['redaction-log'] === 0) {
    // 脱敏日志缺失在必备章节外另行点名,不等用途要求才报。
    problems.push(
      `sensitive-without-redaction-log:${sensitiveItemIds.join(',')}`,
    );
  }

  const maxTotalBytes = config.maxTotalBytes ?? 104857600;
  if (!Number.isInteger(maxTotalBytes) || maxTotalBytes <= 0) {
    problems.push('bad-max-total-bytes');
  } else if (totalBytes > maxTotalBytes) {
    problems.push(`over-max-total-bytes:${totalBytes}>${maxTotalBytes}`);
  }

  // 必备章节:按用途逐章点名,多余章节不冒充。
  const missingSections: MembershipPackageSection[] = [];
  if (purposeOk && pkg.purpose) {
    for (const section of MEMBERSHIP_PACKAGE_REQUIRED_SECTIONS[pkg.purpose]) {
      if (bySection[section] === 0) missingSections.push(section);
    }
    if (missingSections.length > 0) {
      problems.push(`missing-sections:${missingSections.join(',')}`);
    }
  }

  // 覆盖对账:分母未注入/为零覆盖率恒 null;要求全覆盖不满恒挡。
  const expected = config.expectedUsers;
  let coverage: number | null = null;
  if (expected !== null && expected !== undefined) {
    if (!Number.isInteger(expected) || expected <= 0) {
      problems.push('bad-expected-users');
    } else if (coveredUsers !== null) {
      coverage = coveredUsers / expected;
      if (coveredUsers > expected) {
        problems.push(`covered-over-expected:${coveredUsers}>${expected}`);
      }
    }
  }
  if (config.requireFullCoverage === true) {
    if (coverage === null) {
      problems.push('full-coverage-denominator-missing');
    } else if (coverage < 1) {
      problems.push(
        `coverage-incomplete:${String(coveredUsers)}/${String(expected)}`,
      );
    }
  }

  if (pkg.declaredItemCount === null || pkg.declaredItemCount === undefined) {
    problems.push('missing-declared-item-count');
  } else if (pkg.declaredItemCount !== pkg.items.length) {
    problems.push(
      `declared-item-count-mismatch:${pkg.declaredItemCount}!=${pkg.items.length}`,
    );
  }
  if (pkg.declaredTotalBytes === null || pkg.declaredTotalBytes === undefined) {
    problems.push('missing-declared-total-bytes');
  } else if (pkg.declaredTotalBytes !== totalBytes) {
    problems.push(
      `declared-total-bytes-mismatch:${pkg.declaredTotalBytes}!=${totalBytes}`,
    );
  }
  if (!pkg.declaredBySection) {
    problems.push('missing-declared-by-section');
  } else {
    for (const section of MEMBERSHIP_PACKAGE_SECTIONS) {
      const declared = pkg.declaredBySection[section];
      if (declared === undefined) {
        problems.push(`missing-declared-section:${section}`);
      } else if (declared !== bySection[section]) {
        problems.push(
          `declared-section-mismatch:${section}:${declared}!=${bySection[section]}`,
        );
      }
    }
  }
  if (!pkg.declaredFingerprint) {
    problems.push('missing-declared-fingerprint');
  } else if (pkg.declaredFingerprint !== computeMembershipPackageFingerprint(pkg)) {
    problems.push('fingerprint-mismatch');
  }

  const packageReady = config.enabled === true && problems.length === 0;
  return {
    packageId: pkg.packageId,
    itemCount: pkg.items.length,
    totalBytes,
    bySection,
    missingSections,
    coverage,
    coveredUsers,
    duplicateItemIds,
    reusedDigestItemIds,
    forbiddenFieldItemIds,
    assembledByUserAi: assembledBy === 'user-ai',
    sameRecordForUserAndAi: true,
    retentionExpired,
    problems,
    packageReady,
    packageAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 断言证据包备齐:默认关直接抛;开着但有挡因逐项列明抛。 */
export function assertMembershipPackageReady(
  pkg: MembershipPackage,
  config: MembershipPackageConfig = {},
  now?: string,
): MembershipPackageEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership package disabled (fail-closed)');
  }
  const ev = evaluateMembershipPackage(pkg, config, now);
  if (!ev.packageReady) {
    throw new Error(`membership package not ready: ${ev.problems.join('; ')}`);
  }
  return ev;
}
