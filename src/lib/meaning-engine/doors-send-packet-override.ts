// 意义引擎释放包越权覆盖口径 · 真接线新功能片 (liudi-new-s3w163-1225, 2026-12-25)
//
// 建在释放包豁免/授权/权限/同意片之旁:豁免管可选要求被
// 谁以什么理由免掉,授权管谁批这一包,权限管谁能做哪个
// 动作,同意管接收方本人点没点头,本片管越权覆盖本身——
// 哪道阻断闸被谁越过了,越权的人有没有这个权,越权是
// 不是限时、双人、留痕、事后复核,必备闸有没有被偷偷
// 越过去:
// - 必备铁律:mandatory 阻断闸恒挡,挂了覆盖也挡并点名
//   mandatory-gate-overridden——必备就是必备,覆盖只对
//   非必备阻断闸有效,越权不冒充闸已通过。
// - 不可覆盖类别铁律:membership-switch/consent/
//   credential/legal/safety/payment 六类恒不可覆盖,挂
//   覆盖判 non-overridable-category——会员开关、同意、
//   凭证、法律、安全、付款不是越权能绕的门。可覆盖类别
//   白名单六类 documentation/timing/format/sampling/
//   naming/threshold,未知类别点名。
// - 越权人铁律:只许 commander 越权覆盖;membership 覆盖
//   判 membership-cannot-override(会员管开关不越闸),
//   bus 覆盖判 bus-cannot-override(总线只验票不越闸),
//   user/user-ai 覆盖判 overrider-not-privileged(越权
//   不下放用户更不下放 AI);越权人是备包人判
//   self-override,自己给自己开后门不采信。
// - 双人铁律:secondApproverRef 缺失判 no-second-
//   approver,单人越权不采信;第二批准人是越权人本人判
//   second-approver-same-as-overrider,是备包人判
//   second-approver-is-preparer——双人就是两个独立的
//   人,同体双签不冒充双人。
// - 紧急与事后复核铁律:incidentRef 缺失判 override-no-
//   incident,无紧急事由的越权不采信;reasonRef 缺失判
//   override-no-reason;postReviewRef 缺失判 no-post-
//   review,postReviewDueAt 缺失判 no-post-review-due,
//   复核到期未复核判 post-review-overdue 并触发
//   review-required——越权是借的,借了须还账复核。
// - 限时铁律:expiresAt 缺失判 override-no-expiry,无限
//   期越权恒挡,覆盖必须限时;有效窗超 maxOverride-
//   WindowSeconds 注入才判 override-window-too-long,
//   未注入只登记不判定;过期/撤销逐件点名,撤销后仍
//   声称有效直接抛。
// - 一次性铁律:singleUse 非真判 reusable-override 恒
//   挡,可复用越权不采信;consumedRef 在册判 override-
//   consumed,已消耗覆盖不冒充现行覆盖。
// - 绑定铁律:overrideRef 缺失判 no-override;覆盖摘要须
//   与包摘要全等,对不上判 digest-mismatch,拿旧包覆盖
//   越新包不采信;overriddenDoorCount 未注入恒挡,不拿
//   无限范围冒充已覆盖,覆盖不足判 override-scope-
//   exceeded 并报差数;用途白名单四类,只覆盖 user-ai
//   无 membership-delivery 判 user-ai-without-
//   membership(同一会员开关)。
// - 覆盖逐件重算:每道非必备阻断闸须有恰一份现行有效
//   覆盖,无覆盖判 uncovered-blocking-gate;同一闸多份
//   有效覆盖只算一份点名 duplicate-override;覆盖指向
//   不存在的闸判 override-unknown-gate;覆盖类别与闸
//   类别不符判 category-mismatch;非阻断闸挂覆盖判
//   override-unnecessary,没挡路的闸不许挂越权充数。
// - 频次账:单包有效覆盖数超 maxOverridesPerPacket 注
//   入才判 override-frequency-exceeded,未注入只登记
//   不判定——越权成常态即闸已失效,须报指挥官修闸。
// - 覆盖声明:包数/闸数/必备阻断数/覆盖数/有效数逐数
//   重算,声明有效数对版;有效率分母零恒 null;观察
//   独立、证据/go 齐、摘要 64 位十六进制、门数界、
//   空批不通过、packetRef/overrideId/gateId 重复抛、
//   超批恒挡;声称已发出/已送达抛——有覆盖不冒充已
//   发出更不冒充送达,越权不冒充闸已通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,overrideClear 恒空、passed 恒 false、
//   断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本覆盖模型内在册案 0 个,真数未翻。
// 本片只判读释放包越权覆盖,不真发出、不碰 D1、不改包
// 状态;delivered=false accepted=false price=null
// chainClosed=false。

export interface SendPacketOverrideConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  maxOverrideWindowSeconds: number | null;
  maxOverridesPerPacket: number | null;
}

export const DEFAULT_SEND_PACKET_OVERRIDE_CONFIG: SendPacketOverrideConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxOverrideWindowSeconds: null,
  maxOverridesPerPacket: null,
};

export const SEND_PACKET_OVERRIDE_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:21:31+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

const OVERRIDABLE_CATEGORIES: ReadonlySet<string> = new Set([
  'documentation', 'timing', 'format', 'sampling', 'naming', 'threshold',
]);
const NON_OVERRIDABLE_CATEGORIES: ReadonlySet<string> = new Set([
  'membership-switch', 'consent', 'credential', 'legal', 'safety', 'payment',
]);
const KNOWN_OVERRIDERS: ReadonlySet<string> = new Set([
  'commander', 'membership', 'bus', 'user', 'user-ai',
]);
const KNOWN_PURPOSES: ReadonlySet<string> = new Set([
  'membership-delivery', 'user-ai', 'audit', 'internal-evaluation',
]);

export interface SendPacketOverrideGate {
  gateId: string;
  category: string;
  mandatory: boolean;
  blocking: boolean;
}

export interface SendPacketOverrideGrant {
  overrideId: string;
  overrideRef: string | null;
  gateId: string;
  category: string;
  overrider: string;
  overriderRef: string;
  secondApproverRef: string | null;
  incidentRef: string | null;
  reasonRef: string | null;
  postReviewRef: string | null;
  postReviewDueAt: string | null;
  postReviewDoneRef: string | null;
  overriddenDigest: string;
  overriddenDoorCount: number | null;
  purposes: string[];
  singleUse: boolean;
  consumedRef: string | null;
  grantedAt: string;
  effectiveAt: string;
  expiresAt: string | null;
  revokedRef: string | null;
  claimedValid: boolean;
}

export interface SendPacketOverridePacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  gates: SendPacketOverrideGate[];
  overrides: SendPacketOverrideGrant[];
}

export interface SendPacketOverrideCase {
  overrideCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketOverridePacket[];
  claimedValidCount: number | null;
  claimedAllValid: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketOverrideFinding {
  code: string;
  packetRef: string | null;
  overrideId: string | null;
  detail: string;
}

export interface SendPacketOverrideResult {
  overrideCaseId: string;
  packetCount: number;
  gateCount: number;
  mandatoryBlockingCount: number;
  overrideCount: number;
  validCount: number;
  invalidCount: number;
  validRatio: number | null;
  reviewRequired: string[];
  validOverrides: { packetRef: string; overrideId: string; gateId: string }[];
  invalidOverrides: { packetRef: string; overrideId: string; gateId: string }[];
  findings: SendPacketOverrideFinding[];
  clear: boolean;
}

export interface SendPacketOverrideSummary {
  results: SendPacketOverrideResult[];
  overrideClear: string[];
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

export function evaluateSendPacketOverride(
  c: SendPacketOverrideCase,
  now: string,
  config: SendPacketOverrideConfig = DEFAULT_SEND_PACKET_OVERRIDE_CONFIG,
): SendPacketOverrideResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('override judgement is not sent/delivered');
  }
  const findings: SendPacketOverrideFinding[] = [];
  const add = (code: string, packetRef: string | null, overrideId: string | null, detail: string) =>
    findings.push({ code, packetRef, overrideId, detail });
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
  let overrideCount = 0;
  const reviewRequired: string[] = [];
  const validOverrides: SendPacketOverrideResult['validOverrides'] = [];
  const invalidOverrides: SendPacketOverrideResult['invalidOverrides'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');

    const gates = new Map<string, SendPacketOverrideGate>();
    for (const g of p.gates) {
      gateCount++;
      if (gates.has(g.gateId)) throw new Error(`duplicate gateId ${g.gateId}`);
      gates.set(g.gateId, g);
      if (g.mandatory && g.blocking) {
        mandatoryBlockingCount++;
        add('mandatory-blocking', p.packetRef, null,
          `必备闸 ${g.gateId}(${g.category})阻断恒挡,越权不冒充闸已通过`);
      }
      if (NON_OVERRIDABLE_CATEGORIES.has(g.category)) {
        if (g.blocking) {
          add('non-overridable-gate', p.packetRef, null,
            `闸 ${g.gateId} 类别 ${g.category} 恒不可覆盖,须真通过`);
        }
      } else if (!OVERRIDABLE_CATEGORIES.has(g.category)) {
        add('unknown-gate-category', p.packetRef, null,
          `闸 ${g.gateId} 类别 ${g.category} 不在白名单`);
      }
    }

    const seenOverride = new Set<string>();
    const validHere: SendPacketOverrideGrant[] = [];
    for (const o of p.overrides) {
      overrideCount++;
      if (seenOverride.has(o.overrideId)) throw new Error(`duplicate overrideId ${o.overrideId}`);
      seenOverride.add(o.overrideId);
      let valid = true;
      if (!o.overrideRef) {
        add('no-override', p.packetRef, o.overrideId, '覆盖引用缺失,无覆盖不冒充已覆盖');
        valid = false;
      }
      const gate = gates.get(o.gateId);
      if (!gate) {
        add('override-unknown-gate', p.packetRef, o.overrideId,
          `覆盖指向不存在的闸 ${o.gateId}`);
        valid = false;
      } else {
        if (gate.mandatory && gate.blocking) {
          add('mandatory-gate-overridden', p.packetRef, o.overrideId,
            `必备阻断闸 ${o.gateId} 被挂越权覆盖恒挡,必备就是必备`);
          valid = false;
        }
        if (!gate.blocking) {
          add('override-unnecessary', p.packetRef, o.overrideId,
            `闸 ${o.gateId} 非阻断,没挡路的闸不许挂越权充数`);
          valid = false;
        }
        if (o.category !== gate.category) {
          add('category-mismatch', p.packetRef, o.overrideId,
            `覆盖类别 ${o.category} 与闸类别 ${gate.category} 不符`);
          valid = false;
        }
      }
      if (NON_OVERRIDABLE_CATEGORIES.has(o.category)) {
        add('non-overridable-category', p.packetRef, o.overrideId,
          `类别 ${o.category} 恒不可覆盖,会员开关/同意/凭证/法律/安全/付款不是越权能绕的门`);
        valid = false;
      } else if (!OVERRIDABLE_CATEGORIES.has(o.category)) {
        add('unknown-override-category', p.packetRef, o.overrideId, `覆盖类别 ${o.category} 不在白名单`);
        valid = false;
      }
      if (!KNOWN_OVERRIDERS.has(o.overrider)) {
        add('unknown-overrider', p.packetRef, o.overrideId, `越权人 ${o.overrider} 不在白名单`);
        valid = false;
      } else if (o.overrider === 'membership') {
        add('membership-cannot-override', p.packetRef, o.overrideId, '会员管开关不越闸,越权只许指挥官');
        valid = false;
      } else if (o.overrider === 'bus') {
        add('bus-cannot-override', p.packetRef, o.overrideId, '总线只验票不越闸');
        valid = false;
      } else if (o.overrider === 'user' || o.overrider === 'user-ai') {
        add('overrider-not-privileged', p.packetRef, o.overrideId,
          `越权人 ${o.overrider} 无越权权,越权不下放用户更不下放 AI`);
        valid = false;
      }
      if (o.overriderRef === c.preparedBy) {
        add('self-override', p.packetRef, o.overrideId, '越权人是备包人,自己给自己开后门不采信');
        valid = false;
      }
      if (!o.secondApproverRef) {
        add('no-second-approver', p.packetRef, o.overrideId, '第二批准人缺失,单人越权不采信');
        valid = false;
      } else if (o.secondApproverRef === o.overriderRef) {
        add('second-approver-same-as-overrider', p.packetRef, o.overrideId,
          '第二批准人是越权人本人,同体双签不冒充双人');
        valid = false;
      } else if (o.secondApproverRef === c.preparedBy) {
        add('second-approver-is-preparer', p.packetRef, o.overrideId,
          '第二批准人是备包人,双人须两个独立的人');
        valid = false;
      }
      if (!o.incidentRef) {
        add('override-no-incident', p.packetRef, o.overrideId, '紧急事由引用缺失,无紧急事由的越权不采信');
        valid = false;
      }
      if (!o.reasonRef) {
        add('override-no-reason', p.packetRef, o.overrideId, '越权理由引用缺失,无理由越权不采信');
        valid = false;
      }
      if (!o.postReviewRef) {
        add('no-post-review', p.packetRef, o.overrideId, '事后复核引用缺失,越权是借的须还账复核');
        valid = false;
      }
      const reviewDueMs = parseTime(o.postReviewDueAt);
      if (o.postReviewDueAt === null) {
        add('no-post-review-due', p.packetRef, o.overrideId, '事后复核到期时刻缺失');
        valid = false;
      } else if (reviewDueMs === null) {
        add('bad-post-review-due', p.packetRef, o.overrideId, '事后复核到期时刻坏');
        valid = false;
      } else if (reviewDueMs <= nowMs && !o.postReviewDoneRef) {
        add('post-review-overdue', p.packetRef, o.overrideId,
          '事后复核到期未复核,越权借账未还恒挡');
        reviewRequired.push(o.overrideId);
        valid = false;
      }
      if (!o.singleUse) {
        add('reusable-override', p.packetRef, o.overrideId, '可复用越权恒挡,覆盖必须一次性');
        valid = false;
      }
      if (o.consumedRef !== null) {
        add('override-consumed', p.packetRef, o.overrideId, '覆盖已消耗,不冒充现行覆盖');
        valid = false;
      }
      if (!DIGEST_RE.test(o.overriddenDigest)) {
        add('bad-overridden-digest', p.packetRef, o.overrideId, '覆盖摘要须 64 位十六进制');
        valid = false;
      } else if (o.overriddenDigest !== p.packetDigest) {
        add('digest-mismatch', p.packetRef, o.overrideId, '覆盖摘要与包摘要不全等,旧包覆盖不冒充新包覆盖');
        valid = false;
      }
      if (o.overriddenDoorCount === null) {
        add('override-scope-uninjected', p.packetRef, o.overrideId, '覆盖范围门数未注入恒挡,不拿无限范围冒充已覆盖');
        valid = false;
      } else if (!Number.isInteger(o.overriddenDoorCount) || o.overriddenDoorCount < 0) {
        add('bad-overridden-door-count', p.packetRef, o.overrideId, `覆盖门数 ${o.overriddenDoorCount} 须非负整数`);
        valid = false;
      } else if (o.overriddenDoorCount < p.doorCount) {
        add('override-scope-exceeded', p.packetRef, o.overrideId,
          `覆盖 ${o.overriddenDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - o.overriddenDoorCount} 门未覆盖`);
        valid = false;
      }
      if (o.purposes.length === 0) {
        add('no-purpose', p.packetRef, o.overrideId, '覆盖用途空,不冒充可用');
        valid = false;
      }
      for (const purpose of o.purposes) {
        if (!KNOWN_PURPOSES.has(purpose)) {
          add('unknown-purpose', p.packetRef, o.overrideId, `用途 ${purpose} 不在白名单`);
          valid = false;
        }
      }
      if (o.purposes.includes('user-ai') && !o.purposes.includes('membership-delivery')) {
        add('user-ai-without-membership', p.packetRef, o.overrideId,
          '只覆盖 user-ai 无 membership-delivery,同一会员开关不另设一套');
        valid = false;
      }
      const grantedMs = parseTime(o.grantedAt);
      if (grantedMs === null) { add('bad-granted-at', p.packetRef, o.overrideId, '授予时刻坏'); valid = false; }
      else if (grantedMs > nowMs) { add('granted-in-future', p.packetRef, o.overrideId, '授予时刻在未来'); valid = false; }
      const effectiveMs = parseTime(o.effectiveAt);
      if (effectiveMs === null) { add('bad-effective-at', p.packetRef, o.overrideId, '生效时刻坏'); valid = false; }
      else if (effectiveMs > nowMs) {
        add('override-not-yet-effective', p.packetRef, o.overrideId, '覆盖尚未生效');
        valid = false;
      }
      const expiresMs = parseTime(o.expiresAt);
      if (o.expiresAt === null) {
        add('override-no-expiry', p.packetRef, o.overrideId, '无期限越权恒挡,覆盖必须限时');
        valid = false;
      } else if (expiresMs === null) {
        add('bad-expires-at', p.packetRef, o.overrideId, '过期时刻坏'); valid = false;
      } else if (expiresMs <= nowMs) {
        add('override-expired', p.packetRef, o.overrideId, '覆盖已过期,过期越权不冒充现行覆盖');
        valid = false;
      }
      if (config.maxOverrideWindowSeconds !== null
        && effectiveMs !== null && expiresMs !== null && expiresMs > effectiveMs) {
        const windowSeconds = (expiresMs - effectiveMs) / 1000;
        if (windowSeconds > config.maxOverrideWindowSeconds) {
          add('override-window-too-long', p.packetRef, o.overrideId,
            `覆盖有效窗 ${windowSeconds} 秒超上限 ${config.maxOverrideWindowSeconds} 秒须收窄`);
          valid = false;
        }
      }
      if (o.revokedRef !== null) {
        if (o.claimedValid) throw new Error('claimed valid but override revoked');
        add('override-revoked', p.packetRef, o.overrideId, '覆盖已撤销恒挡,撤销后不冒充现行覆盖');
        valid = false;
      }
      if (o.claimedValid !== valid) {
        add('claimed-valid-mismatch', p.packetRef, o.overrideId, `声明有效=${o.claimedValid} 重算=${valid}`);
      }
      if (valid) {
        validHere.push(o);
        validOverrides.push({ packetRef: p.packetRef, overrideId: o.overrideId, gateId: o.gateId });
      } else {
        invalidOverrides.push({ packetRef: p.packetRef, overrideId: o.overrideId, gateId: o.gateId });
      }
    }

    if (config.maxOverridesPerPacket !== null && validHere.length > config.maxOverridesPerPacket) {
      add('override-frequency-exceeded', p.packetRef, null,
        `单包有效覆盖 ${validHere.length} 份超上限 ${config.maxOverridesPerPacket},越权成常态即闸已失效须修闸`);
    }
    const covered = new Map<string, number>();
    for (const o of validHere) covered.set(o.gateId, (covered.get(o.gateId) ?? 0) + 1);
    for (const [gateId, count] of covered) {
      if (count > 1) {
        add('duplicate-override', p.packetRef, null, `闸 ${gateId} 有效覆盖 ${count} 份只算一份`);
      }
    }
    for (const g of p.gates) {
      if (g.blocking && !g.mandatory && OVERRIDABLE_CATEGORIES.has(g.category)
        && !covered.has(g.gateId)) {
        add('uncovered-blocking-gate', p.packetRef, null,
          `非必备阻断闸 ${g.gateId}(${g.category})无现行有效覆盖,闸仍挡路`);
      }
    }
  }

  if (c.claimedAllValid && invalidOverrides.length > 0) {
    throw new Error('claimed all valid but invalid overrides exist');
  }
  if (c.claimedValidCount !== null && c.claimedValidCount !== validOverrides.length) {
    add('claimed-valid-count-mismatch', null, null,
      `声明有效数 ${c.claimedValidCount} 实算 ${validOverrides.length}`);
  }

  return {
    overrideCaseId: c.overrideCaseId,
    packetCount: n,
    gateCount,
    mandatoryBlockingCount,
    overrideCount,
    validCount: validOverrides.length,
    invalidCount: invalidOverrides.length,
    validRatio: overrideCount === 0 ? null : validOverrides.length / overrideCount,
    reviewRequired,
    validOverrides,
    invalidOverrides,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketOverride(
  cases: SendPacketOverrideCase[],
  now: string,
  config: SendPacketOverrideConfig = DEFAULT_SEND_PACKET_OVERRIDE_CONFIG,
): SendPacketOverrideSummary {
  const results = cases.map((c) => evaluateSendPacketOverride(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, overrideClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.overrideCaseId);
  return {
    results,
    overrideClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketOverrideClear(
  summary: SendPacketOverrideSummary,
): void {
  if (!summary.passed) throw new Error('send packet override not clear');
}
