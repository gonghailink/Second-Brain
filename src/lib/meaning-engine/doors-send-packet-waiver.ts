// 意义引擎释放包豁免口径 · 真接线新功能片 (liudi-new-s3w161-1225, 2026-12-25)
//
// 建在释放包同意/授权/权限/许可片之旁:同意管接收方本人
// 点没点头,授权管谁批这一包,权限管谁能做哪个动作,许可
// 管范围用途,本片管豁免本身——哪条未满足要求被谁以什么
// 理由、什么补偿控制豁免了,豁免还活着没,必备要求有没有
// 被偷偷豁免掉:
// - 必备铁律:mandatory 未满足要求恒挡,挂了豁免也挡并
//   点名 mandatory-requirement-waived——必备就是必备,
//   豁免只对可选要求有效,必备豁免不冒充已满足。
// - 不可豁免类别铁律:membership-switch/consent/
//   authorization/credential/legal/safety/payment 七类
//   恒不可豁免,挂豁免判 non-waivable-category——会员
//   开关、同意、授权、凭证、法律、安全、付款不是豁免
//   能绕的门。可豁免类别白名单五类 documentation/
//   timing/format/sampling/naming,未知类别点名。
// - 授予方铁律:只许 membership/commander 授予豁免;
//   bus 授予判 bus-cannot-waive(总线只验票不自豁免),
//   user/user-ai 授予判 waiver-grantor-not-privileged
//   (豁免权不下放用户更不下放 AI);授予人是备包人判
//   self-waiver,自己给自己开后门不采信。
// - 理由与补偿铁律:reasonRef 缺失判 waiver-no-reason,
//   无理由豁免不采信;compensatingControlRef 缺失判
//   no-compensating-control——豁免一条要求须有补偿
//   控制顶上,裸豁免不冒充风险已管住。
// - 绑定铁律:waiverRef 缺失判 no-waiver;豁免摘要须与
//   包摘要全等,对不上判 digest-mismatch,拿旧包豁免
//   豁免新包不采信;waivedDoorCount 未注入恒挡,不拿
//   无限范围冒充已豁免,覆盖不足判 waiver-scope-
//   exceeded 并报差数;用途白名单四类,只豁免 user-ai
//   无 membership-delivery 判 user-ai-without-
//   membership(同一会员开关)。
// - 覆盖逐件重算:每条可选未满足要求须有恰一份现行有效
//   豁免覆盖,无覆盖判 uncovered-requirement 并报差数;
//   同一要求多份有效豁免只算一份点名 duplicate-waiver;
//   豁免指向不存在的要求判 waiver-unknown-requirement;
//   豁免类别与要求类别不符判 category-mismatch。
// - 时效撤销:授予在未来/未生效/过期/已撤销逐件点名,
//   撤销后仍声称有效直接抛;豁免年龄超 maxWaiverAge-
//   Seconds 注入才判 waiver-stale,未注入只登记不判定;
//   现行有效逐件重算,声明 claimedValid 对版。
// - 覆盖声明:包数/要求数/豁免数/有效数逐数重算,声明
//   有效数对版;有效率分母零恒 null;观察独立、证据/go
//   齐、摘要 64 位十六进制、门数界、空批不通过、
//   packetRef/waiverId/requirementId 重复抛、超批恒挡;
//   声称已发出/已送达抛——有豁免不冒充已发出更不冒充
//   送达,豁免不冒充要求已满足。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,waiverClear 恒空、passed 恒 false、断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本豁免模型内在册案 0 个,真数未翻。
// 本片只判读释放包豁免,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketWaiverConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  maxWaiverAgeSeconds: number | null;
}

export const DEFAULT_SEND_PACKET_WAIVER_CONFIG: SendPacketWaiverConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxWaiverAgeSeconds: null,
};

export const SEND_PACKET_WAIVER_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:18:37+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

const WAIVABLE_CATEGORIES: ReadonlySet<string> = new Set([
  'documentation', 'timing', 'format', 'sampling', 'naming',
]);
const NON_WAIVABLE_CATEGORIES: ReadonlySet<string> = new Set([
  'membership-switch', 'consent', 'authorization', 'credential',
  'legal', 'safety', 'payment',
]);
const KNOWN_GRANTORS: ReadonlySet<string> = new Set([
  'membership', 'commander', 'bus', 'user', 'user-ai',
]);
const KNOWN_PURPOSES: ReadonlySet<string> = new Set([
  'membership-delivery', 'user-ai', 'audit', 'internal-evaluation',
]);

export interface SendPacketWaiverRequirement {
  requirementId: string;
  category: string;
  mandatory: boolean;
}

export interface SendPacketWaiverGrant {
  waiverId: string;
  waiverRef: string | null;
  requirementId: string;
  category: string;
  grantor: string;
  grantorRef: string;
  reasonRef: string | null;
  compensatingControlRef: string | null;
  waivedDigest: string;
  waivedDoorCount: number | null;
  purposes: string[];
  grantedAt: string;
  effectiveAt: string;
  expiresAt: string | null;
  revokedRef: string | null;
  claimedValid: boolean;
}

export interface SendPacketWaiverPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  unmetRequirements: SendPacketWaiverRequirement[];
  waivers: SendPacketWaiverGrant[];
}

export interface SendPacketWaiverCase {
  waiverCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketWaiverPacket[];
  claimedValidCount: number | null;
  claimedAllValid: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketWaiverFinding {
  code: string;
  packetRef: string | null;
  waiverId: string | null;
  detail: string;
}

export interface SendPacketWaiverResult {
  waiverCaseId: string;
  packetCount: number;
  requirementCount: number;
  mandatoryUnmetCount: number;
  waiverCount: number;
  validCount: number;
  invalidCount: number;
  validRatio: number | null;
  validWaivers: { packetRef: string; waiverId: string; requirementId: string }[];
  invalidWaivers: { packetRef: string; waiverId: string; requirementId: string }[];
  findings: SendPacketWaiverFinding[];
  clear: boolean;
}

export interface SendPacketWaiverSummary {
  results: SendPacketWaiverResult[];
  waiverClear: string[];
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

export function evaluateSendPacketWaiver(
  c: SendPacketWaiverCase,
  now: string,
  config: SendPacketWaiverConfig = DEFAULT_SEND_PACKET_WAIVER_CONFIG,
): SendPacketWaiverResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('waiver judgement is not sent/delivered');
  }
  const findings: SendPacketWaiverFinding[] = [];
  const add = (code: string, packetRef: string | null, waiverId: string | null, detail: string) =>
    findings.push({ code, packetRef, waiverId, detail });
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

  let requirementCount = 0;
  let mandatoryUnmetCount = 0;
  let waiverCount = 0;
  const validWaivers: SendPacketWaiverResult['validWaivers'] = [];
  const invalidWaivers: SendPacketWaiverResult['invalidWaivers'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');

    const requirements = new Map<string, SendPacketWaiverRequirement>();
    for (const r of p.unmetRequirements) {
      requirementCount++;
      if (requirements.has(r.requirementId)) {
        throw new Error(`duplicate requirementId ${r.requirementId}`);
      }
      requirements.set(r.requirementId, r);
      if (r.mandatory) {
        mandatoryUnmetCount++;
        add('mandatory-unmet', p.packetRef, null,
          `必备要求 ${r.requirementId}(${r.category})未满足恒挡,豁免不冒充已满足`);
      }
      if (NON_WAIVABLE_CATEGORIES.has(r.category)) {
        add('non-waivable-requirement', p.packetRef, null,
          `要求 ${r.requirementId} 类别 ${r.category} 恒不可豁免,须真满足`);
      } else if (!WAIVABLE_CATEGORIES.has(r.category)) {
        add('unknown-requirement-category', p.packetRef, null,
          `要求 ${r.requirementId} 类别 ${r.category} 不在白名单`);
      }
    }

    const seenWaiver = new Set<string>();
    const validHere: SendPacketWaiverGrant[] = [];
    for (const g of p.waivers) {
      waiverCount++;
      if (seenWaiver.has(g.waiverId)) throw new Error(`duplicate waiverId ${g.waiverId}`);
      seenWaiver.add(g.waiverId);
      let valid = true;
      if (!g.waiverRef) {
        add('no-waiver', p.packetRef, g.waiverId, '豁免引用缺失,无豁免不冒充已豁免');
        valid = false;
      }
      const req = requirements.get(g.requirementId);
      if (!req) {
        add('waiver-unknown-requirement', p.packetRef, g.waiverId,
          `豁免指向不存在的要求 ${g.requirementId}`);
        valid = false;
      } else {
        if (req.mandatory) {
          add('mandatory-requirement-waived', p.packetRef, g.waiverId,
            `必备要求 ${g.requirementId} 被挂豁免恒挡,必备就是必备`);
          valid = false;
        }
        if (g.category !== req.category) {
          add('category-mismatch', p.packetRef, g.waiverId,
            `豁免类别 ${g.category} 与要求类别 ${req.category} 不符`);
          valid = false;
        }
      }
      if (NON_WAIVABLE_CATEGORIES.has(g.category)) {
        add('non-waivable-category', p.packetRef, g.waiverId,
          `类别 ${g.category} 恒不可豁免,会员开关/同意/授权/凭证/法律/安全/付款不是豁免能绕的门`);
        valid = false;
      } else if (!WAIVABLE_CATEGORIES.has(g.category)) {
        add('unknown-waiver-category', p.packetRef, g.waiverId, `豁免类别 ${g.category} 不在白名单`);
        valid = false;
      }
      if (!KNOWN_GRANTORS.has(g.grantor)) {
        add('unknown-grantor', p.packetRef, g.waiverId, `授予方 ${g.grantor} 不在白名单`);
        valid = false;
      } else if (g.grantor === 'bus') {
        add('bus-cannot-waive', p.packetRef, g.waiverId, '总线只验票不自豁免');
        valid = false;
      } else if (g.grantor === 'user' || g.grantor === 'user-ai') {
        add('waiver-grantor-not-privileged', p.packetRef, g.waiverId,
          `授予方 ${g.grantor} 无豁免权,豁免权不下放用户更不下放 AI`);
        valid = false;
      }
      if (g.grantorRef === c.preparedBy) {
        add('self-waiver', p.packetRef, g.waiverId, '授予人是备包人,自己给自己开后门不采信');
        valid = false;
      }
      if (!g.reasonRef) {
        add('waiver-no-reason', p.packetRef, g.waiverId, '豁免理由引用缺失,无理由豁免不采信');
        valid = false;
      }
      if (!g.compensatingControlRef) {
        add('no-compensating-control', p.packetRef, g.waiverId,
          '补偿控制引用缺失,裸豁免不冒充风险已管住');
        valid = false;
      }
      if (!DIGEST_RE.test(g.waivedDigest)) {
        add('bad-waived-digest', p.packetRef, g.waiverId, '豁免摘要须 64 位十六进制');
        valid = false;
      } else if (g.waivedDigest !== p.packetDigest) {
        add('digest-mismatch', p.packetRef, g.waiverId, '豁免摘要与包摘要不全等,旧包豁免不冒充新包豁免');
        valid = false;
      }
      if (g.waivedDoorCount === null) {
        add('waiver-scope-uninjected', p.packetRef, g.waiverId, '豁免范围门数未注入恒挡,不拿无限范围冒充已豁免');
        valid = false;
      } else if (!Number.isInteger(g.waivedDoorCount) || g.waivedDoorCount < 0) {
        add('bad-waived-door-count', p.packetRef, g.waiverId, `豁免门数 ${g.waivedDoorCount} 须非负整数`);
        valid = false;
      } else if (g.waivedDoorCount < p.doorCount) {
        add('waiver-scope-exceeded', p.packetRef, g.waiverId,
          `豁免覆盖 ${g.waivedDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - g.waivedDoorCount} 门未豁免`);
        valid = false;
      }
      if (g.purposes.length === 0) {
        add('no-purpose', p.packetRef, g.waiverId, '豁免用途空,不冒充可用');
        valid = false;
      }
      for (const purpose of g.purposes) {
        if (!KNOWN_PURPOSES.has(purpose)) {
          add('unknown-purpose', p.packetRef, g.waiverId, `用途 ${purpose} 不在白名单`);
          valid = false;
        }
      }
      if (g.purposes.includes('user-ai') && !g.purposes.includes('membership-delivery')) {
        add('user-ai-without-membership', p.packetRef, g.waiverId,
          '只豁免 user-ai 无 membership-delivery,同一会员开关不另设一套');
        valid = false;
      }
      const grantedMs = parseTime(g.grantedAt);
      if (grantedMs === null) { add('bad-granted-at', p.packetRef, g.waiverId, '授予时刻坏'); valid = false; }
      else if (grantedMs > nowMs) { add('granted-in-future', p.packetRef, g.waiverId, '授予时刻在未来'); valid = false; }
      if (config.maxWaiverAgeSeconds !== null && grantedMs !== null && grantedMs <= nowMs) {
        const ageSeconds = (nowMs - grantedMs) / 1000;
        if (ageSeconds > config.maxWaiverAgeSeconds) {
          add('waiver-stale', p.packetRef, g.waiverId,
            `豁免年龄 ${ageSeconds} 秒超上限 ${config.maxWaiverAgeSeconds} 秒须重新授予`);
          valid = false;
        }
      }
      const effectiveMs = parseTime(g.effectiveAt);
      if (effectiveMs === null) { add('bad-effective-at', p.packetRef, g.waiverId, '生效时刻坏'); valid = false; }
      else if (effectiveMs > nowMs) {
        add('waiver-not-yet-effective', p.packetRef, g.waiverId, '豁免尚未生效');
        valid = false;
      }
      const expiresMs = parseTime(g.expiresAt);
      if (g.expiresAt !== null && expiresMs === null) {
        add('bad-expires-at', p.packetRef, g.waiverId, '过期时刻坏'); valid = false;
      } else if (expiresMs !== null && expiresMs <= nowMs) {
        add('waiver-expired', p.packetRef, g.waiverId, '豁免已过期,过期豁免不冒充现行豁免');
        valid = false;
      }
      if (g.revokedRef !== null) {
        if (g.claimedValid) throw new Error('claimed valid but waiver revoked');
        add('waiver-revoked', p.packetRef, g.waiverId, '豁免已撤销恒挡,撤销后不冒充现行豁免');
        valid = false;
      }
      if (g.claimedValid !== valid) {
        add('claimed-valid-mismatch', p.packetRef, g.waiverId, `声明有效=${g.claimedValid} 重算=${valid}`);
      }
      if (valid) {
        validHere.push(g);
        validWaivers.push({ packetRef: p.packetRef, waiverId: g.waiverId, requirementId: g.requirementId });
      } else {
        invalidWaivers.push({ packetRef: p.packetRef, waiverId: g.waiverId, requirementId: g.requirementId });
      }
    }

    const covered = new Map<string, number>();
    for (const g of validHere) covered.set(g.requirementId, (covered.get(g.requirementId) ?? 0) + 1);
    for (const [reqId, count] of covered) {
      if (count > 1) {
        add('duplicate-waiver', p.packetRef, null, `要求 ${reqId} 有效豁免 ${count} 份只算一份`);
      }
    }
    for (const r of p.unmetRequirements) {
      if (!r.mandatory && WAIVABLE_CATEGORIES.has(r.category) && !covered.has(r.requirementId)) {
        add('uncovered-requirement', p.packetRef, null,
          `可选未满足要求 ${r.requirementId}(${r.category})无现行有效豁免覆盖`);
      }
    }
  }

  if (c.claimedAllValid && invalidWaivers.length > 0) {
    throw new Error('claimed all valid but invalid waivers exist');
  }
  if (c.claimedValidCount !== null && c.claimedValidCount !== validWaivers.length) {
    add('claimed-valid-count-mismatch', null, null,
      `声明有效数 ${c.claimedValidCount} 实算 ${validWaivers.length}`);
  }

  return {
    waiverCaseId: c.waiverCaseId,
    packetCount: n,
    requirementCount,
    mandatoryUnmetCount,
    waiverCount,
    validCount: validWaivers.length,
    invalidCount: invalidWaivers.length,
    validRatio: waiverCount === 0 ? null : validWaivers.length / waiverCount,
    validWaivers,
    invalidWaivers,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketWaiver(
  cases: SendPacketWaiverCase[],
  now: string,
  config: SendPacketWaiverConfig = DEFAULT_SEND_PACKET_WAIVER_CONFIG,
): SendPacketWaiverSummary {
  const results = cases.map((c) => evaluateSendPacketWaiver(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, waiverClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.waiverCaseId);
  return {
    results,
    waiverClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketWaiverClear(
  summary: SendPacketWaiverSummary,
): void {
  if (!summary.passed) throw new Error('send packet waiver not clear');
}
