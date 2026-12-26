// 意义引擎释放包依赖口径 · 真接线新功能片 (liudi-new-s3w150-1225, 2026-12-25)
//
// 建在释放包优先序(precedence)/实到顺序(ordering)片之旁:
// 优先序管谁必须在谁之前释放、依赖图有没有环,顺序管声明
// 名次与实到次序对不对版,本片管依赖满足本身——每包声明的
// 外部依赖(源/服务/同批包)到底满足没满足、证据新不新鲜:
// - 硬软分账:hard 依赖未满足恒挡(dependency-unsatisfied),
//   soft 依赖未满足逐件点名(soft-dependency-unsatisfied)
//   不冒充硬挡也不许静默忽略;每包零 hard 依赖判
//   no-hard-dependency,依赖表为空不冒充无依赖已满足。
// - 满足重算不采信自报:observedDigest 须与 requiredDigest
//   全等、evidenceRef 须在、checkedAt 须不未来不早于备包、
//   expiresAt 未过,四件齐才算 satisfied;claimedSatisfied
//   与重算不符逐件点名,声称全满足而有未满足直接抛。
// - 版本钉:versionMode exact 须 observedVersion 与
//   requiredVersion 全等,at-least 须观测版本不低于要求
//   (逐段数值比较,坏版本逐件点名);未声明版本恒 null
//   不判定,不拿摘要满足冒充版本满足。
// - 同批包依赖:depRef 指向同批包时,observedDigest 须与
//   该包 packetDigest 全等,对方换包摘要变了旧满足自动失效
//   (stale-packet-dependency);自依赖/重复依赖逐件点名。
// - 时效:expiresAt 过期判 dependency-expired 不计满足;
//   maxCheckAgeSeconds 未注入恒 null 不判定,注入后检查
//   过旧判 dependency-check-stale;临近过期 dueSoon 只报
//   不挡(窗未注入恒 null)。
// - 覆盖与声明:满足数/硬满足数/软满足数逐数重算,声明
//   满足数对版;满足率分母零恒 null;观察人独立、证据/go
//   引用齐、摘要 64 位十六进制、门数界、空批不通过、
//   packetRef 重复抛、超批恒挡;声称已发出/已送达抛。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,dependencyClear 恒空、passed 恒 false、
//   断言抛。依赖判读 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本依赖模型内在册案 0 个,真数未翻。
// 本片只判读释放包依赖,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketDependencyConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  /** 检查最大年龄秒,未注入恒 null 不判定。 */
  maxCheckAgeSeconds: number | null;
  /** 临近过期窗秒,未注入恒 null 不报 dueSoon。 */
  dueSoonWindowSeconds: number | null;
}

export const DEFAULT_SEND_PACKET_DEPENDENCY_CONFIG: SendPacketDependencyConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxCheckAgeSeconds: null,
  dueSoonWindowSeconds: null,
};

export const SEND_PACKET_DEPENDENCY_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:04:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export type SendPacketDependencyKind = 'hard' | 'soft';
export type SendPacketDependencyVersionMode = 'exact' | 'at-least';

export interface SendPacketDependencyEntry {
  /** 被依赖对象引用:外部源/服务,或同批 packetRef。 */
  depRef: string;
  kind: SendPacketDependencyKind;
  /** 要求的摘要钉,64 位十六进制。 */
  requiredDigest: string;
  /** 实测观测摘要;未观测恒 null,不垫。 */
  observedDigest: string | null;
  requiredVersion: string | null;
  observedVersion: string | null;
  versionMode: SendPacketDependencyVersionMode | null;
  evidenceRef: string | null;
  checkedAt: string | null;
  expiresAt: string | null;
  claimedSatisfied: boolean;
}

export interface SendPacketDependencyPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  dependencies: SendPacketDependencyEntry[];
}

export interface SendPacketDependencyCase {
  dependencyCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketDependencyPacket[];
  claimedSatisfiedCount: number | null;
  claimedAllSatisfied: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketDependencyFinding {
  code: string;
  packetRef: string | null;
  depRef: string | null;
  detail: string;
}

export interface SendPacketDependencyResult {
  dependencyCaseId: string;
  packetCount: number;
  dependencyCount: number;
  hardCount: number;
  softCount: number;
  satisfiedCount: number;
  hardSatisfiedCount: number;
  softSatisfiedCount: number;
  satisfiedRatio: number | null;
  unsatisfied: { packetRef: string; depRef: string; kind: SendPacketDependencyKind }[];
  dueSoon: { packetRef: string; depRef: string }[];
  findings: SendPacketDependencyFinding[];
  clear: boolean;
}

export interface SendPacketDependencySummary {
  results: SendPacketDependencyResult[];
  dependencyClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const VERSION_RE = /^\d+(\.\d+)*$/;

function parseTime(v: string | null): number | null {
  if (v === null) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

/** 逐段数值比较:a<b 返回 -1,a=b 返回 0,a>b 返回 1;坏版本 null。 */
function compareVersion(a: string, b: string): number | null {
  if (!VERSION_RE.test(a) || !VERSION_RE.test(b)) return null;
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

export function evaluateSendPacketDependency(
  c: SendPacketDependencyCase,
  now: string,
  config: SendPacketDependencyConfig = DEFAULT_SEND_PACKET_DEPENDENCY_CONFIG,
): SendPacketDependencyResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('dependency judgement is not sent/delivered');
  }
  const findings: SendPacketDependencyFinding[] = [];
  const add = (code: string, packetRef: string | null, depRef: string | null, detail: string) =>
    findings.push({ code, packetRef, depRef, detail });
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('bad now');
  const packets = c.packets;
  const n = packets.length;
  const byRef = new Map<string, SendPacketDependencyPacket>();
  for (const p of packets) {
    if (byRef.has(p.packetRef)) throw new Error(`duplicate packetRef ${p.packetRef}`);
    byRef.set(p.packetRef, p);
  }
  if (n === 0) add('empty-batch', null, null, '空批恒不通过');
  if (n > config.maxBatchPackets) add('batch-too-large', null, null, `单批 ${n} 超上限 ${config.maxBatchPackets} 须分批`);
  if (!c.evidenceRef) add('missing-evidence', null, null, '观察证据缺失');
  if (!c.goDecisionRef) add('missing-go-ref', null, null, '上游 go 引用缺失');
  if (c.observedBy === c.preparedBy) add('self-observed', null, null, '观察人不得是备包人');
  const observedMs = parseTime(c.observedAt);
  if (observedMs === null || observedMs > nowMs) add('bad-observed-at', null, null, '观察时刻坏或在未来');

  let dependencyCount = 0;
  let hardCount = 0;
  let softCount = 0;
  let satisfiedCount = 0;
  let hardSatisfiedCount = 0;
  let softSatisfiedCount = 0;
  const unsatisfied: SendPacketDependencyResult['unsatisfied'] = [];
  const dueSoon: SendPacketDependencyResult['dueSoon'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');
    const hardHere = p.dependencies.filter((d) => d.kind === 'hard').length;
    if (hardHere === 0) add('no-hard-dependency', p.packetRef, null, '零硬依赖,依赖表不冒充已满足');
    const seenDep = new Set<string>();
    for (const d of p.dependencies) {
      dependencyCount++;
      if (d.kind === 'hard') hardCount++; else softCount++;
      let ok = true;
      if (d.depRef === p.packetRef) { add('self-dependency', p.packetRef, d.depRef, '不得依赖自己'); ok = false; }
      if (seenDep.has(d.depRef)) { add('duplicate-dependency', p.packetRef, d.depRef, '同一依赖重复登记'); ok = false; }
      seenDep.add(d.depRef);
      if (!DIGEST_RE.test(d.requiredDigest)) { add('bad-required-digest', p.packetRef, d.depRef, '要求摘要须 64 位十六进制'); ok = false; }
      if (d.observedDigest === null) { add('dependency-unobserved', p.packetRef, d.depRef, '未观测不垫满足'); ok = false; }
      else if (!DIGEST_RE.test(d.observedDigest)) { add('bad-observed-digest', p.packetRef, d.depRef, '观测摘要须 64 位十六进制'); ok = false; }
      else if (d.observedDigest !== d.requiredDigest) { add('dependency-digest-mismatch', p.packetRef, d.depRef, '观测摘要与要求钉不全等'); ok = false; }
      // 同批包依赖:观测须对上对方现行摘要,换包即失效
      const peer = byRef.get(d.depRef);
      if (peer && d.depRef !== p.packetRef && d.observedDigest !== null && d.observedDigest !== peer.packetDigest) {
        add('stale-packet-dependency', p.packetRef, d.depRef, '同批包摘要已变,旧满足失效');
        ok = false;
      }
      // 版本钉
      if (d.requiredVersion !== null || d.observedVersion !== null || d.versionMode !== null) {
        if (d.requiredVersion === null || d.observedVersion === null || d.versionMode === null) {
          add('version-pin-incomplete', p.packetRef, d.depRef, '版本钉三件须齐,不齐不判定满足');
          ok = false;
        } else {
          const cmp = compareVersion(d.observedVersion, d.requiredVersion);
          if (cmp === null) { add('bad-version', p.packetRef, d.depRef, '版本须逐段数值'); ok = false; }
          else if (d.versionMode === 'exact' && cmp !== 0) { add('version-mismatch', p.packetRef, d.depRef, `观测版本 ${d.observedVersion} 不等于要求 ${d.requiredVersion}`); ok = false; }
          else if (d.versionMode === 'at-least' && cmp < 0) { add('version-too-low', p.packetRef, d.depRef, `观测版本 ${d.observedVersion} 低于要求 ${d.requiredVersion}`); ok = false; }
        }
      }
      if (!d.evidenceRef) { add('dependency-no-evidence', p.packetRef, d.depRef, '满足须证据引用'); ok = false; }
      const checkedMs = parseTime(d.checkedAt);
      if (d.checkedAt === null || checkedMs === null) { add('dependency-unchecked', p.packetRef, d.depRef, '无检查时刻不计满足'); ok = false; }
      else {
        if (checkedMs > nowMs) { add('dependency-checked-in-future', p.packetRef, d.depRef, '检查时刻在未来'); ok = false; }
        if (preparedMs !== null && checkedMs < preparedMs) { add('dependency-checked-before-prepared', p.packetRef, d.depRef, '检查早于备包,旧证据不算'); ok = false; }
        if (config.maxCheckAgeSeconds !== null && nowMs - checkedMs > config.maxCheckAgeSeconds * 1000) {
          add('dependency-check-stale', p.packetRef, d.depRef, '检查过旧超注入上限');
          ok = false;
        }
      }
      const expiresMs = parseTime(d.expiresAt);
      if (d.expiresAt !== null && expiresMs === null) { add('bad-expires-at', p.packetRef, d.depRef, '过期时刻坏'); ok = false; }
      else if (expiresMs !== null && expiresMs <= nowMs) { add('dependency-expired', p.packetRef, d.depRef, '依赖满足已过期'); ok = false; }
      else if (expiresMs !== null && config.dueSoonWindowSeconds !== null
        && expiresMs - nowMs <= config.dueSoonWindowSeconds * 1000) {
        dueSoon.push({ packetRef: p.packetRef, depRef: d.depRef });
      }
      if (d.claimedSatisfied !== ok) {
        add('claimed-satisfied-mismatch', p.packetRef, d.depRef, `声明满足=${d.claimedSatisfied} 重算=${ok}`);
      }
      if (ok) {
        satisfiedCount++;
        if (d.kind === 'hard') hardSatisfiedCount++; else softSatisfiedCount++;
      } else {
        unsatisfied.push({ packetRef: p.packetRef, depRef: d.depRef, kind: d.kind });
        if (d.kind === 'hard') add('dependency-unsatisfied', p.packetRef, d.depRef, '硬依赖未满足恒挡');
        else add('soft-dependency-unsatisfied', p.packetRef, d.depRef, '软依赖未满足逐件点名');
      }
    }
  }

  if (c.claimedAllSatisfied && unsatisfied.length > 0) {
    throw new Error('claimed all satisfied but unsatisfied dependencies exist');
  }
  if (c.claimedSatisfiedCount !== null && c.claimedSatisfiedCount !== satisfiedCount) {
    add('claimed-satisfied-count-mismatch', null, null, `声明满足数 ${c.claimedSatisfiedCount} 实算 ${satisfiedCount}`);
  }

  return {
    dependencyCaseId: c.dependencyCaseId,
    packetCount: n,
    dependencyCount,
    hardCount,
    softCount,
    satisfiedCount,
    hardSatisfiedCount,
    softSatisfiedCount,
    satisfiedRatio: dependencyCount === 0 ? null : satisfiedCount / dependencyCount,
    unsatisfied,
    dueSoon,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketDependency(
  cases: SendPacketDependencyCase[],
  now: string,
  config: SendPacketDependencyConfig = DEFAULT_SEND_PACKET_DEPENDENCY_CONFIG,
): SendPacketDependencySummary {
  const results = cases.map((c) => evaluateSendPacketDependency(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, dependencyClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.dependencyCaseId);
  return {
    results,
    dependencyClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketDependencyClear(
  summary: SendPacketDependencySummary,
): void {
  if (!summary.passed) throw new Error('send packet dependency not clear');
}
