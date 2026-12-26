// 意义引擎释放包后置条件口径 · 真接线新功能片 (liudi-new-s3w152-1225, 2026-12-25)
//
// 建在释放包前置条件(prerequisite)/依赖(dependency)片之旁:
// 前置管释放前门槛过没过,依赖管外部对象满足没满足,本片管
// 释放后置条件本身——包放出去之后该成立的数值条件(回执数/
// 错误率/时延/会员态/审计落账/回滚就绪)到底成立没成立:
// - 门槛重算不采信自报:comparator gte/lte/eq 逐件拿
//   observedValue 对 requiredValue 重算,未观测恒 null 不垫
//   成立;claimedHeld 与重算不符逐件点名,声称全成立而有
//   未成立直接抛。eq 须全等,不拿接近冒充相等。
// - 时序铁律:后置检查时刻必须不早于释放时刻,释放前的
//   检查是旧证据不算后置成立;释放时刻在未来/缺失逐件点名。
//   最短观察窗 minObservationSeconds 未注入恒 null 不判定,
//   注入后释放后观察太短判 postcondition-observed-too-early,
//   不拿刚放出去的瞬间冒充已稳定成立。
// - 必备可选分账:mandatory 未成立恒挡且触发
//   rollback-required(须回滚/补救,不静默放过),optional
//   未成立逐件点名;每包零 mandatory 判
//   no-mandatory-postcondition,条件表为空不冒充已成立。
// - 豁免有账但不擦账:未成立条件可凭豁免暂缓回滚,豁免须
//   指挥官引用+理由+非自批+未过期四件齐;有效豁免逐件露出
//   waived 清单,豁免不冒充条件已成立——held 数与 waived
//   数分账,成立率只算真成立,豁免后仍欠补救账。
// - 证据与时效:成立须 evidenceRef+checkedAt(不未来不早于
//   释放),expiresAt 过期判 postcondition-expired 不计成立;
//   maxCheckAgeSeconds 未注入恒 null 不判定,注入后检查过旧
//   判 postcondition-check-stale;临近过期 dueSoon 只报不挡
//   (窗未注入恒 null)。
// - 类别白名单:kind 只认 receipt/error-rate/latency/
//   membership/audit/rollback 六类,未知类别逐件点名不计
//   成立;同包 postconditionId 重复逐件点名。
// - 覆盖与声明:成立数/必备成立数/豁免数逐数重算,声明
//   成立数对版;成立率分母零恒 null;观察人独立、证据/go
//   引用齐、摘要 64 位十六进制、门数界、空批不通过、
//   packetRef 重复抛、超批恒挡;声称已发出/已送达抛——
//   后置成立不冒充送达,送达须回执链另账。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,postconditionClear 恒空、passed 恒 false、
//   断言抛。后置判读 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本后置模型内在册案 0 个,真数未翻。
// 本片只判读释放包后置条件,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketPostconditionConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  /** 检查最大年龄秒,未注入恒 null 不判定。 */
  maxCheckAgeSeconds: number | null;
  /** 临近过期窗秒,未注入恒 null 不报 dueSoon。 */
  dueSoonWindowSeconds: number | null;
  /** 释放后最短观察秒,未注入恒 null 不判定。 */
  minObservationSeconds: number | null;
}

export const DEFAULT_SEND_PACKET_POSTCONDITION_CONFIG: SendPacketPostconditionConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxCheckAgeSeconds: null,
  dueSoonWindowSeconds: null,
  minObservationSeconds: null,
};

export const SEND_PACKET_POSTCONDITION_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:06:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export type SendPacketPostconditionKind =
  | 'receipt' | 'error-rate' | 'latency' | 'membership' | 'audit' | 'rollback';
export type SendPacketPostconditionComparator = 'gte' | 'lte' | 'eq';

const KNOWN_KINDS: ReadonlySet<string> = new Set([
  'receipt', 'error-rate', 'latency', 'membership', 'audit', 'rollback',
]);

export interface SendPacketPostconditionEntry {
  postconditionId: string;
  kind: string;
  mandatory: boolean;
  comparator: SendPacketPostconditionComparator;
  requiredValue: number;
  /** 实测值;未观测恒 null,不垫成立。 */
  observedValue: number | null;
  evidenceRef: string | null;
  checkedAt: string | null;
  expiresAt: string | null;
  /** 豁免三件:指挥官引用+理由+豁免人;无豁免恒 null。 */
  waiverRef: string | null;
  waiverReason: string | null;
  waivedBy: string | null;
  waiverExpiresAt: string | null;
  claimedHeld: boolean;
}

export interface SendPacketPostconditionPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  /** 释放时刻;后置检查不得早于此。 */
  releasedAt: string | null;
  postconditions: SendPacketPostconditionEntry[];
}

export interface SendPacketPostconditionCase {
  postconditionCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketPostconditionPacket[];
  claimedHeldCount: number | null;
  claimedAllHeld: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketPostconditionFinding {
  code: string;
  packetRef: string | null;
  postconditionId: string | null;
  detail: string;
}

export interface SendPacketPostconditionResult {
  postconditionCaseId: string;
  packetCount: number;
  postconditionCount: number;
  mandatoryCount: number;
  optionalCount: number;
  heldCount: number;
  mandatoryHeldCount: number;
  waivedCount: number;
  heldRatio: number | null;
  unheld: { packetRef: string; postconditionId: string; mandatory: boolean }[];
  waived: { packetRef: string; postconditionId: string }[];
  dueSoon: { packetRef: string; postconditionId: string }[];
  rollbackRequired: boolean;
  findings: SendPacketPostconditionFinding[];
  clear: boolean;
}

export interface SendPacketPostconditionSummary {
  results: SendPacketPostconditionResult[];
  postconditionClear: string[];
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

function thresholdHeld(cmp: SendPacketPostconditionComparator, observed: number, required: number): boolean {
  if (cmp === 'gte') return observed >= required;
  if (cmp === 'lte') return observed <= required;
  return observed === required;
}

export function evaluateSendPacketPostcondition(
  c: SendPacketPostconditionCase,
  now: string,
  config: SendPacketPostconditionConfig = DEFAULT_SEND_PACKET_POSTCONDITION_CONFIG,
): SendPacketPostconditionResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('postcondition judgement is not sent/delivered');
  }
  const findings: SendPacketPostconditionFinding[] = [];
  const add = (code: string, packetRef: string | null, postconditionId: string | null, detail: string) =>
    findings.push({ code, packetRef, postconditionId, detail });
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

  let postconditionCount = 0;
  let mandatoryCount = 0;
  let optionalCount = 0;
  let heldCount = 0;
  let mandatoryHeldCount = 0;
  const unheld: SendPacketPostconditionResult['unheld'] = [];
  const waived: SendPacketPostconditionResult['waived'] = [];
  const dueSoon: SendPacketPostconditionResult['dueSoon'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');
    const releasedMs = parseTime(p.releasedAt);
    if (p.releasedAt === null || releasedMs === null) {
      add('not-released', p.packetRef, null, '无释放时刻,后置条件无从成立');
    } else {
      if (releasedMs > nowMs) add('released-in-future', p.packetRef, null, '释放时刻在未来');
      if (preparedMs !== null && releasedMs < preparedMs) add('released-before-prepared', p.packetRef, null, '释放早于备包,时序坏');
    }
    const mandatoryHere = p.postconditions.filter((e) => e.mandatory).length;
    if (mandatoryHere === 0) add('no-mandatory-postcondition', p.packetRef, null, '零必备后置,条件表不冒充已成立');
    const seenId = new Set<string>();
    for (const e of p.postconditions) {
      postconditionCount++;
      const findingStart = findings.length;
      if (e.mandatory) mandatoryCount++; else optionalCount++;
      let ok = true;
      if (releasedMs === null) ok = false;
      if (seenId.has(e.postconditionId)) { add('duplicate-postcondition', p.packetRef, e.postconditionId, '同一条件重复登记'); ok = false; }
      seenId.add(e.postconditionId);
      if (!KNOWN_KINDS.has(e.kind)) { add('unknown-postcondition-kind', p.packetRef, e.postconditionId, `类别 ${e.kind} 不在白名单`); ok = false; }
      if (!Number.isFinite(e.requiredValue)) { add('bad-required-value', p.packetRef, e.postconditionId, '要求值须有限数'); ok = false; }
      if (e.observedValue === null) { add('postcondition-unobserved', p.packetRef, e.postconditionId, '未观测不垫成立'); ok = false; }
      else if (!Number.isFinite(e.observedValue)) { add('bad-observed-value', p.packetRef, e.postconditionId, '观测值须有限数'); ok = false; }
      else if (Number.isFinite(e.requiredValue) && !thresholdHeld(e.comparator, e.observedValue, e.requiredValue)) {
        add('postcondition-threshold-unheld', p.packetRef, e.postconditionId,
          `观测 ${e.observedValue} 未过 ${e.comparator} ${e.requiredValue}`);
        ok = false;
      }
      if (!e.evidenceRef) { add('postcondition-no-evidence', p.packetRef, e.postconditionId, '成立须证据引用'); ok = false; }
      const checkedMs = parseTime(e.checkedAt);
      if (e.checkedAt === null || checkedMs === null) { add('postcondition-unchecked', p.packetRef, e.postconditionId, '无检查时刻不计成立'); ok = false; }
      else {
        if (checkedMs > nowMs) { add('postcondition-checked-in-future', p.packetRef, e.postconditionId, '检查时刻在未来'); ok = false; }
        if (releasedMs !== null && checkedMs < releasedMs) {
          add('postcondition-checked-before-release', p.packetRef, e.postconditionId, '检查早于释放,旧证据不算后置成立');
          ok = false;
        }
        if (releasedMs !== null && config.minObservationSeconds !== null
          && checkedMs - releasedMs < config.minObservationSeconds * 1000) {
          add('postcondition-observed-too-early', p.packetRef, e.postconditionId, '释放后观察太短未满注入最短窗');
          ok = false;
        }
        if (config.maxCheckAgeSeconds !== null && nowMs - checkedMs > config.maxCheckAgeSeconds * 1000) {
          add('postcondition-check-stale', p.packetRef, e.postconditionId, '检查过旧超注入上限');
          ok = false;
        }
      }
      const expiresMs = parseTime(e.expiresAt);
      if (e.expiresAt !== null && expiresMs === null) { add('bad-expires-at', p.packetRef, e.postconditionId, '过期时刻坏'); ok = false; }
      else if (expiresMs !== null && expiresMs <= nowMs) { add('postcondition-expired', p.packetRef, e.postconditionId, '后置成立已过期'); ok = false; }
      else if (expiresMs !== null && config.dueSoonWindowSeconds !== null
        && expiresMs - nowMs <= config.dueSoonWindowSeconds * 1000) {
        dueSoon.push({ packetRef: p.packetRef, postconditionId: e.postconditionId });
      }
      if (e.claimedHeld !== ok) {
        add('claimed-held-mismatch', p.packetRef, e.postconditionId, `声明成立=${e.claimedHeld} 重算=${ok}`);
      }
      if (ok) {
        heldCount++;
        if (e.mandatory) mandatoryHeldCount++;
        if (e.waiverRef !== null) {
          add('waiver-on-held-postcondition', p.packetRef, e.postconditionId, '已成立条件挂豁免,账目不清逐件点名');
        }
      } else {
        // 未成立:豁免四件齐才暂缓回滚,露出不藏,不计 held,补救账仍欠
        const waiverExpiresMs = parseTime(e.waiverExpiresAt);
        const waiverValid = e.waiverRef !== null && e.waiverReason !== null && e.waivedBy !== null
          && e.waivedBy !== c.preparedBy
          && (e.waiverExpiresAt === null || (waiverExpiresMs !== null && waiverExpiresMs > nowMs));
        if (waiverValid) {
          findings.splice(findingStart);
          waived.push({ packetRef: p.packetRef, postconditionId: e.postconditionId });
        } else {
          if (e.waiverRef !== null || e.waiverReason !== null || e.waivedBy !== null) {
            add('invalid-waiver', p.packetRef, e.postconditionId, '豁免须指挥官引用+理由+非自批+未过期,缺一不暂缓');
          }
          unheld.push({ packetRef: p.packetRef, postconditionId: e.postconditionId, mandatory: e.mandatory });
          if (e.mandatory) {
            add('postcondition-unheld', p.packetRef, e.postconditionId, '必备后置未成立恒挡');
            add('rollback-required', p.packetRef, e.postconditionId, '必备后置未成立须回滚或补救,不静默放过');
          } else add('optional-postcondition-unheld', p.packetRef, e.postconditionId, '可选后置未成立逐件点名');
        }
      }
    }
  }

  if (c.claimedAllHeld && unheld.length > 0) {
    throw new Error('claimed all held but unheld postconditions exist');
  }
  if (c.claimedHeldCount !== null && c.claimedHeldCount !== heldCount) {
    add('claimed-held-count-mismatch', null, null, `声明成立数 ${c.claimedHeldCount} 实算 ${heldCount}`);
  }

  return {
    postconditionCaseId: c.postconditionCaseId,
    packetCount: n,
    postconditionCount,
    mandatoryCount,
    optionalCount,
    heldCount,
    mandatoryHeldCount,
    waivedCount: waived.length,
    heldRatio: postconditionCount === 0 ? null : heldCount / postconditionCount,
    unheld,
    waived,
    dueSoon,
    rollbackRequired: findings.some((f) => f.code === 'rollback-required'),
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketPostcondition(
  cases: SendPacketPostconditionCase[],
  now: string,
  config: SendPacketPostconditionConfig = DEFAULT_SEND_PACKET_POSTCONDITION_CONFIG,
): SendPacketPostconditionSummary {
  const results = cases.map((c) => evaluateSendPacketPostcondition(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, postconditionClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.postconditionCaseId);
  return {
    results,
    postconditionClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketPostconditionClear(
  summary: SendPacketPostconditionSummary,
): void {
  if (!summary.passed) throw new Error('send packet postcondition not clear');
}
