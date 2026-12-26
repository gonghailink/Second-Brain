// 意义引擎总线会员核验片 · 新功能(liudi-new-s6w98-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员核验口径模型,不真收费、不碰 D1、不部署、不真查任何用户
//   状态。核验通过≠已收费≠已开通售卖≠已送达≠闭环,金额不出现
//   不计算,price=null 未定价。
// - 与验票/审计/快照/对差片分工:验票管使用时点放不放行,审计管
//   周期抽样对账,快照管时点定格,对差管两照之间变了什么;本片
//   管一次核验案本身——某户声称的档位/状态/开关,对账本末笔、
//   快照行、权益证据三源逐项核,结论由重算判,不采信自报通过。
//   用户权限=用户 AI 权限,同一会员记录同一开关,一户一案核验,
//   不另开 AI 案双计;运营代请核验须批准证据。
// - 三源判读分开:声称与账本/快照任一源对不上判 rejected 逐项
//   点名;源缺失/源过旧/权益证据缺判 inconclusive 不垫 verified,
//   不拿缺源冒充核过;三源齐、新鲜、全等才 verified。付费声称
//   须权益证据且到期晚于核验时刻;声称开关开须状态未停用未过期。
// - 核验独立与时效:核验人不得是申请人,自请自核不采信;核验不
//   得早于申请、不得在未来;核验结论有有效期,过期结论恒不通过,
//   有效期超上限(可配)逐案点名,不拿旧核验垫当期。幂等键与
//   案号全批唯一,重复逐案点名不双计;恒禁字段出现逐案点名。
// - 声明数对版:verified/rejected/inconclusive 声明数须与逐案重算
//   全等,未声明恒挡;核验指纹含表头+逐案排序全字段(FNV-1a
//   轻哈希,明标不冒充密码学签名),改案不改声明指纹即对不上。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';
import {
  MEMBERSHIP_SNAPSHOT_FORBIDDEN_FIELDS,
  MEMBERSHIP_SNAPSHOT_STATUSES,
  type MembershipSnapshotStatus,
} from './doors-bus-membership-snapshot';

export type { MembershipTier, MembershipSnapshotStatus };

/** 核验结论登记:结论外不自创,由重算判不采信自报。 */
export const MEMBERSHIP_VERIFY_VERDICTS = [
  'verified',
  'rejected',
  'inconclusive',
] as const;
export type MembershipVerifyVerdict =
  (typeof MEMBERSHIP_VERIFY_VERDICTS)[number];

/** 核验用途登记:用途外不自创。 */
export const MEMBERSHIP_VERIFY_PURPOSES = [
  'entitlement-check',
  'switch-check',
  'dispute',
  'pre-migration',
  'pre-rollback',
] as const;
export type MembershipVerifyPurpose =
  (typeof MEMBERSHIP_VERIFY_PURPOSES)[number];

/** 申请人登记:本人/用户 AI 同一权限;运营代请须批准证据。 */
export const MEMBERSHIP_VERIFY_REQUESTERS = ['user', 'user-ai', 'operator'] as const;
export type MembershipVerifyRequester =
  (typeof MEMBERSHIP_VERIFY_REQUESTERS)[number];

/** 一次核验案:声称三项 + 三源引用,结论不由案自报。 */
export interface MembershipVerifyCase {
  caseId: string;
  userId: string;
  purpose?: MembershipVerifyPurpose;
  requestedBy?: MembershipVerifyRequester;
  requesterId?: string | null;
  /** 运营代请批准证据;requestedBy=operator 时必填。 */
  operatorApprovalRef?: string | null;
  requestedAt: string;
  /** 核验人:不得是申请人,自请自核不采信。 */
  verifierId?: string | null;
  verifiedAt?: string | null;
  /** 核验结论有效期:必填且晚于核验时刻,过期恒不通过。 */
  validUntil?: string | null;
  idempotencyKey?: string | null;
  evidenceRef?: string | null;
  /** 声称三项:档位/状态/开关,逐项对三源核。 */
  claimedTier: MembershipTier;
  claimedStatus: MembershipSnapshotStatus;
  claimedSwitchEnabled: boolean;
  /** 源一·账本末笔档;空账/坏账为 null,不垫档。 */
  ledgerTier?: MembershipTier | null;
  ledgerSeq?: number | null;
  ledgerAsOf?: string | null;
  /** 源二·快照行档位/状态/开关;无快照行为 null,不垫。 */
  snapshotId?: string | null;
  snapshotTier?: MembershipTier | null;
  snapshotStatus?: MembershipSnapshotStatus | null;
  snapshotSwitchEnabled?: boolean | null;
  snapshotAsOf?: string | null;
  /** 源三·权益证据:付费声称必填,到期须晚于核验时刻。 */
  entitlementRef?: string | null;
  expiresAt?: string | null;
  /** 自报结论:只作对版,不采信;与重算不等逐案点名。 */
  claimedVerdict?: MembershipVerifyVerdict | null;
  [key: string]: unknown;
}

/** 核验批表头:生成/证据/声明数/指纹。 */
export interface MembershipVerifyHeader {
  batchId: string;
  generatedAt: string;
  evidenceRef?: string | null;
  declaredVerified?: number | null;
  declaredRejected?: number | null;
  declaredInconclusive?: number | null;
  declaredFingerprint?: string | null;
}

export interface MembershipVerifyConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,断言直接抛。 */
  enabled?: boolean;
  /** 单批案数上限(可配,数值不写死;默认只是口径起点)。 */
  maxCases?: number;
  /** 源新鲜窗小时(可配):源时点距核验超窗判 inconclusive。 */
  maxSourceAgeHours?: number;
  /** 核验结论有效期上限天(可配):超上限逐案点名。 */
  maxValidityDays?: number;
}

/** 逐案核验一行:重算结论 + 逐项挡因原样钉。 */
export interface MembershipVerifyRow {
  caseId: string;
  userId: string;
  verdict: MembershipVerifyVerdict;
  /** 声称与源对不上的逐项点名(rejected 依据)。 */
  mismatches: string[];
  /** 源缺失/过旧/证据缺的逐项点名(inconclusive 依据)。 */
  gaps: string[];
  /** 结构性挡因:独立/时效/幂等/恒禁字段等。 */
  problems: string[];
}

export interface MembershipVerifyEvaluation {
  batchId: string;
  total: number;
  verifiedCaseIds: string[];
  rejectedCaseIds: string[];
  inconclusiveCaseIds: string[];
  rows: MembershipVerifyRow[];
  fingerprint: string;
  problems: string[];
  /** 全案 verified 且无挡因才通过;有 rejected/inconclusive 恒不通过。 */
  passed: boolean;
  sameRecordForUserAndAi: true;
  verifyAmount: null;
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

function evaluateCase(
  c: MembershipVerifyCase,
  config: MembershipVerifyConfig,
  nowMs: number | null,
): MembershipVerifyRow {
  const mismatches: string[] = [];
  const gaps: string[] = [];
  const problems: string[] = [];
  const label = c.caseId || c.userId || 'unknown-case';

  if (!c.caseId) problems.push('missing-case-id');
  if (!c.userId) problems.push(`missing-user-id:${label}`);
  if (!c.evidenceRef) problems.push(`missing-evidence:${label}`);
  if (!c.idempotencyKey) problems.push(`missing-idempotency-key:${label}`);
  if (!c.purpose) {
    problems.push(`missing-purpose:${label}`);
  } else if (!(MEMBERSHIP_VERIFY_PURPOSES as readonly string[]).includes(c.purpose)) {
    problems.push(`unknown-purpose:${label}:${String(c.purpose)}`);
  }
  const requestedBy = c.requestedBy ?? 'user';
  if (!(MEMBERSHIP_VERIFY_REQUESTERS as readonly string[]).includes(requestedBy)) {
    problems.push(`unknown-requester:${label}:${String(requestedBy)}`);
  }
  if (requestedBy === 'operator' && !c.operatorApprovalRef) {
    problems.push(`operator-without-approval:${label}`);
  }
  if (!c.requesterId) problems.push(`missing-requester-id:${label}`);
  if (!c.verifierId) problems.push(`missing-verifier:${label}`);
  if (c.verifierId && c.requesterId && c.verifierId === c.requesterId) {
    problems.push(`self-verification:${label}`);
  }
  const forbidden = MEMBERSHIP_SNAPSHOT_FORBIDDEN_FIELDS.filter(
    (f) => c[f] !== undefined && c[f] !== null,
  );
  if (forbidden.length > 0) {
    problems.push(`forbidden-fields:${label}:${forbidden.join(',')}`);
  }

  const tierOk = (MEMBERSHIP_TIERS as readonly string[]).includes(c.claimedTier);
  const statusOk = (MEMBERSHIP_SNAPSHOT_STATUSES as readonly string[]).includes(
    c.claimedStatus,
  );
  if (!tierOk) problems.push(`unknown-claimed-tier:${label}`);
  if (!statusOk) problems.push(`unknown-claimed-status:${label}`);
  if (typeof c.claimedSwitchEnabled !== 'boolean') {
    problems.push(`claimed-switch-unknown:${label}`);
  }

  const requestedAt = parseTime(c.requestedAt);
  const verifiedAt = parseTime(c.verifiedAt);
  if (requestedAt === null) problems.push(`bad-requested-at:${label}`);
  if (!c.verifiedAt) {
    problems.push(`missing-verified-at:${label}`);
  } else if (verifiedAt === null) {
    problems.push(`bad-verified-at:${label}`);
  } else {
    if (requestedAt !== null && verifiedAt < requestedAt) {
      problems.push(`verified-before-requested:${label}`);
    }
    if (nowMs !== null && verifiedAt > nowMs) {
      problems.push(`verified-in-future:${label}`);
    }
  }

  // 结论有效期:必填、晚于核验、超上限点名、已过期恒不通过。
  const validUntil = parseTime(c.validUntil);
  const maxValidityDays = config.maxValidityDays ?? 30;
  if (!Number.isFinite(maxValidityDays) || maxValidityDays <= 0) {
    problems.push('bad-max-validity-days');
  }
  if (!c.validUntil) {
    problems.push(`missing-valid-until:${label}`);
  } else if (validUntil === null) {
    problems.push(`bad-valid-until:${label}`);
  } else if (verifiedAt !== null) {
    if (validUntil <= verifiedAt) {
      problems.push(`valid-until-not-after-verified:${label}`);
    } else if (
      Number.isFinite(maxValidityDays) &&
      maxValidityDays > 0 &&
      validUntil - verifiedAt > maxValidityDays * 24 * 3600 * 1000
    ) {
      problems.push(`validity-over-max:${label}`);
    }
    if (nowMs !== null && nowMs >= validUntil) {
      problems.push(`verification-expired:${label}`);
    }
  }

  // 源新鲜窗:源时点距核验超窗或源时点在核验之后,判 inconclusive。
  const maxSourceAgeHours = config.maxSourceAgeHours ?? 24;
  if (!Number.isFinite(maxSourceAgeHours) || maxSourceAgeHours <= 0) {
    problems.push('bad-max-source-age-hours');
  }
  const checkFresh = (source: string, asOfRaw: string | null | undefined): void => {
    const asOf = parseTime(asOfRaw);
    if (!asOfRaw) {
      gaps.push(`${source}-as-of-missing`);
    } else if (asOf === null) {
      gaps.push(`${source}-as-of-bad`);
    } else if (verifiedAt !== null) {
      if (asOf > verifiedAt) gaps.push(`${source}-after-verified`);
      else if (
        Number.isFinite(maxSourceAgeHours) &&
        maxSourceAgeHours > 0 &&
        verifiedAt - asOf > maxSourceAgeHours * 3600 * 1000
      ) {
        gaps.push(`${source}-stale`);
      }
    }
  };

  // 源一·账本末笔档对声称档。
  if (!c.ledgerTier) {
    gaps.push('ledger-tier-missing');
  } else if (!(MEMBERSHIP_TIERS as readonly string[]).includes(c.ledgerTier)) {
    gaps.push('ledger-tier-unknown');
  } else if (tierOk && c.ledgerTier !== c.claimedTier) {
    mismatches.push(`ledger-tier:${c.ledgerTier}!=${c.claimedTier}`);
  }
  if (
    c.ledgerSeq === null ||
    c.ledgerSeq === undefined ||
    !Number.isInteger(c.ledgerSeq) ||
    c.ledgerSeq < 0
  ) {
    gaps.push('ledger-seq-missing');
  }
  checkFresh('ledger', c.ledgerAsOf);

  // 源二·快照行三项对声称三项。
  if (!c.snapshotId) gaps.push('snapshot-id-missing');
  if (!c.snapshotTier) {
    gaps.push('snapshot-tier-missing');
  } else if (tierOk && c.snapshotTier !== c.claimedTier) {
    mismatches.push(`snapshot-tier:${c.snapshotTier}!=${c.claimedTier}`);
  }
  if (!c.snapshotStatus) {
    gaps.push('snapshot-status-missing');
  } else if (statusOk && c.snapshotStatus !== c.claimedStatus) {
    mismatches.push(`snapshot-status:${c.snapshotStatus}!=${c.claimedStatus}`);
  }
  if (typeof c.snapshotSwitchEnabled !== 'boolean') {
    gaps.push('snapshot-switch-missing');
  } else if (
    typeof c.claimedSwitchEnabled === 'boolean' &&
    c.snapshotSwitchEnabled !== c.claimedSwitchEnabled
  ) {
    mismatches.push(
      `snapshot-switch:${c.snapshotSwitchEnabled ? 'on' : 'off'}!=${
        c.claimedSwitchEnabled ? 'on' : 'off'
      }`,
    );
  }
  checkFresh('snapshot', c.snapshotAsOf);

  // 源三·权益证据:付费声称必填且到期晚于核验;免费声称不垫权益。
  if (tierOk && c.claimedTier !== 'free') {
    if (!c.entitlementRef) gaps.push('entitlement-missing');
    const expiresAt = parseTime(c.expiresAt);
    if (!c.expiresAt) {
      gaps.push('expires-at-missing');
    } else if (expiresAt === null) {
      gaps.push('expires-at-bad');
    } else if (verifiedAt !== null && expiresAt <= verifiedAt) {
      mismatches.push('entitlement-expired');
    }
  }

  // 声称开关开:状态停用/过期与开关开自相矛盾,逐项点名。
  if (c.claimedSwitchEnabled === true && statusOk) {
    if (c.claimedStatus === 'suspended') mismatches.push('suspended-switch-on');
    if (c.claimedStatus === 'expired') mismatches.push('expired-switch-on');
  }

  const verdict: MembershipVerifyVerdict =
    mismatches.length > 0
      ? 'rejected'
      : gaps.length > 0 || problems.length > 0
        ? 'inconclusive'
        : 'verified';

  // 自报结论只作对版:与重算不等逐案点名,不采信自报通过。
  if (c.claimedVerdict !== null && c.claimedVerdict !== undefined) {
    if (!(MEMBERSHIP_VERIFY_VERDICTS as readonly string[]).includes(c.claimedVerdict)) {
      problems.push(`unknown-claimed-verdict:${label}`);
    } else if (c.claimedVerdict !== verdict) {
      problems.push(`claimed-verdict-mismatch:${label}:${c.claimedVerdict}!=${verdict}`);
    }
  }

  return { caseId: c.caseId, userId: c.userId, verdict, mismatches, gaps, problems };
}

/**
 * 核验指纹:表头+逐案按 caseId 排序后声称/三源/时刻全字段
 * FNV-1a 轻哈希(明标不冒充密码学签名)。改任一案指纹即变。
 */
export function computeMembershipVerifyFingerprint(
  header: MembershipVerifyHeader,
  cases: readonly MembershipVerifyCase[],
): string {
  const head = [header.batchId, header.generatedAt, header.evidenceRef ?? ''].join('|');
  const body = [...cases]
    .sort((a, b) => (a.caseId < b.caseId ? -1 : a.caseId > b.caseId ? 1 : 0))
    .map((c) =>
      [
        c.caseId,
        c.userId,
        c.purpose ?? '',
        c.requestedBy ?? 'user',
        c.requesterId ?? '',
        c.operatorApprovalRef ?? '',
        c.requestedAt,
        c.verifierId ?? '',
        c.verifiedAt ?? '',
        c.validUntil ?? '',
        c.idempotencyKey ?? '',
        c.evidenceRef ?? '',
        c.claimedTier,
        c.claimedStatus,
        c.claimedSwitchEnabled === true ? 'on' : 'off',
        c.ledgerTier ?? '',
        c.ledgerSeq === null || c.ledgerSeq === undefined ? '' : String(c.ledgerSeq),
        c.ledgerAsOf ?? '',
        c.snapshotId ?? '',
        c.snapshotTier ?? '',
        c.snapshotStatus ?? '',
        typeof c.snapshotSwitchEnabled === 'boolean'
          ? c.snapshotSwitchEnabled
            ? 'on'
            : 'off'
          : '',
        c.snapshotAsOf ?? '',
        c.entitlementRef ?? '',
        c.expiresAt ?? '',
        c.claimedVerdict ?? '',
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
 * 核验批判定(只读):逐案三源判读、独立/时效/幂等/恒禁字段、
 * 案号与用户与幂等键唯一、声明数对版、指纹对版、单批上限逐项
 * 核;任一案非 verified 或任一挡因,passed 恒 false。空批恒不
 * 通过,不拿零案冒充核过。now 未注入时以 generatedAt 判时效。
 */
export function evaluateMembershipVerify(
  header: MembershipVerifyHeader,
  cases: readonly MembershipVerifyCase[],
  config: MembershipVerifyConfig = {},
  now?: string,
): MembershipVerifyEvaluation {
  const problems: string[] = [];
  if (!header.batchId) problems.push('missing-batch-id');
  if (!header.evidenceRef) problems.push('missing-evidence');
  const generatedAt = parseTime(header.generatedAt);
  if (generatedAt === null) problems.push('bad-generated-at');
  const nowMs = parseTime(now) ?? generatedAt;
  if (now !== undefined && parseTime(now) === null) problems.push('bad-now');
  if (generatedAt !== null && nowMs !== null && generatedAt > nowMs) {
    problems.push('generated-in-future');
  }

  const maxCases = config.maxCases ?? 5000;
  if (!Number.isInteger(maxCases) || maxCases <= 0) {
    problems.push('bad-max-cases');
  } else if (cases.length > maxCases) {
    problems.push(`over-max-cases:${cases.length}>${maxCases}`);
  }
  if (cases.length === 0) problems.push('empty-batch');

  const seenCaseIds = new Set<string>();
  const seenUserIds = new Set<string>();
  const seenKeys = new Set<string>();
  for (const c of cases) {
    if (c.caseId) {
      if (seenCaseIds.has(c.caseId)) problems.push(`duplicate-case:${c.caseId}`);
      seenCaseIds.add(c.caseId);
    }
    if (c.userId) {
      if (seenUserIds.has(c.userId)) problems.push(`duplicate-user:${c.userId}`);
      seenUserIds.add(c.userId);
    }
    if (c.idempotencyKey) {
      if (seenKeys.has(c.idempotencyKey)) {
        problems.push(`duplicate-idempotency-key:${c.idempotencyKey}`);
      }
      seenKeys.add(c.idempotencyKey);
    }
  }

  const rows = cases.map((c) => evaluateCase(c, config, nowMs));
  for (const row of rows) problems.push(...row.problems);

  const verifiedCaseIds = rows.filter((r) => r.verdict === 'verified').map((r) => r.caseId);
  const rejectedCaseIds = rows.filter((r) => r.verdict === 'rejected').map((r) => r.caseId);
  const inconclusiveCaseIds = rows
    .filter((r) => r.verdict === 'inconclusive')
    .map((r) => r.caseId);
  if (rejectedCaseIds.length > 0) {
    problems.push(`rejected-cases:${rejectedCaseIds.join(',')}`);
  }
  if (inconclusiveCaseIds.length > 0) {
    problems.push(`inconclusive-cases:${inconclusiveCaseIds.join(',')}`);
  }

  const declared: Array<[string, number | null | undefined, number]> = [
    ['verified', header.declaredVerified, verifiedCaseIds.length],
    ['rejected', header.declaredRejected, rejectedCaseIds.length],
    ['inconclusive', header.declaredInconclusive, inconclusiveCaseIds.length],
  ];
  for (const [name, declaredValue, actual] of declared) {
    if (declaredValue === null || declaredValue === undefined) {
      problems.push(`missing-declared-${name}`);
    } else if (declaredValue !== actual) {
      problems.push(`declared-${name}-mismatch:${declaredValue}!=${actual}`);
    }
  }

  const fingerprint = computeMembershipVerifyFingerprint(header, cases);
  if (!header.declaredFingerprint) {
    problems.push('missing-declared-fingerprint');
  } else if (header.declaredFingerprint !== fingerprint) {
    problems.push('fingerprint-mismatch');
  }

  const passed =
    config.enabled === true &&
    problems.length === 0 &&
    cases.length > 0 &&
    verifiedCaseIds.length === cases.length;
  return {
    batchId: header.batchId,
    total: cases.length,
    verifiedCaseIds,
    rejectedCaseIds,
    inconclusiveCaseIds,
    rows,
    fingerprint,
    problems,
    passed,
    sameRecordForUserAndAi: true,
    verifyAmount: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 断言核验批通过:默认关直接抛;开着但有挡因逐项列明抛。 */
export function assertMembershipVerifyPassed(
  header: MembershipVerifyHeader,
  cases: readonly MembershipVerifyCase[],
  config: MembershipVerifyConfig = {},
  now?: string,
): MembershipVerifyEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership verify disabled (fail-closed)');
  }
  const ev = evaluateMembershipVerify(header, cases, config, now);
  if (!ev.passed) {
    throw new Error(`membership verify not passed: ${ev.problems.join('; ')}`);
  }
  return ev;
}
