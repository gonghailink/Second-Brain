// 意义引擎释放包例外口径 · 真接线新功能片 (liudi-new-s3w162-1225, 2026-12-25)
//
// 建在释放包豁免/同意/授权片之旁:豁免管哪条可选要求被
// 免掉,同意管接收方本人点没点头,授权管谁批这一包,本片
// 管例外本身——哪处偏离标准流程被谁因什么触发事件、带
// 什么补偿与回滚、限几次限多久批准了,例外有没有偷偷变成
// 永久规则:
// - 必备铁律:mandatory 标准偏离恒挡,挂了例外也挡并点名
//   mandatory-standard-excepted——必备标准就是必备,例外
//   只对可选标准偏离有效,例外不冒充已合规。
// - 不可例外类别铁律:membership-switch/consent/
//   authorization/credential/legal/safety/payment 七类
//   恒不可例外,挂例外判 non-exceptable-category——会员
//   开关、同意、授权、凭证、法律、安全、付款不是例外
//   能绕的门。可例外类别白名单五类 documentation/
//   timing/format/sampling/naming,未知类别点名。
// - 批准方铁律:只许 membership/commander 批准例外;bus
//   批准判 bus-cannot-except(总线只验票不自批例外),
//   user/user-ai 批准判 exception-approver-not-
//   privileged(例外权不下放用户更不下放 AI);批准人是
//   备包人判 self-exception,自己给自己开后门不采信。
//   续期例外(renewedFromRef 非空)只许 commander 批准,
//   否则判 renewal-not-commander——例外续期不许悄悄
//   滚动成常态。
// - 触发与回滚铁律:triggerRef 缺失判 exception-no-
//   trigger,无触发事件的例外是无因偏离不采信;reasonRef
//   缺失判 exception-no-reason;compensatingControlRef
//   缺失判 no-compensating-control,裸例外不冒充风险已
//   管住;rollbackRef 缺失判 no-rollback-plan——例外用
//   完须有回滚到标准流程的路,无回滚例外不采信。
// - 绑定铁律:exceptionRef 缺失判 no-exception;例外摘要
//   须与包摘要全等,对不上判 digest-mismatch,拿旧包
//   例外套新包不采信;exceptedDoorCount 未注入恒挡,不
//   拿无限范围冒充已批准,覆盖不足判 exception-scope-
//   exceeded 并报差数;用途白名单四类,只例外 user-ai
//   无 membership-delivery 判 user-ai-without-
//   membership(同一会员开关)。
// - 限时限次铁律:expiresAt 缺失判 perpetual-exception
//   ——例外恒须到期,无到期例外就是偷改规则;有效时长超
//   maxExceptionDurationSeconds 注入才判 exception-
//   too-long,未注入只登记不判定;maxUses 未注入恒挡不
//   拿无限次冒充已批准,usedCount 达上限判 exception-
//   exhausted、超上限判 exception-overused;已使用而
//   reviewRef 缺失判 post-review-missing——例外用过须
//   复盘,无复盘不冒充已闭环。
// - 覆盖逐件重算:每处可选标准偏离须有恰一份现行有效
//   例外覆盖,无覆盖判 uncovered-deviation;同一偏离多
//   份有效例外只算一份点名 duplicate-exception;例外
//   指向不存在的偏离判 exception-unknown-deviation;
//   例外类别与偏离类别不符判 category-mismatch;同包
//   同类别有效例外数超 maxSameCategoryExceptions 注入
//   才判 exception-recurrence——同类例外反复出现是
//   标准本身该改,不是继续批例外,未注入只登记。
// - 时效撤销:批准在未来/未生效/过期/已撤销逐件点名,
//   撤销后仍声称有效直接抛;现行有效逐件重算,声明
//   claimedValid 对版。
// - 覆盖声明:包数/偏离数/例外数/有效数逐数重算,声明
//   有效数对版;有效率分母零恒 null;观察独立、证据/go
//   齐、摘要 64 位十六进制、门数界、空批不通过、
//   packetRef/exceptionId/deviationId 重复抛、超批恒
//   挡;声称已发出/已送达抛——有例外不冒充已发出更不
//   冒充送达,例外不冒充标准已满足。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,exceptionClear 恒空、passed 恒 false、
//   断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本例外模型内在册案 0 个,真数未翻。
// 本片只判读释放包例外,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketExceptionConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  maxExceptionDurationSeconds: number | null;
  maxSameCategoryExceptions: number | null;
}

export const DEFAULT_SEND_PACKET_EXCEPTION_CONFIG: SendPacketExceptionConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxExceptionDurationSeconds: null,
  maxSameCategoryExceptions: null,
};

export const SEND_PACKET_EXCEPTION_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:20:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

const EXCEPTABLE_CATEGORIES: ReadonlySet<string> = new Set([
  'documentation', 'timing', 'format', 'sampling', 'naming',
]);
const NON_EXCEPTABLE_CATEGORIES: ReadonlySet<string> = new Set([
  'membership-switch', 'consent', 'authorization', 'credential',
  'legal', 'safety', 'payment',
]);
const KNOWN_APPROVERS: ReadonlySet<string> = new Set([
  'membership', 'commander', 'bus', 'user', 'user-ai',
]);
const KNOWN_PURPOSES: ReadonlySet<string> = new Set([
  'membership-delivery', 'user-ai', 'audit', 'internal-evaluation',
]);

export interface SendPacketExceptionDeviation {
  deviationId: string;
  category: string;
  mandatory: boolean;
}

export interface SendPacketExceptionGrant {
  exceptionId: string;
  exceptionRef: string | null;
  deviationId: string;
  category: string;
  approver: string;
  approverRef: string;
  triggerRef: string | null;
  reasonRef: string | null;
  compensatingControlRef: string | null;
  rollbackRef: string | null;
  renewedFromRef: string | null;
  exceptedDigest: string;
  exceptedDoorCount: number | null;
  purposes: string[];
  approvedAt: string;
  effectiveAt: string;
  expiresAt: string | null;
  maxUses: number | null;
  usedCount: number;
  reviewRef: string | null;
  revokedRef: string | null;
  claimedValid: boolean;
}

export interface SendPacketExceptionPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  deviations: SendPacketExceptionDeviation[];
  exceptions: SendPacketExceptionGrant[];
}

export interface SendPacketExceptionCase {
  exceptionCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketExceptionPacket[];
  claimedValidCount: number | null;
  claimedAllValid: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketExceptionFinding {
  code: string;
  packetRef: string | null;
  exceptionId: string | null;
  detail: string;
}

export interface SendPacketExceptionResult {
  exceptionCaseId: string;
  packetCount: number;
  deviationCount: number;
  mandatoryDeviationCount: number;
  exceptionCount: number;
  validCount: number;
  invalidCount: number;
  validRatio: number | null;
  validExceptions: { packetRef: string; exceptionId: string; deviationId: string }[];
  invalidExceptions: { packetRef: string; exceptionId: string; deviationId: string }[];
  findings: SendPacketExceptionFinding[];
  clear: boolean;
}

export interface SendPacketExceptionSummary {
  results: SendPacketExceptionResult[];
  exceptionClear: string[];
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

export function evaluateSendPacketException(
  c: SendPacketExceptionCase,
  now: string,
  config: SendPacketExceptionConfig = DEFAULT_SEND_PACKET_EXCEPTION_CONFIG,
): SendPacketExceptionResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('exception judgement is not sent/delivered');
  }
  const findings: SendPacketExceptionFinding[] = [];
  const add = (code: string, packetRef: string | null, exceptionId: string | null, detail: string) =>
    findings.push({ code, packetRef, exceptionId, detail });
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

  let deviationCount = 0;
  let mandatoryDeviationCount = 0;
  let exceptionCount = 0;
  const validExceptions: SendPacketExceptionResult['validExceptions'] = [];
  const invalidExceptions: SendPacketExceptionResult['invalidExceptions'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');

    const deviations = new Map<string, SendPacketExceptionDeviation>();
    for (const d of p.deviations) {
      deviationCount++;
      if (deviations.has(d.deviationId)) throw new Error(`duplicate deviationId ${d.deviationId}`);
      deviations.set(d.deviationId, d);
      if (d.mandatory) {
        mandatoryDeviationCount++;
        add('mandatory-deviation', p.packetRef, null,
          `必备标准偏离 ${d.deviationId}(${d.category})恒挡,例外不冒充已合规`);
      }
      if (NON_EXCEPTABLE_CATEGORIES.has(d.category)) {
        add('non-exceptable-deviation', p.packetRef, null,
          `偏离 ${d.deviationId} 类别 ${d.category} 恒不可例外,须真合规`);
      } else if (!EXCEPTABLE_CATEGORIES.has(d.category)) {
        add('unknown-deviation-category', p.packetRef, null,
          `偏离 ${d.deviationId} 类别 ${d.category} 不在白名单`);
      }
    }

    const seenException = new Set<string>();
    const validHere: SendPacketExceptionGrant[] = [];
    for (const g of p.exceptions) {
      exceptionCount++;
      if (seenException.has(g.exceptionId)) throw new Error(`duplicate exceptionId ${g.exceptionId}`);
      seenException.add(g.exceptionId);
      let valid = true;
      if (!g.exceptionRef) {
        add('no-exception', p.packetRef, g.exceptionId, '例外引用缺失,无例外不冒充已批准偏离');
        valid = false;
      }
      const dev = deviations.get(g.deviationId);
      if (!dev) {
        add('exception-unknown-deviation', p.packetRef, g.exceptionId,
          `例外指向不存在的偏离 ${g.deviationId}`);
        valid = false;
      } else {
        if (dev.mandatory) {
          add('mandatory-standard-excepted', p.packetRef, g.exceptionId,
            `必备标准偏离 ${g.deviationId} 被挂例外恒挡,必备就是必备`);
          valid = false;
        }
        if (g.category !== dev.category) {
          add('category-mismatch', p.packetRef, g.exceptionId,
            `例外类别 ${g.category} 与偏离类别 ${dev.category} 不符`);
          valid = false;
        }
      }
      if (NON_EXCEPTABLE_CATEGORIES.has(g.category)) {
        add('non-exceptable-category', p.packetRef, g.exceptionId,
          `类别 ${g.category} 恒不可例外,会员开关/同意/授权/凭证/法律/安全/付款不是例外能绕的门`);
        valid = false;
      } else if (!EXCEPTABLE_CATEGORIES.has(g.category)) {
        add('unknown-exception-category', p.packetRef, g.exceptionId, `例外类别 ${g.category} 不在白名单`);
        valid = false;
      }
      if (!KNOWN_APPROVERS.has(g.approver)) {
        add('unknown-approver', p.packetRef, g.exceptionId, `批准方 ${g.approver} 不在白名单`);
        valid = false;
      } else if (g.approver === 'bus') {
        add('bus-cannot-except', p.packetRef, g.exceptionId, '总线只验票不自批例外');
        valid = false;
      } else if (g.approver === 'user' || g.approver === 'user-ai') {
        add('exception-approver-not-privileged', p.packetRef, g.exceptionId,
          `批准方 ${g.approver} 无例外权,例外权不下放用户更不下放 AI`);
        valid = false;
      }
      if (g.renewedFromRef !== null && g.approver !== 'commander') {
        add('renewal-not-commander', p.packetRef, g.exceptionId,
          '续期例外只许指挥官批准,例外续期不许悄悄滚动成常态');
        valid = false;
      }
      if (g.approverRef === c.preparedBy) {
        add('self-exception', p.packetRef, g.exceptionId, '批准人是备包人,自己给自己开后门不采信');
        valid = false;
      }
      if (!g.triggerRef) {
        add('exception-no-trigger', p.packetRef, g.exceptionId, '触发事件引用缺失,无因偏离不采信');
        valid = false;
      }
      if (!g.reasonRef) {
        add('exception-no-reason', p.packetRef, g.exceptionId, '例外理由引用缺失,无理由例外不采信');
        valid = false;
      }
      if (!g.compensatingControlRef) {
        add('no-compensating-control', p.packetRef, g.exceptionId,
          '补偿控制引用缺失,裸例外不冒充风险已管住');
        valid = false;
      }
      if (!g.rollbackRef) {
        add('no-rollback-plan', p.packetRef, g.exceptionId,
          '回滚引用缺失,例外用完须有回滚到标准流程的路');
        valid = false;
      }
      if (!DIGEST_RE.test(g.exceptedDigest)) {
        add('bad-excepted-digest', p.packetRef, g.exceptionId, '例外摘要须 64 位十六进制');
        valid = false;
      } else if (g.exceptedDigest !== p.packetDigest) {
        add('digest-mismatch', p.packetRef, g.exceptionId, '例外摘要与包摘要不全等,旧包例外不冒充新包例外');
        valid = false;
      }
      if (g.exceptedDoorCount === null) {
        add('exception-scope-uninjected', p.packetRef, g.exceptionId, '例外范围门数未注入恒挡,不拿无限范围冒充已批准');
        valid = false;
      } else if (!Number.isInteger(g.exceptedDoorCount) || g.exceptedDoorCount < 0) {
        add('bad-excepted-door-count', p.packetRef, g.exceptionId, `例外门数 ${g.exceptedDoorCount} 须非负整数`);
        valid = false;
      } else if (g.exceptedDoorCount < p.doorCount) {
        add('exception-scope-exceeded', p.packetRef, g.exceptionId,
          `例外覆盖 ${g.exceptedDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - g.exceptedDoorCount} 门未批准`);
        valid = false;
      }
      if (g.purposes.length === 0) {
        add('no-purpose', p.packetRef, g.exceptionId, '例外用途空,不冒充可用');
        valid = false;
      }
      for (const purpose of g.purposes) {
        if (!KNOWN_PURPOSES.has(purpose)) {
          add('unknown-purpose', p.packetRef, g.exceptionId, `用途 ${purpose} 不在白名单`);
          valid = false;
        }
      }
      if (g.purposes.includes('user-ai') && !g.purposes.includes('membership-delivery')) {
        add('user-ai-without-membership', p.packetRef, g.exceptionId,
          '只例外 user-ai 无 membership-delivery,同一会员开关不另设一套');
        valid = false;
      }
      const approvedMs = parseTime(g.approvedAt);
      if (approvedMs === null) { add('bad-approved-at', p.packetRef, g.exceptionId, '批准时刻坏'); valid = false; }
      else if (approvedMs > nowMs) { add('approved-in-future', p.packetRef, g.exceptionId, '批准时刻在未来'); valid = false; }
      const effectiveMs = parseTime(g.effectiveAt);
      if (effectiveMs === null) { add('bad-effective-at', p.packetRef, g.exceptionId, '生效时刻坏'); valid = false; }
      else if (effectiveMs > nowMs) {
        add('exception-not-yet-effective', p.packetRef, g.exceptionId, '例外尚未生效');
        valid = false;
      }
      if (g.expiresAt === null) {
        add('perpetual-exception', p.packetRef, g.exceptionId,
          '例外无到期恒挡,无到期例外就是偷改规则');
        valid = false;
      }
      const expiresMs = parseTime(g.expiresAt);
      if (g.expiresAt !== null && expiresMs === null) {
        add('bad-expires-at', p.packetRef, g.exceptionId, '过期时刻坏'); valid = false;
      } else if (expiresMs !== null && expiresMs <= nowMs) {
        add('exception-expired', p.packetRef, g.exceptionId, '例外已过期,过期例外不冒充现行例外');
        valid = false;
      }
      if (config.maxExceptionDurationSeconds !== null && effectiveMs !== null && expiresMs !== null) {
        const durationSeconds = (expiresMs - effectiveMs) / 1000;
        if (durationSeconds > config.maxExceptionDurationSeconds) {
          add('exception-too-long', p.packetRef, g.exceptionId,
            `例外时长 ${durationSeconds} 秒超上限 ${config.maxExceptionDurationSeconds} 秒须缩短或改标准`);
          valid = false;
        }
      }
      if (g.maxUses === null) {
        add('exception-uses-uninjected', p.packetRef, g.exceptionId, '例外次数上限未注入恒挡,不拿无限次冒充已批准');
        valid = false;
      } else if (!Number.isInteger(g.maxUses) || g.maxUses < 1) {
        add('bad-max-uses', p.packetRef, g.exceptionId, `次数上限 ${g.maxUses} 须正整数`);
        valid = false;
      }
      if (!Number.isInteger(g.usedCount) || g.usedCount < 0) {
        add('bad-used-count', p.packetRef, g.exceptionId, `已用次数 ${g.usedCount} 须非负整数`);
        valid = false;
      } else if (g.maxUses !== null && Number.isInteger(g.maxUses) && g.maxUses >= 1) {
        if (g.usedCount > g.maxUses) {
          add('exception-overused', p.packetRef, g.exceptionId,
            `已用 ${g.usedCount} 次超上限 ${g.maxUses} 次,超次使用不冒充已批准`);
          valid = false;
        } else if (g.usedCount === g.maxUses) {
          add('exception-exhausted', p.packetRef, g.exceptionId,
            `已用 ${g.usedCount} 次达上限 ${g.maxUses} 次,例外已耗尽须重新批准`);
          valid = false;
        }
      }
      if (Number.isInteger(g.usedCount) && g.usedCount > 0 && !g.reviewRef) {
        add('post-review-missing', p.packetRef, g.exceptionId,
          '例外已使用而复盘引用缺失,无复盘不冒充已闭环');
        valid = false;
      }
      if (g.revokedRef !== null) {
        if (g.claimedValid) throw new Error('claimed valid but exception revoked');
        add('exception-revoked', p.packetRef, g.exceptionId, '例外已撤销恒挡,撤销后不冒充现行例外');
        valid = false;
      }
      if (g.claimedValid !== valid) {
        add('claimed-valid-mismatch', p.packetRef, g.exceptionId, `声明有效=${g.claimedValid} 重算=${valid}`);
      }
      if (valid) {
        validHere.push(g);
        validExceptions.push({ packetRef: p.packetRef, exceptionId: g.exceptionId, deviationId: g.deviationId });
      } else {
        invalidExceptions.push({ packetRef: p.packetRef, exceptionId: g.exceptionId, deviationId: g.deviationId });
      }
    }

    const covered = new Map<string, number>();
    for (const g of validHere) covered.set(g.deviationId, (covered.get(g.deviationId) ?? 0) + 1);
    for (const [devId, count] of covered) {
      if (count > 1) {
        add('duplicate-exception', p.packetRef, null, `偏离 ${devId} 有效例外 ${count} 份只算一份`);
      }
    }
    if (config.maxSameCategoryExceptions !== null) {
      const byCategory = new Map<string, number>();
      for (const g of validHere) byCategory.set(g.category, (byCategory.get(g.category) ?? 0) + 1);
      for (const [category, count] of byCategory) {
        if (count > config.maxSameCategoryExceptions) {
          add('exception-recurrence', p.packetRef, null,
            `类别 ${category} 有效例外 ${count} 份超上限 ${config.maxSameCategoryExceptions} 份,同类例外反复出现是标准本身该改`);
        }
      }
    }
    for (const d of p.deviations) {
      if (!d.mandatory && EXCEPTABLE_CATEGORIES.has(d.category) && !covered.has(d.deviationId)) {
        add('uncovered-deviation', p.packetRef, null,
          `可选标准偏离 ${d.deviationId}(${d.category})无现行有效例外覆盖`);
      }
    }
  }

  if (c.claimedAllValid && invalidExceptions.length > 0) {
    throw new Error('claimed all valid but invalid exceptions exist');
  }
  if (c.claimedValidCount !== null && c.claimedValidCount !== validExceptions.length) {
    add('claimed-valid-count-mismatch', null, null,
      `声明有效数 ${c.claimedValidCount} 实算 ${validExceptions.length}`);
  }

  return {
    exceptionCaseId: c.exceptionCaseId,
    packetCount: n,
    deviationCount,
    mandatoryDeviationCount,
    exceptionCount,
    validCount: validExceptions.length,
    invalidCount: invalidExceptions.length,
    validRatio: exceptionCount === 0 ? null : validExceptions.length / exceptionCount,
    validExceptions,
    invalidExceptions,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketException(
  cases: SendPacketExceptionCase[],
  now: string,
  config: SendPacketExceptionConfig = DEFAULT_SEND_PACKET_EXCEPTION_CONFIG,
): SendPacketExceptionSummary {
  const results = cases.map((c) => evaluateSendPacketException(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, exceptionClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.exceptionCaseId);
  return {
    results,
    exceptionClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketExceptionClear(
  summary: SendPacketExceptionSummary,
): void {
  if (!summary.passed) throw new Error('send packet exception not clear');
}
