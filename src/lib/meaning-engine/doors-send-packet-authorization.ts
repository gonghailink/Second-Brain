// 意义引擎释放包授权口径 · 真接线新功能片 (liudi-new-s3w159-1225, 2026-12-25)
//
// 建在释放包权限/许可/权益片之旁:权限管谁能做哪个动作
// (常设授予),许可管授权范围与用途,权益管谁有权接收使用,
// 本片管授权本身——这一次释放是谁批的、批的是不是这一包、
// 批的范围多大、批文还活着没、有没有被重放:
// - 批文绑定铁律:每份授权须带 authorizationRef 与包摘要
//   authorizedDigest,且与包 packetDigest 全等;摘要对不上
//   判 digest-mismatch 恒挡,拿旧包批文批新包不采信。
//   无批文引用判 unauthorised-release,无批不冒充已批。
// - 批准方铁律:authorizer 须 membership 或 commander
//   (会员系统接总线接口管开关/权限,总线只验票不自批);
//   bus 作批准方判 bus-cannot-authorize,user/user-ai 作
//   批准方判 authorizer-not-privileged。批准人是备包人判
//   self-authorization,自己备自己批不采信。user-ai 永不
//   作批准方(用户权限就是用户AI权限,批准权不下放 AI)。
// - 法定人数:每包须有 quorumRequired 份不同批准人的现行
//   有效授权,quorumRequired 未注入(null)判
//   quorum-uninjected 恒挡不垫默认一;同一批准人多份只算
//   一票并点名 duplicate-authorizer-vote;有效票不足判
//   quorum-not-met 并报差数。
// - 范围逐件重算:authorizedDoorCount 未注入恒挡,不拿
//   无限范围冒充已批;覆盖不足判
//   authorization-scope-exceeded 并报差数。用途白名单四类
//   membership-delivery/user-ai/audit/internal-evaluation,
//   未知用途点名;只批 user-ai 无 membership-delivery 判
//   user-ai-without-membership(同一会员开关)。
// - 一次性与防重放:每份授权须带 nonce,空判 missing-nonce;
//   同批 nonce 重复抛(重放恒挡);consumedAt 在册判
//   authorization-consumed,已用批文不冒充未用;singleUse
//   为假判 reusable-authorization 点名,释放授权默认一次。
// - 时效撤销:issuedAt 在未来判 issued-in-future,生效在
//   未来判 authorization-not-yet-effective,过期判
//   authorization-expired,revokedRef 在册判
//   authorization-revoked 恒挡;有效窗超 maxWindowSeconds
//   注入才判 window-too-long,未注入只登记不判定;现行
//   有效逐件重算,声明 claimedValid 与重算不符点名,撤销
//   后仍声称有效直接抛。
// - 条件逐件重算:conditions 每件须 observed 且带证据与
//   检查时刻(不未来不早于签发),未观测不算满足;必备
//   条件未满足判 condition-unmet 恒挡,可选条件未满足
//   露出不挡;零条件判 no-conditions 点名不冒充无条件批。
// - 覆盖声明:包数/授权数/现行有效数逐数重算,声明有效
//   数对版;有效率分母零恒 null;观察独立、证据/go 齐、
//   摘要 64 位十六进制、门数界、空批不通过、packetRef/
//   authorizationId/nonce 重复抛、超批恒挡;声称已发出/
//   已送达抛——有授权不冒充已发出更不冒充送达。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,authorizationClear 恒空、passed 恒 false、
//   断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本授权模型内在册案 0 个,真数未翻。
// 本片只判读释放包授权,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketAuthorizationConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  maxWindowSeconds: number | null;
}

export const DEFAULT_SEND_PACKET_AUTHORIZATION_CONFIG: SendPacketAuthorizationConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxWindowSeconds: null,
};

export const SEND_PACKET_AUTHORIZATION_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:16:14+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

const KNOWN_AUTHORIZERS: ReadonlySet<string> = new Set([
  'bus', 'membership', 'user', 'user-ai', 'commander',
]);
const PRIVILEGED_AUTHORIZERS: ReadonlySet<string> = new Set(['membership', 'commander']);
const KNOWN_PURPOSES: ReadonlySet<string> = new Set([
  'membership-delivery', 'user-ai', 'audit', 'internal-evaluation',
]);

export interface SendPacketAuthorizationCondition {
  conditionId: string;
  mandatory: boolean;
  observed: boolean;
  evidenceRef: string | null;
  checkedAt: string | null;
}

export interface SendPacketAuthorizationGrant {
  authorizationId: string;
  authorizationRef: string | null;
  authorizer: string;
  authorizerRef: string;
  authorizedDigest: string;
  authorizedDoorCount: number | null;
  purposes: string[];
  nonce: string;
  singleUse: boolean;
  consumedAt: string | null;
  issuedAt: string;
  effectiveAt: string;
  expiresAt: string | null;
  revokedRef: string | null;
  conditions: SendPacketAuthorizationCondition[];
  claimedValid: boolean;
}

export interface SendPacketAuthorizationPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  quorumRequired: number | null;
  authorizations: SendPacketAuthorizationGrant[];
}

export interface SendPacketAuthorizationCase {
  authorizationCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketAuthorizationPacket[];
  claimedValidCount: number | null;
  claimedAllValid: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketAuthorizationFinding {
  code: string;
  packetRef: string | null;
  authorizationId: string | null;
  detail: string;
}

export interface SendPacketAuthorizationResult {
  authorizationCaseId: string;
  packetCount: number;
  authorizationCount: number;
  validCount: number;
  invalidCount: number;
  validRatio: number | null;
  validAuthorizations: { packetRef: string; authorizationId: string; authorizer: string }[];
  invalidAuthorizations: { packetRef: string; authorizationId: string; authorizer: string }[];
  findings: SendPacketAuthorizationFinding[];
  clear: boolean;
}

export interface SendPacketAuthorizationSummary {
  results: SendPacketAuthorizationResult[];
  authorizationClear: string[];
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

export function evaluateSendPacketAuthorization(
  c: SendPacketAuthorizationCase,
  now: string,
  config: SendPacketAuthorizationConfig = DEFAULT_SEND_PACKET_AUTHORIZATION_CONFIG,
): SendPacketAuthorizationResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('authorization judgement is not sent/delivered');
  }
  const findings: SendPacketAuthorizationFinding[] = [];
  const add = (code: string, packetRef: string | null, authorizationId: string | null, detail: string) =>
    findings.push({ code, packetRef, authorizationId, detail });
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('bad now');
  const packets = c.packets;
  const n = packets.length;
  const seenPacket = new Set<string>();
  const seenNonce = new Set<string>();
  for (const p of packets) {
    if (seenPacket.has(p.packetRef)) throw new Error(`duplicate packetRef ${p.packetRef}`);
    seenPacket.add(p.packetRef);
    for (const a of p.authorizations) {
      if (a.nonce) {
        if (seenNonce.has(a.nonce)) throw new Error(`duplicate nonce ${a.nonce} replay denied`);
        seenNonce.add(a.nonce);
      }
    }
  }
  if (n === 0) add('empty-batch', null, null, '空批恒不通过');
  if (n > config.maxBatchPackets) add('batch-too-large', null, null, `单批 ${n} 超上限 ${config.maxBatchPackets} 须分批`);
  if (!c.evidenceRef) add('missing-evidence', null, null, '观察证据缺失');
  if (!c.goDecisionRef) add('missing-go-ref', null, null, '上游 go 引用缺失');
  if (c.observedBy === c.preparedBy) add('self-observed', null, null, '观察人不得是备包人');
  const observedMs = parseTime(c.observedAt);
  if (observedMs === null || observedMs > nowMs) add('bad-observed-at', null, null, '观察时刻坏或在未来');

  let authorizationCount = 0;
  const validAuthorizations: SendPacketAuthorizationResult['validAuthorizations'] = [];
  const invalidAuthorizations: SendPacketAuthorizationResult['invalidAuthorizations'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');
    if (p.authorizations.length === 0) add('no-authorization', p.packetRef, null, '授权表空,无批不冒充已批');

    const seenAuth = new Set<string>();
    const validHere: SendPacketAuthorizationGrant[] = [];
    for (const a of p.authorizations) {
      authorizationCount++;
      if (seenAuth.has(a.authorizationId)) throw new Error(`duplicate authorizationId ${a.authorizationId}`);
      seenAuth.add(a.authorizationId);
      let valid = true;
      if (!a.authorizationRef) {
        add('unauthorised-release', p.packetRef, a.authorizationId, '批文引用缺失,无批不冒充已批');
        valid = false;
      }
      if (!DIGEST_RE.test(a.authorizedDigest)) {
        add('bad-authorized-digest', p.packetRef, a.authorizationId, '批文摘要须 64 位十六进制');
        valid = false;
      } else if (a.authorizedDigest !== p.packetDigest) {
        add('digest-mismatch', p.packetRef, a.authorizationId, '批文摘要与包摘要不全等,拿旧包批文批新包恒挡');
        valid = false;
      }
      if (!KNOWN_AUTHORIZERS.has(a.authorizer)) {
        add('unknown-authorizer', p.packetRef, a.authorizationId, `批准方 ${a.authorizer} 不在白名单`);
        valid = false;
      } else if (a.authorizer === 'bus') {
        add('bus-cannot-authorize', p.packetRef, a.authorizationId, '总线只验票不自批,批准方须会员系统或指挥官');
        valid = false;
      } else if (!PRIVILEGED_AUTHORIZERS.has(a.authorizer)) {
        add('authorizer-not-privileged', p.packetRef, a.authorizationId,
          `批准方须 membership/commander,实为 ${a.authorizer},批准权不下放`);
        valid = false;
      }
      if (a.authorizerRef === c.preparedBy) {
        add('self-authorization', p.packetRef, a.authorizationId, '批准人是备包人,自己备自己批不采信');
        valid = false;
      }
      if (a.authorizedDoorCount === null) {
        add('authorization-scope-uninjected', p.packetRef, a.authorizationId, '批文范围门数未注入恒挡,不拿无限范围冒充已批');
        valid = false;
      } else if (!Number.isInteger(a.authorizedDoorCount) || a.authorizedDoorCount < 0) {
        add('bad-authorized-door-count', p.packetRef, a.authorizationId, `批文门数 ${a.authorizedDoorCount} 须非负整数`);
        valid = false;
      } else if (a.authorizedDoorCount < p.doorCount) {
        add('authorization-scope-exceeded', p.packetRef, a.authorizationId,
          `批文覆盖 ${a.authorizedDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - a.authorizedDoorCount} 门未批`);
        valid = false;
      }
      if (a.purposes.length === 0) {
        add('no-purpose', p.packetRef, a.authorizationId, '批文用途空,不冒充可用');
        valid = false;
      }
      for (const purpose of a.purposes) {
        if (!KNOWN_PURPOSES.has(purpose)) {
          add('unknown-purpose', p.packetRef, a.authorizationId, `用途 ${purpose} 不在白名单`);
          valid = false;
        }
      }
      if (a.purposes.includes('user-ai') && !a.purposes.includes('membership-delivery')) {
        add('user-ai-without-membership', p.packetRef, a.authorizationId,
          '只批 user-ai 无 membership-delivery,同一会员开关不另设一套');
        valid = false;
      }
      if (!a.nonce) {
        add('missing-nonce', p.packetRef, a.authorizationId, '批文 nonce 缺失,防重放无据');
        valid = false;
      }
      if (!a.singleUse) {
        add('reusable-authorization', p.packetRef, a.authorizationId, '释放授权须一次性,可复用批文点名恒挡');
        valid = false;
      }
      if (a.consumedAt !== null) {
        const consumedMs = parseTime(a.consumedAt);
        if (consumedMs === null || consumedMs > nowMs) {
          add('bad-consumed-at', p.packetRef, a.authorizationId, '批文消耗时刻坏或在未来');
        }
        add('authorization-consumed', p.packetRef, a.authorizationId, '批文已消耗,已用批文不冒充未用');
        valid = false;
      }
      const issuedMs = parseTime(a.issuedAt);
      if (issuedMs === null) { add('bad-issued-at', p.packetRef, a.authorizationId, '签发时刻坏'); valid = false; }
      else if (issuedMs > nowMs) { add('issued-in-future', p.packetRef, a.authorizationId, '批文签发时刻在未来'); valid = false; }
      const effectiveMs = parseTime(a.effectiveAt);
      if (effectiveMs === null) { add('bad-effective-at', p.packetRef, a.authorizationId, '生效时刻坏'); valid = false; }
      else if (effectiveMs > nowMs) {
        add('authorization-not-yet-effective', p.packetRef, a.authorizationId, '批文尚未生效');
        valid = false;
      }
      const expiresMs = parseTime(a.expiresAt);
      if (a.expiresAt !== null && expiresMs === null) {
        add('bad-expires-at', p.packetRef, a.authorizationId, '过期时刻坏'); valid = false;
      } else if (expiresMs !== null && expiresMs <= nowMs) {
        add('authorization-expired', p.packetRef, a.authorizationId, '批文已过期,过期批文不冒充现行授权');
        valid = false;
      }
      if (config.maxWindowSeconds !== null && effectiveMs !== null && expiresMs !== null) {
        const windowSeconds = (expiresMs - effectiveMs) / 1000;
        if (windowSeconds > config.maxWindowSeconds) {
          add('window-too-long', p.packetRef, a.authorizationId,
            `批文有效窗 ${windowSeconds} 秒超上限 ${config.maxWindowSeconds} 秒`);
          valid = false;
        }
      }
      if (a.revokedRef !== null) {
        if (a.claimedValid) throw new Error('claimed valid but authorization revoked');
        add('authorization-revoked', p.packetRef, a.authorizationId, '批文已撤销恒挡');
        valid = false;
      }
      if (a.conditions.length === 0) {
        add('no-conditions', p.packetRef, a.authorizationId, '批文零条件点名,不冒充无条件批');
        valid = false;
      }
      const seenCondition = new Set<string>();
      for (const cond of a.conditions) {
        if (seenCondition.has(cond.conditionId)) {
          throw new Error(`duplicate conditionId ${cond.conditionId}`);
        }
        seenCondition.add(cond.conditionId);
        let met = cond.observed;
        if (cond.observed) {
          if (!cond.evidenceRef) {
            add('condition-without-evidence', p.packetRef, a.authorizationId,
              `条件 ${cond.conditionId} 声称满足无证据`);
            met = false;
          }
          const checkedMs = parseTime(cond.checkedAt);
          if (checkedMs === null || checkedMs > nowMs || (issuedMs !== null && checkedMs < issuedMs)) {
            add('condition-bad-checked-at', p.packetRef, a.authorizationId,
              `条件 ${cond.conditionId} 检查时刻坏/在未来/早于签发`);
            met = false;
          }
        }
        if (!met && cond.mandatory) {
          add('condition-unmet', p.packetRef, a.authorizationId, `必备条件 ${cond.conditionId} 未满足恒挡`);
          valid = false;
        } else if (!met) {
          add('optional-condition-unmet', p.packetRef, a.authorizationId,
            `可选条件 ${cond.conditionId} 未满足露出不挡`);
        }
      }
      if (a.claimedValid !== valid) {
        add('claimed-valid-mismatch', p.packetRef, a.authorizationId, `声明有效=${a.claimedValid} 重算=${valid}`);
      }
      if (valid) {
        validHere.push(a);
        validAuthorizations.push({ packetRef: p.packetRef, authorizationId: a.authorizationId, authorizer: a.authorizer });
      } else {
        invalidAuthorizations.push({ packetRef: p.packetRef, authorizationId: a.authorizationId, authorizer: a.authorizer });
      }
    }

    if (p.quorumRequired === null) {
      add('quorum-uninjected', p.packetRef, null, '法定人数未注入恒挡,不垫默认一');
    } else if (!Number.isInteger(p.quorumRequired) || p.quorumRequired < 1) {
      add('bad-quorum', p.packetRef, null, `法定人数 ${p.quorumRequired} 须正整数`);
    } else {
      const voters = new Map<string, number>();
      for (const a of validHere) voters.set(a.authorizerRef, (voters.get(a.authorizerRef) ?? 0) + 1);
      for (const [ref, count] of voters) {
        if (count > 1) {
          add('duplicate-authorizer-vote', p.packetRef, null,
            `批准人 ${ref} 有效批文 ${count} 份只算一票`);
        }
      }
      if (voters.size < p.quorumRequired) {
        add('quorum-not-met', p.packetRef, null,
          `有效票 ${voters.size} 不足法定人数 ${p.quorumRequired},差 ${p.quorumRequired - voters.size} 票`);
      }
    }
  }

  if (c.claimedAllValid && invalidAuthorizations.length > 0) {
    throw new Error('claimed all valid but invalid authorizations exist');
  }
  if (c.claimedValidCount !== null && c.claimedValidCount !== validAuthorizations.length) {
    add('claimed-valid-count-mismatch', null, null,
      `声明有效数 ${c.claimedValidCount} 实算 ${validAuthorizations.length}`);
  }

  return {
    authorizationCaseId: c.authorizationCaseId,
    packetCount: n,
    authorizationCount,
    validCount: validAuthorizations.length,
    invalidCount: invalidAuthorizations.length,
    validRatio: authorizationCount === 0 ? null : validAuthorizations.length / authorizationCount,
    validAuthorizations,
    invalidAuthorizations,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketAuthorization(
  cases: SendPacketAuthorizationCase[],
  now: string,
  config: SendPacketAuthorizationConfig = DEFAULT_SEND_PACKET_AUTHORIZATION_CONFIG,
): SendPacketAuthorizationSummary {
  const results = cases.map((c) => evaluateSendPacketAuthorization(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, authorizationClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.authorizationCaseId);
  return {
    results,
    authorizationClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketAuthorizationClear(
  summary: SendPacketAuthorizationSummary,
): void {
  if (!summary.passed) throw new Error('send packet authorization not clear');
}
