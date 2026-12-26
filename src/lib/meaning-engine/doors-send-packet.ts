// 意义引擎送判释放包口径 · 真接线新功能片 (liudi-new-s3w93-1225, 2026-12-25)
//
// 建在释放检查片、批准台账片、指挥官签核片之上:各单片管各自判定,
// 本片管把判定装订成一个可签核、可对版的释放包本身——包里装了哪
// 些门、每门期望哈希是什么、六节判定材料齐不齐、包有没有过期、
// 包内容有没有被改过,逐项点名,不拿一堆散件冒充释放包:
// - 六节必装固定清单:释放检查 / 批准台账 / 指挥官签核 / D1 护栏 /
//   容量计划 / 期望 sha 清单。每节须报 ready/blocked/unknown 三态
//   + 材料指针 + 材料哈希(64 位十六进制)+ 证据指针 + 备好时刻;
//   没装的节按 missing-section 点名挡下,不默认齐全;blocked/unknown
//   逐节挡下,不拿其余五节 ready 掩盖一节未过;清单外多装的节列
//   unexpectedSections 点名不凑数,重复装节直接抛不双计。
// - 逐门清单对账:每门须 doorId + 期望 sha256(64 位十六进制)+
//   证据指针,缺证据逐门点名挡下;重复门直接抛不双计;声明门数
//   须与清单实数全等,不多装不少装;空包恒不通过,不拿空包冒充
//   已备好;门数超上限(可配)挡下,分包另账不塞爆一包。
// - 规范摘要对版:按包头(包指针/范围/备包人/备包时刻/有效期)+
//   六节(节名/材料指针/材料哈希/状态)+ 逐门(门名/期望哈希)排序
//   后算 FNV-1a 轻哈希规范摘要(与审计轨片同口径,不冒充密码学
//   签名;指挥官签核绑定的 64 位包哈希另账);声明摘要与实算不符
//   列 digest-mismatch 挡下——包内容一改摘要就变,旧签核对不上
//   新包;未声明摘要列 missing-declared-digest 挡下,不开无摘要包。
// - 新鲜度与有效期:每节材料备好时刻不得晚于包备好时刻(装订
//   不能装未来的材料),且相对包备好时刻不得过旧(默认 >360 分钟,
//   可配)列 stale-section 挡下,不拿旧判定装新包;包须带有效期
//   expiresAt,恰到/过了即过期挡下,不开永久包口子。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判定照常
//   出数,packetReady 恒 false、断言抛并逐项点名挡因。包备齐
//   ≠ 已签核 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本包模型内可用释放包 0 个,真数未翻。
// 本片只判读释放包清单,不真发出、不碰 D1、不改任何单片状态;
// delivered=false accepted=false price=null chainClosed=false。

export const SEND_PACKET_REQUIRED_SECTIONS = [
  'release-check',
  'approval-ledger',
  'commander-signoff',
  'd1-guard',
  'capacity-plan',
  'expected-sha',
] as const;

export type SendPacketSectionId = (typeof SEND_PACKET_REQUIRED_SECTIONS)[number];

export type SendPacketSectionStatus = 'ready' | 'blocked' | 'unknown';

export interface SendPacketSection {
  sectionId: string;
  status: SendPacketSectionStatus;
  /** 该节判定材料指针;必填。 */
  materialRef: string;
  /** 该节判定材料哈希(64 位十六进制);必填。 */
  materialSha256: string;
  /** 该节证据指针;ready 节必填,缺证据不采信。 */
  evidenceRef?: string | null;
  /** 该节材料备好时刻 ISO;不得晚于包备好时刻。 */
  preparedAt: string;
}

export interface SendPacketDoor {
  doorId: string;
  /** 该门期望 sha256(64 位十六进制);必填。 */
  expectedSha256: string;
  /** 该门入包证据指针;必填,缺证据逐门挡下。 */
  evidenceRef?: string | null;
}

export interface SendPacketConfig {
  /** 释放包开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单包门数上限,可配不写死;超限分包另账。 */
  maxPacketDoors: number;
  /** 节材料相对包备好时刻的最大年龄(分钟),超龄挡下,可配。 */
  maxSectionAgeMinutes: number;
}

export const DEFAULT_SEND_PACKET_CONFIG: SendPacketConfig = {
  enabled: false,
  maxPacketDoors: 208,
  maxSectionAgeMinutes: 360,
};

/** 释放包快照(2026-12-25 17:15 CST):208 门 ready,可用释放包 0 个,真数未翻。 */
export const SEND_PACKET_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:15:00+08:00',
  readyDoors: 208,
  requiredSections: 6,
  usablePackets: 0,
  packetReady: false,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketInput {
  /** 释放包指针,签核绑定用。 */
  packetRef: string;
  /** 送判范围指针(批次/清单 id)。 */
  scopeRef: string;
  /** 备包人标识。 */
  preparedBy: string;
  /** 包备好时刻 ISO。 */
  preparedAt: string;
  /** 包有效期截止 ISO;必填,无有效期不采信。 */
  expiresAt?: string | null;
  /** 声明门数;须与逐门清单实数全等。 */
  declaredDoorCount: number;
  /** 声明规范摘要;须与实算全等,未声明挡下。 */
  declaredDigest?: string | null;
  sections: readonly SendPacketSection[];
  doors: readonly SendPacketDoor[];
  /** 判定时刻 ISO。 */
  now: string;
}

export interface SendPacketVerdict {
  kind: 'meaning-engine-doors-send-packet';
  /** 包是否备齐且开关开;关着恒 false。 */
  packetReady: boolean;
  /** 挡因逐项点名;packetReady 时为空。 */
  blockReasons: string[];
  /** 实算规范摘要(FNV-1a 轻哈希,不冒充密码学签名)。 */
  packetDigest: string;
  /** 声明摘要是否与实算全等;未声明为 null 不垫 true。 */
  declaredDigestMatches: boolean | null;
  /** 清单实数门数。 */
  doorCount: number;
  /** ready 的必装节。 */
  readySections: SendPacketSectionId[];
  /** blocked 的必装节逐节点名。 */
  blockedSections: SendPacketSectionId[];
  /** unknown 的必装节逐节点名。 */
  unknownSections: SendPacketSectionId[];
  /** 没装的必装节逐节点名。 */
  missingSections: SendPacketSectionId[];
  /** 清单外多装的节逐节名,不凑数。 */
  unexpectedSections: string[];
  /** 缺入包证据的门逐门点名。 */
  doorsMissingEvidence: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const SHA256_RE = /^[0-9a-f]{64}$/;

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`send-packet ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`send-packet ${what} invalid time`);
  return t;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/** FNV-1a 轻哈希(与审计轨片同口径,不冒充密码学签名)。 */
function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/**
 * 释放包规范摘要:包头+六节+逐门排序后轻哈希,同内容恒同摘要,
 * 任一门/节/包头字段一改摘要即变。调用方备包时先算摘要再声明入包,
 * 判定侧实算对版,不拿旧摘要垫改过的包。
 */
export function computeSendPacketDigest(
  input: Pick<SendPacketInput, 'packetRef' | 'scopeRef' | 'preparedBy' | 'preparedAt' | 'expiresAt' | 'sections' | 'doors'>,
): string {
  const sectionLines = [...input.sections]
    .map((s) => `section:${s.sectionId}|${s.materialRef}|${s.materialSha256}|${s.status}`)
    .sort();
  const doorLines = [...input.doors]
    .map((d) => `door:${d.doorId}|${d.expectedSha256}`)
    .sort();
  return fnv1a([
    `packet:${input.packetRef}`,
    `scope:${input.scopeRef}`,
    `preparedBy:${input.preparedBy}`,
    `preparedAt:${input.preparedAt}`,
    `expiresAt:${input.expiresAt ?? ''}`,
    ...sectionLines,
    ...doorLines,
  ].join('\n'));
}

/**
 * 释放包判定:六节逐节过三态/证据/新鲜度,逐门过清单对账/证据,
 * 包头过有效期/门数/摘要对版,任一挡下即 packetReady=false 并逐项
 * 点名,不拿散件/旧材料/改过的包冒充备齐的释放包。
 */
export function evaluateSendPacket(
  input: SendPacketInput,
  config: Partial<SendPacketConfig> = {},
): SendPacketVerdict {
  const cfg: SendPacketConfig = { ...DEFAULT_SEND_PACKET_CONFIG, ...config };
  if (!Number.isInteger(cfg.maxPacketDoors) || cfg.maxPacketDoors <= 0) {
    throw new Error('send-packet maxPacketDoors config invalid');
  }
  if (!(cfg.maxSectionAgeMinutes > 0)) {
    throw new Error('send-packet section age config invalid');
  }
  if (!nonEmpty(input?.packetRef)) throw new Error('send-packet packetRef required');
  if (!nonEmpty(input.scopeRef)) throw new Error('send-packet scopeRef required');
  if (!nonEmpty(input.preparedBy)) throw new Error('send-packet preparedBy required');
  if (!Array.isArray(input.sections)) throw new Error('send-packet sections required');
  if (!Array.isArray(input.doors)) throw new Error('send-packet doors required');
  if (!Number.isInteger(input.declaredDoorCount) || input.declaredDoorCount < 0) {
    throw new Error('send-packet declaredDoorCount invalid');
  }
  const preparedAt = parseTime(input.preparedAt, 'preparedAt');
  const now = parseTime(input.now, 'now');
  if (preparedAt > now) throw new Error('send-packet preparedAt in future');

  const blockReasons: string[] = [];
  if (!cfg.enabled) blockReasons.push('disabled');

  // 包有效期:必填,恰到/过了即过期,不开永久包口子。
  if (!nonEmpty(input.expiresAt)) {
    blockReasons.push('missing-expiry');
  } else {
    const expiresAt = parseTime(input.expiresAt, 'expiresAt');
    if (expiresAt <= preparedAt) throw new Error('send-packet expiresAt not after preparedAt');
    if (now >= expiresAt) blockReasons.push('packet-expired');
  }

  // 六节逐节判定。
  const required = new Set<string>(SEND_PACKET_REQUIRED_SECTIONS);
  const seenSections = new Set<string>();
  const bySection = new Map<string, SendPacketSection>();
  const unexpectedSections: string[] = [];
  for (const s of input.sections) {
    if (!nonEmpty(s?.sectionId)) throw new Error('send-packet sectionId required');
    if (seenSections.has(s.sectionId)) throw new Error(`send-packet duplicate section: ${s.sectionId}`);
    seenSections.add(s.sectionId);
    if (s.status !== 'ready' && s.status !== 'blocked' && s.status !== 'unknown') {
      throw new Error(`send-packet section status invalid: ${s.sectionId}`);
    }
    if (!nonEmpty(s.materialRef)) throw new Error(`send-packet materialRef required: ${s.sectionId}`);
    if (!nonEmpty(s.materialSha256) || !SHA256_RE.test(s.materialSha256)) {
      throw new Error(`send-packet materialSha256 invalid: ${s.sectionId}`);
    }
    const sectionPreparedAt = parseTime(s.preparedAt, `section preparedAt ${s.sectionId}`);
    if (sectionPreparedAt > preparedAt) {
      throw new Error(`send-packet section prepared after packet: ${s.sectionId}`);
    }
    if (!required.has(s.sectionId)) {
      unexpectedSections.push(s.sectionId);
      continue;
    }
    bySection.set(s.sectionId, s);
  }

  const readySections: SendPacketSectionId[] = [];
  const blockedSections: SendPacketSectionId[] = [];
  const unknownSections: SendPacketSectionId[] = [];
  const missingSections: SendPacketSectionId[] = [];
  for (const sectionId of SEND_PACKET_REQUIRED_SECTIONS) {
    const s = bySection.get(sectionId);
    if (!s) {
      missingSections.push(sectionId);
      blockReasons.push(`missing-section:${sectionId}`);
      continue;
    }
    if (s.status === 'blocked') {
      blockedSections.push(sectionId);
      blockReasons.push(`section-blocked:${sectionId}`);
      continue;
    }
    if (s.status === 'unknown') {
      unknownSections.push(sectionId);
      blockReasons.push(`section-unknown:${sectionId}`);
      continue;
    }
    // status === 'ready':证据与新鲜度不过不采信,不进 readySections。
    let ok = true;
    if (!nonEmpty(s.evidenceRef)) {
      blockReasons.push(`missing-section-evidence:${sectionId}`);
      ok = false;
    }
    if (preparedAt - Date.parse(s.preparedAt) > cfg.maxSectionAgeMinutes * 60_000) {
      blockReasons.push(`stale-section:${sectionId}`);
      ok = false;
    }
    if (ok) readySections.push(sectionId);
  }

  // 逐门清单对账。
  const seenDoors = new Set<string>();
  const doorsMissingEvidence: string[] = [];
  for (const d of input.doors) {
    if (!nonEmpty(d?.doorId)) throw new Error('send-packet doorId required');
    if (seenDoors.has(d.doorId)) throw new Error(`send-packet duplicate door: ${d.doorId}`);
    seenDoors.add(d.doorId);
    if (!nonEmpty(d.expectedSha256) || !SHA256_RE.test(d.expectedSha256)) {
      throw new Error(`send-packet expectedSha256 invalid: ${d.doorId}`);
    }
    if (!nonEmpty(d.evidenceRef)) {
      doorsMissingEvidence.push(d.doorId);
      blockReasons.push(`missing-door-evidence:${d.doorId}`);
    }
  }
  const doorCount = input.doors.length;
  if (doorCount === 0) blockReasons.push('empty-packet');
  if (input.declaredDoorCount !== doorCount) {
    blockReasons.push(`door-count-mismatch:declared-${input.declaredDoorCount}-actual-${doorCount}`);
  }
  if (doorCount > cfg.maxPacketDoors) {
    blockReasons.push(`packet-too-large:${doorCount}-over-${cfg.maxPacketDoors}`);
  }

  // 规范摘要对版。
  const packetDigest = computeSendPacketDigest(input);
  let declaredDigestMatches: boolean | null = null;
  if (!nonEmpty(input.declaredDigest)) {
    blockReasons.push('missing-declared-digest');
  } else {
    declaredDigestMatches = input.declaredDigest === packetDigest;
    if (!declaredDigestMatches) blockReasons.push('digest-mismatch');
  }

  return {
    kind: 'meaning-engine-doors-send-packet',
    packetReady: blockReasons.length === 0,
    blockReasons,
    packetDigest,
    declaredDigestMatches,
    doorCount,
    readySections,
    blockedSections,
    unknownSections,
    missingSections,
    unexpectedSections,
    doorsMissingEvidence,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 释放包断言:包未备齐直接抛并逐项列挡因,不发出。 */
export function assertSendPacketReady(verdict: SendPacketVerdict): void {
  if (!verdict.packetReady) {
    throw new Error(
      `send packet blocked: ${verdict.blockReasons.join(', ')}`
      + ` (sections ready ${verdict.readySections.length}/${SEND_PACKET_REQUIRED_SECTIONS.length}`
      + `, doors ${verdict.doorCount})`,
    );
  }
}
