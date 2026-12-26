// 意义引擎释放包契约口径 · 真接线新功能片 (liudi-new-s3w154-1225, 2026-12-25)
//
// 建在释放包前置/后置/不变式片之旁:前置管释放前门槛、
// 后置管释放后条件、不变式管全程约束,本片管契约本身——
// 谁对谁承诺了什么、对方接没接受、条款履行没履行、违约
// 补救欠没欠,不拿单方备包冒充双方契约成立:
// - 当事方铁律:parties 必须含 bus 与 membership(总线接
//   会员系统给用户使用,会员开关不可跳过),缺一判
//   contract-party-missing;未知当事方/重复当事方点名。
//   条款 obligor 必须是当事方,非当事方承诺不算数。
// - 接受与生效:counterpartyAcceptanceRef 缺失判
//   unaccepted-contract,单方声明不冒充契约成立;生效时刻
//   在未来判 not-yet-effective,过期判 contract-expired;
//   修订版 version>1 必须带 supersedesRef 指向被替代版,
//   无替代引用判 amendment-without-supersedes,不许悄悄
//   换版;version=1 带 supersedesRef 同样点名。
// - 条款逐件重算:comparator gte/lte/eq 拿观测对要求重算,
//   未观测恒不算履行;履行须 evidenceRef+performedAt(不
//   未来、不早于生效),迟于 dueAt 判 clause-late 违约
//   点名并报迟到秒数;claimedPerformed 与重算不符点名,
//   声称全履行而有未履行直接抛。eq 须全等。
// - 必备可选分账:mandatory 未履行判 clause-breached 恒挡
//   且触发 remedy-required(补救账欠着,不静默放过),
//   optional 未履行逐件点名;每包零 mandatory 判
//   no-mandatory-clause,条款表空不冒充契约。
// - 豁免有账:未履行条款凭豁免暂缓须指挥官引用+理由+非
//   自批+未过期,自批/不齐/过期判 invalid-waiver;有效
//   豁免逐件露出 waived 清单、不计入 performed 数,必备
//   条款豁免只暂缓补救、补救账仍欠(remedyOwed 照报);
//   已履行条款挂豁免逐件点名。
// - 类别白名单六类:delivery-scope/membership-switch/
//   quota/evidence/rollback/audit,未知类别点名不计履行;
//   同包 clauseId 重复点名。dueSoon 窗未注入不报、注入
//   后只报临近到期未履行条款,不挡。
// - 覆盖与声明:条款数/必备数/履行数/违约数逐数重算,
//   声明履行数对版;履行率分母零恒 null;观察独立、证据
//   /go 齐、摘要 64 位十六进制、门数界、空批不通过、
//   packetRef 重复抛、超批恒挡;声称已发出/已送达抛——
//   契约履行不冒充送达。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,contractClear 恒空、passed 恒 false、断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本契约模型内在册案 0 个,真数未翻。
// 本片只判读释放包契约,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketContractConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  dueSoonWindowSeconds: number | null;
}

export const DEFAULT_SEND_PACKET_CONTRACT_CONFIG: SendPacketContractConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  dueSoonWindowSeconds: null,
};

export const SEND_PACKET_CONTRACT_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:08:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export type SendPacketContractParty = 'bus' | 'membership' | 'user-channel' | 'commander';
export type SendPacketContractKind =
  | 'delivery-scope' | 'membership-switch' | 'quota'
  | 'evidence' | 'rollback' | 'audit';
export type SendPacketContractComparator = 'gte' | 'lte' | 'eq';

const KNOWN_PARTIES: ReadonlySet<string> = new Set(['bus', 'membership', 'user-channel', 'commander']);
const REQUIRED_PARTIES: readonly string[] = ['bus', 'membership'];
const KNOWN_KINDS: ReadonlySet<string> = new Set([
  'delivery-scope', 'membership-switch', 'quota', 'evidence', 'rollback', 'audit',
]);

export interface SendPacketContractClause {
  clauseId: string;
  kind: string;
  mandatory: boolean;
  obligor: string;
  comparator: SendPacketContractComparator;
  requiredValue: number;
  observedValue: number | null;
  dueAt: string | null;
  performedAt: string | null;
  evidenceRef: string | null;
  waiverRef: string | null;
  waiverReason: string | null;
  waivedBy: string | null;
  waiverExpiresAt: string | null;
  claimedPerformed: boolean;
}

export interface SendPacketContractPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  parties: string[];
  counterpartyAcceptanceRef: string | null;
  effectiveAt: string;
  expiresAt: string | null;
  version: number;
  supersedesRef: string | null;
  clauses: SendPacketContractClause[];
}

export interface SendPacketContractCase {
  contractCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketContractPacket[];
  claimedPerformedCount: number | null;
  claimedAllPerformed: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketContractFinding {
  code: string;
  packetRef: string | null;
  clauseId: string | null;
  detail: string;
}

export interface SendPacketContractResult {
  contractCaseId: string;
  packetCount: number;
  clauseCount: number;
  mandatoryCount: number;
  optionalCount: number;
  performedCount: number;
  mandatoryPerformedCount: number;
  breachedCount: number;
  waivedCount: number;
  performedRatio: number | null;
  breaches: { packetRef: string; clauseId: string; mandatory: boolean; lateSeconds: number | null }[];
  unperformed: { packetRef: string; clauseId: string; mandatory: boolean }[];
  waived: { packetRef: string; clauseId: string; mandatory: boolean }[];
  dueSoon: { packetRef: string; clauseId: string }[];
  remedyRequired: boolean;
  remedyOwed: { packetRef: string; clauseId: string }[];
  findings: SendPacketContractFinding[];
  clear: boolean;
}

export interface SendPacketContractSummary {
  results: SendPacketContractResult[];
  contractClear: string[];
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

function thresholdHeld(cmp: SendPacketContractComparator, observed: number, required: number): boolean {
  if (cmp === 'gte') return observed >= required;
  if (cmp === 'lte') return observed <= required;
  return observed === required;
}

export function evaluateSendPacketContract(
  c: SendPacketContractCase,
  now: string,
  config: SendPacketContractConfig = DEFAULT_SEND_PACKET_CONTRACT_CONFIG,
): SendPacketContractResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('contract judgement is not sent/delivered');
  }
  const findings: SendPacketContractFinding[] = [];
  const add = (code: string, packetRef: string | null, clauseId: string | null, detail: string) =>
    findings.push({ code, packetRef, clauseId, detail });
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

  let clauseCount = 0;
  let mandatoryCount = 0;
  let optionalCount = 0;
  let performedCount = 0;
  let mandatoryPerformedCount = 0;
  const breaches: SendPacketContractResult['breaches'] = [];
  const unperformed: SendPacketContractResult['unperformed'] = [];
  const waived: SendPacketContractResult['waived'] = [];
  const dueSoon: SendPacketContractResult['dueSoon'] = [];
  const remedyOwed: SendPacketContractResult['remedyOwed'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');
    const partySet = new Set<string>();
    for (const party of p.parties) {
      if (!KNOWN_PARTIES.has(party)) add('unknown-contract-party', p.packetRef, null, `当事方 ${party} 不在白名单`);
      if (partySet.has(party)) add('duplicate-contract-party', p.packetRef, null, `当事方 ${party} 重复登记`);
      partySet.add(party);
    }
    for (const req of REQUIRED_PARTIES) {
      if (!partySet.has(req)) {
        add('contract-party-missing', p.packetRef, null, `契约缺当事方 ${req},总线接会员不可跳过`);
      }
    }
    if (!p.counterpartyAcceptanceRef) {
      add('unaccepted-contract', p.packetRef, null, '对方接受引用缺失,单方备包不冒充契约成立');
    }
    const effectiveMs = parseTime(p.effectiveAt);
    if (effectiveMs === null) add('bad-effective-at', p.packetRef, null, '生效时刻坏');
    else if (effectiveMs > nowMs) add('not-yet-effective', p.packetRef, null, '契约尚未生效');
    const contractExpiresMs = parseTime(p.expiresAt);
    if (p.expiresAt !== null && contractExpiresMs === null) add('bad-contract-expires-at', p.packetRef, null, '契约过期时刻坏');
    else if (contractExpiresMs !== null && contractExpiresMs <= nowMs) {
      add('contract-expired', p.packetRef, null, '契约已过期,过期条款履行不冒充现行契约');
    }
    if (!Number.isInteger(p.version) || p.version < 1) {
      add('bad-contract-version', p.packetRef, null, `版本 ${p.version} 须正整数`);
    } else if (p.version > 1 && !p.supersedesRef) {
      add('amendment-without-supersedes', p.packetRef, null, '修订版须带被替代版引用,不许悄悄换版');
    } else if (p.version === 1 && p.supersedesRef) {
      add('supersedes-on-first-version', p.packetRef, null, '首版带替代引用,账目不清逐件点名');
    }
    const mandatoryHere = p.clauses.filter((e) => e.mandatory).length;
    if (mandatoryHere === 0) add('no-mandatory-clause', p.packetRef, null, '零必备条款,表不冒充契约');
    const seenId = new Set<string>();
    for (const e of p.clauses) {
      clauseCount++;
      const findingStart = findings.length;
      if (e.mandatory) mandatoryCount++; else optionalCount++;
      let ok = true;
      let lateSeconds: number | null = null;
      if (seenId.has(e.clauseId)) { add('duplicate-clause', p.packetRef, e.clauseId, '同一条款重复登记'); ok = false; }
      seenId.add(e.clauseId);
      if (!KNOWN_KINDS.has(e.kind)) { add('unknown-clause-kind', p.packetRef, e.clauseId, `类别 ${e.kind} 不在白名单`); ok = false; }
      if (!partySet.has(e.obligor)) {
        add('obligor-not-party', p.packetRef, e.clauseId, `义务人 ${e.obligor} 不是契约当事方,承诺不算数`);
        ok = false;
      }
      if (!Number.isFinite(e.requiredValue)) { add('bad-required-value', p.packetRef, e.clauseId, '要求值须有限数'); ok = false; }
      if (e.observedValue === null) {
        add('clause-unobserved', p.packetRef, e.clauseId, '条款未观测不算履行');
        ok = false;
      } else if (!Number.isFinite(e.observedValue)) {
        add('bad-observed-value', p.packetRef, e.clauseId, '观测值须有限数');
        ok = false;
      } else if (Number.isFinite(e.requiredValue) && !thresholdHeld(e.comparator, e.observedValue, e.requiredValue)) {
        add('clause-threshold-unmet', p.packetRef, e.clauseId,
          `观测 ${e.observedValue} 未达 ${e.comparator} ${e.requiredValue}`);
        ok = false;
      }
      if (!e.evidenceRef) { add('clause-no-evidence', p.packetRef, e.clauseId, '履行须证据引用'); ok = false; }
      const performedMs = parseTime(e.performedAt);
      if (e.performedAt === null || performedMs === null) {
        add('clause-unperformed-at', p.packetRef, e.clauseId, '无履行时刻不计履行');
        ok = false;
      } else {
        if (performedMs > nowMs) { add('clause-performed-in-future', p.packetRef, e.clauseId, '履行时刻在未来'); ok = false; }
        if (effectiveMs !== null && performedMs < effectiveMs) {
          add('clause-performed-before-effective', p.packetRef, e.clauseId, '履行早于契约生效,旧账不算本契约');
          ok = false;
        }
        const dueMs = parseTime(e.dueAt);
        if (e.dueAt !== null && dueMs === null) { add('bad-due-at', p.packetRef, e.clauseId, '到期时刻坏'); ok = false; }
        else if (dueMs !== null && performedMs > dueMs) {
          lateSeconds = Math.round((performedMs - dueMs) / 1000);
          add('clause-late', p.packetRef, e.clauseId, `履行迟于到期 ${lateSeconds} 秒,迟到不冒充按时履行`);
          ok = false;
        }
      }
      if (!ok && e.dueAt !== null && config.dueSoonWindowSeconds !== null) {
        const dueMs = parseTime(e.dueAt);
        if (dueMs !== null && dueMs > nowMs && dueMs - nowMs <= config.dueSoonWindowSeconds * 1000) {
          dueSoon.push({ packetRef: p.packetRef, clauseId: e.clauseId });
        }
      }
      if (e.claimedPerformed !== ok) {
        add('claimed-performed-mismatch', p.packetRef, e.clauseId, `声明履行=${e.claimedPerformed} 重算=${ok}`);
      }
      if (ok) {
        performedCount++;
        if (e.mandatory) mandatoryPerformedCount++;
        if (e.waiverRef !== null) {
          add('waiver-on-performed-clause', p.packetRef, e.clauseId, '已履行条款挂豁免,账目不清逐件点名');
        }
      } else {
        const waiverExpiresMs = parseTime(e.waiverExpiresAt);
        const waiverValid = e.waiverRef !== null && e.waiverReason !== null && e.waivedBy !== null
          && e.waivedBy !== c.preparedBy
          && (e.waiverExpiresAt === null || (waiverExpiresMs !== null && waiverExpiresMs > nowMs));
        if (waiverValid && !e.mandatory) {
          findings.splice(findingStart);
          waived.push({ packetRef: p.packetRef, clauseId: e.clauseId, mandatory: false });
        } else if (waiverValid && e.mandatory) {
          // 必备豁免只暂缓补救:违约照记、补救账仍欠,不计履行
          waived.push({ packetRef: p.packetRef, clauseId: e.clauseId, mandatory: true });
          breaches.push({ packetRef: p.packetRef, clauseId: e.clauseId, mandatory: true, lateSeconds });
          unperformed.push({ packetRef: p.packetRef, clauseId: e.clauseId, mandatory: true });
          remedyOwed.push({ packetRef: p.packetRef, clauseId: e.clauseId });
          add('clause-breached', p.packetRef, e.clauseId, '必备条款未履行恒挡,豁免只暂缓补救不擦违约');
          add('remedy-deferred', p.packetRef, e.clauseId, '补救经豁免暂缓,补救账仍欠');
        } else {
          if (e.waiverRef !== null || e.waiverReason !== null || e.waivedBy !== null) {
            add('invalid-waiver', p.packetRef, e.clauseId, '豁免须指挥官引用+理由+非自批+未过期,缺一不暂缓');
          }
          breaches.push({ packetRef: p.packetRef, clauseId: e.clauseId, mandatory: e.mandatory, lateSeconds });
          unperformed.push({ packetRef: p.packetRef, clauseId: e.clauseId, mandatory: e.mandatory });
          if (e.mandatory) {
            remedyOwed.push({ packetRef: p.packetRef, clauseId: e.clauseId });
            add('clause-breached', p.packetRef, e.clauseId, '必备条款未履行恒挡');
            add('remedy-required', p.packetRef, e.clauseId, '必备条款违约须补救,不静默放过');
          } else {
            add('optional-clause-unperformed', p.packetRef, e.clauseId, '可选条款未履行逐件点名');
          }
        }
      }
    }
  }

  if (c.claimedAllPerformed && unperformed.length > 0) {
    throw new Error('claimed all performed but unperformed clauses exist');
  }
  if (c.claimedPerformedCount !== null && c.claimedPerformedCount !== performedCount) {
    add('claimed-performed-count-mismatch', null, null, `声明履行数 ${c.claimedPerformedCount} 实算 ${performedCount}`);
  }

  return {
    contractCaseId: c.contractCaseId,
    packetCount: n,
    clauseCount,
    mandatoryCount,
    optionalCount,
    performedCount,
    mandatoryPerformedCount,
    breachedCount: breaches.length,
    waivedCount: waived.length,
    performedRatio: clauseCount === 0 ? null : performedCount / clauseCount,
    breaches,
    unperformed,
    waived,
    dueSoon,
    remedyRequired: findings.some((f) => f.code === 'remedy-required'),
    remedyOwed,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketContract(
  cases: SendPacketContractCase[],
  now: string,
  config: SendPacketContractConfig = DEFAULT_SEND_PACKET_CONTRACT_CONFIG,
): SendPacketContractSummary {
  const results = cases.map((c) => evaluateSendPacketContract(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, contractClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.contractCaseId);
  return {
    results,
    contractClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketContractClear(
  summary: SendPacketContractSummary,
): void {
  if (!summary.passed) throw new Error('send packet contract not clear');
}
