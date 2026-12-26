// 意义引擎释放包保管口径 · 真接线新功能片 (liudi-new-s3w167-1225, 2026-12-25)
//
// 建在释放包豁免/例外/越权/升级片之旁:豁免管可选要求
// 被免掉,例外管偏离标准流程,越权管谁越过阻断闸,升级
// 管阻断升给谁裁定,本片管保管本身——包备好到发出之间
// 每一刻在谁手里,交接有没有回执,封条摘要有没有断,
// 有没有无人保管的空档或两人同持的重叠:
// - 保管链连续铁律:首段 from 须是备包人,后段 from 须
//   全等于前段 to,断链判 custody-chain-break——中间换过
//   手没登记,不冒充全程有人保管;无交接记录判
//   no-custody-record,现持有人未知不冒充备包人仍持有。
// - 交接回执铁律:custodyRef 缺失判 no-custody-receipt,
//   receivedAt 缺失判 handover-unacknowledged——交出去
//   对方没认领,不冒充已交接;receivedAt 早于 handedAt
//   判 received-before-handed;下一段 handedAt 早于上一
//   段 receivedAt 判 dual-custody,同一包两人同持不冒充
//   单一保管;fromRef 全等于 toRef 判 self-transfer,
//   自己交给自己不算交接。
// - 封条摘要铁律:每段交接摘要须与包摘要全等,对不上判
//   custody-digest-mismatch,保管中包被换过不采信;
//   sealRef 缺失判 no-seal,sealIntact=false 判
//   broken-seal 恒挡,封条破了不冒充包未被动过;声称
//   封条完好而实报破损直接抛。
// - 保管人铁律:只许 membership/bus/commander 保管;
//   user/user-ai 在送达前保管判
//   user-custody-before-delivery——还没送达包就到用户
//   侧,不冒充正常保管;未知保管人类型点名。用途白名单
//   四类,只为 user-ai 保管无 membership-delivery 判
//   user-ai-without-membership(同一会员开关)。
// - 范围铁律:custodyDoorCount 未注入恒挡,不拿无限范围
//   冒充全包在管;覆盖不足判 custody-scope-exceeded 并
//   报差数。
// - 空档与时长:相邻段空档逐段重算登记,maxGapSeconds
//   注入才判 custody-gap,未注入只登记不判定;单段持有
//   时长与全程保管年龄逐段重算,maxHoldSeconds/
//   maxCustodyAgeSeconds 注入才判 hold-too-long/
//   custody-stale,未注入不垫门槛。
// - 现持有人重算:末段 to 即现持有人,声明
//   claimedCurrentCustodianRef 对版;保管已释放
//   (releasedRef 非空)后仍声称现持直接抛;过期/撤销
//   逐段点名,撤销后声称有效抛。
// - 覆盖声明:包数/交接数/有效数逐数重算,声明有效数
//   对版;有效率分母零恒 null;观察独立、证据/go 齐、
//   摘要 64 位十六进制、门数界、空批不通过、
//   packetRef/transferId 重复抛、超批恒挡;声称已发出/
//   已送达抛——保管链完整不冒充已发出更不冒充送达。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,custodyClear 恒空、passed 恒 false、断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本保管模型内在册案 0 个,真数未翻。
// 本片只判读释放包保管,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketCustodyConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  maxGapSeconds: number | null;
  maxHoldSeconds: number | null;
  maxCustodyAgeSeconds: number | null;
}

export const DEFAULT_SEND_PACKET_CUSTODY_CONFIG: SendPacketCustodyConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxGapSeconds: null,
  maxHoldSeconds: null,
  maxCustodyAgeSeconds: null,
};

export const SEND_PACKET_CUSTODY_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:28:17+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

const KNOWN_CUSTODIANS: ReadonlySet<string> = new Set([
  'membership', 'bus', 'commander', 'user', 'user-ai',
]);
const ALLOWED_CUSTODIANS: ReadonlySet<string> = new Set([
  'membership', 'bus', 'commander',
]);
const KNOWN_PURPOSES: ReadonlySet<string> = new Set([
  'membership-delivery', 'user-ai', 'audit', 'internal-evaluation',
]);

export interface SendPacketCustodyTransfer {
  transferId: string;
  custodyRef: string | null;
  fromCustodian: string;
  fromRef: string;
  toCustodian: string;
  toRef: string;
  handedAt: string;
  receivedAt: string | null;
  handoverDigest: string;
  sealRef: string | null;
  sealIntact: boolean;
  claimedSealIntact: boolean;
  custodyDoorCount: number | null;
  purposes: string[];
  expiresAt: string | null;
  revokedRef: string | null;
  releasedRef: string | null;
  claimedValid: boolean;
}

export interface SendPacketCustodyPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  transfers: SendPacketCustodyTransfer[];
  claimedCurrentCustodianRef: string | null;
}

export interface SendPacketCustodyCase {
  custodyCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketCustodyPacket[];
  claimedValidCount: number | null;
  claimedAllValid: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketCustodyFinding {
  code: string;
  packetRef: string | null;
  transferId: string | null;
  detail: string;
}

export interface SendPacketCustodyResult {
  custodyCaseId: string;
  packetCount: number;
  transferCount: number;
  validCount: number;
  invalidCount: number;
  validRatio: number | null;
  gaps: { packetRef: string; afterTransferId: string; gapSeconds: number }[];
  currentCustodians: { packetRef: string; custodianRef: string | null }[];
  validTransfers: { packetRef: string; transferId: string }[];
  invalidTransfers: { packetRef: string; transferId: string }[];
  findings: SendPacketCustodyFinding[];
  clear: boolean;
}

export interface SendPacketCustodySummary {
  results: SendPacketCustodyResult[];
  custodyClear: string[];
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

export function evaluateSendPacketCustody(
  c: SendPacketCustodyCase,
  now: string,
  config: SendPacketCustodyConfig = DEFAULT_SEND_PACKET_CUSTODY_CONFIG,
): SendPacketCustodyResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('custody judgement is not sent/delivered');
  }
  const findings: SendPacketCustodyFinding[] = [];
  const add = (code: string, packetRef: string | null, transferId: string | null, detail: string) =>
    findings.push({ code, packetRef, transferId, detail });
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

  let transferCount = 0;
  const validTransfers: SendPacketCustodyResult['validTransfers'] = [];
  const invalidTransfers: SendPacketCustodyResult['invalidTransfers'] = [];
  const gaps: SendPacketCustodyResult['gaps'] = [];
  const currentCustodians: SendPacketCustodyResult['currentCustodians'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');

    if (p.transfers.length === 0) {
      add('no-custody-record', p.packetRef, null,
        '无交接记录,现持有人未知,不冒充备包人仍持有');
      currentCustodians.push({ packetRef: p.packetRef, custodianRef: null });
      if (p.claimedCurrentCustodianRef !== null) {
        add('claimed-custodian-mismatch', p.packetRef, null,
          `声明现持有人 ${p.claimedCurrentCustodianRef} 而保管链为空`);
      }
      continue;
    }

    const seenTransfer = new Set<string>();
    let prev: SendPacketCustodyTransfer | null = null;
    let prevReceivedMs: number | null = null;
    let firstHandedMs: number | null = null;

    for (const t of p.transfers) {
      transferCount++;
      if (seenTransfer.has(t.transferId)) throw new Error(`duplicate transferId ${t.transferId}`);
      seenTransfer.add(t.transferId);
      let valid = true;
      const fail = (code: string, detail: string) => { add(code, p.packetRef, t.transferId, detail); valid = false; };

      if (!t.custodyRef) fail('no-custody-receipt', '保管回执引用缺失,无回执不冒充已交接');
      if (prev === null) {
        if (t.fromRef !== c.preparedBy) {
          fail('custody-chain-break', `首段 from ${t.fromRef} 不是备包人 ${c.preparedBy},保管链起点对不上`);
        }
      } else if (t.fromRef !== prev.toRef) {
        fail('custody-chain-break', `本段 from ${t.fromRef} 不是前段 to ${prev.toRef},中间换手没登记`);
      }
      if (t.fromRef === t.toRef) fail('self-transfer', '自己交给自己不算交接');

      for (const [role, kind] of [['from', t.fromCustodian], ['to', t.toCustodian]] as const) {
        if (!KNOWN_CUSTODIANS.has(kind)) {
          fail('unknown-custodian', `${role} 保管人类型 ${kind} 不在白名单`);
        } else if (!ALLOWED_CUSTODIANS.has(kind)) {
          fail('user-custody-before-delivery',
            `${role} 保管人 ${kind} 在送达前保管,包到用户侧不冒充正常保管`);
        }
      }

      const handedMs = parseTime(t.handedAt);
      if (handedMs === null) fail('bad-handed-at', '交出时刻坏');
      else if (handedMs > nowMs) fail('handed-in-future', '交出时刻在未来');
      if (firstHandedMs === null && handedMs !== null) firstHandedMs = handedMs;

      const receivedMs = parseTime(t.receivedAt);
      if (t.receivedAt === null) {
        fail('handover-unacknowledged', '对方未认领,交出去没人接不冒充已交接');
      } else if (receivedMs === null) {
        fail('bad-received-at', '认领时刻坏');
      } else {
        if (receivedMs > nowMs) fail('received-in-future', '认领时刻在未来');
        if (handedMs !== null && receivedMs < handedMs) {
          fail('received-before-handed', '认领早于交出,时刻对不上');
        }
      }
      if (prev !== null && handedMs !== null && prevReceivedMs !== null) {
        if (handedMs < prevReceivedMs) {
          fail('dual-custody', '下一段交出早于上一段认领,同一包两人同持不冒充单一保管');
        } else {
          const gapSeconds = (handedMs - prevReceivedMs) / 1000;
          gaps.push({ packetRef: p.packetRef, afterTransferId: prev.transferId, gapSeconds });
          if (config.maxGapSeconds !== null && gapSeconds > config.maxGapSeconds) {
            fail('custody-gap', `保管空档 ${gapSeconds} 秒超上限 ${config.maxGapSeconds} 秒,空档期无人保管`);
          }
        }
      }
      if (config.maxHoldSeconds !== null && handedMs !== null && receivedMs !== null
        && receivedMs >= handedMs) {
        const holdSeconds = (receivedMs - handedMs) / 1000;
        if (holdSeconds > config.maxHoldSeconds) {
          fail('hold-too-long', `交接在途 ${holdSeconds} 秒超上限 ${config.maxHoldSeconds} 秒`);
        }
      }

      if (!DIGEST_RE.test(t.handoverDigest)) {
        fail('bad-handover-digest', '交接摘要须 64 位十六进制');
      } else if (t.handoverDigest !== p.packetDigest) {
        fail('custody-digest-mismatch', '交接摘要与包摘要不全等,保管中包被换过不采信');
      }
      if (!t.sealRef) fail('no-seal', '封条引用缺失,无封条不冒充包未被动过');
      if (!t.sealIntact) {
        if (t.claimedSealIntact) throw new Error('claimed seal intact but seal broken');
        fail('broken-seal', '封条已破恒挡,破封不冒充包未被动过');
      }

      if (t.custodyDoorCount === null) {
        fail('custody-scope-uninjected', '保管范围门数未注入恒挡,不拿无限范围冒充全包在管');
      } else if (!Number.isInteger(t.custodyDoorCount) || t.custodyDoorCount < 0) {
        fail('bad-custody-door-count', `保管门数 ${t.custodyDoorCount} 须非负整数`);
      } else if (t.custodyDoorCount < p.doorCount) {
        fail('custody-scope-exceeded',
          `保管覆盖 ${t.custodyDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - t.custodyDoorCount} 门不在管`);
      }
      if (t.purposes.length === 0) fail('no-purpose', '保管用途空,不冒充可用');
      for (const purpose of t.purposes) {
        if (!KNOWN_PURPOSES.has(purpose)) fail('unknown-purpose', `用途 ${purpose} 不在白名单`);
      }
      if (t.purposes.includes('user-ai') && !t.purposes.includes('membership-delivery')) {
        fail('user-ai-without-membership', '只为 user-ai 保管无 membership-delivery,同一会员开关不另设一套');
      }

      const expiresMs = parseTime(t.expiresAt);
      if (t.expiresAt !== null && expiresMs === null) fail('bad-expires-at', '过期时刻坏');
      else if (expiresMs !== null && expiresMs <= nowMs) {
        fail('custody-expired', '保管授权已过期,过期保管不冒充现行保管');
      }
      if (t.revokedRef !== null) {
        if (t.claimedValid) throw new Error('claimed valid but custody revoked');
        fail('custody-revoked', '保管已撤销恒挡,撤销后不冒充现行保管');
      }

      if (t.claimedValid !== valid) {
        add('claimed-valid-mismatch', p.packetRef, t.transferId,
          `声明有效=${t.claimedValid} 重算=${valid}`);
      }
      if (valid) validTransfers.push({ packetRef: p.packetRef, transferId: t.transferId });
      else invalidTransfers.push({ packetRef: p.packetRef, transferId: t.transferId });

      prev = t;
      prevReceivedMs = receivedMs;
    }

    const last = p.transfers[p.transfers.length - 1];
    if (config.maxCustodyAgeSeconds !== null && firstHandedMs !== null) {
      const ageSeconds = (nowMs - firstHandedMs) / 1000;
      if (ageSeconds > config.maxCustodyAgeSeconds) {
        add('custody-stale', p.packetRef, last.transferId,
          `全程保管年龄 ${ageSeconds} 秒超上限 ${config.maxCustodyAgeSeconds} 秒须重新核验`);
      }
    }
    const currentRef = last.releasedRef !== null ? null : last.toRef;
    if (last.releasedRef !== null && p.claimedCurrentCustodianRef !== null) {
      throw new Error('claimed current custodian but custody released');
    }
    currentCustodians.push({ packetRef: p.packetRef, custodianRef: currentRef });
    if (p.claimedCurrentCustodianRef !== currentRef) {
      add('claimed-custodian-mismatch', p.packetRef, last.transferId,
        `声明现持有人 ${p.claimedCurrentCustodianRef} 重算 ${currentRef}`);
    }
  }

  if (c.claimedAllValid && invalidTransfers.length > 0) {
    throw new Error('claimed all valid but invalid transfers exist');
  }
  if (c.claimedValidCount !== null && c.claimedValidCount !== validTransfers.length) {
    add('claimed-valid-count-mismatch', null, null,
      `声明有效数 ${c.claimedValidCount} 实算 ${validTransfers.length}`);
  }

  return {
    custodyCaseId: c.custodyCaseId,
    packetCount: n,
    transferCount,
    validCount: validTransfers.length,
    invalidCount: invalidTransfers.length,
    validRatio: transferCount === 0 ? null : validTransfers.length / transferCount,
    gaps,
    currentCustodians,
    validTransfers,
    invalidTransfers,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketCustody(
  cases: SendPacketCustodyCase[],
  now: string,
  config: SendPacketCustodyConfig = DEFAULT_SEND_PACKET_CUSTODY_CONFIG,
): SendPacketCustodySummary {
  const results = cases.map((c) => evaluateSendPacketCustody(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, custodyClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.custodyCaseId);
  return {
    results,
    custodyClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketCustodyClear(
  summary: SendPacketCustodySummary,
): void {
  if (!summary.passed) throw new Error('send packet custody not clear');
}
