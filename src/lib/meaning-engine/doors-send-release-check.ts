// 意义引擎送判释放检查口径 · 真接线新功能片 (liudi-new-s3w90-1225, 2026-12-25)
//
// 建在各送判单片之上:窗口片管开窗、D1 护栏片管用量双线、容量片管预算、
// 单门验证片管首发验证、期望 sha 片管对版、总线会员闸管资格——本片管
// 真发出释放前最后一张总检查单:八项必查逐项点名,缺一不释放:
// - 八项必查固定清单:总线会员闸 / gw 写门 / 批次窗口 / D1 护栏 /
//   容量计划 / 单门验证 / 期望 sha 对版 / 指挥官批准。每项须报
//   pass/fail/unknown 三态 + evidenceRef + checkedAt;清单里没报的项
//   按 missing-check 点名挡下,不默认通过;重复报项直接抛不双计;
//   清单外多报的项列 unexpectedChecks 点名,不冒充必查项凑数。
// - unknown 恒挡:不知道就说不知道,unknown 与 fail 同样挡释放并逐项
//   点名,不拿其余七项全过掩盖一项未知;fail 逐项点名不垫 pass。
// - 证据必填且须新鲜:pass 项缺 evidenceRef 列 missing-evidence 挡下
//   (自报通过无证据不采信);checkedAt 过期(默认 >360 分钟,可配)
//   列 stale-check 挡下,不拿旧检查垫释放;未来时刻直接抛。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判定照常出数,
//   releasable 恒 false、释放断言抛并逐项点名挡因。八项全 pass 且
//   开关开才 releasable;释放检查过 ≠ 已真发出 ≠ 已送达 ≠ 闭环。
// - 实盘快照(2026-12-25):208 门 ready 待送、D1 日读 86.2% 预警档、
//   gw 写门默认关、delivered=0 chainClosed=0,释放检查恒不通过,真数未翻。
// 本片只判读检查单,不真发出、不碰 D1、不改任何单片状态;
// delivered=false accepted=false price=null chainClosed=false。

export const SEND_RELEASE_REQUIRED_CHECKS = [
  'bus-membership-gate',
  'gw-write-gate',
  'batch-window',
  'd1-guard',
  'capacity-plan',
  'single-verify',
  'expected-sha',
  'commander-approval',
] as const;

export type SendReleaseCheckId = (typeof SEND_RELEASE_REQUIRED_CHECKS)[number];

export type SendReleaseCheckStatus = 'pass' | 'fail' | 'unknown';

export interface SendReleaseCheckItem {
  checkId: string;
  status: SendReleaseCheckStatus;
  /** 该项判定证据指针;pass 项必填,缺证据不采信。 */
  evidenceRef?: string | null;
  /** 该项检查时刻 ISO。 */
  checkedAt: string;
}

export interface SendReleaseCheckConfig {
  /** 释放开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 检查结果最大年龄(分钟),超龄挡释放,可配不写死。 */
  maxCheckAgeMinutes: number;
}

export const DEFAULT_SEND_RELEASE_CHECK_CONFIG: SendReleaseCheckConfig = {
  enabled: false,
  maxCheckAgeMinutes: 360,
};

/** 释放检查快照(2026-12-25 17:11 CST):208 门 ready,D1 86.2% 预警,gw 写门关,不可释放,真数未翻。 */
export const SEND_RELEASE_CHECK_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:11:00+08:00',
  readyDoors: 208,
  requiredChecks: 8,
  d1DailyReadRatio: 0.862,
  gwWriteGateEnabled: false,
  releasable: false,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendReleaseCheckInput {
  checks: readonly SendReleaseCheckItem[];
  /** 判定时刻 ISO。 */
  now: string;
}

export interface SendReleaseCheckVerdict {
  kind: 'meaning-engine-doors-send-release-check';
  releasable: boolean;
  /** 挡因逐项点名(带 checkId 前缀);releasable 时为空。 */
  blockReasons: string[];
  /** 已 pass 的必查项。 */
  passedChecks: SendReleaseCheckId[];
  /** fail 的必查项逐项点名。 */
  failedChecks: SendReleaseCheckId[];
  /** unknown 的必查项逐项点名。 */
  unknownChecks: SendReleaseCheckId[];
  /** 清单里没报的必查项逐项点名。 */
  missingChecks: SendReleaseCheckId[];
  /** 清单外多报的项逐项点名,不凑数。 */
  unexpectedChecks: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`release-check ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`release-check ${what} invalid time`);
  return t;
}

/**
 * 释放前总检查:八项必查逐项过三态、证据、新鲜度,缺项/未知/失败/无证据/
 * 过期任一挡下即 releasable=false 并逐项点名,不拿多数通过掩盖单项挡因。
 */
export function evaluateSendReleaseCheck(
  input: SendReleaseCheckInput,
  config: Partial<SendReleaseCheckConfig> = {},
): SendReleaseCheckVerdict {
  const cfg: SendReleaseCheckConfig = { ...DEFAULT_SEND_RELEASE_CHECK_CONFIG, ...config };
  if (!(cfg.maxCheckAgeMinutes > 0)) {
    throw new Error('release-check check age config invalid');
  }
  if (!Array.isArray(input?.checks)) throw new Error('release-check checks required');
  const now = parseTime(input.now, 'now');

  const required = new Set<string>(SEND_RELEASE_REQUIRED_CHECKS);
  const seen = new Set<string>();
  const byId = new Map<string, SendReleaseCheckItem>();
  const unexpectedChecks: string[] = [];
  for (const item of input.checks) {
    if (typeof item?.checkId !== 'string' || item.checkId.trim() === '') {
      throw new Error('release-check checkId required');
    }
    if (seen.has(item.checkId)) throw new Error(`release-check duplicate check: ${item.checkId}`);
    seen.add(item.checkId);
    if (item.status !== 'pass' && item.status !== 'fail' && item.status !== 'unknown') {
      throw new Error(`release-check status invalid: ${item.checkId}`);
    }
    const checkedAt = parseTime(item.checkedAt, `checkedAt ${item.checkId}`);
    if (checkedAt > now) throw new Error(`release-check checkedAt in future: ${item.checkId}`);
    if (!required.has(item.checkId)) {
      unexpectedChecks.push(item.checkId);
      continue;
    }
    byId.set(item.checkId, item);
  }

  const blockReasons: string[] = [];
  if (!cfg.enabled) blockReasons.push('disabled');

  const passedChecks: SendReleaseCheckId[] = [];
  const failedChecks: SendReleaseCheckId[] = [];
  const unknownChecks: SendReleaseCheckId[] = [];
  const missingChecks: SendReleaseCheckId[] = [];

  for (const checkId of SEND_RELEASE_REQUIRED_CHECKS) {
    const item = byId.get(checkId);
    if (!item) {
      missingChecks.push(checkId);
      blockReasons.push(`missing-check:${checkId}`);
      continue;
    }
    if (item.status === 'fail') {
      failedChecks.push(checkId);
      blockReasons.push(`check-failed:${checkId}`);
      continue;
    }
    if (item.status === 'unknown') {
      unknownChecks.push(checkId);
      blockReasons.push(`check-unknown:${checkId}`);
      continue;
    }
    // status === 'pass':证据与新鲜度不过不采信,不进 passedChecks。
    let ok = true;
    if (typeof item.evidenceRef !== 'string' || item.evidenceRef.trim() === '') {
      blockReasons.push(`missing-evidence:${checkId}`);
      ok = false;
    }
    if (now - Date.parse(item.checkedAt) > cfg.maxCheckAgeMinutes * 60_000) {
      blockReasons.push(`stale-check:${checkId}`);
      ok = false;
    }
    if (ok) passedChecks.push(checkId);
  }

  return {
    kind: 'meaning-engine-doors-send-release-check',
    releasable: blockReasons.length === 0,
    blockReasons,
    passedChecks,
    failedChecks,
    unknownChecks,
    missingChecks,
    unexpectedChecks,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 释放断言:不可释放直接抛并逐项列挡因,不发出。 */
export function assertSendReleasable(verdict: SendReleaseCheckVerdict): void {
  if (!verdict.releasable) {
    throw new Error(
      `send release check blocked: ${verdict.blockReasons.join(', ')}`
      + ` (passed ${verdict.passedChecks.length}/${SEND_RELEASE_REQUIRED_CHECKS.length})`,
    );
  }
}
