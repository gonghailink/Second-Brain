// 意义引擎 190 pending 复抓判定 · 窗口/限速/证据
// (liudi-new-s2w88-1225 · 新功能片,停轮刷快照)
// 190=stackexchange-sites:true-read 被官方 api.stackexchange.com
// /2.3/sites?pagesize=3 HTTP400 throttle_violation(error_id 502,
// IP 限流 27472 秒)挡住,checked=3 match=0/3,无 true-chain 文件,
// 注册表 excludedSlots pending 单列,不入批、不双计、不进总览。
// 本片只判「何时许复抓、复抓须带什么证据」,不真抓、不绕限流、
// 不换 IP/不借道、不碰 D1:窗口未到恒 wait-window,限速内重复
// 探针恒 rate-limited,证据缺件恒 evidence-missing 点名。
// 默认关 fail-closed:enabled=false 时判定恒 blocked-default-off,
// assert 恒抛;判定 ready-to-recheck ≠ 已复抓 ≠ match 3/3 ≠
// 已建 true-chain ≠ 已接总览 ≠ 已送达 ≠ 闭环 ≠ 验收。
// delivered=false accepted=false price=null chainClosed=false,
// 真数未翻(delivered=0,chainClosed=0,190 仍 pending)。
import { DOORS_WIRING_GAP_TRIAGE } from './doors-wiring-gap-triage';

export const PENDING190_DOOR_NUMBER = 190;
export const PENDING190_DOOR_ID = 'stackexchange-sites';
/** 官方限流回告秒数(回读件实证,非自设阈值) */
export const PENDING190_THROTTLE_BACKOFF_SECONDS = 27472;
export const PENDING190_THROTTLE_HTTP_STATUS = 400;
export const PENDING190_THROTTLE_ERROR_ID = 502;
export const PENDING190_CHECKED = 3;
export const PENDING190_MATCH_COUNT = 0;
export const PENDING190_REFETCH_BYTES = 141;
export const PENDING190_REFETCH_SHA256 =
  '09da1a72472f33d78b7dfb0e93c94daab5e31baccfa7f6195e0b32a8cf8f3a7b';
/** 复抓限速口径:窗口到期后只许单探针,两次探针最小间隔(秒,可配不写死产品值) */
export const PENDING190_DEFAULT_MIN_PROBE_INTERVAL_SECONDS = 3600;
export const PENDING190_DEFAULT_MAX_PROBES_PER_WINDOW = 1;

export type Pending190RecheckVerdict =
  | 'blocked-default-off'
  | 'wait-window'
  | 'rate-limited'
  | 'evidence-missing'
  | 'ready-to-recheck'
  | 'recheck-evidence-complete-awaiting-true-chain';

export interface Pending190RecheckInput {
  /** 被限流时刻 ISO;窗口=throttledAt+backoffSeconds */
  throttledAt: string;
  /** 判定时刻 ISO */
  now: string;
  backoffSeconds?: number;
  /** 本窗口已发探针数(调用方记账传入,本片不真发) */
  probesUsedInWindow?: number;
  /** 上次探针时刻 ISO,无则 null */
  lastProbeAt?: string | null;
  minProbeIntervalSeconds?: number;
  maxProbesPerWindow?: number;
  evidence?: {
    /** 限流回告证据指针(HTTP400/error502/backoff 原件) */
    throttleEvidenceRef?: string;
    /** 目录卡 sha256,复抓须对同一目录卡 */
    catalogSha256?: string;
    /** 复抓结果证据(探针回来后才有;判定 ready 前不要求) */
    probeResultRef?: string;
    probeHttpStatus?: number;
    probeMatchCount?: number;
    probeChecked?: number;
    probeSha256?: string;
  };
}

export interface Pending190RecheckResult {
  doorNumber: 190;
  doorId: 'stackexchange-sites';
  enabled: boolean;
  verdict: Pending190RecheckVerdict;
  /** 窗口到期时刻 ISO;坏输入抛,不垫时刻 */
  windowEndsAt: string;
  /** 距窗口到期剩余秒;已到期为 0,不报负数冒充提前 */
  secondsUntilWindowEnd: number;
  probesUsedInWindow: number;
  maxProbesPerWindow: number;
  /** 缺件逐项点名,空数组才算证据齐 */
  missingEvidence: string[];
  /** 判定永不授权绕限流/换道复抓 */
  bypassAllowed: false;
  /** 本片不真抓 */
  trueFetch: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`190复抓坏时刻 ${field}: ${value}`);
  return t;
}

function positiveInt(value: number, field: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`190复抓坏数值 ${field}: ${value}`);
  }
  return value;
}

const SHA256_RE = /^[0-9a-f]{64}$/;

/**
 * 190 复抓判定:窗口(限流到期)→限速(单探针/最小间隔)→证据
 * (限流回告+目录卡 sha;探针结果齐且 match 3/3 才到
 * recheck-evidence-complete,仍待建 true-chain,不翻真数)。
 * 顺序钉死:默认关先挡,窗口未到不看限速,限速挡住不看证据齐否
 * 冒充可抓;缺件逐项点名,不垫判定。
 */
export function judgePending190Recheck(
  input: Pending190RecheckInput,
  options: { enabled?: boolean } = {},
): Pending190RecheckResult {
  const enabled = options.enabled ?? false;
  const throttledAt = parseTime(input.throttledAt, 'throttledAt');
  const now = parseTime(input.now, 'now');
  if (now < throttledAt) throw new Error('190复抓判定时刻早于限流时刻');
  const backoffSeconds = positiveInt(
    input.backoffSeconds ?? PENDING190_THROTTLE_BACKOFF_SECONDS,
    'backoffSeconds',
  );
  const minInterval = positiveInt(
    input.minProbeIntervalSeconds ??
      PENDING190_DEFAULT_MIN_PROBE_INTERVAL_SECONDS,
    'minProbeIntervalSeconds',
  );
  const maxProbes = positiveInt(
    input.maxProbesPerWindow ?? PENDING190_DEFAULT_MAX_PROBES_PER_WINDOW,
    'maxProbesPerWindow',
  );
  const probesUsed = input.probesUsedInWindow ?? 0;
  if (!Number.isInteger(probesUsed) || probesUsed < 0) {
    throw new Error(`190复抓坏探针计数: ${probesUsed}`);
  }
  const windowEnd = throttledAt + backoffSeconds * 1000;
  const secondsUntilWindowEnd = Math.max(
    0,
    Math.ceil((windowEnd - now) / 1000),
  );

  const ev = input.evidence ?? {};
  const missingEvidence: string[] = [];
  if (!ev.throttleEvidenceRef?.trim()) missingEvidence.push('throttle-evidence-ref');
  if (!ev.catalogSha256 || !SHA256_RE.test(ev.catalogSha256)) {
    missingEvidence.push('catalog-sha256');
  }
  const probeComplete =
    Boolean(ev.probeResultRef?.trim()) &&
    ev.probeHttpStatus === 200 &&
    ev.probeChecked === PENDING190_CHECKED &&
    ev.probeMatchCount === PENDING190_CHECKED &&
    Boolean(ev.probeSha256 && SHA256_RE.test(ev.probeSha256));

  let verdict: Pending190RecheckVerdict;
  if (!enabled) {
    verdict = 'blocked-default-off';
  } else if (now < windowEnd) {
    verdict = 'wait-window';
  } else if (probesUsed >= maxProbes && !probeComplete) {
    verdict = 'rate-limited';
  } else if (
    input.lastProbeAt &&
    now - parseTime(input.lastProbeAt, 'lastProbeAt') < minInterval * 1000 &&
    !probeComplete
  ) {
    verdict = 'rate-limited';
  } else if (missingEvidence.length > 0) {
    verdict = 'evidence-missing';
  } else if (probeComplete) {
    verdict = 'recheck-evidence-complete-awaiting-true-chain';
  } else {
    verdict = 'ready-to-recheck';
  }

  return {
    doorNumber: PENDING190_DOOR_NUMBER,
    doorId: PENDING190_DOOR_ID,
    enabled,
    verdict,
    windowEndsAt: new Date(windowEnd).toISOString(),
    secondsUntilWindowEnd,
    probesUsedInWindow: probesUsed,
    maxProbesPerWindow: maxProbes,
    missingEvidence,
    bypassAllowed: false,
    trueFetch: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 复抓放行闸:默认关/窗口未到/限速/证据缺件恒抛并点名;
 * 绕限流动作恒抛,不因开关打开而放行。
 */
export function assertPending190RecheckAllowed(
  result: Pending190RecheckResult,
  action: 'recheck' | 'bypass-throttle' = 'recheck',
): void {
  if (action === 'bypass-throttle') {
    throw new Error('190复抓不授权绕限流: stackexchange-sites');
  }
  if (result.verdict !== 'ready-to-recheck') {
    throw new Error(
      `190复抓未放行(${result.verdict}): stackexchange-sites` +
        (result.missingEvidence.length
          ? ` 缺证据 ${result.missingEvidence.join(',')}`
          : '') +
        (result.secondsUntilWindowEnd > 0
          ? ` 窗口剩 ${result.secondsUntilWindowEnd}s`
          : ''),
    );
  }
}

export interface DoorsPending190Recheck {
  kind: 'meaning-engine-doors-pending190-recheck';
  snapshotAt: string;
  enabled: false;
  doorNumber: 190;
  doorId: 'stackexchange-sites';
  state: 'pending-throttled';
  throttle: {
    httpStatus: number;
    errorId: number;
    backoffSeconds: number;
    checked: number;
    matchCount: number;
    refetchBytes: number;
    refetchSha256: string;
    refetchTotalResults: null;
  };
  totals: {
    pendingSlots: number;
    overviewDoors: number;
    unwired: number;
    delivered: 0;
    chainClosed: 0;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

// 快照对分诊实盘:pending 槽恰 1 件且为 190,漂移即抛不冒充对平
const pendingGaps = DOORS_WIRING_GAP_TRIAGE.gaps.filter(
  (g) => g.kind === 'pending',
);
if (
  pendingGaps.length !== 1 ||
  pendingGaps[0].doorNumber !== PENDING190_DOOR_NUMBER
) {
  throw new Error(
    `190 pending 快照漂移: pending槽=${pendingGaps.length} ` +
      `door=${pendingGaps[0]?.doorNumber ?? 'none'}`,
  );
}

export const DOORS_PENDING190_RECHECK: DoorsPending190Recheck = {
  kind: 'meaning-engine-doors-pending190-recheck',
  snapshotAt: '2026-12-25T17:04:00+08:00',
  enabled: false,
  doorNumber: PENDING190_DOOR_NUMBER,
  doorId: PENDING190_DOOR_ID,
  state: 'pending-throttled',
  throttle: {
    httpStatus: PENDING190_THROTTLE_HTTP_STATUS,
    errorId: PENDING190_THROTTLE_ERROR_ID,
    backoffSeconds: PENDING190_THROTTLE_BACKOFF_SECONDS,
    checked: PENDING190_CHECKED,
    matchCount: PENDING190_MATCH_COUNT,
    refetchBytes: PENDING190_REFETCH_BYTES,
    refetchSha256: PENDING190_REFETCH_SHA256,
    refetchTotalResults: null,
  },
  totals: {
    pendingSlots: DOORS_WIRING_GAP_TRIAGE.totals.pendingSlots,
    overviewDoors: DOORS_WIRING_GAP_TRIAGE.totals.overviewDoors,
    unwired: DOORS_WIRING_GAP_TRIAGE.totals.unwired,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
