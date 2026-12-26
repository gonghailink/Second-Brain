// 意义引擎释放包前置条件口径 · 真接线新功能片 (liudi-new-s3w151-1225, 2026-12-25)
//
// 建在释放包依赖(dependency)/优先序(precedence)片之旁:
// 依赖管每包声明的外部对象(源/服务/同批包)满足没满足,
// 优先序管谁必须在谁之前释放,本片管释放前置条件本身——
// 数值门槛(配额余量/审批数/错误率/窗口余量等)到底过没过、
// 豁免合不合规、证据新不新鲜:
// - 门槛重算不采信自报:comparator gte/lte/eq 逐件拿
//   observedValue 对 requiredValue 重算,未观测恒 null 不垫
//   通过;claimedMet 与重算不符逐件点名,声称全过而有未过
//   直接抛。eq 须全等,不拿接近冒充相等。
// - 必备可选分账:mandatory 未过恒挡(prerequisite-unmet),
//   optional 未过逐件点名不冒充硬挡也不静默忽略;每包零
//   mandatory 判 no-mandatory-prerequisite,条件表为空不
//   冒充无条件已可放。
// - 豁免有账:未过条件可凭豁免放行,但豁免须指挥官引用+
//   理由+未过期三件齐,自批(豁免人=备包人)恒挡;有效豁免
//   逐件露出 waived 清单不藏,豁免不冒充条件已过——met 数
//   与 waived 数分账,过率只算真过。
// - 证据与时效:过门槛须 evidenceRef+checkedAt(不未来不
//   早于备包),expiresAt 过期判 prerequisite-expired 不计
//   过;maxCheckAgeSeconds 未注入恒 null 不判定,注入后
//   检查过旧判 prerequisite-check-stale;临近过期 dueSoon
//   只报不挡(窗未注入恒 null)。
// - 类别白名单:kind 只认 quota/approval/error-rate/window/
//   membership/legal 六类,未知类别逐件点名不计过;同包
//   prerequisiteId 重复逐件点名。
// - 覆盖与声明:过数/必备过数/豁免数逐数重算,声明过数
//   对版;过率分母零恒 null;观察人独立、证据/go 引用齐、
//   摘要 64 位十六进制、门数界、空批不通过、packetRef
//   重复抛、超批恒挡;声称已发出/已送达抛。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,prerequisiteClear 恒空、passed 恒 false、
//   断言抛。前置判读 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本前置模型内在册案 0 个,真数未翻。
// 本片只判读释放包前置条件,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketPrerequisiteConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  /** 检查最大年龄秒,未注入恒 null 不判定。 */
  maxCheckAgeSeconds: number | null;
  /** 临近过期窗秒,未注入恒 null 不报 dueSoon。 */
  dueSoonWindowSeconds: number | null;
}

export const DEFAULT_SEND_PACKET_PREREQUISITE_CONFIG: SendPacketPrerequisiteConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxCheckAgeSeconds: null,
  dueSoonWindowSeconds: null,
};

export const SEND_PACKET_PREREQUISITE_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:05:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export type SendPacketPrerequisiteKind =
  | 'quota' | 'approval' | 'error-rate' | 'window' | 'membership' | 'legal';
export type SendPacketPrerequisiteComparator = 'gte' | 'lte' | 'eq';

const KNOWN_KINDS: ReadonlySet<string> = new Set([
  'quota', 'approval', 'error-rate', 'window', 'membership', 'legal',
]);

export interface SendPacketPrerequisiteEntry {
  prerequisiteId: string;
  kind: string;
  mandatory: boolean;
  comparator: SendPacketPrerequisiteComparator;
  requiredValue: number;
  /** 实测值;未观测恒 null,不垫通过。 */
  observedValue: number | null;
  evidenceRef: string | null;
  checkedAt: string | null;
  expiresAt: string | null;
  /** 豁免三件:指挥官引用+理由+豁免人;无豁免恒 null。 */
  waiverRef: string | null;
  waiverReason: string | null;
  waivedBy: string | null;
  waiverExpiresAt: string | null;
  claimedMet: boolean;
}

export interface SendPacketPrerequisitePacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  prerequisites: SendPacketPrerequisiteEntry[];
}

export interface SendPacketPrerequisiteCase {
  prerequisiteCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketPrerequisitePacket[];
  claimedMetCount: number | null;
  claimedAllMet: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketPrerequisiteFinding {
  code: string;
  packetRef: string | null;
  prerequisiteId: string | null;
  detail: string;
}

export interface SendPacketPrerequisiteResult {
  prerequisiteCaseId: string;
  packetCount: number;
  prerequisiteCount: number;
  mandatoryCount: number;
  optionalCount: number;
  metCount: number;
  mandatoryMetCount: number;
  waivedCount: number;
  metRatio: number | null;
  unmet: { packetRef: string; prerequisiteId: string; mandatory: boolean }[];
  waived: { packetRef: string; prerequisiteId: string }[];
  dueSoon: { packetRef: string; prerequisiteId: string }[];
  findings: SendPacketPrerequisiteFinding[];
  clear: boolean;
}

export interface SendPacketPrerequisiteSummary {
  results: SendPacketPrerequisiteResult[];
  prerequisiteClear: string[];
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

function thresholdMet(cmp: SendPacketPrerequisiteComparator, observed: number, required: number): boolean {
  if (cmp === 'gte') return observed >= required;
  if (cmp === 'lte') return observed <= required;
  return observed === required;
}

export function evaluateSendPacketPrerequisite(
  c: SendPacketPrerequisiteCase,
  now: string,
  config: SendPacketPrerequisiteConfig = DEFAULT_SEND_PACKET_PREREQUISITE_CONFIG,
): SendPacketPrerequisiteResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('prerequisite judgement is not sent/delivered');
  }
  const findings: SendPacketPrerequisiteFinding[] = [];
  const add = (code: string, packetRef: string | null, prerequisiteId: string | null, detail: string) =>
    findings.push({ code, packetRef, prerequisiteId, detail });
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

  let prerequisiteCount = 0;
  let mandatoryCount = 0;
  let optionalCount = 0;
  let metCount = 0;
  let mandatoryMetCount = 0;
  const unmet: SendPacketPrerequisiteResult['unmet'] = [];
  const waived: SendPacketPrerequisiteResult['waived'] = [];
  const dueSoon: SendPacketPrerequisiteResult['dueSoon'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');
    const mandatoryHere = p.prerequisites.filter((e) => e.mandatory).length;
    if (mandatoryHere === 0) add('no-mandatory-prerequisite', p.packetRef, null, '零必备条件,条件表不冒充可放');
    const seenId = new Set<string>();
    for (const e of p.prerequisites) {
      prerequisiteCount++;
      const findingStart = findings.length;
      if (e.mandatory) mandatoryCount++; else optionalCount++;
      let ok = true;
      if (seenId.has(e.prerequisiteId)) { add('duplicate-prerequisite', p.packetRef, e.prerequisiteId, '同一条件重复登记'); ok = false; }
      seenId.add(e.prerequisiteId);
      if (!KNOWN_KINDS.has(e.kind)) { add('unknown-prerequisite-kind', p.packetRef, e.prerequisiteId, `类别 ${e.kind} 不在白名单`); ok = false; }
      if (!Number.isFinite(e.requiredValue)) { add('bad-required-value', p.packetRef, e.prerequisiteId, '要求值须有限数'); ok = false; }
      if (e.observedValue === null) { add('prerequisite-unobserved', p.packetRef, e.prerequisiteId, '未观测不垫通过'); ok = false; }
      else if (!Number.isFinite(e.observedValue)) { add('bad-observed-value', p.packetRef, e.prerequisiteId, '观测值须有限数'); ok = false; }
      else if (Number.isFinite(e.requiredValue) && !thresholdMet(e.comparator, e.observedValue, e.requiredValue)) {
        add('prerequisite-threshold-unmet', p.packetRef, e.prerequisiteId,
          `观测 ${e.observedValue} 未过 ${e.comparator} ${e.requiredValue}`);
        ok = false;
      }
      if (!e.evidenceRef) { add('prerequisite-no-evidence', p.packetRef, e.prerequisiteId, '过门槛须证据引用'); ok = false; }
      const checkedMs = parseTime(e.checkedAt);
      if (e.checkedAt === null || checkedMs === null) { add('prerequisite-unchecked', p.packetRef, e.prerequisiteId, '无检查时刻不计过'); ok = false; }
      else {
        if (checkedMs > nowMs) { add('prerequisite-checked-in-future', p.packetRef, e.prerequisiteId, '检查时刻在未来'); ok = false; }
        if (preparedMs !== null && checkedMs < preparedMs) { add('prerequisite-checked-before-prepared', p.packetRef, e.prerequisiteId, '检查早于备包,旧证据不算'); ok = false; }
        if (config.maxCheckAgeSeconds !== null && nowMs - checkedMs > config.maxCheckAgeSeconds * 1000) {
          add('prerequisite-check-stale', p.packetRef, e.prerequisiteId, '检查过旧超注入上限');
          ok = false;
        }
      }
      const expiresMs = parseTime(e.expiresAt);
      if (e.expiresAt !== null && expiresMs === null) { add('bad-expires-at', p.packetRef, e.prerequisiteId, '过期时刻坏'); ok = false; }
      else if (expiresMs !== null && expiresMs <= nowMs) { add('prerequisite-expired', p.packetRef, e.prerequisiteId, '前置满足已过期'); ok = false; }
      else if (expiresMs !== null && config.dueSoonWindowSeconds !== null
        && expiresMs - nowMs <= config.dueSoonWindowSeconds * 1000) {
        dueSoon.push({ packetRef: p.packetRef, prerequisiteId: e.prerequisiteId });
      }
      if (e.claimedMet !== ok) {
        add('claimed-met-mismatch', p.packetRef, e.prerequisiteId, `声明过=${e.claimedMet} 重算=${ok}`);
      }
      if (ok) {
        metCount++;
        if (e.mandatory) mandatoryMetCount++;
        if (e.waiverRef !== null) {
          add('waiver-on-met-prerequisite', p.packetRef, e.prerequisiteId, '已过条件挂豁免,账目不清逐件点名');
        }
      } else {
        // 未过:豁免三件齐+非自批+未过期才放行,露出不藏,不计 met
        const waiverExpiresMs = parseTime(e.waiverExpiresAt);
        const waiverValid = e.waiverRef !== null && e.waiverReason !== null && e.waivedBy !== null
          && e.waivedBy !== c.preparedBy
          && (e.waiverExpiresAt === null || (waiverExpiresMs !== null && waiverExpiresMs > nowMs));
        if (waiverValid) {
          // 有效豁免放行:撤本件未过 findings,豁免本身露出 waived 清单不藏
          findings.splice(findingStart);
          waived.push({ packetRef: p.packetRef, prerequisiteId: e.prerequisiteId });
        } else {
          if (e.waiverRef !== null || e.waiverReason !== null || e.waivedBy !== null) {
            add('invalid-waiver', p.packetRef, e.prerequisiteId, '豁免须指挥官引用+理由+非自批+未过期,缺一不放行');
          }
          unmet.push({ packetRef: p.packetRef, prerequisiteId: e.prerequisiteId, mandatory: e.mandatory });
          if (e.mandatory) add('prerequisite-unmet', p.packetRef, e.prerequisiteId, '必备前置未过恒挡');
          else add('optional-prerequisite-unmet', p.packetRef, e.prerequisiteId, '可选前置未过逐件点名');
        }
      }
    }
  }

  if (c.claimedAllMet && unmet.length > 0) {
    throw new Error('claimed all met but unmet prerequisites exist');
  }
  if (c.claimedMetCount !== null && c.claimedMetCount !== metCount) {
    add('claimed-met-count-mismatch', null, null, `声明过数 ${c.claimedMetCount} 实算 ${metCount}`);
  }

  return {
    prerequisiteCaseId: c.prerequisiteCaseId,
    packetCount: n,
    prerequisiteCount,
    mandatoryCount,
    optionalCount,
    metCount,
    mandatoryMetCount,
    waivedCount: waived.length,
    metRatio: prerequisiteCount === 0 ? null : metCount / prerequisiteCount,
    unmet,
    waived,
    dueSoon,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketPrerequisite(
  cases: SendPacketPrerequisiteCase[],
  now: string,
  config: SendPacketPrerequisiteConfig = DEFAULT_SEND_PACKET_PREREQUISITE_CONFIG,
): SendPacketPrerequisiteSummary {
  const results = cases.map((c) => evaluateSendPacketPrerequisite(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, prerequisiteClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.prerequisiteCaseId);
  return {
    results,
    prerequisiteClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketPrerequisiteClear(
  summary: SendPacketPrerequisiteSummary,
): void {
  if (!summary.passed) throw new Error('send packet prerequisite not clear');
}
