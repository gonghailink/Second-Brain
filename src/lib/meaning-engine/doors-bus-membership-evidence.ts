// 意义引擎总线会员证据片 · 新功能(liudi-new-s6w99-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员声明的证据包口径模型,不真收费、不碰 D1、不部署、不真抓
//   任何用户状态、不真调取任何凭证。证据备齐≠已收费≠已开通
//   售卖≠声明已被验收,金额不出现不计算,price=null 未定价。
// - 与快照/对差/账本/审计片分工:快照管时点定格,对差管两照
//   变化,账本管逐笔流水,审计管抽样对账;本片管一条会员声明
//   (档位/状态/开关/权益)凭什么成立——每条声明须绑证据件,
//   证据种类须与声明对版,无证据的声明逐条点名恒不通过,不拿
//   声明本身当证据、不拿总数相等掩盖逐条缺证。用户权限=用户
//   AI 权限,同一会员记录同一开关,一户声明不另开 AI 行双计。
// - 证据件硬门:种类只认登记八类,来源引用+采集人+采集时刻+
//   64 位十六进制摘要四齐;采集不得在未来、不得晚于组包,过
//   新鲜窗(可配)的陈旧证据逐件点名,留存到期逐件点名;同一
//   摘要被不同证据件复用逐件点名,不一份证据冒充多份。
// - 独立核验:核验人不得是采集人、不得是组包人,须核验证据
//   且核验不早于采集;未核验证据逐件点名,不自采自验自组包。
// - 恒禁字段:证据声明字段里出现凭证/密钥/支付工具/金额等
//   恒禁名逐件点名恒挡,不脱敏后放行;声称已脱敏须脱敏引用
//   与原摘要双齐,缺一不采信。
// - 覆盖不垫数:应覆盖户数调用方注入,未注入/为零覆盖率恒
//   null;要求全覆盖时户数不满或分母缺失恒不通过,空包恒不
//   通过,不拿局部证据冒充全量证据。
// - 声明数对版:声明/证据/户数/已核验声明数须与逐条重算全
//   等,未声明恒挡、不等逐项点名;指纹含表头+逐声明逐证据件
//   排序全字段(FNV-1a 轻哈希,明标不冒充密码学签名),改任
//   一绑定不改声明指纹即对不上。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 证据包用途登记:用途外不自创。 */
export const MEMBERSHIP_EVIDENCE_PURPOSES = [
  'audit',
  'dispute',
  'migration',
  'rollback',
  'acceptance',
] as const;
export type MembershipEvidencePurpose =
  (typeof MEMBERSHIP_EVIDENCE_PURPOSES)[number];

/** 证据种类登记:种类外不自创。 */
export const MEMBERSHIP_EVIDENCE_KINDS = [
  'entitlement',
  'consent',
  'switch-change',
  'tier-change',
  'status-change',
  'identity-binding',
  'operator-approval',
  'legal-hold',
] as const;
export type MembershipEvidenceKind =
  (typeof MEMBERSHIP_EVIDENCE_KINDS)[number];

/** 会员声明种类登记:声明外不自创。 */
export const MEMBERSHIP_CLAIM_TYPES = [
  'tier',
  'status',
  'switch',
  'entitlement',
] as const;
export type MembershipClaimType = (typeof MEMBERSHIP_CLAIM_TYPES)[number];

/**
 * 声明种类可接受的证据种类:对版才算数,拿开关证据证档位、
 * 拿身份绑定证权益一律不采信。付费档声明另须 entitlement 件。
 */
export const MEMBERSHIP_CLAIM_EVIDENCE_KINDS: Record<
  MembershipClaimType,
  readonly MembershipEvidenceKind[]
> = {
  tier: ['tier-change', 'entitlement'],
  status: ['status-change'],
  switch: ['switch-change', 'consent'],
  entitlement: ['entitlement'],
};

/** 恒禁字段名:出现即挡,不脱敏后放行。 */
export const MEMBERSHIP_EVIDENCE_FORBIDDEN_FIELDS = [
  'credential',
  'apiKey',
  'password',
  'secret',
  'token',
  'paymentInstrument',
  'cardNumber',
  'amount',
  'price',
] as const;

/** 证据包表头:用途/组包/声明数/指纹。 */
export interface MembershipEvidenceHeader {
  bundleId: string;
  purpose: MembershipEvidencePurpose;
  assembledAt: string;
  evidenceRef?: string | null;
  /** 组包人;运营代组包须批准证据,不悄悄批量组包用户证据。 */
  assemblerId?: string | null;
  operatorApprovalRef?: string | null;
  declaredClaims?: number | null;
  declaredEvidenceItems?: number | null;
  declaredUsers?: number | null;
  declaredVerifiedClaims?: number | null;
  declaredFingerprint?: string | null;
}

/** 一件证据:种类/来源/采集/摘要/核验/留存/声明字段。 */
export interface MembershipEvidenceItem {
  evidenceId: string;
  kind: MembershipEvidenceKind;
  sourceRef?: string | null;
  capturedBy?: string | null;
  capturedAt: string;
  /** 64 位小写十六进制摘要;坏形逐件点名。 */
  digest?: string | null;
  verifiedBy?: string | null;
  verificationRef?: string | null;
  verifiedAt?: string | null;
  retentionUntil?: string | null;
  /** 证据内声明含有的字段名;恒禁名出现即挡。 */
  declaredFields?: string[] | null;
  /** 声称已脱敏须脱敏引用与原摘要双齐,缺一不采信。 */
  redacted?: boolean;
  redactionRef?: string | null;
  originalDigest?: string | null;
}

/** 一条会员声明:一户一行,绑证据件 id 列表。 */
export interface MembershipClaim {
  claimId: string;
  userId: string;
  claimType: MembershipClaimType;
  /** 声明值原样钉:档位名/状态名/on/off/权益引用。 */
  claimedValue: string;
  evidenceIds: string[];
}

export interface MembershipEvidenceConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,断言直接抛。 */
  enabled?: boolean;
  /** 应覆盖户数调用方注入;未注入覆盖率恒 null 不垫数。 */
  expectedUsers?: number | null;
  /** 要求全覆盖时户数不满/分母缺失恒不通过。 */
  requireFullCoverage?: boolean;
  /** 证据新鲜窗天数(可配,数值不写死;默认只是口径起点)。 */
  maxEvidenceAgeDays?: number;
  /** 单包声明/证据件上限(可配)。 */
  maxClaims?: number;
  maxEvidenceItems?: number;
}

export interface MembershipEvidenceEvaluation {
  bundleId: string;
  purpose: MembershipEvidencePurpose;
  totalClaims: number;
  totalEvidenceItems: number;
  totalUsers: number;
  /** 绑定证据全对版且全核验的声明逐条列。 */
  verifiedClaimIds: string[];
  /** 无证据/证据不对版/未核验的声明逐条点名。 */
  unprovenClaimIds: string[];
  /** 未被任何声明引用的证据件逐件点名,不凑数。 */
  orphanEvidenceIds: string[];
  /** 分母未注入/为零恒 null,不垫覆盖率。 */
  coverageRate: number | null;
  fingerprint: string;
  problems: string[];
  /** 证据备齐只代表口径对版,不代表已收费/已验收。 */
  evidenceReady: boolean;
  sameRecordForUserAndAi: true;
  evidenceAmount: null;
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

const DIGEST_RE = /^[0-9a-f]{64}$/;

/**
 * 证据包指纹:表头+逐声明逐证据件排序全字段 FNV-1a 轻哈希
 * (明标不冒充密码学签名)。改任一绑定/摘要/核验指纹即变,
 * 输入顺序无关。
 */
export function computeMembershipEvidenceFingerprint(
  header: MembershipEvidenceHeader,
  claims: MembershipClaim[],
  items: MembershipEvidenceItem[],
): string {
  const claimLines = [...claims]
    .sort((a, b) => a.claimId.localeCompare(b.claimId))
    .map((c) =>
      [
        c.claimId,
        c.userId,
        c.claimType,
        c.claimedValue,
        [...c.evidenceIds].sort().join('+'),
      ].join('|'),
    );
  const itemLines = [...items]
    .sort((a, b) => a.evidenceId.localeCompare(b.evidenceId))
    .map((i) =>
      [
        i.evidenceId,
        i.kind,
        i.sourceRef ?? '',
        i.capturedBy ?? '',
        i.capturedAt,
        i.digest ?? '',
        i.verifiedBy ?? '',
        i.verificationRef ?? '',
        i.verifiedAt ?? '',
        i.retentionUntil ?? '',
        [...(i.declaredFields ?? [])].sort().join('+'),
        i.redacted ? 'redacted' : '',
        i.redactionRef ?? '',
        i.originalDigest ?? '',
      ].join('|'),
    );
  const payload = [
    header.bundleId,
    header.purpose,
    header.assembledAt,
    header.evidenceRef ?? '',
    header.assemblerId ?? '',
    ...claimLines,
    ...itemLines,
  ].join('\n');
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * 证据包判定(只读):表头/用途/运营批准、逐件种类来源采集摘要
 * 新鲜留存恒禁脱敏、独立核验、逐声明绑定对版与付费档权益件、
 * 孤儿证据、覆盖分母、声明数对版、指纹对版、单包上限逐项核;
 * 任一不过逐项点名、evidenceReady 恒 false。空包恒不通过。
 * now 未注入时以 assembledAt 判未来与留存。
 */
export function evaluateMembershipEvidence(
  header: MembershipEvidenceHeader,
  claims: MembershipClaim[],
  items: MembershipEvidenceItem[],
  config: MembershipEvidenceConfig = {},
  now?: string,
): MembershipEvidenceEvaluation {
  const problems: string[] = [];
  if (!header.bundleId) problems.push('missing-bundle-id');
  if (!(MEMBERSHIP_EVIDENCE_PURPOSES as readonly string[]).includes(header.purpose)) {
    problems.push(`unknown-purpose:${header.purpose}`);
  }
  if (!header.evidenceRef) problems.push('missing-evidence');
  if (!header.assemblerId) problems.push('missing-assembler-id');
  if (header.assemblerId === 'operator' && !header.operatorApprovalRef) {
    problems.push('operator-without-approval');
  }
  const assembledAt = parseTime(header.assembledAt);
  if (assembledAt === null) problems.push('bad-assembled-at');
  const nowMs = parseTime(now) ?? assembledAt;
  if (now !== undefined && parseTime(now) === null) problems.push('bad-now');
  if (assembledAt !== null && nowMs !== null && assembledAt > nowMs) {
    problems.push('assembled-in-future');
  }

  const maxClaims = config.maxClaims ?? 5000;
  const maxEvidenceItems = config.maxEvidenceItems ?? 20000;
  const maxAgeDays = config.maxEvidenceAgeDays ?? 90;
  if (!Number.isInteger(maxClaims) || maxClaims <= 0) problems.push('bad-max-claims');
  else if (claims.length > maxClaims) {
    problems.push(`over-max-claims:${claims.length}>${maxClaims}`);
  }
  if (!Number.isInteger(maxEvidenceItems) || maxEvidenceItems <= 0) {
    problems.push('bad-max-evidence-items');
  } else if (items.length > maxEvidenceItems) {
    problems.push(`over-max-evidence-items:${items.length}>${maxEvidenceItems}`);
  }
  if (!Number.isFinite(maxAgeDays) || maxAgeDays <= 0) {
    problems.push('bad-max-evidence-age-days');
  }
  if (claims.length === 0) problems.push('empty-claims');
  if (items.length === 0) problems.push('empty-evidence-items');

  // 逐件核:种类/来源/采集/摘要/新鲜/留存/恒禁/脱敏/独立核验。
  const itemById = new Map<string, MembershipEvidenceItem>();
  const duplicateItemIds: string[] = [];
  const digestOwners = new Map<string, string[]>();
  const verifiedItemIds = new Set<string>();
  for (const item of items) {
    if (!item.evidenceId) {
      problems.push('missing-evidence-id');
      continue;
    }
    if (itemById.has(item.evidenceId)) duplicateItemIds.push(item.evidenceId);
    else itemById.set(item.evidenceId, item);
    if (!(MEMBERSHIP_EVIDENCE_KINDS as readonly string[]).includes(item.kind)) {
      problems.push(`unknown-kind:${item.evidenceId}:${item.kind}`);
    }
    if (!item.sourceRef) problems.push(`missing-source:${item.evidenceId}`);
    if (!item.capturedBy) problems.push(`missing-captured-by:${item.evidenceId}`);
    const capturedAt = parseTime(item.capturedAt);
    if (capturedAt === null) {
      problems.push(`bad-captured-at:${item.evidenceId}`);
    } else {
      if (assembledAt !== null && capturedAt > assembledAt) {
        problems.push(`captured-after-assembled:${item.evidenceId}`);
      }
      if (nowMs !== null && capturedAt > nowMs) {
        problems.push(`captured-in-future:${item.evidenceId}`);
      }
      if (
        assembledAt !== null &&
        Number.isFinite(maxAgeDays) &&
        maxAgeDays > 0 &&
        assembledAt - capturedAt > maxAgeDays * 86_400_000
      ) {
        problems.push(`stale-evidence:${item.evidenceId}`);
      }
    }
    if (!item.digest || !DIGEST_RE.test(item.digest)) {
      problems.push(`bad-digest:${item.evidenceId}`);
    } else {
      const owners = digestOwners.get(item.digest) ?? [];
      owners.push(item.evidenceId);
      digestOwners.set(item.digest, owners);
    }
    const retentionUntil = parseTime(item.retentionUntil);
    if (!item.retentionUntil) {
      problems.push(`missing-retention:${item.evidenceId}`);
    } else if (retentionUntil === null) {
      problems.push(`bad-retention:${item.evidenceId}`);
    } else if (nowMs !== null && retentionUntil <= nowMs) {
      problems.push(`retention-expired:${item.evidenceId}`);
    }
    for (const field of item.declaredFields ?? []) {
      if ((MEMBERSHIP_EVIDENCE_FORBIDDEN_FIELDS as readonly string[]).includes(field)) {
        problems.push(`forbidden-field:${item.evidenceId}:${field}`);
      }
    }
    if (item.redacted === true) {
      if (!item.redactionRef) problems.push(`redacted-without-ref:${item.evidenceId}`);
      if (!item.originalDigest || !DIGEST_RE.test(item.originalDigest)) {
        problems.push(`redacted-without-original-digest:${item.evidenceId}`);
      }
    }
    // 独立核验:核验人≠采集人≠组包人,证据齐,核验不早于采集。
    const verifiedAt = parseTime(item.verifiedAt);
    let verified = true;
    if (!item.verifiedBy || !item.verificationRef || verifiedAt === null) {
      problems.push(`unverified-evidence:${item.evidenceId}`);
      verified = false;
    } else {
      if (item.verifiedBy === item.capturedBy) {
        problems.push(`self-verified:${item.evidenceId}`);
        verified = false;
      }
      if (item.verifiedBy === header.assemblerId) {
        problems.push(`assembler-verified:${item.evidenceId}`);
        verified = false;
      }
      if (capturedAt !== null && verifiedAt < capturedAt) {
        problems.push(`verified-before-captured:${item.evidenceId}`);
        verified = false;
      }
      if (assembledAt !== null && verifiedAt > assembledAt) {
        problems.push(`verified-after-assembled:${item.evidenceId}`);
        verified = false;
      }
    }
    if (verified) verifiedItemIds.add(item.evidenceId);
  }
  if (duplicateItemIds.length > 0) {
    problems.push(`duplicate-evidence-ids:${duplicateItemIds.join(',')}`);
  }
  for (const [digest, owners] of digestOwners) {
    if (owners.length > 1) {
      problems.push(`digest-reused:${digest.slice(0, 8)}:${owners.join(',')}`);
    }
  }

  // 逐声明核:种类/声明值/绑定存在对版/付费档权益件/全核验。
  const claimIds = new Set<string>();
  const duplicateClaimIds: string[] = [];
  const referencedItemIds = new Set<string>();
  const verifiedClaimIds: string[] = [];
  const unprovenClaimIds: string[] = [];
  const userIds = new Set<string>();
  for (const claim of claims) {
    if (!claim.claimId) {
      problems.push('missing-claim-id');
      continue;
    }
    if (claimIds.has(claim.claimId)) duplicateClaimIds.push(claim.claimId);
    claimIds.add(claim.claimId);
    if (!claim.userId) problems.push(`missing-user-id:${claim.claimId}`);
    else userIds.add(claim.userId);
    if (!(MEMBERSHIP_CLAIM_TYPES as readonly string[]).includes(claim.claimType)) {
      problems.push(`unknown-claim-type:${claim.claimId}:${claim.claimType}`);
    }
    if (!claim.claimedValue) problems.push(`missing-claimed-value:${claim.claimId}`);
    if (
      claim.claimType === 'tier' &&
      !(MEMBERSHIP_TIERS as readonly string[]).includes(claim.claimedValue)
    ) {
      problems.push(`unknown-claimed-tier:${claim.claimId}:${claim.claimedValue}`);
    }
    if (
      claim.claimType === 'switch' &&
      claim.claimedValue !== 'on' &&
      claim.claimedValue !== 'off'
    ) {
      problems.push(`unknown-claimed-switch:${claim.claimId}:${claim.claimedValue}`);
    }
    if (claim.evidenceIds.length === 0) {
      problems.push(`claim-without-evidence:${claim.claimId}`);
      unprovenClaimIds.push(claim.claimId);
      continue;
    }
    const seenRefs = new Set<string>();
    let proven = true;
    let hasEntitlementItem = false;
    for (const evidenceId of claim.evidenceIds) {
      if (seenRefs.has(evidenceId)) {
        problems.push(`duplicate-evidence-ref:${claim.claimId}:${evidenceId}`);
        proven = false;
        continue;
      }
      seenRefs.add(evidenceId);
      referencedItemIds.add(evidenceId);
      const item = itemById.get(evidenceId);
      if (!item) {
        problems.push(`unknown-evidence-ref:${claim.claimId}:${evidenceId}`);
        proven = false;
        continue;
      }
      const acceptable = MEMBERSHIP_CLAIM_EVIDENCE_KINDS[claim.claimType] ?? [];
      if (!acceptable.includes(item.kind)) {
        problems.push(
          `evidence-kind-mismatch:${claim.claimId}:${evidenceId}:${item.kind}`,
        );
        proven = false;
      }
      if (item.kind === 'entitlement') hasEntitlementItem = true;
      if (!verifiedItemIds.has(evidenceId)) proven = false;
    }
    // 付费档声明另须权益件,不拿档位变更件单独证付费档。
    if (
      claim.claimType === 'tier' &&
      claim.claimedValue !== 'free' &&
      (MEMBERSHIP_TIERS as readonly string[]).includes(claim.claimedValue) &&
      !hasEntitlementItem
    ) {
      problems.push(`paid-tier-without-entitlement-evidence:${claim.claimId}`);
      proven = false;
    }
    if (proven) verifiedClaimIds.push(claim.claimId);
    else unprovenClaimIds.push(claim.claimId);
  }
  if (duplicateClaimIds.length > 0) {
    problems.push(`duplicate-claim-ids:${duplicateClaimIds.join(',')}`);
  }
  const orphanEvidenceIds = [...itemById.keys()].filter(
    (id) => !referencedItemIds.has(id),
  );
  if (orphanEvidenceIds.length > 0) {
    problems.push(`orphan-evidence:${orphanEvidenceIds.join(',')}`);
  }

  // 覆盖不垫数:分母未注入/为零覆盖率恒 null。
  const expectedUsers = config.expectedUsers ?? null;
  let coverageRate: number | null = null;
  if (expectedUsers === null || expectedUsers === 0) {
    if (config.requireFullCoverage === true) {
      problems.push('coverage-denominator-missing');
    }
  } else if (!Number.isInteger(expectedUsers) || expectedUsers < 0) {
    problems.push('bad-expected-users');
  } else {
    coverageRate = userIds.size / expectedUsers;
    if (config.requireFullCoverage === true && userIds.size < expectedUsers) {
      problems.push(`coverage-incomplete:${userIds.size}<${expectedUsers}`);
    }
  }

  const declared: Array<[string, number | null | undefined, number]> = [
    ['claims', header.declaredClaims, claims.length],
    ['evidence-items', header.declaredEvidenceItems, items.length],
    ['users', header.declaredUsers, userIds.size],
    ['verified-claims', header.declaredVerifiedClaims, verifiedClaimIds.length],
  ];
  for (const [name, declaredValue, actual] of declared) {
    if (declaredValue === null || declaredValue === undefined) {
      problems.push(`missing-declared-${name}`);
    } else if (declaredValue !== actual) {
      problems.push(`declared-${name}-mismatch:${declaredValue}!=${actual}`);
    }
  }

  const fingerprint = computeMembershipEvidenceFingerprint(header, claims, items);
  if (!header.declaredFingerprint) {
    problems.push('missing-declared-fingerprint');
  } else if (header.declaredFingerprint !== fingerprint) {
    problems.push('fingerprint-mismatch');
  }

  const evidenceReady = config.enabled === true && problems.length === 0;
  return {
    bundleId: header.bundleId,
    purpose: header.purpose,
    totalClaims: claims.length,
    totalEvidenceItems: items.length,
    totalUsers: userIds.size,
    verifiedClaimIds,
    unprovenClaimIds,
    orphanEvidenceIds,
    coverageRate,
    fingerprint,
    problems,
    evidenceReady,
    sameRecordForUserAndAi: true,
    evidenceAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 断言证据备齐:默认关直接抛;开着但有挡因逐项列明抛。 */
export function assertMembershipEvidenceReady(
  header: MembershipEvidenceHeader,
  claims: MembershipClaim[],
  items: MembershipEvidenceItem[],
  config: MembershipEvidenceConfig = {},
  now?: string,
): MembershipEvidenceEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership evidence disabled (fail-closed)');
  }
  const ev = evaluateMembershipEvidence(header, claims, items, config, now);
  if (!ev.evidenceReady) {
    throw new Error(`membership evidence not ready: ${ev.problems.join('; ')}`);
  }
  return ev;
}
