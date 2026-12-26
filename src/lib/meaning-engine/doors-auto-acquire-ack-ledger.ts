// 数据源自动化获取确认台账口径 · 新功能片(liudi-new-s5w163-1225)
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收,增源只改队列)
//
// 本片只建确认台账口径模型(纯函数判定),不真跑、不真发提醒、不碰 D1、不推仓:
// - 分工:偏差提醒片管「攒到什么程度报 warn/critical」,升级提醒片管「报了
//   没人确认随时间升级到谁」;本片管「确认这件事本身的账」——谁在何时凭什么
//   证据确认了哪件偏差指纹,确认是否还在有效期内,续确认/撤销如何留痕。
// - 只追加不改写:台账条目逐条登记 ackId/指纹/确认人席位/确认时刻/证据指针,
//   同 ackId 重复登记直接抛不双计;撤销是新条目(revoked)不是删旧账,撤销须
//   带证据且指向已存在的确认,无指向/指向不存在的撤销直接抛。
// - 确认不销偏差:确认只冻结催促与升级,偏差仍未销、仍进未销计数;销账归
//   偏差验收片,本片不出现 resolved 状态冒充闭环。确认覆盖率再高 passed
//   也只代表台账账清,不代表偏差已修复。
// - 确认会过期:有效期 ackValidMinutes 可配不写死(默认 1440=一天只是口径
//   起点),恰到有效期即过期;过期确认逐指纹点名,须续确认(新条目)才恢复
//   冻结,不拿旧确认永久压住。同一指纹以最新一条未撤销确认判有效性,
//   历史确认次数如实报,不掩盖反复确认。
// - 未确认逐件点名:调用方给出当前未销偏差指纹清单,无确认/确认过期/确认
//   已撤销三类分列点名,不合并成一个「未确认」掩盖原因;台账里有确认但
//   不在未销清单的指纹单列 orphanAcks(偏差或已销或清单漏报),不冒充覆盖。
// - 证据与时刻硬门:每条确认/撤销证据指针必填,无证据不采信直接抛;确认
//   时刻不得在观测之后、不得早于该指纹首次提醒(给了 firstAlertedAt 时核),
//   条目乱序输入按时刻排账照常判,同指纹同刻两条确认直接抛不猜先后。
// - 空账不通过:未销清单为空恒不通过(没登记偏差不等于无偏差);未销非空
//   且全部有有效确认、台账无孤儿确认,账才算清。
// - 默认关 fail-closed(enabled 默认 false):关着只读判账照常出数,
//   ledgerClean/passed 恒 false、断言直接抛,不自动确认或真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   偏差三处(parser-compat/official-gate-registry/disconnected-pending)
//   未闭合,220/221/222 为指挥官报数未独立核验,不进台账冒充实测。

export type AutoAcquireAckSeat = 'maintainers' | 'commander' | 'helmsman';

export interface AutoAcquireAckEntry {
  ackId: string;
  /** 偏差指纹,与提醒片/升级片同一指纹原样回传。 */
  fingerprint: string;
  ackedBy: AutoAcquireAckSeat;
  ackedAt: string;
  /** 确认/撤销证据指针必填,无证据不采信。 */
  evidenceRef: string;
  kind: 'ack' | 'revoked';
  /** kind=revoked 时必填:指向被撤销的确认 ackId。 */
  revokesAckId?: string;
}

export interface AutoAcquireAckLedgerInput {
  observedAt: string;
  /** 观测证据指针必填,无证据不判账。 */
  evidenceRef: string;
  /** 当前未销偏差指纹清单;为空恒不通过。 */
  openFingerprints: string[];
  /** 各指纹首次提醒时刻(给了才核确认不得早于首次提醒)。 */
  firstAlertedAtByFingerprint?: Record<string, string>;
  entries: AutoAcquireAckEntry[];
  /** 确认有效分钟数,可配不写死;默认 1440 只是口径起点非定版。 */
  ackValidMinutes?: number;
  /** 默认关 fail-closed;关着时 ledgerClean/passed 恒 false。 */
  enabled?: boolean;
}

export interface AutoAcquireAckFingerprintState {
  fingerprint: string;
  status: 'acked-active' | 'acked-expired' | 'ack-revoked' | 'never-acked';
  /** 历史确认条数(含已过期/已撤销指向的确认),如实报不掩盖反复确认。 */
  ackCount: number;
  latestAckId: string | null;
  latestAckedAt: string | null;
  latestAckedBy: AutoAcquireAckSeat | null;
  /** 最新确认剩余有效分钟数;无有效确认恒 null 不垫数。 */
  ackRemainingMinutes: number | null;
}

export interface AutoAcquireAckLedger {
  observedAt: string;
  enabled: boolean;
  openCount: number;
  entryCount: number;
  ackEntryCount: number;
  revokedEntryCount: number;
  states: AutoAcquireAckFingerprintState[];
  activeAckedFingerprints: string[];
  expiredAckFingerprints: string[];
  revokedAckFingerprints: string[];
  neverAckedFingerprints: string[];
  /** 台账有确认但不在未销清单的指纹,单列不冒充覆盖。 */
  orphanAckFingerprints: string[];
  /** 有效确认覆盖率;未销为空恒 null 不垫 0/100%。 */
  activeAckCoverage: number | null;
  /** 挡因逐项点名,不合并掩盖。 */
  reasons: string[];
  /** 开关开、未销非空、全部有效确认且无孤儿确认才 true;只代表账清。 */
  ledgerClean: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const AUTO_ACQUIRE_ACK_LEDGER_SNAPSHOT = {
  ackRule: 'evidence-required-append-only-ack-never-resolves-deviation',
  expiryRule: 'ack-expires-at-validity-boundary-renewal-is-new-entry',
  revokeRule: 'revocation-is-new-entry-pointing-at-existing-ack-never-deletes',
  orphanRule: 'acks-outside-open-list-named-separately-never-count-as-coverage',
  defaultAckValidMinutesIsStartingPointNotFinal: true,
  defaultEnabled: false,
  openDeviations: [
    'parser-compat',
    'official-gate-registry',
    'disconnected-pending',
  ],
  commanderReported220to222IndependentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function parseTime(value: string, label: string): number {
  const ms = Date.parse(value);
  if (!value || Number.isNaN(ms)) {
    throw new Error(`auto-acquire-ack-ledger-bad-time:${label}`);
  }
  return ms;
}

export function evaluateAutoAcquireAckLedger(
  input: AutoAcquireAckLedgerInput,
): AutoAcquireAckLedger {
  if (!input.evidenceRef) {
    throw new Error('auto-acquire-ack-ledger-evidence-required');
  }
  const observedMs = parseTime(input.observedAt, 'observedAt');
  const ackValidMinutes = input.ackValidMinutes ?? 1440;
  if (!Number.isFinite(ackValidMinutes) || ackValidMinutes <= 0) {
    throw new Error('auto-acquire-ack-ledger-bad-ack-valid-minutes');
  }
  const enabled = input.enabled ?? false;

  const openFingerprints = [...input.openFingerprints];
  const openSet = new Set<string>();
  for (const fp of openFingerprints) {
    if (!fp) throw new Error('auto-acquire-ack-ledger-empty-open-fingerprint');
    if (openSet.has(fp)) {
      throw new Error(`auto-acquire-ack-ledger-duplicate-open-fingerprint:${fp}`);
    }
    openSet.add(fp);
  }

  // 条目硬门:证据/席位/种类/时刻逐条核,重复 ackId 不双计。
  const byId = new Map<string, AutoAcquireAckEntry>();
  for (const entry of input.entries) {
    if (!entry.ackId || !entry.fingerprint) {
      throw new Error('auto-acquire-ack-ledger-entry-id-and-fingerprint-required');
    }
    if (byId.has(entry.ackId)) {
      throw new Error(`auto-acquire-ack-ledger-duplicate-ack-id:${entry.ackId}`);
    }
    if (!entry.evidenceRef) {
      throw new Error(`auto-acquire-ack-ledger-entry-evidence-required:${entry.ackId}`);
    }
    if (!['maintainers', 'commander', 'helmsman'].includes(entry.ackedBy)) {
      throw new Error(`auto-acquire-ack-ledger-unknown-seat:${entry.ackedBy}`);
    }
    if (!['ack', 'revoked'].includes(entry.kind)) {
      throw new Error(`auto-acquire-ack-ledger-unknown-kind:${entry.kind}`);
    }
    const ackMs = parseTime(entry.ackedAt, `entry:${entry.ackId}`);
    if (ackMs > observedMs) {
      throw new Error(`auto-acquire-ack-ledger-entry-after-observed:${entry.ackId}`);
    }
    const firstAlertedAt = input.firstAlertedAtByFingerprint?.[entry.fingerprint];
    if (firstAlertedAt) {
      const firstMs = parseTime(firstAlertedAt, `firstAlertedAt:${entry.fingerprint}`);
      if (ackMs < firstMs) {
        throw new Error(`auto-acquire-ack-ledger-ack-before-first-alert:${entry.ackId}`);
      }
    }
    if (entry.kind === 'revoked' && !entry.revokesAckId) {
      throw new Error(`auto-acquire-ack-ledger-revoke-target-required:${entry.ackId}`);
    }
    if (entry.kind === 'ack' && entry.revokesAckId) {
      throw new Error(`auto-acquire-ack-ledger-ack-must-not-revoke:${entry.ackId}`);
    }
    byId.set(entry.ackId, entry);
  }

  // 撤销指向核查:须指向已存在的确认条目且同指纹、时刻不早于被撤销确认。
  const revokedAckIds = new Set<string>();
  for (const entry of input.entries) {
    if (entry.kind !== 'revoked') continue;
    const target = byId.get(entry.revokesAckId as string);
    if (!target || target.kind !== 'ack') {
      throw new Error(`auto-acquire-ack-ledger-revoke-target-missing:${entry.ackId}`);
    }
    if (target.fingerprint !== entry.fingerprint) {
      throw new Error(`auto-acquire-ack-ledger-revoke-fingerprint-mismatch:${entry.ackId}`);
    }
    if (Date.parse(entry.ackedAt) < Date.parse(target.ackedAt)) {
      throw new Error(`auto-acquire-ack-ledger-revoke-before-ack:${entry.ackId}`);
    }
    if (revokedAckIds.has(target.ackId)) {
      throw new Error(`auto-acquire-ack-ledger-duplicate-revoke:${target.ackId}`);
    }
    revokedAckIds.add(target.ackId);
  }

  // 同指纹确认按时刻排账;同刻两条确认不猜先后直接抛。
  const acksByFingerprint = new Map<string, AutoAcquireAckEntry[]>();
  for (const entry of input.entries) {
    if (entry.kind !== 'ack') continue;
    const list = acksByFingerprint.get(entry.fingerprint) ?? [];
    list.push(entry);
    acksByFingerprint.set(entry.fingerprint, list);
  }
  for (const [fp, list] of acksByFingerprint) {
    list.sort((a, b) => Date.parse(a.ackedAt) - Date.parse(b.ackedAt));
    for (let i = 1; i < list.length; i += 1) {
      if (Date.parse(list[i].ackedAt) === Date.parse(list[i - 1].ackedAt)) {
        throw new Error(`auto-acquire-ack-ledger-same-time-acks:${fp}`);
      }
    }
  }

  const reasons: string[] = [];
  const states: AutoAcquireAckFingerprintState[] = [];
  for (const fp of openFingerprints) {
    const acks = acksByFingerprint.get(fp) ?? [];
    const latest = acks.length > 0 ? acks[acks.length - 1] : null;
    let status: AutoAcquireAckFingerprintState['status'];
    let remaining: number | null = null;
    if (!latest) {
      status = 'never-acked';
      reasons.push(`never-acked:${fp}`);
    } else if (revokedAckIds.has(latest.ackId)) {
      status = 'ack-revoked';
      reasons.push(`ack-revoked:${fp}`);
    } else {
      const ageMinutes = Math.floor((observedMs - Date.parse(latest.ackedAt)) / 60000);
      if (ageMinutes < ackValidMinutes) {
        status = 'acked-active';
        remaining = ackValidMinutes - ageMinutes;
      } else {
        status = 'acked-expired';
        reasons.push(`ack-expired:${fp}`);
      }
    }
    states.push({
      fingerprint: fp,
      status,
      ackCount: acks.length,
      latestAckId: latest?.ackId ?? null,
      latestAckedAt: latest?.ackedAt ?? null,
      latestAckedBy: latest?.ackedBy ?? null,
      ackRemainingMinutes: remaining,
    });
  }

  const orphanAckFingerprints = [...acksByFingerprint.keys()]
    .filter((fp) => !openSet.has(fp))
    .sort();
  for (const fp of orphanAckFingerprints) {
    reasons.push(`orphan-ack:${fp}`);
  }
  if (openFingerprints.length === 0) {
    reasons.push('open-list-empty');
  }

  const activeAckedFingerprints = states
    .filter((s) => s.status === 'acked-active')
    .map((s) => s.fingerprint);
  const ledgerClean =
    enabled &&
    openFingerprints.length > 0 &&
    activeAckedFingerprints.length === openFingerprints.length &&
    orphanAckFingerprints.length === 0;

  return {
    observedAt: input.observedAt,
    enabled,
    openCount: openFingerprints.length,
    entryCount: input.entries.length,
    ackEntryCount: input.entries.filter((e) => e.kind === 'ack').length,
    revokedEntryCount: input.entries.filter((e) => e.kind === 'revoked').length,
    states,
    activeAckedFingerprints,
    expiredAckFingerprints: states
      .filter((s) => s.status === 'acked-expired')
      .map((s) => s.fingerprint),
    revokedAckFingerprints: states
      .filter((s) => s.status === 'ack-revoked')
      .map((s) => s.fingerprint),
    neverAckedFingerprints: states
      .filter((s) => s.status === 'never-acked')
      .map((s) => s.fingerprint),
    orphanAckFingerprints,
    activeAckCoverage:
      openFingerprints.length === 0
        ? null
        : activeAckedFingerprints.length / openFingerprints.length,
    reasons,
    ledgerClean,
    passed: ledgerClean,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 台账断言:开关关或账不清一律抛并逐项点名;账清不等于偏差已销。 */
export function assertAutoAcquireAckLedgerClean(
  ledger: AutoAcquireAckLedger,
): void {
  if (!ledger.enabled) {
    throw new Error('auto-acquire-ack-ledger-disabled');
  }
  if (!ledger.ledgerClean) {
    throw new Error(
      `auto-acquire-ack-ledger-not-clean:${ledger.reasons.join(',') || 'unknown'}`,
    );
  }
}
