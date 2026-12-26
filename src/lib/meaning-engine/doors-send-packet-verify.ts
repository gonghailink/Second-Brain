// 意义引擎释放包核验口径 · 真接线新功能片 (liudi-new-s3w94-1225, 2026-12-25)
//
// 建在释放包片之上:释放包片管包本身备没备齐,本片管收到/取回的
// 一份包副本,能不能对上备包时登记的期望清单——独立核验人逐门、
// 逐节、逐摘要对版,任一对不上逐项点名挡下,不拿备包人自报的
// 「没改过」冒充核验过:
// - 独立核验:核验人不得与备包人相同(自备自验不采信),核验须带
//   证据指针,核验时刻不得早于包备好时刻、不得在未来;核验结果
//   过旧(默认 >360 分钟,可配)列 stale-verification 挡下,不拿
//   旧核验垫现在的包。
// - 包头对版:packetRef / scopeRef 须与期望登记全等,任一不同逐项
//   点名;包已过期(恰到/过了 expiresAt)或无有效期恒挡,核验过
//   也不能让过期包复活。
// - 摘要重算防篡改:按释放包片规范摘要对副本实算,须同时与副本
//   声明摘要、期望登记摘要全等;未声明/未登记摘要逐项挡下——
//   包内容一改实算就变,旧摘要对不上新包。
// - 逐门集合对版:副本逐门清单须与期望门清单集合全等,缺门/多门
//   逐门点名,同门期望 sha256 不同逐门点名 sha-mismatch;重复门
//   直接抛不双计,空清单恒不通过。
// - 逐节对版:六节必装节在副本中须齐、状态须 ready、材料哈希须
//   与期望登记逐节全等;缺节/blocked/unknown/材料哈希不符逐节
//   点名,清单外多装的节列 unexpectedSections 不凑数,重复装节
//   直接抛。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读核验照常
//   出数,packetVerified 恒 false、断言抛并逐项点名挡因。核验过
//   ≠ 已签核 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本核验模型内已核验释放包 0 个,真数未翻。
// 本片只判读释放包副本与期望清单,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

import {
  computeSendPacketDigest,
  SEND_PACKET_REQUIRED_SECTIONS,
  type SendPacketDoor,
  type SendPacketSection,
  type SendPacketSectionId,
} from './doors-send-packet';

export interface SendPacketVerifyConfig {
  /** 释放包核验开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 核验结果最大年龄(分钟),超龄挡下,可配不写死。 */
  maxVerificationAgeMinutes: number;
}

export const DEFAULT_SEND_PACKET_VERIFY_CONFIG: SendPacketVerifyConfig = {
  enabled: false,
  maxVerificationAgeMinutes: 360,
};

/** 释放包核验快照(2026-12-25 17:16 CST):208 门 ready,已核验释放包 0 个,真数未翻。 */
export const SEND_PACKET_VERIFY_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:16:00+08:00',
  readyDoors: 208,
  requiredSections: 6,
  verifiedPackets: 0,
  packetVerified: false,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

/** 备包时登记的期望清单,核验副本须逐项对上。 */
export interface SendPacketVerifyExpectation {
  packetRef: string;
  scopeRef: string;
  /** 期望规范摘要(备包登记);必填,未登记不采信。 */
  expectedDigest?: string | null;
  /** 期望逐门清单(门名+期望 sha256)。 */
  doors: readonly { doorId: string; expectedSha256: string }[];
  /** 期望逐节材料哈希(节名→64 位十六进制)。 */
  sectionMaterialSha256: Partial<Record<SendPacketSectionId, string>>;
}

export interface SendPacketVerifyInput {
  /** 待核验的包副本:包头。 */
  packetRef: string;
  scopeRef: string;
  preparedBy: string;
  preparedAt: string;
  expiresAt?: string | null;
  declaredDigest?: string | null;
  sections: readonly SendPacketSection[];
  doors: readonly SendPacketDoor[];
  /** 期望登记清单。 */
  expectation: SendPacketVerifyExpectation;
  /** 核验人标识;与备包人相同为自备自验,不采信。 */
  verifier: string;
  /** 核验时刻 ISO;不得早于包备好时刻。 */
  verifiedAt: string;
  /** 核验证据指针;必填,无证据不采信。 */
  evidenceRef?: string | null;
  /** 判定时刻 ISO。 */
  now: string;
}

export interface SendPacketVerifyVerdict {
  kind: 'meaning-engine-doors-send-packet-verify';
  /** 包副本是否核验对版且开关开;关着恒 false。 */
  packetVerified: boolean;
  /** 挡因逐项点名;packetVerified 时为空。 */
  blockReasons: string[];
  /** 对副本实算的规范摘要。 */
  computedDigest: string;
  /** 实算是否与副本声明摘要全等;未声明为 null 不垫 true。 */
  declaredDigestMatches: boolean | null;
  /** 实算是否与期望登记摘要全等;未登记为 null 不垫 true。 */
  expectedDigestMatches: boolean | null;
  /** 期望有、副本缺的门逐门点名。 */
  missingDoors: string[];
  /** 副本有、期望没有的门逐门点名。 */
  extraDoors: string[];
  /** 同门期望 sha256 与期望登记不符的门逐门点名。 */
  shaMismatchDoors: string[];
  /** 缺失的必装节逐节点名。 */
  missingSections: SendPacketSectionId[];
  /** 非 ready 的必装节逐节点名。 */
  notReadySections: SendPacketSectionId[];
  /** 材料哈希与期望登记不符/未登记的节逐节点名。 */
  sectionHashMismatch: SendPacketSectionId[];
  /** 清单外多装的节逐节名,不凑数。 */
  unexpectedSections: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const SHA256_RE = /^[0-9a-f]{64}$/;

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`send-packet-verify ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`send-packet-verify ${what} invalid time`);
  return t;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/**
 * 释放包核验判定:独立核验人把包副本对期望登记逐项对版——包头、
 * 摘要重算、逐门集合与哈希、逐节状态与材料哈希、有效期与核验
 * 新鲜度,任一对不上即 packetVerified=false 并逐项点名。
 */
export function evaluateSendPacketVerify(
  input: SendPacketVerifyInput,
  config: Partial<SendPacketVerifyConfig> = {},
): SendPacketVerifyVerdict {
  const cfg: SendPacketVerifyConfig = { ...DEFAULT_SEND_PACKET_VERIFY_CONFIG, ...config };
  if (!(cfg.maxVerificationAgeMinutes > 0)) {
    throw new Error('send-packet-verify verification age config invalid');
  }
  if (!nonEmpty(input?.packetRef)) throw new Error('send-packet-verify packetRef required');
  if (!nonEmpty(input.scopeRef)) throw new Error('send-packet-verify scopeRef required');
  if (!nonEmpty(input.preparedBy)) throw new Error('send-packet-verify preparedBy required');
  if (!nonEmpty(input.verifier)) throw new Error('send-packet-verify verifier required');
  if (!Array.isArray(input.sections)) throw new Error('send-packet-verify sections required');
  if (!Array.isArray(input.doors)) throw new Error('send-packet-verify doors required');
  const exp = input.expectation;
  if (!exp || !nonEmpty(exp.packetRef) || !nonEmpty(exp.scopeRef)) {
    throw new Error('send-packet-verify expectation packetRef/scopeRef required');
  }
  if (!Array.isArray(exp.doors)) throw new Error('send-packet-verify expectation doors required');
  if (!exp.sectionMaterialSha256 || typeof exp.sectionMaterialSha256 !== 'object') {
    throw new Error('send-packet-verify expectation sectionMaterialSha256 required');
  }
  const preparedAt = parseTime(input.preparedAt, 'preparedAt');
  const verifiedAt = parseTime(input.verifiedAt, 'verifiedAt');
  const now = parseTime(input.now, 'now');
  if (preparedAt > now) throw new Error('send-packet-verify preparedAt in future');
  if (verifiedAt > now) throw new Error('send-packet-verify verifiedAt in future');
  if (verifiedAt < preparedAt) throw new Error('send-packet-verify verifiedAt before packet prepared');

  const blockReasons: string[] = [];
  if (!cfg.enabled) blockReasons.push('disabled');

  // 独立核验:自备自验不采信,无证据不采信,核验过旧不垫数。
  if (input.verifier === input.preparedBy) blockReasons.push('self-verification');
  if (!nonEmpty(input.evidenceRef)) blockReasons.push('missing-verification-evidence');
  if (now - verifiedAt > cfg.maxVerificationAgeMinutes * 60_000) {
    blockReasons.push('stale-verification');
  }

  // 包头对版与有效期。
  if (input.packetRef !== exp.packetRef) blockReasons.push('packet-ref-mismatch');
  if (input.scopeRef !== exp.scopeRef) blockReasons.push('scope-ref-mismatch');
  if (!nonEmpty(input.expiresAt)) {
    blockReasons.push('missing-expiry');
  } else {
    const expiresAt = parseTime(input.expiresAt, 'expiresAt');
    if (expiresAt <= preparedAt) throw new Error('send-packet-verify expiresAt not after preparedAt');
    if (now >= expiresAt) blockReasons.push('packet-expired');
  }

  // 摘要重算防篡改:实算须与声明、期望登记双全等。
  const computedDigest = computeSendPacketDigest(input);
  let declaredDigestMatches: boolean | null = null;
  if (!nonEmpty(input.declaredDigest)) {
    blockReasons.push('missing-declared-digest');
  } else {
    declaredDigestMatches = input.declaredDigest === computedDigest;
    if (!declaredDigestMatches) blockReasons.push('declared-digest-mismatch');
  }
  let expectedDigestMatches: boolean | null = null;
  if (!nonEmpty(exp.expectedDigest)) {
    blockReasons.push('missing-expected-digest');
  } else {
    expectedDigestMatches = exp.expectedDigest === computedDigest;
    if (!expectedDigestMatches) blockReasons.push('expected-digest-mismatch');
  }

  // 逐门集合对版。
  const expectedDoors = new Map<string, string>();
  for (const d of exp.doors) {
    if (!nonEmpty(d?.doorId)) throw new Error('send-packet-verify expectation doorId required');
    if (expectedDoors.has(d.doorId)) {
      throw new Error(`send-packet-verify duplicate expectation door: ${d.doorId}`);
    }
    if (!nonEmpty(d.expectedSha256) || !SHA256_RE.test(d.expectedSha256)) {
      throw new Error(`send-packet-verify expectation expectedSha256 invalid: ${d.doorId}`);
    }
    expectedDoors.set(d.doorId, d.expectedSha256);
  }
  const actualDoors = new Map<string, string>();
  for (const d of input.doors) {
    if (!nonEmpty(d?.doorId)) throw new Error('send-packet-verify doorId required');
    if (actualDoors.has(d.doorId)) throw new Error(`send-packet-verify duplicate door: ${d.doorId}`);
    if (!nonEmpty(d.expectedSha256) || !SHA256_RE.test(d.expectedSha256)) {
      throw new Error(`send-packet-verify expectedSha256 invalid: ${d.doorId}`);
    }
    actualDoors.set(d.doorId, d.expectedSha256);
  }
  if (expectedDoors.size === 0 || actualDoors.size === 0) blockReasons.push('empty-door-list');
  const missingDoors: string[] = [];
  const shaMismatchDoors: string[] = [];
  for (const [doorId, sha] of expectedDoors) {
    const actual = actualDoors.get(doorId);
    if (actual === undefined) {
      missingDoors.push(doorId);
      blockReasons.push(`missing-door:${doorId}`);
    } else if (actual !== sha) {
      shaMismatchDoors.push(doorId);
      blockReasons.push(`door-sha-mismatch:${doorId}`);
    }
  }
  const extraDoors: string[] = [];
  for (const doorId of actualDoors.keys()) {
    if (!expectedDoors.has(doorId)) {
      extraDoors.push(doorId);
      blockReasons.push(`extra-door:${doorId}`);
    }
  }

  // 逐节对版。
  const required = new Set<string>(SEND_PACKET_REQUIRED_SECTIONS);
  const bySection = new Map<string, SendPacketSection>();
  const unexpectedSections: string[] = [];
  for (const s of input.sections) {
    if (!nonEmpty(s?.sectionId)) throw new Error('send-packet-verify sectionId required');
    if (bySection.has(s.sectionId) || unexpectedSections.includes(s.sectionId)) {
      throw new Error(`send-packet-verify duplicate section: ${s.sectionId}`);
    }
    if (s.status !== 'ready' && s.status !== 'blocked' && s.status !== 'unknown') {
      throw new Error(`send-packet-verify section status invalid: ${s.sectionId}`);
    }
    if (!nonEmpty(s.materialSha256) || !SHA256_RE.test(s.materialSha256)) {
      throw new Error(`send-packet-verify materialSha256 invalid: ${s.sectionId}`);
    }
    if (!required.has(s.sectionId)) {
      unexpectedSections.push(s.sectionId);
      continue;
    }
    bySection.set(s.sectionId, s);
  }
  const missingSections: SendPacketSectionId[] = [];
  const notReadySections: SendPacketSectionId[] = [];
  const sectionHashMismatch: SendPacketSectionId[] = [];
  for (const sectionId of SEND_PACKET_REQUIRED_SECTIONS) {
    const s = bySection.get(sectionId);
    if (!s) {
      missingSections.push(sectionId);
      blockReasons.push(`missing-section:${sectionId}`);
      continue;
    }
    if (s.status !== 'ready') {
      notReadySections.push(sectionId);
      blockReasons.push(`section-not-ready:${sectionId}`);
    }
    const expectedHash = exp.sectionMaterialSha256[sectionId];
    if (!nonEmpty(expectedHash) || !SHA256_RE.test(expectedHash)) {
      sectionHashMismatch.push(sectionId);
      blockReasons.push(`missing-expected-section-hash:${sectionId}`);
    } else if (s.materialSha256 !== expectedHash) {
      sectionHashMismatch.push(sectionId);
      blockReasons.push(`section-hash-mismatch:${sectionId}`);
    }
  }

  return {
    kind: 'meaning-engine-doors-send-packet-verify',
    packetVerified: blockReasons.length === 0,
    blockReasons,
    computedDigest,
    declaredDigestMatches,
    expectedDigestMatches,
    missingDoors,
    extraDoors,
    shaMismatchDoors,
    missingSections,
    notReadySections,
    sectionHashMismatch,
    unexpectedSections,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 释放包核验断言:未核验对版直接抛并逐项列挡因,不发出。 */
export function assertSendPacketVerified(verdict: SendPacketVerifyVerdict): void {
  if (!verdict.packetVerified) {
    throw new Error(
      `send packet verification blocked: ${verdict.blockReasons.join(', ')}`
      + ` (missing doors ${verdict.missingDoors.length}, extra doors ${verdict.extraDoors.length}`
      + `, sha mismatch ${verdict.shaMismatchDoors.length})`,
    );
  }
}
