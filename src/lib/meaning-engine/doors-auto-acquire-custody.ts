// 意义引擎自动化保管口径 · 真接线新功能片 (liudi-new-s5w199-1225, 2026-12-25)
//
// 管"自动化获取的产物抓回来之后在谁手里、交接凭什么、封没封、
// 最后凭什么放行":与溯源链片分工——溯源链管产物从哪来、经哪
// 些阶段走到点火,本片管保管本身:入账接收→保管人持有→交接→
// 巡检→封存/启封→放行,任一时刻只能有一个保管人,保管期间
// 摘要不许变(保管不是变换),没交接记录换人就是断保管。
// - 入账先行:首件须 intake,登记保管人+位置+证据+64 位摘要;
//   重复 intake 逐件点名,不许一物两账。交接 handoff 的
//   from 须等于当前保管人,to 不得等于 from(自交自不算交接),
//   须证据+独立见证(见证人不得是交/接任一方,自证不计数)。
// - 保管不变:任一事件摘要与入账摘要不符、或巡检实查摘要不符,
//   判 compromised 优先一切——保管中被改过,后面全不算数。
//   巡检 check 只许当前保管人做,外人巡检逐件点名 unauthorized;
//   位置没交接就变判 location-drift,搬走没记录同样断保管。
// - 封存纪律:seal 须保管人+封条引用;封存期间交接/放行逐件
//   点名 sealed-violation;unseal 须同一封条+批准引用,封条
//   对不上不许启封。放行 release 须保管人+批准引用+会员开关
//   引用——线是总线接会员系统给用户使用的,没开关不许放行;
//   放行后任何事件逐件点名 after-release,放了就是放了。
// - 时长与间隔:事件时刻只进不退(倒序抛)、不在未来;相邻
//   间隔超上限逐段点名 gap,末件太旧判 stale——旧保管账不撑
//   今天的放行。单人连续保管超上限(可配,未注入不判定)逐人
//   点名 overstay,一个人攥太久本身就是风险。
// - 没放行不冒充闭环:账面干净但还没放行判 held(在管),
//   passed 恒 false;只有干净放行才 complete。覆盖分母未注入
//   恒 null 不垫;声明件数/指纹重算对版;凭证字段直接抛,
//   只记引用不记值。批量同资产双案逐件点名,不双计。
// - 判定分开:篡改 compromised > 越权 unauthorized > 断保管
//   broken-custody > 件数不足 insufficient-data > 太旧 stale >
//   缺件/间隔/超时 incomplete > 在管 held > 放行 complete。
//   门槛全可配,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   releaseAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读保管账不真跑、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进保管账。

export type AutoAcquireCustodyEventKind =
  | 'intake'
  | 'handoff'
  | 'check'
  | 'seal'
  | 'unseal'
  | 'release';

export const AUTO_ACQUIRE_CUSTODY_KINDS: readonly AutoAcquireCustodyEventKind[] = [
  'intake',
  'handoff',
  'check',
  'seal',
  'unseal',
  'release',
];

export interface AutoAcquireCustodyEvent {
  seq: number;
  eventId: string;
  assetId: string;
  kind: AutoAcquireCustodyEventKind;
  actorId: string;
  occurredAt: string;
  /** 产物摘要 64 位十六进制;保管期间恒不变。 */
  digest: string;
  /** 巡检实查摘要;与声明不符判篡改。 */
  observedDigest?: string | null;
  /** 交接交出方;须等于当前保管人。 */
  fromCustodianId?: string | null;
  /** 入账/交接接收方,即新保管人。 */
  toCustodianId?: string | null;
  /** 保管位置引用;没交接不许变。 */
  locationRef?: string | null;
  /** 事件证据引用;缺失逐件点名。 */
  evidenceRef?: string | null;
  /** 独立见证人;交接须有且不得是交/接任一方。 */
  witnessId?: string | null;
  /** 封条引用;seal 登记、unseal 须同号。 */
  sealRef?: string | null;
  /** 启封/放行批准引用。 */
  approvalRef?: string | null;
  /** 放行必填:会员开关引用,没开关不许放行。 */
  membershipSwitchRef?: string | null;
  /** 放行去向引用。 */
  releasedToRef?: string | null;
}

export interface AutoAcquireCustodyCase {
  caseId: string;
  assetId: string;
  applicantId: string;
  events: readonly AutoAcquireCustodyEvent[];
  declaredEventCount?: number | null;
  declaredFingerprint?: string | null;
}

export interface AutoAcquireCustodyConfig {
  enabled?: boolean;
  minEvents?: number;
  maxGapHours?: number;
  staleHours?: number;
  /** 单人连续保管上限小时;未注入不判定。 */
  maxCustodyHours?: number | null;
  /** 交接见证覆盖下限 0..1;未注入不判定。 */
  minWitnessCoverage?: number | null;
  /** 覆盖分母;未注入恒 null 不垫。 */
  expectedEventCount?: number | null;
  now?: string;
}

export type AutoAcquireCustodyVerdict =
  | 'compromised'
  | 'unauthorized'
  | 'broken-custody'
  | 'insufficient-data'
  | 'stale'
  | 'incomplete'
  | 'held'
  | 'complete';

export interface AutoAcquireCustodyResult {
  caseId: string;
  assetId: string;
  verdict: AutoAcquireCustodyVerdict;
  eventCount: number;
  currentCustodianId: string | null;
  custodianCount: number;
  handoffCount: number;
  witnessedHandoffCount: number;
  witnessCoverage: number | null;
  checkCount: number;
  sealed: boolean;
  released: boolean;
  coverage: number | null;
  missingSeqs: number[];
  compromisedEventIds: string[];
  unauthorizedEventIds: string[];
  brokenEventIds: string[];
  duplicateIntakeEventIds: string[];
  selfHandoffEventIds: string[];
  sealedViolationEventIds: string[];
  afterReleaseEventIds: string[];
  locationDriftEventIds: string[];
  missingRefEventIds: string[];
  unwitnessedHandoffIds: string[];
  gapEventIds: string[];
  overstayCustodianIds: string[];
  declaredMismatch: boolean;
  fingerprint: string;
  fingerprintMismatch: boolean;
  releaseAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireCustodySummary {
  caseCount: number;
  verdictCounts: Record<AutoAcquireCustodyVerdict, number>;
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

function assertNoCredentialFields(event: AutoAcquireCustodyEvent): void {
  for (const key of Object.keys(event)) {
    if (CREDENTIAL_KEY_RE.test(key)) {
      throw new Error(`保管事件 ${event.eventId} 含凭证字段 ${key},只记引用不记值`);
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

export function autoAcquireCustodyFingerprint(
  events: readonly AutoAcquireCustodyEvent[],
): string {
  const body = [...events]
    .sort((a, b) => a.seq - b.seq)
    .map((e) => [e.seq, e.eventId, e.kind, e.actorId, e.digest].join('|'))
    .join('\n');
  return fnv1a(body);
}

export function evaluateAutoAcquireCustody(
  input: AutoAcquireCustodyCase,
  config: AutoAcquireCustodyConfig = {},
): AutoAcquireCustodyResult {
  const enabled = config.enabled ?? false;
  const minEvents = config.minEvents ?? 2;
  const maxGapHours = config.maxGapHours ?? 72;
  const staleHours = config.staleHours ?? 168;
  const now = config.now ? parseTime(config.now, 'now') : Date.now();

  if (!Number.isInteger(minEvents) || minEvents < 1) throw new Error('minEvents 须为正整数');
  if (!(maxGapHours > 0) || !(staleHours > 0)) throw new Error('间隔/陈旧门槛须为正数');
  if (config.maxCustodyHours != null && !(config.maxCustodyHours > 0)) {
    throw new Error('maxCustodyHours 须为正数');
  }
  if (
    config.minWitnessCoverage != null &&
    (config.minWitnessCoverage < 0 || config.minWitnessCoverage > 1)
  ) {
    throw new Error('minWitnessCoverage 须在 0..1');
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
    if (!AUTO_ACQUIRE_CUSTODY_KINDS.includes(event.kind)) {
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
  const unauthorizedEventIds: string[] = [];
  const brokenEventIds: string[] = [];
  const duplicateIntakeEventIds: string[] = [];
  const selfHandoffEventIds: string[] = [];
  const sealedViolationEventIds: string[] = [];
  const afterReleaseEventIds: string[] = [];
  const locationDriftEventIds: string[] = [];
  const missingRefEventIds: string[] = [];
  const unwitnessedHandoffIds: string[] = [];
  const gapEventIds: string[] = [];
  const custodians = new Set<string>();
  const custodyStartByCustodian = new Map<string, number>();

  let intakeDigest: string | null = null;
  let currentCustodianId: string | null = null;
  let currentLocationRef: string | null = null;
  let activeSealRef: string | null = null;
  let released = false;
  let handoffCount = 0;
  let witnessedHandoffCount = 0;
  let checkCount = 0;
  let prevTime: number | null = null;
  let custodySince: number | null = null;

  const closeCustodySpan = (custodianId: string | null, endTime: number): void => {
    if (custodianId == null || custodySince == null || config.maxCustodyHours == null) return;
    if ((endTime - custodySince) / 3_600_000 > config.maxCustodyHours) {
      if (!custodyStartByCustodian.has(custodianId)) {
        custodyStartByCustodian.set(custodianId, custodySince);
      }
    }
  };

  events.forEach((event, index) => {
    const occurred = parseTime(event.occurredAt, `事件 ${event.eventId} occurredAt`);
    if (occurred > now) throw new Error(`事件 ${event.eventId} 时刻在未来不采信`);
    if (prevTime != null && occurred < prevTime) {
      throw new Error(`事件 ${event.eventId} 时刻倒序,保管账只进不退`);
    }
    if (prevTime != null && (occurred - prevTime) / 3_600_000 > maxGapHours) {
      gapEventIds.push(event.eventId);
    }
    prevTime = occurred;

    if (released) afterReleaseEventIds.push(event.eventId);
    if (!event.evidenceRef) missingRefEventIds.push(event.eventId);

    if (intakeDigest == null && event.kind === 'intake') {
      intakeDigest = event.digest;
    } else if (intakeDigest != null && event.digest !== intakeDigest) {
      compromisedEventIds.push(event.eventId);
    }
    if (event.observedDigest != null && event.observedDigest !== event.digest) {
      if (!compromisedEventIds.includes(event.eventId)) compromisedEventIds.push(event.eventId);
    }

    if (index === 0 && event.kind !== 'intake') brokenEventIds.push(event.eventId);

    switch (event.kind) {
      case 'intake': {
        if (index !== 0 || currentCustodianId != null) {
          duplicateIntakeEventIds.push(event.eventId);
          break;
        }
        if (!event.toCustodianId || !event.locationRef) {
          missingRefEventIds.push(event.eventId);
        }
        if (event.fromCustodianId != null) brokenEventIds.push(event.eventId);
        currentCustodianId = event.toCustodianId ?? event.actorId;
        currentLocationRef = event.locationRef ?? null;
        custodySince = occurred;
        custodians.add(currentCustodianId);
        break;
      }
      case 'handoff': {
        handoffCount += 1;
        if (activeSealRef != null) sealedViolationEventIds.push(event.eventId);
        if (!event.fromCustodianId || !event.toCustodianId || !event.locationRef) {
          missingRefEventIds.push(event.eventId);
        }
        if (event.fromCustodianId != null && event.fromCustodianId !== currentCustodianId) {
          brokenEventIds.push(event.eventId);
        }
        if (event.actorId !== event.fromCustodianId) unauthorizedEventIds.push(event.eventId);
        if (
          event.fromCustodianId != null &&
          event.toCustodianId != null &&
          event.fromCustodianId === event.toCustodianId
        ) {
          selfHandoffEventIds.push(event.eventId);
        }
        if (
          !event.witnessId ||
          event.witnessId === event.fromCustodianId ||
          event.witnessId === event.toCustodianId
        ) {
          unwitnessedHandoffIds.push(event.eventId);
        } else {
          witnessedHandoffCount += 1;
        }
        if (event.toCustodianId && event.toCustodianId !== currentCustodianId) {
          closeCustodySpan(currentCustodianId, occurred);
          currentCustodianId = event.toCustodianId;
          custodySince = occurred;
          custodians.add(currentCustodianId);
        }
        if (event.locationRef) currentLocationRef = event.locationRef;
        break;
      }
      case 'check': {
        checkCount += 1;
        if (event.actorId !== currentCustodianId) unauthorizedEventIds.push(event.eventId);
        if (event.observedDigest == null) missingRefEventIds.push(event.eventId);
        if (
          event.locationRef != null &&
          currentLocationRef != null &&
          event.locationRef !== currentLocationRef
        ) {
          locationDriftEventIds.push(event.eventId);
        }
        break;
      }
      case 'seal': {
        if (event.actorId !== currentCustodianId) unauthorizedEventIds.push(event.eventId);
        if (!event.sealRef) missingRefEventIds.push(event.eventId);
        if (activeSealRef != null) brokenEventIds.push(event.eventId);
        if (event.sealRef) activeSealRef = event.sealRef;
        break;
      }
      case 'unseal': {
        if (event.actorId !== currentCustodianId) unauthorizedEventIds.push(event.eventId);
        if (!event.sealRef || !event.approvalRef) missingRefEventIds.push(event.eventId);
        if (activeSealRef == null || event.sealRef !== activeSealRef) {
          brokenEventIds.push(event.eventId);
        } else {
          activeSealRef = null;
        }
        break;
      }
      case 'release': {
        if (activeSealRef != null) sealedViolationEventIds.push(event.eventId);
        if (event.actorId !== currentCustodianId) unauthorizedEventIds.push(event.eventId);
        if (!event.approvalRef || !event.membershipSwitchRef || !event.releasedToRef) {
          missingRefEventIds.push(event.eventId);
        }
        closeCustodySpan(currentCustodianId, occurred);
        released = true;
        break;
      }
    }
  });

  if (!released) closeCustodySpan(currentCustodianId, now);
  const overstayCustodianIds = [...custodyStartByCustodian.keys()];

  const witnessCoverage = handoffCount === 0 ? null : witnessedHandoffCount / handoffCount;
  const coverage =
    config.expectedEventCount == null ? null : events.length / config.expectedEventCount;
  const lastEvent = events[events.length - 1];
  const isStale =
    lastEvent != null &&
    !released &&
    (now - parseTime(lastEvent.occurredAt, '末件时刻')) / 3_600_000 > staleHours;
  const witnessShort =
    config.minWitnessCoverage != null &&
    (witnessCoverage == null || witnessCoverage < config.minWitnessCoverage);

  const fingerprint = autoAcquireCustodyFingerprint(events);
  const fingerprintMismatch =
    input.declaredFingerprint != null && input.declaredFingerprint !== fingerprint;
  const declaredMismatch =
    input.declaredEventCount != null && input.declaredEventCount !== events.length;

  const uniqueMissingRefs = [...new Set(missingRefEventIds)];

  let verdict: AutoAcquireCustodyVerdict;
  if (compromisedEventIds.length > 0) verdict = 'compromised';
  else if (unauthorizedEventIds.length > 0) verdict = 'unauthorized';
  else if (
    brokenEventIds.length > 0 ||
    duplicateIntakeEventIds.length > 0 ||
    selfHandoffEventIds.length > 0 ||
    sealedViolationEventIds.length > 0 ||
    afterReleaseEventIds.length > 0 ||
    locationDriftEventIds.length > 0
  ) {
    verdict = 'broken-custody';
  } else if (events.length < minEvents) verdict = 'insufficient-data';
  else if (isStale) verdict = 'stale';
  else if (
    missingSeqs.length > 0 ||
    uniqueMissingRefs.length > 0 ||
    unwitnessedHandoffIds.length > 0 ||
    gapEventIds.length > 0 ||
    overstayCustodianIds.length > 0 ||
    witnessShort ||
    declaredMismatch ||
    fingerprintMismatch
  ) {
    verdict = 'incomplete';
  } else if (!released) verdict = 'held';
  else verdict = 'complete';

  const passed = enabled && verdict === 'complete';
  return {
    caseId: input.caseId,
    assetId: input.assetId,
    verdict,
    eventCount: events.length,
    currentCustodianId,
    custodianCount: custodians.size,
    handoffCount,
    witnessedHandoffCount,
    witnessCoverage,
    checkCount,
    sealed: activeSealRef != null,
    released,
    coverage,
    missingSeqs,
    compromisedEventIds,
    unauthorizedEventIds,
    brokenEventIds,
    duplicateIntakeEventIds,
    selfHandoffEventIds,
    sealedViolationEventIds,
    afterReleaseEventIds,
    locationDriftEventIds,
    missingRefEventIds: uniqueMissingRefs,
    unwitnessedHandoffIds,
    gapEventIds,
    overstayCustodianIds,
    declaredMismatch,
    fingerprint,
    fingerprintMismatch,
    releaseAllowed: passed,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireCustodyPassed(
  input: AutoAcquireCustodyCase,
  config: AutoAcquireCustodyConfig = {},
): AutoAcquireCustodyResult {
  const result = evaluateAutoAcquireCustody(input, config);
  if (!result.passed) {
    throw new Error(
      `保管案 ${input.caseId} 未通过: verdict=${result.verdict}` +
        (config.enabled ? '' : ' (默认关 fail-closed)'),
    );
  }
  return result;
}

export function summarizeAutoAcquireCustody(
  cases: readonly AutoAcquireCustodyCase[],
  config: AutoAcquireCustodyConfig = {},
): AutoAcquireCustodySummary {
  const verdictCounts: Record<AutoAcquireCustodyVerdict, number> = {
    compromised: 0,
    unauthorized: 0,
    'broken-custody': 0,
    'insufficient-data': 0,
    stale: 0,
    incomplete: 0,
    held: 0,
    complete: 0,
  };
  const seenCaseIds = new Set<string>();
  const seenAssetIds = new Set<string>();
  const duplicateAssetIds: string[] = [];
  const passedCaseIds: string[] = [];
  for (const custodyCase of cases) {
    if (seenCaseIds.has(custodyCase.caseId)) {
      throw new Error(`重复 caseId ${custodyCase.caseId} 不双计`);
    }
    seenCaseIds.add(custodyCase.caseId);
    if (seenAssetIds.has(custodyCase.assetId)) {
      if (!duplicateAssetIds.includes(custodyCase.assetId)) {
        duplicateAssetIds.push(custodyCase.assetId);
      }
    }
    seenAssetIds.add(custodyCase.assetId);
    const result = evaluateAutoAcquireCustody(custodyCase, config);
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
