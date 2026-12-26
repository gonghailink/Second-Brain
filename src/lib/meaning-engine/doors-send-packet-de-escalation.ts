// 意义引擎释放包降级口径 · 真接线新功能片 (liudi-new-s3w165-1225, 2026-12-25)
//
// 建在释放包升级/越权覆盖/例外/豁免/授权片之旁:升级管
// 包被阻断后升到哪一级求裁定,越权管谁越过阻断闸,例外
// 管偏离标准流程,本片管降级本身——问题解决后从高一级
// 降回哪一级、谁批准降、降级标准满足没、交接给谁认领、
// 观察期多长、复发没复发,降级有没有偷偷变成绕过闸门:
// - 降级不绕闸铁律:mandatory 阻断闸恒挡,挂降级也挡并
//   点名 mandatory-blocking——降级只是把处置级别降回
//   下层,不冒充闸已通过、不冒充已发出已送达。会员开关/
//   同意/凭证/法律/安全/付款类别可降级处置,但降级本身
//   永不放行,类别未知点名。
// - 级别铁律:fromLevel/toLevel 须 1..4 整数且 to<from,
//   不降反升/原地打转判 level-not-lowered;跳级降
//   (from-to>1)无跳级理由判 skip-level-unjustified,
//   一步降到底须留痕,防问题未稳就甩回下层。
// - 降级人铁律:只许 membership/commander 批准降级
//   (总线只转递不自裁降级);bus/user/user-ai 批准判
//   de-escalator-not-privileged,降级权不下放 AI;降级人
//   是备包人且自降自接判 self-de-escalation。
// - 接收方铁律:target 只许 bus/membership(降回执行层
//   或会员层接手),commander/user/user-ai 作接收方判
//   target-not-handler——降给不接手的人不冒充已降级;
//   targetRef 与 deEscalatorRef 同体判 de-escalation-
//   to-self,自己降给自己不采信。
// - 触发与理由铁律:triggerRef 缺失判 de-escalation-no-
//   trigger,无触发的降级不采信;reasonRef 缺失判
//   de-escalation-no-reason。
// - 解决先行铁律:无 resolutionRef 判 resolution-
//   unproven,问题没解决不许降级甩锅;resolvedAt 须齐、
//   不晚于降级时刻、不在未来,先降后解决判 resolved-
//   after-de-escalation;声称已解决无引用同判未证。
// - 标准铁律:criteriaRef 缺失判 criteria-missing,降级
//   标准须事先可查;criteriaMet 为假判 criteria-unmet,
//   标准未满足恒挡,不拿感觉冒充已达标。
// - 交接铁律:ackDueAt 缺失判 no-ack-due;到期未认领判
//   ack-overdue 并触发 ack-required——降下去没人接手
//   等于没降;有 ackRef 须 ackAt 齐且不早于降级时刻、
//   不在未来,ackByRef 须与 targetRef 全等,他人代认领
//   判 ack-not-by-target;交接窗超 maxAckSeconds 注入
//   才判 ack-window-too-long,未注入只登记不判定。
// - 观察铁律:monitoringUntil 缺失判 no-monitoring,
//   降级后须观察防复发;观察期已过且无复发照常登记,
//   声称复发无 relapseRef 判 relapse-unproven,有复发
//   引用判 relapsed 并触发 re-escalation-required——
//   复发须重新升级,不冒充降级仍然有效。
// - 限时铁律:expiresAt 缺失判 de-escalation-no-expiry,
//   无期限降级恒挡;过期/撤销逐件点名,撤销后声称有效抛。
// - 绑定铁律:deEscalationRef 缺失判 no-de-escalation;
//   摘要须与包全等,对不上 digest-mismatch;
//   deEscalatedDoorCount 未注入恒挡,覆盖不足报差数;
//   用途白名单四类,只降 user-ai 无 membership-delivery
//   点名(同一会员开关)。
// - 覆盖逐件重算:每道已升级阻断闸须有恰一份现行有效
//   降级,无降级判 still-escalated;同闸同级多份只算
//   一份 duplicate-de-escalation;指向不存在闸/类别
//   不符/未升级闸挂降级充数逐件点名。
// - 频次账:单包有效降级超 maxDeEscalationsPerPacket
//   注入才判 de-escalation-frequency-exceeded,未注入
//   不判定——反复升降即处置不稳,须修根因。
// - 声明逐数重算,有效率分母零恒 null;观察独立、证据/
//   go 齐、摘要 64 位十六进制、门数界、空批不通过、
//   重复抛、超批恒挡;声称已发出/已送达抛。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,deEscalationClear 恒空、passed 恒 false、
//   断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本降级模型内在册案 0 个,真数未翻。
// 本片只判读释放包降级,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null
// chainClosed=false。

export interface SendPacketDeEscalationConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  maxAckSeconds: number | null;
  maxDeEscalationsPerPacket: number | null;
}

export const DEFAULT_SEND_PACKET_DE_ESCALATION_CONFIG: SendPacketDeEscalationConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxAckSeconds: null,
  maxDeEscalationsPerPacket: null,
};

export const SEND_PACKET_DE_ESCALATION_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:25:09+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

const KNOWN_CATEGORIES: ReadonlySet<string> = new Set([
  'documentation', 'timing', 'format', 'sampling', 'naming', 'threshold',
  'membership-switch', 'consent', 'authorization', 'credential', 'legal', 'safety', 'payment',
]);
const KNOWN_ACTORS: ReadonlySet<string> = new Set([
  'commander', 'membership', 'bus', 'user', 'user-ai',
]);
const KNOWN_PURPOSES: ReadonlySet<string> = new Set([
  'membership-delivery', 'user-ai', 'audit', 'internal-evaluation',
]);

export interface SendPacketDeEscalationGate {
  gateId: string;
  category: string;
  mandatory: boolean;
  blocking: boolean;
  escalated: boolean;
}

export interface SendPacketDeEscalationGrant {
  deEscalationId: string;
  deEscalationRef: string | null;
  gateId: string;
  category: string;
  fromLevel: number;
  toLevel: number;
  skipJustificationRef: string | null;
  deEscalator: string;
  deEscalatorRef: string;
  target: string;
  targetRef: string;
  triggerRef: string | null;
  reasonRef: string | null;
  criteriaRef: string | null;
  criteriaMet: boolean;
  resolutionRef: string | null;
  resolvedAt: string | null;
  claimedResolved: boolean;
  ackRef: string | null;
  ackByRef: string | null;
  ackAt: string | null;
  ackDueAt: string | null;
  monitoringUntil: string | null;
  relapseRef: string | null;
  claimedRelapsed: boolean;
  deEscalatedDigest: string;
  deEscalatedDoorCount: number | null;
  purposes: string[];
  deEscalatedAt: string;
  expiresAt: string | null;
  revokedRef: string | null;
  claimedValid: boolean;
}

export interface SendPacketDeEscalationPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  gates: SendPacketDeEscalationGate[];
  deEscalations: SendPacketDeEscalationGrant[];
}

export interface SendPacketDeEscalationCase {
  deEscalationCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketDeEscalationPacket[];
  claimedValidCount: number | null;
  claimedAllValid: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketDeEscalationFinding {
  code: string;
  packetRef: string | null;
  deEscalationId: string | null;
  detail: string;
}

export interface SendPacketDeEscalationResult {
  deEscalationCaseId: string;
  packetCount: number;
  gateCount: number;
  mandatoryBlockingCount: number;
  deEscalationCount: number;
  validCount: number;
  invalidCount: number;
  validRatio: number | null;
  ackRequired: string[];
  reEscalationRequired: string[];
  validDeEscalations: { packetRef: string; deEscalationId: string; gateId: string }[];
  invalidDeEscalations: { packetRef: string; deEscalationId: string; gateId: string }[];
  findings: SendPacketDeEscalationFinding[];
  clear: boolean;
}

export interface SendPacketDeEscalationSummary {
  results: SendPacketDeEscalationResult[];
  deEscalationClear: string[];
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

export function evaluateSendPacketDeEscalation(
  c: SendPacketDeEscalationCase,
  now: string,
  config: SendPacketDeEscalationConfig = DEFAULT_SEND_PACKET_DE_ESCALATION_CONFIG,
): SendPacketDeEscalationResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('de-escalation judgement is not sent/delivered');
  }
  const findings: SendPacketDeEscalationFinding[] = [];
  const add = (code: string, packetRef: string | null, deEscalationId: string | null, detail: string) =>
    findings.push({ code, packetRef, deEscalationId, detail });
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

  let gateCount = 0;
  let mandatoryBlockingCount = 0;
  let deEscalationCount = 0;
  const ackRequired: string[] = [];
  const reEscalationRequired: string[] = [];
  const validDeEscalations: SendPacketDeEscalationResult['validDeEscalations'] = [];
  const invalidDeEscalations: SendPacketDeEscalationResult['invalidDeEscalations'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');

    const gates = new Map<string, SendPacketDeEscalationGate>();
    for (const g of p.gates) {
      gateCount++;
      if (gates.has(g.gateId)) throw new Error(`duplicate gateId ${g.gateId}`);
      gates.set(g.gateId, g);
      if (g.mandatory && g.blocking) {
        mandatoryBlockingCount++;
        add('mandatory-blocking', p.packetRef, null,
          `必备闸 ${g.gateId}(${g.category})阻断恒挡,降级处置不冒充闸已通过`);
      }
      if (!KNOWN_CATEGORIES.has(g.category)) {
        add('unknown-gate-category', p.packetRef, null, `闸 ${g.gateId} 类别 ${g.category} 不在白名单`);
      }
    }

    const seen = new Set<string>();
    const validHere: SendPacketDeEscalationGrant[] = [];
    for (const o of p.deEscalations) {
      deEscalationCount++;
      if (seen.has(o.deEscalationId)) throw new Error(`duplicate deEscalationId ${o.deEscalationId}`);
      seen.add(o.deEscalationId);
      let valid = true;
      if (!o.deEscalationRef) {
        add('no-de-escalation', p.packetRef, o.deEscalationId, '降级引用缺失,无降级不冒充已降级');
        valid = false;
      }
      const gate = gates.get(o.gateId);
      if (!gate) {
        add('de-escalation-unknown-gate', p.packetRef, o.deEscalationId, `降级指向不存在的闸 ${o.gateId}`);
        valid = false;
      } else {
        if (!gate.escalated) {
          add('de-escalation-unnecessary', p.packetRef, o.deEscalationId,
            `闸 ${o.gateId} 未升级,没升过不许挂降级充数`);
          valid = false;
        }
        if (o.category !== gate.category) {
          add('category-mismatch', p.packetRef, o.deEscalationId,
            `降级类别 ${o.category} 与闸类别 ${gate.category} 不符`);
          valid = false;
        }
      }
      if (!KNOWN_CATEGORIES.has(o.category)) {
        add('unknown-de-escalation-category', p.packetRef, o.deEscalationId, `降级类别 ${o.category} 不在白名单`);
        valid = false;
      }
      if (!Number.isInteger(o.fromLevel) || !Number.isInteger(o.toLevel)
        || o.fromLevel < 1 || o.fromLevel > 4 || o.toLevel < 1 || o.toLevel > 4) {
        add('bad-level', p.packetRef, o.deEscalationId, `级别 ${o.fromLevel}->${o.toLevel} 须 1..4 整数`);
        valid = false;
      } else if (o.toLevel >= o.fromLevel) {
        add('level-not-lowered', p.packetRef, o.deEscalationId,
          `级别 ${o.fromLevel}->${o.toLevel} 未降低,原地打转不冒充降级`);
        valid = false;
      } else if (o.fromLevel - o.toLevel > 1 && !o.skipJustificationRef) {
        add('skip-level-unjustified', p.packetRef, o.deEscalationId,
          `跳级降 ${o.fromLevel}->${o.toLevel} 无跳级理由,一步降到底须留痕`);
        valid = false;
      }
      if (!KNOWN_ACTORS.has(o.deEscalator)) {
        add('unknown-de-escalator', p.packetRef, o.deEscalationId, `降级人 ${o.deEscalator} 不在白名单`);
        valid = false;
      } else if (o.deEscalator !== 'membership' && o.deEscalator !== 'commander') {
        add('de-escalator-not-privileged', p.packetRef, o.deEscalationId,
          `降级人 ${o.deEscalator} 无降级批准权,总线不自裁、降级不下放 AI`);
        valid = false;
      }
      if (!KNOWN_ACTORS.has(o.target)) {
        add('unknown-target', p.packetRef, o.deEscalationId, `接收方 ${o.target} 不在白名单`);
        valid = false;
      } else if (o.target !== 'bus' && o.target !== 'membership') {
        add('target-not-handler', p.packetRef, o.deEscalationId,
          `接收方 ${o.target} 不接手下层处置,降给不接手者不冒充已降级`);
        valid = false;
      }
      if (o.targetRef === o.deEscalatorRef) {
        add('de-escalation-to-self', p.packetRef, o.deEscalationId, '接收方是降级人本人,自己降给自己不采信');
        valid = false;
      }
      if (o.deEscalatorRef === c.preparedBy && o.targetRef === c.preparedBy) {
        add('self-de-escalation', p.packetRef, o.deEscalationId, '备包人自降自接不采信');
        valid = false;
      }
      if (!o.triggerRef) {
        add('de-escalation-no-trigger', p.packetRef, o.deEscalationId, '触发引用缺失,无触发的降级不采信');
        valid = false;
      }
      if (!o.reasonRef) {
        add('de-escalation-no-reason', p.packetRef, o.deEscalationId, '降级理由引用缺失');
        valid = false;
      }
      if (!o.criteriaRef) {
        add('criteria-missing', p.packetRef, o.deEscalationId, '降级标准引用缺失,标准须事先可查');
        valid = false;
      } else if (!o.criteriaMet) {
        add('criteria-unmet', p.packetRef, o.deEscalationId, '降级标准未满足恒挡,不拿感觉冒充已达标');
        valid = false;
      }
      const deEscalatedMs = parseTime(o.deEscalatedAt);
      if (deEscalatedMs === null) { add('bad-de-escalated-at', p.packetRef, o.deEscalationId, '降级时刻坏'); valid = false; }
      else if (deEscalatedMs > nowMs) { add('de-escalated-in-future', p.packetRef, o.deEscalationId, '降级时刻在未来'); valid = false; }
      const resolvedMs = parseTime(o.resolvedAt);
      if (!o.resolutionRef) {
        add('resolution-unproven', p.packetRef, o.deEscalationId,
          o.claimedResolved ? '声称已解决无解决引用' : '无解决引用,问题没解决不许降级甩锅');
        valid = false;
      } else if (o.resolvedAt === null || resolvedMs === null) {
        add('resolution-no-time', p.packetRef, o.deEscalationId, '已解决但解决时刻缺失或坏'); valid = false;
      } else if (resolvedMs > nowMs) {
        add('resolved-in-future', p.packetRef, o.deEscalationId, '解决时刻在未来'); valid = false;
      } else if (deEscalatedMs !== null && resolvedMs > deEscalatedMs) {
        add('resolved-after-de-escalation', p.packetRef, o.deEscalationId, '先降后解决,解决须在降级之前');
        valid = false;
      }
      const ackDueMs = parseTime(o.ackDueAt);
      if (o.ackDueAt === null) {
        add('no-ack-due', p.packetRef, o.deEscalationId, '交接认领到期时刻缺失,降下去须限时接手');
        valid = false;
      } else if (ackDueMs === null) {
        add('bad-ack-due', p.packetRef, o.deEscalationId, '认领到期时刻坏'); valid = false;
      } else if (ackDueMs <= nowMs && !o.ackRef) {
        add('ack-overdue', p.packetRef, o.deEscalationId, '交接到期未认领,降下去没人接手等于没降');
        ackRequired.push(o.deEscalationId);
        valid = false;
      }
      if (config.maxAckSeconds !== null && deEscalatedMs !== null && ackDueMs !== null
        && ackDueMs > deEscalatedMs
        && (ackDueMs - deEscalatedMs) / 1000 > config.maxAckSeconds) {
        add('ack-window-too-long', p.packetRef, o.deEscalationId,
          `交接窗 ${(ackDueMs - deEscalatedMs) / 1000} 秒超上限 ${config.maxAckSeconds} 秒须收窄`);
        valid = false;
      }
      const ackMs = parseTime(o.ackAt);
      if (o.ackRef) {
        if (o.ackAt === null || ackMs === null) {
          add('ack-no-time', p.packetRef, o.deEscalationId, '已认领但认领时刻缺失或坏'); valid = false;
        } else if (ackMs > nowMs) {
          add('ack-in-future', p.packetRef, o.deEscalationId, '认领时刻在未来'); valid = false;
        } else if (deEscalatedMs !== null && ackMs < deEscalatedMs) {
          add('ack-before-de-escalation', p.packetRef, o.deEscalationId, '认领早于降级时刻'); valid = false;
        }
        if (o.ackByRef !== o.targetRef) {
          add('ack-not-by-target', p.packetRef, o.deEscalationId, '认领人不是接收方本人,他人代认领不采信');
          valid = false;
        }
      } else if (o.ackAt !== null || o.ackByRef !== null) {
        add('ack-incomplete', p.packetRef, o.deEscalationId, '认领时刻/认领人在册但认领引用缺失');
        valid = false;
      }
      const monitoringMs = parseTime(o.monitoringUntil);
      if (o.monitoringUntil === null) {
        add('no-monitoring', p.packetRef, o.deEscalationId, '观察期缺失,降级后须观察防复发');
        valid = false;
      } else if (monitoringMs === null) {
        add('bad-monitoring-until', p.packetRef, o.deEscalationId, '观察期时刻坏'); valid = false;
      } else if (deEscalatedMs !== null && monitoringMs <= deEscalatedMs) {
        add('monitoring-not-after-de-escalation', p.packetRef, o.deEscalationId, '观察期不晚于降级时刻,观察须在降级之后');
        valid = false;
      }
      if (o.claimedRelapsed && !o.relapseRef) {
        add('relapse-unproven', p.packetRef, o.deEscalationId, '声称复发无复发引用');
        valid = false;
      }
      if (o.relapseRef) {
        add('relapsed', p.packetRef, o.deEscalationId, '已复发,须重新升级,不冒充降级仍然有效');
        reEscalationRequired.push(o.deEscalationId);
        valid = false;
      }
      if (!DIGEST_RE.test(o.deEscalatedDigest)) {
        add('bad-de-escalated-digest', p.packetRef, o.deEscalationId, '降级摘要须 64 位十六进制'); valid = false;
      } else if (o.deEscalatedDigest !== p.packetDigest) {
        add('digest-mismatch', p.packetRef, o.deEscalationId, '降级摘要与包摘要不全等,旧包降级不冒充新包');
        valid = false;
      }
      if (o.deEscalatedDoorCount === null) {
        add('de-escalation-scope-uninjected', p.packetRef, o.deEscalationId, '降级范围门数未注入恒挡');
        valid = false;
      } else if (!Number.isInteger(o.deEscalatedDoorCount) || o.deEscalatedDoorCount < 0) {
        add('bad-de-escalated-door-count', p.packetRef, o.deEscalationId, `降级门数 ${o.deEscalatedDoorCount} 须非负整数`);
        valid = false;
      } else if (o.deEscalatedDoorCount < p.doorCount) {
        add('de-escalation-scope-exceeded', p.packetRef, o.deEscalationId,
          `降级 ${o.deEscalatedDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - o.deEscalatedDoorCount} 门未降级`);
        valid = false;
      }
      if (o.purposes.length === 0) {
        add('no-purpose', p.packetRef, o.deEscalationId, '降级用途空,不冒充可用'); valid = false;
      }
      for (const purpose of o.purposes) {
        if (!KNOWN_PURPOSES.has(purpose)) {
          add('unknown-purpose', p.packetRef, o.deEscalationId, `用途 ${purpose} 不在白名单`); valid = false;
        }
      }
      if (o.purposes.includes('user-ai') && !o.purposes.includes('membership-delivery')) {
        add('user-ai-without-membership', p.packetRef, o.deEscalationId,
          '只降 user-ai 无 membership-delivery,同一会员开关不另设一套');
        valid = false;
      }
      const expiresMs = parseTime(o.expiresAt);
      if (o.expiresAt === null) {
        add('de-escalation-no-expiry', p.packetRef, o.deEscalationId, '无期限降级恒挡,降级必须限时'); valid = false;
      } else if (expiresMs === null) {
        add('bad-expires-at', p.packetRef, o.deEscalationId, '过期时刻坏'); valid = false;
      } else if (expiresMs <= nowMs) {
        add('de-escalation-expired', p.packetRef, o.deEscalationId, '降级已过期,不冒充现行降级'); valid = false;
      }
      if (o.revokedRef !== null) {
        if (o.claimedValid) throw new Error('claimed valid but de-escalation revoked');
        add('de-escalation-revoked', p.packetRef, o.deEscalationId, '降级已撤销恒挡'); valid = false;
      }
      if (o.claimedValid !== valid) {
        add('claimed-valid-mismatch', p.packetRef, o.deEscalationId, `声明有效=${o.claimedValid} 重算=${valid}`);
      }
      if (valid) {
        validHere.push(o);
        validDeEscalations.push({ packetRef: p.packetRef, deEscalationId: o.deEscalationId, gateId: o.gateId });
      } else {
        invalidDeEscalations.push({ packetRef: p.packetRef, deEscalationId: o.deEscalationId, gateId: o.gateId });
      }
    }

    if (config.maxDeEscalationsPerPacket !== null && validHere.length > config.maxDeEscalationsPerPacket) {
      add('de-escalation-frequency-exceeded', p.packetRef, null,
        `单包有效降级 ${validHere.length} 份超上限 ${config.maxDeEscalationsPerPacket},反复升降即处置不稳须修根因`);
    }
    const covered = new Map<string, number>();
    for (const o of validHere) {
      const key = `${o.gateId}@${o.toLevel}`;
      covered.set(key, (covered.get(key) ?? 0) + 1);
    }
    for (const [key, count] of covered) {
      if (count > 1) add('duplicate-de-escalation', p.packetRef, null, `闸级 ${key} 有效降级 ${count} 份只算一份`);
    }
    const coveredGates = new Set(validHere.map((o) => o.gateId));
    for (const g of p.gates) {
      if (g.blocking && g.escalated && !coveredGates.has(g.gateId)) {
        add('still-escalated', p.packetRef, null,
          `已升级阻断闸 ${g.gateId}(${g.category})无现行有效降级,处置仍压在高层`);
      }
    }
  }

  if (c.claimedAllValid && invalidDeEscalations.length > 0) {
    throw new Error('claimed all valid but invalid de-escalations exist');
  }
  if (c.claimedValidCount !== null && c.claimedValidCount !== validDeEscalations.length) {
    add('claimed-valid-count-mismatch', null, null,
      `声明有效数 ${c.claimedValidCount} 实算 ${validDeEscalations.length}`);
  }

  return {
    deEscalationCaseId: c.deEscalationCaseId,
    packetCount: n,
    gateCount,
    mandatoryBlockingCount,
    deEscalationCount,
    validCount: validDeEscalations.length,
    invalidCount: invalidDeEscalations.length,
    validRatio: deEscalationCount === 0 ? null : validDeEscalations.length / deEscalationCount,
    ackRequired,
    reEscalationRequired,
    validDeEscalations,
    invalidDeEscalations,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketDeEscalation(
  cases: SendPacketDeEscalationCase[],
  now: string,
  config: SendPacketDeEscalationConfig = DEFAULT_SEND_PACKET_DE_ESCALATION_CONFIG,
): SendPacketDeEscalationSummary {
  const results = cases.map((c) => evaluateSendPacketDeEscalation(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, deEscalationClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.deEscalationCaseId);
  return {
    results,
    deEscalationClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketDeEscalationClear(
  summary: SendPacketDeEscalationSummary,
): void {
  if (!summary.passed) throw new Error('send packet de-escalation not clear');
}
