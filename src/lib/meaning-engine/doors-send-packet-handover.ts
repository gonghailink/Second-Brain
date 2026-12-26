// 意义引擎释放包交接口径 · 真接线新功能片 (liudi-new-s3w166-1225, 2026-12-25)
//
// 建在释放包升级/降级/越权覆盖/例外/豁免/授权片之旁:升级
// 管阻断后升给谁裁定,降级管裁定后降回哪一级,越权管谁越
// 过阻断闸,例外管偏离标准流程,豁免管可选要求被免掉,授权
// 管谁批这一包,本片管交接本身——包的保管责任从谁手里交到
// 谁手里、接手人认没认领、交出人放没放手、保管链断没断,
// 交接有没有偷偷变成发出/送达/过闸:
// - 交接不放行铁律:mandatory 阻断闸恒挡,挂交接也挡并点名
//   mandatory-blocking——换保管人不冒充闸已通过、不冒充已
//   发出已送达,后续仍须真过闸/真授权/真送判。类别未知点名。
// - 保管人铁律:交出方与接手方只许 bus/membership/commander
//   (保管责任只在总线/会员/指挥官之间流转);user/user-ai 作
//   交出方判 giver-not-custodian,作接手方判 receiver-not-
//   custodian——保管责任不下放 AI、不甩给用户;交出与接手同体
//   判 handover-to-self,自己交自己不采信;备包人自交自接判
//   self-handover。
// - 清单与理由铁律:reasonRef 缺失判 handover-no-reason;
//   checklistRef 缺失判 handover-no-checklist——无交接清单
//   不许交接,交了什么、还欠什么必须逐件在册,不许口头交接。
// - 认领铁律:acceptDueAt 缺失判 no-accept-due;到期未认领判
//   acceptance-overdue 并进 custodyGap 清单——交出去没人接
//   等于包掉在地上;声称已认领无 acceptRef 判 acceptance-
//   unproven;有认领须 acceptAt 齐、不早于交接时刻、不在
//   未来,acceptByRef 须与接手方全等,他人代认领判
//   acceptance-not-by-receiver;认领窗超 maxAcceptSeconds
//   注入才判 accept-window-too-long,未注入只登记不判定。
// - 放手铁律:未认领先放手判 released-before-acceptance 并进
//   custodyGap——接手人还没接住交出人先撒手,保管空档恒挡;
//   声称已放手无 releaseRef 判 release-unproven;有放手须
//   releasedAt 齐、不早于认领时刻、不在未来;已认领未放手
//   且重叠超 maxOverlapSeconds 注入才判 custody-overlap-
//   too-long(双人同时保管太久责任不清),未注入不判定。
// - 保管链铁律:seq 须正整数,同包 seq 须 1..n 连续,缺号判
//   seq-gap、重号判 seq-duplicate;首交交出方须与包初始保管
//   人全等,否则 chain-origin-mismatch;后续每交交出方须与
//   上一交接手方全等,否则 chain-discontinuity——链断了包
//   在谁手里说不清,恒挡。现行保管人只认最后一份已认领交接
//   的接手方,无已认领交接恒为初始保管人,不猜。
// - 限时铁律:expiresAt 缺失判 handover-no-expiry,无期限交
//   接恒挡;过期/撤销逐件点名,撤销后声称有效抛。
// - 绑定铁律:handoverRef 缺失判 no-handover;摘要须与包全
//   等,对不上 digest-mismatch,旧包交接不冒充新包;
//   handedDoorCount 未注入恒挡,覆盖不足报差数;用途白名单
//   四类,只交 user-ai 无 membership-delivery 点名(同一会员
//   开关不另设一套)。
// - 频次账:单包有效交接超 maxHandoversPerPacket 注入才判
//   handover-frequency-exceeded,未注入不判定——频繁换手即
//   责任在漂移,须定唯一保管人。
// - 声明逐数重算,有效率分母零恒 null;观察独立、证据/go
//   齐、摘要 64 位十六进制、门数界、空批不通过、重复抛、
//   超批恒挡;声称已发出/已送达抛。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常,handoverClear 恒空、passed 恒 false、断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本交接模型内在册案 0 个,真数未翻。
// 本片只判读释放包交接,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null
// chainClosed=false。

export interface SendPacketHandoverConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  maxAcceptSeconds: number | null;
  maxOverlapSeconds: number | null;
  maxHandoversPerPacket: number | null;
}

export const DEFAULT_SEND_PACKET_HANDOVER_CONFIG: SendPacketHandoverConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxAcceptSeconds: null,
  maxOverlapSeconds: null,
  maxHandoversPerPacket: null,
};

export const SEND_PACKET_HANDOVER_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:26:50+08:00',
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
const CUSTODIANS: ReadonlySet<string> = new Set(['commander', 'membership', 'bus']);
const KNOWN_PURPOSES: ReadonlySet<string> = new Set([
  'membership-delivery', 'user-ai', 'audit', 'internal-evaluation',
]);

export interface SendPacketHandoverGate {
  gateId: string;
  category: string;
  mandatory: boolean;
  blocking: boolean;
}

export interface SendPacketHandoverGrant {
  handoverId: string;
  handoverRef: string | null;
  seq: number;
  fromActor: string;
  fromRef: string;
  toActor: string;
  toRef: string;
  reasonRef: string | null;
  checklistRef: string | null;
  acceptRef: string | null;
  acceptByRef: string | null;
  acceptAt: string | null;
  acceptDueAt: string | null;
  claimedAccepted: boolean;
  releaseRef: string | null;
  releasedAt: string | null;
  claimedReleased: boolean;
  handedDigest: string;
  handedDoorCount: number | null;
  purposes: string[];
  handedAt: string;
  expiresAt: string | null;
  revokedRef: string | null;
  claimedValid: boolean;
}

export interface SendPacketHandoverPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  initialCustodianRef: string;
  gates: SendPacketHandoverGate[];
  handovers: SendPacketHandoverGrant[];
}

export interface SendPacketHandoverCase {
  handoverCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketHandoverPacket[];
  claimedValidCount: number | null;
  claimedAllValid: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketHandoverFinding {
  code: string;
  packetRef: string | null;
  handoverId: string | null;
  detail: string;
}

export interface SendPacketHandoverResult {
  handoverCaseId: string;
  packetCount: number;
  gateCount: number;
  mandatoryBlockingCount: number;
  handoverCount: number;
  validCount: number;
  invalidCount: number;
  validRatio: number | null;
  custodyGap: string[];
  currentCustodians: { packetRef: string; custodianRef: string }[];
  validHandovers: { packetRef: string; handoverId: string; seq: number }[];
  invalidHandovers: { packetRef: string; handoverId: string; seq: number }[];
  findings: SendPacketHandoverFinding[];
  clear: boolean;
}

export interface SendPacketHandoverSummary {
  results: SendPacketHandoverResult[];
  handoverClear: string[];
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

export function evaluateSendPacketHandover(
  c: SendPacketHandoverCase,
  now: string,
  config: SendPacketHandoverConfig = DEFAULT_SEND_PACKET_HANDOVER_CONFIG,
): SendPacketHandoverResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('handover judgement is not sent/delivered');
  }
  const findings: SendPacketHandoverFinding[] = [];
  const add = (code: string, packetRef: string | null, handoverId: string | null, detail: string) =>
    findings.push({ code, packetRef, handoverId, detail });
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
  let handoverCount = 0;
  const custodyGap: string[] = [];
  const currentCustodians: SendPacketHandoverResult['currentCustodians'] = [];
  const validHandovers: SendPacketHandoverResult['validHandovers'] = [];
  const invalidHandovers: SendPacketHandoverResult['invalidHandovers'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    if (!p.initialCustodianRef) add('no-initial-custodian', p.packetRef, null, '初始保管人缺失,保管链无源头');
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');

    const seenGate = new Set<string>();
    for (const g of p.gates) {
      gateCount++;
      if (seenGate.has(g.gateId)) throw new Error(`duplicate gateId ${g.gateId}`);
      seenGate.add(g.gateId);
      if (g.mandatory && g.blocking) {
        mandatoryBlockingCount++;
        add('mandatory-blocking', p.packetRef, null,
          `必备闸 ${g.gateId}(${g.category})阻断恒挡,换保管人不冒充闸已通过`);
      }
      if (!KNOWN_CATEGORIES.has(g.category)) {
        add('unknown-gate-category', p.packetRef, null, `闸 ${g.gateId} 类别 ${g.category} 不在白名单`);
      }
    }

    const seenHandover = new Set<string>();
    const validHere: SendPacketHandoverGrant[] = [];
    for (const o of p.handovers) {
      handoverCount++;
      if (seenHandover.has(o.handoverId)) throw new Error(`duplicate handoverId ${o.handoverId}`);
      seenHandover.add(o.handoverId);
      let valid = true;
      if (!o.handoverRef) {
        add('no-handover', p.packetRef, o.handoverId, '交接引用缺失,无交接不冒充已交接');
        valid = false;
      }
      if (!Number.isInteger(o.seq) || o.seq < 1) {
        add('bad-seq', p.packetRef, o.handoverId, `交接序号 ${o.seq} 须正整数`);
        valid = false;
      }
      if (!KNOWN_ACTORS.has(o.fromActor)) {
        add('unknown-giver', p.packetRef, o.handoverId, `交出方 ${o.fromActor} 不在白名单`);
        valid = false;
      } else if (!CUSTODIANS.has(o.fromActor)) {
        add('giver-not-custodian', p.packetRef, o.handoverId,
          `交出方 ${o.fromActor} 非保管人,保管责任不下放 AI 不甩给用户`);
        valid = false;
      }
      if (!KNOWN_ACTORS.has(o.toActor)) {
        add('unknown-receiver', p.packetRef, o.handoverId, `接手方 ${o.toActor} 不在白名单`);
        valid = false;
      } else if (!CUSTODIANS.has(o.toActor)) {
        add('receiver-not-custodian', p.packetRef, o.handoverId,
          `接手方 ${o.toActor} 非保管人,交到无保管责任者手里不冒充已交接`);
        valid = false;
      }
      if (o.fromRef === o.toRef) {
        add('handover-to-self', p.packetRef, o.handoverId, '接手方是交出方本人,自己交自己不采信');
        valid = false;
      }
      if (o.fromRef === c.preparedBy && o.toRef === c.preparedBy) {
        add('self-handover', p.packetRef, o.handoverId, '备包人自交自接不采信');
        valid = false;
      }
      if (!o.reasonRef) {
        add('handover-no-reason', p.packetRef, o.handoverId, '交接理由引用缺失,无理由换手不采信');
        valid = false;
      }
      if (!o.checklistRef) {
        add('handover-no-checklist', p.packetRef, o.handoverId,
          '交接清单引用缺失,交了什么还欠什么须逐件在册不许口头交接');
        valid = false;
      }
      const handedMs = parseTime(o.handedAt);
      if (handedMs === null) { add('bad-handed-at', p.packetRef, o.handoverId, '交接时刻坏'); valid = false; }
      else if (handedMs > nowMs) { add('handed-in-future', p.packetRef, o.handoverId, '交接时刻在未来'); valid = false; }
      const acceptDueMs = parseTime(o.acceptDueAt);
      if (o.acceptDueAt === null) {
        add('no-accept-due', p.packetRef, o.handoverId, '认领到期时刻缺失,交出去须限时认领');
        valid = false;
      } else if (acceptDueMs === null) {
        add('bad-accept-due', p.packetRef, o.handoverId, '认领到期时刻坏'); valid = false;
      } else if (acceptDueMs <= nowMs && !o.acceptRef) {
        add('acceptance-overdue', p.packetRef, o.handoverId, '认领到期未认领,交出去没人接等于包掉在地上');
        custodyGap.push(o.handoverId);
        valid = false;
      }
      if (config.maxAcceptSeconds !== null && handedMs !== null && acceptDueMs !== null
        && acceptDueMs > handedMs
        && (acceptDueMs - handedMs) / 1000 > config.maxAcceptSeconds) {
        add('accept-window-too-long', p.packetRef, o.handoverId,
          `认领窗 ${(acceptDueMs - handedMs) / 1000} 秒超上限 ${config.maxAcceptSeconds} 秒须收窄`);
        valid = false;
      }
      const acceptMs = parseTime(o.acceptAt);
      if (o.claimedAccepted && !o.acceptRef) {
        add('acceptance-unproven', p.packetRef, o.handoverId, '声称已认领无认领引用');
        valid = false;
      }
      if (o.acceptRef) {
        if (o.acceptAt === null || acceptMs === null) {
          add('acceptance-no-time', p.packetRef, o.handoverId, '已认领但认领时刻缺失或坏'); valid = false;
        } else if (acceptMs > nowMs) {
          add('acceptance-in-future', p.packetRef, o.handoverId, '认领时刻在未来'); valid = false;
        } else if (handedMs !== null && acceptMs < handedMs) {
          add('acceptance-before-handover', p.packetRef, o.handoverId, '认领早于交接时刻'); valid = false;
        }
        if (o.acceptByRef !== o.toRef) {
          add('acceptance-not-by-receiver', p.packetRef, o.handoverId, '认领人不是接手方本人,他人代认领不采信');
          valid = false;
        }
      } else if (o.acceptAt !== null || o.acceptByRef !== null) {
        add('acceptance-incomplete', p.packetRef, o.handoverId, '认领时刻/认领人在册但认领引用缺失');
        valid = false;
      }
      const releasedMs = parseTime(o.releasedAt);
      if (o.claimedReleased && !o.releaseRef) {
        add('release-unproven', p.packetRef, o.handoverId, '声称已放手无放手引用');
        valid = false;
      }
      if (o.releaseRef) {
        if (!o.acceptRef) {
          add('released-before-acceptance', p.packetRef, o.handoverId,
            '未认领先放手,接手人还没接住交出人先撒手保管空档恒挡');
          custodyGap.push(o.handoverId);
          valid = false;
        }
        if (o.releasedAt === null || releasedMs === null) {
          add('release-no-time', p.packetRef, o.handoverId, '已放手但放手时刻缺失或坏'); valid = false;
        } else if (releasedMs > nowMs) {
          add('release-in-future', p.packetRef, o.handoverId, '放手时刻在未来'); valid = false;
        } else if (acceptMs !== null && releasedMs < acceptMs) {
          add('release-before-accept-time', p.packetRef, o.handoverId, '放手早于认领时刻,保管空档恒挡');
          custodyGap.push(o.handoverId);
          valid = false;
        }
      } else if (o.releasedAt !== null) {
        add('release-incomplete', p.packetRef, o.handoverId, '放手时刻在册但放手引用缺失');
        valid = false;
      }
      if (config.maxOverlapSeconds !== null && o.acceptRef && !o.releaseRef
        && acceptMs !== null && acceptMs <= nowMs
        && (nowMs - acceptMs) / 1000 > config.maxOverlapSeconds) {
        add('custody-overlap-too-long', p.packetRef, o.handoverId,
          `已认领未放手重叠 ${(nowMs - acceptMs) / 1000} 秒超上限 ${config.maxOverlapSeconds} 秒,双人同时保管太久责任不清`);
        valid = false;
      }
      if (!DIGEST_RE.test(o.handedDigest)) {
        add('bad-handed-digest', p.packetRef, o.handoverId, '交接摘要须 64 位十六进制'); valid = false;
      } else if (o.handedDigest !== p.packetDigest) {
        add('digest-mismatch', p.packetRef, o.handoverId, '交接摘要与包摘要不全等,旧包交接不冒充新包');
        valid = false;
      }
      if (o.handedDoorCount === null) {
        add('handover-scope-uninjected', p.packetRef, o.handoverId, '交接范围门数未注入恒挡');
        valid = false;
      } else if (!Number.isInteger(o.handedDoorCount) || o.handedDoorCount < 0) {
        add('bad-handed-door-count', p.packetRef, o.handoverId, `交接门数 ${o.handedDoorCount} 须非负整数`);
        valid = false;
      } else if (o.handedDoorCount < p.doorCount) {
        add('handover-scope-exceeded', p.packetRef, o.handoverId,
          `交接 ${o.handedDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - o.handedDoorCount} 门未交接`);
        valid = false;
      }
      if (o.purposes.length === 0) {
        add('no-purpose', p.packetRef, o.handoverId, '交接用途空,不冒充可用'); valid = false;
      }
      for (const purpose of o.purposes) {
        if (!KNOWN_PURPOSES.has(purpose)) {
          add('unknown-purpose', p.packetRef, o.handoverId, `用途 ${purpose} 不在白名单`); valid = false;
        }
      }
      if (o.purposes.includes('user-ai') && !o.purposes.includes('membership-delivery')) {
        add('user-ai-without-membership', p.packetRef, o.handoverId,
          '只交 user-ai 无 membership-delivery,同一会员开关不另设一套');
        valid = false;
      }
      const expiresMs = parseTime(o.expiresAt);
      if (o.expiresAt === null) {
        add('handover-no-expiry', p.packetRef, o.handoverId, '无期限交接恒挡,交接必须限时'); valid = false;
      } else if (expiresMs === null) {
        add('bad-expires-at', p.packetRef, o.handoverId, '过期时刻坏'); valid = false;
      } else if (expiresMs <= nowMs) {
        add('handover-expired', p.packetRef, o.handoverId, '交接已过期,不冒充现行交接'); valid = false;
      }
      if (o.revokedRef !== null) {
        if (o.claimedValid) throw new Error('claimed valid but handover revoked');
        add('handover-revoked', p.packetRef, o.handoverId, '交接已撤销恒挡'); valid = false;
      }
      if (o.claimedValid !== valid) {
        add('claimed-valid-mismatch', p.packetRef, o.handoverId, `声明有效=${o.claimedValid} 重算=${valid}`);
      }
      if (valid) {
        validHere.push(o);
        validHandovers.push({ packetRef: p.packetRef, handoverId: o.handoverId, seq: o.seq });
      } else {
        invalidHandovers.push({ packetRef: p.packetRef, handoverId: o.handoverId, seq: o.seq });
      }
    }

    if (config.maxHandoversPerPacket !== null && validHere.length > config.maxHandoversPerPacket) {
      add('handover-frequency-exceeded', p.packetRef, null,
        `单包有效交接 ${validHere.length} 份超上限 ${config.maxHandoversPerPacket},频繁换手即责任在漂移须定唯一保管人`);
    }
    const sorted = [...p.handovers].sort((a, b) => a.seq - b.seq);
    const seqs = sorted.map((o) => o.seq);
    for (let i = 0; i < seqs.length; i++) {
      if (i > 0 && seqs[i] === seqs[i - 1]) {
        add('seq-duplicate', p.packetRef, null, `交接序号 ${seqs[i]} 重号,保管链顺序说不清`);
      } else if (seqs[i] !== i + 1) {
        add('seq-gap', p.packetRef, null, `交接序号应为 ${i + 1} 实为 ${seqs[i]},保管链缺号恒挡`);
      }
    }
    for (let i = 0; i < sorted.length; i++) {
      if (i === 0) {
        if (p.initialCustodianRef && sorted[i].fromRef !== p.initialCustodianRef) {
          add('chain-origin-mismatch', p.packetRef, sorted[i].handoverId,
            `首交交出方 ${sorted[i].fromRef} 与初始保管人 ${p.initialCustodianRef} 不全等,保管链无源头`);
        }
      } else if (sorted[i].fromRef !== sorted[i - 1].toRef) {
        add('chain-discontinuity', p.packetRef, sorted[i].handoverId,
          `第 ${sorted[i].seq} 交交出方 ${sorted[i].fromRef} 与上一交接手方 ${sorted[i - 1].toRef} 不全等,保管链断了包在谁手里说不清`);
      }
    }
    const acceptedSorted = sorted.filter((o) => o.acceptRef && o.acceptByRef === o.toRef);
    currentCustodians.push({
      packetRef: p.packetRef,
      custodianRef: acceptedSorted.length > 0
        ? acceptedSorted[acceptedSorted.length - 1].toRef
        : p.initialCustodianRef,
    });
  }

  if (c.claimedAllValid && invalidHandovers.length > 0) {
    throw new Error('claimed all valid but invalid handovers exist');
  }
  if (c.claimedValidCount !== null && c.claimedValidCount !== validHandovers.length) {
    add('claimed-valid-count-mismatch', null, null,
      `声明有效数 ${c.claimedValidCount} 实算 ${validHandovers.length}`);
  }

  return {
    handoverCaseId: c.handoverCaseId,
    packetCount: n,
    gateCount,
    mandatoryBlockingCount,
    handoverCount,
    validCount: validHandovers.length,
    invalidCount: invalidHandovers.length,
    validRatio: handoverCount === 0 ? null : validHandovers.length / handoverCount,
    custodyGap,
    currentCustodians,
    validHandovers,
    invalidHandovers,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketHandover(
  cases: SendPacketHandoverCase[],
  now: string,
  config: SendPacketHandoverConfig = DEFAULT_SEND_PACKET_HANDOVER_CONFIG,
): SendPacketHandoverSummary {
  const results = cases.map((c) => evaluateSendPacketHandover(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, handoverClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.handoverCaseId);
  return {
    results,
    handoverClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketHandoverClear(
  summary: SendPacketHandoverSummary,
): void {
  if (!summary.passed) throw new Error('send packet handover not clear');
}
