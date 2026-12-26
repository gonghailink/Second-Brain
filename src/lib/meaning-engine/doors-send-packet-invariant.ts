// 意义引擎释放包不变式口径 · 真接线新功能片 (liudi-new-s3w153-1225, 2026-12-25)
//
// 建在释放包前置(prerequisite)/后置(postcondition)片之旁:
// 前置管释放前门槛、后置管释放后该成立的条件,本片管不变式
// 本身——释放全程(备包/释放中/释放后)每一检查点都必须成立
// 的数值约束(件数守恒/会员开关/摘要稳定/配额界/无重复/
// 顺序界),任一检查点破一次即不变式破,不拿其余检查点
// 全过冒充全程成立:
// - 逐检查点重算:comparator gte/lte/eq 逐观测对 required
//   重算,未观测检查点恒不算过;破点逐件点名(相位+时刻),
//   首破时刻单列;claimedHeld 与重算不符点名,声称全程
//   成立而有破点直接抛。eq 须全等,接近不冒充相等。
// - 相位覆盖:requiredPhases 必须注入,未注入判
//   invariant-phases-not-injected 不垫判定;注入后缺任一
//   相位检查点判 invariant-phase-uncovered——只查释放后
//   不冒充全程不变。零检查点判 invariant-unproven。
// - 必备可选分账:mandatory 破恒挡且触发 halt-required
//   (须停发/冻结,不静默继续),optional 破逐件点名;每包
//   零 mandatory 判 no-mandatory-invariant,表空不冒充。
// - 不变式不可豁免:与前置/后置不同,mandatory 不变式
//   破了挂豁免判 invariant-waiver-forbidden,豁免不擦破点、
//   不暂缓 halt;optional 破的豁免四件齐才露出 waived、
//   不计 held。
// - 证据与时效:每检查点须 evidenceRef+checkedAt(不未来、
//   不早于备包),过期检查点不计过;maxCheckAgeSeconds
//   未注入恒 null 不判定,注入后过旧判 stale;dueSoon 窗
//   未注入不报、注入只报不挡。
// - 类别白名单六类:count-conservation/membership-switch/
//   digest-stability/quota-bound/no-duplicate/order-bound,
//   未知类别点名不计成立;同包 invariantId 重复点名。
// - 覆盖与声明:不变式数/必备数/成立数/检查点数/破点数
//   逐数重算,声明成立数对版;成立率分母零恒 null;观察
//   独立、证据/go 齐、摘要 64 位十六进制、门数界、空批
//   不通过、packetRef 重复抛、超批恒挡;声称已发出/已
//   送达抛——不变式成立不冒充送达。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,invariantClear 恒空、passed 恒 false、断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本不变式模型内在册案 0 个,真数未翻。
// 本片只判读释放包不变式,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketInvariantConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  maxCheckAgeSeconds: number | null;
  dueSoonWindowSeconds: number | null;
  /** 必须覆盖的相位;未注入恒 null 不垫判定。 */
  requiredPhases: string[] | null;
}

export const DEFAULT_SEND_PACKET_INVARIANT_CONFIG: SendPacketInvariantConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxCheckAgeSeconds: null,
  dueSoonWindowSeconds: null,
  requiredPhases: null,
};

export const SEND_PACKET_INVARIANT_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:07:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export type SendPacketInvariantKind =
  | 'count-conservation' | 'membership-switch' | 'digest-stability'
  | 'quota-bound' | 'no-duplicate' | 'order-bound';
export type SendPacketInvariantComparator = 'gte' | 'lte' | 'eq';
export type SendPacketInvariantPhase = 'prepared' | 'releasing' | 'released';

const KNOWN_KINDS: ReadonlySet<string> = new Set([
  'count-conservation', 'membership-switch', 'digest-stability',
  'quota-bound', 'no-duplicate', 'order-bound',
]);
const KNOWN_PHASES: ReadonlySet<string> = new Set(['prepared', 'releasing', 'released']);

export interface SendPacketInvariantCheckpoint {
  phase: string;
  observedValue: number | null;
  evidenceRef: string | null;
  checkedAt: string | null;
  expiresAt: string | null;
}

export interface SendPacketInvariantEntry {
  invariantId: string;
  kind: string;
  mandatory: boolean;
  comparator: SendPacketInvariantComparator;
  requiredValue: number;
  checkpoints: SendPacketInvariantCheckpoint[];
  waiverRef: string | null;
  waiverReason: string | null;
  waivedBy: string | null;
  waiverExpiresAt: string | null;
  claimedHeld: boolean;
}

export interface SendPacketInvariantPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  invariants: SendPacketInvariantEntry[];
}

export interface SendPacketInvariantCase {
  invariantCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketInvariantPacket[];
  claimedHeldCount: number | null;
  claimedAllHeld: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketInvariantFinding {
  code: string;
  packetRef: string | null;
  invariantId: string | null;
  detail: string;
}

export interface SendPacketInvariantResult {
  invariantCaseId: string;
  packetCount: number;
  invariantCount: number;
  mandatoryCount: number;
  optionalCount: number;
  heldCount: number;
  mandatoryHeldCount: number;
  checkpointCount: number;
  breachCount: number;
  waivedCount: number;
  heldRatio: number | null;
  breaches: { packetRef: string; invariantId: string; phase: string; checkedAt: string | null }[];
  firstBreachAt: string | null;
  unheld: { packetRef: string; invariantId: string; mandatory: boolean }[];
  waived: { packetRef: string; invariantId: string }[];
  dueSoon: { packetRef: string; invariantId: string; phase: string }[];
  haltRequired: boolean;
  findings: SendPacketInvariantFinding[];
  clear: boolean;
}

export interface SendPacketInvariantSummary {
  results: SendPacketInvariantResult[];
  invariantClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;

function parseTime(v: string | null): number | null {
  if (v === null) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

function thresholdHeld(cmp: SendPacketInvariantComparator, observed: number, required: number): boolean {
  if (cmp === 'gte') return observed >= required;
  if (cmp === 'lte') return observed <= required;
  return observed === required;
}

export function evaluateSendPacketInvariant(
  c: SendPacketInvariantCase,
  now: string,
  config: SendPacketInvariantConfig = DEFAULT_SEND_PACKET_INVARIANT_CONFIG,
): SendPacketInvariantResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('invariant judgement is not sent/delivered');
  }
  const findings: SendPacketInvariantFinding[] = [];
  const add = (code: string, packetRef: string | null, invariantId: string | null, detail: string) =>
    findings.push({ code, packetRef, invariantId, detail });
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('bad now');
  const packets = c.packets;
  const n = packets.length;
  const seenPacket = new Set<string>();
  for (const p of packets) {
    if (seenPacket.has(p.packetRef)) throw new Error(`duplicate packetRef ${p.packetRef}`);
    seenPacket.add(p.packetRef);
  }
  if (n === 0) add('empty-batch', null, null, '空批恒不通过');
  if (n > config.maxBatchPackets) add('batch-too-large', null, null, `单批 ${n} 超上限 ${config.maxBatchPackets} 须分批`);
  if (!c.evidenceRef) add('missing-evidence', null, null, '观察证据缺失');
  if (!c.goDecisionRef) add('missing-go-ref', null, null, '上游 go 引用缺失');
  if (c.observedBy === c.preparedBy) add('self-observed', null, null, '观察人不得是备包人');
  const observedMs = parseTime(c.observedAt);
  if (observedMs === null || observedMs > nowMs) add('bad-observed-at', null, null, '观察时刻坏或在未来');
  if (config.requiredPhases === null) {
    add('invariant-phases-not-injected', null, null, '必须相位未注入,不垫全程判定');
  } else {
    for (const ph of config.requiredPhases) {
      if (!KNOWN_PHASES.has(ph)) add('unknown-required-phase', null, null, `注入相位 ${ph} 不在白名单`);
    }
  }

  let invariantCount = 0;
  let mandatoryCount = 0;
  let optionalCount = 0;
  let heldCount = 0;
  let mandatoryHeldCount = 0;
  let checkpointCount = 0;
  const breaches: SendPacketInvariantResult['breaches'] = [];
  let firstBreachMs: number | null = null;
  let firstBreachAt: string | null = null;
  const unheld: SendPacketInvariantResult['unheld'] = [];
  const waived: SendPacketInvariantResult['waived'] = [];
  const dueSoon: SendPacketInvariantResult['dueSoon'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');
    const mandatoryHere = p.invariants.filter((e) => e.mandatory).length;
    if (mandatoryHere === 0) add('no-mandatory-invariant', p.packetRef, null, '零必备不变式,表不冒充全程成立');
    const seenId = new Set<string>();
    for (const e of p.invariants) {
      invariantCount++;
      const findingStart = findings.length;
      if (e.mandatory) mandatoryCount++; else optionalCount++;
      let ok = true;
      if (seenId.has(e.invariantId)) { add('duplicate-invariant', p.packetRef, e.invariantId, '同一不变式重复登记'); ok = false; }
      seenId.add(e.invariantId);
      if (!KNOWN_KINDS.has(e.kind)) { add('unknown-invariant-kind', p.packetRef, e.invariantId, `类别 ${e.kind} 不在白名单`); ok = false; }
      if (!Number.isFinite(e.requiredValue)) { add('bad-required-value', p.packetRef, e.invariantId, '要求值须有限数'); ok = false; }
      if (e.checkpoints.length === 0) {
        add('invariant-unproven', p.packetRef, e.invariantId, '零检查点,不变式未证不冒充成立');
        ok = false;
      }
      const phasesSeen = new Set<string>();
      for (const cp of e.checkpoints) {
        checkpointCount++;
        let cpOk = true;
        if (!KNOWN_PHASES.has(cp.phase)) {
          add('unknown-invariant-phase', p.packetRef, e.invariantId, `相位 ${cp.phase} 不在白名单`);
          cpOk = false;
        } else phasesSeen.add(cp.phase);
        if (cp.observedValue === null) {
          add('invariant-checkpoint-unobserved', p.packetRef, e.invariantId, `${cp.phase} 检查点未观测不算过`);
          cpOk = false;
        } else if (!Number.isFinite(cp.observedValue)) {
          add('bad-observed-value', p.packetRef, e.invariantId, '观测值须有限数');
          cpOk = false;
        } else if (Number.isFinite(e.requiredValue) && !thresholdHeld(e.comparator, cp.observedValue, e.requiredValue)) {
          add('invariant-breached', p.packetRef, e.invariantId,
            `${cp.phase} 观测 ${cp.observedValue} 破 ${e.comparator} ${e.requiredValue}`);
          cpOk = false;
        }
        if (!cp.evidenceRef) { add('invariant-checkpoint-no-evidence', p.packetRef, e.invariantId, `${cp.phase} 检查点须证据引用`); cpOk = false; }
        const checkedMs = parseTime(cp.checkedAt);
        if (cp.checkedAt === null || checkedMs === null) {
          add('invariant-checkpoint-unchecked', p.packetRef, e.invariantId, `${cp.phase} 无检查时刻不计过`);
          cpOk = false;
        } else {
          if (checkedMs > nowMs) { add('invariant-checked-in-future', p.packetRef, e.invariantId, '检查时刻在未来'); cpOk = false; }
          if (preparedMs !== null && checkedMs < preparedMs) {
            add('invariant-checked-before-prepared', p.packetRef, e.invariantId, '检查早于备包,旧证据不算本程');
            cpOk = false;
          }
          if (config.maxCheckAgeSeconds !== null && nowMs - checkedMs > config.maxCheckAgeSeconds * 1000) {
            add('invariant-check-stale', p.packetRef, e.invariantId, '检查过旧超注入上限');
            cpOk = false;
          }
        }
        const expiresMs = parseTime(cp.expiresAt);
        if (cp.expiresAt !== null && expiresMs === null) { add('bad-expires-at', p.packetRef, e.invariantId, '过期时刻坏'); cpOk = false; }
        else if (expiresMs !== null && expiresMs <= nowMs) {
          add('invariant-checkpoint-expired', p.packetRef, e.invariantId, `${cp.phase} 检查点已过期不计过`);
          cpOk = false;
        } else if (expiresMs !== null && config.dueSoonWindowSeconds !== null
          && expiresMs - nowMs <= config.dueSoonWindowSeconds * 1000) {
          dueSoon.push({ packetRef: p.packetRef, invariantId: e.invariantId, phase: cp.phase });
        }
        if (!cpOk) {
          ok = false;
          breaches.push({ packetRef: p.packetRef, invariantId: e.invariantId, phase: cp.phase, checkedAt: cp.checkedAt });
          if (checkedMs !== null && (firstBreachMs === null || checkedMs < firstBreachMs)) {
            firstBreachMs = checkedMs;
            firstBreachAt = cp.checkedAt;
          }
        }
      }
      if (config.requiredPhases !== null) {
        for (const ph of config.requiredPhases) {
          if (KNOWN_PHASES.has(ph) && !phasesSeen.has(ph)) {
            add('invariant-phase-uncovered', p.packetRef, e.invariantId, `缺 ${ph} 相位检查点,不冒充全程不变`);
            ok = false;
          }
        }
      }
      if (e.claimedHeld !== ok) {
        add('claimed-held-mismatch', p.packetRef, e.invariantId, `声明成立=${e.claimedHeld} 重算=${ok}`);
      }
      if (ok) {
        heldCount++;
        if (e.mandatory) mandatoryHeldCount++;
        if (e.waiverRef !== null) {
          add('waiver-on-held-invariant', p.packetRef, e.invariantId, '已成立不变式挂豁免,账目不清逐件点名');
        }
      } else if (e.mandatory) {
        // 必备不变式不可豁免:破了挂豁免本身点名,halt 不暂缓
        if (e.waiverRef !== null || e.waiverReason !== null || e.waivedBy !== null) {
          add('invariant-waiver-forbidden', p.packetRef, e.invariantId, '必备不变式不可豁免,豁免不擦破点');
        }
        unheld.push({ packetRef: p.packetRef, invariantId: e.invariantId, mandatory: true });
        add('invariant-unheld', p.packetRef, e.invariantId, '必备不变式未全程成立恒挡');
        add('halt-required', p.packetRef, e.invariantId, '必备不变式破须停发或冻结,不静默继续');
      } else {
        const waiverExpiresMs = parseTime(e.waiverExpiresAt);
        const waiverValid = e.waiverRef !== null && e.waiverReason !== null && e.waivedBy !== null
          && e.waivedBy !== c.preparedBy
          && (e.waiverExpiresAt === null || (waiverExpiresMs !== null && waiverExpiresMs > nowMs));
        if (waiverValid) {
          findings.splice(findingStart);
          waived.push({ packetRef: p.packetRef, invariantId: e.invariantId });
        } else {
          if (e.waiverRef !== null || e.waiverReason !== null || e.waivedBy !== null) {
            add('invalid-waiver', p.packetRef, e.invariantId, '豁免须指挥官引用+理由+非自批+未过期,缺一不暂缓');
          }
          unheld.push({ packetRef: p.packetRef, invariantId: e.invariantId, mandatory: false });
          add('optional-invariant-unheld', p.packetRef, e.invariantId, '可选不变式未全程成立逐件点名');
        }
      }
    }
  }

  if (c.claimedAllHeld && unheld.length > 0) {
    throw new Error('claimed all held but unheld invariants exist');
  }
  if (c.claimedHeldCount !== null && c.claimedHeldCount !== heldCount) {
    add('claimed-held-count-mismatch', null, null, `声明成立数 ${c.claimedHeldCount} 实算 ${heldCount}`);
  }

  return {
    invariantCaseId: c.invariantCaseId,
    packetCount: n,
    invariantCount,
    mandatoryCount,
    optionalCount,
    heldCount,
    mandatoryHeldCount,
    checkpointCount,
    breachCount: breaches.length,
    waivedCount: waived.length,
    heldRatio: invariantCount === 0 ? null : heldCount / invariantCount,
    breaches,
    firstBreachAt,
    unheld,
    waived,
    dueSoon,
    haltRequired: findings.some((f) => f.code === 'halt-required'),
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketInvariant(
  cases: SendPacketInvariantCase[],
  now: string,
  config: SendPacketInvariantConfig = DEFAULT_SEND_PACKET_INVARIANT_CONFIG,
): SendPacketInvariantSummary {
  const results = cases.map((c) => evaluateSendPacketInvariant(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, invariantClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.invariantCaseId);
  return {
    results,
    invariantClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketInvariantClear(
  summary: SendPacketInvariantSummary,
): void {
  if (!summary.passed) throw new Error('send packet invariant not clear');
}
