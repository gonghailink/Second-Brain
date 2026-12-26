// 意义引擎释放包升级口径 · 真接线新功能片 (liudi-new-s3w164-1225, 2026-12-25)
//
// 建在释放包越权覆盖/例外/豁免/授权片之旁:越权管谁越过
// 阻断闸,例外管偏离标准流程,豁免管可选要求被免掉,授权
// 管谁批这一包,本片管升级本身——包被阻断或超时后升到哪
// 一级、升给谁、对方认没认领、多久须认领、解决没解决,
// 升级有没有偷偷变成绕过闸门:
// - 升级不绕闸铁律:mandatory 阻断闸恒挡,挂升级也挡并
//   点名 mandatory-blocking——升级只是把问题递给更高一级
//   裁定,不冒充闸已通过、不冒充已发出已送达。会员开关/
//   同意/凭证/法律/安全/付款类别可升级求裁定,但升级本身
//   永不放行,类别未知点名。
// - 级别铁律:fromLevel/toLevel 须 1..4 整数且 to>from,
//   不升反降/原地打转判 level-not-raised;跳级(to-from>1)
//   无跳级理由判 skip-level-unjustified,跳级须留痕。
// - 升级人铁律:只许 bus/membership/commander 发起升级
//   (总线可转递求裁定不自裁);user/user-ai 发起判
//   escalator-not-privileged,升级权不下放 AI;升级人是
//   备包人且自升自接判 self-escalation。
// - 接收方铁律:target 只许 membership/commander,bus/
//   user/user-ai 作接收方判 target-not-authority——升给
//   没有裁定权的人不冒充已升级;targetRef 与 escalatorRef
//   同体判 escalation-to-self,自己升给自己不采信。
// - 触发与理由铁律:triggerRef 缺失判 escalation-no-
//   trigger,无触发的升级不采信;reasonRef 缺失判
//   escalation-no-reason。
// - 认领铁律:ackDueAt 缺失判 no-ack-due;到期未认领判
//   ack-overdue 并触发 ack-required——升上去没人认领
//   等于没升;有 ackRef 须 ackAt 齐且不早于升级时刻、
//   不在未来,ackByRef 须与 targetRef 全等,他人代认领
//   判 ack-not-by-target;认领窗超 maxAckSeconds 注入才
//   判 ack-window-too-long,未注入只登记不判定。
// - 解决铁律:声称已解决无 resolutionRef 判 resolution-
//   unproven;有解决引用须 resolvedAt 齐、不早于认领
//   时刻、不在未来;未认领先解决判 resolved-before-ack,
//   解决不冒充闸已通过,后续仍须真过闸/真授权。
// - 限时铁律:expiresAt 缺失判 escalation-no-expiry,无
//   期限升级恒挡;过期/撤销逐件点名,撤销后声称有效抛。
// - 绑定铁律:escalationRef 缺失判 no-escalation;摘要须
//   与包全等,对不上 digest-mismatch;escalatedDoorCount
//   未注入恒挡,覆盖不足报差数;用途白名单四类,只升
//   user-ai 无 membership-delivery 点名(同一会员开关)。
// - 覆盖逐件重算:每道阻断闸须有恰一份现行有效升级,无
//   升级判 unescalated-blocking-gate;同闸同级多份只算
//   一份 duplicate-escalation;指向不存在闸/类别不符/
//   非阻断闸挂升级充数逐件点名。
// - 频次账:单包有效升级超 maxEscalationsPerPacket 注入
//   才判 escalation-frequency-exceeded,未注入不判定——
//   升级成常态即下层已失效,须修下层。
// - 声明逐数重算,有效率分母零恒 null;观察独立、证据/
//   go 齐、摘要 64 位十六进制、门数界、空批不通过、
//   重复抛、超批恒挡;声称已发出/已送达抛。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,escalationClear 恒空、passed 恒 false、
//   断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本升级模型内在册案 0 个,真数未翻。
// 本片只判读释放包升级,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null
// chainClosed=false。

export interface SendPacketEscalationConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  maxAckSeconds: number | null;
  maxEscalationsPerPacket: number | null;
}

export const DEFAULT_SEND_PACKET_ESCALATION_CONFIG: SendPacketEscalationConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxAckSeconds: null,
  maxEscalationsPerPacket: null,
};

export const SEND_PACKET_ESCALATION_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:23:41+08:00',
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

export interface SendPacketEscalationGate {
  gateId: string;
  category: string;
  mandatory: boolean;
  blocking: boolean;
}

export interface SendPacketEscalationGrant {
  escalationId: string;
  escalationRef: string | null;
  gateId: string;
  category: string;
  fromLevel: number;
  toLevel: number;
  skipJustificationRef: string | null;
  escalator: string;
  escalatorRef: string;
  target: string;
  targetRef: string;
  triggerRef: string | null;
  reasonRef: string | null;
  ackRef: string | null;
  ackByRef: string | null;
  ackAt: string | null;
  ackDueAt: string | null;
  resolutionRef: string | null;
  resolvedAt: string | null;
  claimedResolved: boolean;
  escalatedDigest: string;
  escalatedDoorCount: number | null;
  purposes: string[];
  escalatedAt: string;
  expiresAt: string | null;
  revokedRef: string | null;
  claimedValid: boolean;
}

export interface SendPacketEscalationPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  gates: SendPacketEscalationGate[];
  escalations: SendPacketEscalationGrant[];
}

export interface SendPacketEscalationCase {
  escalationCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketEscalationPacket[];
  claimedValidCount: number | null;
  claimedAllValid: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketEscalationFinding {
  code: string;
  packetRef: string | null;
  escalationId: string | null;
  detail: string;
}

export interface SendPacketEscalationResult {
  escalationCaseId: string;
  packetCount: number;
  gateCount: number;
  mandatoryBlockingCount: number;
  escalationCount: number;
  validCount: number;
  invalidCount: number;
  validRatio: number | null;
  ackRequired: string[];
  validEscalations: { packetRef: string; escalationId: string; gateId: string }[];
  invalidEscalations: { packetRef: string; escalationId: string; gateId: string }[];
  findings: SendPacketEscalationFinding[];
  clear: boolean;
}

export interface SendPacketEscalationSummary {
  results: SendPacketEscalationResult[];
  escalationClear: string[];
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

export function evaluateSendPacketEscalation(
  c: SendPacketEscalationCase,
  now: string,
  config: SendPacketEscalationConfig = DEFAULT_SEND_PACKET_ESCALATION_CONFIG,
): SendPacketEscalationResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('escalation judgement is not sent/delivered');
  }
  const findings: SendPacketEscalationFinding[] = [];
  const add = (code: string, packetRef: string | null, escalationId: string | null, detail: string) =>
    findings.push({ code, packetRef, escalationId, detail });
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
  let escalationCount = 0;
  const ackRequired: string[] = [];
  const validEscalations: SendPacketEscalationResult['validEscalations'] = [];
  const invalidEscalations: SendPacketEscalationResult['invalidEscalations'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');

    const gates = new Map<string, SendPacketEscalationGate>();
    for (const g of p.gates) {
      gateCount++;
      if (gates.has(g.gateId)) throw new Error(`duplicate gateId ${g.gateId}`);
      gates.set(g.gateId, g);
      if (g.mandatory && g.blocking) {
        mandatoryBlockingCount++;
        add('mandatory-blocking', p.packetRef, null,
          `必备闸 ${g.gateId}(${g.category})阻断恒挡,升级求裁定不冒充闸已通过`);
      }
      if (!KNOWN_CATEGORIES.has(g.category)) {
        add('unknown-gate-category', p.packetRef, null, `闸 ${g.gateId} 类别 ${g.category} 不在白名单`);
      }
    }

    const seenEsc = new Set<string>();
    const validHere: SendPacketEscalationGrant[] = [];
    for (const o of p.escalations) {
      escalationCount++;
      if (seenEsc.has(o.escalationId)) throw new Error(`duplicate escalationId ${o.escalationId}`);
      seenEsc.add(o.escalationId);
      let valid = true;
      if (!o.escalationRef) {
        add('no-escalation', p.packetRef, o.escalationId, '升级引用缺失,无升级不冒充已升级');
        valid = false;
      }
      const gate = gates.get(o.gateId);
      if (!gate) {
        add('escalation-unknown-gate', p.packetRef, o.escalationId, `升级指向不存在的闸 ${o.gateId}`);
        valid = false;
      } else {
        if (!gate.blocking) {
          add('escalation-unnecessary', p.packetRef, o.escalationId,
            `闸 ${o.gateId} 非阻断,没挡路不许挂升级充数`);
          valid = false;
        }
        if (o.category !== gate.category) {
          add('category-mismatch', p.packetRef, o.escalationId,
            `升级类别 ${o.category} 与闸类别 ${gate.category} 不符`);
          valid = false;
        }
      }
      if (!KNOWN_CATEGORIES.has(o.category)) {
        add('unknown-escalation-category', p.packetRef, o.escalationId, `升级类别 ${o.category} 不在白名单`);
        valid = false;
      }
      if (!Number.isInteger(o.fromLevel) || !Number.isInteger(o.toLevel)
        || o.fromLevel < 1 || o.fromLevel > 4 || o.toLevel < 1 || o.toLevel > 4) {
        add('bad-level', p.packetRef, o.escalationId, `级别 ${o.fromLevel}->${o.toLevel} 须 1..4 整数`);
        valid = false;
      } else if (o.toLevel <= o.fromLevel) {
        add('level-not-raised', p.packetRef, o.escalationId,
          `级别 ${o.fromLevel}->${o.toLevel} 未升高,原地打转不冒充升级`);
        valid = false;
      } else if (o.toLevel - o.fromLevel > 1 && !o.skipJustificationRef) {
        add('skip-level-unjustified', p.packetRef, o.escalationId,
          `跳级 ${o.fromLevel}->${o.toLevel} 无跳级理由,跳级须留痕`);
        valid = false;
      }
      if (!KNOWN_ACTORS.has(o.escalator)) {
        add('unknown-escalator', p.packetRef, o.escalationId, `升级人 ${o.escalator} 不在白名单`);
        valid = false;
      } else if (o.escalator === 'user' || o.escalator === 'user-ai') {
        add('escalator-not-privileged', p.packetRef, o.escalationId,
          `升级人 ${o.escalator} 无升级权,升级不下放 AI`);
        valid = false;
      }
      if (!KNOWN_ACTORS.has(o.target)) {
        add('unknown-target', p.packetRef, o.escalationId, `接收方 ${o.target} 不在白名单`);
        valid = false;
      } else if (o.target !== 'membership' && o.target !== 'commander') {
        add('target-not-authority', p.packetRef, o.escalationId,
          `接收方 ${o.target} 无裁定权,升给无权者不冒充已升级`);
        valid = false;
      }
      if (o.targetRef === o.escalatorRef) {
        add('escalation-to-self', p.packetRef, o.escalationId, '接收方是升级人本人,自己升给自己不采信');
        valid = false;
      }
      if (o.escalatorRef === c.preparedBy && o.targetRef === c.preparedBy) {
        add('self-escalation', p.packetRef, o.escalationId, '备包人自升自接不采信');
        valid = false;
      }
      if (!o.triggerRef) {
        add('escalation-no-trigger', p.packetRef, o.escalationId, '触发引用缺失,无触发的升级不采信');
        valid = false;
      }
      if (!o.reasonRef) {
        add('escalation-no-reason', p.packetRef, o.escalationId, '升级理由引用缺失');
        valid = false;
      }
      const escalatedMs = parseTime(o.escalatedAt);
      if (escalatedMs === null) { add('bad-escalated-at', p.packetRef, o.escalationId, '升级时刻坏'); valid = false; }
      else if (escalatedMs > nowMs) { add('escalated-in-future', p.packetRef, o.escalationId, '升级时刻在未来'); valid = false; }
      const ackDueMs = parseTime(o.ackDueAt);
      if (o.ackDueAt === null) {
        add('no-ack-due', p.packetRef, o.escalationId, '认领到期时刻缺失,升上去须限时认领');
        valid = false;
      } else if (ackDueMs === null) {
        add('bad-ack-due', p.packetRef, o.escalationId, '认领到期时刻坏'); valid = false;
      } else if (ackDueMs <= nowMs && !o.ackRef) {
        add('ack-overdue', p.packetRef, o.escalationId, '认领到期未认领,升上去没人认领等于没升');
        ackRequired.push(o.escalationId);
        valid = false;
      }
      if (config.maxAckSeconds !== null && escalatedMs !== null && ackDueMs !== null
        && ackDueMs > escalatedMs
        && (ackDueMs - escalatedMs) / 1000 > config.maxAckSeconds) {
        add('ack-window-too-long', p.packetRef, o.escalationId,
          `认领窗 ${(ackDueMs - escalatedMs) / 1000} 秒超上限 ${config.maxAckSeconds} 秒须收窄`);
        valid = false;
      }
      const ackMs = parseTime(o.ackAt);
      if (o.ackRef) {
        if (o.ackAt === null || ackMs === null) {
          add('ack-no-time', p.packetRef, o.escalationId, '已认领但认领时刻缺失或坏'); valid = false;
        } else if (ackMs > nowMs) {
          add('ack-in-future', p.packetRef, o.escalationId, '认领时刻在未来'); valid = false;
        } else if (escalatedMs !== null && ackMs < escalatedMs) {
          add('ack-before-escalation', p.packetRef, o.escalationId, '认领早于升级时刻'); valid = false;
        }
        if (o.ackByRef !== o.targetRef) {
          add('ack-not-by-target', p.packetRef, o.escalationId, '认领人不是接收方本人,他人代认领不采信');
          valid = false;
        }
      } else if (o.ackAt !== null || o.ackByRef !== null) {
        add('ack-incomplete', p.packetRef, o.escalationId, '认领时刻/认领人在册但认领引用缺失');
        valid = false;
      }
      const resolvedMs = parseTime(o.resolvedAt);
      if (o.claimedResolved && !o.resolutionRef) {
        add('resolution-unproven', p.packetRef, o.escalationId, '声称已解决无解决引用');
        valid = false;
      }
      if (o.resolutionRef) {
        if (!o.ackRef) {
          add('resolved-before-ack', p.packetRef, o.escalationId, '未认领先解决,解决不冒充闸已通过');
          valid = false;
        }
        if (o.resolvedAt === null || resolvedMs === null) {
          add('resolution-no-time', p.packetRef, o.escalationId, '已解决但解决时刻缺失或坏'); valid = false;
        } else if (resolvedMs > nowMs) {
          add('resolved-in-future', p.packetRef, o.escalationId, '解决时刻在未来'); valid = false;
        } else if (ackMs !== null && resolvedMs < ackMs) {
          add('resolved-before-ack-time', p.packetRef, o.escalationId, '解决早于认领时刻'); valid = false;
        }
      }
      if (!DIGEST_RE.test(o.escalatedDigest)) {
        add('bad-escalated-digest', p.packetRef, o.escalationId, '升级摘要须 64 位十六进制'); valid = false;
      } else if (o.escalatedDigest !== p.packetDigest) {
        add('digest-mismatch', p.packetRef, o.escalationId, '升级摘要与包摘要不全等,旧包升级不冒充新包');
        valid = false;
      }
      if (o.escalatedDoorCount === null) {
        add('escalation-scope-uninjected', p.packetRef, o.escalationId, '升级范围门数未注入恒挡');
        valid = false;
      } else if (!Number.isInteger(o.escalatedDoorCount) || o.escalatedDoorCount < 0) {
        add('bad-escalated-door-count', p.packetRef, o.escalationId, `升级门数 ${o.escalatedDoorCount} 须非负整数`);
        valid = false;
      } else if (o.escalatedDoorCount < p.doorCount) {
        add('escalation-scope-exceeded', p.packetRef, o.escalationId,
          `升级 ${o.escalatedDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - o.escalatedDoorCount} 门未升级`);
        valid = false;
      }
      if (o.purposes.length === 0) {
        add('no-purpose', p.packetRef, o.escalationId, '升级用途空,不冒充可用'); valid = false;
      }
      for (const purpose of o.purposes) {
        if (!KNOWN_PURPOSES.has(purpose)) {
          add('unknown-purpose', p.packetRef, o.escalationId, `用途 ${purpose} 不在白名单`); valid = false;
        }
      }
      if (o.purposes.includes('user-ai') && !o.purposes.includes('membership-delivery')) {
        add('user-ai-without-membership', p.packetRef, o.escalationId,
          '只升 user-ai 无 membership-delivery,同一会员开关不另设一套');
        valid = false;
      }
      const expiresMs = parseTime(o.expiresAt);
      if (o.expiresAt === null) {
        add('escalation-no-expiry', p.packetRef, o.escalationId, '无期限升级恒挡,升级必须限时'); valid = false;
      } else if (expiresMs === null) {
        add('bad-expires-at', p.packetRef, o.escalationId, '过期时刻坏'); valid = false;
      } else if (expiresMs <= nowMs) {
        add('escalation-expired', p.packetRef, o.escalationId, '升级已过期,不冒充现行升级'); valid = false;
      }
      if (o.revokedRef !== null) {
        if (o.claimedValid) throw new Error('claimed valid but escalation revoked');
        add('escalation-revoked', p.packetRef, o.escalationId, '升级已撤销恒挡'); valid = false;
      }
      if (o.claimedValid !== valid) {
        add('claimed-valid-mismatch', p.packetRef, o.escalationId, `声明有效=${o.claimedValid} 重算=${valid}`);
      }
      if (valid) {
        validHere.push(o);
        validEscalations.push({ packetRef: p.packetRef, escalationId: o.escalationId, gateId: o.gateId });
      } else {
        invalidEscalations.push({ packetRef: p.packetRef, escalationId: o.escalationId, gateId: o.gateId });
      }
    }

    if (config.maxEscalationsPerPacket !== null && validHere.length > config.maxEscalationsPerPacket) {
      add('escalation-frequency-exceeded', p.packetRef, null,
        `单包有效升级 ${validHere.length} 份超上限 ${config.maxEscalationsPerPacket},升级成常态即下层已失效须修下层`);
    }
    const covered = new Map<string, number>();
    for (const o of validHere) {
      const key = `${o.gateId}@${o.toLevel}`;
      covered.set(key, (covered.get(key) ?? 0) + 1);
    }
    for (const [key, count] of covered) {
      if (count > 1) add('duplicate-escalation', p.packetRef, null, `闸级 ${key} 有效升级 ${count} 份只算一份`);
    }
    const coveredGates = new Set(validHere.map((o) => o.gateId));
    for (const g of p.gates) {
      if (g.blocking && !coveredGates.has(g.gateId)) {
        add('unescalated-blocking-gate', p.packetRef, null,
          `阻断闸 ${g.gateId}(${g.category})无现行有效升级,问题仍压在下层`);
      }
    }
  }

  if (c.claimedAllValid && invalidEscalations.length > 0) {
    throw new Error('claimed all valid but invalid escalations exist');
  }
  if (c.claimedValidCount !== null && c.claimedValidCount !== validEscalations.length) {
    add('claimed-valid-count-mismatch', null, null,
      `声明有效数 ${c.claimedValidCount} 实算 ${validEscalations.length}`);
  }

  return {
    escalationCaseId: c.escalationCaseId,
    packetCount: n,
    gateCount,
    mandatoryBlockingCount,
    escalationCount,
    validCount: validEscalations.length,
    invalidCount: invalidEscalations.length,
    validRatio: escalationCount === 0 ? null : validEscalations.length / escalationCount,
    ackRequired,
    validEscalations,
    invalidEscalations,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketEscalation(
  cases: SendPacketEscalationCase[],
  now: string,
  config: SendPacketEscalationConfig = DEFAULT_SEND_PACKET_ESCALATION_CONFIG,
): SendPacketEscalationSummary {
  const results = cases.map((c) => evaluateSendPacketEscalation(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, escalationClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.escalationCaseId);
  return {
    results,
    escalationClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketEscalationClear(
  summary: SendPacketEscalationSummary,
): void {
  if (!summary.passed) throw new Error('send packet escalation not clear');
}
