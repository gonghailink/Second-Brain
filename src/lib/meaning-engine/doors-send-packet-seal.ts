// 意义引擎释放包封条口径 · 真接线新功能片 (liudi-new-s3w168-1225, 2026-12-25)
//
// 建在释放包保管/交接/水印/核验片之旁:保管管包在谁手里,
// 交接管责任怎样转移,水印管包上留什么标记,核验管内容
// 对不对,本片管封条本身——谁封的、封的哪一版包、巡检
// 有没有断、破封有没有授权、重封有没有接上旧封:
// - 封印人铁律:只许 membership/commander 施封与授权破封;
//   bus 施封判 bus-cannot-seal(总线只运送不封印),user/
//   user-ai 施封判 sealer-not-privileged,封印权不下放 AI;
//   施封人是备包人判 self-seal,自己备自己封不冒充独立封印;
//   未知施封人类型点名。
// - 摘要绑定铁律:封条 sealedDigest 须与包摘要全等,对不上
//   判 seal-digest-mismatch,封的是另一版包不采信;封条
//   自身 sealDigest 须 64 位十六进制,坏形点名;无封条
//   记录判 no-seal-record,现封状态未知不冒充已封。
// - 巡检铁律:巡检时刻须不早于施封、逐次不倒退,倒退判
//   inspection-out-of-order;巡检摘要与包摘要不全等判
//   inspection-digest-mismatch,巡检时包已变不冒充完好;
//   巡检间隔上限注入才判 inspection-gap,未注入只登记
//   间隔不判定;末次巡检距今超注入上限判 seal-uninspected,
//   久未巡检不冒充现行完好。
// - 破封铁律:破封须授权引用与授权人,无引用判
//   unauthorized-unseal 恒挡;授权人只许 membership/
//   commander,bus/user/user-ai 授权判
//   unseal-authorizer-not-privileged;破封人是施封人且无
//   第二授权人判 self-unseal;声称封条完好而实报破封
//   直接抛,破封后声称现封完好抛。
// - 重封铁律:重封须引用被破的旧封,无引用判
//   reseal-without-prior,引用不存在的封判
//   reseal-prior-unknown;旧封未破就重封判
//   reseal-while-intact,完好封上再封不冒充续封;重封
//   摘要须与包摘要全等;封条序号 seq 须 1..n 连续,
//   缺号/重号点名,封条链断了不冒充全程封存。
// - 范围铁律:sealDoorCount 未注入恒挡,不拿无限范围冒充
//   全包封存;覆盖不足判 seal-scope-exceeded 并报差数。
//   用途白名单四类,只为 user-ai 封存无 membership-
//   delivery 判 user-ai-without-membership(同一会员开关)。
// - 时效:施封早于备包判 sealed-before-prepared;封条
//   过期/撤销逐件点名,撤销后声称有效抛;封条年龄上限
//   注入才判 seal-stale,未注入不垫门槛。
// - 现封状态重算:末封未破=sealed-intact,已授权破封=
//   opened-authorized,未授权破封=broken-unauthorized,
//   无记录=null;声明 claimedSealState 对版。
// - 覆盖声明:包数/封条数/有效数逐数重算,声明有效数
//   对版;有效率分母零恒 null;观察独立、证据/go 齐、
//   摘要 64 位十六进制、门数界、空批不通过、packetRef/
//   sealId 重复抛、超批恒挡;声称已发出/已送达抛——
//   封条完好不冒充已发出更不冒充送达。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,sealClear 恒空、passed 恒 false、断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本封条模型内在册案 0 个,真数未翻。
// 本片只判读释放包封条,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketSealConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  maxInspectionGapSeconds: number | null;
  maxUninspectedSeconds: number | null;
  maxSealAgeSeconds: number | null;
}

export const DEFAULT_SEND_PACKET_SEAL_CONFIG: SendPacketSealConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxInspectionGapSeconds: null,
  maxUninspectedSeconds: null,
  maxSealAgeSeconds: null,
};

export const SEND_PACKET_SEAL_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:29:22+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

const KNOWN_SEALERS: ReadonlySet<string> = new Set([
  'membership', 'bus', 'commander', 'user', 'user-ai',
]);
const ALLOWED_SEALERS: ReadonlySet<string> = new Set(['membership', 'commander']);
const KNOWN_PURPOSES: ReadonlySet<string> = new Set([
  'membership-delivery', 'user-ai', 'audit', 'internal-evaluation',
]);

export interface SendPacketSealInspection {
  inspectedAt: string;
  inspectedDigest: string;
  inspectorRef: string;
}

export interface SendPacketSealRecord {
  sealId: string;
  seq: number;
  sealer: string;
  sealerRef: string;
  sealedAt: string;
  sealedDigest: string;
  sealDigest: string;
  sealDoorCount: number | null;
  purposes: string[];
  inspections: SendPacketSealInspection[];
  brokenAt: string | null;
  unsealAuthorizationRef: string | null;
  unsealAuthorizer: string | null;
  unsealAuthorizerRef: string | null;
  secondAuthorizerRef: string | null;
  brokenByRef: string | null;
  priorSealId: string | null;
  expiresAt: string | null;
  revokedRef: string | null;
  claimedIntact: boolean;
  claimedValid: boolean;
}

export interface SendPacketSealPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  seals: SendPacketSealRecord[];
  claimedSealState: string | null;
}

export interface SendPacketSealCase {
  sealCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketSealPacket[];
  claimedValidCount: number | null;
  claimedAllValid: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketSealFinding {
  code: string;
  packetRef: string | null;
  sealId: string | null;
  detail: string;
}

export interface SendPacketSealResult {
  sealCaseId: string;
  packetCount: number;
  sealCount: number;
  validCount: number;
  invalidCount: number;
  validRatio: number | null;
  inspectionGaps: { packetRef: string; sealId: string; gapSeconds: number }[];
  sealStates: { packetRef: string; state: string | null }[];
  validSeals: { packetRef: string; sealId: string }[];
  invalidSeals: { packetRef: string; sealId: string }[];
  findings: SendPacketSealFinding[];
  clear: boolean;
}

export interface SendPacketSealSummary {
  results: SendPacketSealResult[];
  sealClear: string[];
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

export function evaluateSendPacketSeal(
  c: SendPacketSealCase,
  now: string,
  config: SendPacketSealConfig = DEFAULT_SEND_PACKET_SEAL_CONFIG,
): SendPacketSealResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('seal judgement is not sent/delivered');
  }
  const findings: SendPacketSealFinding[] = [];
  const add = (code: string, packetRef: string | null, sealId: string | null, detail: string) =>
    findings.push({ code, packetRef, sealId, detail });
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('bad now');
  const packets = c.packets;
  const n = packets.length;
  const seenPacket = new Set<string>();
  const seenSeal = new Set<string>();
  for (const p of packets) {
    if (seenPacket.has(p.packetRef)) throw new Error(`duplicate packetRef ${p.packetRef}`);
    seenPacket.add(p.packetRef);
    for (const s of p.seals) {
      if (seenSeal.has(s.sealId)) throw new Error(`duplicate sealId ${s.sealId}`);
      seenSeal.add(s.sealId);
    }
  }
  if (n === 0) add('empty-batch', null, null, '空批恒不通过');
  if (n > config.maxBatchPackets) add('batch-too-large', null, null, `单批 ${n} 超上限 ${config.maxBatchPackets} 须分批`);
  if (!c.evidenceRef) add('missing-evidence', null, null, '观察证据缺失');
  if (!c.goDecisionRef) add('missing-go-ref', null, null, '上游 go 引用缺失');
  if (c.observedBy === c.preparedBy) add('self-observed', null, null, '观察人不得是备包人');
  const observedMs = parseTime(c.observedAt);
  if (observedMs === null || observedMs > nowMs) add('bad-observed-at', null, null, '观察时刻坏或在未来');

  let sealCount = 0;
  const validSeals: SendPacketSealResult['validSeals'] = [];
  const invalidSeals: SendPacketSealResult['invalidSeals'] = [];
  const inspectionGaps: SendPacketSealResult['inspectionGaps'] = [];
  const sealStates: SendPacketSealResult['sealStates'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');

    if (p.seals.length === 0) {
      add('no-seal-record', p.packetRef, null, '无封条记录,现封状态未知不冒充已封');
      sealStates.push({ packetRef: p.packetRef, state: null });
      if (p.claimedSealState !== null) {
        add('claimed-seal-state-mismatch', p.packetRef, null,
          `声明现封状态 ${p.claimedSealState} 而封条记录为空`);
      }
      continue;
    }

    const byId = new Map(p.seals.map((s) => [s.sealId, s]));
    const seqs = p.seals.map((s) => s.seq).sort((a, b) => a - b);
    for (let i = 0; i < seqs.length; i++) {
      if (seqs[i] !== i + 1) {
        add(seqs[i] <= i ? 'seq-duplicate' : 'seq-gap', p.packetRef, null,
          `封条序号应为 1..${seqs.length} 连续,实得 ${seqs.join(',')},封条链断了不冒充全程封存`);
        break;
      }
    }

    for (const s of p.seals) {
      sealCount++;
      let valid = true;
      const fail = (code: string, detail: string) => { add(code, p.packetRef, s.sealId, detail); valid = false; };

      if (!KNOWN_SEALERS.has(s.sealer)) {
        fail('unknown-sealer', `施封人类型 ${s.sealer} 不在白名单`);
      } else if (s.sealer === 'bus') {
        fail('bus-cannot-seal', '总线只运送不封印,施封须 membership/commander');
      } else if (!ALLOWED_SEALERS.has(s.sealer)) {
        fail('sealer-not-privileged', `施封人 ${s.sealer} 无封印权,封印权不下放 AI 不甩给用户`);
      }
      if (s.sealerRef === c.preparedBy) {
        fail('self-seal', '施封人是备包人,自己备自己封不冒充独立封印');
      }

      const sealedMs = parseTime(s.sealedAt);
      if (sealedMs === null) fail('bad-sealed-at', '施封时刻坏');
      else {
        if (sealedMs > nowMs) fail('sealed-in-future', '施封时刻在未来');
        if (preparedMs !== null && sealedMs < preparedMs) {
          fail('sealed-before-prepared', '施封早于备包,封的不是这一包');
        }
        if (config.maxSealAgeSeconds !== null && s.brokenAt === null) {
          const ageSeconds = (nowMs - sealedMs) / 1000;
          if (ageSeconds > config.maxSealAgeSeconds) {
            fail('seal-stale', `封条年龄 ${ageSeconds} 秒超上限 ${config.maxSealAgeSeconds} 秒须重新核验`);
          }
        }
      }

      if (!DIGEST_RE.test(s.sealedDigest)) {
        fail('bad-sealed-digest', '封存摘要须 64 位十六进制');
      } else if (s.sealedDigest !== p.packetDigest) {
        fail('seal-digest-mismatch', '封存摘要与包摘要不全等,封的是另一版包不采信');
      }
      if (!DIGEST_RE.test(s.sealDigest)) fail('bad-seal-digest', '封条自身摘要须 64 位十六进制');

      let prevInspectionMs: number | null = sealedMs;
      let lastInspectionMs: number | null = null;
      for (const insp of s.inspections) {
        const inspMs = parseTime(insp.inspectedAt);
        if (inspMs === null) { fail('bad-inspected-at', '巡检时刻坏'); continue; }
        if (inspMs > nowMs) fail('inspected-in-future', '巡检时刻在未来');
        if (prevInspectionMs !== null && inspMs < prevInspectionMs) {
          fail('inspection-out-of-order', '巡检时刻倒退,巡检链对不上');
        } else if (prevInspectionMs !== null) {
          const gapSeconds = (inspMs - prevInspectionMs) / 1000;
          inspectionGaps.push({ packetRef: p.packetRef, sealId: s.sealId, gapSeconds });
          if (config.maxInspectionGapSeconds !== null && gapSeconds > config.maxInspectionGapSeconds) {
            fail('inspection-gap', `巡检间隔 ${gapSeconds} 秒超上限 ${config.maxInspectionGapSeconds} 秒,空档期封条状态未知`);
          }
        }
        if (!DIGEST_RE.test(insp.inspectedDigest)) {
          fail('bad-inspected-digest', '巡检摘要须 64 位十六进制');
        } else if (insp.inspectedDigest !== p.packetDigest) {
          fail('inspection-digest-mismatch', '巡检摘要与包摘要不全等,巡检时包已变不冒充完好');
        }
        if (!insp.inspectorRef) fail('inspection-no-inspector', '巡检人缺失,无名巡检不采信');
        prevInspectionMs = inspMs;
        lastInspectionMs = inspMs;
      }
      if (config.maxUninspectedSeconds !== null && s.brokenAt === null) {
        const sinceMs = lastInspectionMs ?? sealedMs;
        if (sinceMs !== null && (nowMs - sinceMs) / 1000 > config.maxUninspectedSeconds) {
          fail('seal-uninspected',
            `距末次巡检 ${(nowMs - sinceMs) / 1000} 秒超上限 ${config.maxUninspectedSeconds} 秒,久未巡检不冒充现行完好`);
        }
      }

      if (s.brokenAt !== null) {
        if (s.claimedIntact) throw new Error('claimed seal intact but seal broken');
        const brokenMs = parseTime(s.brokenAt);
        if (brokenMs === null) fail('bad-broken-at', '破封时刻坏');
        else {
          if (brokenMs > nowMs) fail('broken-in-future', '破封时刻在未来');
          if (sealedMs !== null && brokenMs < sealedMs) fail('broken-before-sealed', '破封早于施封,时刻对不上');
        }
        if (!s.unsealAuthorizationRef) {
          fail('unauthorized-unseal', '破封无授权引用恒挡,无授权破封不冒充正常开启');
        }
        if (s.unsealAuthorizer === null || !ALLOWED_SEALERS.has(s.unsealAuthorizer)) {
          fail('unseal-authorizer-not-privileged',
            `破封授权人 ${s.unsealAuthorizer} 无授权权,只许 membership/commander`);
        }
        if (s.brokenByRef === null) fail('unseal-no-actor', '破封人缺失,无名破封不采信');
        else if (s.brokenByRef === s.sealerRef && !s.secondAuthorizerRef) {
          fail('self-unseal', '破封人是施封人且无第二授权人,自己封自己开不冒充授权开启');
        }
      } else if (!s.claimedIntact) {
        fail('claimed-broken-but-intact', '实报未破而声明已破,声明与实报对不上');
      }

      if (s.seq > 1) {
        if (!s.priorSealId) {
          fail('reseal-without-prior', '重封无旧封引用,接不上旧封不冒充续封');
        } else {
          const prior = byId.get(s.priorSealId);
          if (!prior) fail('reseal-prior-unknown', `重封引用的旧封 ${s.priorSealId} 不存在`);
          else if (prior.brokenAt === null) {
            fail('reseal-while-intact', '旧封未破就重封,完好封上再封不冒充续封');
          } else if (sealedMs !== null) {
            const priorBrokenMs = parseTime(prior.brokenAt);
            if (priorBrokenMs !== null && sealedMs < priorBrokenMs) {
              fail('resealed-before-prior-broken', '重封早于旧封破封,时刻对不上');
            }
          }
        }
      } else if (s.priorSealId !== null) {
        fail('first-seal-with-prior', '首封带旧封引用,封条链起点对不上');
      }

      if (s.sealDoorCount === null) {
        fail('seal-scope-uninjected', '封存范围门数未注入恒挡,不拿无限范围冒充全包封存');
      } else if (!Number.isInteger(s.sealDoorCount) || s.sealDoorCount < 0) {
        fail('bad-seal-door-count', `封存门数 ${s.sealDoorCount} 须非负整数`);
      } else if (s.sealDoorCount < p.doorCount) {
        fail('seal-scope-exceeded',
          `封存覆盖 ${s.sealDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - s.sealDoorCount} 门未封存`);
      }
      if (s.purposes.length === 0) fail('no-purpose', '封存用途空,不冒充可用');
      for (const purpose of s.purposes) {
        if (!KNOWN_PURPOSES.has(purpose)) fail('unknown-purpose', `用途 ${purpose} 不在白名单`);
      }
      if (s.purposes.includes('user-ai') && !s.purposes.includes('membership-delivery')) {
        fail('user-ai-without-membership', '只为 user-ai 封存无 membership-delivery,同一会员开关不另设一套');
      }

      const expiresMs = parseTime(s.expiresAt);
      if (s.expiresAt !== null && expiresMs === null) fail('bad-expires-at', '过期时刻坏');
      else if (expiresMs !== null && expiresMs <= nowMs && s.brokenAt === null) {
        fail('seal-expired', '封条已过期,过期封条不冒充现行封存');
      }
      if (s.revokedRef !== null) {
        if (s.claimedValid) throw new Error('claimed valid but seal revoked');
        fail('seal-revoked', '封条已撤销恒挡,撤销后不冒充现行封存');
      }

      if (s.claimedValid !== valid) {
        add('claimed-valid-mismatch', p.packetRef, s.sealId,
          `声明有效=${s.claimedValid} 重算=${valid}`);
      }
      if (valid) validSeals.push({ packetRef: p.packetRef, sealId: s.sealId });
      else invalidSeals.push({ packetRef: p.packetRef, sealId: s.sealId });
    }

    const last = [...p.seals].sort((a, b) => a.seq - b.seq)[p.seals.length - 1];
    let state: string;
    if (last.brokenAt === null) state = 'sealed-intact';
    else if (last.unsealAuthorizationRef && last.unsealAuthorizer !== null
      && ALLOWED_SEALERS.has(last.unsealAuthorizer)) state = 'opened-authorized';
    else state = 'broken-unauthorized';
    if (state !== 'sealed-intact' && p.claimedSealState === 'sealed-intact') {
      throw new Error('claimed sealed-intact but last seal broken');
    }
    sealStates.push({ packetRef: p.packetRef, state });
    if (p.claimedSealState !== state) {
      add('claimed-seal-state-mismatch', p.packetRef, last.sealId,
        `声明现封状态 ${p.claimedSealState} 重算 ${state}`);
    }
  }

  if (c.claimedAllValid && invalidSeals.length > 0) {
    throw new Error('claimed all valid but invalid seals exist');
  }
  if (c.claimedValidCount !== null && c.claimedValidCount !== validSeals.length) {
    add('claimed-valid-count-mismatch', null, null,
      `声明有效数 ${c.claimedValidCount} 实算 ${validSeals.length}`);
  }

  return {
    sealCaseId: c.sealCaseId,
    packetCount: n,
    sealCount,
    validCount: validSeals.length,
    invalidCount: invalidSeals.length,
    validRatio: sealCount === 0 ? null : validSeals.length / sealCount,
    inspectionGaps,
    sealStates,
    validSeals,
    invalidSeals,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketSeal(
  cases: SendPacketSealCase[],
  now: string,
  config: SendPacketSealConfig = DEFAULT_SEND_PACKET_SEAL_CONFIG,
): SendPacketSealSummary {
  const results = cases.map((c) => evaluateSendPacketSeal(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, sealClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.sealCaseId);
  return {
    results,
    sealClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketSealClear(
  summary: SendPacketSealSummary,
): void {
  if (!summary.passed) throw new Error('send packet seal not clear');
}
