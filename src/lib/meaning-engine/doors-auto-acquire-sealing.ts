// 意义引擎自动化封存口径 · 真接线新功能片 (liudi-new-s5w200-1225, 2026-12-25)
//
// 管"自动化获取的产物封条本身":与保管片分工——保管管产物在谁
// 手里、交接凭什么,本片管封存本身:封条登记→封存期间验封→
// 启封→重封,封条号永不复用,封着被动过必须留痕点名。
// - 封条先行:首件须 apply 登记封条号+封存人+方法引用+证据+
//   64 位摘要+独立见证(见证人不得是封存人,自证不计数);
//   已封着再 apply 逐件点名,不许一物两封。高敏双封:应封
//   数可配注入,封条数不足判 incomplete,不垫判定冒充双封。
// - 封存不变:任一事件摘要与首封摘要不符、或验封实查摘要
//   不符,判 compromised 优先一切。验封 verify 只许在封存
//   期间做,验封人须独立于封存人;验封报封条不完整
//   (sealIntact=false)判 tamper-suspect,封着被动过后面
//   全不算数,不许验完当没事继续启封冒充干净。
// - 启封纪律:unseal 须当前封条号对版+批准引用+成因引用+
//   会员开关引用——线是总线接会员系统给用户使用的,没开关
//   不许启封放行;启封人不得是封存人(封启分离,一个人
//   封了自己开等于没封);没封着启封、封条号对不上逐件
//   点名 broken-seal-chain。启封后无重封的任何事件点名
//   after-open,开了就是开了。
// - 重封有账:启封后重封须上一封条号+成因引用,新封条号
//   不得复用旧号(复用逐件点名,旧封条贴回去冒充没开过
//   是最典型的假封);重封次数封顶可配,超限点名。
// - 封存时长:单封时长上限可配注入,超限判 expired——封
//   太久的旧封不撑今天的干净结论;未注入不判定。事件时刻
//   只进不退(倒序抛)、不在未来;相邻间隔超上限逐段点名
//   gap,末件太旧判 stale。
// - 没干净启封不冒充闭环:封着且验封干净判 sealed(在封),
//   passed 恒 false;只有验封达下限、封条完整、干净启封
//   才 complete。覆盖分母未注入恒 null 不垫;声明件数/指纹
//   重算对版;凭证字段直接抛,只记引用不记值。批量同资产
//   双案逐件点名,不双计。
// - 判定分开:篡改 compromised > 封条破损 tamper-suspect >
//   越权 unauthorized > 断封链 broken-seal-chain > 件数不足
//   insufficient-data > 封存过期 expired > 太旧 stale >
//   缺件/间隔/重封超限 incomplete > 在封 sealed >
//   干净启封 complete。门槛全可配,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   但 openAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读封存账不真跑、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进封存账。

export type AutoAcquireSealingEventKind = 'apply' | 'verify' | 'unseal';

export const AUTO_ACQUIRE_SEALING_KINDS: readonly AutoAcquireSealingEventKind[] = [
  'apply',
  'verify',
  'unseal',
];

export interface AutoAcquireSealingEvent {
  seq: number;
  eventId: string;
  assetId: string;
  kind: AutoAcquireSealingEventKind;
  actorId: string;
  occurredAt: string;
  /** 产物摘要 64 位十六进制;封存期间恒不变。 */
  digest: string;
  /** 验封实查摘要;与声明不符判篡改。 */
  observedDigest?: string | null;
  /** 封条号;apply 登记、unseal 须对版,永不复用。 */
  sealId?: string | null;
  /** 重封时上一封条号;首封恒空。 */
  prevSealId?: string | null;
  /** 封存方法引用;apply 必填。 */
  methodRef?: string | null;
  /** 验封结论:封条是否完整;false 判破损嫌疑。 */
  sealIntact?: boolean | null;
  /** 事件证据引用;缺失逐件点名。 */
  evidenceRef?: string | null;
  /** 独立见证人;apply 须有且不得是封存人。 */
  witnessId?: string | null;
  /** 启封批准引用。 */
  approvalRef?: string | null;
  /** 启封成因/重封成因引用。 */
  reasonRef?: string | null;
  /** 启封必填:会员开关引用,没开关不许启封。 */
  membershipSwitchRef?: string | null;
}

export interface AutoAcquireSealingCase {
  caseId: string;
  assetId: string;
  applicantId: string;
  events: readonly AutoAcquireSealingEvent[];
  declaredEventCount?: number | null;
  declaredFingerprint?: string | null;
}

export interface AutoAcquireSealingConfig {
  enabled?: boolean;
  /** 干净启封前最少验封次数。 */
  minVerifications?: number;
  /** 应封封条数(高敏双封);默认 1。 */
  requiredSeals?: number;
  /** 重封次数封顶;未注入不判定。 */
  maxReseals?: number | null;
  /** 单封时长上限小时;未注入不判定。 */
  maxSealHours?: number | null;
  maxGapHours?: number;
  staleHours?: number;
  /** 覆盖分母;未注入恒 null 不垫。 */
  expectedEventCount?: number | null;
  now?: string;
}

export type AutoAcquireSealingVerdict =
  | 'compromised'
  | 'tamper-suspect'
  | 'unauthorized'
  | 'broken-seal-chain'
  | 'insufficient-data'
  | 'expired'
  | 'stale'
  | 'incomplete'
  | 'sealed'
  | 'complete';

export interface AutoAcquireSealingResult {
  caseId: string;
  assetId: string;
  verdict: AutoAcquireSealingVerdict;
  eventCount: number;
  sealCount: number;
  resealCount: number;
  verifyCount: number;
  intactVerifyCount: number;
  currentlySealed: boolean;
  activeSealIds: string[];
  openedCleanly: boolean;
  coverage: number | null;
  missingSeqs: number[];
  compromisedEventIds: string[];
  tamperSuspectEventIds: string[];
  unauthorizedEventIds: string[];
  brokenEventIds: string[];
  doubleSealEventIds: string[];
  reusedSealEventIds: string[];
  afterOpenEventIds: string[];
  missingRefEventIds: string[];
  unwitnessedSealIds: string[];
  gapEventIds: string[];
  expiredSealIds: string[];
  resealOverLimit: boolean;
  sealsShort: boolean;
  declaredMismatch: boolean;
  fingerprint: string;
  fingerprintMismatch: boolean;
  openAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireSealingSummary {
  caseCount: number;
  verdictCounts: Record<AutoAcquireSealingVerdict, number>;
  duplicateAssetIds: string[];
  passedCaseIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const CREDENTIAL_KEY_RE = /(token|secret|password|passwd|api[_-]?key|credential|private[_-]?key)/i;

function parseTime(value: string, label: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`${label} 不是合法时刻: ${value}`);
  return t;
}

function assertNoCredentialFields(event: AutoAcquireSealingEvent): void {
  for (const key of Object.keys(event)) {
    if (CREDENTIAL_KEY_RE.test(key)) {
      throw new Error(`封存事件 ${event.eventId} 含凭证字段 ${key},只记引用不记值`);
    }
  }
}

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function autoAcquireSealingFingerprint(
  events: readonly AutoAcquireSealingEvent[],
): string {
  const body = [...events]
    .sort((a, b) => a.seq - b.seq)
    .map((e) => [e.seq, e.eventId, e.kind, e.actorId, e.digest, e.sealId ?? ''].join('|'))
    .join('\n');
  return fnv1a(body);
}

export function evaluateAutoAcquireSealing(
  input: AutoAcquireSealingCase,
  config: AutoAcquireSealingConfig = {},
): AutoAcquireSealingResult {
  const enabled = config.enabled ?? false;
  const minVerifications = config.minVerifications ?? 1;
  const requiredSeals = config.requiredSeals ?? 1;
  const maxGapHours = config.maxGapHours ?? 72;
  const staleHours = config.staleHours ?? 168;
  const now = config.now ? parseTime(config.now, 'now') : Date.now();

  if (!Number.isInteger(minVerifications) || minVerifications < 0) {
    throw new Error('minVerifications 须为非负整数');
  }
  if (!Number.isInteger(requiredSeals) || requiredSeals < 1) {
    throw new Error('requiredSeals 须为正整数');
  }
  if (!(maxGapHours > 0) || !(staleHours > 0)) throw new Error('间隔/陈旧门槛须为正数');
  if (config.maxReseals != null && (!Number.isInteger(config.maxReseals) || config.maxReseals < 0)) {
    throw new Error('maxReseals 须为非负整数');
  }
  if (config.maxSealHours != null && !(config.maxSealHours > 0)) {
    throw new Error('maxSealHours 须为正数');
  }
  if (config.expectedEventCount != null && config.expectedEventCount < 1) {
    throw new Error('expectedEventCount 须为正数');
  }

  const events = [...input.events];
  const seenSeq = new Set<number>();
  const seenEventId = new Set<string>();
  for (const event of events) {
    assertNoCredentialFields(event);
    if (event.assetId !== input.assetId) {
      throw new Error(`事件 ${event.eventId} assetId 与案不符`);
    }
    if (!AUTO_ACQUIRE_SEALING_KINDS.includes(event.kind)) {
      throw new Error(`事件 ${event.eventId} 种类不认识: ${event.kind}`);
    }
    if (!DIGEST_RE.test(event.digest)) {
      throw new Error(`事件 ${event.eventId} digest 须 64 位十六进制`);
    }
    if (event.observedDigest != null && !DIGEST_RE.test(event.observedDigest)) {
      throw new Error(`事件 ${event.eventId} observedDigest 须 64 位十六进制`);
    }
    if (seenSeq.has(event.seq)) throw new Error(`重复 seq ${event.seq} 不双计`);
    if (seenEventId.has(event.eventId)) throw new Error(`重复 eventId ${event.eventId} 不双计`);
    seenSeq.add(event.seq);
    seenEventId.add(event.eventId);
  }
  events.sort((a, b) => a.seq - b.seq);

  const missingSeqs: number[] = [];
  if (events.length > 0) {
    for (let seq = events[0].seq; seq <= events[events.length - 1].seq; seq += 1) {
      if (!seenSeq.has(seq)) missingSeqs.push(seq);
    }
  }

  const compromisedEventIds: string[] = [];
  const tamperSuspectEventIds: string[] = [];
  const unauthorizedEventIds: string[] = [];
  const brokenEventIds: string[] = [];
  const doubleSealEventIds: string[] = [];
  const reusedSealEventIds: string[] = [];
  const afterOpenEventIds: string[] = [];
  const missingRefEventIds: string[] = [];
  const unwitnessedSealIds: string[] = [];
  const gapEventIds: string[] = [];
  const expiredSealIds: string[] = [];
  const usedSealIds = new Set<string>();
  const activeSeals = new Map<string, { sealerId: string; appliedAt: number }>();

  let firstDigest: string | null = null;
  let sealCount = 0;
  let resealCount = 0;
  let verifyCount = 0;
  let intactVerifyCount = 0;
  let everOpened = false;
  let openedCleanly = false;
  let lastOpenedSealId: string | null = null;
  let prevTime: number | null = null;

  const closeSealSpan = (sealId: string, endTime: number): void => {
    const seal = activeSeals.get(sealId);
    if (seal == null || config.maxSealHours == null) return;
    if ((endTime - seal.appliedAt) / 3_600_000 > config.maxSealHours) {
      if (!expiredSealIds.includes(sealId)) expiredSealIds.push(sealId);
    }
  };

  events.forEach((event, index) => {
    const occurred = parseTime(event.occurredAt, `事件 ${event.eventId} occurredAt`);
    if (occurred > now) throw new Error(`事件 ${event.eventId} 时刻在未来不采信`);
    if (prevTime != null && occurred < prevTime) {
      throw new Error(`事件 ${event.eventId} 时刻倒序,封存账只进不退`);
    }
    if (prevTime != null && (occurred - prevTime) / 3_600_000 > maxGapHours) {
      gapEventIds.push(event.eventId);
    }
    prevTime = occurred;

    if (!event.evidenceRef) missingRefEventIds.push(event.eventId);

    if (firstDigest == null && event.kind === 'apply') {
      firstDigest = event.digest;
    } else if (firstDigest != null && event.digest !== firstDigest) {
      compromisedEventIds.push(event.eventId);
    }
    if (event.observedDigest != null && event.observedDigest !== event.digest) {
      if (!compromisedEventIds.includes(event.eventId)) compromisedEventIds.push(event.eventId);
    }

    if (index === 0 && event.kind !== 'apply') brokenEventIds.push(event.eventId);
    if (everOpened && activeSeals.size === 0 && event.kind !== 'apply') {
      afterOpenEventIds.push(event.eventId);
    }

    switch (event.kind) {
      case 'apply': {
        if (!event.sealId || !event.methodRef) missingRefEventIds.push(event.eventId);
        if (!event.witnessId || event.witnessId === event.actorId) {
          unwitnessedSealIds.push(event.eventId);
        }
        if (event.sealId && usedSealIds.has(event.sealId)) {
          reusedSealEventIds.push(event.eventId);
        }
        if (activeSeals.size >= requiredSeals) doubleSealEventIds.push(event.eventId);
        if (everOpened && activeSeals.size === 0) {
          resealCount += 1;
          if (!event.prevSealId || event.prevSealId !== lastOpenedSealId || !event.reasonRef) {
            brokenEventIds.push(event.eventId);
          }
          openedCleanly = false;
        } else if (!everOpened && event.prevSealId != null && sealCount === 0) {
          brokenEventIds.push(event.eventId);
        }
        if (event.sealId && !usedSealIds.has(event.sealId)) {
          usedSealIds.add(event.sealId);
          activeSeals.set(event.sealId, { sealerId: event.actorId, appliedAt: occurred });
          sealCount += 1;
        }
        break;
      }
      case 'verify': {
        verifyCount += 1;
        if (activeSeals.size === 0) brokenEventIds.push(event.eventId);
        const sealers = new Set([...activeSeals.values()].map((s) => s.sealerId));
        if (sealers.has(event.actorId)) unauthorizedEventIds.push(event.eventId);
        if (event.observedDigest == null || event.sealIntact == null) {
          missingRefEventIds.push(event.eventId);
        }
        if (event.sealIntact === false) tamperSuspectEventIds.push(event.eventId);
        else if (event.sealIntact === true && activeSeals.size > 0) intactVerifyCount += 1;
        break;
      }
      case 'unseal': {
        if (!event.sealId || !event.approvalRef || !event.reasonRef || !event.membershipSwitchRef) {
          missingRefEventIds.push(event.eventId);
        }
        const seal = event.sealId ? activeSeals.get(event.sealId) : undefined;
        if (seal == null) {
          brokenEventIds.push(event.eventId);
        } else {
          if (event.actorId === seal.sealerId) unauthorizedEventIds.push(event.eventId);
          closeSealSpan(event.sealId as string, occurred);
          activeSeals.delete(event.sealId as string);
          lastOpenedSealId = event.sealId as string;
          if (activeSeals.size === 0) {
            everOpened = true;
            openedCleanly =
              intactVerifyCount >= minVerifications &&
              tamperSuspectEventIds.length === 0 &&
              compromisedEventIds.length === 0;
          }
        }
        break;
      }
    }
  });

  for (const sealId of activeSeals.keys()) closeSealSpan(sealId, now);

  const currentlySealed = activeSeals.size > 0;
  const sealsShort = sealCount > 0 && !everOpened && activeSeals.size < requiredSeals;
  const resealOverLimit = config.maxReseals != null && resealCount > config.maxReseals;
  const coverage =
    config.expectedEventCount == null ? null : events.length / config.expectedEventCount;
  const lastEvent = events[events.length - 1];
  const isStale =
    lastEvent != null &&
    currentlySealed &&
    (now - parseTime(lastEvent.occurredAt, '末件时刻')) / 3_600_000 > staleHours;

  const fingerprint = autoAcquireSealingFingerprint(events);
  const fingerprintMismatch =
    input.declaredFingerprint != null && input.declaredFingerprint !== fingerprint;
  const declaredMismatch =
    input.declaredEventCount != null && input.declaredEventCount !== events.length;
  const uniqueMissingRefs = [...new Set(missingRefEventIds)];

  let verdict: AutoAcquireSealingVerdict;
  if (compromisedEventIds.length > 0) verdict = 'compromised';
  else if (tamperSuspectEventIds.length > 0) verdict = 'tamper-suspect';
  else if (unauthorizedEventIds.length > 0) verdict = 'unauthorized';
  else if (
    brokenEventIds.length > 0 ||
    doubleSealEventIds.length > 0 ||
    reusedSealEventIds.length > 0 ||
    afterOpenEventIds.length > 0
  ) {
    verdict = 'broken-seal-chain';
  } else if (events.length < 2 || sealCount === 0) verdict = 'insufficient-data';
  else if (expiredSealIds.length > 0) verdict = 'expired';
  else if (isStale) verdict = 'stale';
  else if (
    missingSeqs.length > 0 ||
    uniqueMissingRefs.length > 0 ||
    unwitnessedSealIds.length > 0 ||
    gapEventIds.length > 0 ||
    resealOverLimit ||
    sealsShort ||
    declaredMismatch ||
    fingerprintMismatch ||
    (everOpened && !currentlySealed && intactVerifyCount < minVerifications)
  ) {
    verdict = 'incomplete';
  } else if (currentlySealed) verdict = 'sealed';
  else verdict = openedCleanly ? 'complete' : 'incomplete';

  const passed = enabled && verdict === 'complete';
  return {
    caseId: input.caseId,
    assetId: input.assetId,
    verdict,
    eventCount: events.length,
    sealCount,
    resealCount,
    verifyCount,
    intactVerifyCount,
    currentlySealed,
    activeSealIds: [...activeSeals.keys()],
    openedCleanly,
    coverage,
    missingSeqs,
    compromisedEventIds,
    tamperSuspectEventIds,
    unauthorizedEventIds,
    brokenEventIds,
    doubleSealEventIds,
    reusedSealEventIds,
    afterOpenEventIds,
    missingRefEventIds: uniqueMissingRefs,
    unwitnessedSealIds,
    gapEventIds,
    expiredSealIds,
    resealOverLimit,
    sealsShort,
    declaredMismatch,
    fingerprint,
    fingerprintMismatch,
    openAllowed: passed,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireSealingPassed(
  input: AutoAcquireSealingCase,
  config: AutoAcquireSealingConfig = {},
): AutoAcquireSealingResult {
  const result = evaluateAutoAcquireSealing(input, config);
  if (!result.passed) {
    throw new Error(
      `封存案 ${input.caseId} 未通过: verdict=${result.verdict}` +
        (config.enabled ? '' : ' (默认关 fail-closed)'),
    );
  }
  return result;
}

export function summarizeAutoAcquireSealing(
  cases: readonly AutoAcquireSealingCase[],
  config: AutoAcquireSealingConfig = {},
): AutoAcquireSealingSummary {
  const verdictCounts: Record<AutoAcquireSealingVerdict, number> = {
    compromised: 0,
    'tamper-suspect': 0,
    unauthorized: 0,
    'broken-seal-chain': 0,
    'insufficient-data': 0,
    expired: 0,
    stale: 0,
    incomplete: 0,
    sealed: 0,
    complete: 0,
  };
  const seenCaseIds = new Set<string>();
  const seenAssetIds = new Set<string>();
  const duplicateAssetIds: string[] = [];
  const passedCaseIds: string[] = [];
  for (const sealingCase of cases) {
    if (seenCaseIds.has(sealingCase.caseId)) {
      throw new Error(`重复 caseId ${sealingCase.caseId} 不双计`);
    }
    seenCaseIds.add(sealingCase.caseId);
    if (seenAssetIds.has(sealingCase.assetId)) {
      if (!duplicateAssetIds.includes(sealingCase.assetId)) {
        duplicateAssetIds.push(sealingCase.assetId);
      }
    }
    seenAssetIds.add(sealingCase.assetId);
    const result = evaluateAutoAcquireSealing(sealingCase, config);
    verdictCounts[result.verdict] += 1;
    if (result.passed) passedCaseIds.push(result.caseId);
  }
  return {
    caseCount: cases.length,
    verdictCounts,
    duplicateAssetIds,
    passedCaseIds,
    passed:
      cases.length > 0 && duplicateAssetIds.length === 0 && passedCaseIds.length === cases.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
