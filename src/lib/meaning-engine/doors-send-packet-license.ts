// 意义引擎释放包许可口径 · 真接线新功能片 (liudi-new-s3w157-1225, 2026-12-25)
//
// 建在释放包契约片之旁:契约管谁承诺什么、履行没履行,
// 本片管许可本身——谁授权谁、在什么范围内用、能不能转授
// /商用、撤销没撤销,不拿备包冒充已获许可:
// - 授权链铁律:licensor 必须是 bus、licensee 必须是
//   membership(总线接会员系统给用户使用,会员开关不可
//   跳过);bus 直授 user-channel 判 license-route-bypass,
//   未知授权方/被授权方逐件点名。grantRef 缺失判
//   unlicensed-packet,无授权引用不冒充已许可。
// - 范围逐件重算:licensedDoorCount 必须覆盖 packet
//   doorCount,覆盖不足判 license-scope-exceeded 并报差
//   数;licensedDoorCount 未注入(null)判
//   license-scope-uninjected 恒挡,不拿无限范围冒充已授。
//   用途白名单四类 internal-evaluation/membership-delivery/
//   user-ai/audit,未知用途点名;用途表空判 no-licensed-use,
//   空授权不冒充可用。user-ai 用途须 membership-delivery
//   同时在册(用户 AI 权限=用户权限、同一会员开关),单授
//   user-ai 跳过会员判 user-ai-without-membership。
// - 转授与转让: sublicensing/transfer 默认不许,声称允许
//   须 commanderApprovalRef,无批准判
//   sublicense-without-approval / transfer-without-approval
//   恒挡;批准引用在册逐件露出 approvedTransfers 清单,
//   不静默放行。attributionRequired 为真而
//   attributionRef 缺失判 attribution-missing。
// - 商用门:commercialUse 为真而 price 恒 null 判
//   commercial-license-price-null 恒挡——价格未定不许
//   商用许可冒充可售;commercialUse 声称与用途含
//   membership-delivery 不自动等于商用,分账不混。
// - 生效撤销:生效在未来判 license-not-yet-effective,
//   过期判 license-expired,revokedRef 在册判
//   license-revoked 恒挡且触发 cease-use-required(须停
//   用,不静默继续);撤销后仍声称可用(claimedUsable)
//   直接抛。termsVersion>1 须 supersedesRef,无替代引用
//   判 license-amendment-without-supersedes。
// - 条件逐件重算:comparator gte/lte/eq 拿观测对要求
//   重算,未观测不算满足;满足须 evidenceRef+checkedAt
//   (不未来、不早于生效);mandatory 未满足判
//   license-condition-breached 恒挡,可选未满足点名;
//   零 mandatory 判 no-mandatory-license-condition。
//   豁免四件齐(指挥官引用+理由+非自批+未过期)才暂缓
//   可选条件,必备条件豁免只露出 waived、不计满足、
//   违约照记;自批/不齐/过期判 invalid-waiver。
// - 覆盖声明:包数/条件数/满足数/违约数逐数重算,声明
//   满足数对版;满足率分母零恒 null;观察独立、证据/go
//   齐、摘要 64 位十六进制、门数界、空批不通过、
//   packetRef 重复抛、超批恒挡;声称已发出/已送达抛——
//   许可成立不冒充送达。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,licenseClear 恒空、passed 恒 false、断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本许可模型内在册案 0 个,真数未翻。
// 本片只判读释放包许可,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketLicenseConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
}

export const DEFAULT_SEND_PACKET_LICENSE_CONFIG: SendPacketLicenseConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
};

export const SEND_PACKET_LICENSE_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:13:39+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export type SendPacketLicenseUse =
  | 'internal-evaluation' | 'membership-delivery' | 'user-ai' | 'audit';
export type SendPacketLicenseComparator = 'gte' | 'lte' | 'eq';

const KNOWN_USES: ReadonlySet<string> = new Set([
  'internal-evaluation', 'membership-delivery', 'user-ai', 'audit',
]);
const KNOWN_PARTIES: ReadonlySet<string> = new Set(['bus', 'membership', 'user-channel', 'commander']);

export interface SendPacketLicenseCondition {
  conditionId: string;
  mandatory: boolean;
  comparator: SendPacketLicenseComparator;
  requiredValue: number;
  observedValue: number | null;
  checkedAt: string | null;
  evidenceRef: string | null;
  waiverRef: string | null;
  waiverReason: string | null;
  waivedBy: string | null;
  waiverExpiresAt: string | null;
  claimedMet: boolean;
}

export interface SendPacketLicensePacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  licensor: string;
  licensee: string;
  grantRef: string | null;
  licensedDoorCount: number | null;
  licensedUses: string[];
  sublicensingAllowed: boolean;
  transferAllowed: boolean;
  commanderApprovalRef: string | null;
  attributionRequired: boolean;
  attributionRef: string | null;
  commercialUse: boolean;
  effectiveAt: string;
  expiresAt: string | null;
  revokedRef: string | null;
  termsVersion: number;
  supersedesRef: string | null;
  claimedUsable: boolean;
  conditions: SendPacketLicenseCondition[];
}

export interface SendPacketLicenseCase {
  licenseCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketLicensePacket[];
  claimedMetCount: number | null;
  claimedAllMet: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketLicenseFinding {
  code: string;
  packetRef: string | null;
  conditionId: string | null;
  detail: string;
}

export interface SendPacketLicenseResult {
  licenseCaseId: string;
  packetCount: number;
  conditionCount: number;
  mandatoryCount: number;
  optionalCount: number;
  metCount: number;
  mandatoryMetCount: number;
  breachedCount: number;
  waivedCount: number;
  metRatio: number | null;
  breaches: { packetRef: string; conditionId: string; mandatory: boolean }[];
  unmet: { packetRef: string; conditionId: string; mandatory: boolean }[];
  waived: { packetRef: string; conditionId: string; mandatory: boolean }[];
  approvedTransfers: { packetRef: string; kind: 'sublicense' | 'transfer' }[];
  ceaseUseRequired: boolean;
  findings: SendPacketLicenseFinding[];
  clear: boolean;
}

export interface SendPacketLicenseSummary {
  results: SendPacketLicenseResult[];
  licenseClear: string[];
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

function thresholdHeld(cmp: SendPacketLicenseComparator, observed: number, required: number): boolean {
  if (cmp === 'gte') return observed >= required;
  if (cmp === 'lte') return observed <= required;
  return observed === required;
}

export function evaluateSendPacketLicense(
  c: SendPacketLicenseCase,
  now: string,
  config: SendPacketLicenseConfig = DEFAULT_SEND_PACKET_LICENSE_CONFIG,
): SendPacketLicenseResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('license judgement is not sent/delivered');
  }
  const findings: SendPacketLicenseFinding[] = [];
  const add = (code: string, packetRef: string | null, conditionId: string | null, detail: string) =>
    findings.push({ code, packetRef, conditionId, detail });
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

  let conditionCount = 0;
  let mandatoryCount = 0;
  let optionalCount = 0;
  let metCount = 0;
  let mandatoryMetCount = 0;
  const breaches: SendPacketLicenseResult['breaches'] = [];
  const unmet: SendPacketLicenseResult['unmet'] = [];
  const waived: SendPacketLicenseResult['waived'] = [];
  const approvedTransfers: SendPacketLicenseResult['approvedTransfers'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');
    if (!KNOWN_PARTIES.has(p.licensor)) add('unknown-licensor', p.packetRef, null, `授权方 ${p.licensor} 不在白名单`);
    if (!KNOWN_PARTIES.has(p.licensee)) add('unknown-licensee', p.packetRef, null, `被授权方 ${p.licensee} 不在白名单`);
    if (p.licensor !== 'bus') {
      add('licensor-not-bus', p.packetRef, null, `授权方须 bus,实为 ${p.licensor}`);
    }
    if (p.licensee === 'user-channel') {
      add('license-route-bypass', p.packetRef, null, 'bus 直授 user-channel 跳过会员开关恒挡');
    } else if (p.licensee !== 'membership') {
      add('licensee-not-membership', p.packetRef, null, `被授权方须 membership,实为 ${p.licensee}`);
    }
    if (!p.grantRef) add('unlicensed-packet', p.packetRef, null, '授权引用缺失,无授权不冒充已许可');
    if (p.licensedDoorCount === null) {
      add('license-scope-uninjected', p.packetRef, null, '许可门数未注入恒挡,不拿无限范围冒充已授');
    } else if (!Number.isInteger(p.licensedDoorCount) || p.licensedDoorCount < 0) {
      add('bad-licensed-door-count', p.packetRef, null, `许可门数 ${p.licensedDoorCount} 须非负整数`);
    } else if (p.licensedDoorCount < p.doorCount) {
      add('license-scope-exceeded', p.packetRef, null,
        `许可覆盖 ${p.licensedDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - p.licensedDoorCount} 门未授`);
    }
    const useSet = new Set<string>();
    for (const use of p.licensedUses) {
      if (!KNOWN_USES.has(use)) add('unknown-licensed-use', p.packetRef, null, `用途 ${use} 不在白名单`);
      if (useSet.has(use)) add('duplicate-licensed-use', p.packetRef, null, `用途 ${use} 重复登记`);
      useSet.add(use);
    }
    if (p.licensedUses.length === 0) add('no-licensed-use', p.packetRef, null, '用途表空,空授权不冒充可用');
    if (useSet.has('user-ai') && !useSet.has('membership-delivery')) {
      add('user-ai-without-membership', p.packetRef, null, '单授 user-ai 跳过会员交付恒挡,同一会员开关');
    }
    if (p.sublicensingAllowed) {
      if (!p.commanderApprovalRef) {
        add('sublicense-without-approval', p.packetRef, null, '转授须指挥官批准引用,无批准恒挡');
      } else {
        approvedTransfers.push({ packetRef: p.packetRef, kind: 'sublicense' });
      }
    }
    if (p.transferAllowed) {
      if (!p.commanderApprovalRef) {
        add('transfer-without-approval', p.packetRef, null, '转让须指挥官批准引用,无批准恒挡');
      } else {
        approvedTransfers.push({ packetRef: p.packetRef, kind: 'transfer' });
      }
    }
    if (p.attributionRequired && !p.attributionRef) {
      add('attribution-missing', p.packetRef, null, '须署名而署名引用缺失');
    }
    if (p.commercialUse) {
      add('commercial-license-price-null', p.packetRef, null, 'price 恒 null,商用许可恒挡不冒充可售');
    }
    const effectiveMs = parseTime(p.effectiveAt);
    if (effectiveMs === null) add('bad-effective-at', p.packetRef, null, '生效时刻坏');
    else if (effectiveMs > nowMs) add('license-not-yet-effective', p.packetRef, null, '许可尚未生效');
    const expiresMs = parseTime(p.expiresAt);
    if (p.expiresAt !== null && expiresMs === null) add('bad-license-expires-at', p.packetRef, null, '许可过期时刻坏');
    else if (expiresMs !== null && expiresMs <= nowMs) {
      add('license-expired', p.packetRef, null, '许可已过期,过期授权不冒充现行许可');
    }
    if (p.revokedRef !== null) {
      if (p.claimedUsable) throw new Error('claimed usable but license revoked');
      add('license-revoked', p.packetRef, null, '许可已撤销恒挡');
      add('cease-use-required', p.packetRef, null, '撤销后须停用,不静默继续');
    }
    if (!Number.isInteger(p.termsVersion) || p.termsVersion < 1) {
      add('bad-terms-version', p.packetRef, null, `条款版本 ${p.termsVersion} 须正整数`);
    } else if (p.termsVersion > 1 && !p.supersedesRef) {
      add('license-amendment-without-supersedes', p.packetRef, null, '修订版须带被替代版引用,不许悄悄换版');
    } else if (p.termsVersion === 1 && p.supersedesRef) {
      add('supersedes-on-first-terms', p.packetRef, null, '首版带替代引用,账目不清逐件点名');
    }
    const mandatoryHere = p.conditions.filter((e) => e.mandatory).length;
    if (mandatoryHere === 0) {
      add('no-mandatory-license-condition', p.packetRef, null, '零必备条件,表不冒充许可');
    }
    const seenId = new Set<string>();
    for (const e of p.conditions) {
      conditionCount++;
      const findingStart = findings.length;
      if (e.mandatory) mandatoryCount++; else optionalCount++;
      let ok = true;
      if (seenId.has(e.conditionId)) { add('duplicate-condition', p.packetRef, e.conditionId, '同一条件重复登记'); ok = false; }
      seenId.add(e.conditionId);
      if (!Number.isFinite(e.requiredValue)) { add('bad-required-value', p.packetRef, e.conditionId, '要求值须有限数'); ok = false; }
      if (e.observedValue === null) {
        add('condition-unobserved', p.packetRef, e.conditionId, '条件未观测不算满足');
        ok = false;
      } else if (!Number.isFinite(e.observedValue)) {
        add('bad-observed-value', p.packetRef, e.conditionId, '观测值须有限数');
        ok = false;
      } else if (Number.isFinite(e.requiredValue) && !thresholdHeld(e.comparator, e.observedValue, e.requiredValue)) {
        add('condition-threshold-unmet', p.packetRef, e.conditionId,
          `观测 ${e.observedValue} 未达 ${e.comparator} ${e.requiredValue}`);
        ok = false;
      }
      if (!e.evidenceRef) { add('condition-no-evidence', p.packetRef, e.conditionId, '满足须证据引用'); ok = false; }
      const checkedMs = parseTime(e.checkedAt);
      if (e.checkedAt === null || checkedMs === null) {
        add('condition-unchecked-at', p.packetRef, e.conditionId, '无检查时刻不计满足');
        ok = false;
      } else {
        if (checkedMs > nowMs) { add('condition-checked-in-future', p.packetRef, e.conditionId, '检查时刻在未来'); ok = false; }
        if (effectiveMs !== null && checkedMs < effectiveMs) {
          add('condition-checked-before-effective', p.packetRef, e.conditionId, '检查早于许可生效,旧账不算本许可');
          ok = false;
        }
      }
      if (e.claimedMet !== ok) {
        add('claimed-met-mismatch', p.packetRef, e.conditionId, `声明满足=${e.claimedMet} 重算=${ok}`);
      }
      if (ok) {
        metCount++;
        if (e.mandatory) mandatoryMetCount++;
        if (e.waiverRef !== null) {
          add('waiver-on-met-condition', p.packetRef, e.conditionId, '已满足条件挂豁免,账目不清逐件点名');
        }
      } else {
        const waiverExpiresMs = parseTime(e.waiverExpiresAt);
        const waiverValid = e.waiverRef !== null && e.waiverReason !== null && e.waivedBy !== null
          && e.waivedBy !== c.preparedBy
          && (e.waiverExpiresAt === null || (waiverExpiresMs !== null && waiverExpiresMs > nowMs));
        if (waiverValid && !e.mandatory) {
          findings.splice(findingStart);
          waived.push({ packetRef: p.packetRef, conditionId: e.conditionId, mandatory: false });
        } else if (waiverValid && e.mandatory) {
          waived.push({ packetRef: p.packetRef, conditionId: e.conditionId, mandatory: true });
          breaches.push({ packetRef: p.packetRef, conditionId: e.conditionId, mandatory: true });
          unmet.push({ packetRef: p.packetRef, conditionId: e.conditionId, mandatory: true });
          add('license-condition-breached', p.packetRef, e.conditionId, '必备条件未满足恒挡,豁免只露出不擦违约');
        } else {
          if (e.waiverRef !== null || e.waiverReason !== null || e.waivedBy !== null) {
            add('invalid-waiver', p.packetRef, e.conditionId, '豁免须指挥官引用+理由+非自批+未过期,缺一不暂缓');
          }
          breaches.push({ packetRef: p.packetRef, conditionId: e.conditionId, mandatory: e.mandatory });
          unmet.push({ packetRef: p.packetRef, conditionId: e.conditionId, mandatory: e.mandatory });
          if (e.mandatory) {
            add('license-condition-breached', p.packetRef, e.conditionId, '必备条件未满足恒挡');
          } else {
            add('optional-condition-unmet', p.packetRef, e.conditionId, '可选条件未满足逐件点名');
          }
        }
      }
    }
  }

  if (c.claimedAllMet && unmet.length > 0) {
    throw new Error('claimed all met but unmet conditions exist');
  }
  if (c.claimedMetCount !== null && c.claimedMetCount !== metCount) {
    add('claimed-met-count-mismatch', null, null, `声明满足数 ${c.claimedMetCount} 实算 ${metCount}`);
  }

  return {
    licenseCaseId: c.licenseCaseId,
    packetCount: n,
    conditionCount,
    mandatoryCount,
    optionalCount,
    metCount,
    mandatoryMetCount,
    breachedCount: breaches.length,
    waivedCount: waived.length,
    metRatio: conditionCount === 0 ? null : metCount / conditionCount,
    breaches,
    unmet,
    waived,
    approvedTransfers,
    ceaseUseRequired: findings.some((f) => f.code === 'cease-use-required'),
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketLicense(
  cases: SendPacketLicenseCase[],
  now: string,
  config: SendPacketLicenseConfig = DEFAULT_SEND_PACKET_LICENSE_CONFIG,
): SendPacketLicenseSummary {
  const results = cases.map((c) => evaluateSendPacketLicense(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, licenseClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.licenseCaseId);
  return {
    results,
    licenseClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketLicenseClear(
  summary: SendPacketLicenseSummary,
): void {
  if (!summary.passed) throw new Error('send packet license not clear');
}
