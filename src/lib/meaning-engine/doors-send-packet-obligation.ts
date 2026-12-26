// 意义引擎释放包义务口径 · 真接线新功能片 (liudi-new-s3w155-1225, 2026-12-25)
//
// 建在释放包契约片之旁:契约管谁承诺了什么、对方接没接受,
// 本片管义务本身——谁欠谁、欠多少、清偿没清偿、逾期没逾期、
// 抵销/转委托/免除合不合规,不拿部分清偿冒充全清:
// - 当事方铁律:obligor/obligee 须在白名单且不得同体,自欠
//   自判 obligation-to-self;obligee=user-channel 时 obligor
//   必须是 membership(总线接会员系统给用户使用,会员开关
//   不可跳过),直达判 obligation-skips-membership。
// - 欠账逐件重算:requiredUnits>0、dischargedUnits>=0,未清
//   =required-discharged 逐件重算;部分清偿判 partial-
//   discharge 未清照报,超清判 over-discharge 多清不冲抵
//   他笔欠账;claimedDischarged 与重算不符点名,声称全清
//   而有未清直接抛。
// - 清偿须据:全清须 evidenceRef+dischargedAt(不未来、不早
//   于 incurredAt),迟于 dueAt 判 discharge-late 并报迟到
//   秒数,迟清不冒充按时;必备义务逾期未清判 obligation-
//   overdue 恒挡且触发 enforcement-required,可选逾期逐件
//   点名;未到期未清只报 outstanding 不冒充违约也不冒充清。
// - 抵销有账:setoffUnits>0 须 setoffRef+指挥官批准引用,
//   缺一判 invalid-setoff 不抵;有效抵销毛欠/净欠分开报,
//   抵销不擦毛欠账、不计入 discharged 数。
// - 转委托不脱责:delegate 与 obligor 不同须 delegationRef+
//   obligeeConsentRef,缺一判 invalid-delegation;有效转委托
//   原义务人仍列 liable 清单,转手不冒充清偿。
// - 免除有账:未清义务凭免除暂缓须 releaseRef+理由+免除人
//   为 obligee 或 commander+未过期,义务人自免判 invalid-
//   release;有效免除逐件露出 released 清单、不计清偿数,
//   必备义务免除只暂缓执行、欠账仍欠;已清挂免除点名。
// - 类别白名单六类:delivery/membership-switch/quota/
//   evidence/rollback/audit,未知类别点名不计清偿;同包
//   obligationId 重复点名。dueSoon 窗未注入不报、注入后
//   只报临近到期未清义务,不挡。
// - 覆盖与声明:义务数/必备数/全清数/未清数/逾期数逐数
//   重算,声明全清数对版;全清率分母零恒 null;观察独立、
//   证据/go 齐、摘要 64 位十六进制、门数界、空批不通过、
//   packetRef 重复抛、超批恒挡;声称已发出/已送达抛——
//   义务清偿不冒充送达。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,obligationClear 恒空、passed 恒 false、断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本义务模型内在册案 0 个,真数未翻。
// 本片只判读释放包义务,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketObligationConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  dueSoonWindowSeconds: number | null;
}

export const DEFAULT_SEND_PACKET_OBLIGATION_CONFIG: SendPacketObligationConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  dueSoonWindowSeconds: null,
};

export const SEND_PACKET_OBLIGATION_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:10:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export type SendPacketObligationParty = 'bus' | 'membership' | 'user-channel' | 'commander';
export type SendPacketObligationKind =
  | 'delivery' | 'membership-switch' | 'quota'
  | 'evidence' | 'rollback' | 'audit';

const KNOWN_PARTIES: ReadonlySet<string> = new Set(['bus', 'membership', 'user-channel', 'commander']);
const KNOWN_KINDS: ReadonlySet<string> = new Set([
  'delivery', 'membership-switch', 'quota', 'evidence', 'rollback', 'audit',
]);

export interface SendPacketObligation {
  obligationId: string;
  kind: string;
  mandatory: boolean;
  obligor: string;
  obligee: string;
  requiredUnits: number;
  dischargedUnits: number;
  incurredAt: string;
  dueAt: string | null;
  dischargedAt: string | null;
  evidenceRef: string | null;
  setoffUnits: number;
  setoffRef: string | null;
  setoffApprovedBy: string | null;
  delegate: string | null;
  delegationRef: string | null;
  obligeeConsentRef: string | null;
  releaseRef: string | null;
  releaseReason: string | null;
  releasedBy: string | null;
  releaseExpiresAt: string | null;
  claimedDischarged: boolean;
}

export interface SendPacketObligationPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  obligations: SendPacketObligation[];
}

export interface SendPacketObligationCase {
  obligationCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketObligationPacket[];
  claimedDischargedCount: number | null;
  claimedAllDischarged: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketObligationFinding {
  code: string;
  packetRef: string | null;
  obligationId: string | null;
  detail: string;
}

export interface SendPacketObligationResult {
  obligationCaseId: string;
  packetCount: number;
  obligationCount: number;
  mandatoryCount: number;
  optionalCount: number;
  dischargedCount: number;
  mandatoryDischargedCount: number;
  outstandingCount: number;
  overdueCount: number;
  releasedCount: number;
  grossOutstandingUnits: number;
  validSetoffUnits: number;
  netOutstandingUnits: number;
  dischargedRatio: number | null;
  outstanding: { packetRef: string; obligationId: string; mandatory: boolean; outstandingUnits: number; overdueSeconds: number | null }[];
  released: { packetRef: string; obligationId: string; mandatory: boolean }[];
  liable: { packetRef: string; obligationId: string; obligor: string; delegate: string }[];
  dueSoon: { packetRef: string; obligationId: string }[];
  enforcementRequired: boolean;
  enforcementOwed: { packetRef: string; obligationId: string }[];
  findings: SendPacketObligationFinding[];
  clear: boolean;
}

export interface SendPacketObligationSummary {
  results: SendPacketObligationResult[];
  obligationClear: string[];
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

export function evaluateSendPacketObligation(
  c: SendPacketObligationCase,
  now: string,
  config: SendPacketObligationConfig = DEFAULT_SEND_PACKET_OBLIGATION_CONFIG,
): SendPacketObligationResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('obligation judgement is not sent/delivered');
  }
  const findings: SendPacketObligationFinding[] = [];
  const add = (code: string, packetRef: string | null, obligationId: string | null, detail: string) =>
    findings.push({ code, packetRef, obligationId, detail });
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

  let obligationCount = 0;
  let mandatoryCount = 0;
  let optionalCount = 0;
  let dischargedCount = 0;
  let mandatoryDischargedCount = 0;
  let grossOutstandingUnits = 0;
  let validSetoffUnits = 0;
  const outstanding: SendPacketObligationResult['outstanding'] = [];
  const released: SendPacketObligationResult['released'] = [];
  const liable: SendPacketObligationResult['liable'] = [];
  const dueSoon: SendPacketObligationResult['dueSoon'] = [];
  const enforcementOwed: SendPacketObligationResult['enforcementOwed'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');
    const mandatoryHere = p.obligations.filter((e) => e.mandatory).length;
    if (mandatoryHere === 0) add('no-mandatory-obligation', p.packetRef, null, '零必备义务,表不冒充义务账');
    const seenId = new Set<string>();
    for (const e of p.obligations) {
      obligationCount++;
      const findingStart = findings.length;
      if (e.mandatory) mandatoryCount++; else optionalCount++;
      let ok = true;
      if (seenId.has(e.obligationId)) { add('duplicate-obligation', p.packetRef, e.obligationId, '同一义务重复登记'); ok = false; }
      seenId.add(e.obligationId);
      if (!KNOWN_KINDS.has(e.kind)) { add('unknown-obligation-kind', p.packetRef, e.obligationId, `类别 ${e.kind} 不在白名单`); ok = false; }
      if (!KNOWN_PARTIES.has(e.obligor)) { add('unknown-obligor', p.packetRef, e.obligationId, `义务人 ${e.obligor} 不在白名单`); ok = false; }
      if (!KNOWN_PARTIES.has(e.obligee)) { add('unknown-obligee', p.packetRef, e.obligationId, `权利人 ${e.obligee} 不在白名单`); ok = false; }
      if (e.obligor === e.obligee) { add('obligation-to-self', p.packetRef, e.obligationId, '自欠自,义务不成立'); ok = false; }
      if (e.obligee === 'user-channel' && e.obligor !== 'membership') {
        add('obligation-skips-membership', p.packetRef, e.obligationId, '对用户义务须经会员系统,不可跳过会员开关');
        ok = false;
      }
      const unitsOk = Number.isFinite(e.requiredUnits) && e.requiredUnits > 0
        && Number.isFinite(e.dischargedUnits) && e.dischargedUnits >= 0;
      if (!unitsOk) { add('bad-obligation-units', p.packetRef, e.obligationId, '应清须正数、已清须非负有限数'); ok = false; }
      const outstandingUnits = unitsOk ? Math.max(0, e.requiredUnits - e.dischargedUnits) : 0;
      grossOutstandingUnits += outstandingUnits;
      if (unitsOk && e.dischargedUnits > e.requiredUnits) {
        add('over-discharge', p.packetRef, e.obligationId, '超清不冲抵他笔欠账');
        ok = false;
      } else if (unitsOk && outstandingUnits > 0 && e.dischargedUnits > 0) {
        add('partial-discharge', p.packetRef, e.obligationId, `部分清偿,未清 ${outstandingUnits} 照报不冒充全清`);
        ok = false;
      } else if (unitsOk && outstandingUnits > 0) {
        ok = false;
      }
      const incurredMs = parseTime(e.incurredAt);
      if (incurredMs === null || incurredMs > nowMs) { add('bad-incurred-at', p.packetRef, e.obligationId, '义务发生时刻坏或在未来'); ok = false; }
      const dueMs = parseTime(e.dueAt);
      if (e.dueAt !== null && dueMs === null) { add('bad-due-at', p.packetRef, e.obligationId, '到期时刻坏'); ok = false; }
      let overdueSeconds: number | null = null;
      if (outstandingUnits > 0 && dueMs !== null && dueMs <= nowMs) {
        overdueSeconds = Math.round((nowMs - dueMs) / 1000);
      }
      if (unitsOk && outstandingUnits === 0 && e.dischargedUnits === e.requiredUnits) {
        if (!e.evidenceRef) { add('discharge-no-evidence', p.packetRef, e.obligationId, '清偿须证据引用'); ok = false; }
        const dischargedMs = parseTime(e.dischargedAt);
        if (e.dischargedAt === null || dischargedMs === null) {
          add('discharge-unperformed-at', p.packetRef, e.obligationId, '无清偿时刻不计全清');
          ok = false;
        } else {
          if (dischargedMs > nowMs) { add('discharge-in-future', p.packetRef, e.obligationId, '清偿时刻在未来'); ok = false; }
          if (incurredMs !== null && dischargedMs < incurredMs) {
            add('discharge-before-incurred', p.packetRef, e.obligationId, '清偿早于义务发生,旧账不算本义务');
            ok = false;
          }
          if (dueMs !== null && dischargedMs > dueMs) {
            const late = Math.round((dischargedMs - dueMs) / 1000);
            add('discharge-late', p.packetRef, e.obligationId, `清偿迟于到期 ${late} 秒,迟清不冒充按时`);
            ok = false;
          }
        }
      }
      // 抵销:毛欠照报,有效抵销只进净欠账
      if (!Number.isFinite(e.setoffUnits) || e.setoffUnits < 0) {
        add('bad-setoff-units', p.packetRef, e.obligationId, '抵销须非负有限数');
        ok = false;
      } else if (e.setoffUnits > 0) {
        if (e.setoffRef && e.setoffApprovedBy === 'commander') {
          validSetoffUnits += Math.min(e.setoffUnits, outstandingUnits);
        } else {
          add('invalid-setoff', p.packetRef, e.obligationId, '抵销须引用+指挥官批准,缺一不抵');
          ok = false;
        }
      }
      // 转委托:原义务人仍担责
      if (e.delegate !== null && e.delegate !== e.obligor) {
        if (e.delegationRef && e.obligeeConsentRef) {
          liable.push({ packetRef: p.packetRef, obligationId: e.obligationId, obligor: e.obligor, delegate: e.delegate });
        } else {
          add('invalid-delegation', p.packetRef, e.obligationId, '转委托须委托引用+权利人同意,缺一不转');
          ok = false;
        }
      }
      if (!ok && outstandingUnits > 0 && e.dueAt !== null && config.dueSoonWindowSeconds !== null) {
        if (dueMs !== null && dueMs > nowMs && dueMs - nowMs <= config.dueSoonWindowSeconds * 1000) {
          dueSoon.push({ packetRef: p.packetRef, obligationId: e.obligationId });
        }
      }
      if (e.claimedDischarged !== ok) {
        add('claimed-discharged-mismatch', p.packetRef, e.obligationId, `声明全清=${e.claimedDischarged} 重算=${ok}`);
      }
      if (ok) {
        dischargedCount++;
        if (e.mandatory) mandatoryDischargedCount++;
        if (e.releaseRef !== null) {
          add('release-on-discharged-obligation', p.packetRef, e.obligationId, '已清义务挂免除,账目不清逐件点名');
        }
      } else {
        const releaseExpiresMs = parseTime(e.releaseExpiresAt);
        const releaseValid = e.releaseRef !== null && e.releaseReason !== null
          && (e.releasedBy === e.obligee || e.releasedBy === 'commander')
          && e.releasedBy !== e.obligor
          && (e.releaseExpiresAt === null || (releaseExpiresMs !== null && releaseExpiresMs > nowMs));
        if (releaseValid && !e.mandatory) {
          findings.splice(findingStart);
          released.push({ packetRef: p.packetRef, obligationId: e.obligationId, mandatory: false });
        } else if (releaseValid && e.mandatory) {
          released.push({ packetRef: p.packetRef, obligationId: e.obligationId, mandatory: true });
          outstanding.push({ packetRef: p.packetRef, obligationId: e.obligationId, mandatory: true, outstandingUnits, overdueSeconds });
          enforcementOwed.push({ packetRef: p.packetRef, obligationId: e.obligationId });
          add('obligation-outstanding', p.packetRef, e.obligationId, '必备义务未清恒挡,免除只暂缓执行不擦欠账');
          add('enforcement-deferred', p.packetRef, e.obligationId, '执行经免除暂缓,欠账仍欠');
        } else {
          if (e.releaseRef !== null || e.releaseReason !== null || e.releasedBy !== null) {
            add('invalid-release', p.packetRef, e.obligationId, '免除须引用+理由+权利人或指挥官免除+未过期,自免不算');
          }
          outstanding.push({ packetRef: p.packetRef, obligationId: e.obligationId, mandatory: e.mandatory, outstandingUnits, overdueSeconds });
          if (e.mandatory && overdueSeconds !== null) {
            enforcementOwed.push({ packetRef: p.packetRef, obligationId: e.obligationId });
            add('obligation-overdue', p.packetRef, e.obligationId, `必备义务逾期 ${overdueSeconds} 秒未清恒挡`);
            add('enforcement-required', p.packetRef, e.obligationId, '必备义务逾期须执行/补救,不静默放过');
          } else if (e.mandatory) {
            add('obligation-outstanding', p.packetRef, e.obligationId, '必备义务未清恒挡');
          } else if (overdueSeconds !== null) {
            add('optional-obligation-overdue', p.packetRef, e.obligationId, '可选义务逾期逐件点名');
          } else {
            add('optional-obligation-outstanding', p.packetRef, e.obligationId, '可选义务未清逐件点名');
          }
        }
      }
    }
  }

  if (c.claimedAllDischarged && outstanding.length > 0) {
    throw new Error('claimed all discharged but outstanding obligations exist');
  }
  if (c.claimedDischargedCount !== null && c.claimedDischargedCount !== dischargedCount) {
    add('claimed-discharged-count-mismatch', null, null, `声明全清数 ${c.claimedDischargedCount} 实算 ${dischargedCount}`);
  }

  return {
    obligationCaseId: c.obligationCaseId,
    packetCount: n,
    obligationCount,
    mandatoryCount,
    optionalCount,
    dischargedCount,
    mandatoryDischargedCount,
    outstandingCount: outstanding.length,
    overdueCount: outstanding.filter((o) => o.overdueSeconds !== null).length,
    releasedCount: released.length,
    grossOutstandingUnits,
    validSetoffUnits,
    netOutstandingUnits: Math.max(0, grossOutstandingUnits - validSetoffUnits),
    dischargedRatio: obligationCount === 0 ? null : dischargedCount / obligationCount,
    outstanding,
    released,
    liable,
    dueSoon,
    enforcementRequired: findings.some((f) => f.code === 'enforcement-required'),
    enforcementOwed,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketObligation(
  cases: SendPacketObligationCase[],
  now: string,
  config: SendPacketObligationConfig = DEFAULT_SEND_PACKET_OBLIGATION_CONFIG,
): SendPacketObligationSummary {
  const results = cases.map((c) => evaluateSendPacketObligation(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, obligationClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.obligationCaseId);
  return {
    results,
    obligationClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketObligationClear(
  summary: SendPacketObligationSummary,
): void {
  if (!summary.passed) throw new Error('send packet obligation not clear');
}
