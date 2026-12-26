// 意义引擎释放包指纹口径 · 真接线新功能片 (liudi-new-s3w170-1225, 2026-12-25)
//
// 建在释放包封印/校验/水位片之上:封印管包封没封、校验管
// 谁核过、 水位管分区推到哪,本片管指纹本身——用什么算法、
// 按什么规范化口径、对哪些组件算、截没截断、撞没撞车,
// 算出指纹不等于已真发出:
// - 指纹绑死包:每案须 fingerprintCaseId+packetRef+
//   packetDigest+currentDigest 全等+备包人+申请人+上游 go
//   引用+指纹引用;摘要变恒挡须重算指纹。声称已发出/已
//   送达直接抛;指纹不是签名也不是加密,声称已签名/已加密
//   逐件点名 fingerprint-not-signature / -not-encryption,
//   不许拿指纹冒充签名放行。
// - 算法强度先行:白名单 sha256/sha512/sha3-256/blake3,
//   指纹 hex 长度须与算法位数全等(256 位=64 hex、
//   512 位=128 hex),长度不符恒挡;md5/sha1 判
//   weak-algorithm 恒挡,未知算法点名。截断须明标
//   truncatedToBits 且不得低于 128 位,低于恒挡
//   truncation-too-short——短指纹碰撞面大不许冒充全长;
//   未明标截断而长度短于全长同样恒挡。前缀相同不等于
//   相等:声称靠前缀匹配判等恒挡 prefix-match-not-equal。
// - 规范化口径必须齐:canonicalProfile 白名单
//   (json-sorted-keys-utf8 / cbor-deterministic /
//   raw-bytes-manifest),缺失判 fingerprint-not-canonical
//   ——同一包两种序列化算出两指纹不许各说各话;raw-bytes
//   须带清单引用。未知规范化点名。
// - 组件清单逐件重算:组件未注入(null)恒挡不垫;必备
//   组件类 payload/manifest/membership-scope 缺一逐件
//   点名 missing-required-component——只对载荷算指纹、
//   把会员范围换掉指纹不变的把戏恒挡。组件 id 唯一、
//   摘要 64 位、字节长非负整数,必备组件零字节恒挡;
//   总字节/组件数声明逐数对版。标签冒充权限/credential
//   恒挡。组合校验值按组件 id 排序对
//   id:kind:digest:byteLength 做 FNV-1a 64 重算,明标
//   只是清单对版校验、不冒充密码学指纹本身;声明组合值
//   不符恒挡 composite-check-mismatch,组件被换/被删/
//   被改字节长都会露出。
// - 碰撞与双算法:同批不同包指纹全等判
//   fingerprint-collision-suspect 逐件点名,同包一笔未
//   终态;第二算法交叉核可选,给了须与主算法不同且长度
//   对版,同算法冒充双核点名——单算法被攻破时双核才有
//   意义,没给只登记不判定。
// - 来源分账:算指纹人不得是备包人,须时刻+证据不得
//   未来;high/critical 核指纹人独立。指纹观测新鲜度
//   上限未注入恒 null、超限 fingerprint-stale。结果
//   有效期必填,过期 fingerprint-expired 恒挡须重算,
//   临近 dueSoon。重算有界:须上一指纹引用+成因,次数
//   封顶可配。partial 剩余如实报整批恒不通过;幂等
//   唯一;生效未到 awaiting-effective,异议恒挡,
//   取代/召回 moot,空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读
//   照常、fingerprintClear 恒空、passed 恒 false、断言抛。
//   算指纹 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册指纹案 0 个,真数未翻。
// 本片只判读释放包指纹案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketFingerprintPriority = 'normal' | 'high' | 'critical';
export type SendPacketFingerprintAlgorithm =
  | 'sha256' | 'sha512' | 'sha3-256' | 'blake3' | 'md5' | 'sha1' | string;
export type SendPacketCanonicalProfile =
  | 'json-sorted-keys-utf8' | 'cbor-deterministic' | 'raw-bytes-manifest' | string;
export type SendPacketComponentKind =
  | 'payload' | 'manifest' | 'membership-scope' | 'routing' | 'consent' | 'other';
export type SendPacketReFingerprintCause =
  | 'content-change' | 'algorithm-upgrade' | 'canonical-change' | 'commander-order';

export interface SendPacketFingerprintConfig {
  enabled: boolean;
  maxEntries: number;
  maxComponents: number;
  maxReFingerprints: number;
  dueSoonHours: number;
  minTruncatedBits: number;
}

export const DEFAULT_SEND_PACKET_FINGERPRINT_CONFIG: SendPacketFingerprintConfig = {
  enabled: false,
  maxEntries: 500,
  maxComponents: 1024,
  maxReFingerprints: 3,
  dueSoonHours: 2,
  minTruncatedBits: 128,
};

export const SEND_PACKET_FINGERPRINT_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:31:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  fingerprintClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const ALGORITHM_BITS: Record<string, number> = {
  sha256: 256,
  sha512: 512,
  'sha3-256': 256,
  blake3: 256,
};
const WEAK_ALGORITHMS = new Set(['md5', 'sha1']);
const CANONICAL_PROFILES = new Set([
  'json-sorted-keys-utf8',
  'cbor-deterministic',
  'raw-bytes-manifest',
]);
const REQUIRED_KINDS: SendPacketComponentKind[] = [
  'payload',
  'manifest',
  'membership-scope',
];
const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const HEX_RE = /^[0-9a-f]+$/;
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketFingerprintComponent {
  componentId: string;
  kind: SendPacketComponentKind;
  digest: string;
  byteLength: number;
  required?: boolean;
  componentLabel?: string | null;
}

export interface SendPacketFingerprintCase {
  fingerprintCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  fingerprintRef?: string | null;
  priority: SendPacketFingerprintPriority;
  algorithm: SendPacketFingerprintAlgorithm;
  /** 指纹 hex 值;长度须与算法/截断位数全等。 */
  fingerprintHex?: string | null;
  /** 明标截断位数;未注入恒按全长判。 */
  truncatedToBits?: number | null;
  /** 声称靠前缀匹配判等;恒挡。 */
  claimedPrefixMatchEqual?: boolean;
  canonicalProfile?: SendPacketCanonicalProfile | null;
  manifestRef?: string | null;
  /** 组件清单;未注入(null)恒挡不垫。 */
  components?: SendPacketFingerprintComponent[] | null;
  declaredComponentCount?: number | null;
  declaredTotalBytes?: number | null;
  /** 声明组合校验值(FNV-1a 清单对版,非密码学指纹);注入逐字对版。 */
  declaredCompositeCheck?: string | null;
  secondaryAlgorithm?: SendPacketFingerprintAlgorithm | null;
  secondaryFingerprintHex?: string | null;
  computedBy: string;
  computedAt: string;
  computeEvidenceRef?: string | null;
  /** 指纹新鲜度上限秒;未注入恒 null 不判定。 */
  maxFingerprintAgeSeconds?: number | null;
  reportExpiresAt: string;
  verifierId?: string | null;
  reFingerprintCount?: number;
  previousFingerprintRef?: string | null;
  reFingerprintCause?: SendPacketReFingerprintCause | null;
  partial?: boolean;
  remainingCount?: number;
  effectiveAt?: string | null;
  objectionRef?: string | null;
  supersededByRef?: string | null;
  recalledRef?: string | null;
  idempotencyKey: string;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  claimedSigned?: boolean;
  claimedEncrypted?: boolean;
}

export interface SendPacketFingerprintResult {
  fingerprintCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  algorithm: string;
  algorithmBits: number | null;
  effectiveBits: number | null;
  componentCount: number | null;
  totalBytes: number | null;
  compositeCheck: string | null;
  requiredKindsPresent: string[];
}

export interface SendPacketFingerprintSummary {
  results: SendPacketFingerprintResult[];
  fingerprintClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}

/** FNV-1a 64 清单组合校验:只对版组件清单,不冒充密码学指纹。 */
export function computeSendPacketCompositeCheck(
  components: SendPacketFingerprintComponent[],
): string {
  const sorted = [...components].sort((a, b) =>
    a.componentId < b.componentId ? -1 : a.componentId > b.componentId ? 1 : 0,
  );
  const text = sorted
    .map((c) => `${c.componentId}:${c.kind}:${c.digest}:${c.byteLength}`)
    .join('\n');
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= BigInt(text.charCodeAt(i) & 0xff);
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, '0');
}

function checkFingerprintLength(
  blockers: string[],
  algorithm: string,
  hex: string | null | undefined,
  truncatedToBits: number | null | undefined,
  minTruncatedBits: number,
  prefix: string,
): { algorithmBits: number | null; effectiveBits: number | null } {
  if (WEAK_ALGORITHMS.has(algorithm)) {
    blockers.push(`${prefix}weak-algorithm:${algorithm}`);
    return { algorithmBits: null, effectiveBits: null };
  }
  const bits = ALGORITHM_BITS[algorithm];
  if (bits == null) {
    blockers.push(`${prefix}unknown-algorithm:${algorithm}`);
    return { algorithmBits: null, effectiveBits: null };
  }
  if (!hex || !HEX_RE.test(hex)) {
    blockers.push(`${prefix}fingerprint-hex-missing`);
    return { algorithmBits: bits, effectiveBits: null };
  }
  const hexBits = hex.length * 4;
  if (truncatedToBits != null) {
    if (!Number.isInteger(truncatedToBits) || truncatedToBits <= 0 ||
        truncatedToBits >= bits) {
      blockers.push(`${prefix}bad-truncation:${truncatedToBits}`);
    } else if (truncatedToBits < minTruncatedBits) {
      blockers.push(`${prefix}truncation-too-short:${truncatedToBits}`);
    }
    if (hexBits !== truncatedToBits) {
      blockers.push(`${prefix}fingerprint-length-mismatch:${hexBits}!=${truncatedToBits}`);
    }
    return { algorithmBits: bits, effectiveBits: truncatedToBits };
  }
  if (hexBits !== bits) {
    blockers.push(`${prefix}fingerprint-length-mismatch:${hexBits}!=${bits}`);
  }
  return { algorithmBits: bits, effectiveBits: hexBits };
}

export function summarizeSendPacketFingerprint(
  cases: SendPacketFingerprintCase[],
  now: string,
  config: SendPacketFingerprintConfig = DEFAULT_SEND_PACKET_FINGERPRINT_CONFIG,
): SendPacketFingerprintSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many fingerprint cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const fingerprintOwner = new Map<string, string>();
  const results: SendPacketFingerprintResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`fingerprint case ${c.fingerprintCaseId} claims sent/delivered`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (c.claimedSigned) blockers.push('fingerprint-not-signature');
    if (c.claimedEncrypted) blockers.push('fingerprint-not-encryption');
    if (c.claimedPrefixMatchEqual) blockers.push('prefix-match-not-equal');
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) {
      blockers.push('packet-digest-missing');
    }
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.fingerprintRef) blockers.push('fingerprint-ref-missing');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    const { algorithmBits, effectiveBits } = checkFingerprintLength(
      blockers, c.algorithm, c.fingerprintHex, c.truncatedToBits,
      config.minTruncatedBits, '',
    );
    if (c.fingerprintHex && HEX_RE.test(c.fingerprintHex)) {
      const key = `${c.algorithm}:${c.fingerprintHex}`;
      const owner = fingerprintOwner.get(key);
      if (owner != null && owner !== c.packetRef) {
        blockers.push(`fingerprint-collision-suspect:${owner}`);
      } else {
        fingerprintOwner.set(key, c.packetRef);
      }
    }
    if (c.secondaryAlgorithm != null) {
      if (c.secondaryAlgorithm === c.algorithm) {
        blockers.push('secondary-same-algorithm');
      } else {
        checkFingerprintLength(
          blockers, c.secondaryAlgorithm, c.secondaryFingerprintHex, null,
          config.minTruncatedBits, 'secondary-',
        );
      }
    }

    if (!c.canonicalProfile) blockers.push('fingerprint-not-canonical');
    else if (!CANONICAL_PROFILES.has(c.canonicalProfile)) {
      blockers.push(`unknown-canonical-profile:${c.canonicalProfile}`);
    } else if (c.canonicalProfile === 'raw-bytes-manifest' && !c.manifestRef) {
      blockers.push('manifest-ref-missing');
    }

    const components = c.components ?? null;
    if (components == null) blockers.push('components-not-injected');
    if ((components?.length ?? 0) > config.maxComponents) {
      blockers.push('too-many-components');
    }
    if (components != null && components.length === 0) blockers.push('no-components');
    const seenComponents = new Set<string>();
    const kindsPresent = new Set<string>();
    let totalBytes: number | null = components == null ? null : 0;
    for (const comp of components ?? []) {
      if (seenComponents.has(comp.componentId)) {
        blockers.push(`duplicate-component:${comp.componentId}`);
      }
      seenComponents.add(comp.componentId);
      kindsPresent.add(comp.kind);
      if (!DIGEST_RE.test(comp.digest)) {
        blockers.push(`bad-component-digest:${comp.componentId}`);
      }
      if (!Number.isInteger(comp.byteLength) || comp.byteLength < 0) {
        blockers.push(`bad-component-bytes:${comp.componentId}`);
      } else {
        totalBytes = (totalBytes ?? 0) + comp.byteLength;
        if ((comp.required || REQUIRED_KINDS.includes(comp.kind)) &&
            comp.byteLength === 0) {
          blockers.push(`required-component-empty:${comp.componentId}`);
        }
      }
      const label = (comp.componentLabel ?? '').toLowerCase();
      if (FORBIDDEN_LABELS.some((f) => label.includes(f)) ||
          FORBIDDEN_VALUES.some((f) => label.includes(f))) {
        blockers.push(`label-forbidden:${comp.componentId}`);
      }
    }
    if (components != null) {
      for (const kind of REQUIRED_KINDS) {
        if (!kindsPresent.has(kind)) {
          blockers.push(`missing-required-component:${kind}`);
        }
      }
    }
    const componentCount = components == null ? null : components.length;
    const compositeCheck = components != null && components.length > 0
      ? computeSendPacketCompositeCheck(components)
      : null;
    if (c.declaredComponentCount != null &&
        c.declaredComponentCount !== componentCount) {
      blockers.push('declared-component-count-mismatch');
    }
    if (c.declaredTotalBytes != null && c.declaredTotalBytes !== totalBytes) {
      blockers.push('declared-total-bytes-mismatch');
    }
    if (c.declaredCompositeCheck != null &&
        c.declaredCompositeCheck !== compositeCheck) {
      blockers.push('composite-check-mismatch');
    }

    if (c.computedBy === c.preparedBy) blockers.push('self-compute');
    if (!c.computeEvidenceRef) blockers.push('evidence-missing');
    const computedMs = parseTime(c.computedAt, 'computedAt');
    if (computedMs > nowMs) blockers.push('computed-in-future');
    else if (c.maxFingerprintAgeSeconds != null &&
             (nowMs - computedMs) / 1000 > c.maxFingerprintAgeSeconds) {
      blockers.push('fingerprint-stale');
    }
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.computedBy ||
         c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.reportExpiresAt, 'reportExpiresAt');
    if (expMs <= nowMs) blockers.push('fingerprint-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    const reCount = c.reFingerprintCount ?? 0;
    if (reCount > config.maxReFingerprints) blockers.push('re-fingerprint-cap-exceeded');
    if (reCount > 0 && (!c.previousFingerprintRef || !c.reFingerprintCause)) {
      blockers.push('re-fingerprint-ref-or-cause-missing');
    }
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) {
      blockers.push('awaiting-effective');
    }
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'fingerprint-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'fingerprint-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      fingerprintCaseId: c.fingerprintCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      algorithm: c.algorithm,
      algorithmBits,
      effectiveBits,
      componentCount,
      totalBytes,
      compositeCheck,
      requiredKindsPresent: REQUIRED_KINDS.filter((k) => kindsPresent.has(k)),
    };
  });
  if (cases.length === 0) {
    return {
      results, fingerprintClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'fingerprint-ready')
        .map((r) => r.fingerprintCaseId)
    : [];
  return {
    results,
    fingerprintClear: clear,
    passed: clear.length === results.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketFingerprintClear(
  summary: SendPacketFingerprintSummary,
): void {
  if (!summary.passed) throw new Error('send packet fingerprint not clear');
}
