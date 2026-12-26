// 意义引擎释放包同意口径 · 真接线新功能片 (liudi-new-s3w160-1225, 2026-12-25)
//
// 建在释放包授权/权限/许可/权益片之旁:授权管谁批这一包,
// 权限管谁能做哪个动作,许可管范围用途,权益管谁有权接收
// 使用,本片管同意本身——接收方本人有没有知情、自由、
// 具体地同意接收这一包,同意还活着没,撤回容不容易:
// - 本人铁律:同意只能由接收方本人(user)给出,consenterRef
//   须与包 recipientRef 全等,他人同意判 consent-from-other;
//   membership/bus/commander 代同意判 consent-by-proxy
//   (会员系统管开关不代用户点头,总线只验票不代同意);
//   user-ai 代同意判 consent-not-delegable-to-ai——用户
//   权限就是用户AI权限指使用权同权,同意是本人意思表示,
//   不下放 AI。guardian 代同意须带 guardianRef 依据,
//   无依据判 guardian-unproven。
// - 知情铁律:noticeRef 缺失判 uninformed-consent,没看过
//   说明的点头不冒充知情同意;noticeShownAt 须不晚于
//   obtainedAt,先同意后告知判 consent-before-notice;
//   noticeVersion 缺失判 notice-version-missing,同意的
//   是哪一版说明须可追溯。
// - 自由铁律:freelyGiven 为假判 coerced-consent;与条款
//   捆绑 bundledWithTerms 判 bundled-consent,一揽子点头
//   不冒充逐项同意;预勾选 preTicked 判 pre-ticked-consent;
//   沉默/不作为 silenceBased 判 silence-not-consent,
//   不说话不冒充同意。
// - 具体铁律:consentRef 缺失判 no-consent;同意摘要须与
//   包摘要全等,对不上判 digest-mismatch,同意旧包不冒充
//   同意新包;consentedDoorCount 未注入恒挡,不拿无限
//   范围冒充已同意,覆盖不足判 consent-scope-exceeded
//   并报差数;用途白名单四类 membership-delivery/
//   user-ai/audit/internal-evaluation,未知用途点名,
//   用途空判 no-purpose;只同意 user-ai 无
//   membership-delivery 判 user-ai-without-membership
//   (同一会员开关)。
// - 撤回铁律:withdrawnRef 在册判 consent-withdrawn 恒挡,
//   撤回后仍声称有效直接抛;withdrawalMethodRef 缺失判
//   no-withdrawal-method——撤回须与给出一样容易,无撤回
//   路径的同意不采信。
// - 时效:obtainedAt 在未来判 obtained-in-future,生效在
//   未来判 consent-not-yet-effective,过期判
//   consent-expired;同意年龄超 maxConsentAgeSeconds
//   注入才判 consent-stale,未注入只登记不判定;现行有效
//   逐件重算,声明 claimedValid 与重算不符点名。
// - 份数:每包须有 requiredConsents 份不同同意人的现行
//   有效同意,未注入(null)判 required-consents-uninjected
//   恒挡不垫默认一;同一人多份只算一份并点名
//   duplicate-consenter;有效份数不足判
//   consents-not-met 并报差数。
// - 覆盖声明:包数/同意数/现行有效数逐数重算,声明有效
//   数对版;有效率分母零恒 null;观察独立、证据/go 齐、
//   摘要 64 位十六进制、门数界、空批不通过、packetRef/
//   consentId 重复抛、超批恒挡;声称已发出/已送达抛——
//   有同意不冒充已发出更不冒充送达。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,consentClear 恒空、passed 恒 false、断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本同意模型内在册案 0 个,真数未翻。
// 本片只判读释放包同意,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketConsentConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  maxConsentAgeSeconds: number | null;
}

export const DEFAULT_SEND_PACKET_CONSENT_CONFIG: SendPacketConsentConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxConsentAgeSeconds: null,
};

export const SEND_PACKET_CONSENT_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:17:23+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

const KNOWN_CONSENTERS: ReadonlySet<string> = new Set([
  'user', 'user-ai', 'membership', 'bus', 'commander', 'guardian',
]);
const PROXY_CONSENTERS: ReadonlySet<string> = new Set(['membership', 'bus', 'commander']);
const KNOWN_PURPOSES: ReadonlySet<string> = new Set([
  'membership-delivery', 'user-ai', 'audit', 'internal-evaluation',
]);

export interface SendPacketConsentGrant {
  consentId: string;
  consentRef: string | null;
  consenter: string;
  consenterRef: string;
  guardianRef: string | null;
  consentedDigest: string;
  consentedDoorCount: number | null;
  purposes: string[];
  noticeRef: string | null;
  noticeVersion: string | null;
  noticeShownAt: string | null;
  freelyGiven: boolean;
  bundledWithTerms: boolean;
  preTicked: boolean;
  silenceBased: boolean;
  obtainedAt: string;
  effectiveAt: string;
  expiresAt: string | null;
  withdrawnRef: string | null;
  withdrawalMethodRef: string | null;
  claimedValid: boolean;
}

export interface SendPacketConsentPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  recipientRef: string;
  requiredConsents: number | null;
  consents: SendPacketConsentGrant[];
}

export interface SendPacketConsentCase {
  consentCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketConsentPacket[];
  claimedValidCount: number | null;
  claimedAllValid: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketConsentFinding {
  code: string;
  packetRef: string | null;
  consentId: string | null;
  detail: string;
}

export interface SendPacketConsentResult {
  consentCaseId: string;
  packetCount: number;
  consentCount: number;
  validCount: number;
  invalidCount: number;
  validRatio: number | null;
  validConsents: { packetRef: string; consentId: string; consenter: string }[];
  invalidConsents: { packetRef: string; consentId: string; consenter: string }[];
  findings: SendPacketConsentFinding[];
  clear: boolean;
}

export interface SendPacketConsentSummary {
  results: SendPacketConsentResult[];
  consentClear: string[];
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

export function evaluateSendPacketConsent(
  c: SendPacketConsentCase,
  now: string,
  config: SendPacketConsentConfig = DEFAULT_SEND_PACKET_CONSENT_CONFIG,
): SendPacketConsentResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('consent judgement is not sent/delivered');
  }
  const findings: SendPacketConsentFinding[] = [];
  const add = (code: string, packetRef: string | null, consentId: string | null, detail: string) =>
    findings.push({ code, packetRef, consentId, detail });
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

  let consentCount = 0;
  const validConsents: SendPacketConsentResult['validConsents'] = [];
  const invalidConsents: SendPacketConsentResult['invalidConsents'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');
    if (!p.recipientRef) add('missing-recipient', p.packetRef, null, '接收方引用缺失,同意无对象');
    if (p.consents.length === 0) add('no-consent-record', p.packetRef, null, '同意表空,无同意不冒充已同意');

    const seenConsent = new Set<string>();
    const validHere: SendPacketConsentGrant[] = [];
    for (const g of p.consents) {
      consentCount++;
      if (seenConsent.has(g.consentId)) throw new Error(`duplicate consentId ${g.consentId}`);
      seenConsent.add(g.consentId);
      let valid = true;
      if (!g.consentRef) {
        add('no-consent', p.packetRef, g.consentId, '同意引用缺失,无同意不冒充已同意');
        valid = false;
      }
      if (!DIGEST_RE.test(g.consentedDigest)) {
        add('bad-consented-digest', p.packetRef, g.consentId, '同意摘要须 64 位十六进制');
        valid = false;
      } else if (g.consentedDigest !== p.packetDigest) {
        add('digest-mismatch', p.packetRef, g.consentId, '同意摘要与包摘要不全等,同意旧包不冒充同意新包');
        valid = false;
      }
      if (!KNOWN_CONSENTERS.has(g.consenter)) {
        add('unknown-consenter', p.packetRef, g.consentId, `同意方 ${g.consenter} 不在白名单`);
        valid = false;
      } else if (g.consenter === 'user-ai') {
        add('consent-not-delegable-to-ai', p.packetRef, g.consentId,
          '同意是本人意思表示不下放 AI,使用权同权不冒充同意权同权');
        valid = false;
      } else if (PROXY_CONSENTERS.has(g.consenter)) {
        add('consent-by-proxy', p.packetRef, g.consentId,
          `同意方 ${g.consenter} 代同意恒挡,会员管开关总线验票都不代用户点头`);
        valid = false;
      } else if (g.consenter === 'guardian') {
        if (!g.guardianRef) {
          add('guardian-unproven', p.packetRef, g.consentId, '监护代同意无依据引用不采信');
          valid = false;
        }
      } else if (g.consenterRef !== p.recipientRef) {
        add('consent-from-other', p.packetRef, g.consentId,
          `同意人 ${g.consenterRef} 不是接收方 ${p.recipientRef},他人点头不冒充本人同意`);
        valid = false;
      }
      const obtainedMs = parseTime(g.obtainedAt);
      if (!g.noticeRef) {
        add('uninformed-consent', p.packetRef, g.consentId, '同意说明引用缺失,没看过说明的点头不冒充知情同意');
        valid = false;
      }
      if (!g.noticeVersion) {
        add('notice-version-missing', p.packetRef, g.consentId, '同意说明版本缺失,同意哪一版须可追溯');
        valid = false;
      }
      const noticeMs = parseTime(g.noticeShownAt);
      if (g.noticeShownAt !== null && noticeMs === null) {
        add('bad-notice-shown-at', p.packetRef, g.consentId, '说明展示时刻坏');
        valid = false;
      } else if (noticeMs !== null && obtainedMs !== null && noticeMs > obtainedMs) {
        add('consent-before-notice', p.packetRef, g.consentId, '先同意后告知,知情顺序倒置恒挡');
        valid = false;
      }
      if (!g.freelyGiven) {
        add('coerced-consent', p.packetRef, g.consentId, '同意非自由给出,被迫点头不冒充同意');
        valid = false;
      }
      if (g.bundledWithTerms) {
        add('bundled-consent', p.packetRef, g.consentId, '同意与条款捆绑,一揽子点头不冒充逐项同意');
        valid = false;
      }
      if (g.preTicked) {
        add('pre-ticked-consent', p.packetRef, g.consentId, '预勾选同意恒挡,须本人主动勾选');
        valid = false;
      }
      if (g.silenceBased) {
        add('silence-not-consent', p.packetRef, g.consentId, '沉默/不作为不冒充同意');
        valid = false;
      }
      if (g.consentedDoorCount === null) {
        add('consent-scope-uninjected', p.packetRef, g.consentId, '同意范围门数未注入恒挡,不拿无限范围冒充已同意');
        valid = false;
      } else if (!Number.isInteger(g.consentedDoorCount) || g.consentedDoorCount < 0) {
        add('bad-consented-door-count', p.packetRef, g.consentId, `同意门数 ${g.consentedDoorCount} 须非负整数`);
        valid = false;
      } else if (g.consentedDoorCount < p.doorCount) {
        add('consent-scope-exceeded', p.packetRef, g.consentId,
          `同意覆盖 ${g.consentedDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - g.consentedDoorCount} 门未同意`);
        valid = false;
      }
      if (g.purposes.length === 0) {
        add('no-purpose', p.packetRef, g.consentId, '同意用途空,不冒充可用');
        valid = false;
      }
      for (const purpose of g.purposes) {
        if (!KNOWN_PURPOSES.has(purpose)) {
          add('unknown-purpose', p.packetRef, g.consentId, `用途 ${purpose} 不在白名单`);
          valid = false;
        }
      }
      if (g.purposes.includes('user-ai') && !g.purposes.includes('membership-delivery')) {
        add('user-ai-without-membership', p.packetRef, g.consentId,
          '只同意 user-ai 无 membership-delivery,同一会员开关不另设一套');
        valid = false;
      }
      if (!g.withdrawalMethodRef) {
        add('no-withdrawal-method', p.packetRef, g.consentId, '撤回路径缺失,撤回须与给出一样容易');
        valid = false;
      }
      if (g.withdrawnRef !== null) {
        if (g.claimedValid) throw new Error('claimed valid but consent withdrawn');
        add('consent-withdrawn', p.packetRef, g.consentId, '同意已撤回恒挡,撤回后不冒充现行同意');
        valid = false;
      }
      if (obtainedMs === null) { add('bad-obtained-at', p.packetRef, g.consentId, '同意取得时刻坏'); valid = false; }
      else if (obtainedMs > nowMs) { add('obtained-in-future', p.packetRef, g.consentId, '同意取得时刻在未来'); valid = false; }
      if (config.maxConsentAgeSeconds !== null && obtainedMs !== null && obtainedMs <= nowMs) {
        const ageSeconds = (nowMs - obtainedMs) / 1000;
        if (ageSeconds > config.maxConsentAgeSeconds) {
          add('consent-stale', p.packetRef, g.consentId,
            `同意年龄 ${ageSeconds} 秒超上限 ${config.maxConsentAgeSeconds} 秒须重新取得`);
          valid = false;
        }
      }
      const effectiveMs = parseTime(g.effectiveAt);
      if (effectiveMs === null) { add('bad-effective-at', p.packetRef, g.consentId, '生效时刻坏'); valid = false; }
      else if (effectiveMs > nowMs) {
        add('consent-not-yet-effective', p.packetRef, g.consentId, '同意尚未生效');
        valid = false;
      }
      const expiresMs = parseTime(g.expiresAt);
      if (g.expiresAt !== null && expiresMs === null) {
        add('bad-expires-at', p.packetRef, g.consentId, '过期时刻坏'); valid = false;
      } else if (expiresMs !== null && expiresMs <= nowMs) {
        add('consent-expired', p.packetRef, g.consentId, '同意已过期,过期同意不冒充现行同意');
        valid = false;
      }
      if (g.claimedValid !== valid) {
        add('claimed-valid-mismatch', p.packetRef, g.consentId, `声明有效=${g.claimedValid} 重算=${valid}`);
      }
      if (valid) {
        validHere.push(g);
        validConsents.push({ packetRef: p.packetRef, consentId: g.consentId, consenter: g.consenter });
      } else {
        invalidConsents.push({ packetRef: p.packetRef, consentId: g.consentId, consenter: g.consenter });
      }
    }

    if (p.requiredConsents === null) {
      add('required-consents-uninjected', p.packetRef, null, '所需同意份数未注入恒挡,不垫默认一');
    } else if (!Number.isInteger(p.requiredConsents) || p.requiredConsents < 1) {
      add('bad-required-consents', p.packetRef, null, `所需同意份数 ${p.requiredConsents} 须正整数`);
    } else {
      const consenters = new Map<string, number>();
      for (const g of validHere) consenters.set(g.consenterRef, (consenters.get(g.consenterRef) ?? 0) + 1);
      for (const [ref, count] of consenters) {
        if (count > 1) {
          add('duplicate-consenter', p.packetRef, null, `同意人 ${ref} 有效同意 ${count} 份只算一份`);
        }
      }
      if (consenters.size < p.requiredConsents) {
        add('consents-not-met', p.packetRef, null,
          `有效同意 ${consenters.size} 份不足所需 ${p.requiredConsents} 份,差 ${p.requiredConsents - consenters.size} 份`);
      }
    }
  }

  if (c.claimedAllValid && invalidConsents.length > 0) {
    throw new Error('claimed all valid but invalid consents exist');
  }
  if (c.claimedValidCount !== null && c.claimedValidCount !== validConsents.length) {
    add('claimed-valid-count-mismatch', null, null,
      `声明有效数 ${c.claimedValidCount} 实算 ${validConsents.length}`);
  }

  return {
    consentCaseId: c.consentCaseId,
    packetCount: n,
    consentCount,
    validCount: validConsents.length,
    invalidCount: invalidConsents.length,
    validRatio: consentCount === 0 ? null : validConsents.length / consentCount,
    validConsents,
    invalidConsents,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketConsent(
  cases: SendPacketConsentCase[],
  now: string,
  config: SendPacketConsentConfig = DEFAULT_SEND_PACKET_CONSENT_CONFIG,
): SendPacketConsentSummary {
  const results = cases.map((c) => evaluateSendPacketConsent(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, consentClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.consentCaseId);
  return {
    results,
    consentClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketConsentClear(
  summary: SendPacketConsentSummary,
): void {
  if (!summary.passed) throw new Error('send packet consent not clear');
}
